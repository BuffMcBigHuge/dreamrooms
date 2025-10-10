import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import { FurnitureFactory } from './furniture/furniture.js';
import { CollectiblesFactory } from './collectibles/collectibles.js';

class DreamRoomsDroomGame {
    constructor() {
        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
        this.renderer = new THREE.WebGLRenderer({ 
            antialias: false,
            powerPreference: "high-performance",
            stencil: false,
            depth: true
        });
        
        this.rooms = [];
        this.currentRoomIndex = 0;
        this.roomsVisited = 1;
        this.spzData = null;
        
        // Room transition cooldown to prevent continuous triggering
        this.transitionCooldown = false;
        this.lastTransitionTime = 0;
        this.transitionCooldownDuration = 1000; // 1 second cooldown
        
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
        
        // Shared materials for reuse
        this.sharedMaterials = {};
        
        // Reusable objects
        this.tempVector = new THREE.Vector3();
        
        // Asset geometries cache
        this.assetGeometries = null;
        
        // Furniture factory
        this.furnitureFactory = null;
        
        // Performance tracking
        this.frameCount = 0;
        this.lastStatsUpdate = performance.now();
        this.fps = 0;
        
        // Daydream API integration
        this.stream = null;
        this.streamId = null;
        this.peerConnection = null;
        this.animationId = null;
        this.animationTime = 0;
        this.originalCanvas = null;
        this.originalCtx = null;
        this.aiOutputVisible = false;
        
        // Game timer
        this.timeRemaining = 60;
        this.timerActive = false;
        this.lastTimerUpdate = 0;
        this.gameOver = false;
        
        // Available droom files (loaded in sequence)
        this.availableDrooms = [
            'drooms/apartments.droom',
            'drooms/cartoon.droom',
            'drooms/elemental.droom',
            'drooms/gaming.droom',
            'drooms/fantasy.droom',
            'drooms/museum.droom',
            'drooms/space.droom',
            'drooms/western.droom',
            'drooms/underwater.droom',
            'drooms/haunted.droom',
            // 'drooms/test-simple.droom'
            // 'drooms/test-collectibles.droom' // Test configurable collectibles
        ];
        this.currentDroomIndex = 0;
        this.currentDroomPath = null;
        
        // Start message shown flag
        this.startMessageShown = false;
        
        // Collectibles factory
        this.collectiblesFactory = null;
        
        this.init();
    }
    
    init() {
        // Setup renderer
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.shadowMap.enabled = false;
        document.getElementById('canvas-container').appendChild(this.renderer.domElement);
        
        // Add fog
        this.scene.fog = new THREE.Fog(0x000000, 5, 25);
        this.scene.background = new THREE.Color(0x000000);
        
        // Setup camera
        this.camera.position.set(0, this.playerHeight, 0);
        
        // Setup controls
        this.controls = new PointerLockControls(this.camera, document.body);
        
        // Pointer lock events
        document.body.addEventListener('click', () => {
            if (this.spzData) { // Only lock if environment is loaded
                this.controls.lock();
            }
        });
        
        this.controls.addEventListener('lock', () => {
            console.log('Pointer locked');
        });
        
        this.controls.addEventListener('unlock', () => {
            console.log('Pointer unlocked');
        });
        
        this.scene.add(this.controls.object);
        
        // Setup lights
        this.setupLights();
        
        // Event listeners
        this.setupEventListeners();
        this.setupRestartButton();
        
        // Setup Daydream API controls
        this.setupDaydreamControls();
        
        // Setup original canvas for display
        this.setupOriginalCanvas();
        
        // Setup settings icon
        this.setupSettingsIcon();
        
        // Set default API key and auto-create stream
        this.setDefaultAPIKeyAndCreateStream();
        
        // Start animation loop
        this.animate();

        // Load the first droom in sequence
        this.loadNextDroom();
    }
    
    setupLights() {
        const hemiLight = new THREE.HemisphereLight(0xffffff, 0x444444, 1.0);
        hemiLight.position.set(0, 20, 0);
        this.scene.add(hemiLight);
        
        const dirLight = new THREE.DirectionalLight(0xffffff, 0.3);
        dirLight.position.set(5, 10, 7.5);
        this.scene.add(dirLight);
    }
    

    async loadNextDroom(index = null) {
        if (index !== null) {
            this.currentDroomIndex = index;
        }
        if (this.availableDrooms.length === 0) {
            console.error('No droom files available');
            this.showToast('No droom files available!');
            return;
        }

        // Check if we've completed all drooms
        if (this.currentDroomIndex >= this.availableDrooms.length) {
            console.log('All drooms completed!');
            this.showToast('Congratulations! You completed all levels!');
            this.endGame();
            return;
        }

        // Load the next droom in sequence
        const droomPath = this.availableDrooms[this.currentDroomIndex];

        document.getElementById('loading-screen').classList.remove('hidden');
        document.querySelector('.loading-text').textContent = 'Loading Dream Environment...';
        document.querySelector('.loading-info').textContent = 'Generating reality...';

        try {
            const response = await fetch(droomPath);
            if (!response.ok) {
                throw new Error(`Failed to load droom: ${response.status}`);
            }
            const data = await response.json();
            this.currentDroomPath = droomPath;
            await this.loadEnvironment(data);
            this.showToast(`Entered: ${data.name || 'Unknown Droom'}`);

            // Don't start timer for the first droom (apartments)
            if (this.currentDroomIndex > 0) {
                this.startTimer();
            }

            // Show start message on first load only
            if (!this.startMessageShown) {
                this.showCenterToast('Explore as many rooms as you can before you wake up');
                this.startMessageShown = true;
            }

            // Move to next droom in sequence
            this.currentDroomIndex++;
        } catch (error) {
            console.error('Error loading droom:', error);
            this.showToast('Error loading droom!');
            alert('Error loading droom: ' + error.message);
        } finally {
            document.getElementById('loading-screen').classList.add('hidden');
        }
    }
    
    setupRestartButton() {
        document.getElementById('restart-btn').addEventListener('click', () => {
            this.restartGame();
        });
    }
    
    restartGame() {
        // Hide game over screen
        document.getElementById('game-over-screen').style.display = 'none';

        // Reset vignette
        document.getElementById('vignette-overlay').style.opacity = '0';

        // Reset game state
        this.gameOver = false;
        this.timeRemaining = 60;
        this.timerActive = false;
        this.currentDroomIndex = 0; // Reset to start of sequence

        // Reset game over screen title/message back to default
        document.getElementById('game-over-title').textContent = 'Game Over';
        document.getElementById('game-over-message').textContent = 'Time\'s up! Better luck next time.';

        // Load the first droom in sequence
        this.loadNextDroom();
    }
    
    async loadEnvironment(spzData) {
        // Validate SPZ data
        if (!spzData || !spzData.rooms || !Array.isArray(spzData.rooms)) {
            throw new Error('Invalid SPZ format: missing or invalid rooms array');
        }
        
        // Clear existing environment
        this.clearEnvironment();
        
        // Store SPZ data
        this.spzData = spzData;
        
        // Update UI with environment info (in settings panel)
        document.getElementById('settings-env-name').textContent = spzData.name || 'Unnamed';
        document.getElementById('settings-env-author').textContent = spzData.author || 'Unknown';
        document.getElementById('settings-env-rooms').textContent = spzData.rooms.length;
        
        // Initialize asset geometries
        this.initializeAssetGeometries();
        
        // Initialize collectibles factory
        this.collectiblesFactory = new CollectiblesFactory(this.scene, this.sharedMaterials);
        
        // Create all rooms from SPZ data
        for (const roomData of spzData.rooms) {
            this.createRoomFromSPZ(roomData);
        }
        
        // Generate collectibles for all rooms
        this.collectiblesFactory.generateForEnvironment(spzData, this.rooms);
        
        // Set starting position
        if (this.rooms.length > 0) {
            const firstRoom = this.rooms[0];
            this.controls.object.position.set(
                firstRoom.offsetX,
                this.playerHeight,
                firstRoom.offsetZ
            );
            this.currentRoomIndex = 0;
            this.roomsVisited = 1;
            document.getElementById('settings-room-number').textContent = this.roomsVisited;
            
            // Update AI prompt for the first room
            if (this.streamId && firstRoom.prompt) {
                console.log('Setting initial room prompt:', firstRoom.prompt);
                await this.updateParameters(firstRoom.prompt);
            }
        }
        
        console.log('Environment loaded:', spzData.name, 'with', spzData.rooms.length, 'rooms');
    }
    
