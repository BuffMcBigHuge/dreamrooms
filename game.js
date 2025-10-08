import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';

class DreamRoomsGame {
    constructor() {
        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
        this.renderer = new THREE.WebGLRenderer({ 
            antialias: false, // Disable antialiasing for better performance
            powerPreference: "high-performance",
            stencil: false,
            depth: true
        });
        
        this.rooms = [];
        this.currentRoomIndex = 0;
        this.roomsVisited = 1;
        
        // Movement
        this.moveForward = false;
        this.moveBackward = false;
        this.moveLeft = false;
        this.moveRight = false;
        this.velocity = new THREE.Vector3();
        this.direction = new THREE.Vector3();
        this.prevTime = performance.now();
        
        // Player settings
        this.playerHeight = 1.7;
        this.moveSpeed = 50.0;
        this.collisionRadius = 0.5;
        
        // Shared materials for reuse (optimization)
        this.sharedMaterials = {};
        
        // Reusable objects to avoid garbage collection
        this.tempVector = new THREE.Vector3();
        
        // Performance tracking
        this.frameCount = 0;
        this.lastStatsUpdate = performance.now();
        this.fps = 0;
        
        this.init();
    }
    
    init() {
        // Setup renderer
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        // Limit pixel ratio for performance on high-DPI screens
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        // Disable shadows for better performance - we'll use simpler lighting
        this.renderer.shadowMap.enabled = false;
        document.getElementById('canvas-container').appendChild(this.renderer.domElement);
        
        // Add fog to hide distant objects and improve performance
        this.scene.fog = new THREE.Fog(0x000000, 5, 25);
        this.scene.background = new THREE.Color(0x000000);
        
        // Setup camera
        this.camera.position.set(0, this.playerHeight, 0);
        
        // Setup controls
        this.controls = new PointerLockControls(this.camera, document.body);
        
        // Add pointer lock event listeners
        document.body.addEventListener('click', () => {
            this.controls.lock();
        });
        
        this.controls.addEventListener('lock', () => {
            console.log('Pointer locked');
        });
        
        this.controls.addEventListener('unlock', () => {
            console.log('Pointer unlocked');
        });
        
        this.scene.add(this.controls.getObject());
        
        // Setup lights
        this.setupLights();
        
        // Create first room
        this.createRoom(0, 0, 0);
        
        // Event listeners
        this.setupEventListeners();
        
        // Start animation loop
        this.animate();
    }
    
    setupLights() {
        // Use only ambient light for best performance
        // Single hemisphere light provides more interesting lighting than pure ambient
        const hemiLight = new THREE.HemisphereLight(0xffffff, 0x444444, 1.0);
        hemiLight.position.set(0, 20, 0);
        this.scene.add(hemiLight);
        
        // Optional: Single directional light for subtle definition
        const dirLight = new THREE.DirectionalLight(0xffffff, 0.3);
        dirLight.position.set(5, 10, 7.5);
        this.scene.add(dirLight);
    }
    
    createRoom(offsetX, offsetY, offsetZ) {
        const roomSize = 10;
        const wallThickness = 0.2;
        const doorWidth = 2;
        const doorHeight = 3;
        
        const room = {
            offsetX,
            offsetY,
            offsetZ,
            size: roomSize,
            meshes: [],
            doors: []
        };
        
        // Random color for room variation
        const roomHue = Math.random();
        const wallColor = new THREE.Color().setHSL(roomHue, 0.3, 0.5);
        const floorColor = new THREE.Color().setHSL(roomHue, 0.4, 0.3);
        const ceilingColor = new THREE.Color().setHSL(roomHue, 0.2, 0.2);
        
        // Get or create shared materials - MAJOR OPTIMIZATION
        const floorMaterial = this.getSharedMaterial('floor_' + floorColor.getHexString(), () => {
            return new THREE.MeshLambertMaterial({ 
                color: floorColor,
                flatShading: true
            });
        });
        
        const ceilingMaterial = this.getSharedMaterial('ceiling_' + ceilingColor.getHexString(), () => {
            return new THREE.MeshLambertMaterial({ 
                color: ceilingColor,
                flatShading: true
            });
        });
        
        const wallMaterial = this.getSharedMaterial('wall_' + wallColor.getHexString(), () => {
            return new THREE.MeshLambertMaterial({ 
                color: wallColor,
                flatShading: true
            });
        });
        
        // Shared geometries - MAJOR OPTIMIZATION
        if (!this.sharedGeometries) {
            this.sharedGeometries = {
                floor: new THREE.PlaneGeometry(roomSize, roomSize),
                ceiling: new THREE.PlaneGeometry(roomSize, roomSize)
            };
        }
        
        // Floor
        const floor = new THREE.Mesh(this.sharedGeometries.floor, floorMaterial);
        floor.rotation.x = -Math.PI / 2;
        floor.position.set(offsetX, offsetY, offsetZ);
        floor.matrixAutoUpdate = false; // Static object optimization
        floor.updateMatrix();
        this.scene.add(floor);
        room.meshes.push(floor);
        
        // Ceiling
        const ceiling = new THREE.Mesh(this.sharedGeometries.ceiling, ceilingMaterial);
        ceiling.rotation.x = Math.PI / 2;
        ceiling.position.set(offsetX, offsetY + 4, offsetZ);
        ceiling.matrixAutoUpdate = false; // Static object optimization
        ceiling.updateMatrix();
        this.scene.add(ceiling);
        room.meshes.push(ceiling);
        
        // Walls with door - pass shared material
        this.createWall(room, offsetX, offsetY + 2, offsetZ - roomSize/2, roomSize, 4, wallThickness, wallMaterial, 'north', doorWidth, doorHeight);
        this.createWall(room, offsetX, offsetY + 2, offsetZ + roomSize/2, roomSize, 4, wallThickness, wallMaterial, 'south');
        this.createWall(room, offsetX - roomSize/2, offsetY + 2, offsetZ, wallThickness, 4, roomSize, wallMaterial, 'west');
        this.createWall(room, offsetX + roomSize/2, offsetY + 2, offsetZ, wallThickness, 4, roomSize, wallMaterial, 'east');
        
        this.rooms.push(room);
        return room;
    }
    
