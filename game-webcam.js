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
        this.activeVideoSource = null; // Track which video source is active: 'webcam' or 'ai'
        this.aiVideoEventsSetup = false; // Flag to prevent duplicate event listener setup
        this.currentPlaybackId = null; // Store playback ID for manual retry
        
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
        
        this.scene.add(this.controls.getObject());
        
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
        document.querySelector('.loading-text').textContent = 'Loading Default Environment...';
        
        const defaultEnv = {
            name: "Default Dream Environment",
            author: "DreamRooms",
            version: "1.0",
            rooms: [
                {
                    id: 0,
                    name: "Entry Hall",
                    position: { x: 0, y: 0, z: 0 },
                    size: 10,
                    colors: {
                        walls: "#8B7355",
                        floor: "#654321",
                        ceiling: "#3D2817"
                    },
                    doors: [
                        { side: "north", width: 2, height: 3 }
                    ],
                    furniture: [
                        { type: "couch", position: { x: 0, y: 0, z: 3.5 }, rotation: 3.14159 },
                        { type: "table", position: { x: -3, y: 0, z: 3 }, variant: 0 },
                        { type: "planter", position: { x: -3, y: 0.8, z: 3 }, variant: 1 },
                        { type: "boxPile", position: { x: 3, y: 0, z: 3 } }
                    ]
                },
                {
                    id: 1,
                    name: "Garden Room",
                    position: { x: 0, y: 0, z: -10 },
                    size: 10,
                    colors: {
                        walls: "#556B2F",
                        floor: "#3D5229",
                        ceiling: "#2F4F2F"
                    },
                    doors: [
                        { side: "south", width: 2, height: 3 },
                        { side: "east", width: 2, height: 3 }
                    ],
                    furniture: [
                        { type: "planter", position: { x: -3, y: 0, z: -3 }, variant: 2 },
                        { type: "planter", position: { x: 3, y: 0, z: -3 }, variant: 1 },
                        { type: "planter", position: { x: -3, y: 0, z: 3 }, variant: 0 },
                        { type: "planter", position: { x: 3, y: 0, z: 3 }, variant: 2 },
                        { type: "table", position: { x: 0, y: 0, z: 0 }, variant: 2 }
                    ]
                },
                {
                    id: 2,
                    name: "Storage Room",
                    position: { x: 10, y: 0, z: -10 },
                    size: 10,
                    colors: {
                        walls: "#8B4513",
                        floor: "#654321",
                        ceiling: "#4A2511"
                    },
                    doors: [
                        { side: "west", width: 2, height: 3 }
                    ],
                    furniture: [
                        { type: "boxPile", position: { x: -3, y: 0, z: -3 } },
                        { type: "boxPile", position: { x: 3, y: 0, z: -3 } },
                        { type: "boxPile", position: { x: -3, y: 0, z: 3 } },
                        { type: "table", position: { x: 2, y: 0, z: 0 }, variant: 1 }
                    ]
                }
            ]
        };
        
        try {
            await this.loadEnvironment(defaultEnv);
            this.showToast('Default Environment Loaded');
        } catch (error) {
            console.error('loadDefaultEnvironment: Error loading default environment:', error);
            this.showToast('Error loading environment!');
        } finally {
            document.getElementById('loading-screen').classList.add('hidden');
        }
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
            this.controls.getObject().position.set(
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
        const playerPos = this.controls.getObject().position;
        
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
        const playerPos = this.controls.getObject().position;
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
            
            // Wait for video to be ready, then apply to walls
            this.webcamVideo.addEventListener('loadeddata', () => {
                console.log('startWebcam: Webcam video loaded, applying to walls');
                this.applyWebcamToWalls();
            }, { once: true });
            
            this.updateWebcamStatus('Webcam active', 'success');
            document.getElementById('createStreamBtn').disabled = false;
            
            console.log('startWebcam: Webcam started successfully');
            this.showToast('Webcam on walls!');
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
        
        if (!this.webcamStream) {
            this.updateStreamStatus('Start webcam first', 'error');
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
            
            console.log('createDaydreamStream: Stream created:', this.streamId);
            this.updateStreamStatus('Stream created! Setting up...', 'success');
            
            await this.setupWebRTCStreaming(streamData.whip_url);
            
            console.log('createDaydreamStream: AI output playback ID:', outputPlaybackId);
            
            document.getElementById('updateParamsBtn').disabled = false;
            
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
    
    async setupWebRTCStreaming(whipUrl) {
        console.log('setupWebRTCStreaming: Setting up WebRTC to:', whipUrl);
        try {
            this.peerConnection = new RTCPeerConnection({
                iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
            });
            
            this.webcamStream.getTracks().forEach((track) => {
                console.log('setupWebRTCStreaming: Adding track:', track.kind);
                this.peerConnection.addTrack(track, this.webcamStream);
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
            this.updateStreamStatus('Webcam streaming to AI!', 'success');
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
        console.log('initializeHLS: Starting HLS initialization, retry:', retryCount);
        if (Hls.isSupported()) {
            // Set up event listeners BEFORE loading the source (only first time)
            if (retryCount === 0) {
                this.setupVideoTextureEvents();
            }
            
            const hls = new Hls({
                enableWorker: true,
                lowLatencyMode: true,
                backBufferLength: 90,
                maxLoadingDelay: 4,
                maxBufferLength: 10,
                maxMaxBufferLength: 20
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
        const totalSurfaces = this.wallMeshes.length + this.floorMeshes.length + this.ceilingMeshes.length;
        if (totalSurfaces === 0) {
            console.log('applyWebcamToWalls: No surfaces found, load environment first');
            this.showToast('Load environment first!');
            return;
        }
        
        console.log('applyWebcamToWalls: Applying webcam texture to', this.wallMeshes.length, 'walls,', this.floorMeshes.length, 'floors,', this.ceilingMeshes.length, 'ceilings');
        
        // Create video texture from webcam
        this.webcamTexture = new THREE.VideoTexture(this.webcamVideo);
        this.webcamTexture.minFilter = THREE.LinearFilter;
        this.webcamTexture.magFilter = THREE.LinearFilter;
        this.webcamTexture.format = THREE.RGBFormat;
        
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
        
        // Apply to floors
        this.floorMeshes.forEach((floorMesh, index) => {
            if (floorMesh.isMesh) {
                floorMesh.material = videoMaterial;
                floorMesh.matrixAutoUpdate = true;
                console.log('applyWebcamToWalls: Applied webcam to floor', index);
            }
        });
        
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
        
        const totalSurfaces = this.wallMeshes.length + this.floorMeshes.length + this.ceilingMeshes.length;
        if (totalSurfaces === 0) {
            console.error('applyVideoTextureToWalls: No surfaces found!');
            return;
        }
        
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
        
        // Apply to floors
        this.floorMeshes.forEach((floorMesh, index) => {
            if (floorMesh.isMesh) {
                const oldMaterial = floorMesh.material;
                floorMesh.material = videoMaterial;
                floorMesh.matrixAutoUpdate = true;
                appliedCount++;
                console.log('applyVideoTextureToWalls: Applied AI video to floor', index, '(was using:', oldMaterial.type, ')');
            }
        });
        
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
            delta: 0.7,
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
            
            this.controls.getObject().position.y = this.playerHeight;
            
            this.checkWallCollisions();
            this.checkDoorCollision();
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