    clearEnvironment() {
        // Remove all room meshes from scene
        this.rooms.forEach(room => {
            room.meshes.forEach(mesh => {
                this.scene.remove(mesh);
                if (mesh.geometry) mesh.geometry.dispose();
            });
        });
        
        // Clear collectibles using factory
        if (this.collectiblesFactory) {
            this.collectiblesFactory.clear();
        }
        
        // Clear arrays
        this.rooms = [];
        this.currentRoomIndex = 0;
        this.roomsVisited = 1;
    }
    
    createRoomFromSPZ(roomData) {
        const roomSize = roomData.size || 10;
        const wallThickness = 0.3; // Increased for better visibility and doorframe alignment
        const position = roomData.position || { x: 0, y: 0, z: 0 };

        // Spacing calculation:
        // - Inner room size: roomSize
        // - Wall thickness on each side: wallThickness * 2
        // - Gap between adjacent rooms: wallThickness + 0.1 (allows doorframe to bridge and prevents visual artifacts)
        // Total spacing = roomSize + wallThickness * 3 + 0.1
        const roomSpacing = roomSize + wallThickness * 3 + 0.1;
        
        const room = {
            id: roomData.id,
            name: roomData.name || `Room ${roomData.id}`,
            prompt: roomData.prompt || "Room", // Store room prompt for Daydream API
            offsetX: position.x,
            offsetY: position.y,
            offsetZ: position.z,
            size: roomSize,
            wallThickness: wallThickness,
            spacing: roomSpacing,
            meshes: [],
            doors: []
        };
        
        // Parse colors or use defaults
        const colors = roomData.colors || {};
        const wallColor = new THREE.Color(colors.walls || '#8B7355');
        const floorColor = new THREE.Color(colors.floor || '#654321');
        const ceilingColor = new THREE.Color(colors.ceiling || '#3D2817');
        
        // Get shared materials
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
        
        // Create floor
        const floorGeometry = new THREE.PlaneGeometry(roomSize, roomSize, 20, 20);
        const noiseIntensity = 0.05 + Math.random() * 0.08;
        const noiseFrequency = 2 + Math.random() * 3;
        this.applyGaussianNoise(floorGeometry, noiseIntensity, noiseFrequency);
        const floor = new THREE.Mesh(floorGeometry, floorMaterial);
        floor.rotation.x = -Math.PI / 2;
        floor.position.set(position.x, position.y, position.z);
        floor.matrixAutoUpdate = false;
        floor.updateMatrix();
        this.scene.add(floor);
        room.meshes.push(floor);
        
        // Create ceiling
        const ceilingGeometry = new THREE.PlaneGeometry(roomSize, roomSize, 20, 20);
        this.applyGaussianNoise(ceilingGeometry, noiseIntensity * 0.8, noiseFrequency);
        const ceiling = new THREE.Mesh(ceilingGeometry, ceilingMaterial);
        ceiling.rotation.x = Math.PI / 2;
        ceiling.position.set(position.x, position.y + 4, position.z);
        ceiling.matrixAutoUpdate = false;
        ceiling.updateMatrix();
        this.scene.add(ceiling);
        room.meshes.push(ceiling);
        
        // Create walls with doors from SPZ data
        const doors = roomData.doors || [];
        const doorMap = {};
        doors.forEach(door => {
            doorMap[door.side] = door;
        });
        
        // North wall
        const northDoor = doorMap['north'];
        this.createWall(
            room, position.x, position.y + 2, position.z - roomSize/2,
            roomSize, 4, wallThickness, wallMaterial, 'north',
            northDoor ? northDoor.width : 0,
            northDoor ? northDoor.height : 0,
            noiseIntensity * 0.8, noiseFrequency,
            northDoor ? northDoor.exit : false
        );
        
        // South wall
        const southDoor = doorMap['south'];
        this.createWall(
            room, position.x, position.y + 2, position.z + roomSize/2,
            roomSize, 4, wallThickness, wallMaterial, 'south',
            southDoor ? southDoor.width : 0,
            southDoor ? southDoor.height : 0,
            noiseIntensity * 0.8, noiseFrequency,
            southDoor ? southDoor.exit : false
        );
        
        // West wall
        const westDoor = doorMap['west'];
        this.createWall(
            room, position.x - roomSize/2, position.y + 2, position.z,
            wallThickness, 4, roomSize, wallMaterial, 'west',
            westDoor ? westDoor.width : 0,
            westDoor ? westDoor.height : 0,
            noiseIntensity * 0.8, noiseFrequency,
            westDoor ? westDoor.exit : false
        );
        
        // East wall
        const eastDoor = doorMap['east'];
        this.createWall(
            room, position.x + roomSize/2, position.y + 2, position.z,
            wallThickness, 4, roomSize, wallMaterial, 'east',
            eastDoor ? eastDoor.width : 0,
            eastDoor ? eastDoor.height : 0,
            noiseIntensity * 0.8, noiseFrequency,
            eastDoor ? eastDoor.exit : false
        );
        
        // Add furniture from SPZ data
        if (roomData.furniture && Array.isArray(roomData.furniture)) {
            roomData.furniture.forEach(furniture => {
                this.createFurnitureFromSPZ(room, furniture, position);
            });
        }
        
        this.rooms.push(room);
        return room;
    }
    
    createFurnitureFromSPZ(room, furniture, roomPosition) {
        // Delegate to furniture factory
        this.furnitureFactory.createFurnitureFromSPZ(room, furniture, roomPosition);
    }
    
    getSharedMaterial(key, createFn) {
        if (!this.sharedMaterials[key]) {
            this.sharedMaterials[key] = createFn();
        }
        return this.sharedMaterials[key];
    }
    
    generateGaussianNoise(mean = 0, stdDev = 1) {
        let u1 = Math.random();
        let u2 = Math.random();
        while (u1 === 0) u1 = Math.random();
        const z0 = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
        const result = z0 * stdDev + mean;
        // Validate the result is a valid number
        return isFinite(result) ? result : 0;
    }
    
    applyGaussianNoise(geometry, intensity, frequency = 1) {
        const positionAttribute = geometry.attributes.position;
        const vertex = new THREE.Vector3();
        
        for (let i = 0; i < positionAttribute.count; i++) {
            vertex.fromBufferAttribute(positionAttribute, i);
            const noise1 = this.generateGaussianNoise(0, intensity);
            const noise2 = this.generateGaussianNoise(0, intensity * 0.5);
            const combinedNoise = noise1 + noise2;
            const newZ = vertex.z + combinedNoise;
            
            // Validate the new position is a valid number
            if (isFinite(newZ)) {
                positionAttribute.setZ(i, newZ);
            }
        }
        
        positionAttribute.needsUpdate = true;
        geometry.computeVertexNormals();
    }
    
    initializeAssetGeometries() {
        if (this.assetGeometries) return;
        
        // Initialize geometries using FurnitureFactory
        this.assetGeometries = FurnitureFactory.initializeAssetGeometries();
        
        // Create furniture factory instance
        this.furnitureFactory = new FurnitureFactory(
            this.scene,
            this.sharedMaterials,
            this.assetGeometries
        );
    }
    