    getSharedMaterial(key, createFn) {
        if (!this.sharedMaterials[key]) {
            this.sharedMaterials[key] = createFn();
        }
        return this.sharedMaterials[key];
    }
    
    createWall(room, x, y, z, width, height, depth, material, side, doorWidth = 0, doorHeight = 0) {
        // material is now passed in (shared material)
        
        if (doorWidth > 0 && doorHeight > 0) {
            // Wall with door - create two parts
            const leftWidth = (width - doorWidth) / 2;
            const rightWidth = leftWidth;
            const topHeight = height - doorHeight;
            
            // Shared geometries for door walls
            if (!this.sharedGeometries.doorWalls) {
                this.sharedGeometries.doorWalls = {
                    left: new THREE.BoxGeometry(leftWidth, height, depth),
                    right: new THREE.BoxGeometry(rightWidth, height, depth),
                    top: new THREE.BoxGeometry(doorWidth, topHeight, depth)
                };
            }
            
            // Left wall piece
            const leftWall = new THREE.Mesh(this.sharedGeometries.doorWalls.left, material);
            leftWall.position.set(x - doorWidth/2 - leftWidth/2, y, z);
            leftWall.matrixAutoUpdate = false;
            leftWall.updateMatrix();
            this.scene.add(leftWall);
            room.meshes.push(leftWall);
            
            // Right wall piece
            const rightWall = new THREE.Mesh(this.sharedGeometries.doorWalls.right, material);
            rightWall.position.set(x + doorWidth/2 + rightWidth/2, y, z);
            rightWall.matrixAutoUpdate = false;
            rightWall.updateMatrix();
            this.scene.add(rightWall);
            room.meshes.push(rightWall);
            
            // Top piece above door
            const topWall = new THREE.Mesh(this.sharedGeometries.doorWalls.top, material);
            topWall.position.set(x, y + doorHeight/2 + topHeight/2, z);
            topWall.matrixAutoUpdate = false;
            topWall.updateMatrix();
            this.scene.add(topWall);
            room.meshes.push(topWall);
            
            // Door frame - use shared material
            const doorFrameMaterial = this.getSharedMaterial('doorFrame', () => {
                return new THREE.MeshLambertMaterial({ 
                    color: 0x8B4513,
                    flatShading: true
                });
            });
            const frameThickness = 0.15;
            
            // Shared door frame geometries
            if (!this.sharedGeometries.doorFrame) {
                this.sharedGeometries.doorFrame = {
                    side: new THREE.BoxGeometry(frameThickness, doorHeight, depth * 2),
                    top: new THREE.BoxGeometry(doorWidth, frameThickness, depth * 2)
                };
            }
            
            // Door frame pieces
            const frameLeft = new THREE.Mesh(this.sharedGeometries.doorFrame.side, doorFrameMaterial);
            frameLeft.position.set(x - doorWidth/2, y - height/2 + doorHeight/2, z);
            frameLeft.matrixAutoUpdate = false;
            frameLeft.updateMatrix();
            this.scene.add(frameLeft);
            room.meshes.push(frameLeft);
            
            const frameRight = new THREE.Mesh(this.sharedGeometries.doorFrame.side, doorFrameMaterial);
            frameRight.position.set(x + doorWidth/2, y - height/2 + doorHeight/2, z);
            frameRight.matrixAutoUpdate = false;
            frameRight.updateMatrix();
            this.scene.add(frameRight);
            room.meshes.push(frameRight);
            
            const frameTop = new THREE.Mesh(this.sharedGeometries.doorFrame.top, doorFrameMaterial);
            frameTop.position.set(x, y - height/2 + doorHeight, z);
            frameTop.matrixAutoUpdate = false;
            frameTop.updateMatrix();
            this.scene.add(frameTop);
            room.meshes.push(frameTop);
            
            // Store door information for collision detection
            room.doors.push({
                side: side,
                x: x,
                y: y - height/2 + doorHeight/2,
                z: z,
                width: doorWidth,
                height: doorHeight
            });
        } else {
            // Regular wall without door - use shared geometry
            const geometryKey = `wall_${width}_${height}_${depth}`;
            if (!this.sharedGeometries[geometryKey]) {
                this.sharedGeometries[geometryKey] = new THREE.BoxGeometry(width, height, depth);
            }
            
            const wall = new THREE.Mesh(this.sharedGeometries[geometryKey], material);
            wall.position.set(x, y, z);
            wall.matrixAutoUpdate = false;
            wall.updateMatrix();
            this.scene.add(wall);
            room.meshes.push(wall);
        }
    }
    
