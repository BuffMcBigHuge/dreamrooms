import * as THREE from 'three';

/**
 * CollectiblesFactory - Handles creation and management of collectible items
 * 
 * Collectibles are themed game items that players can find and collect in rooms.
 * Supports auto-generation based on environment theme or manual configuration.
 */
export class CollectiblesFactory {
    constructor(scene, sharedMaterials) {
        this.scene = scene;
        this.sharedMaterials = sharedMaterials;
        this.geometries = null;
        
        // Collectible tracking
        this.collectibles = [];
        this.collectedItems = [];
        this.totalCollectibles = 0;
        
        this.initializeGeometries();
    }
    
    /**
     * Initialize all collectible geometries (shared across all instances)
     */
    initializeGeometries() {
        if (this.geometries) return;
        
        this.geometries = {
            // Crystal for fantasy/magic themes
            crystal: new THREE.OctahedronGeometry(0.3, 0),
            
            // Orb for space/underwater themes
            orb: new THREE.SphereGeometry(0.25, 8, 6),
            
            // Cube for gaming/tech themes
            cube: new THREE.BoxGeometry(0.35, 0.35, 0.35),
            
            // Star for cartoon/dream themes
            star: (() => {
                const shape = new THREE.Shape();
                const outerRadius = 0.3;
                const innerRadius = 0.15;
                for (let i = 0; i < 5; i++) {
                    const angle = (i * 4 * Math.PI) / 5 - Math.PI / 2;
                    const x = Math.cos(angle) * outerRadius;
                    const y = Math.sin(angle) * outerRadius;
                    if (i === 0) shape.moveTo(x, y);
                    else shape.lineTo(x, y);
                    
                    const innerAngle = ((i * 4 + 2) * Math.PI) / 5 - Math.PI / 2;
                    const ix = Math.cos(innerAngle) * innerRadius;
                    const iy = Math.sin(innerAngle) * innerRadius;
                    shape.lineTo(ix, iy);
                }
                shape.closePath();
                return new THREE.ExtrudeGeometry(shape, { depth: 0.1, bevelEnabled: false });
            })()
        };
    }
    
    /**
     * Get collectible type, color, and name based on environment theme
     */
    getThemeForEnvironment(envName) {
        const name = (envName || '').toLowerCase();
        console.log('Getting collectible type for environment:', envName, '(lowercase:', name + ')');
        
        if (name.includes('fantasy') || name.includes('castle') || name.includes('enchanted')) {
            console.log('Matched: Fantasy/Castle theme');
            return { type: 'crystal', color: 0x9370DB, name: 'Magic Crystal' };
        } else if (name.includes('space') || name.includes('station') || name.includes('stellar') || name.includes('interstellar')) {
            console.log('Matched: Space theme');
            return { type: 'orb', color: 0x00FFFF, name: 'Energy Cell' };
        } else if (name.includes('underwater') || name.includes('ocean') || name.includes('aquatic')) {
            console.log('Matched: Underwater theme');
            return { type: 'orb', color: 0x48D1CC, name: 'Pearl' };
        } else if (name.includes('gaming') || name.includes('arcade') || name.includes('pixel')) {
            console.log('Matched: Gaming theme');
            return { type: 'cube', color: 0xFF69B4, name: 'Power Cube' };
        } else if (name.includes('haunted') || name.includes('ghost') || name.includes('spooky')) {
            console.log('Matched: Haunted theme');
            return { type: 'orb', color: 0x9ACD32, name: 'Spirit Wisp' };
        } else if (name.includes('western') || name.includes('saloon') || name.includes('frontier')) {
            console.log('Matched: Western theme');
            return { type: 'cube', color: 0xFFD700, name: 'Gold Nugget' };
        } else if (name.includes('museum') || name.includes('gallery') || name.includes('exhibit')) {
            console.log('Matched: Museum theme');
            return { type: 'crystal', color: 0xFF6347, name: 'Relic' };
        } else if (name.includes('cartoon') || name.includes('toon') || name.includes('animated')) {
            console.log('Matched: Cartoon theme');
            return { type: 'star', color: 0xFFFF00, name: 'Dream Star' };
        } else if (name.includes('elemental') || name.includes('element')) {
            console.log('Matched: Elemental theme');
            return { type: 'crystal', color: 0xFF4500, name: 'Element Crystal' };
        } else {
            console.log('No match - using default Memory Fragment');
            return { type: 'orb', color: 0xE6E6FA, name: 'Memory Fragment' };
        }
    }
    