    createWall(room, x, y, z, width, height, depth, material, side, doorWidth = 0, doorHeight = 0, noiseIntensity = 0, noiseFrequency = 1, isExitDoor = false) {
        if (doorWidth > 0 && doorHeight > 0) {
            // Determine if this is a north/south wall or east/west wall
            const isNorthSouth = (side === 'north' || side === 'south');
            
            // For north/south: door cuts into width dimension (horizontal)
            // For east/west: door cuts into depth dimension (horizontal along wall)
            const wallSpan = isNorthSouth ? width : depth;
            const wallThick = isNorthSouth ? depth : width;
            
            // Calculate wall segments around the door
            const leftSpan = (wallSpan - doorWidth) / 2;
            const rightSpan = leftSpan;
            const topHeight = height - doorHeight;
            
            // Create wall segments with correct orientation
            let leftGeometry, rightGeometry, topGeometry;
            
            if (isNorthSouth) {
                // North/South walls: door cuts horizontally (X axis)
                leftGeometry = new THREE.BoxGeometry(leftSpan, height, wallThick, Math.max(1, Math.floor(leftSpan * 2)), Math.max(1, Math.floor(height * 2)), 1);
                rightGeometry = new THREE.BoxGeometry(rightSpan, height, wallThick, Math.max(1, Math.floor(rightSpan * 2)), Math.max(1, Math.floor(height * 2)), 1);
                topGeometry = new THREE.BoxGeometry(doorWidth, topHeight, wallThick, Math.max(1, Math.floor(doorWidth * 2)), Math.max(1, Math.floor(topHeight * 2)), 1);
            } else {
                // East/West walls: door cuts horizontally (Z axis)
                leftGeometry = new THREE.BoxGeometry(wallThick, height, leftSpan, Math.max(1, Math.floor(wallThick * 2)), Math.max(1, Math.floor(height * 2)), Math.max(1, Math.floor(leftSpan * 2)));
                rightGeometry = new THREE.BoxGeometry(wallThick, height, rightSpan, Math.max(1, Math.floor(wallThick * 2)), Math.max(1, Math.floor(height * 2)), Math.max(1, Math.floor(rightSpan * 2)));
                topGeometry = new THREE.BoxGeometry(wallThick, topHeight, doorWidth, Math.max(1, Math.floor(wallThick * 2)), Math.max(1, Math.floor(topHeight * 2)), Math.max(1, Math.floor(doorWidth * 2)));
            }
            
            if (noiseIntensity > 0) {
                this.applyGaussianNoise(leftGeometry, noiseIntensity, noiseFrequency);
                this.applyGaussianNoise(rightGeometry, noiseIntensity, noiseFrequency);
                this.applyGaussianNoise(topGeometry, noiseIntensity, noiseFrequency);
            }
            
            // Position wall segments
            const leftWall = new THREE.Mesh(leftGeometry, material);
            const rightWall = new THREE.Mesh(rightGeometry, material);
            const topWall = new THREE.Mesh(topGeometry, material);
            
            if (isNorthSouth) {
                // North/South: segments along X axis
                leftWall.position.set(x - doorWidth/2 - leftSpan/2, y, z);
                rightWall.position.set(x + doorWidth/2 + rightSpan/2, y, z);
                topWall.position.set(x, y + doorHeight/2 + topHeight/2, z);
            } else {
                // East/West: segments along Z axis
                leftWall.position.set(x, y, z - doorWidth/2 - leftSpan/2);
                rightWall.position.set(x, y, z + doorWidth/2 + rightSpan/2);
                topWall.position.set(x, y + doorHeight/2 + topHeight/2, z);
            }
            
            leftWall.matrixAutoUpdate = false;
            leftWall.updateMatrix();
            this.scene.add(leftWall);
            room.meshes.push(leftWall);
            
            rightWall.matrixAutoUpdate = false;
            rightWall.updateMatrix();
            this.scene.add(rightWall);
            room.meshes.push(rightWall);
            
            topWall.matrixAutoUpdate = false;
            topWall.updateMatrix();
            this.scene.add(topWall);
            room.meshes.push(topWall);
            
            // Create doorframe that bridges the gap between rooms
            const frameColor = isExitDoor ? 0x000000 : 0x8B4513;
            const doorFrameMaterial = this.getSharedMaterial(isExitDoor ? 'exitDoorFrame' : 'doorFrame', () => {
                return new THREE.MeshLambertMaterial({ 
                    color: frameColor,
                    flatShading: true
                });
            });
            
            // Frame dimensions
            const frameThickness = 0.15;
            // Frame depth should bridge the gap: current wall + gap + adjacent wall
            const frameDepth = wallThick + room.wallThickness * 2;
            
            // Create frame geometries based on orientation
            let frameSideGeometry, frameTopGeometry;
            
            if (isNorthSouth) {
                // North/South: frame extends in Z direction
                frameSideGeometry = new THREE.BoxGeometry(frameThickness, doorHeight, frameDepth);
                frameTopGeometry = new THREE.BoxGeometry(doorWidth + frameThickness * 2, frameThickness, frameDepth);
            } else {
                // East/West: frame extends in X direction
                frameSideGeometry = new THREE.BoxGeometry(frameDepth, doorHeight, frameThickness);
                frameTopGeometry = new THREE.BoxGeometry(frameDepth, frameThickness, doorWidth + frameThickness * 2);
            }
            
            // Position frames - fix positioning to avoid interference with door opening
            const frameLeft = new THREE.Mesh(frameSideGeometry, doorFrameMaterial);
            const frameRight = new THREE.Mesh(frameSideGeometry.clone(), doorFrameMaterial);
            const frameTop = new THREE.Mesh(frameTopGeometry, doorFrameMaterial);

            if (isNorthSouth) {
                // North/South: frame sides along X axis, positioned outside door opening
                frameLeft.position.set(x - doorWidth/2 - frameThickness/2, y - height/2 + doorHeight/2, z);
                frameRight.position.set(x + doorWidth/2 + frameThickness/2, y - height/2 + doorHeight/2, z);
                frameTop.position.set(x, y - height/2 + doorHeight + frameThickness/2, z);
            } else {
                // East/West: frame sides along Z axis, positioned outside door opening
                frameLeft.position.set(x, y - height/2 + doorHeight/2, z - doorWidth/2 - frameThickness/2);
                frameRight.position.set(x, y - height/2 + doorHeight/2, z + doorWidth/2 + frameThickness/2);
                frameTop.position.set(x, y - height/2 + doorHeight + frameThickness/2, z);
            }
            
            frameLeft.matrixAutoUpdate = false;
            frameLeft.updateMatrix();
            this.scene.add(frameLeft);
            room.meshes.push(frameLeft);
            
            frameRight.matrixAutoUpdate = false;
            frameRight.updateMatrix();
            this.scene.add(frameRight);
            room.meshes.push(frameRight);
            
            frameTop.matrixAutoUpdate = false;
            frameTop.updateMatrix();
            this.scene.add(frameTop);
            room.meshes.push(frameTop);
            
            // Store door info - fix door position for proper collision detection
            let doorX = x, doorZ = z;
            if (isNorthSouth) {
                // North/South walls: door is centered on X axis at wall position
                doorX = x;
                doorZ = z;
            } else {
                // East/West walls: door is centered on Z axis at wall position
                doorX = x;
                doorZ = z;
            }

            room.doors.push({
                side: side,
                x: doorX,
                y: y - height/2 + doorHeight/2,
                z: doorZ,
                width: doorWidth,
                height: doorHeight,
                isExit: isExitDoor
            });
        } else {
            // Solid wall (no door)
            const segments = Math.max(1, Math.floor(Math.max(width, height) * 2));
            const wallGeometry = new THREE.BoxGeometry(width, height, depth, segments, segments, 1);
            if (noiseIntensity > 0) {
                this.applyGaussianNoise(wallGeometry, noiseIntensity, noiseFrequency);
            }
            
            const wall = new THREE.Mesh(wallGeometry, material);
            wall.position.set(x, y, z);
            wall.matrixAutoUpdate = false;
            wall.updateMatrix();
            this.scene.add(wall);
            room.meshes.push(wall);
        }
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
                case 'Space':
                    // Check if level complete screen is visible
                    const levelCompleteScreen = document.getElementById('level-complete-screen');
                    if (levelCompleteScreen && levelCompleteScreen.style.display === 'flex') {
                        event.preventDefault();
                        this.hideLevelCompleteScreen();
                    }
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
        if (!this.spzData || this.gameOver) return; // No environment loaded or game over
        
        // Check cooldown - prevent rapid re-triggering
        const now = performance.now();
        if (this.transitionCooldown && (now - this.lastTransitionTime) < this.transitionCooldownDuration) {
            return; // Still in cooldown
        }
 
        const currentRoom = this.rooms[this.currentRoomIndex];
        const playerPos = this.controls.object.position;
        
        // Debug: log room doors once per room
        if (!currentRoom.doorsLogged) {
            console.log(`Current room ${this.currentRoomIndex} (${currentRoom.name}) has ${currentRoom.doors.length} doors:`, 
                currentRoom.doors.map(d => ({ side: d.side, isExit: d.isExit })));
            currentRoom.doorsLogged = true;
        }
        
        for (const door of currentRoom.doors) {
            const distX = Math.abs(playerPos.x - door.x);
            const distZ = Math.abs(playerPos.z - door.z);
            const distY = Math.abs(playerPos.y - door.y);
            

            // Tighter threshold for more precise door detection
            const alignmentThreshold = door.width / 2 + 0.5; // Must be aligned with door width
            const depthThreshold = 0.5; // Must be very close to door plane
            
            if (distY < door.height / 2 + 0.5) {
                let shouldTransition = false;
                let transitionDirection = null;
                
                if (door.side === 'north') {
                    // For north doors: check X alignment and Z crossing
                    if (distX < alignmentThreshold && Math.abs(playerPos.z - door.z) < depthThreshold) {
                        shouldTransition = true;
                        transitionDirection = 'north';
                    }
                } else if (door.side === 'south') {
                    // For south doors: check X alignment and Z crossing
                    if (distX < alignmentThreshold && Math.abs(playerPos.z - door.z) < depthThreshold) {
                        shouldTransition = true;
                        transitionDirection = 'south';
                    }
                } else if (door.side === 'east') {
                    // For east doors: check Z alignment and X crossing
                    if (distZ < alignmentThreshold && Math.abs(playerPos.x - door.x) < depthThreshold) {
                        shouldTransition = true;
                        transitionDirection = 'east';
                    }
                } else if (door.side === 'west') {
                    // For west doors: check Z alignment and X crossing
                    if (distZ < alignmentThreshold && Math.abs(playerPos.x - door.x) < depthThreshold) {
                        shouldTransition = true;
                        transitionDirection = 'west';
                    }
                }
                
                if (shouldTransition) {
                    // Set cooldown
                    this.transitionCooldown = true;
                    this.lastTransitionTime = now;
                    
                    console.log('Door transition detected:', { 
                        side: door.side, 
                        isExit: door.isExit,
                        direction: transitionDirection 
                    });
                    
                    if (door.isExit) {
                        console.log('Exiting through exit door!');
                        this.exitDroom();
                    } else {
                        console.log(`Transitioning through ${transitionDirection} door`);
                        this.tryEnterAdjacentRoom(door.side, currentRoom);
                    }
                    
                    // Reset cooldown after duration
                    setTimeout(() => {
                        this.transitionCooldown = false;
                    }, this.transitionCooldownDuration);
                }
            }
        }
    }
    