    // Removed per-room lights for performance - using global lighting only
    
    setupEventListeners() {
        const onKeyDown = (event) => {
            switch (event.code) {
                case 'ArrowUp':
                case 'KeyW':
                    this.moveForward = true;
                    break;
                case 'ArrowLeft':
                case 'KeyA':
                    this.moveLeft = true;
                    break;
                case 'ArrowDown':
                case 'KeyS':
                    this.moveBackward = true;
                    break;
                case 'ArrowRight':
                case 'KeyD':
                    this.moveRight = true;
                    break;
            }
        };
        
        const onKeyUp = (event) => {
            switch (event.code) {
                case 'ArrowUp':
                case 'KeyW':
                    this.moveForward = false;
                    break;
                case 'ArrowLeft':
                case 'KeyA':
                    this.moveLeft = false;
                    break;
                case 'ArrowDown':
                case 'KeyS':
                    this.moveBackward = false;
                    break;
                case 'ArrowRight':
                case 'KeyD':
                    this.moveRight = false;
                    break;
            }
        };
        
        document.addEventListener('keydown', onKeyDown);
        document.addEventListener('keyup', onKeyUp);
        
        window.addEventListener('resize', () => {
            this.camera.aspect = window.innerWidth / window.innerHeight;
            this.camera.updateProjectionMatrix();
            this.renderer.setSize(window.innerWidth, window.innerHeight);
        });
    }
    
    checkDoorCollision() {
        const currentRoom = this.rooms[this.currentRoomIndex];
        const playerPos = this.controls.getObject().position;
        
        currentRoom.doors.forEach(door => {
            const distX = Math.abs(playerPos.x - door.x);
            const distZ = Math.abs(playerPos.z - door.z);
            
            // Check if player is passing through the door
            if (door.side === 'north') {
                if (distX < door.width / 2 && playerPos.z < door.z && playerPos.z > door.z - 1) {
                    this.enterNewRoom(door);
                }
            }
        });
    }
    
    enterNewRoom(door) {
        // Calculate new room position
        const currentRoom = this.rooms[this.currentRoomIndex];
        let newOffsetX = currentRoom.offsetX;
        let newOffsetY = currentRoom.offsetY;
        let newOffsetZ = currentRoom.offsetZ;
        
        if (door.side === 'north') {
            newOffsetZ -= currentRoom.size;
        } else if (door.side === 'south') {
            newOffsetZ += currentRoom.size;
        } else if (door.side === 'east') {
            newOffsetX += currentRoom.size;
        } else if (door.side === 'west') {
            newOffsetX -= currentRoom.size;
        }
        
        // Create new room
        const newRoom = this.createRoom(newOffsetX, newOffsetY, newOffsetZ);
        this.currentRoomIndex = this.rooms.length - 1;
        this.roomsVisited++;
        
        // Update UI
        document.getElementById('room-number').textContent = this.roomsVisited;
        
        // Trigger event - show toast
        this.showToast(`Entered Room ${this.roomsVisited}`);
        
        // Move player into new room
        const playerPos = this.controls.getObject().position;
        if (door.side === 'north') {
            playerPos.z = newOffsetZ + currentRoom.size / 2 - 1;
        } else if (door.side === 'south') {
            playerPos.z = newOffsetZ - currentRoom.size / 2 + 1;
        } else if (door.side === 'east') {
            playerPos.x = newOffsetX - currentRoom.size / 2 + 1;
        } else if (door.side === 'west') {
            playerPos.x = newOffsetX + currentRoom.size / 2 - 1;
        }
        
        console.log('Room entered:', {
            roomNumber: this.roomsVisited,
            position: { x: newOffsetX, y: newOffsetY, z: newOffsetZ }
        });
    }
    