    /**
     * Generate collectibles for all rooms in the environment
     */
    generateForEnvironment(spzData, rooms) {
        const themeInfo = this.getThemeForEnvironment(spzData.name);
        
        // Process each room
        spzData.rooms.forEach((roomData, index) => {
            const room = rooms[index];
            if (!room) return;
            
            // Skip rooms with exit doors (unless they have explicit collectibles)
            const hasExitDoor = room.doors.some(door => door.isExit);
            
            console.log(`Room ${index} (${room.name}): hasExitDoor=${hasExitDoor}, configured collectibles=${roomData.collectibles ? roomData.collectibles.length : 'none'}`);
            
            // Check if room has configured collectibles
            if (roomData.collectibles && Array.isArray(roomData.collectibles)) {
                console.log(`Using ${roomData.collectibles.length} configured collectibles for room ${index}`);
                // Use configured collectibles
                roomData.collectibles.forEach(collectibleData => {
                    this.createCollectible(
                        room,
                        index,
                        collectibleData.position,
                        collectibleData.type || themeInfo.type,
                        collectibleData.color || themeInfo.color,
                        collectibleData.name || themeInfo.name
                    );
                });
            } else if (!hasExitDoor) {
                // Auto-generate collectible
                console.log(`Auto-generating collectible for room ${index}`);
                const position = this.findValidPosition(room);
                if (position) {
                    this.createCollectible(
                        room,
                        index,
                        position,
                        themeInfo.type,
                        themeInfo.color,
                        themeInfo.name
                    );
                } else {
                    console.warn(`Could not find valid position for collectible in room ${index}`);
                }
            } else {
                console.log(`Skipping room ${index} - has exit door`);
            }
        });
        
        console.log(`Generated ${this.totalCollectibles} collectibles`);
        
        // Initialize UI
        this.updateUI();
    }
    
    /**
     * Find a valid random position for a collectible in a room
     */
    findValidPosition(room) {
        let position = null;
        let attempts = 0;
        const maxAttempts = 50;
        
        while (attempts < maxAttempts) {
            // Generate position RELATIVE to room center
            const x = (Math.random() - 0.5) * (room.size - 2);
            const z = (Math.random() - 0.5) * (room.size - 2);
            const y = 0.5; // Float at waist height
            
            // Convert to world coordinates for door checking
            const worldX = room.offsetX + x;
            const worldZ = room.offsetZ + z;
            
            // Check if position is valid (not too close to doors or furniture)
            let valid = true;
            
            // Check distance from doors (in world coordinates)
            for (const door of room.doors) {
                const distToDoor = Math.sqrt(
                    Math.pow(worldX - door.x, 2) + 
                    Math.pow(worldZ - door.z, 2)
                );
                if (distToDoor < 2) {
                    valid = false;
                    break;
                }
            }
            
            // Check distance from walls (relative coordinates)
            const halfSize = room.size / 2;
            if (Math.abs(x) > halfSize - 1 || Math.abs(z) > halfSize - 1) {
                valid = false;
            }
            
            if (valid) {
                // Return RELATIVE position
                position = { x, y, z };
                break;
            }
            attempts++;
        }
        
        return position;
    }
    
    /**
     * Create a single collectible mesh and add to scene
     */
    createCollectible(room, roomIndex, position, type, color, name) {
        const geometry = this.geometries[type];
        if (!geometry) {
            console.error(`Unknown collectible type: ${type}`);
            return;
        }
        
        // Create emissive material for dream-like glow
        const material = new THREE.MeshStandardMaterial({
            color: color,
            emissive: color,
            emissiveIntensity: 0.5,
            metalness: 0.3,
            roughness: 0.4
        });
        
        const mesh = new THREE.Mesh(geometry, material);
        
        // Position is relative to room center, so add room offset
        const worldX = room.offsetX + (position.x || 0);
        const worldY = position.y || 0.5;
        const worldZ = room.offsetZ + (position.z || 0);
        
        mesh.position.set(worldX, worldY, worldZ);
        this.scene.add(mesh);
        
        this.collectibles.push({
            mesh: mesh,
            roomIndex: roomIndex,
            collected: false,
            name: name,
            type: type,
            color: typeof color === 'string' ? parseInt(color.replace('#', ''), 16) : color
        });
        
        this.totalCollectibles++;
    }
    
    /**
     * Check for collision between player and collectibles
     */
    checkCollisions(playerPos) {
        const collectionRadius = 0.8;
        const collected = [];
        
        this.collectibles.forEach(collectible => {
            if (collectible.collected) return;
            
            const dist = Math.sqrt(
                Math.pow(playerPos.x - collectible.mesh.position.x, 2) +
                Math.pow(playerPos.z - collectible.mesh.position.z, 2)
            );
            
            if (dist < collectionRadius) {
                // Collect the item
                collectible.collected = true;
                this.scene.remove(collectible.mesh);
                this.collectedItems.push(collectible);
                collected.push(collectible);
                
                console.log(`Collected ${collectible.name}, total: ${this.collectedItems.length}/${this.totalCollectibles}`);
            }
        });
        
        return collected;
    }
    