    async exitDroom() {
        console.log('exitDroom() called - stopping timer and showing level complete screen');
        // Stop the timer
        this.timerActive = false;

        // Show level complete screen with collection stats
        this.showLevelCompleteScreen();
    }
    
    showLevelCompleteScreen() {
        console.log('showLevelCompleteScreen() called');
        let screen = document.getElementById('level-complete-screen');
        
        // If screen doesn't exist, create it dynamically
        if (!screen) {
            console.warn('Level complete screen not found in DOM, creating dynamically...');
            screen = document.createElement('div');
            screen.id = 'level-complete-screen';
            screen.style.cssText = 'position: absolute; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0, 0, 0, 0.95); display: flex; align-items: center; justify-content: center; z-index: 2000; flex-direction: column; backdrop-filter: blur(10px);';
            screen.innerHTML = `
                <div style="text-align: center; max-width: 600px; padding: 40px;">
                    <h1 style="font-size: 64px; color: #4CAF50; margin-bottom: 20px; font-weight: bold; text-shadow: 0 0 20px rgba(76, 175, 80, 0.5);">LEVEL COMPLETE!</h1>
                    <div style="font-size: 32px; color: #fff; margin-bottom: 30px;">
                        <span style="color: #4CAF50; font-weight: bold;" id="items-found-count">0</span> 
                        <span style="color: #888;">out of</span> 
                        <span style="color: #fff; font-weight: bold;" id="items-total-count">0</span> 
                        <span style="color: #888;">items found</span>
                    </div>
                    <div id="collected-items-list" style="display: flex; flex-wrap: wrap; gap: 15px; justify-content: center; margin: 30px 0; max-height: 200px; overflow-y: auto;"></div>
                    <div style="margin-top: 40px;">
                        <p style="color: #888; font-size: 18px; margin-bottom: 15px;">Press <span style="color: #4CAF50; font-weight: bold; background: rgba(76, 175, 80, 0.2); padding: 5px 15px; border-radius: 5px;">SPACEBAR</span> to continue</p>
                    </div>
                </div>
            `;
            document.body.appendChild(screen);
        }
        
        const itemsFound = document.getElementById('items-found-count');
        const itemsTotal = document.getElementById('items-total-count');
        const itemsList = document.getElementById('collected-items-list');
        
        console.log('Level complete screen elements:', {
            screen: !!screen,
            itemsFound: !!itemsFound,
            itemsTotal: !!itemsTotal,
            itemsList: !!itemsList
        });
        
        // Get stats from collectibles factory
        const stats = this.collectiblesFactory ? this.collectiblesFactory.getStats() : { collected: 0, total: 0, items: [] };
        
        itemsFound.textContent = stats.collected;
        itemsTotal.textContent = stats.total;
        
        // Clear and populate items list
        itemsList.innerHTML = '';
        stats.items.forEach(item => {
            const itemDiv = document.createElement('div');
            itemDiv.className = 'collected-item-display';
            itemDiv.innerHTML = `
                <div class="item-icon" style="background-color: #${item.color.toString(16).padStart(6, '0')}"></div>
                <span>${item.name}</span>
            `;
            itemsList.appendChild(itemDiv);
        });
        
        screen.style.display = 'flex';
        console.log('Level complete screen displayed with', stats.collected, 'of', stats.total, 'items');
        
        // Unlock pointer
        if (this.controls.isLocked) {
            this.controls.unlock();
        }
    }
    
    hideLevelCompleteScreen() {
        document.getElementById('level-complete-screen').style.display = 'none';
        // Continue to next level
        this.loadNextDroom();
    }
    
    

