import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { SplatMesh, SplatLoader, SplatFileType } from '@sparkjsdev/spark';
import * as CANNON from 'cannon-es';

// DOM elements
const canvasContainer = document.getElementById('canvas-container');
const fileInput = document.getElementById('file-input');
const statusEl = document.getElementById('status');
const controlsEl = document.getElementById('controls');
const toggleMenuBtn = document.getElementById('toggle-menu');

// Scene setup
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1a1a1a);

// Camera setup
const camera = new THREE.PerspectiveCamera(
    60,
    window.innerWidth / window.innerHeight,
    0.1,
    1000
);
camera.position.set(0, 1, 3);

// Renderer setup
const renderer = new THREE.WebGLRenderer({
    antialias: false  // Spark requires antialias: false
});
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
canvasContainer.appendChild(renderer.domElement);

// OrbitControls for camera interaction
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.05;
controls.minDistance = 0.5;
controls.maxDistance = 50;

// Lighting (for reference - splats don't need lighting but other objects might)
const ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
scene.add(ambientLight);

// Current splat mesh
let currentSplatMesh = null;

// Keyboard movement state
const keyState = {
    w: false,
    a: false,
    s: false,
    d: false,
    shift: false,
    space: false
};

const moveSpeed = 0.1;
const fastMoveSpeed = 0.3;

// Physics world setup
const world = new CANNON.World({
    gravity: new CANNON.Vec3(0, -9.82, 0)
});

// Physics materials
const defaultMaterial = new CANNON.Material('default');
const contactMaterial = new CANNON.ContactMaterial(defaultMaterial, defaultMaterial, {
    friction: 0.3,
    restitution: 0.8 // Bounciness
});
world.addContactMaterial(contactMaterial);

// Create invisible physics walls (box boundaries)
const wallSize = 50;
const wallThickness = 1;

// Floor
const floorBody = new CANNON.Body({
    mass: 0,
    shape: new CANNON.Plane(),
    material: defaultMaterial
});
floorBody.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
floorBody.position.y = -10;
world.addBody(floorBody);

// Ceiling
const ceilingBody = new CANNON.Body({
    mass: 0,
    shape: new CANNON.Plane(),
    material: defaultMaterial
});
ceilingBody.quaternion.setFromEuler(Math.PI / 2, 0, 0);
ceilingBody.position.y = 10;
world.addBody(ceilingBody);

// Walls (4 sides)
const wallNorth = new CANNON.Body({
    mass: 0,
    shape: new CANNON.Plane(),
    material: defaultMaterial
});
wallNorth.position.z = -wallSize;
world.addBody(wallNorth);

const wallSouth = new CANNON.Body({
    mass: 0,
    shape: new CANNON.Plane(),
    material: defaultMaterial
});
wallSouth.quaternion.setFromEuler(0, Math.PI, 0);
wallSouth.position.z = wallSize;
world.addBody(wallSouth);

const wallEast = new CANNON.Body({
    mass: 0,
    shape: new CANNON.Plane(),
    material: defaultMaterial
});
wallEast.quaternion.setFromEuler(0, -Math.PI / 2, 0);
wallEast.position.x = wallSize;
world.addBody(wallEast);

const wallWest = new CANNON.Body({
    mass: 0,
    shape: new CANNON.Plane(),
    material: defaultMaterial
});
wallWest.quaternion.setFromEuler(0, Math.PI / 2, 0);
wallWest.position.x = -wallSize;
world.addBody(wallWest);

// Array to store balls (both physics and visual)
const balls = [];

// Update status message
function updateStatus(message, type = 'info') {
    statusEl.textContent = message;
    statusEl.className = type;
}

// Load splat from file
async function loadSplatFromFile(file) {
    try {
        updateStatus('Loading splat file...', 'loading');

        // Remove existing splat if any
        if (currentSplatMesh) {
            scene.remove(currentSplatMesh);
            currentSplatMesh = null;
        }

        // Create object URL from file
        const url = URL.createObjectURL(file);

        // Determine file type
        const fileName = file.name.toLowerCase();
        let fileType;

        if (fileName.endsWith('.spz')) {
            fileType = SplatFileType.SPZ;
        } else if (fileName.endsWith('.ply')) {
            fileType = SplatFileType.PLY;
        } else if (fileName.endsWith('.splat')) {
            fileType = SplatFileType.SPLAT;
        } else if (fileName.endsWith('.ksplat')) {
            fileType = SplatFileType.KSPLAT;
        }

        // Load using SplatLoader for progress tracking
        const loader = new SplatLoader();

        const packedSplats = await loader.loadAsync(url, (event) => {
            if (event.lengthComputable) {
                const progress = (event.loaded / event.total) * 100;
                updateStatus(`Loading: ${progress.toFixed(0)}%`, 'loading');
            }
        });

        // Create SplatMesh from loaded data
        currentSplatMesh = new SplatMesh({
            packedSplats,
            ...(fileType && { fileType })
        });

        // Add to scene
        scene.add(currentSplatMesh);

        // Center and frame the splat
        const box = new THREE.Box3().setFromObject(currentSplatMesh);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());

        // Move splat to origin
        currentSplatMesh.position.sub(center);

        // Flip the splat 180 degrees around X axis to correct orientation
        currentSplatMesh.rotation.x = Math.PI;

        // Adjust camera to frame the object
        const maxDim = Math.max(size.x, size.y, size.z);
        const fov = camera.fov * (Math.PI / 180);
        let cameraZ = Math.abs(maxDim / Math.sin(fov / 2));
        cameraZ *= 1.5; // Add some padding

        camera.position.set(cameraZ, cameraZ * 0.5, cameraZ);
        camera.lookAt(0, 0, 0);
        controls.target.set(0, 0, 0);
        controls.update();

        // Clean up object URL
        URL.revokeObjectURL(url);

        updateStatus(`Loaded: ${file.name} (${formatBytes(file.size)})`, 'success');
    } catch (error) {
        console.error('Error loading splat:', error);
        updateStatus(`Error: ${error.message}`, 'error');
    }
}