    showToast(message) {
        const toastContainer = document.getElementById('toast-container');
        const toast = document.createElement('div');
        toast.className = 'toast';
        toast.textContent = message;
        toastContainer.appendChild(toast);
        
        // Remove toast after animation
        setTimeout(() => {
            toast.remove();
        }, 3000);
    }
    
    checkWallCollisions() {
        const currentRoom = this.rooms[this.currentRoomIndex];
        const playerPos = this.controls.getObject().position;
        const roomSize = currentRoom.size;
        const halfSize = roomSize / 2;
        
        // Check boundaries with collision radius
        const minX = currentRoom.offsetX - halfSize + this.collisionRadius;
        const maxX = currentRoom.offsetX + halfSize - this.collisionRadius;
        const minZ = currentRoom.offsetZ - halfSize + this.collisionRadius;
        const maxZ = currentRoom.offsetZ + halfSize - this.collisionRadius;
        
        // Check each door to allow passing through
        let inDoorway = false;
        currentRoom.doors.forEach(door => {
            const distX = Math.abs(playerPos.x - door.x);
            const distZ = Math.abs(playerPos.z - door.z);
            
            if (door.side === 'north' || door.side === 'south') {
                if (distX < door.width / 2 && Math.abs(distZ) < 1) {
                    inDoorway = true;
                }
            } else {
                if (distZ < door.width / 2 && Math.abs(distX) < 1) {
                    inDoorway = true;
                }
            }
        });
        
        // Apply collision only if not in doorway
        if (!inDoorway) {
            if (playerPos.x < minX) playerPos.x = minX;
            if (playerPos.x > maxX) playerPos.x = maxX;
            if (playerPos.z < minZ) playerPos.z = minZ;
            if (playerPos.z > maxZ) playerPos.z = maxZ;
        }
    }
    
    updateStats() {
        this.frameCount++;
        const now = performance.now();
        const elapsed = now - this.lastStatsUpdate;
        
        if (elapsed >= 1000) {
            this.fps = Math.round((this.frameCount * 1000) / elapsed);
            this.frameCount = 0;
            this.lastStatsUpdate = now;
            
            // Update stats display
            const statsDiv = document.getElementById('stats');
            if (statsDiv) {
                const info = this.renderer.info;
                statsDiv.innerHTML = `
                    FPS: ${this.fps}<br>
                    Draw Calls: ${info.render.calls}<br>
                    Triangles: ${info.render.triangles}<br>
                    Geometries: ${info.memory.geometries}<br>
                    Textures: ${info.memory.textures}
                `;
            }
        }
    }
    
    animate() {
        requestAnimationFrame(() => this.animate());
        
        const time = performance.now();
        
        if (this.controls.isLocked) {
            const delta = (time - this.prevTime) / 1000;
            
            this.velocity.x -= this.velocity.x * 10.0 * delta;
            this.velocity.z -= this.velocity.z * 10.0 * delta;
            
            this.direction.z = Number(this.moveForward) - Number(this.moveBackward);
            this.direction.x = Number(this.moveRight) - Number(this.moveLeft);
            this.direction.normalize();
            
            if (this.moveForward || this.moveBackward) {
                this.velocity.z -= this.direction.z * this.moveSpeed * delta;
            }
            if (this.moveLeft || this.moveRight) {
                this.velocity.x -= this.direction.x * this.moveSpeed * delta;
            }
            
            this.controls.moveRight(-this.velocity.x * delta);
            this.controls.moveForward(-this.velocity.z * delta);
            
            // Keep player at constant height
            this.controls.getObject().position.y = this.playerHeight;
            
            // Check collisions
            this.checkWallCollisions();
            this.checkDoorCollision();
        }
        
        this.prevTime = time;
        this.updateStats();
        this.renderer.render(this.scene, this.camera);
    }
}

// Initialize game when DOM is loaded
window.addEventListener('DOMContentLoaded', () => {
    new DreamRoomsGame();
});