    async tryEnterAdjacentRoom(doorSide, currentRoom) {
        // Find adjacent room based on door direction
        // Instead of using calculated spacing, search for the nearest room in the direction of the door
        let targetRooms = [];
        const searchTolerance = 0.2; // Tolerance for alignment perpendicular to door direction
        
        switch (doorSide) {
            case 'north':
                // Find rooms with same X, but smaller Z (north is negative Z)
                targetRooms = this.rooms.filter(room => 
                    Math.abs(room.offsetX - currentRoom.offsetX) < searchTolerance && 
                    room.offsetZ < currentRoom.offsetZ - 1 // Must be at least 1 unit away
                );
                // Sort by Z descending (closest to current room first)
                targetRooms.sort((a, b) => b.offsetZ - a.offsetZ);
                break;
            case 'south':
                // Find rooms with same X, but larger Z (south is positive Z)
                targetRooms = this.rooms.filter(room => 
                    Math.abs(room.offsetX - currentRoom.offsetX) < searchTolerance && 
                    room.offsetZ > currentRoom.offsetZ + 1
                );
                // Sort by Z ascending (closest to current room first)
                targetRooms.sort((a, b) => a.offsetZ - b.offsetZ);
                break;
            case 'east':
                // Find rooms with same Z, but larger X (east is positive X)
                targetRooms = this.rooms.filter(room => 
                    Math.abs(room.offsetZ - currentRoom.offsetZ) < searchTolerance && 
                    room.offsetX > currentRoom.offsetX + 1
                );
                // Sort by X ascending (closest to current room first)
                targetRooms.sort((a, b) => a.offsetX - b.offsetX);
                break;
            case 'west':
                // Find rooms with same Z, but smaller X (west is negative X)
                targetRooms = this.rooms.filter(room => 
                    Math.abs(room.offsetZ - currentRoom.offsetZ) < searchTolerance && 
                    room.offsetX < currentRoom.offsetX - 1
                );
                // Sort by X descending (closest to current room first)
                targetRooms.sort((a, b) => b.offsetX - a.offsetX);
                break;
        }
        
        console.log(`Looking for room ${doorSide} of ${currentRoom.name} at (${currentRoom.offsetX}, ${currentRoom.offsetZ})`);
        console.log(`Found ${targetRooms.length} potential rooms:`, targetRooms.map(r => `${r.name} at (${r.offsetX}, ${r.offsetZ})`));
        
        // Take the closest room in the direction (first in sorted array)
        const adjacentRoom = targetRooms[0];
        
        if (adjacentRoom) {
            // Verify the adjacent room has a connecting door on the opposite side
            const oppositeSide = {
                'north': 'south',
                'south': 'north',
                'east': 'west',
                'west': 'east'
            }[doorSide];
            
            const hasConnectingDoor = adjacentRoom.doors.some(door => door.side === oppositeSide);
            
            if (hasConnectingDoor) {
                const newIndex = this.rooms.indexOf(adjacentRoom);
                if (newIndex !== this.currentRoomIndex) {
                    this.currentRoomIndex = newIndex;
                    this.roomsVisited++;
                    document.getElementById('settings-room-number').textContent = this.roomsVisited;
                    this.showToast(`Entered: ${adjacentRoom.name}`);

                    console.log('Entered room:', adjacentRoom.name);                
                    // Update AI prompt based on room's prompt field
                    if (this.streamId && adjacentRoom.prompt) {
                        console.log('Updating AI prompt to:', adjacentRoom.prompt);
                        await this.updateParameters(adjacentRoom.prompt);
                    }
                }
            } else {
                console.log(`Adjacent room ${adjacentRoom.name} found but no connecting door on ${oppositeSide} side`);
            }
        } else {
            console.log(`No adjacent room found ${doorSide} of ${currentRoom.name}`);
        }
    }
    
    showToast(message) {
        const toastContainer = document.getElementById('toast-container');
        const toast = document.createElement('div');
        toast.className = 'toast';
        toast.textContent = message;
        toastContainer.appendChild(toast);
        
        setTimeout(() => {
            toast.remove();
        }, 3000);
    }
    
    showCenterToast(message) {
        const toast = document.createElement('div');
        toast.className = 'center-toast';
        toast.textContent = message;
        document.body.appendChild(toast);
        
        setTimeout(() => {
            toast.remove();
        }, 4000);
    }
    
    async showTransition(message) {
        const overlay = document.getElementById('transition-overlay');
        const text = document.getElementById('transition-text');
        
        text.textContent = message;
        overlay.classList.add('show');
        
        // Fade in
        await this.fadeElement(overlay, 0, 1, 500);
        
        // Show text
        await this.fadeElement(text, 0, 1, 500);
        
        // Hold for dramatic effect
        await this.delay(1500);
        
        // Fade out text
        await this.fadeElement(text, 1, 0, 500);
        
        // Fade out overlay
        await this.fadeElement(overlay, 1, 0, 500);
        
        overlay.classList.remove('show');
    }
    
    fadeElement(element, startOpacity, endOpacity, duration) {
        return new Promise((resolve) => {
            const startTime = performance.now();
            const animate = (currentTime) => {
                const elapsed = currentTime - startTime;
                const progress = Math.min(elapsed / duration, 1);
                element.style.opacity = startOpacity + (endOpacity - startOpacity) * progress;
                
                if (progress < 1) {
                    requestAnimationFrame(animate);
                } else {
                    resolve();
                }
            };
            requestAnimationFrame(animate);
        });
    }
    
    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
    
    startTimer() {
        this.timeRemaining = 60;
        this.timerActive = true;
        this.lastTimerUpdate = performance.now();
        this.updateTimerDisplay();
    }
    
    updateTimer(currentTime) {
        if (!this.timerActive || this.gameOver) return;
        
        const deltaTime = (currentTime - this.lastTimerUpdate) / 1000;
        this.lastTimerUpdate = currentTime;
        
        this.timeRemaining -= deltaTime;
        
        if (this.timeRemaining <= 0) {
            this.timeRemaining = 0;
            this.timerActive = false;
            this.triggerGameOver();
        }
        
        this.updateTimerDisplay();
        this.updateVignette();
        this.updateDenoiseParameter();
    }
    
    updateTimerDisplay() {
        const timerValue = document.getElementById('timer-value');
        const seconds = Math.ceil(this.timeRemaining);
        timerValue.textContent = seconds;
        
        // Change color based on time remaining
        const timerDisplay = document.getElementById('timer-display');
        if (seconds <= 5) {
            timerDisplay.style.color = '#ff0000';
            timerDisplay.style.borderColor = 'rgba(255, 0, 0, 0.5)';
        } else if (seconds <= 10) {
            timerDisplay.style.color = '#ff9900';
            timerDisplay.style.borderColor = 'rgba(255, 153, 0, 0.5)';
        } else {
            timerDisplay.style.color = '#ffffff';
            timerDisplay.style.borderColor = 'rgba(255, 255, 255, 0.2)';
        }
    }
    
    updateVignette() {
        if (this.timeRemaining <= 5) {
            // Scale from 0 to 1 as time goes from 5 to 0
            const vignetteStrength = 1 - (this.timeRemaining / 5);
            document.getElementById('vignette-overlay').style.opacity = vignetteStrength.toString();
        } else {
            document.getElementById('vignette-overlay').style.opacity = '0';
        }
    }
    
    updateDenoiseParameter() {
        if (!this.streamId) return;
        
        // Calculate delta based on time: 0.2 at 60s, 1.0 at 0s
        // Linear interpolation: delta = 0.2 + (1.0 - 0.2) * (1 - timeRemaining/60)
        const normalizedTime = Math.max(0, Math.min(1, this.timeRemaining / 60));
        const delta = 0.2 + (1.0 - 0.2) * (1 - normalizedTime);
        
        // Only update if delta changed significantly (avoid too many API calls)
        if (!this.lastDelta || Math.abs(delta - this.lastDelta) > 0.05) {
            this.lastDelta = delta;
            this.updateParametersWithDelta(delta);
        }
    }
    
