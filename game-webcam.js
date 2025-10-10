import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';

class DreamRoomsWebcamGame {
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
        
        // Performance tracking
        this.frameCount = 0;
        this.lastStatsUpdate = performance.now();
        this.fps = 0;
        
        // Webcam and Daydream integration
        this.webcamStream = null;
        this.webcamVideo = null;
        this.streamId = null;
        this.peerConnection = null;
        this.aiOutputVideo = null;
        this.aiVideoTexture = null;
        this.webcamTexture = null;
        this.wallMeshes = []; // Store wall meshes to apply video texture
        this.floorMeshes = []; // Store floor meshes to apply video texture
        this.ceilingMeshes = []; // Store ceiling meshes to apply video texture
        this.activeVideoSource = null; // Track which video source is active: 'webcam' or 'ai' or 'canvas'
        this.activeInputSource = null; // Track which input source for AI: 'webcam' or 'fluid'
        this.aiVideoEventsSetup = false; // Flag to prevent duplicate event listener setup
        this.currentPlaybackId = null; // Store playback ID for manual retry
        
        // Fluid canvas
        this.fluidCanvas = null;
        this.fluidCanvasContext = null;
        this.fluidCanvasTexture = null;
        this.fluidCanvasStream = null;
        this.lastPlayerPosition = new THREE.Vector3();
        this.lastCameraDirection = new THREE.Vector3(0, 0, -1);
        this.lastCameraRotation = { x: 0, y: 0 };
        this.playerTrail = [];
        this.lookTrail = [];
        this.fluidVelocityField = this.createVelocityField(64, 64);
        this.fluidTime = 0;
        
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
            if (this.spzData) {
                this.controls.lock();
            }
        });
        
        this.controls.addEventListener('lock', () => {
            console.log('initGame: Pointer locked');
        });
        
        this.controls.addEventListener('unlock', () => {
            console.log('initGame: Pointer unlocked');
        });
        
        this.scene.add(this.controls.object);
        
        // Setup lights
        this.setupLights();
        
        // Event listeners
        this.setupEventListeners();
        this.setupFileLoader();
        
        // Setup webcam controls
        this.setupWebcamControls();
        
        // Setup video elements
        this.webcamVideo = document.getElementById('webcam-video');
        this.aiOutputVideo = document.getElementById('ai-output-video');
        
        // Setup fluid canvas
        this.setupFluidCanvas();
        
        // Start animation loop
        this.animate();
        
        // Hide loading screen initially
        document.getElementById('loading-screen').classList.add('hidden');
    }
    
    setupLights() {
        const hemiLight = new THREE.HemisphereLight(0xffffff, 0x444444, 1.0);
        hemiLight.position.set(0, 20, 0);
        this.scene.add(hemiLight);
        
        const dirLight = new THREE.DirectionalLight(0xffffff, 0.3);
        dirLight.position.set(5, 10, 7.5);
        this.scene.add(dirLight);
    }
    
    createVelocityField(width, height) {
        // Create a 2D velocity field for fluid simulation
        const field = [];
        for (let y = 0; y < height; y++) {
            field[y] = [];
            for (let x = 0; x < width; x++) {
                field[y][x] = { vx: 0, vy: 0, density: 0 };
            }
        }
        return field;
    }
    
    setupFluidCanvas() {
        // Create hidden canvas for fluid simulation
        this.fluidCanvas = document.createElement('canvas');
        this.fluidCanvas.width = 512;
        this.fluidCanvas.height = 512;
        this.fluidCanvas.style.display = 'none';
        document.body.appendChild(this.fluidCanvas);
        
        this.fluidCanvasContext = this.fluidCanvas.getContext('2d', { willReadFrequently: false });
        
        // Initialize with gradient background
        const gradient = this.fluidCanvasContext.createRadialGradient(256, 256, 0, 256, 256, 256);
        gradient.addColorStop(0, '#1a1a2e');
        gradient.addColorStop(1, '#0f0f1e');
        this.fluidCanvasContext.fillStyle = gradient;
        this.fluidCanvasContext.fillRect(0, 0, 512, 512);
        
        // Set blending mode for fluid effects
        this.fluidCanvasContext.globalCompositeOperation = 'lighter';
        
        console.log('setupFluidCanvas: Fluid canvas initialized');
    }
    
    updateFluidCanvas() {
        if (!this.fluidCanvasContext) return;
        
        const ctx = this.fluidCanvasContext;
        this.fluidTime += 0.016; // Approximate delta time
        
        // Get camera direction (where player is looking)
        const cameraDirection = new THREE.Vector3();
        this.camera.getWorldDirection(cameraDirection);
        
        // Get player position
        const playerPos = this.controls.object.position;
        
        // Calculate camera rotation changes (most important)
        const currentRotation = {
            x: this.camera.rotation.x,
            y: this.camera.rotation.y
        };
        
        const rotationDelta = {
            x: currentRotation.x - this.lastCameraRotation.x,
            y: currentRotation.y - this.lastCameraRotation.y
        };
        
        // Normalize rotation deltas (handle wrapping)
        const normalizeAngle = (angle) => {
            while (angle > Math.PI) angle -= Math.PI * 2;
            while (angle < -Math.PI) angle += Math.PI * 2;
            return angle;
        };
        
        rotationDelta.x = normalizeAngle(rotationDelta.x);
        rotationDelta.y = normalizeAngle(rotationDelta.y);
        
        const rotationSpeed = Math.sqrt(rotationDelta.x * rotationDelta.x + rotationDelta.y * rotationDelta.y);
        
        // Calculate position movement delta
        const positionDelta = {
            x: playerPos.x - this.lastPlayerPosition.x,
            z: playerPos.z - this.lastPlayerPosition.z
        };
        
        const movementSpeed = Math.sqrt(positionDelta.x * positionDelta.x + positionDelta.z * positionDelta.z);
        
        // Fade effect for trails (slower fade for more persistent effect)
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = 'rgba(15, 15, 30, 0.03)';
        ctx.fillRect(0, 0, 512, 512);
        ctx.globalCompositeOperation = 'lighter';
        
        // Map camera direction to canvas coordinates
        // Use a perspective projection onto the 2D canvas
        const centerX = 256;
        const centerY = 256;
        
        // Looking creates splats in the direction of the gaze
        if (rotationSpeed > 0.001) {
            // Map rotation to canvas velocity
            const lookVelocityX = rotationDelta.y * 5000; // Horizontal rotation
            const lookVelocityY = rotationDelta.x * 5000; // Vertical rotation
            
            // Create multiple splats for looking motion
            const numSplats = Math.min(5, Math.floor(rotationSpeed * 1000) + 1);
            
            for (let i = 0; i < numSplats; i++) {
                const offsetAngle = (i / numSplats) * Math.PI * 2;
                const offsetRadius = 100 + Math.random() * 150;
                
                const splatX = centerX + Math.cos(offsetAngle) * offsetRadius + lookVelocityX * 0.1;
                const splatY = centerY + Math.sin(offsetAngle) * offsetRadius + lookVelocityY * 0.1;
                
                // Add to look trail
                this.lookTrail.push({
                    x: splatX,
                    y: splatY,
                    vx: lookVelocityX * (0.5 + Math.random() * 0.5),
                    vy: lookVelocityY * (0.5 + Math.random() * 0.5),
                    age: 0,
                    life: 60 + Math.random() * 40
                });
            }
        }
        
        // Movement creates secondary splats
        if (movementSpeed > 0.01) {
            // Map 3D position to 2D canvas with camera-relative positioning
            const canvasX = centerX + (playerPos.x * 15);
            const canvasY = centerY + (playerPos.z * 15);
            
            // Movement direction affects splat direction
            const moveVelocityX = positionDelta.x * 2000;
            const moveVelocityY = positionDelta.z * 2000;
            
            // Add to player trail
            this.playerTrail.push({
                x: canvasX,
                y: canvasY,
                vx: moveVelocityX,
                vy: moveVelocityY,
                age: 0,
                life: 40 + Math.random() * 20
            });
        }
        
        // Limit trail lengths
        if (this.lookTrail.length > 100) {
            this.lookTrail.shift();
        }
            if (this.playerTrail.length > 50) {
                this.playerTrail.shift();
            }
            
        // Render look trail (primary, more intense)
        this.lookTrail.forEach((splat, index) => {
            splat.age++;
            const lifeRatio = 1 - (splat.age / splat.life);
            
            if (lifeRatio <= 0) {
                this.lookTrail[index].life = 0; // Mark for removal
                return;
            }
            
            // Simulate fluid motion - splats move with their velocity
            splat.x += splat.vx * 0.001;
            splat.y += splat.vy * 0.001;
            
            // Velocity dissipation
            splat.vx *= 0.97;
            splat.vy *= 0.97;
            
            const alpha = lifeRatio * 0.8;
            const size = 15 + rotationSpeed * 500;
            
            // Create dynamic color based on velocity direction and time
            const velocityAngle = Math.atan2(splat.vy, splat.vx);
            const hue = ((velocityAngle + Math.PI) / (Math.PI * 2) * 360 + this.fluidTime * 30) % 360;
            
            // Multi-layered splat for depth
            const gradient = ctx.createRadialGradient(splat.x, splat.y, 0, splat.x, splat.y, size);
            gradient.addColorStop(0, `hsla(${hue}, 90%, 65%, ${alpha * 0.9})`);
            gradient.addColorStop(0.4, `hsla(${(hue + 40) % 360}, 85%, 55%, ${alpha * 0.6})`);
            gradient.addColorStop(0.7, `hsla(${(hue + 80) % 360}, 80%, 45%, ${alpha * 0.3})`);
            gradient.addColorStop(1, `hsla(${(hue + 120) % 360}, 70%, 35%, 0)`);
            
            ctx.fillStyle = gradient;
            ctx.beginPath();
            ctx.arc(splat.x, splat.y, size, 0, Math.PI * 2);
            ctx.fill();
            
            // Add motion blur effect
            ctx.strokeStyle = `hsla(${hue}, 90%, 70%, ${alpha * 0.3})`;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(splat.x, splat.y);
            ctx.lineTo(splat.x - splat.vx * 0.01, splat.y - splat.vy * 0.01);
            ctx.stroke();
        });
        
        // Render player movement trail (secondary, subtler)
        this.playerTrail.forEach((splat, index) => {
            splat.age++;
            const lifeRatio = 1 - (splat.age / splat.life);
            
            if (lifeRatio <= 0) {
                this.playerTrail[index].life = 0;
                return;
            }
            
            // Simulate fluid motion
            splat.x += splat.vx * 0.001;
            splat.y += splat.vy * 0.001;
            splat.vx *= 0.95;
            splat.vy *= 0.95;
            
            const alpha = lifeRatio * 0.5;
            const size = 8 + movementSpeed * 200;
            
            const velocityMag = Math.sqrt(splat.vx * splat.vx + splat.vy * splat.vy);
            const hue = (180 + (velocityMag * 0.1) + this.fluidTime * 20) % 360;
            
            const gradient = ctx.createRadialGradient(splat.x, splat.y, 0, splat.x, splat.y, size);
                gradient.addColorStop(0, `hsla(${hue}, 80%, 60%, ${alpha})`);
            gradient.addColorStop(0.5, `hsla(${(hue + 60) % 360}, 75%, 50%, ${alpha * 0.5})`);
            gradient.addColorStop(1, `hsla(${(hue + 120) % 360}, 70%, 40%, 0)`);
                
                ctx.fillStyle = gradient;
            ctx.beginPath();
            ctx.arc(splat.x, splat.y, size, 0, Math.PI * 2);
            ctx.fill();
        });
        
        // Remove dead splats
        this.lookTrail = this.lookTrail.filter(s => s.life > 0);
        this.playerTrail = this.playerTrail.filter(s => s.life > 0);
        
        // Add ambient particle effects when looking around
        if (rotationSpeed > 0.005 && Math.random() < 0.3) {
            const ambientX = centerX + (Math.random() - 0.5) * 400;
            const ambientY = centerY + (Math.random() - 0.5) * 400;
            const hue = (this.fluidTime * 50) % 360;
            
            ctx.fillStyle = `hsla(${hue}, 85%, 60%, ${0.1 + Math.random() * 0.2})`;
            ctx.beginPath();
            ctx.arc(ambientX, ambientY, 3 + Math.random() * 5, 0, Math.PI * 2);
            ctx.fill();
        }
        
        // Update last values
        this.lastPlayerPosition.copy(playerPos);
        this.lastCameraDirection.copy(cameraDirection);
        this.lastCameraRotation.x = currentRotation.x;
        this.lastCameraRotation.y = currentRotation.y;
    }
    
    startFluidCanvas() {
        if (!this.fluidCanvas) return;
        
        console.log('startFluidCanvas: Starting fluid canvas');
        
        // Create MediaStream from canvas for AI input
        if (!this.fluidCanvasStream) {
            this.fluidCanvasStream = this.fluidCanvas.captureStream(30); // 30 FPS
            console.log('startFluidCanvas: Created MediaStream from canvas');
        }
        
        // Set as active input source
        this.activeInputSource = 'fluid';
        
        // Update status
        this.updateFluidStatus('Fluid canvas active (AI INPUT)', 'success');
        this.updateWebcamStatus('Webcam inactive', 'default');
        document.getElementById('createStreamBtn').disabled = false;
        
        // Create texture from canvas
        if (!this.fluidCanvasTexture) {
            this.fluidCanvasTexture = new THREE.CanvasTexture(this.fluidCanvas);
            this.fluidCanvasTexture.minFilter = THREE.LinearFilter;
            this.fluidCanvasTexture.magFilter = THREE.LinearFilter;
            this.fluidCanvasTexture.wrapS = THREE.RepeatWrapping;
            this.fluidCanvasTexture.wrapT = THREE.MirroredRepeatWrapping;
        }
        
        // Apply to walls and ceiling
        const videoMaterial = new THREE.MeshBasicMaterial({ 
            map: this.fluidCanvasTexture,
            side: THREE.DoubleSide
        });
        
        this.wallMeshes.forEach((wallMesh) => {
            if (wallMesh.isMesh) {
                wallMesh.material = videoMaterial;
                wallMesh.matrixAutoUpdate = true;
            }
        });
        
        this.ceilingMeshes.forEach((ceilingMesh) => {
            if (ceilingMesh.isMesh) {
                ceilingMesh.material = videoMaterial;
                ceilingMesh.matrixAutoUpdate = true;
            }
        });
        
        this.activeVideoSource = 'canvas';
        this.showToast('Fluid Canvas on walls + AI INPUT!');
        console.log('startFluidCanvas: Fluid canvas applied to walls and ceiling, set as AI input');
    }
    
    updateFluidStatus(message, type) {
        const statusEl = document.getElementById('fluidStatus');
        statusEl.textContent = 'Fluid: ' + message;
        statusEl.style.background = type === 'success' ? 'rgba(76, 175, 80, 0.2)' : 
                                   type === 'error' ? 'rgba(244, 67, 54, 0.2)' : 
                                   'rgba(255,255,255,0.1)';
    }
    
    setupFileLoader() {
        const fileInput = document.getElementById('spz-file');
        const loadDefaultBtn = document.getElementById('load-default');
        
        fileInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
                this.loadSPZFile(file);
            }
        });
        
        loadDefaultBtn.addEventListener('click', () => {
            this.loadDefaultEnvironment();
        });
    }
    
    async loadSPZFile(file) {
        document.getElementById('loading-screen').classList.remove('hidden');
        document.querySelector('.loading-text').textContent = 'Loading SPZ File...';
        document.querySelector('.loading-info').textContent = file.name;
        
        try {
            const text = await file.text();
            const data = JSON.parse(text);
            await this.loadEnvironment(data);
            this.showToast(`Loaded: ${data.name || 'Unknown Environment'}`);
        } catch (error) {
            console.error('loadSPZFile: Error loading SPZ file:', error);
            this.showToast('Error loading SPZ file!');
            alert('Error loading SPZ file: ' + error.message);
        } finally {
            document.getElementById('loading-screen').classList.add('hidden');
        }
    }
    
    async loadDefaultEnvironment() {
        document.getElementById('loading-screen').classList.remove('hidden');
        document.querySelector('.loading-text').textContent = 'Loading Custom Level...';
        
        try {
            await this.loadCustomLevel();
            this.showToast('Custom Level Loaded');
        } catch (error) {
            console.error('loadDefaultEnvironment: Error loading custom level:', error);
            this.showToast('Error loading level!');
        } finally {
            document.getElementById('loading-screen').classList.add('hidden');
        }
    }
    
    async loadCustomLevel() {
        console.log('loadCustomLevel: Building custom level geometry');
        
        this.clearEnvironment();
        this.spzData = { name: "Custom Domed Level", author: "DreamRooms", rooms: [] };
        
        document.getElementById('env-name').textContent = 'Custom Domed Level';
        document.getElementById('env-author').textContent = 'DreamRooms';
        document.getElementById('env-rooms').textContent = '1';
        
        // Create materials
        const wallMaterial = new THREE.MeshLambertMaterial({ 
            color: 0xCCCCCC,
            flatShading: false
        });
        
        const floorMaterial = new THREE.MeshLambertMaterial({ 
            color: 0x888888,
            flatShading: false
        });
        
        // Starting area - small box room (3x3)
        const startRoomSize = 3;
        const startRoom = this.createStartingRoom(0, 0, 0, startRoomSize, wallMaterial, floorMaterial);
        
        // Walkway - short corridor (2 wide x 4 long)
        const walkway = this.createWalkway(0, 0, -startRoomSize/2, 2, 4, wallMaterial, floorMaterial);
        
        // Main dome room - large space with dome ceiling (16 diameter)
        const domeRoom = this.createDomeRoom(0, 0, -startRoomSize/2 - 4, 16, wallMaterial, floorMaterial);
        
        // Create a single "room" object for collision detection
        const room = {
            id: 0,
            name: "Custom Domed Level",
            offsetX: 0,
            offsetY: 0,
            offsetZ: -10,
            size: 20, // Large enough to contain everything
            meshes: [...startRoom.meshes, ...walkway.meshes, ...domeRoom.meshes],
            doors: []
        };
        
        this.rooms.push(room);
        
        // Set player starting position in the starting area
        this.controls.object.position.set(0, this.playerHeight, 0);
        this.lastPlayerPosition.set(0, this.playerHeight, 0);
        this.currentRoomIndex = 0;
        this.roomsVisited = 1;
        document.getElementById('room-number').textContent = this.roomsVisited;
        
        // Apply webcam if already active
        if (this.webcamStream && this.webcamVideo.readyState >= 2) {
            console.log('loadCustomLevel: Webcam already active, applying to new level');
            setTimeout(() => {
                this.applyWebcamToWalls();
            }, 100);
        }
        
        console.log('loadCustomLevel: Custom level created');
    }
    
    createStartingRoom(x, y, z, size, wallMaterial, floorMaterial) {
        const meshes = [];
        const halfSize = size / 2;
        const wallHeight = 4;
        const wallThickness = 0.2;
        
        // Enhanced floor
        const enhancedFloorMaterial = new THREE.MeshLambertMaterial({ 
            color: 0x444444,
            flatShading: false
        });
        
        const floorGeometry = new THREE.PlaneGeometry(size, size, 10, 10);
        const floor = new THREE.Mesh(floorGeometry, enhancedFloorMaterial);
        floor.rotation.x = -Math.PI / 2;
        floor.position.set(x, y, z);
        this.scene.add(floor);
        meshes.push(floor);
        this.floorMeshes.push(floor);
        
        // Add grid lines to floor
        this.addRectangularGridLines(x, y, z, size, size, meshes);
        
        // Ceiling
        const ceilingGeometry = new THREE.PlaneGeometry(size, size, 10, 10);
        const ceiling = new THREE.Mesh(ceilingGeometry, wallMaterial);
        ceiling.rotation.x = Math.PI / 2;
        ceiling.position.set(x, y + wallHeight, z);
        this.scene.add(ceiling);
        meshes.push(ceiling);
        this.ceilingMeshes.push(ceiling);
        
        // Walls - North wall has opening for walkway
        const doorWidth = 2;
        const leftWallWidth = (size - doorWidth) / 2;
        
        // North wall - left piece
        const northLeftGeometry = new THREE.BoxGeometry(leftWallWidth, wallHeight, wallThickness);
        const northLeft = new THREE.Mesh(northLeftGeometry, wallMaterial);
        northLeft.position.set(x - size/2 + leftWallWidth/2, y + wallHeight/2, z - halfSize);
        this.scene.add(northLeft);
        meshes.push(northLeft);
        this.wallMeshes.push(northLeft);
        
        // North wall - right piece
        const northRight = new THREE.Mesh(northLeftGeometry, wallMaterial);
        northRight.position.set(x + size/2 - leftWallWidth/2, y + wallHeight/2, z - halfSize);
        this.scene.add(northRight);
        meshes.push(northRight);
        this.wallMeshes.push(northRight);
        
        // South wall (solid)
        const southGeometry = new THREE.BoxGeometry(size, wallHeight, wallThickness);
        const south = new THREE.Mesh(southGeometry, wallMaterial);
        south.position.set(x, y + wallHeight/2, z + halfSize);
        this.scene.add(south);
        meshes.push(south);
        this.wallMeshes.push(south);
        
        // East wall (solid)
        const eastGeometry = new THREE.BoxGeometry(wallThickness, wallHeight, size);
        const east = new THREE.Mesh(eastGeometry, wallMaterial);
        east.position.set(x + halfSize, y + wallHeight/2, z);
        this.scene.add(east);
        meshes.push(east);
        this.wallMeshes.push(east);
        
        // West wall (solid)
        const west = new THREE.Mesh(eastGeometry, wallMaterial);
        west.position.set(x - halfSize, y + wallHeight/2, z);
        this.scene.add(west);
        meshes.push(west);
        this.wallMeshes.push(west);
        
        return { meshes };
    }
    
    createWalkway(x, y, z, width, length, wallMaterial, floorMaterial) {
        const meshes = [];
        const wallHeight = 4;
        const wallThickness = 0.2;
        
        // Enhanced floor
        const enhancedFloorMaterial = new THREE.MeshLambertMaterial({ 
            color: 0x444444,
            flatShading: false
        });
        
        const floorGeometry = new THREE.PlaneGeometry(width, length, 10, 20);
        const floor = new THREE.Mesh(floorGeometry, enhancedFloorMaterial);
        floor.rotation.x = -Math.PI / 2;
        floor.position.set(x, y, z - length/2);
        this.scene.add(floor);
        meshes.push(floor);
        this.floorMeshes.push(floor);
        
        // Add grid lines to walkway floor
        this.addRectangularGridLines(x, y, z - length/2, width, length, meshes);
        
        // Ceiling
        const ceilingGeometry = new THREE.PlaneGeometry(width, length, 10, 20);
        const ceiling = new THREE.Mesh(ceilingGeometry, wallMaterial);
        ceiling.rotation.x = Math.PI / 2;
        ceiling.position.set(x, y + wallHeight, z - length/2);
        this.scene.add(ceiling);
        meshes.push(ceiling);
        this.ceilingMeshes.push(ceiling);
        
        // Side walls
        const wallGeometry = new THREE.BoxGeometry(wallThickness, wallHeight, length);
        
        const eastWall = new THREE.Mesh(wallGeometry, wallMaterial);
        eastWall.position.set(x + width/2, y + wallHeight/2, z - length/2);
        this.scene.add(eastWall);
        meshes.push(eastWall);
        this.wallMeshes.push(eastWall);
        
        const westWall = new THREE.Mesh(wallGeometry, wallMaterial);
        westWall.position.set(x - width/2, y + wallHeight/2, z - length/2);
        this.scene.add(westWall);
        meshes.push(westWall);
        this.wallMeshes.push(westWall);
        
        return { meshes };
    }
    
    createDomeRoom(x, y, z, diameter, wallMaterial, floorMaterial) {
        const meshes = [];
        const radius = diameter / 2;
        const wallHeight = 6;
        
        // Enhanced floor material with grid pattern for depth perception
        const enhancedFloorMaterial = new THREE.MeshLambertMaterial({ 
            color: 0x444444,
            flatShading: false
        });
        
        // Circular floor with radial UV mapping
        const floorGeometry = new THREE.CircleGeometry(radius, 32);
        this.setupRadialUVMapping(floorGeometry);
        const floor = new THREE.Mesh(floorGeometry, enhancedFloorMaterial);
        floor.rotation.x = -Math.PI / 2;
        floor.position.set(x, y, z - radius);
        this.scene.add(floor);
        meshes.push(floor);
        this.floorMeshes.push(floor);
        
        // Add concentric circles on floor for depth perception
        this.addFloorGridLines(x, y, z - radius, radius, meshes);
        
        // Cylindrical walls with continuous wrap-around UV mapping
        const wallGeometry = new THREE.CylinderGeometry(radius, radius, wallHeight, 24, 1, true);
        this.setupCylindricalUVMapping(wallGeometry);
        const walls = new THREE.Mesh(wallGeometry, wallMaterial);
        walls.position.set(x, y + wallHeight/2, z - radius);
        this.scene.add(walls);
        meshes.push(walls);
        this.wallMeshes.push(walls);
        
        // Add columns around the perimeter for depth perception
        this.addPerimeterColumns(x, y, z - radius, radius - 0.5, wallHeight, meshes);
        
        // Dome ceiling with mirrored hemisphere UV mapping (video appears twice, mirrored)
        const domeGeometry = new THREE.SphereGeometry(radius, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2);
        this.setupDomeUVMapping(domeGeometry);
        const dome = new THREE.Mesh(domeGeometry, wallMaterial);
        dome.position.set(x, y + wallHeight, z - radius);
        this.scene.add(dome);
        meshes.push(dome);
        this.ceilingMeshes.push(dome);
        
        return { meshes };
    }
    
    addFloorGridLines(x, y, z, maxRadius, meshes) {
        // Create concentric circles on the floor for depth perception
        const lineMaterial = new THREE.LineBasicMaterial({ 
            color: 0x666666,
            transparent: true,
            opacity: 0.4
        });
        
        const numCircles = 4;
        for (let i = 1; i <= numCircles; i++) {
            const circleRadius = (maxRadius / numCircles) * i;
            const circleGeometry = new THREE.BufferGeometry();
            const points = [];
            const segments = 64;
            
            for (let j = 0; j <= segments; j++) {
                const theta = (j / segments) * Math.PI * 2;
                points.push(
                    x + Math.cos(theta) * circleRadius,
                    y + 0.01, // Slightly above floor to prevent z-fighting
                    z + Math.sin(theta) * circleRadius
                );
            }
            
            circleGeometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
            const circleLine = new THREE.Line(circleGeometry, lineMaterial);
            this.scene.add(circleLine);
            meshes.push(circleLine);
        }
        
        // Add radial lines
        const numRadialLines = 8;
        for (let i = 0; i < numRadialLines; i++) {
            const angle = (i / numRadialLines) * Math.PI * 2;
            const radialGeometry = new THREE.BufferGeometry();
            const radialPoints = [
                x, y + 0.01, z,
                x + Math.cos(angle) * maxRadius, y + 0.01, z + Math.sin(angle) * maxRadius
            ];
            radialGeometry.setAttribute('position', new THREE.Float32BufferAttribute(radialPoints, 3));
            const radialLine = new THREE.Line(radialGeometry, lineMaterial);
            this.scene.add(radialLine);
            meshes.push(radialLine);
        }
    }
    
    addPerimeterColumns(x, y, z, radius, height, meshes) {
        // Add thin columns around the perimeter for depth perception
        const columnMaterial = new THREE.MeshLambertMaterial({ 
            color: 0x999999,
            flatShading: false
        });
        
        const columnRadius = 0.15;
        const columnHeight = height;
        const numColumns = 8;
        
        for (let i = 0; i < numColumns; i++) {
            const angle = (i / numColumns) * Math.PI * 2;
            const columnX = x + Math.cos(angle) * radius;
            const columnZ = z + Math.sin(angle) * radius;
            
            const columnGeometry = new THREE.CylinderGeometry(columnRadius, columnRadius, columnHeight, 8);
            const column = new THREE.Mesh(columnGeometry, columnMaterial);
            column.position.set(columnX, y + columnHeight/2, columnZ);
            this.scene.add(column);
            meshes.push(column);
            
            // Add subtle rim at top and bottom of each column
            const rimGeometry = new THREE.CylinderGeometry(columnRadius * 1.3, columnRadius * 1.3, 0.1, 8);
            const topRim = new THREE.Mesh(rimGeometry, columnMaterial);
            topRim.position.set(columnX, y + columnHeight - 0.05, columnZ);
            this.scene.add(topRim);
            meshes.push(topRim);
            
            const bottomRim = new THREE.Mesh(rimGeometry.clone(), columnMaterial);
            bottomRim.position.set(columnX, y + 0.05, columnZ);
            this.scene.add(bottomRim);
            meshes.push(bottomRim);
        }
    }
    
    addRectangularGridLines(x, y, z, width, length, meshes) {
        // Create grid lines on rectangular floor for depth perception
        const lineMaterial = new THREE.LineBasicMaterial({ 
            color: 0x666666,
            transparent: true,
            opacity: 0.4
        });
        
        const gridSpacing = 0.5; // Grid every 0.5 units
        const halfWidth = width / 2;
        const halfLength = length / 2;
        
        // Lines along width (parallel to X axis)
        const numWidthLines = Math.floor(length / gridSpacing);
        for (let i = -numWidthLines; i <= numWidthLines; i++) {
            const zPos = z + i * gridSpacing;
            if (Math.abs(zPos - z) <= halfLength) {
                const geometry = new THREE.BufferGeometry();
                const points = [
                    x - halfWidth, y + 0.01, zPos,
                    x + halfWidth, y + 0.01, zPos
                ];
                geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
                const line = new THREE.Line(geometry, lineMaterial);
                this.scene.add(line);
                meshes.push(line);
            }
        }
        
        // Lines along length (parallel to Z axis)
        const numLengthLines = Math.floor(width / gridSpacing);
        for (let i = -numLengthLines; i <= numLengthLines; i++) {
            const xPos = x + i * gridSpacing;
            if (Math.abs(xPos - x) <= halfWidth) {
                const geometry = new THREE.BufferGeometry();
                const points = [
                    xPos, y + 0.01, z - halfLength,
                    xPos, y + 0.01, z + halfLength
                ];
                geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
                const line = new THREE.Line(geometry, lineMaterial);
                this.scene.add(line);
                meshes.push(line);
            }
        }
    }
    
    setupRadialUVMapping(geometry) {
        // Create radial UV mapping for circular floor - video radiates from center
        const uvAttribute = geometry.attributes.uv;
        const posAttribute = geometry.attributes.position;
        
        for (let i = 0; i < uvAttribute.count; i++) {
            const x = posAttribute.getX(i);
            const y = posAttribute.getY(i);
            
            // Convert to polar coordinates and map to UV
            const angle = Math.atan2(y, x);
            const radius = Math.sqrt(x * x + y * y);
            
            // Map angle to U (0 to 1 wrapping around)
            const u = (angle + Math.PI) / (Math.PI * 2);
            // Map radius to V (0 at center, 1 at edge)
            const v = radius / 10; // Assuming max radius around 10
            
            uvAttribute.setXY(i, u, v);
        }
        
        uvAttribute.needsUpdate = true;
    }
    
    setupCylindricalUVMapping(geometry) {
        // Create continuous wrap-around UV mapping for cylindrical walls
        const uvAttribute = geometry.attributes.uv;
        const posAttribute = geometry.attributes.position;
        
        for (let i = 0; i < uvAttribute.count; i++) {
            const x = posAttribute.getX(i);
            const z = posAttribute.getZ(i);
            const y = posAttribute.getY(i);
            
            // Angle around the cylinder (0 to 1)
            const angle = Math.atan2(z, x);
            const u = (angle + Math.PI) / (Math.PI * 2);
            
            // Height maps to V (normalized)
            const v = (y + 3) / 6; // Assuming height of 6, centered at 0
            
            uvAttribute.setXY(i, u * 2, v); // *2 to make video repeat twice around cylinder
        }
        
        uvAttribute.needsUpdate = true;
    }
    
    setupDomeUVMapping(geometry) {
        // Create mirrored hemisphere UV mapping - video appears twice, creating symmetry
        const uvAttribute = geometry.attributes.uv;
        const posAttribute = geometry.attributes.position;
        
        for (let i = 0; i < uvAttribute.count; i++) {
            const x = posAttribute.getX(i);
            const z = posAttribute.getZ(i);
            const y = posAttribute.getY(i);
            
            // Spherical coordinates
            const radius = Math.sqrt(x * x + y * y + z * z);
            const theta = Math.atan2(z, x); // Angle around (0 to 2π)
            const phi = Math.acos(y / radius); // Angle from top (0 to π/2 for hemisphere)
            
            // Map to mirrored hemispheres
            // Split the dome into two halves, each showing the full video
            let u = (theta + Math.PI) / (Math.PI * 2); // 0 to 1 around
            
            // Create mirrored effect: first half shows video, second half shows it mirrored
            if (u > 0.5) {
                u = 1.0 - u; // Mirror the second half
            }
            u *= 2; // Scale to use full texture
            
            // V maps from pole (0) to equator (1)
            const v = phi / (Math.PI / 2);
            
            uvAttribute.setXY(i, u, v);
        }
        
        uvAttribute.needsUpdate = true;
    }
    
    async loadEnvironment(spzData) {
        if (!spzData || !spzData.rooms || !Array.isArray(spzData.rooms)) {
            throw new Error('Invalid SPZ format: missing or invalid rooms array');
        }
        
        this.clearEnvironment();
        this.spzData = spzData;
        
        document.getElementById('env-name').textContent = spzData.name || 'Unnamed';
        document.getElementById('env-author').textContent = spzData.author || 'Unknown';
        document.getElementById('env-rooms').textContent = spzData.rooms.length;
        
        this.initializeAssetGeometries();
        
        for (const roomData of spzData.rooms) {
            this.createRoomFromSPZ(roomData);
        }
        
        if (this.rooms.length > 0) {
            const firstRoom = this.rooms[0];
            this.controls.object.position.set(
                firstRoom.offsetX,
                this.playerHeight,
                firstRoom.offsetZ
            );
            this.currentRoomIndex = 0;
            this.roomsVisited = 1;
            document.getElementById('room-number').textContent = this.roomsVisited;
        }
        
        // If webcam is already active, apply it to the walls
        if (this.webcamStream && this.webcamVideo.readyState >= 2) {
            console.log('loadEnvironment: Webcam already active, applying to new walls');
            setTimeout(() => {
                this.applyWebcamToWalls();
            }, 100);
        }
        
        console.log('loadEnvironment: Environment loaded:', spzData.name, 'with', spzData.rooms.length, 'rooms');
    }
    
    clearEnvironment() {
        this.rooms.forEach(room => {
            room.meshes.forEach(mesh => {
                this.scene.remove(mesh);
                if (mesh.geometry) mesh.geometry.dispose();
            });
        });
        
        this.rooms = [];
        this.wallMeshes = [];
        this.floorMeshes = [];
        this.ceilingMeshes = [];
        this.currentRoomIndex = 0;
        this.roomsVisited = 1;
        
        // Reset video source tracking when clearing environment
        this.activeVideoSource = null;
    }
    
    createRoomFromSPZ(roomData) {
        const roomSize = roomData.size || 10;
        const wallThickness = 0.2;
        const position = roomData.position || { x: 0, y: 0, z: 0 };
        
        const room = {
            id: roomData.id,
            name: roomData.name || `Room ${roomData.id}`,
            offsetX: position.x,
            offsetY: position.y,
            offsetZ: position.z,
            size: roomSize,
            meshes: [],
            doors: []
        };
        
        const colors = roomData.colors || {};
        const wallColor = new THREE.Color(colors.walls || '#8B7355');
        const floorColor = new THREE.Color(colors.floor || '#654321');
        const ceilingColor = new THREE.Color(colors.ceiling || '#3D2817');
        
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
        this.floorMeshes.push(floor);
        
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
        this.ceilingMeshes.push(ceiling);
        
        // Create walls with doors
        const doors = roomData.doors || [];
        const doorMap = {};
        doors.forEach(door => {
            doorMap[door.side] = door;
        });
        
        const northDoor = doorMap['north'];
        this.createWall(
            room, position.x, position.y + 2, position.z - roomSize/2,
            roomSize, 4, wallThickness, wallMaterial, 'north',
            northDoor ? northDoor.width : 0,
            northDoor ? northDoor.height : 0,
            noiseIntensity * 0.8, noiseFrequency
        );
        
        const southDoor = doorMap['south'];
        this.createWall(
            room, position.x, position.y + 2, position.z + roomSize/2,
            roomSize, 4, wallThickness, wallMaterial, 'south',
            southDoor ? southDoor.width : 0,
            southDoor ? southDoor.height : 0,
            noiseIntensity * 0.8, noiseFrequency
        );
        
        const westDoor = doorMap['west'];
        this.createWall(
            room, position.x - roomSize/2, position.y + 2, position.z,
            wallThickness, 4, roomSize, wallMaterial, 'west',
            westDoor ? westDoor.width : 0,
            westDoor ? westDoor.height : 0,
            noiseIntensity * 0.8, noiseFrequency
        );
        
        const eastDoor = doorMap['east'];
        this.createWall(
            room, position.x + roomSize/2, position.y + 2, position.z,
            wallThickness, 4, roomSize, wallMaterial, 'east',
            eastDoor ? eastDoor.width : 0,
            eastDoor ? eastDoor.height : 0,
            noiseIntensity * 0.8, noiseFrequency
        );
        
        if (roomData.furniture && Array.isArray(roomData.furniture)) {
            roomData.furniture.forEach(furniture => {
                this.createFurnitureFromSPZ(room, furniture, position);
            });
        }
        
        this.rooms.push(room);
        return room;
    }
    
    createFurnitureFromSPZ(room, furniture, roomPosition) {
        const type = furniture.type;
        const pos = furniture.position || { x: 0, y: 0, z: 0 };
        const rotation = furniture.rotation || 0;
        const variant = furniture.variant || 0;
        
        const x = roomPosition.x + pos.x;
        const y = roomPosition.y + pos.y;
        const z = roomPosition.z + pos.z;
        
        switch (type) {
            case 'couch':
                this.createCouch(room, x, y, z, rotation);
                break;
            case 'table':
                this.createTable(room, x, y, z, variant);
                break;
            case 'planter':
                this.createPlanter(room, x, y, z, variant);
                break;
            case 'boxPile':
                this.createBoxPile(room, x, y, z);
                break;
            case 'pictureFrame':
                this.createPictureFrame(room, x, y, z, rotation, variant);
                break;
            default:
                console.warn('createFurnitureFromSPZ: Unknown furniture type:', type);
        }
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
        return z0 * stdDev + mean;
    }
    
    applyGaussianNoise(geometry, intensity, frequency = 1) {
        const positionAttribute = geometry.attributes.position;
        const vertex = new THREE.Vector3();
        
        for (let i = 0; i < positionAttribute.count; i++) {
            vertex.fromBufferAttribute(positionAttribute, i);
            const noise1 = this.generateGaussianNoise(0, intensity);
            const noise2 = this.generateGaussianNoise(0, intensity * 0.5);
            const combinedNoise = noise1 + noise2;
            positionAttribute.setZ(i, vertex.z + combinedNoise);
        }
        
        positionAttribute.needsUpdate = true;
        geometry.computeVertexNormals();
    }
    
    initializeAssetGeometries() {
        if (this.assetGeometries) return;
        
        this.assetGeometries = {
            couchBase: new THREE.BoxGeometry(3, 0.6, 1.2),
            couchBack: new THREE.BoxGeometry(3, 0.9, 0.2),
            couchArmrest: new THREE.BoxGeometry(0.25, 0.75, 1.2),
            couchCushion: new THREE.BoxGeometry(1.35, 0.3, 1.0),
            planterPotSmall: new THREE.CylinderGeometry(0.25, 0.2, 0.4, 6),
            planterPotMedium: new THREE.CylinderGeometry(0.35, 0.25, 0.5, 6),
            planterPotLarge: new THREE.CylinderGeometry(0.45, 0.35, 0.6, 6),
            planterPlantSmall: new THREE.ConeGeometry(0.3, 0.5, 6),
            planterPlantMedium: new THREE.ConeGeometry(0.4, 0.6, 6),
            planterPlantLarge: new THREE.ConeGeometry(0.5, 0.7, 6),
            boxSmall: new THREE.BoxGeometry(0.45, 0.45, 0.45),
            boxMedium: new THREE.BoxGeometry(0.6, 0.55, 0.6),
            boxLarge: new THREE.BoxGeometry(0.75, 0.6, 0.75),
            tableTopSmall: new THREE.BoxGeometry(1.5, 0.1, 1.0),
            tableTopMedium: new THREE.BoxGeometry(1.8, 0.12, 1.2),
            tableTopLarge: new THREE.BoxGeometry(2.1, 0.12, 1.5),
            tableLeg: new THREE.BoxGeometry(0.08, 0.7, 0.08),
            frameOuterSmall: new THREE.BoxGeometry(0.8, 1.0, 0.08),
            frameInnerSmall: new THREE.PlaneGeometry(0.65, 0.85),
            frameOuterMedium: new THREE.BoxGeometry(1.0, 1.3, 0.08),
            frameInnerMedium: new THREE.PlaneGeometry(0.85, 1.15),
            frameOuterLarge: new THREE.BoxGeometry(1.3, 1.6, 0.08),
            frameInnerLarge: new THREE.PlaneGeometry(1.15, 1.45)
        };
    }
    
    createCouch(room, x, y, z, rotation) {
        const couchMaterial = this.getSharedMaterial('couch', () => {
            return new THREE.MeshLambertMaterial({ 
                color: 0x8B4513,
                flatShading: true 
            });
        });
        
        const cushionMaterial = this.getSharedMaterial('cushion', () => {
            return new THREE.MeshLambertMaterial({ 
                color: 0xA0522D,
                flatShading: true 
            });
        });
        
        const group = new THREE.Group();
        
        const base = new THREE.Mesh(this.assetGeometries.couchBase, couchMaterial);
        base.position.set(0, 0.3, 0);
        group.add(base);
        
        const back = new THREE.Mesh(this.assetGeometries.couchBack, couchMaterial);
        back.position.set(0, 0.75, -0.5);
        group.add(back);
        
        const armLeft = new THREE.Mesh(this.assetGeometries.couchArmrest, couchMaterial);
        armLeft.position.set(-1.375, 0.675, 0);
        group.add(armLeft);
        
        const armRight = new THREE.Mesh(this.assetGeometries.couchArmrest, couchMaterial);
        armRight.position.set(1.375, 0.675, 0);
        group.add(armRight);
        
        const cushionLeft = new THREE.Mesh(this.assetGeometries.couchCushion, cushionMaterial);
        cushionLeft.position.set(-0.75, 0.75, 0.1);
        group.add(cushionLeft);
        
        const cushionRight = new THREE.Mesh(this.assetGeometries.couchCushion, cushionMaterial);
        cushionRight.position.set(0.75, 0.75, 0.1);
        group.add(cushionRight);
        
        group.position.set(x, y, z);
        group.rotation.y = rotation;
        
        group.traverse((child) => {
            if (child.isMesh) {
                child.matrixAutoUpdate = false;
                child.updateMatrix();
            }
        });
        
        this.scene.add(group);
        room.meshes.push(group);
    }
    
    createPlanter(room, x, y, z, variant = 1) {
        const potMaterial = this.getSharedMaterial('pot', () => {
            return new THREE.MeshLambertMaterial({ 
                color: 0x8B4513,
                flatShading: true 
            });
        });
        
        const plantMaterial = this.getSharedMaterial('plant', () => {
            return new THREE.MeshLambertMaterial({ 
                color: 0x228B22,
                flatShading: true 
            });
        });
        
        let potGeometry, plantGeometry, potHeight, plantHeight;
        if (variant === 0) {
            potGeometry = this.assetGeometries.planterPotSmall;
            plantGeometry = this.assetGeometries.planterPlantSmall;
            potHeight = 0.2;
            plantHeight = 0.55;
        } else if (variant === 2) {
            potGeometry = this.assetGeometries.planterPotLarge;
            plantGeometry = this.assetGeometries.planterPlantLarge;
            potHeight = 0.3;
            plantHeight = 0.75;
        } else {
            potGeometry = this.assetGeometries.planterPotMedium;
            plantGeometry = this.assetGeometries.planterPlantMedium;
            potHeight = 0.25;
            plantHeight = 0.65;
        }
        
        const group = new THREE.Group();
        
        const pot = new THREE.Mesh(potGeometry, potMaterial);
        pot.position.set(0, potHeight, 0);
        group.add(pot);
        
        const plant1 = new THREE.Mesh(plantGeometry, plantMaterial);
        plant1.position.set(0, plantHeight, 0);
        group.add(plant1);
        
        const plant2 = new THREE.Mesh(plantGeometry, plantMaterial);
        plant2.position.set(0.15, plantHeight + 0.1, 0.08);
        plant2.rotation.z = 0.3;
        group.add(plant2);
        
        const plant3 = new THREE.Mesh(plantGeometry, plantMaterial);
        plant3.position.set(-0.12, plantHeight + 0.05, -0.08);
        plant3.rotation.z = -0.2;
        group.add(plant3);
        
        group.position.set(x, y, z);
        
        group.traverse((child) => {
            if (child.isMesh) {
                child.matrixAutoUpdate = false;
                child.updateMatrix();
            }
        });
        
        this.scene.add(group);
        room.meshes.push(group);
    }
    
    createBoxPile(room, x, y, z) {
        const boxMaterial = this.getSharedMaterial('box', () => {
            return new THREE.MeshLambertMaterial({ 
                color: 0xD2691E,
                flatShading: true 
            });
        });
        
        const group = new THREE.Group();
        
        const box1 = new THREE.Mesh(this.assetGeometries.boxLarge, boxMaterial);
        box1.position.set(0, 0.3, 0);
        box1.rotation.y = 0.2;
        group.add(box1);
        
        const box2 = new THREE.Mesh(this.assetGeometries.boxMedium, boxMaterial);
        box2.position.set(0.15, 0.875, 0.08);
        box2.rotation.y = -0.5;
        group.add(box2);
        
        const box3 = new THREE.Mesh(this.assetGeometries.boxSmall, boxMaterial);
        box3.position.set(-0.15, 1.45, -0.08);
        box3.rotation.y = 0.8;
        group.add(box3);
        
        group.position.set(x, y, z);
        
        group.traverse((child) => {
            if (child.isMesh) {
                child.matrixAutoUpdate = false;
                child.updateMatrix();
            }
        });
        
        this.scene.add(group);
        room.meshes.push(group);
    }
    
    createTable(room, x, y, z, variant = 1) {
        const tableMaterial = this.getSharedMaterial('table', () => {
            return new THREE.MeshLambertMaterial({ 
                color: 0x654321,
                flatShading: true 
            });
        });
        
        let tableTopGeometry, legPositions;
        if (variant === 0) {
            tableTopGeometry = this.assetGeometries.tableTopSmall;
            legPositions = [
                [-0.65, 0.35, -0.45],
                [0.65, 0.35, -0.45],
                [-0.65, 0.35, 0.45],
                [0.65, 0.35, 0.45]
            ];
        } else if (variant === 2) {
            tableTopGeometry = this.assetGeometries.tableTopLarge;
            legPositions = [
                [-0.95, 0.35, -0.7],
                [0.95, 0.35, -0.7],
                [-0.95, 0.35, 0.7],
                [0.95, 0.35, 0.7]
            ];
        } else {
            tableTopGeometry = this.assetGeometries.tableTopMedium;
            legPositions = [
                [-0.8, 0.35, -0.55],
                [0.8, 0.35, -0.55],
                [-0.8, 0.35, 0.55],
                [0.8, 0.35, 0.55]
            ];
        }
        
        const group = new THREE.Group();
        
        const top = new THREE.Mesh(tableTopGeometry, tableMaterial);
        top.position.set(0, 0.7, 0);
        group.add(top);
        
        legPositions.forEach(pos => {
            const leg = new THREE.Mesh(this.assetGeometries.tableLeg, tableMaterial);
            leg.position.set(...pos);
            group.add(leg);
        });
        
        group.position.set(x, y, z);
        
        group.traverse((child) => {
            if (child.isMesh) {
                child.matrixAutoUpdate = false;
                child.updateMatrix();
            }
        });
        
        this.scene.add(group);
        room.meshes.push(group);
    }
    
    createPictureFrame(room, x, y, z, rotation, variant = 1) {
        const frameMaterial = this.getSharedMaterial('frame', () => {
            return new THREE.MeshLambertMaterial({ 
                color: 0x8B7355,
                flatShading: true 
            });
        });
        
        const pictureHue = Math.random();
        const pictureColor = new THREE.Color().setHSL(pictureHue, 0.6, 0.5);
        const pictureMaterial = this.getSharedMaterial('picture_' + pictureColor.getHexString(), () => {
            return new THREE.MeshLambertMaterial({ 
                color: pictureColor,
                flatShading: true 
            });
        });
        
        let frameOuterGeometry, frameInnerGeometry;
        if (variant === 0) {
            frameOuterGeometry = this.assetGeometries.frameOuterSmall;
            frameInnerGeometry = this.assetGeometries.frameInnerSmall;
        } else if (variant === 2) {
            frameOuterGeometry = this.assetGeometries.frameOuterLarge;
            frameInnerGeometry = this.assetGeometries.frameInnerLarge;
        } else {
            frameOuterGeometry = this.assetGeometries.frameOuterMedium;
            frameInnerGeometry = this.assetGeometries.frameInnerMedium;
        }
        
        const group = new THREE.Group();
        
        const frame = new THREE.Mesh(frameOuterGeometry, frameMaterial);
        group.add(frame);
        
        const picture = new THREE.Mesh(frameInnerGeometry, pictureMaterial);
        picture.position.set(0, 0, 0.05);
        group.add(picture);
        
        group.position.set(x, y, z);
        group.rotation.y = rotation;
        
        group.traverse((child) => {
            if (child.isMesh) {
                child.matrixAutoUpdate = false;
                child.updateMatrix();
            }
        });
        
        this.scene.add(group);
        room.meshes.push(group);
    }
    
    createWall(room, x, y, z, width, height, depth, material, side, doorWidth = 0, doorHeight = 0, noiseIntensity = 0, noiseFrequency = 1) {
        if (doorWidth > 0 && doorHeight > 0) {
            const leftWidth = (width - doorWidth) / 2;
            const rightWidth = leftWidth;
            const topHeight = height - doorHeight;
            
            const leftGeometry = new THREE.BoxGeometry(leftWidth, height, depth, Math.floor(leftWidth * 2), Math.floor(height * 2), 1);
            if (noiseIntensity > 0) this.applyGaussianNoise(leftGeometry, noiseIntensity, noiseFrequency);
            
            const rightGeometry = new THREE.BoxGeometry(rightWidth, height, depth, Math.floor(rightWidth * 2), Math.floor(height * 2), 1);
            if (noiseIntensity > 0) this.applyGaussianNoise(rightGeometry, noiseIntensity, noiseFrequency);
            
            const topGeometry = new THREE.BoxGeometry(doorWidth, topHeight, depth, Math.floor(doorWidth * 2), Math.floor(topHeight * 2), 1);
            if (noiseIntensity > 0) this.applyGaussianNoise(topGeometry, noiseIntensity, noiseFrequency);
            
            const leftWall = new THREE.Mesh(leftGeometry, material);
            leftWall.position.set(x - doorWidth/2 - leftWidth/2, y, z);
            leftWall.matrixAutoUpdate = false;
            leftWall.updateMatrix();
            this.scene.add(leftWall);
            room.meshes.push(leftWall);
            this.wallMeshes.push(leftWall);
            
            const rightWall = new THREE.Mesh(rightGeometry, material);
            rightWall.position.set(x + doorWidth/2 + rightWidth/2, y, z);
            rightWall.matrixAutoUpdate = false;
            rightWall.updateMatrix();
            this.scene.add(rightWall);
            room.meshes.push(rightWall);
            this.wallMeshes.push(rightWall);
            
            const topWall = new THREE.Mesh(topGeometry, material);
            topWall.position.set(x, y + doorHeight/2 + topHeight/2, z);
            topWall.matrixAutoUpdate = false;
            topWall.updateMatrix();
            this.scene.add(topWall);
            room.meshes.push(topWall);
            this.wallMeshes.push(topWall);
            
            const doorFrameMaterial = this.getSharedMaterial('doorFrame', () => {
                return new THREE.MeshLambertMaterial({ 
                    color: 0x8B4513,
                    flatShading: true
                });
            });
            const frameThickness = 0.15;
            
            const frameSideGeometry = new THREE.BoxGeometry(frameThickness, doorHeight, depth * 2);
            const frameTopGeometry = new THREE.BoxGeometry(doorWidth, frameThickness, depth * 2);
            
            const frameLeft = new THREE.Mesh(frameSideGeometry, doorFrameMaterial);
            frameLeft.position.set(x - doorWidth/2, y - height/2 + doorHeight/2, z);
            frameLeft.matrixAutoUpdate = false;
            frameLeft.updateMatrix();
            this.scene.add(frameLeft);
            room.meshes.push(frameLeft);
            
            const frameRight = new THREE.Mesh(frameSideGeometry.clone(), doorFrameMaterial);
            frameRight.position.set(x + doorWidth/2, y - height/2 + doorHeight/2, z);
            frameRight.matrixAutoUpdate = false;
            frameRight.updateMatrix();
            this.scene.add(frameRight);
            room.meshes.push(frameRight);
            
            const frameTop = new THREE.Mesh(frameTopGeometry, doorFrameMaterial);
            frameTop.position.set(x, y - height/2 + doorHeight, z);
            frameTop.matrixAutoUpdate = false;
            frameTop.updateMatrix();
            this.scene.add(frameTop);
            room.meshes.push(frameTop);
            
            room.doors.push({
                side: side,
                x: x,
                y: y - height/2 + doorHeight/2,
                z: z,
                width: doorWidth,
                height: doorHeight
            });
        } else {
            const segments = Math.floor(Math.max(width, height) * 2);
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
            this.wallMeshes.push(wall);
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
        if (!this.spzData) return;
        
        const currentRoom = this.rooms[this.currentRoomIndex];
        const playerPos = this.controls.object.position;
        
        currentRoom.doors.forEach(door => {
            const distX = Math.abs(playerPos.x - door.x);
            const distZ = Math.abs(playerPos.z - door.z);
            const distY = Math.abs(playerPos.y - door.y);
            
            const threshold = 1.0;
            if (distY < door.height / 2) {
                if (door.side === 'north' && distX < door.width / 2 && playerPos.z < door.z && Math.abs(playerPos.z - door.z) < threshold) {
                    this.tryEnterAdjacentRoom(door.side, currentRoom);
                } else if (door.side === 'south' && distX < door.width / 2 && playerPos.z > door.z && Math.abs(playerPos.z - door.z) < threshold) {
                    this.tryEnterAdjacentRoom(door.side, currentRoom);
                } else if (door.side === 'east' && distZ < door.width / 2 && playerPos.x > door.x && Math.abs(playerPos.x - door.x) < threshold) {
                    this.tryEnterAdjacentRoom(door.side, currentRoom);
                } else if (door.side === 'west' && distZ < door.width / 2 && playerPos.x < door.x && Math.abs(playerPos.x - door.x) < threshold) {
                    this.tryEnterAdjacentRoom(door.side, currentRoom);
                }
            }
        });
    }
    
    tryEnterAdjacentRoom(doorSide, currentRoom) {
        let targetX = currentRoom.offsetX;
        let targetZ = currentRoom.offsetZ;
        
        switch (doorSide) {
            case 'north':
                targetZ -= currentRoom.size;
                break;
            case 'south':
                targetZ += currentRoom.size;
                break;
            case 'east':
                targetX += currentRoom.size;
                break;
            case 'west':
                targetX -= currentRoom.size;
                break;
        }
        
        const adjacentRoom = this.rooms.find(room => 
            room.offsetX === targetX && room.offsetZ === targetZ
        );
        
        if (adjacentRoom) {
            const newIndex = this.rooms.indexOf(adjacentRoom);
            if (newIndex !== this.currentRoomIndex) {
                this.currentRoomIndex = newIndex;
                this.roomsVisited++;
                document.getElementById('room-number').textContent = this.roomsVisited;
                this.showToast(`Entered: ${adjacentRoom.name}`);
                console.log('tryEnterAdjacentRoom: Entered room:', adjacentRoom.name);
            }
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
    
    // Webcam and Daydream Integration
    
    setupWebcamControls() {
        document.getElementById('startWebcamBtn').addEventListener('click', () => {
            this.startWebcam();
            this.updateInputButtonStates();
        });
        
        document.getElementById('startFluidCanvasBtn').addEventListener('click', () => {
            this.startFluidCanvas();
            this.updateInputButtonStates();
        });
        
        document.getElementById('createStreamBtn').addEventListener('click', () => {
            this.createDaydreamStream();
        });
        
        document.getElementById('updateParamsBtn').addEventListener('click', () => {
            this.updateParameters();
        });
        
        document.getElementById('manualSwitchBtn').addEventListener('click', () => {
            this.manualSwitchToAI();
        });
        
        this.populateDefaultParams();
    }
    
    updateInputButtonStates() {
        const webcamBtn = document.getElementById('startWebcamBtn');
        const fluidBtn = document.getElementById('startFluidCanvasBtn');
        
        // Reset both buttons
        webcamBtn.style.opacity = '0.5';
        webcamBtn.style.border = 'none';
        fluidBtn.style.opacity = '0.5';
        fluidBtn.style.border = 'none';
        
        // Highlight active input
        if (this.activeInputSource === 'webcam') {
            webcamBtn.style.opacity = '1';
            webcamBtn.style.border = '2px solid #fff';
        } else if (this.activeInputSource === 'fluid') {
            fluidBtn.style.opacity = '1';
            fluidBtn.style.border = '2px solid #fff';
        }
    }
    
    manualSwitchToAI() {
        console.log('manualSwitchToAI: Manual switch triggered');
        console.log('manualSwitchToAI: AI video readyState:', this.aiOutputVideo.readyState);
        console.log('manualSwitchToAI: AI video currentTime:', this.aiOutputVideo.currentTime);
        console.log('manualSwitchToAI: AI video paused:', this.aiOutputVideo.paused);
        console.log('manualSwitchToAI: AI video src:', this.aiOutputVideo.src);
        console.log('manualSwitchToAI: AI video videoWidth:', this.aiOutputVideo.videoWidth);
        console.log('manualSwitchToAI: AI video videoHeight:', this.aiOutputVideo.videoHeight);
        console.log('manualSwitchToAI: AI texture exists:', !!this.aiVideoTexture);
        
        if (!this.aiVideoTexture) {
            console.log('manualSwitchToAI: Creating AI texture now');
            if (this.aiOutputVideo.videoWidth > 0 && this.aiOutputVideo.videoHeight > 0) {
                this.aiVideoTexture = new THREE.VideoTexture(this.aiOutputVideo);
                this.aiVideoTexture.minFilter = THREE.LinearFilter;
                this.aiVideoTexture.magFilter = THREE.LinearFilter;
                this.aiVideoTexture.format = THREE.RGBFormat;
                this.aiVideoTexture.wrapS = THREE.RepeatWrapping;
                this.aiVideoTexture.wrapT = THREE.MirroredRepeatWrapping;
                console.log('manualSwitchToAI: AI texture created');
            } else {
                console.error('manualSwitchToAI: Video has no dimensions, cannot create texture');
                this.showToast('AI video not ready yet!');
                return;
            }
        }
        
        const totalSurfaces = this.wallMeshes.length + this.floorMeshes.length + this.ceilingMeshes.length;
        if (totalSurfaces === 0) {
            console.error('manualSwitchToAI: No surfaces found!');
            this.showToast('Load environment first!');
            return;
        }
        
        console.log('manualSwitchToAI: Calling applyVideoTextureToWalls');
        this.applyVideoTextureToWalls();
        this.showToast('Manually switched to AI!');
    }
    
    async startWebcam() {
        console.log('startWebcam: Starting webcam...');
        try {
            this.webcamStream = await navigator.mediaDevices.getUserMedia({ 
                video: { width: 640, height: 480 },
                audio: false 
            });
            
            this.webcamVideo.srcObject = this.webcamStream;
            document.getElementById('webcam-preview').style.display = 'block';
            
            // Set as active input source
            this.activeInputSource = 'webcam';
            
            // Wait for video to be ready, then apply to walls
            this.webcamVideo.addEventListener('loadeddata', () => {
                console.log('startWebcam: Webcam video loaded, applying to walls');
                this.applyWebcamToWalls();
            }, { once: true });
            
            this.updateWebcamStatus('Webcam active (AI INPUT)', 'success');
            this.updateFluidStatus('Fluid canvas inactive', 'default');
            document.getElementById('createStreamBtn').disabled = false;
            
            console.log('startWebcam: Webcam started successfully, set as AI input');
            this.showToast('Webcam on walls + AI INPUT!');
        } catch (error) {
            console.error('startWebcam: Error accessing webcam:', error);
            this.updateWebcamStatus('Webcam error: ' + error.message, 'error');
            this.showToast('Webcam access denied');
        }
    }
    
    async createDaydreamStream() {
        console.log('createDaydreamStream: Creating Daydream stream...');
        const apiKey = document.getElementById('apiKey').value.trim();
        
        if (!apiKey) {
            this.updateStreamStatus('Please enter API key', 'error');
            return;
        }
        
        // Check which input source is active
        if (!this.activeInputSource) {
            this.updateStreamStatus('Start webcam or fluid canvas first', 'error');
            return;
        }
        
        const inputStream = this.activeInputSource === 'webcam' ? this.webcamStream : this.fluidCanvasStream;
        const inputName = this.activeInputSource === 'webcam' ? 'Webcam' : 'Fluid Canvas';
        
        if (!inputStream) {
            this.updateStreamStatus(`${inputName} not ready`, 'error');
            return;
        }
        
        console.log(`createDaydreamStream: Using ${inputName} as input source`);
        this.updateStreamStatus(`Creating AI stream with ${inputName}...`, 'warning');
        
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
            
            console.log('createDaydreamStream: Stream created:', this.streamId);
            this.updateStreamStatus(`Stream created with ${inputName}!`, 'success');
            
            await this.setupWebRTCStreaming(streamData.whip_url, inputStream, inputName);
            
            console.log('createDaydreamStream: AI output playback ID:', outputPlaybackId);
            
            document.getElementById('updateParamsBtn').disabled = false;
            document.getElementById('manualSwitchBtn').disabled = false;
            
            // Submit parameters first, then wait for stream to start producing video
            setTimeout(async () => {
                console.log('createDaydreamStream: Submitting initial parameters...');
                await this.updateParameters();
                
                // Wait longer for the AI to start processing and video to become available
                // Daydream streams need time to warm up and start producing video output
                setTimeout(() => {
                    console.log('createDaydreamStream: Setting up AI video texture (waiting for stream to warm up)...');
                    this.setupAIVideoTexture(outputPlaybackId);
                }, 8000); // Wait 8 seconds for stream to start
            }, 2000);
            
        } catch (error) {
            console.error('createDaydreamStream: Error creating stream:', error);
            this.updateStreamStatus('Failed: ' + error.message, 'error');
        }
    }
    
    async setupWebRTCStreaming(whipUrl, inputStream, inputName) {
        console.log('setupWebRTCStreaming: Setting up WebRTC to:', whipUrl);
        console.log('setupWebRTCStreaming: Using input source:', inputName);
        try {
            this.peerConnection = new RTCPeerConnection({
                iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
            });
            
            inputStream.getTracks().forEach((track) => {
                console.log('setupWebRTCStreaming: Adding track:', track.kind, 'from', inputName);
                this.peerConnection.addTrack(track, inputStream);
            });
            
            const offer = await this.peerConnection.createOffer();
            await this.peerConnection.setLocalDescription(offer);
            console.log('setupWebRTCStreaming: Created offer');
            
            const response = await fetch(whipUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/sdp',
                },
                body: offer.sdp,
            });
            
            console.log('setupWebRTCStreaming: WHIP response:', response.status);
            
            if (!response.ok) {
                const errorText = await response.text();
                console.error('setupWebRTCStreaming: WHIP error:', errorText);
                throw new Error(`WHIP error! status: ${response.status}`);
            }
            
            const answerSdp = await response.text();
            await this.peerConnection.setRemoteDescription({
                type: 'answer',
                sdp: answerSdp,
            });
            
            console.log('setupWebRTCStreaming: WebRTC connection established');
            this.updateStreamStatus(`${inputName} streaming to AI!`, 'success');
        } catch (error) {
            console.error('setupWebRTCStreaming: Error:', error);
            this.updateStreamStatus('Streaming failed: ' + error.message, 'error');
        }
    }
    
    setupAIVideoTexture(outputPlaybackId) {
        console.log('setupAIVideoTexture: Setting up video texture with playback ID:', outputPlaybackId);
        
        // Use lvpr.tv direct video URL (same approach as working examples, but for video element instead of iframe)
        // This is more reliable than HLS for getting the video stream
        const playbackUrl = `https://lvpr.tv/?v=${outputPlaybackId}&lowLatency=force`;
        console.log('setupAIVideoTexture: Playback URL:', playbackUrl);
        
        // Store playback ID for manual retry
        this.currentPlaybackId = outputPlaybackId;
        
        // Enable manual switch button now that we have a playback ID
        document.getElementById('manualSwitchBtn').disabled = false;
        
        // Try HLS URL directly - this is what Livepeer provides
        const hlsUrl = `https://livepeercdn.studio/hls/${outputPlaybackId}/index.m3u8`;
        console.log('setupAIVideoTexture: Also trying HLS URL:', hlsUrl);
        
        // Setup video element with HLS
        this.loadHLSVideo(hlsUrl);
    }
    
    loadHLSVideo(hlsUrl) {
        // Load hls.js from CDN
        if (typeof Hls === 'undefined') {
            const script = document.createElement('script');
            script.src = 'https://cdn.jsdelivr.net/npm/hls.js@latest';
            script.onload = () => {
                this.initializeHLS(hlsUrl);
            };
            document.head.appendChild(script);
        } else {
            this.initializeHLS(hlsUrl);
        }
    }
    
    initializeHLS(hlsUrl, retryCount = 0) {
        console.log('initializeHLS: Starting HLS initialization with ultra-low latency settings, retry:', retryCount);
        if (Hls.isSupported()) {
            // Set up event listeners BEFORE loading the source (only first time)
            if (retryCount === 0) {
                this.setupVideoTextureEvents();
            }
            
            // ULTRA LOW LATENCY HLS Configuration
            const hls = new Hls({
                enableWorker: true,
                lowLatencyMode: true,
                // Aggressive low latency settings
                backBufferLength: 0,           // Don't keep old segments
                maxBufferLength: 1,             // Keep only 1 second buffer
                maxMaxBufferLength: 2,          // Maximum 2 seconds
                maxBufferSize: 10 * 1000 * 1000, // 10MB max buffer
                maxBufferHole: 0.1,             // Small buffer hole tolerance
                highBufferWatchdogPeriod: 1,    // Check buffer health frequently
                nudgeOffset: 0.05,              // Tiny nudge offset
                nudgeMaxRetry: 5,
                maxFragLookUpTolerance: 0.1,
                liveSyncDurationCount: 1,       // Keep only 1 segment in live sync
                liveMaxLatencyDurationCount: 2, // Maximum 2 segments latency
                liveDurationInfinity: false,
                liveBackBufferLength: 0,        // No back buffer for live
                maxLoadingDelay: 1,             // Start loading quickly
                minAutoBitrate: 0,
                abrEwmaFastLive: 1.5,
                abrEwmaSlowLive: 3,
                abrBandWidthFactor: 0.8,
                abrBandWidthUpFactor: 0.5,
                startLevel: -1,                 // Auto start level
                testBandwidth: false,           // Skip bandwidth test
                progressive: true,              // Progressive streaming
                // Manifest loading
                manifestLoadingTimeOut: 5000,
                manifestLoadingMaxRetry: 2,
                manifestLoadingRetryDelay: 500,
                // Level loading
                levelLoadingTimeOut: 5000,
                levelLoadingMaxRetry: 2,
                levelLoadingRetryDelay: 500,
                // Fragment loading
                fragLoadingTimeOut: 10000,
                fragLoadingMaxRetry: 3,
                fragLoadingRetryDelay: 500
            });
            
            hls.on(Hls.Events.MANIFEST_PARSED, () => {
                console.log('initializeHLS: HLS manifest parsed successfully, attempting to play video');
                this.updateStreamStatus('AI video loading...', 'warning');
                this.aiOutputVideo.play().catch(e => {
                    console.error('initializeHLS: Error playing video:', e);
                });
            });
            
            hls.on(Hls.Events.ERROR, (event, data) => {
                console.error('initializeHLS: HLS error:', event, data);
                if (data.fatal) {
                    switch(data.type) {
                        case Hls.ErrorTypes.NETWORK_ERROR:
                            console.error('initializeHLS: Fatal network error encountered');
                            if (retryCount < 3) {
                                console.log('initializeHLS: Retrying in 3 seconds...');
                                setTimeout(() => {
                                    this.initializeHLS(hlsUrl, retryCount + 1);
                                }, 3000);
                            } else {
                                console.error('initializeHLS: Max retries reached');
                                this.updateStreamStatus('AI video failed to load - try manual switch', 'error');
                            }
                            break;
                        case Hls.ErrorTypes.MEDIA_ERROR:
                            console.error('initializeHLS: Fatal media error encountered, trying to recover');
                            hls.recoverMediaError();
                            break;
                        default:
                            console.error('initializeHLS: Fatal error, cannot recover');
                            this.updateStreamStatus('Video playback error - try manual switch', 'error');
                            break;
                    }
                }
            });
            
            hls.on(Hls.Events.FRAG_LOADED, () => {
                console.log('initializeHLS: HLS fragment loaded successfully');
            });
            
            console.log('initializeHLS: Loading HLS source:', hlsUrl);
            hls.loadSource(hlsUrl);
            hls.attachMedia(this.aiOutputVideo);
            
            // Store HLS instance for cleanup
            this.hlsInstance = hls;
        } else {
            console.error('initializeHLS: HLS is not supported in this browser');
            this.updateStreamStatus('Browser does not support video', 'error');
        }
    }
    
    setupVideoTextureEvents() {
        if (this.aiVideoEventsSetup) {
            console.log('setupVideoTextureEvents: Event listeners already set up, skipping');
            return;
        }
        
        console.log('setupVideoTextureEvents: Setting up AI video event listeners, current readyState:', this.aiOutputVideo.readyState);
        this.aiVideoEventsSetup = true;
        
        const applyAITexture = () => {
            console.log('setupVideoTextureEvents: AI video loaded, creating texture');
            console.log('setupVideoTextureEvents: Video dimensions:', this.aiOutputVideo.videoWidth, 'x', this.aiOutputVideo.videoHeight);
            
            if (this.aiVideoTexture) {
                console.log('setupVideoTextureEvents: AI texture already exists, disposing old one');
                this.aiVideoTexture.dispose();
            }
            
            this.aiVideoTexture = new THREE.VideoTexture(this.aiOutputVideo);
            this.aiVideoTexture.minFilter = THREE.LinearFilter;
            this.aiVideoTexture.magFilter = THREE.LinearFilter;
            this.aiVideoTexture.format = THREE.RGBFormat;
            this.aiVideoTexture.wrapS = THREE.RepeatWrapping;
            this.aiVideoTexture.wrapT = THREE.MirroredRepeatWrapping;
            
            console.log('setupVideoTextureEvents: Calling applyVideoTextureToWalls with', this.wallMeshes.length, 'walls');
            this.applyVideoTextureToWalls();
            
            this.showToast('Switched to AI video!');
            this.updateStreamStatus('AI video on walls!', 'success');
            console.log('setupVideoTextureEvents: Successfully switched to AI video');
        };
        
        this.aiOutputVideo.addEventListener('loadeddata', () => {
            console.log('setupVideoTextureEvents: loadeddata event fired');
            document.getElementById('ai-preview').style.display = 'block';
            applyAITexture();
        }, { once: true });
        
        this.aiOutputVideo.addEventListener('loadedmetadata', () => {
            console.log('setupVideoTextureEvents: loadedmetadata event fired, video size:', this.aiOutputVideo.videoWidth, 'x', this.aiOutputVideo.videoHeight);
            document.getElementById('ai-preview').style.display = 'block';
        });
        
        this.aiOutputVideo.addEventListener('canplay', () => {
            console.log('setupVideoTextureEvents: canplay event fired');
        });
        
        this.aiOutputVideo.addEventListener('playing', () => {
            console.log('setupVideoTextureEvents: playing event fired');
        });
        
        this.aiOutputVideo.addEventListener('error', (e) => {
            console.error('setupVideoTextureEvents: AI video error event:', e);
            console.error('setupVideoTextureEvents: Video error code:', this.aiOutputVideo.error ? this.aiOutputVideo.error.code : 'unknown');
            console.error('setupVideoTextureEvents: Video error message:', this.aiOutputVideo.error ? this.aiOutputVideo.error.message : 'unknown');
            this.updateStreamStatus('Video load error', 'error');
        });
        
        // Check if video is already ready
        if (this.aiOutputVideo.readyState >= 2) {
            console.log('setupVideoTextureEvents: Video already has data, applying texture immediately');
            applyAITexture();
        }
    }
    
    
    applyWebcamToWalls() {
        const totalSurfaces = this.wallMeshes.length + this.ceilingMeshes.length;
        if (totalSurfaces === 0) {
            console.log('applyWebcamToWalls: No surfaces found, load environment first');
            this.showToast('Load environment first!');
            return;
        }
        
        console.log('applyWebcamToWalls: Applying webcam texture to', this.wallMeshes.length, 'walls,', this.ceilingMeshes.length, 'ceilings (floor excluded for depth perception)');
        
        // Create video texture from webcam with proper wrapping
        this.webcamTexture = new THREE.VideoTexture(this.webcamVideo);
        this.webcamTexture.minFilter = THREE.LinearFilter;
        this.webcamTexture.magFilter = THREE.LinearFilter;
        this.webcamTexture.format = THREE.RGBFormat;
        this.webcamTexture.wrapS = THREE.RepeatWrapping;
        this.webcamTexture.wrapT = THREE.MirroredRepeatWrapping; // Mirrored repeat for seamless reflection
        
        const videoMaterial = new THREE.MeshBasicMaterial({ 
            map: this.webcamTexture,
            side: THREE.DoubleSide
        });
        
        // Apply to walls
        this.wallMeshes.forEach((wallMesh, index) => {
            if (wallMesh.isMesh) {
                wallMesh.material = videoMaterial;
                wallMesh.matrixAutoUpdate = true;
                console.log('applyWebcamToWalls: Applied webcam to wall', index);
            }
        });
        
        // Skip floors - keep them with their original material for depth perception
        
        // Apply to ceilings
        this.ceilingMeshes.forEach((ceilingMesh, index) => {
            if (ceilingMesh.isMesh) {
                ceilingMesh.material = videoMaterial;
                ceilingMesh.matrixAutoUpdate = true;
                console.log('applyWebcamToWalls: Applied webcam to ceiling', index);
            }
        });
        
        this.activeVideoSource = 'webcam';
    }
    
    applyVideoTextureToWalls() {
        console.log('applyVideoTextureToWalls: Starting to apply AI texture');
        console.log('applyVideoTextureToWalls: Number of walls:', this.wallMeshes.length);
        console.log('applyVideoTextureToWalls: Number of floors:', this.floorMeshes.length);
        console.log('applyVideoTextureToWalls: Number of ceilings:', this.ceilingMeshes.length);
        console.log('applyVideoTextureToWalls: AI texture exists:', !!this.aiVideoTexture);
        console.log('applyVideoTextureToWalls: AI video element exists:', !!this.aiOutputVideo);
        console.log('applyVideoTextureToWalls: AI video readyState:', this.aiOutputVideo.readyState);
        
        if (!this.aiVideoTexture) {
            console.error('applyVideoTextureToWalls: AI video texture is not initialized!');
            return;
        }
        
        const totalSurfaces = this.wallMeshes.length + this.ceilingMeshes.length;
        if (totalSurfaces === 0) {
            console.error('applyVideoTextureToWalls: No surfaces found!');
            return;
        }
        
        // Set up proper texture wrapping for seamless appearance
        this.aiVideoTexture.wrapS = THREE.RepeatWrapping;
        this.aiVideoTexture.wrapT = THREE.MirroredRepeatWrapping;
        
        const videoMaterial = new THREE.MeshBasicMaterial({ 
            map: this.aiVideoTexture,
            side: THREE.DoubleSide
        });
        
        console.log('applyVideoTextureToWalls: Created material with AI texture');
        
        let appliedCount = 0;
        
        // Apply to walls
        this.wallMeshes.forEach((wallMesh, index) => {
            if (wallMesh.isMesh) {
                const oldMaterial = wallMesh.material;
                wallMesh.material = videoMaterial;
                wallMesh.matrixAutoUpdate = true;
                appliedCount++;
                console.log('applyVideoTextureToWalls: Applied AI video to wall', index, '(was using:', oldMaterial.type, ')');
            }
        });
        
        // Skip floors - keep them with their original material for depth perception
        
        // Apply to ceilings
        this.ceilingMeshes.forEach((ceilingMesh, index) => {
            if (ceilingMesh.isMesh) {
                const oldMaterial = ceilingMesh.material;
                ceilingMesh.material = videoMaterial;
                ceilingMesh.matrixAutoUpdate = true;
                appliedCount++;
                console.log('applyVideoTextureToWalls: Applied AI video to ceiling', index, '(was using:', oldMaterial.type, ')');
            }
        });
        
        console.log('applyVideoTextureToWalls: Successfully applied AI texture to', appliedCount, 'total surfaces');
        this.activeVideoSource = 'ai';
        console.log('applyVideoTextureToWalls: Active video source now:', this.activeVideoSource);
    }
    
    async updateParameters() {
        console.log('updateParameters: Updating parameters...');
        if (!this.streamId) {
            this.updateStreamStatus('No active stream', 'error');
            return;
        }
        
        const apiKey = document.getElementById('apiKey').value.trim();
        const pipelineParamsText = document.getElementById('pipelineParams').value.trim();
        
        let pipelineParams = {
            seed: 42,
            delta: 0.7,
            width: 512,
            height: 512,
            prompt: "beautiful dreamy room interior",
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
                pipelineParams = { ...pipelineParams, ...customParams };
                console.log('updateParameters: Using custom params');
            } catch (error) {
                console.error('updateParameters: Invalid JSON:', error);
                this.updateStreamStatus('Invalid JSON', 'error');
                return;
            }
        }
        
        const params = {
            model_id: 'streamdiffusion-sdxl',
            pipeline: 'live-video-to-video',
            params: pipelineParams
        };
        
        try {
            this.updateStreamStatus('Updating...', 'warning');
            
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
            
            console.log('updateParameters: Response status:', response.status);
            
            if (!response.ok) {
                const errorText = await response.text();
                console.error('updateParameters: Error:', errorText);
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            
            const responseData = await response.json();
            console.log('updateParameters: Success:', responseData);
            this.updateStreamStatus('Parameters updated!', 'success');
            
        } catch (error) {
            console.error('updateParameters: Failed:', error);
            this.updateStreamStatus('Update failed: ' + error.message, 'error');
        }
    }
    
    updateWebcamStatus(message, type) {
        const statusEl = document.getElementById('webcamStatus');
        statusEl.textContent = 'Webcam: ' + message;
        statusEl.style.background = type === 'success' ? 'rgba(76, 175, 80, 0.2)' : 
                                   type === 'error' ? 'rgba(244, 67, 54, 0.2)' : 
                                   'rgba(255,255,255,0.1)';
    }
    
    updateStreamStatus(message, type) {
        const statusEl = document.getElementById('streamStatus');
        statusEl.textContent = 'AI Stream: ' + message;
        statusEl.style.background = type === 'success' ? 'rgba(76, 175, 80, 0.2)' : 
                                   type === 'error' ? 'rgba(244, 67, 54, 0.2)' : 
                                   type === 'warning' ? 'rgba(255, 152, 0, 0.2)' : 
                                   'rgba(255,255,255,0.1)';
    }
    
    populateDefaultParams() {
        const defaultParams = {
            seed: 42,
            delta: 0.75,  // Slightly higher for more responsiveness
            width: 512,
            height: 512,
            prompt: "beautiful dreamy room interior",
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
    
    animate() {
        requestAnimationFrame(() => this.animate());
        
        const time = performance.now();
        
        if (this.controls.isLocked && this.spzData) {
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
            this.checkDoorCollision();
        }
        
        // Update fluid canvas if active
        if (this.activeVideoSource === 'canvas') {
            this.updateFluidCanvas();
            if (this.fluidCanvasTexture) {
                this.fluidCanvasTexture.needsUpdate = true;
            }
        }
        
        // Update video texture based on active source
        if (this.activeVideoSource === 'webcam' && this.webcamTexture) {
            if (this.webcamVideo.readyState === this.webcamVideo.HAVE_ENOUGH_DATA) {
                this.webcamTexture.needsUpdate = true;
            }
        } else if (this.activeVideoSource === 'ai' && this.aiVideoTexture) {
            if (this.aiOutputVideo.readyState === this.aiOutputVideo.HAVE_ENOUGH_DATA) {
                this.aiVideoTexture.needsUpdate = true;
            }
        }
        
        this.prevTime = time;
        this.updateStats();
        this.renderer.render(this.scene, this.camera);
    }
}

window.addEventListener('DOMContentLoaded', () => {
    new DreamRoomsWebcamGame();
});