// Format bytes for display
function formatBytes(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
}

// File input handler
fileInput.addEventListener('change', (event) => {
    const file = event.target.files[0];
    if (file) {
        loadSplatFromFile(file);
    }
});

// Keyboard input handlers
window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (key === 'w') keyState.w = true;
    if (key === 'a') keyState.a = true;
    if (key === 's') keyState.s = true;
    if (key === 'd') keyState.d = true;
    if (key === 'shift') keyState.shift = true;
    if (key === ' ') keyState.space = true;
});

window.addEventListener('keyup', (event) => {
    const key = event.key.toLowerCase();
    if (key === 'w') keyState.w = false;
    if (key === 'a') keyState.a = false;
    if (key === 's') keyState.s = false;
    if (key === 'd') keyState.d = false;
    if (key === 'shift') keyState.shift = false;
    if (key === ' ') keyState.space = false;
});

// Shoot a ball
function shootBall() {
    const ballRadius = 0.3;

    // Create physics body
    const ballShape = new CANNON.Sphere(ballRadius);
    const ballBody = new CANNON.Body({
        mass: 1,
        shape: ballShape,
        material: defaultMaterial
    });

    // Position at camera
    ballBody.position.copy(camera.position);

    // Calculate shooting direction
    const shootDirection = new THREE.Vector3();
    camera.getWorldDirection(shootDirection);
    const shootPower = 20;

    ballBody.velocity.set(
        shootDirection.x * shootPower,
        shootDirection.y * shootPower,
        shootDirection.z * shootPower
    );

    world.addBody(ballBody);

    // Create visual mesh
    const ballGeometry = new THREE.SphereGeometry(ballRadius, 32, 32);
    const ballMaterial = new THREE.MeshStandardMaterial({
        color: Math.random() * 0xffffff,
        metalness: 0.3,
        roughness: 0.4
    });
    const ballMesh = new THREE.Mesh(ballGeometry, ballMaterial);
    scene.add(ballMesh);

    // Store ball data
    balls.push({
        body: ballBody,
        mesh: ballMesh
    });
}

// Update camera position based on keyboard input
function updateCameraMovement() {
    const speed = keyState.shift ? fastMoveSpeed : moveSpeed;
    const direction = new THREE.Vector3();
    const right = new THREE.Vector3();

    // Get camera forward direction (on XZ plane)
    camera.getWorldDirection(direction);
    direction.y = 0;
    direction.normalize();

    // Get camera right direction
    right.crossVectors(direction, camera.up).normalize();

    // Calculate movement
    const movement = new THREE.Vector3();

    if (keyState.w) movement.add(direction.multiplyScalar(speed));
    if (keyState.s) movement.add(direction.multiplyScalar(-speed));
    if (keyState.a) movement.add(right.multiplyScalar(-speed));
    if (keyState.d) movement.add(right.multiplyScalar(speed));

    // Vertical movement
    if (keyState.space) movement.y += speed;
    if (keyState.shift && !keyState.w && !keyState.s && !keyState.a && !keyState.d) {
        movement.y -= speed;
    }

    // Apply movement to camera and controls target
    camera.position.add(movement);
    controls.target.add(movement);
}

// Toggle menu visibility
function toggleMenu() {
    const isHidden = controlsEl.classList.toggle('hidden');
    toggleMenuBtn.classList.toggle('visible', isHidden);
    toggleMenuBtn.textContent = isHidden ? 'Show Menu' : 'Hide Menu';
}

// Toggle menu button handler
toggleMenuBtn.addEventListener('click', toggleMenu);

// Keyboard handler for 'H' key to toggle menu
window.addEventListener('keydown', (event) => {
    if (event.key.toLowerCase() === 'h') {
        toggleMenu();
    }
});

// Mouse click handler for shooting balls (DISABLED)
// window.addEventListener('click', (event) => {
//     // Don't shoot if clicking on UI elements
//     if (event.target.closest('#controls') || event.target.closest('#toggle-menu')) {
//         return;
//     }
//     shootBall();
// });

// Handle window resize
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

// Animation loop
const timeStep = 1 / 60;

function animate() {
    requestAnimationFrame(animate);

    // Update physics world
    world.step(timeStep);

    // Sync visual balls with physics bodies
    balls.forEach(ball => {
        ball.mesh.position.copy(ball.body.position);
        ball.mesh.quaternion.copy(ball.body.quaternion);
    });

    // Update camera movement from keyboard
    updateCameraMovement();

    // Update controls
    controls.update();

    // Render scene
    renderer.render(scene, camera);
}

// Start animation loop
animate();

// Log ready message
console.log('SPZ Splat Viewer ready. Select a file to begin.');