    async updateParametersWithDelta(delta) {
        if (!this.streamId) return;
        
        const apiKey = document.getElementById('apiKey').value.trim();
        if (!apiKey) return;
        
        const pipelineParamsText = document.getElementById('pipelineParams').value.trim();
        
        let pipelineParams = {
            seed: 42,
            delta: delta,
            width: 512,
            height: 512,
            prompt: "Room",
            model_id: 'stabilityai/sdxl-turbo',
            lora_dict: null,
            ip_adapter: {
                type: 'regular',
                scale: 1,
                enabled: false
            },
            controlnets: [
                {
                    enabled: true,
                    model_id: 'xinsir/controlnet-depth-sdxl-1.0',
                    preprocessor: 'depth_tensorrt',
                    conditioning_scale: 0.58,
                    preprocessor_params: {},
                    control_guidance_end: 1,
                    control_guidance_start: 0
                },
                {
                    enabled: true,
                    model_id: 'xinsir/controlnet-canny-sdxl-1.0',
                    preprocessor: 'canny',
                    conditioning_scale: 0,
                    preprocessor_params: {
                        low_threshold: 100,
                        high_threshold: 200
                    },
                    control_guidance_end: 1,
                    control_guidance_start: 0
                },
                {
                    enabled: true,
                    model_id: 'xinsir/controlnet-tile-sdxl-1.0',
                    preprocessor: 'feedback',
                    conditioning_scale: 0.21,
                    preprocessor_params: {
                        feedback_strength: 0.5
                    },
                    control_guidance_end: 1,
                    control_guidance_start: 0
                }
            ],
            acceleration: 'tensorrt',
            do_add_noise: true,
            t_index_list: [5],
            use_lcm_lora: true,
            guidance_scale: 1,
            negative_prompt: "blurry, low quality, flat, 2d",
            num_inference_steps: 50,
            use_denoising_batch: true,
            normalize_seed_weights: true,
            normalize_prompt_weights: true,
            seed_interpolation_method: 'linear',
            ip_adapter_style_image_url: 'https://storage.googleapis.com/thom-vod-testing/style-presets/default_preset.png',
            enable_similar_image_filter: false,
            prompt_interpolation_method: 'linear',
            similar_image_filter_threshold: 0.98,
            similar_image_filter_max_skip_frame: 10
        };
        
        if (pipelineParamsText) {
            try {
                const customParams = JSON.parse(pipelineParamsText);
                pipelineParams = { ...pipelineParams, ...customParams, delta: delta };
            } catch (error) {
                console.error('Error parsing custom pipeline parameters:', error);
            }
        }
        
        const params = {
            model_id: 'streamdiffusion-sdxl',
            pipeline: 'live-video-to-video',
            params: pipelineParams
        };
        
        try {
            const response = await fetch(
                `https://api.daydream.live/beta/streams/${this.streamId}/prompts`,
                {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${apiKey}`,
                    },
                    body: JSON.stringify(params),
                }
            );
            
            if (!response.ok) {
                const errorText = await response.text();
                console.error('Parameter update failed:', errorText);
            }
        } catch (error) {
            console.error('Error updating parameters:', error);
        }
    }
    
    async triggerGameOver() {
        this.gameOver = true;
        this.timerActive = false;

        // Show "You woke up" transition
        await this.showTransition('You woke up');

        // Redirect to loading.html
        // window.location.href = 'loading.html';
        // GOTO first droom
        this.loadNextDroom(0);
    }

    endGame() {
        this.gameOver = true;
        this.timerActive = false;

        // Show victory/game complete screen (reuse game over screen but with different message)
        document.getElementById('game-over-screen').style.display = 'flex';
        document.getElementById('game-over-title').textContent = 'Congratulations!';
        document.getElementById('game-over-message').textContent = 'You have completed all dream environments!';

        // Unlock pointer controls
        if (this.controls.isLocked) {
            this.controls.unlock();
        }

        // Load the first droom in sequence
        this.loadNextDroom(0);
    }
    
    checkWallCollisions() {
        if (this.rooms.length === 0) return;
        
        const currentRoom = this.rooms[this.currentRoomIndex];
        const playerPos = this.controls.object.position;
        const roomSize = currentRoom.size;
        const halfSize = roomSize / 2;
        
        // Base collision bounds
        const minX = currentRoom.offsetX - halfSize + this.collisionRadius;
        const maxX = currentRoom.offsetX + halfSize - this.collisionRadius;
        const minZ = currentRoom.offsetZ - halfSize + this.collisionRadius;
        const maxZ = currentRoom.offsetZ + halfSize - this.collisionRadius;
        
        // Check if player is in a doorway with tighter, more precise bounds
        let inDoorway = false;
        const doorwayDepthThreshold = 1.5; // How far from door plane to allow passage
        const doorwayWidthMargin = 0.8; // Extra margin beyond door width
        
        // Check current room's doors
        currentRoom.doors.forEach(door => {
            const distX = Math.abs(playerPos.x - door.x);
            const distZ = Math.abs(playerPos.z - door.z);
            
            if (door.side === 'north' || door.side === 'south') {
                // For north/south doors, check X alignment (width) and Z proximity (depth)
                if (distX < (door.width / 2 + doorwayWidthMargin) && 
                    distZ < doorwayDepthThreshold) {
                    inDoorway = true;
                }
            } else {
                // For east/west doors, check Z alignment (width) and X proximity (depth)
                if (distZ < (door.width / 2 + doorwayWidthMargin) && 
                    distX < doorwayDepthThreshold) {
                    inDoorway = true;
                }
            }
        });
        
        // Also check adjacent rooms' doors to allow entry from outside
        if (!inDoorway) {
            const spacing = currentRoom.spacing || (currentRoom.size + currentRoom.wallThickness * 3 + 0.1);
            const tolerance = 0.1;
            
            // Check all adjacent rooms
            this.rooms.forEach(room => {
                if (room === currentRoom) return;
                
                // Check if this room is adjacent to current room
                const isAdjacent = 
                    (Math.abs(room.offsetX - currentRoom.offsetX) < tolerance && Math.abs(room.offsetZ - currentRoom.offsetZ - spacing) < tolerance) || // south
                    (Math.abs(room.offsetX - currentRoom.offsetX) < tolerance && Math.abs(room.offsetZ - currentRoom.offsetZ + spacing) < tolerance) || // north
                    (Math.abs(room.offsetX - currentRoom.offsetX - spacing) < tolerance && Math.abs(room.offsetZ - currentRoom.offsetZ) < tolerance) || // east
                    (Math.abs(room.offsetX - currentRoom.offsetX + spacing) < tolerance && Math.abs(room.offsetZ - currentRoom.offsetZ) < tolerance);   // west
                
                if (isAdjacent) {
                    // Check this adjacent room's doors
                    room.doors.forEach(door => {
                        const distX = Math.abs(playerPos.x - door.x);
                        const distZ = Math.abs(playerPos.z - door.z);
                        
                        if (door.side === 'north' || door.side === 'south') {
                            if (distX < (door.width / 2 + doorwayWidthMargin) && 
                                distZ < doorwayDepthThreshold) {
                                inDoorway = true;
                            }
                        } else {
                            if (distZ < (door.width / 2 + doorwayWidthMargin) && 
                                distX < doorwayDepthThreshold) {
                                inDoorway = true;
                            }
                        }
                    });
                }
            });
        }
        
        // Only apply wall collisions if not in a doorway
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
            
            const info = this.renderer.info;
            
            // Update stats in settings panel (if elements exist)
            const fpsEl = document.getElementById('settings-fps');
            const callsEl = document.getElementById('settings-calls');
            const trianglesEl = document.getElementById('settings-triangles');
            
            if (fpsEl) fpsEl.textContent = this.fps;
            if (callsEl) callsEl.textContent = info.render.calls;
            if (trianglesEl) trianglesEl.textContent = info.render.triangles;
            
            // Also update old stats div if visible
            const statsDiv = document.getElementById('stats');
            if (statsDiv && statsDiv.style.display !== 'none') {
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
    
    // Daydream API Integration Methods
    
    // Animation function to keep canvas stream alive
    animateCanvas() {
        this.animationTime += 0.016; // ~60fps
        
        // For Three.js WebGL renderer, we don't need to manually draw anything
        // The renderer already produces frames continuously
        // We just need to ensure the animation loop keeps running
        
        this.animationId = requestAnimationFrame(() => this.animateCanvas());
    }
    
    // Start canvas streaming
    startCanvasStream() {
        try {
            // Check if we're in a secure context (required for WebRTC)
            if (!window.isSecureContext) {
                throw new Error(
                    'WebRTC requires HTTPS or localhost. Please serve this page over HTTPS or from localhost.'
                );
            }
            
            // Start continuous animation to keep stream alive
            this.animateCanvas();
            
            // Create the stream - simplified like working example
            this.stream = this.renderer.domElement.captureStream(30); // 30 FPS
            console.log('Canvas stream created successfully with continuous animation');
        } catch (error) {
            console.error('Failed to create canvas stream:', error);
            this.updateStreamStatus(`Failed to create canvas stream: ${error.message}`, 'error');
        }
    }
    
    // WebRTC streaming setup
    async setupWebRTCStreaming(whipUrl) {
        try {
            console.log('Setting up WebRTC streaming to:', whipUrl);
            
            // Capture the canvas as a stream
            this.stream = this.renderer.domElement.captureStream(30); // 30 FPS
            console.log('Canvas stream created with tracks:', this.stream.getTracks().length);
            
            // Create peer connection
            this.peerConnection = new RTCPeerConnection({
                iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
            });
            
            // Add the canvas stream tracks to peer connection
            this.stream.getTracks().forEach((track) => {
                console.log('Adding track to peer connection:', track.kind, track.label);
                this.peerConnection.addTrack(track, this.stream);
            });
            
            // Create offer and set local description
            const offer = await this.peerConnection.createOffer();
            await this.peerConnection.setLocalDescription(offer);
            console.log('Created WebRTC offer');
            
            // Send offer to WHIP endpoint
            console.log('Sending offer to WHIP endpoint...');
            const response = await fetch(whipUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/sdp',
                },
                body: offer.sdp,
            });
            
            console.log('WHIP response status:', response.status);
            
            if (!response.ok) {
                const errorText = await response.text();
                console.error('WHIP error response:', errorText);
                throw new Error(`WHIP error! status: ${response.status} - ${errorText}`);
            }
            
            const answerSdp = await response.text();
            console.log('Received WHIP answer, setting remote description...');
            await this.peerConnection.setRemoteDescription({
                type: 'answer',
                sdp: answerSdp,
            });
            
            console.log('WebRTC connection established successfully');
            this.updateStreamStatus('Canvas streaming to AI pipeline active!', 'success');
        } catch (error) {
            console.error('WebRTC setup error:', error);
            this.updateStreamStatus('Canvas streaming setup failed: ' + error.message, 'error');
        }
    }
    
    // Create Daydream stream
    async createStream() {
        const apiKey = document.getElementById('apiKey').value.trim();
        
        if (!apiKey || apiKey === 'Enter your Daydream API key') {
            this.updateStreamStatus('Please enter a valid API key', 'error');
            return;
        }
        
        this.updateStreamStatus('Creating AI stream...', 'warning');
        
        try {
            const response = await fetch('https://api.daydream.live/v1/streams', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${apiKey}`,
                },
                body: JSON.stringify({
                    pipeline_id: 'pip_SDXL-turbo',
                }),
            });
            
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            
            const streamData = await response.json();
            this.streamId = streamData.id;
            const outputPlaybackId = streamData.output_playback_id;
            
            this.updateStreamStatus('Stream created! Setting up canvas streaming...', 'success');
            
            // Set up WebRTC streaming to send canvas to StreamDiffusion
            await this.setupWebRTCStreaming(streamData.whip_url);
            
            // Show AI output in main canvas area
            const playbackUrl = `https://lvpr.tv/?v=${outputPlaybackId}&lowLatency=force`;
            console.log('Setting AI output to main canvas:', playbackUrl);
            
            this.showAIOutputInMainCanvas(playbackUrl);
            
            document.getElementById('updateParamsBtn').disabled = false;
            
            // Set initial parameters after a short delay
            console.log('Will submit initial parameters in 2 seconds...');
            setTimeout(async () => {
                console.log('Submitting initial parameters...');
                await this.updateParameters();
            }, 2000);
            
        } catch (error) {
            console.error('Error creating stream:', error);
            this.updateStreamStatus('Failed to create stream: ' + error.message, 'error');
        }
    }
    
    // Update AI parameters
    async updateParameters(customPrompt = null) {
        if (!this.streamId) {
            this.updateStreamStatus('No active stream to update', 'error');
            return;
        }
        
        const apiKey = document.getElementById('apiKey').value.trim();
        const pipelineParamsText = document.getElementById('pipelineParams').value.trim();
        
        console.log('updateParameters called with:', {
            streamId: this.streamId,
            hasCustomParams: !!pipelineParamsText,
            customPrompt: customPrompt
        });
        
        // Default pipeline parameters (SDXL-turbo)
        let pipelineParams = {
            seed: 42,
            delta: 0.7,
            width: 512,
            height: 512,
            prompt: customPrompt || "Room",
            model_id: 'stabilityai/sdxl-turbo',
            lora_dict: null,
            ip_adapter: {
                type: 'regular',
                scale: 1,
                enabled: false
            },
            controlnets: [
                {
                    enabled: true,
                    model_id: 'xinsir/controlnet-depth-sdxl-1.0',
                    preprocessor: 'depth_tensorrt',
                    conditioning_scale: 0.58,
                    preprocessor_params: {},
                    control_guidance_end: 1,
                    control_guidance_start: 0
                },
                {
                    enabled: true,
                    model_id: 'xinsir/controlnet-canny-sdxl-1.0',
                    preprocessor: 'canny',
                    conditioning_scale: 0,
                    preprocessor_params: {
                        low_threshold: 100,
                        high_threshold: 200
                    },
                    control_guidance_end: 1,
                    control_guidance_start: 0
                },
                {
                    enabled: true,
                    model_id: 'xinsir/controlnet-tile-sdxl-1.0',
                    preprocessor: 'feedback',
                    conditioning_scale: 0.21,
                    preprocessor_params: {
                        feedback_strength: 0.5
                    },
                    control_guidance_end: 1,
                    control_guidance_start: 0
                }
            ],
            acceleration: 'tensorrt',
            do_add_noise: true,
            t_index_list: [5],
            use_lcm_lora: true,
            guidance_scale: 1,
            negative_prompt: "blurry, low quality, flat, 2d",
            num_inference_steps: 50,
            use_denoising_batch: true,
            normalize_seed_weights: true,
            normalize_prompt_weights: true,
            seed_interpolation_method: 'linear',
            ip_adapter_style_image_url: 'https://storage.googleapis.com/thom-vod-testing/style-presets/default_preset.png',
            enable_similar_image_filter: false,
            prompt_interpolation_method: 'linear',
            similar_image_filter_threshold: 0.98,
            similar_image_filter_max_skip_frame: 10
        };
        
        // If custom JSON is provided, parse and merge it
        if (pipelineParamsText) {
            try {
                const customParams = JSON.parse(pipelineParamsText);
                // Merge custom params with defaults, custom takes precedence
                pipelineParams = { ...customParams, ...pipelineParams };
                console.log('Using custom pipeline parameters:', customParams);
            } catch (error) {
                console.error('Error parsing custom pipeline parameters:', error);
                this.updateStreamStatus('Invalid JSON in pipeline parameters', 'error');
                return;
            }
        }
        
        const params = {
            model_id: 'streamdiffusion-sdxl',
            pipeline: 'live-video-to-video',
            params: pipelineParams
        };
        
        try {
            this.updateStreamStatus('Updating parameters...', 'warning');
            console.log('Sending parameters to stream:', params);
            
            const response = await fetch(
                `https://api.daydream.live/beta/streams/${this.streamId}/prompts`,
                {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${apiKey}`,
                    },
                    body: JSON.stringify(params),
                }
            );
            
            console.log('Parameter update response status:', response.status);
            
            if (!response.ok) {
                const errorText = await response.text();
                console.error('Parameter update failed:', errorText);
                throw new Error(`HTTP error! status: ${response.status} - ${errorText}`);
            }
            
            const responseData = await response.json();
            console.log('Parameter update response:', responseData);
            this.updateStreamStatus('Parameters updated successfully!', 'success');
            
        } catch (error) {
            console.error('Error updating parameters:', error);
            this.updateStreamStatus('Failed to update parameters: ' + error.message, 'error');
        }
    }
    
    // Update stream status display
    updateStreamStatus(message, type) {
        const statusEl = document.getElementById('streamStatus');
        statusEl.textContent = message;
        statusEl.className = `status ${type}`;
        statusEl.style.background = type === 'success' ? 'rgba(76, 175, 80, 0.2)' : 
                                   type === 'error' ? 'rgba(244, 67, 54, 0.2)' : 
                                   type === 'warning' ? 'rgba(255, 152, 0, 0.2)' : 
                                   'rgba(255,255,255,0.1)';
    }
    
    // Setup Daydream API event listeners
    setupDaydreamControls() {
        document.getElementById('createStreamBtn').addEventListener('click', () => {
            this.createStream();
        });
        
        document.getElementById('updateParamsBtn').addEventListener('click', () => {
            this.updateParameters();
        });
        
        // Populate default pipeline parameters
        this.populateDefaultParams();
        
        // Start canvas streaming when game initializes
        this.startCanvasStream();
    }
    
    // Set default API key and automatically create stream
    setDefaultAPIKeyAndCreateStream() {
        /* const defaultAPIKey = '';
        const apiKeyInput = document.getElementById('apiKey');
        
        if (apiKeyInput) {
            apiKeyInput.value = defaultAPIKey;
            console.log('Default API key set, auto-creating stream...');
            
            // Wait a short moment for everything to be initialized, then create stream
            setTimeout(() => {
                this.createStream();
            }, 1000);
        } */
    }
    
    // Populate the textarea with default pipeline parameters
    populateDefaultParams() {
        const defaultParams = {
            seed: 42,
            delta: 0.7,
            width: 512,
            height: 512,
            prompt: "Room",
            model_id: "stabilityai/sdxl-turbo",
            lora_dict: null,
            ip_adapter: {
                type: "regular",
                scale: 1,
                enabled: false
            },
            controlnets: [
                {
                    enabled: true,
                    model_id: "xinsir/controlnet-depth-sdxl-1.0",
                    preprocessor: "depth_tensorrt",
                    conditioning_scale: 0.58,
                    preprocessor_params: {},
                    control_guidance_end: 1,
                    control_guidance_start: 0
                },
                {
                    enabled: true,
                    model_id: "xinsir/controlnet-canny-sdxl-1.0",
                    preprocessor: "canny",
                    conditioning_scale: 0,
                    preprocessor_params: {
                        low_threshold: 100,
                        high_threshold: 200
                    },
                    control_guidance_end: 1,
                    control_guidance_start: 0
                },
                {
                    enabled: true,
                    model_id: "xinsir/controlnet-tile-sdxl-1.0",
                    preprocessor: "feedback",
                    conditioning_scale: 0.21,
                    preprocessor_params: {
                        feedback_strength: 0.5
                    },
                    control_guidance_end: 1,
                    control_guidance_start: 0
                }
            ],
            acceleration: "tensorrt",
            do_add_noise: true,
            t_index_list: [5],
            use_lcm_lora: true,
            guidance_scale: 1,
            negative_prompt: "blurry, low quality, flat, 2d",
            num_inference_steps: 50,
            use_denoising_batch: true,
            normalize_seed_weights: true,
            normalize_prompt_weights: true,
            seed_interpolation_method: "linear",
            ip_adapter_style_image_url: "https://storage.googleapis.com/thom-vod-testing/style-presets/default_preset.png",
            enable_similar_image_filter: false,
            prompt_interpolation_method: "linear",
            similar_image_filter_threshold: 0.98,
            similar_image_filter_max_skip_frame: 10
        };
        
        const textarea = document.getElementById('pipelineParams');
        textarea.value = JSON.stringify(defaultParams, null, 2);
    }
    
    // Setup original canvas for display
    setupOriginalCanvas() {
        this.originalCanvas = document.getElementById('originalCanvas');
        this.originalCtx = this.originalCanvas.getContext('2d');
        // Set canvas resolution (will be scaled by CSS)
        this.originalCanvas.width = 400;
        this.originalCanvas.height = 300;
    }
    
    // Setup settings icon toggle
    setupSettingsIcon() {
        const settingsIcon = document.getElementById('settings-icon');
        const settingsPanel = document.getElementById('settings-panel');
        
        settingsIcon.addEventListener('click', () => {
            settingsPanel.classList.toggle('show');
        });
        
        // Close settings panel when clicking outside
        document.addEventListener('click', (e) => {
            if (!settingsPanel.contains(e.target) && !settingsIcon.contains(e.target)) {
                settingsPanel.classList.remove('show');
            }
        });
    }
    
    // Copy main canvas to original canvas
    copyCanvasToOriginal() {
        if (this.originalCtx && this.renderer.domElement) {
            try {
                // Use toDataURL to get image data from WebGL canvas
                const imageData = this.renderer.domElement.toDataURL();
                const img = new Image();
                img.onload = () => {
                    this.originalCtx.drawImage(img, 0, 0, this.originalCanvas.width, this.originalCanvas.height);
                };
                img.src = imageData;
            } catch (error) {
                // Fallback: try direct drawImage
                try {
                    this.originalCtx.drawImage(this.renderer.domElement, 0, 0, this.originalCanvas.width, this.originalCanvas.height);
                } catch (e) {
                    // If both fail, skip this frame
                }
            }
        }
    }
    
    // Show AI output in main canvas area
    showAIOutputInMainCanvas(playbackUrl) {
        const canvasContainer = document.getElementById('canvas-container');
        const originalCanvas = this.renderer.domElement;
        
        // Hide the original Three.js canvas
        originalCanvas.style.display = 'none';
        
        // Create or update AI output iframe
        let aiIframe = document.getElementById('mainAIOutput');
        if (!aiIframe) {
            aiIframe = document.createElement('iframe');
            aiIframe.id = 'mainAIOutput';
            aiIframe.style.width = '100%';
            aiIframe.style.height = '100%';
            aiIframe.style.border = 'none';
            aiIframe.style.position = 'absolute';
            aiIframe.style.top = '0';
            aiIframe.style.left = '0';
            aiIframe.style.zIndex = '10';
            canvasContainer.appendChild(aiIframe);
        }
        
        aiIframe.src = playbackUrl;
        this.aiOutputVisible = true;
        
        // Show original canvas section in settings panel
        const originalSection = document.getElementById('original-canvas-section');
        if (originalSection) {
            originalSection.style.display = 'block';
        }
        
        // Start copying canvas to original panel
        this.startCanvasCopying();
    }
    
    // Start copying main canvas to original canvas panel
    startCanvasCopying() {
        let lastCopyTime = 0;
        const copyCanvas = () => {
            if (this.aiOutputVisible) {
                const now = performance.now();
                // Copy every 100ms to avoid performance issues
                if (now - lastCopyTime > 100) {
                    this.copyCanvasToOriginal();
                    lastCopyTime = now;
                }
                requestAnimationFrame(copyCanvas);
            }
        };
        copyCanvas();
    }
    
    async animate() {
        requestAnimationFrame(() => this.animate());
        
        const time = performance.now();
        
        // Update timer
        this.updateTimer(time);
        
        if (this.controls.isLocked && this.spzData && !this.gameOver) {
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
            
            this.controls.object.position.y = this.playerHeight;
            
            this.checkWallCollisions();
            
            // Check collectible collisions using factory
            if (this.collectiblesFactory) {
                const collected = this.collectiblesFactory.checkCollisions(this.controls.object.position);
                // Show toast and update UI for each collected item
                collected.forEach(item => {
                    this.showToast(`Collected: ${item.name}!`);
                });
                if (collected.length > 0) {
                    this.collectiblesFactory.updateUI();
                }
            }
            
            await this.checkDoorCollision();
        }
        
        this.prevTime = time;
        this.updateStats();
        this.renderer.render(this.scene, this.camera);
    }
}

// Initialize game when DOM is loaded
window.addEventListener('DOMContentLoaded', () => {
    new DreamRoomsDroomGame();
});

