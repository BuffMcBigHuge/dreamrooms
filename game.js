import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';

class DreamRoomsGame {
    constructor() {
        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
        this.renderer = new THREE.WebGLRenderer({ antialias: true });
        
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
        
        this.init();
    }
    
    init() {
        // Setup renderer
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        document.getElementById('canvas-container').appendChild(this.renderer.domElement);
        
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
        // Ambient light for overall illumination
        const ambientLight = new THREE.AmbientLight(0xffffff, 0.4);
        this.scene.add(ambientLight);
        
        // Point light to follow player
        this.playerLight = new THREE.PointLight(0xffffff, 0.8, 20);
        this.playerLight.position.set(0, this.playerHeight, 0);
        this.playerLight.castShadow = true;
        this.scene.add(this.playerLight);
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
        
        // Floor
        const floorGeometry = new THREE.PlaneGeometry(roomSize, roomSize);
        const floorMaterial = new THREE.MeshStandardMaterial({ 
            color: floorColor,
            roughness: 0.8,
            metalness: 0.2
        });
        const floor = new THREE.Mesh(floorGeometry, floorMaterial);
        floor.rotation.x = -Math.PI / 2;
        floor.position.set(offsetX, offsetY, offsetZ);
        floor.receiveShadow = true;
        this.scene.add(floor);
        room.meshes.push(floor);
        
        // Ceiling
        const ceilingGeometry = new THREE.PlaneGeometry(roomSize, roomSize);
        const ceilingMaterial = new THREE.MeshStandardMaterial({ 
            color: ceilingColor,
            side: THREE.DoubleSide 
        });
        const ceiling = new THREE.Mesh(ceilingGeometry, ceilingMaterial);
        ceiling.rotation.x = Math.PI / 2;
        ceiling.position.set(offsetX, offsetY + 4, offsetZ);
        ceiling.receiveShadow = true;
        this.scene.add(ceiling);
        room.meshes.push(ceiling);
        
        // Walls with door
        this.createWall(room, offsetX, offsetY + 2, offsetZ - roomSize/2, roomSize, 4, wallThickness, wallColor, 'north', doorWidth, doorHeight);
        this.createWall(room, offsetX, offsetY + 2, offsetZ + roomSize/2, roomSize, 4, wallThickness, wallColor, 'south');
        this.createWall(room, offsetX - roomSize/2, offsetY + 2, offsetZ, wallThickness, 4, roomSize, wallColor, 'west');
        this.createWall(room, offsetX + roomSize/2, offsetY + 2, offsetZ, wallThickness, 4, roomSize, wallColor, 'east');
        
        // Add some ceiling lights
        this.addRoomLights(room, offsetX, offsetY, offsetZ);
        
        this.rooms.push(room);
        return room;
    }
    
    createWall(room, x, y, z, width, height, depth, color, side, doorWidth = 0, doorHeight = 0) {
        const wallMaterial = new THREE.MeshStandardMaterial({ 
            color: color,
            roughness: 0.9,
            metalness: 0.1
        });
        
        if (doorWidth > 0 && doorHeight > 0) {
            // Wall with door - create two parts
            const leftWidth = (width - doorWidth) / 2;
            const rightWidth = leftWidth;
            const topHeight = height - doorHeight;
            
            // Left wall piece
            const leftGeometry = new THREE.BoxGeometry(leftWidth, height, depth);
            const leftWall = new THREE.Mesh(leftGeometry, wallMaterial);
            leftWall.position.set(x - doorWidth/2 - leftWidth/2, y, z);
            leftWall.castShadow = true;
            leftWall.receiveShadow = true;
            this.scene.add(leftWall);
            room.meshes.push(leftWall);
            
            // Right wall piece
            const rightGeometry = new THREE.BoxGeometry(rightWidth, height, depth);
            const rightWall = new THREE.Mesh(rightGeometry, wallMaterial);
            rightWall.position.set(x + doorWidth/2 + rightWidth/2, y, z);
            rightWall.castShadow = true;
            rightWall.receiveShadow = true;
            this.scene.add(rightWall);
            room.meshes.push(rightWall);
            
            // Top piece above door
            const topGeometry = new THREE.BoxGeometry(doorWidth, topHeight, depth);
            const topWall = new THREE.Mesh(topGeometry, wallMaterial);
            topWall.position.set(x, y + doorHeight/2 + topHeight/2, z);
            topWall.castShadow = true;
            topWall.receiveShadow = true;
            this.scene.add(topWall);
            room.meshes.push(topWall);
            
            // Door frame
            const doorFrameMaterial = new THREE.MeshStandardMaterial({ 
                color: 0x8B4513,
                roughness: 0.7,
                metalness: 0.3
            });
            const frameThickness = 0.15;
            
            // Door frame geometry
            const frameLeftGeometry = new THREE.BoxGeometry(frameThickness, doorHeight, depth * 2);
            const frameLeft = new THREE.Mesh(frameLeftGeometry, doorFrameMaterial);
            frameLeft.position.set(x - doorWidth/2, y - height/2 + doorHeight/2, z);
            this.scene.add(frameLeft);
            room.meshes.push(frameLeft);
            
            const frameRightGeometry = new THREE.BoxGeometry(frameThickness, doorHeight, depth * 2);
            const frameRight = new THREE.Mesh(frameRightGeometry, doorFrameMaterial);
            frameRight.position.set(x + doorWidth/2, y - height/2 + doorHeight/2, z);
            this.scene.add(frameRight);
            room.meshes.push(frameRight);
            
            const frameTopGeometry = new THREE.BoxGeometry(doorWidth, frameThickness, depth * 2);
            const frameTop = new THREE.Mesh(frameTopGeometry, doorFrameMaterial);
            frameTop.position.set(x, y - height/2 + doorHeight, z);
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
            // Regular wall without door
            const wallGeometry = new THREE.BoxGeometry(width, height, depth);
            const wall = new THREE.Mesh(wallGeometry, wallMaterial);
            wall.position.set(x, y, z);
            wall.castShadow = true;
            wall.receiveShadow = true;
            this.scene.add(wall);
            room.meshes.push(wall);
        }
    }
    
    addRoomLights(room, offsetX, offsetY, offsetZ) {
        // Add a couple of point lights to the ceiling
        const light1 = new THREE.PointLight(0xffffee, 0.6, 15);
        light1.position.set(offsetX - 2, offsetY + 3.5, offsetZ - 2);
        light1.castShadow = true;
        this.scene.add(light1);
        room.meshes.push(light1);
        
        const light2 = new THREE.PointLight(0xffffee, 0.6, 15);
        light2.position.set(offsetX + 2, offsetY + 3.5, offsetZ + 2);
        light2.castShadow = true;
        this.scene.add(light2);
        room.meshes.push(light2);
    }
    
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
            
            // Update player light position
            this.playerLight.position.copy(this.controls.getObject().position);
            
            // Check collisions
            this.checkWallCollisions();
            this.checkDoorCollision();
        }
        
        this.prevTime = time;
        this.renderer.render(this.scene, this.camera);
    }
}

// Initialize game when DOM is loaded
window.addEventListener('DOMContentLoaded', () => {
    new DreamRoomsGame();
});