    /**
     * Update the collectibles UI (icons and counter)
     */
    updateUI() {
        let container = document.getElementById('collectibles-bar');
        
        // Create collectibles UI dynamically if it doesn't exist
        if (!container) {
            console.warn('collectibles-bar element not found, creating dynamically...');
            
            const collectiblesContainer = document.createElement('div');
            collectiblesContainer.id = 'collectibles-container';
            collectiblesContainer.style.cssText = 'position: absolute; top: 110px; right: 20px; z-index: 150; max-width: 200px;';
            
            collectiblesContainer.innerHTML = `
                <div id="collectibles-counter" style="color: #fff; font-family: 'Courier New', monospace; font-size: 14px; font-weight: bold; text-align: right; margin-bottom: 8px; text-shadow: 2px 2px 4px rgba(0,0,0,0.8);">0 / 0</div>
                <div id="collectibles-bar" style="display: flex; flex-direction: column; gap: 6px; align-items: flex-end;"></div>
            `;
            
            document.body.appendChild(collectiblesContainer);
            container = document.getElementById('collectibles-bar');
        }
        
        console.log('Updating collectibles UI:', this.collectedItems.length, 'items collected');
        
        // Clear existing icons
        container.innerHTML = '';
        
        // Add collected items as icons
        this.collectedItems.forEach(item => {
            const icon = this.createCollectibleIcon(item);
            container.appendChild(icon);
        });
        
        // Update counter
        const counter = document.getElementById('collectibles-counter');
        if (counter) {
            counter.textContent = `${this.collectedItems.length} / ${this.totalCollectibles}`;
            console.log('Updated counter:', counter.textContent);
        }
    }
    
    /**
     * Create a 2D icon representation of a collectible
     */
    createCollectibleIcon(item) {
        const colorHex = item.color.toString(16).padStart(6, '0');
        const wrapper = document.createElement('div');
        wrapper.style.cssText = 'width: 40px; height: 40px; position: relative;';
        wrapper.title = item.name;
        
        let svg;
        
        switch(item.type) {
            case 'crystal':
                // Diamond/crystal shape
                svg = `<svg width="40" height="40" viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
                    <polygon points="20,5 32,20 20,35 8,20" fill="#${colorHex}" stroke="#fff" stroke-width="2" 
                        filter="drop-shadow(0 0 8px #${colorHex})" />
                </svg>`;
                break;
            
            case 'orb':
                // Circle/sphere shape
                svg = `<svg width="40" height="40" viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
                    <circle cx="20" cy="20" r="15" fill="#${colorHex}" stroke="#fff" stroke-width="2"
                        filter="drop-shadow(0 0 8px #${colorHex})" />
                    <circle cx="16" cy="16" r="4" fill="#fff" opacity="0.6" />
                </svg>`;
                break;
            
            case 'cube':
                // 3D cube shape
                svg = `<svg width="40" height="40" viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
                    <polygon points="20,8 32,14 32,26 20,32 8,26 8,14" fill="#${colorHex}" stroke="#fff" stroke-width="2"
                        filter="drop-shadow(0 0 8px #${colorHex})" />
                    <polygon points="20,8 32,14 20,20 8,14" fill="#fff" opacity="0.3" />
                    <polygon points="20,20 20,32 8,26 8,14" fill="#000" opacity="0.2" />
                </svg>`;
                break;
            
            case 'star':
                // Star shape
                svg = `<svg width="40" height="40" viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
                    <polygon points="20,5 24,15 35,15 26,22 30,33 20,26 10,33 14,22 5,15 16,15" 
                        fill="#${colorHex}" stroke="#fff" stroke-width="2"
                        filter="drop-shadow(0 0 8px #${colorHex})" />
                </svg>`;
                break;
            
            default:
                // Fallback circle
                svg = `<svg width="40" height="40" viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
                    <circle cx="20" cy="20" r="15" fill="#${colorHex}" stroke="#fff" stroke-width="2" />
                </svg>`;
        }
        
        wrapper.innerHTML = svg;
        console.log('Creating 2D icon for', item.name, 'type:', item.type, 'with color #' + colorHex);
        return wrapper;
    }
    
    /**
     * Clear all collectibles from scene and reset state
     */
    clear() {
        // Remove all collectibles from scene
        this.collectibles.forEach(collectible => {
            this.scene.remove(collectible.mesh);
        });
        
        // Clear arrays
        this.collectibles = [];
        this.collectedItems = [];
        this.totalCollectibles = 0;
    }
    
    /**
     * Get current collection stats
     */
    getStats() {
        return {
            collected: this.collectedItems.length,
            total: this.totalCollectibles,
            items: this.collectedItems
        };
    }
}

