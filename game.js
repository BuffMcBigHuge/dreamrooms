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
        
        // Asset geometries cache
        this.assetGeometries = null;
        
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
        
        this.scene.add(this.controls.object);
        
        // Setup lights
        this.setupLights();
        
        // Create first room
        this.createRoom(0, 0, 0);
        
        // Event listeners
        this.setupEventListeners();
        
        // Setup Daydream API controls
        this.setupDaydreamControls();
        
        // Setup original canvas for display
        this.setupOriginalCanvas();
        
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
        
        // Create unique geometries with noise for each room (not shared for variation)
        const noiseIntensity = 0.05 + Math.random() * 0.08; // 0.05 to 0.13
        const noiseFrequency = 2 + Math.random() * 3; // 2 to 5
        
        // Floor with noise
        const floorGeometry = new THREE.PlaneGeometry(roomSize, roomSize, 20, 20);
        this.applyGaussianNoise(floorGeometry, noiseIntensity, noiseFrequency);
        const floor = new THREE.Mesh(floorGeometry, floorMaterial);
        floor.rotation.x = -Math.PI / 2;
        floor.position.set(offsetX, offsetY, offsetZ);
        floor.matrixAutoUpdate = false;
        floor.updateMatrix();
        this.scene.add(floor);
        room.meshes.push(floor);
        
        // Ceiling with different noise parameters
        const ceilingNoiseIntensity = 0.04 + Math.random() * 0.06;
        const ceilingGeometry = new THREE.PlaneGeometry(roomSize, roomSize, 20, 20);
        this.applyGaussianNoise(ceilingGeometry, ceilingNoiseIntensity, noiseFrequency);
        const ceiling = new THREE.Mesh(ceilingGeometry, ceilingMaterial);
        ceiling.rotation.x = Math.PI / 2;
        ceiling.position.set(offsetX, offsetY + 4, offsetZ);
        ceiling.matrixAutoUpdate = false;
        ceiling.updateMatrix();
        this.scene.add(ceiling);
        room.meshes.push(ceiling);
        
        // Walls with door - pass shared material and noise parameters
        this.createWall(room, offsetX, offsetY + 2, offsetZ - roomSize/2, roomSize, 4, wallThickness, wallMaterial, 'north', doorWidth, doorHeight, noiseIntensity * 0.8, noiseFrequency);
        this.createWall(room, offsetX, offsetY + 2, offsetZ + roomSize/2, roomSize, 4, wallThickness, wallMaterial, 'south', 0, 0, noiseIntensity * 0.8, noiseFrequency);
        this.createWall(room, offsetX - roomSize/2, offsetY + 2, offsetZ, wallThickness, 4, roomSize, wallMaterial, 'west', 0, 0, noiseIntensity * 0.8, noiseFrequency);
        this.createWall(room, offsetX + roomSize/2, offsetY + 2, offsetZ, wallThickness, 4, roomSize, wallMaterial, 'east', 0, 0, noiseIntensity * 0.8, noiseFrequency);
        
        // Add furniture and decorations
        this.populateRoomWithAssets(room, offsetX, offsetY, offsetZ, roomSize);
        
        this.rooms.push(room);
        return room;
    }
    
    getSharedMaterial(key, createFn) {
        if (!this.sharedMaterials[key]) {
            this.sharedMaterials[key] = createFn();
        }
        return this.sharedMaterials[key];
    }
    
    // Box-Muller transform for Gaussian noise
    generateGaussianNoise(mean = 0, stdDev = 1) {
        let u1 = Math.random();
        let u2 = Math.random();
        
        // Ensure u1 is never 0 to avoid log(0)
        while (u1 === 0) u1 = Math.random();
        
        const z0 = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
        return z0 * stdDev + mean;
    }
    
    applyGaussianNoise(geometry, intensity, frequency = 1) {
        const positionAttribute = geometry.attributes.position;
        const vertex = new THREE.Vector3();
        
        for (let i = 0; i < positionAttribute.count; i++) {
            vertex.fromBufferAttribute(positionAttribute, i);
            
            // Apply Perlin-like noise using multiple octaves of Gaussian noise
            const x = vertex.x * frequency;
            const y = vertex.y * frequency;
            
            // Combine multiple noise samples for more interesting patterns
            const noise1 = this.generateGaussianNoise(0, intensity);
            const noise2 = this.generateGaussianNoise(0, intensity * 0.5);
            const combinedNoise = noise1 + noise2;
            
            // Apply noise to the z-coordinate (normal direction for planes/walls)
            positionAttribute.setZ(i, vertex.z + combinedNoise);
        }
        
        positionAttribute.needsUpdate = true;
        geometry.computeVertexNormals(); // Recompute normals for proper lighting
    }
    
    initializeAssetGeometries() {
        if (this.assetGeometries) return;
        
        this.assetGeometries = {
            // Couch components (increased size by ~1.5x)
            couchBase: new THREE.BoxGeometry(3, 0.6, 1.2),
            couchBack: new THREE.BoxGeometry(3, 0.9, 0.2),
            couchArmrest: new THREE.BoxGeometry(0.25, 0.75, 1.2),
            couchCushion: new THREE.BoxGeometry(1.35, 0.3, 1.0),
            
            // Planter variants (increased size by ~1.5x)
            planterPotSmall: new THREE.CylinderGeometry(0.25, 0.2, 0.4, 6),
            planterPotMedium: new THREE.CylinderGeometry(0.35, 0.25, 0.5, 6),
            planterPotLarge: new THREE.CylinderGeometry(0.45, 0.35, 0.6, 6),
            planterPlantSmall: new THREE.ConeGeometry(0.3, 0.5, 6),
            planterPlantMedium: new THREE.ConeGeometry(0.4, 0.6, 6),
            planterPlantLarge: new THREE.ConeGeometry(0.5, 0.7, 6),
            
            // Boxes (increased size by ~1.5x)
            boxSmall: new THREE.BoxGeometry(0.45, 0.45, 0.45),
            boxMedium: new THREE.BoxGeometry(0.6, 0.55, 0.6),
            boxLarge: new THREE.BoxGeometry(0.75, 0.6, 0.75),
            
            // Table variants (increased size by ~1.5x)
            tableTopSmall: new THREE.BoxGeometry(1.5, 0.1, 1.0),
            tableTopMedium: new THREE.BoxGeometry(1.8, 0.12, 1.2),
            tableTopLarge: new THREE.BoxGeometry(2.1, 0.12, 1.5),
            tableLeg: new THREE.BoxGeometry(0.08, 0.7, 0.08),
            
            // Picture frame variants (increased size by ~1.5x)
            frameOuterSmall: new THREE.BoxGeometry(0.8, 1.0, 0.08),
            frameInnerSmall: new THREE.PlaneGeometry(0.65, 0.85),
            frameOuterMedium: new THREE.BoxGeometry(1.0, 1.3, 0.08),
            frameInnerMedium: new THREE.PlaneGeometry(0.85, 1.15),
            frameOuterLarge: new THREE.BoxGeometry(1.3, 1.6, 0.08),
            frameInnerLarge: new THREE.PlaneGeometry(1.15, 1.45)
        };
    }
    
    populateRoomWithAssets(room, offsetX, offsetY, offsetZ, roomSize) {
        this.initializeAssetGeometries();
        
        const halfSize = roomSize / 2;
        
        // Random variations for this room
        const tableVariant = Math.floor(Math.random() * 3); // 0=small, 1=medium, 2=large
        const planterVariant1 = Math.floor(Math.random() * 3);
        const planterVariant2 = Math.floor(Math.random() * 3);
        const frameVariant1 = Math.floor(Math.random() * 3);
        const frameVariant2 = Math.floor(Math.random() * 3);
        const frameVariant3 = Math.floor(Math.random() * 3);
        
        // Position furniture away from the center and door
        // Door is on north wall (z - halfSize)
        
        // 1. Two-seat couch against south wall (opposite the door)
        // FIXED: Rotate 180 degrees (Math.PI) so it faces the door (north)
        this.createCouch(
            room,
            offsetX,
            offsetY,
            offsetZ + halfSize - 1.8,
            Math.PI // rotation facing north (toward door) - FIXED!
        );
        
        // 2. Small table in corner (southwest)
        this.createTable(
            room,
            offsetX - halfSize + 2.2,
            offsetY,
            offsetZ + halfSize - 2.5,
            tableVariant
        );
        
        // 3. Planter on table
        this.createPlanter(
            room,
            offsetX - halfSize + 2.2,
            offsetY + 0.8,
            offsetZ + halfSize - 2.5,
            planterVariant1
        );
        
        // 4. Piled boxes in opposite corner (southeast)
        this.createBoxPile(
            room,
            offsetX + halfSize - 2,
            offsetY,
            offsetZ + halfSize - 2
        );
        
        // 5. Another planter on the floor (northwest corner)
        this.createPlanter(
            room,
            offsetX - halfSize + 1.5,
            offsetY,
            offsetZ - halfSize + 3,
            planterVariant2
        );
        
        // 6. Picture frames on walls
        // West wall
        this.createPictureFrame(
            room,
            offsetX - halfSize + 0.1,
            offsetY + 2,
            offsetZ - 1,
            Math.PI / 2, // facing east
            frameVariant1
        );
        
        // East wall
        this.createPictureFrame(
            room,
            offsetX + halfSize - 0.1,
            offsetY + 2.2,
            offsetZ + 1,
            -Math.PI / 2, // facing west
            frameVariant2
        );
        
        // South wall (behind couch)
        this.createPictureFrame(
            room,
            offsetX - 2,
            offsetY + 2.5,
            offsetZ + halfSize - 0.1,
            Math.PI, // facing north
            frameVariant3
        );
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
        
        // Base (increased size)
        const base = new THREE.Mesh(this.assetGeometries.couchBase, couchMaterial);
        base.position.set(0, 0.3, 0);
        group.add(base);
        
        // Back (adjusted for larger size)
        const back = new THREE.Mesh(this.assetGeometries.couchBack, couchMaterial);
        back.position.set(0, 0.75, -0.5);
        group.add(back);
        
        // Left armrest (adjusted for larger couch)
        const armLeft = new THREE.Mesh(this.assetGeometries.couchArmrest, couchMaterial);
        armLeft.position.set(-1.375, 0.675, 0);
        group.add(armLeft);
        
        // Right armrest (adjusted for larger couch)
        const armRight = new THREE.Mesh(this.assetGeometries.couchArmrest, couchMaterial);
        armRight.position.set(1.375, 0.675, 0);
        group.add(armRight);
        
        // Cushions (adjusted positions for larger couch)
        const cushionLeft = new THREE.Mesh(this.assetGeometries.couchCushion, cushionMaterial);
        cushionLeft.position.set(-0.75, 0.75, 0.1);
        group.add(cushionLeft);
        
        const cushionRight = new THREE.Mesh(this.assetGeometries.couchCushion, cushionMaterial);
        cushionRight.position.set(0.75, 0.75, 0.1);
        group.add(cushionRight);
        
        group.position.set(x, y, z);
        group.rotation.y = rotation;
        
        // Static optimization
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
        
        // Select geometry based on variant (0=small, 1=medium, 2=large)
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
        
        // Pot
        const pot = new THREE.Mesh(potGeometry, potMaterial);
        pot.position.set(0, potHeight, 0);
        group.add(pot);
        
        // Plant leaves (multiple cones)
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
        
        // Bottom large box (adjusted for larger size)
        const box1 = new THREE.Mesh(this.assetGeometries.boxLarge, boxMaterial);
        box1.position.set(0, 0.3, 0);
        box1.rotation.y = 0.2;
        group.add(box1);
        
        // Medium box on top (adjusted for larger size)
        const box2 = new THREE.Mesh(this.assetGeometries.boxMedium, boxMaterial);
        box2.position.set(0.15, 0.875, 0.08);
        box2.rotation.y = -0.5;
        group.add(box2);
        
        // Small box on top (adjusted for larger size)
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
        
        // Select geometry based on variant (0=small, 1=medium, 2=large)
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
        
        // Table top
        const top = new THREE.Mesh(tableTopGeometry, tableMaterial);
        top.position.set(0, 0.7, 0);
        group.add(top);
        
        // Four legs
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
        
        // Random picture color for variety
        const pictureHue = Math.random();
        const pictureColor = new THREE.Color().setHSL(pictureHue, 0.6, 0.5);
        const pictureMaterial = this.getSharedMaterial('picture_' + pictureColor.getHexString(), () => {
            return new THREE.MeshLambertMaterial({ 
                color: pictureColor,
                flatShading: true 
            });
        });
        
        // Select geometry based on variant (0=small, 1=medium, 2=large)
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
        
        // Frame border
        const frame = new THREE.Mesh(frameOuterGeometry, frameMaterial);
        group.add(frame);
        
        // Picture inside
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
        // material is now passed in (shared material)
        
        if (doorWidth > 0 && doorHeight > 0) {
            // Wall with door - create two parts with noise
            const leftWidth = (width - doorWidth) / 2;
            const rightWidth = leftWidth;
            const topHeight = height - doorHeight;
            
            // Create unique geometries with noise for each wall piece
            const leftGeometry = new THREE.BoxGeometry(leftWidth, height, depth, Math.floor(leftWidth * 2), Math.floor(height * 2), 1);
            if (noiseIntensity > 0) this.applyGaussianNoise(leftGeometry, noiseIntensity, noiseFrequency);
            
            const rightGeometry = new THREE.BoxGeometry(rightWidth, height, depth, Math.floor(rightWidth * 2), Math.floor(height * 2), 1);
            if (noiseIntensity > 0) this.applyGaussianNoise(rightGeometry, noiseIntensity, noiseFrequency);
            
            const topGeometry = new THREE.BoxGeometry(doorWidth, topHeight, depth, Math.floor(doorWidth * 2), Math.floor(topHeight * 2), 1);
            if (noiseIntensity > 0) this.applyGaussianNoise(topGeometry, noiseIntensity, noiseFrequency);
            
            // Left wall piece
            const leftWall = new THREE.Mesh(leftGeometry, material);
            leftWall.position.set(x - doorWidth/2 - leftWidth/2, y, z);
            leftWall.matrixAutoUpdate = false;
            leftWall.updateMatrix();
            this.scene.add(leftWall);
            room.meshes.push(leftWall);
            
            // Right wall piece
            const rightWall = new THREE.Mesh(rightGeometry, material);
            rightWall.position.set(x + doorWidth/2 + rightWidth/2, y, z);
            rightWall.matrixAutoUpdate = false;
            rightWall.updateMatrix();
            this.scene.add(rightWall);
            room.meshes.push(rightWall);
            
            // Top piece above door
            const topWall = new THREE.Mesh(topGeometry, material);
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
            
            // Create door frame geometries (simple, no noise on door frames)
            const frameSideGeometry = new THREE.BoxGeometry(frameThickness, doorHeight, depth * 2);
            const frameTopGeometry = new THREE.BoxGeometry(doorWidth, frameThickness, depth * 2);
            
            // Door frame pieces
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
            // Regular wall without door - create unique geometry with noise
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
    
    async checkDoorCollision() {
        const currentRoom = this.rooms[this.currentRoomIndex];
        const playerPos = this.controls.object.position;
        
        for (const door of currentRoom.doors) {
            const distX = Math.abs(playerPos.x - door.x);
            const distZ = Math.abs(playerPos.z - door.z);
            
            // Check if player is passing through the door
            if (door.side === 'north') {
                if (distX < door.width / 2 && playerPos.z < door.z && playerPos.z > door.z - 1) {
                    await this.enterNewRoom(door);
                }
            }
        }
    }
    
    async enterNewRoom(door) {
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
        console.log('# Entered room:', `Room ${this.roomsVisited}`);
        
        // Update AI prompt based on room type
        if (this.streamId) {
            const prompt = this.getPromptForRoom(`Room ${this.roomsVisited}`);
            console.log('Updating AI prompt to:', prompt);
            await this.updateParameters(prompt);
        }
        
        // Move player into new room
        const playerPos = this.controls.object.position;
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
        const playerPos = this.controls.object.position;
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
    
    // Get prompt based on room type
    getPromptForRoom(roomName) {
        const prompts = ["Fire", "Water", "Room"];
        return prompts[Math.floor(Math.random() * prompts.length)];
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
                pipelineParams = { ...pipelineParams, ...customParams };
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
        this.originalCanvas.width = 200;
        this.originalCanvas.height = 120;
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
        
        // Show original canvas panel
        const originalPanel = document.getElementById('original-canvas-panel');
        originalPanel.style.display = 'block';
        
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
            this.controls.object.position.y = this.playerHeight;
            
            // Check collisions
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
    new DreamRoomsGame();
});

