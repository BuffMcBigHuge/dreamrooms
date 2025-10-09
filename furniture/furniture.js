import * as THREE from 'three';

/**
 * Furniture Factory
 * Handles creation of all furniture assets for DreamRooms
 */
export class FurnitureFactory {
    constructor(scene, sharedMaterials, assetGeometries) {
        this.scene = scene;
        this.sharedMaterials = sharedMaterials;
        this.assetGeometries = assetGeometries;
    }
    
    /**
     * Initialize all asset geometries for furniture pieces
     */
    static initializeAssetGeometries() {
        return {
            // Couch components
            couchBase: new THREE.BoxGeometry(3, 0.6, 1.2),
            couchBack: new THREE.BoxGeometry(3, 0.9, 0.2),
            couchArmrest: new THREE.BoxGeometry(0.25, 0.75, 1.2),
            couchCushion: new THREE.BoxGeometry(1.35, 0.3, 1.0),
            
            // Planter variants
            planterPotSmall: new THREE.CylinderGeometry(0.25, 0.2, 0.4, 6),
            planterPotMedium: new THREE.CylinderGeometry(0.35, 0.25, 0.5, 6),
            planterPotLarge: new THREE.CylinderGeometry(0.45, 0.35, 0.6, 6),
            planterPlantSmall: new THREE.ConeGeometry(0.3, 0.5, 6),
            planterPlantMedium: new THREE.ConeGeometry(0.4, 0.6, 6),
            planterPlantLarge: new THREE.ConeGeometry(0.5, 0.7, 6),
            
            // Boxes
            boxSmall: new THREE.BoxGeometry(0.45, 0.45, 0.45),
            boxMedium: new THREE.BoxGeometry(0.6, 0.55, 0.6),
            boxLarge: new THREE.BoxGeometry(0.75, 0.6, 0.75),
            
            // Table variants
            tableTopSmall: new THREE.BoxGeometry(1.5, 0.1, 1.0),
            tableTopMedium: new THREE.BoxGeometry(1.8, 0.12, 1.2),
            tableTopLarge: new THREE.BoxGeometry(2.1, 0.12, 1.5),
            tableLeg: new THREE.BoxGeometry(0.08, 0.7, 0.08),
            
            // Picture frame variants
            frameOuterSmall: new THREE.BoxGeometry(0.8, 1.0, 0.08),
            frameInnerSmall: new THREE.PlaneGeometry(0.65, 0.85),
            frameOuterMedium: new THREE.BoxGeometry(1.0, 1.3, 0.08),
            frameInnerMedium: new THREE.PlaneGeometry(0.85, 1.15),
            frameOuterLarge: new THREE.BoxGeometry(1.3, 1.6, 0.08),
            frameInnerLarge: new THREE.PlaneGeometry(1.15, 1.45)
        };
    }
    
    /**
     * Helper to get or create a shared material
     */
    getSharedMaterial(key, createFn) {
        if (!this.sharedMaterials[key]) {
            this.sharedMaterials[key] = createFn();
        }
        return this.sharedMaterials[key];
    }
    
    /**
     * Create furniture from SPZ data
     */
    createFurnitureFromSPZ(room, furniture, roomPosition) {
        const type = furniture.type;
        const pos = furniture.position || { x: 0, y: 0, z: 0 };
        const rotation = furniture.rotation || 0;
        const variant = furniture.variant || 0;
        
        // Calculate absolute position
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
                console.warn('Unknown furniture type:', type);
        }
    }
    
    /**
     * Create a couch
     */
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
    
    /**
     * Create a planter with plant
     */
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
    
    /**
     * Create a pile of boxes
     */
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
    
    /**
     * Create a table
     */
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
    
    /**
     * Create a picture frame
     */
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
}

