import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import { FurnitureFactory } from './furniture/furniture.js';
import { config } from './config.js';
import { DaydreamAPI } from './api/DaydreamAPI.js';
import { StreamDiffusionAPI } from './api/StreamDiffusionAPI.js';
import { UIManager } from './ui/UIManager.js';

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
        
        // API integration
        this.apiProvider = 'daydream'; // 'daydream' or 'streamdiffusion'
        this.daydreamAPI = null;
        this.streamDiffusionAPI = null;
        this.lastDelta = null;
        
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
        ];
        this.currentDroomIndex = 0;
        this.currentDroomPath = null;
        
        // Start message shown flag
        this.startMessageShown = false;

        // Game state management
        this.isPaused = true; // Start paused until intro is dismissed
        this.isGameActive = false; // Track if we're in active gameplay mode
        this.shouldStartActive = false; // Flag to start active on first pointer lock

        // UI Manager
        this.uiManager = new UIManager(this.renderer);
        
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
        
        // Pointer lock events - updated to work with pause state
        this.controls.addEventListener('lock', () => {
            console.log('Pointer locked');
            // If shouldStartActive flag is set, start game immediately
            if (this.shouldStartActive) {
                this.shouldStartActive = false; // Clear flag
                this.setGameActive();
            } else if (!this.isPaused) {
                // Otherwise only activate if not paused
                this.setGameActive();
            }
        });
        
        this.controls.addEventListener('unlock', () => {
            console.log('Pointer unlocked');
            // Only pause if we were actively playing (not during intro or game over)
            if (this.isGameActive && !this.gameOver) {
                this.pauseGame();
            }
        });
        
        this.scene.add(this.controls.object);
        
        // Setup lights
        this.setupLights();
        
        // Initialize API clients
        this.initializeAPIClients();
        
        // Event listeners
        this.setupEventListeners();
        this.setupRestartButton();
        this.setupPauseResume();
        
        // Setup Daydream API controls
        this.setupAPIControls();
        
        // Setup pause menu controls (sync with settings)
        this.setupPauseMenuControls();
        
        // Setup original canvas for display
        this.uiManager.setupOriginalCanvas();
        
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
    
    /**
     * Initialize API clients
     */
    initializeAPIClients() {
        const updateStatus = (message, type) => this.uiManager.updateStreamStatus(message, type);
        
        this.daydreamAPI = new DaydreamAPI(this.renderer, updateStatus);
        this.streamDiffusionAPI = new StreamDiffusionAPI(this.renderer, updateStatus);
    }

    async loadNextDroom(index = null) {
        if (index !== null) {
            this.currentDroomIndex = index;
        }
        if (this.availableDrooms.length === 0) {
            console.error('No droom files available');
            this.uiManager.showToast('No droom files available!');
            return;
        }

        // Check if we've completed all drooms
        if (this.currentDroomIndex >= this.availableDrooms.length) {
            console.log('All drooms completed!');
            this.uiManager.showToast('Congratulations! You completed all levels!');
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
            this.uiManager.showToast(`Entered: ${data.name || 'Unknown Droom'}`);

            // Don't start timer for the first droom (apartments)
            if (this.currentDroomIndex > 0) {
                this.startTimer();
            }

            // Show start message on first load only
            if (!this.startMessageShown) {
                this.uiManager.showCenterToast('Explore as many rooms as you can before you wake up');
                this.startMessageShown = true;
            }

            // Move to next droom in sequence
            this.currentDroomIndex++;
        } catch (error) {
            console.error('Error loading droom:', error);
            this.uiManager.showToast('Error loading droom!');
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
        
        // Ensure we start paused
        this.isPaused = true;
        this.isGameActive = false;

        // Reset game over screen title/message back to default
        const gameOverTitle = document.getElementById('game-over-title');
        const gameOverMessage = document.getElementById('game-over-message');
        if (gameOverTitle) gameOverTitle.textContent = 'Game Over';
        if (gameOverMessage) gameOverMessage.textContent = 'Time\'s up! Better luck next time.';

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
        
        // Update UI with environment info
        this.uiManager.updateEnvironmentInfo(spzData);
        
        // Initialize asset geometries
        this.initializeAssetGeometries();
        
        // Create all rooms from SPZ data
        for (const roomData of spzData.rooms) {
            this.createRoomFromSPZ(roomData);
        }
        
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
            this.uiManager.updateRoomCounter(this.roomsVisited);
            
            // Update AI prompt for the first room
            if (this.isAPIConnected() && firstRoom.prompt) {
                console.log('Setting initial room prompt:', firstRoom.prompt);
                await this.updateParameters(firstRoom.prompt);
            }
        }
        
        // Check if we should auto-start the game (from intro panel)
        if (window.shouldAutoStartGame) {
            console.log('Auto-starting game from intro panel flag...');
            window.shouldAutoStartGame = false; // Clear flag
            this.isPaused = false;
            this.isGameActive = true;
            this.shouldStartActive = true;
            
            // Lock pointer immediately if environment is loaded
            setTimeout(() => {
                if (this.spzData && !this.gameOver) {
                    this.resumeGame();
                }
            }, 100);
        } else {
            // Start in paused state only if this is the first load and not auto-starting
        if (!this.isGameActive) {
            this.pauseGame();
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
        
        // Clear rooms array
        this.rooms = [];
        this.currentRoomIndex = 0;
        this.roomsVisited = 1;
    }
    
    createRoomFromSPZ(roomData) {
        const roomSize = roomData.size || 10;
        const wallThickness = 0.3;
        const position = roomData.position || { x: 0, y: 0, z: 0 };

        const roomSpacing = roomSize + wallThickness * 3 + 0.1;
        
        const room = {
            id: roomData.id,
            name: roomData.name || `Room ${roomData.id}`,
            prompt: roomData.prompt || "Room",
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
            const isNorthSouth = (side === 'north' || side === 'south');
            const wallSpan = isNorthSouth ? width : depth;
            const wallThick = isNorthSouth ? depth : width;
            const doorPadding = 0.02;
            
            const leftSpan = (wallSpan - doorWidth) / 2 - doorPadding;
            const rightSpan = leftSpan;
            const topHeight = height - doorHeight - doorPadding;
            
            let leftGeometry, rightGeometry, topGeometry;
            
            if (isNorthSouth) {
                leftGeometry = new THREE.BoxGeometry(leftSpan, height, wallThick, Math.max(1, Math.floor(leftSpan * 2)), Math.max(1, Math.floor(height * 2)), 1);
                rightGeometry = new THREE.BoxGeometry(rightSpan, height, wallThick, Math.max(1, Math.floor(rightSpan * 2)), Math.max(1, Math.floor(height * 2)), 1);
                topGeometry = new THREE.BoxGeometry(doorWidth, topHeight, wallThick, Math.max(1, Math.floor(doorWidth * 2)), Math.max(1, Math.floor(topHeight * 2)), 1);
            } else {
                leftGeometry = new THREE.BoxGeometry(wallThick, height, leftSpan, Math.max(1, Math.floor(wallThick * 2)), Math.max(1, Math.floor(height * 2)), Math.max(1, Math.floor(leftSpan * 2)));
                rightGeometry = new THREE.BoxGeometry(wallThick, height, rightSpan, Math.max(1, Math.floor(wallThick * 2)), Math.max(1, Math.floor(height * 2)), Math.max(1, Math.floor(rightSpan * 2)));
                topGeometry = new THREE.BoxGeometry(wallThick, topHeight, doorWidth, Math.max(1, Math.floor(wallThick * 2)), Math.max(1, Math.floor(topHeight * 2)), Math.max(1, Math.floor(doorWidth * 2)));
            }
            
            if (noiseIntensity > 0) {
                this.applyGaussianNoise(leftGeometry, noiseIntensity, noiseFrequency);
                this.applyGaussianNoise(rightGeometry, noiseIntensity, noiseFrequency);
                this.applyGaussianNoise(topGeometry, noiseIntensity, noiseFrequency);
            }
            
            const leftWall = new THREE.Mesh(leftGeometry, material);
            const rightWall = new THREE.Mesh(rightGeometry, material);
            const topWall = new THREE.Mesh(topGeometry, material);
            
            if (isNorthSouth) {
                leftWall.position.set(x - doorWidth/2 - doorPadding - leftSpan/2, y, z);
                rightWall.position.set(x + doorWidth/2 + doorPadding + rightSpan/2, y, z);
                topWall.position.set(x, y + doorHeight/2 + doorPadding + topHeight/2, z);
            } else {
                leftWall.position.set(x, y, z - doorWidth/2 - doorPadding - leftSpan/2);
                rightWall.position.set(x, y, z + doorWidth/2 + doorPadding + rightSpan/2);
                topWall.position.set(x, y + doorHeight/2 + doorPadding + topHeight/2, z);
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
            
            // Create doorframe
            const frameColor = isExitDoor ? 0x000000 : 0x8B4513;
            const doorFrameMaterial = this.getSharedMaterial(isExitDoor ? 'exitDoorFrame' : 'doorFrame', () => {
                return new THREE.MeshLambertMaterial({ 
                    color: frameColor,
                    flatShading: true
                });
            });
            
            const frameThickness = 0.15;
            const frameDepth = wallThick + room.wallThickness * 2;
            
            let frameSideGeometry, frameTopGeometry;
            
            if (isNorthSouth) {
                frameSideGeometry = new THREE.BoxGeometry(frameThickness, doorHeight, frameDepth);
                frameTopGeometry = new THREE.BoxGeometry(doorWidth + frameThickness * 2, frameThickness, frameDepth);
            } else {
                frameSideGeometry = new THREE.BoxGeometry(frameDepth, doorHeight, frameThickness);
                frameTopGeometry = new THREE.BoxGeometry(frameDepth, frameThickness, doorWidth + frameThickness * 2);
            }
            
            const frameLeft = new THREE.Mesh(frameSideGeometry, doorFrameMaterial);
            const frameRight = new THREE.Mesh(frameSideGeometry.clone(), doorFrameMaterial);
            const frameTop = new THREE.Mesh(frameTopGeometry, doorFrameMaterial);

            if (isNorthSouth) {
                frameLeft.position.set(x - doorWidth/2 - frameThickness/2, y - height/2 + doorHeight/2, z);
                frameRight.position.set(x + doorWidth/2 + frameThickness/2, y - height/2 + doorHeight/2, z);
                frameTop.position.set(x, y - height/2 + doorHeight + frameThickness/2, z);
            } else {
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
            
            // Store door info
            room.doors.push({
                side: side,
                x: x,
                y: y - height/2 + doorHeight/2,
                z: z,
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
            if (event.code === 'Escape') {
                event.preventDefault();
                if (this.isGameActive && !this.gameOver) {
                    this.pauseGame();
                }
                return;
            }

            if (!this.isGameActive || this.isPaused) return;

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
            if (!this.isGameActive || this.isPaused) return;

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
        
        // Canvas click to enter active mode
        this.renderer.domElement.addEventListener('click', () => {
            if (this.spzData && !this.gameOver && this.isPaused) {
                this.resumeGame();
            }
        });
        
        window.addEventListener('resize', () => {
            this.camera.aspect = window.innerWidth / window.innerHeight;
            this.camera.updateProjectionMatrix();
            this.renderer.setSize(window.innerWidth, window.innerHeight);
        });
    }
    
    checkDoorCollision() {
        if (!this.spzData || this.gameOver) return;
        
        const now = performance.now();
        if (this.transitionCooldown && (now - this.lastTransitionTime) < this.transitionCooldownDuration) {
            return;
        }
 
        const currentRoom = this.rooms[this.currentRoomIndex];
        const playerPos = this.controls.object.position;
        
        for (const door of currentRoom.doors) {
            const distX = Math.abs(playerPos.x - door.x);
            const distZ = Math.abs(playerPos.z - door.z);
            const distY = Math.abs(playerPos.y - door.y);
            
            const alignmentThreshold = door.width / 2 + 0.5;
            const depthThreshold = 0.5;
            
            if (distY < door.height / 2 + 0.5) {
                let shouldTransition = false;
                let transitionDirection = null;
                
                if (door.side === 'north') {
                    if (distX < alignmentThreshold && Math.abs(playerPos.z - door.z) < depthThreshold) {
                        shouldTransition = true;
                        transitionDirection = 'north';
                    }
                } else if (door.side === 'south') {
                    if (distX < alignmentThreshold && Math.abs(playerPos.z - door.z) < depthThreshold) {
                        shouldTransition = true;
                        transitionDirection = 'south';
                    }
                } else if (door.side === 'east') {
                    if (distZ < alignmentThreshold && Math.abs(playerPos.x - door.x) < depthThreshold) {
                        shouldTransition = true;
                        transitionDirection = 'east';
                    }
                } else if (door.side === 'west') {
                    if (distZ < alignmentThreshold && Math.abs(playerPos.x - door.x) < depthThreshold) {
                        shouldTransition = true;
                        transitionDirection = 'west';
                    }
                }
                
                if (shouldTransition) {
                    this.transitionCooldown = true;
                    this.lastTransitionTime = now;
                    
                    if (door.isExit) {
                        console.log('Exiting through exit door!');
                        this.exitDroom();
                    } else {
                        console.log(`Transitioning through ${transitionDirection} door`);
                        this.tryEnterAdjacentRoom(door.side, currentRoom);
                    }
                    
                    setTimeout(() => {
                        this.transitionCooldown = false;
                    }, this.transitionCooldownDuration);
                }
            }
        }
    }
    
    async exitDroom() {
        this.timerActive = false;
        await this.uiManager.showTransition('You hit snooze...');
        this.loadNextDroom();
    }
    
    async tryEnterAdjacentRoom(doorSide, currentRoom) {
        let targetRooms = [];
        const searchTolerance = 0.2;
        
        switch (doorSide) {
            case 'north':
                targetRooms = this.rooms.filter(room => 
                    Math.abs(room.offsetX - currentRoom.offsetX) < searchTolerance && 
                    room.offsetZ < currentRoom.offsetZ - 1
                );
                targetRooms.sort((a, b) => b.offsetZ - a.offsetZ);
                break;
            case 'south':
                targetRooms = this.rooms.filter(room => 
                    Math.abs(room.offsetX - currentRoom.offsetX) < searchTolerance && 
                    room.offsetZ > currentRoom.offsetZ + 1
                );
                targetRooms.sort((a, b) => a.offsetZ - b.offsetZ);
                break;
            case 'east':
                targetRooms = this.rooms.filter(room => 
                    Math.abs(room.offsetZ - currentRoom.offsetZ) < searchTolerance && 
                    room.offsetX > currentRoom.offsetX + 1
                );
                targetRooms.sort((a, b) => a.offsetX - b.offsetX);
                break;
            case 'west':
                targetRooms = this.rooms.filter(room => 
                    Math.abs(room.offsetZ - currentRoom.offsetZ) < searchTolerance && 
                    room.offsetX < currentRoom.offsetX - 1
                );
                targetRooms.sort((a, b) => b.offsetX - a.offsetX);
                break;
        }
        
        const adjacentRoom = targetRooms[0];
        
        if (adjacentRoom) {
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
                    this.uiManager.updateRoomCounter(this.roomsVisited);
                    this.uiManager.showToast(`Entered: ${adjacentRoom.name}`);

                    console.log('Entered room:', adjacentRoom.name);                
                    // Update AI prompt based on room's prompt field
                    if (this.isAPIConnected() && adjacentRoom.prompt) {
                        console.log('Updating AI prompt to:', adjacentRoom.prompt);
                        this.updateParameters(adjacentRoom.prompt);
                    }
                }
            }
        }
    }
    
    setupPauseResume() {
        const resumeBtn = document.getElementById('resume-btn');
        if (resumeBtn) {
            resumeBtn.addEventListener('click', () => {
                this.resumeGame();
            });
        }
    }
    
    pauseGame() {
        console.log('Pausing game...');
        this.isPaused = true;
        this.isGameActive = false;
        
        if (this.controls.isLocked) {
            this.controls.unlock();
        }
        
        document.body.classList.remove('game-active');
        document.body.classList.add('game-paused');
        
        this.timerActive = false;
        
        console.log('Game paused - API connections remain active');
    }
    
    resumeGame() {
        console.log('Resuming game...');
        
        if (!this.spzData || this.gameOver) {
            console.log('Cannot resume - no environment loaded or game over');
            return;
        }
        
        this.isPaused = false;
        this.isGameActive = true;
        
        document.body.classList.remove('game-paused');
        document.body.classList.add('game-active');
        
        if (this.currentDroomIndex > 1) {
            this.timerActive = true;
            this.lastTimerUpdate = performance.now();
        }
        
        this.controls.lock();
        
        console.log('Game resumed - API connections continue streaming');
    }
    
    setGameActive() {
        this.isGameActive = true;
        this.isPaused = false;
        document.body.classList.remove('game-paused');
        document.body.classList.add('game-active');
    }
    
    startTimer() {
        this.timeRemaining = 60;
        this.timerActive = true;
        this.lastTimerUpdate = performance.now();
        this.uiManager.updateTimerDisplay(this.timeRemaining);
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
        
        this.uiManager.updateTimerDisplay(this.timeRemaining);
        this.uiManager.updateVignette(this.timeRemaining);
        this.updateDenoiseParameter();
    }
    
    updateDenoiseParameter() {
        if (!this.isAPIConnected()) return;
        
        // Calculate delta based on time: 0.2 at 60s, 1.0 at 0s
        const normalizedTime = Math.max(0, Math.min(1, this.timeRemaining / 60));
        const delta = 0.2 + (1.0 - 0.2) * (1 - normalizedTime);
        
        if (!this.lastDelta || Math.abs(delta - this.lastDelta) > 0.05) {
            this.lastDelta = delta;
            this.updateParametersWithDelta(delta);
        }
    }
    
    async updateParametersWithDelta(delta) {
        if (this.apiProvider === 'streamdiffusion') {
            await this.streamDiffusionAPI.updateParametersWithDelta(delta);
        } else {
            await this.daydreamAPI.updateParametersWithDelta(delta);
        }
    }
    
    async triggerGameOver() {
        this.gameOver = true;
        this.timerActive = false;
        await this.uiManager.showTransition('You woke up');
        this.loadNextDroom(0);
    }

    endGame() {
        this.gameOver = true;
        this.timerActive = false;
        
        this.isPaused = true;
        this.isGameActive = false;

        const gameOverScreen = document.getElementById('game-over-screen');
        const gameOverTitle = document.getElementById('game-over-title');
        const gameOverMessage = document.getElementById('game-over-message');
        
        if (gameOverScreen) gameOverScreen.style.display = 'flex';
        if (gameOverTitle) gameOverTitle.textContent = 'Congratulations!';
        if (gameOverMessage) gameOverMessage.textContent = 'You have completed all dream environments!';

        if (this.controls.isLocked) {
            this.controls.unlock();
        }

        this.loadNextDroom(0);
    }
    
    checkWallCollisions() {
        if (this.rooms.length === 0) return;
        
        const currentRoom = this.rooms[this.currentRoomIndex];
        const playerPos = this.controls.object.position;
        const roomSize = currentRoom.size;
        const halfSize = roomSize / 2;
        
        const minX = currentRoom.offsetX - halfSize + this.collisionRadius;
        const maxX = currentRoom.offsetX + halfSize - this.collisionRadius;
        const minZ = currentRoom.offsetZ - halfSize + this.collisionRadius;
        const maxZ = currentRoom.offsetZ + halfSize - this.collisionRadius;
        
        let inDoorway = false;
        const doorwayDepthThreshold = 1.5;
        const doorwayWidthMargin = 0.8;
        
        currentRoom.doors.forEach(door => {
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
        
        if (!inDoorway) {
            const spacing = currentRoom.spacing || (currentRoom.size + currentRoom.wallThickness * 3 + 0.1);
            const tolerance = 0.1;
            
            this.rooms.forEach(room => {
                if (room === currentRoom) return;
                
                const isAdjacent = 
                    (Math.abs(room.offsetX - currentRoom.offsetX) < tolerance && Math.abs(room.offsetZ - currentRoom.offsetZ - spacing) < tolerance) ||
                    (Math.abs(room.offsetX - currentRoom.offsetX) < tolerance && Math.abs(room.offsetZ - currentRoom.offsetZ + spacing) < tolerance) ||
                    (Math.abs(room.offsetX - currentRoom.offsetX - spacing) < tolerance && Math.abs(room.offsetZ - currentRoom.offsetZ) < tolerance) ||
                    (Math.abs(room.offsetX - currentRoom.offsetX + spacing) < tolerance && Math.abs(room.offsetZ - currentRoom.offsetZ) < tolerance);
                
                if (isAdjacent) {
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
            this.uiManager.updateStats(this.fps, info);
        }
    }
    
    /**
     * API Integration Methods
     */
    
    isAPIConnected() {
        if (this.apiProvider === 'streamdiffusion') {
            return this.streamDiffusionAPI && this.streamDiffusionAPI.isConnected();
        } else {
            return this.daydreamAPI && this.daydreamAPI.isConnected();
        }
    }
    
    async createStream() {
        // Get the selected API provider
        this.apiProvider = window.selectedApiProvider || localStorage.getItem('selectedApiProvider') || 'daydream';
        
        console.log('Creating stream with provider:', this.apiProvider);
        
        let playbackUrl = null;
        
        if (this.apiProvider === 'streamdiffusion') {
            playbackUrl = await this.streamDiffusionAPI.createStream();
        } else {
            // Start canvas stream first for Daydream
            this.daydreamAPI.startCanvasStream();
            playbackUrl = await this.daydreamAPI.createStream();
        }
        
        if (playbackUrl) {
            // Show AI output in main canvas
            this.uiManager.showAIOutputInMainCanvas(playbackUrl);
            
            // Enable update buttons
            document.getElementById('updateParamsBtn').disabled = false;
            const pauseUpdateBtn = document.getElementById('pause-updateParamsBtn');
            if (pauseUpdateBtn) pauseUpdateBtn.disabled = false;
            
            // Set initial parameters after a short delay
            setTimeout(async () => {
                console.log('Submitting initial parameters...');
                await this.updateParameters();
            }, this.apiProvider === 'streamdiffusion' ? 1000 : 2000);
        }
    }
    
    async updateParameters(customPrompt = null) {
        if (this.apiProvider === 'streamdiffusion') {
            await this.streamDiffusionAPI.updateParameters(customPrompt);
        } else {
            await this.daydreamAPI.updateParameters(customPrompt);
        }
    }
    
    setupAPIControls() {
        document.getElementById('createStreamBtn').addEventListener('click', () => {
            this.createStream();
        });
        
        document.getElementById('updateParamsBtn').addEventListener('click', () => {
            this.updateParameters();
        });
        
        // Populate default pipeline parameters
        this.populateDefaultParams();
    }
    
    setDefaultAPIKeyAndCreateStream() {
        // Store game instance globally for access from intro panel
        window.dreamroomsGame = this;
        
        // Check if we should auto-create stream from intro panel
        if (window.shouldCreateStream && (window.pendingApiKey || window.pendingStreamDiffusionUrl)) {
            console.log('API configuration provided from intro panel (early), auto-creating stream...');
            
            setTimeout(() => {
                this.createStream();
            }, 1500);
            
            window.shouldCreateStream = false;
            window.pendingApiKey = null;
            window.pendingStreamDiffusionUrl = null;
        }
    }
    
    triggerStreamCreation() {
        console.log('triggerStreamCreation called, creating stream...');
        
        setTimeout(() => {
            this.createStream();
        }, 1500);
    }
    
    populateDefaultParams() {
        const defaultParams = this.daydreamAPI.getDefaultParams();
        
        const textarea = document.getElementById('pipelineParams');
        textarea.value = JSON.stringify(defaultParams, null, 2);
        
        const pauseTextarea = document.getElementById('pause-pipelineParams');
        if (pauseTextarea) {
            pauseTextarea.value = JSON.stringify(defaultParams, null, 2);
        }
    }
    
    setupPauseMenuControls() {
        // Sync API provider selection
        const pauseProviderRadios = document.querySelectorAll('input[name="pause-api-provider"]');
        pauseProviderRadios.forEach(radio => {
            radio.addEventListener('change', (e) => {
                const daydreamConfig = document.getElementById('pause-daydream-config');
                const streamdiffusionConfig = document.getElementById('pause-streamdiffusion-config');
                
                if (e.target.value === 'daydream') {
                    daydreamConfig.style.display = 'block';
                    streamdiffusionConfig.style.display = 'none';
                    window.selectedApiProvider = 'daydream';
                    localStorage.setItem('selectedApiProvider', 'daydream');
                    
                    // Sync to settings panel
                    document.querySelector('input[name="settings-api-provider"][value="daydream"]').checked = true;
                    document.getElementById('settings-daydream-config').style.display = 'block';
                    document.getElementById('settings-streamdiffusion-config').style.display = 'none';
                } else {
                    daydreamConfig.style.display = 'none';
                    streamdiffusionConfig.style.display = 'block';
                    window.selectedApiProvider = 'streamdiffusion';
                    localStorage.setItem('selectedApiProvider', 'streamdiffusion');
                    
                    // Sync to settings panel
                    document.querySelector('input[name="settings-api-provider"][value="streamdiffusion"]').checked = true;
                    document.getElementById('settings-daydream-config').style.display = 'none';
                    document.getElementById('settings-streamdiffusion-config').style.display = 'block';
                }
            });
        });
        
        // Sync inputs between pause menu and settings
        const pauseApiKey = document.getElementById('pause-apiKey');
        const settingsApiKey = document.getElementById('apiKey');
        const pauseSdUrl = document.getElementById('pause-streamdiffusionUrl');
        const settingsSdUrl = document.getElementById('streamdiffusionUrl');
        const pausePipelineParams = document.getElementById('pause-pipelineParams');
        const settingsPipelineParams = document.getElementById('pipelineParams');
        
        if (pauseApiKey && settingsApiKey) {
            pauseApiKey.addEventListener('input', (e) => {
                settingsApiKey.value = e.target.value;
            });
            settingsApiKey.addEventListener('input', (e) => {
                pauseApiKey.value = e.target.value;
            });
        }
        
        if (pauseSdUrl && settingsSdUrl) {
            pauseSdUrl.addEventListener('input', (e) => {
                settingsSdUrl.value = e.target.value;
            });
            settingsSdUrl.addEventListener('input', (e) => {
                pauseSdUrl.value = e.target.value;
            });
        }
        
        if (pausePipelineParams && settingsPipelineParams) {
            pausePipelineParams.addEventListener('input', (e) => {
                settingsPipelineParams.value = e.target.value;
            });
            settingsPipelineParams.addEventListener('input', (e) => {
                pausePipelineParams.value = e.target.value;
            });
        }
        
        // Wire up pause menu buttons
        document.getElementById('pause-createStreamBtn').addEventListener('click', () => {
            this.createStream();
        });
        
        document.getElementById('pause-updateParamsBtn').addEventListener('click', () => {
            this.updateParameters();
        });
        
        // Load saved values from localStorage
        const savedProvider = localStorage.getItem('selectedApiProvider') || 'daydream';
        const savedApiKey = localStorage.getItem('daydreamApiKey');
        const savedSdUrl = localStorage.getItem('streamdiffusionUrl');
        
        if (pauseApiKey && savedApiKey) pauseApiKey.value = savedApiKey;
        if (pauseSdUrl && savedSdUrl) pauseSdUrl.value = savedSdUrl;
        
        // Set initial provider
        const pauseProviderRadio = document.querySelector(`input[name="pause-api-provider"][value="${savedProvider}"]`);
        if (pauseProviderRadio) {
            pauseProviderRadio.checked = true;
            const event = new Event('change');
            pauseProviderRadio.dispatchEvent(event);
        }
    }
    
    async animate() {
        requestAnimationFrame(() => this.animate());
        
        const time = performance.now();
        
        // Update timer only when not paused
        if (!this.isPaused) {
            this.updateTimer(time);
        }
        
        // Only update player movement when game is active and not paused
        if (this.controls.isLocked && this.spzData && !this.gameOver && !this.isPaused && this.isGameActive) {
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
