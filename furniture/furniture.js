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
      frameInnerLarge: new THREE.PlaneGeometry(1.15, 1.45),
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
      // Existing furniture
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

      // Bedroom items
      case 'alarmClock':
        this.createAlarmClock(room, x, y, z, rotation);
        break;
      case 'bed':
        this.createBed(room, x, y, z, rotation, variant);
        break;
      case 'nightstand':
        this.createNightstand(room, x, y, z, rotation);
        break;
      case 'dresser':
        this.createDresser(room, x, y, z, rotation);
        break;
      case 'wardrobe':
      case 'closet':
        this.createWardrobe(room, x, y, z, rotation);
        break;
      case 'mirror':
        this.createMirror(room, x, y, z, rotation, variant);
        break;

      // Living room items
      case 'armchair':
      case 'recliner':
        this.createArmchair(room, x, y, z, rotation);
        break;
      case 'sofa':
        this.createSofa(room, x, y, z, rotation);
        break;
      case 'coffeeTable':
        this.createCoffeeTable(room, x, y, z, rotation);
        break;
      case 'sideTable':
        this.createSideTable(room, x, y, z, rotation);
        break;
      case 'entertainmentCenter':
      case 'tvStand':
        this.createEntertainmentCenter(room, x, y, z, rotation);
        break;
      case 'television':
      case 'tv':
        this.createTelevision(room, x, y, z, rotation);
        break;
      case 'fireplace':
        this.createFireplace(room, x, y, z, rotation);
        break;
      case 'rug':
      case 'carpet':
      case 'areaRug':
        this.createRug(room, x, y, z, rotation, variant);
        break;

      // Dining room items
      case 'diningTable':
        this.createDiningTable(room, x, y, z, rotation, variant);
        break;
      case 'diningChair':
        this.createDiningChair(room, x, y, z, rotation);
        break;
      case 'chinaCabinet':
      case 'buffet':
        this.createChinaCabinet(room, x, y, z, rotation);
        break;
      case 'centerpiece':
        this.createCenterpiece(room, x, y, z, rotation);
        break;

      // Kitchen items
      case 'kitchenIsland':
        this.createKitchenIsland(room, x, y, z, rotation);
        break;
      case 'barStool':
        this.createBarStool(room, x, y, z, rotation);
        break;
      case 'refrigerator':
      case 'fridge':
        this.createRefrigerator(room, x, y, z, rotation);
        break;
      case 'stove':
      case 'range':
        this.createStove(room, x, y, z, rotation);
        break;
      case 'oven':
        this.createOven(room, x, y, z, rotation);
        break;
      case 'microwave':
        this.createMicrowave(room, x, y, z, rotation);
        break;
      case 'dishwasher':
        this.createDishwasher(room, x, y, z, rotation);
        break;
      case 'sink':
        this.createSink(room, x, y, z, rotation);
        break;
      case 'coffeeMaker':
        this.createCoffeeMaker(room, x, y, z, rotation);
        break;
      case 'toaster':
        this.createToaster(room, x, y, z, rotation);
        break;
      case 'blender':
        this.createBlender(room, x, y, z, rotation);
        break;
      case 'spiceRack':
        this.createSpiceRack(room, x, y, z, rotation);
        break;

      // Office items
      case 'desk':
        this.createDesk(room, x, y, z, rotation, variant);
        break;
      case 'officeChair':
        this.createOfficeChair(room, x, y, z, rotation);
        break;
      case 'computer':
      case 'laptop':
        this.createComputer(room, x, y, z, rotation);
        break;
      case 'monitor':
        this.createMonitor(room, x, y, z, rotation);
        break;
      case 'keyboard':
        this.createKeyboard(room, x, y, z, rotation);
        break;
      case 'mouse':
        this.createMouse(room, x, y, z, rotation);
        break;
      case 'deskLamp':
        this.createDeskLamp(room, x, y, z, rotation);
        break;
      case 'printer':
        this.createPrinter(room, x, y, z, rotation);
        break;
      case 'filingCabinet':
        this.createFilingCabinet(room, x, y, z, rotation);
        break;
      case 'bookshelf':
        this.createBookshelf(room, x, y, z, rotation, variant);
        break;
      case 'calendar':
      case 'planner':
        this.createCalendar(room, x, y, z, rotation);
        break;

      // Bathroom items
      case 'bathtub':
      case 'shower':
        this.createBathtub(room, x, y, z, rotation);
        break;
      case 'toilet':
        this.createToilet(room, x, y, z, rotation);
        break;
      case 'bathMat':
        this.createBathMat(room, x, y, z, rotation);
        break;
      case 'towelRack':
        this.createTowelRack(room, x, y, z, rotation);
        break;
      case 'medicineCabinet':
        this.createMedicineCabinet(room, x, y, z, rotation);
        break;
      case 'toiletBrush':
        this.createToiletBrush(room, x, y, z, rotation);
        break;
      case 'plunger':
        this.createPlunger(room, x, y, z, rotation);
        break;
      case 'scale':
        this.createScale(room, x, y, z, rotation);
        break;

      // Lighting
      case 'chandelier':
      case 'pendantLight':
        this.createChandelier(room, x, y, z, rotation);
        break;
      case 'floorLamp':
      case 'tableLamp':
        this.createFloorLamp(room, x, y, z, rotation);
        break;
      case 'ceilingLight':
        this.createCeilingLight(room, x, y, z, rotation);
        break;

      // Storage items
      case 'storageShelves':
        this.createStorageShelves(room, x, y, z, rotation);
        break;
      case 'storageBoxes':
        this.createStorageBoxes(room, x, y, z, rotation);
        break;
      case 'hamper':
        this.createHamper(room, x, y, z, rotation);
        break;
      case 'trashCan':
      case 'trashBin':
        this.createTrashCan(room, x, y, z, rotation);
        break;
      case 'recyclingBin':
        this.createRecyclingBin(room, x, y, z, rotation);
        break;

      // Decorative items
      case 'artwork':
      case 'photographs':
        this.createArtwork(room, x, y, z, rotation, variant);
        break;
      case 'candles':
      case 'candlesticks':
        this.createCandles(room, x, y, z, rotation);
        break;
      case 'plants':
      case 'flowers':
        this.createPlants(room, x, y, z, rotation, variant);
        break;
      case 'decorativeObjects':
        this.createDecorativeObjects(room, x, y, z, rotation);
        break;
      case 'vase':
        this.createVase(room, x, y, z, rotation);
        break;

      // Window treatments
      case 'curtains':
      case 'blinds':
        this.createCurtains(room, x, y, z, rotation);
        break;
      case 'windowTreatments':
        this.createWindowTreatments(room, x, y, z, rotation);
        break;

      // Electronics
      case 'headphones':
        this.createHeadphones(room, x, y, z, rotation);
        break;
      case 'remoteControl':
        this.createRemoteControl(room, x, y, z, rotation);
        break;
      case 'chargingCables':
      case 'powerStrips':
        this.createChargingCables(room, x, y, z, rotation);
        break;
      case 'extensionCords':
        this.createExtensionCords(room, x, y, z, rotation);
        break;

      // Kitchen accessories
      case 'cuttingBoard':
        this.createCuttingBoard(room, x, y, z, rotation);
        break;
      case 'dishSoap':
        this.createDishSoap(room, x, y, z, rotation);
        break;
      case 'dishTowels':
      case 'ovenMitts':
        this.createDishTowels(room, x, y, z, rotation);
        break;
      case 'coasters':
        this.createCoasters(room, x, y, z, rotation);
        break;
      case 'napkins':
      case 'napkinRings':
        this.createNapkins(room, x, y, z, rotation);
        break;
      case 'placemats':
      case 'tablecloth':
        this.createPlacemats(room, x, y, z, rotation);
        break;
      case 'servingDishes':
      case 'platters':
        this.createServingDishes(room, x, y, z, rotation);
        break;
      case 'saltPepperShakers':
        this.createSaltPepperShakers(room, x, y, z, rotation);
        break;
      case 'utensils':
      case 'cookingTools':
        this.createUtensils(room, x, y, z, rotation);
        break;
      case 'pots':
      case 'pans':
      case 'bakingSheets':
        this.createPotsPans(room, x, y, z, rotation);
        break;
      case 'dishes':
      case 'glasses':
      case 'silverware':
        this.createDishes(room, x, y, z, rotation);
        break;
      case 'soapDispenser':
        this.createSoapDispenser(room, x, y, z, rotation);
        break;

      // Personal care items
      case 'toothbrush':
      case 'toothpaste':
      case 'dentalFloss':
        this.createToothbrush(room, x, y, z, rotation);
        break;
      case 'shampoo':
      case 'conditioner':
        this.createShampoo(room, x, y, z, rotation);
        break;
      case 'bodyWash':
      case 'faceWash':
        this.createBodyWash(room, x, y, z, rotation);
        break;
      case 'hairbrush':
      case 'hairStylingProducts':
        this.createHairbrush(room, x, y, z, rotation);
        break;
      case 'brushes':
      case 'combs':
        this.createBrushes(room, x, y, z, rotation);
        break;
      case 'toiletries':
        this.createToiletries(room, x, y, z, rotation);
        break;
      case 'towels':
        this.createTowels(room, x, y, z, rotation);
        break;

      // Clothing and accessories
      case 'clothing':
        this.createClothing(room, x, y, z, rotation);
        break;
      case 'shoes':
        this.createShoes(room, x, y, z, rotation);
        break;
      case 'blankets':
      case 'throwPillows':
        this.createBlankets(room, x, y, z, rotation);
        break;

      // Tools and equipment
      case 'toolChest':
      case 'pegboard':
        this.createToolChest(room, x, y, z, rotation);
        break;
      case 'workbench':
        this.createWorkbench(room, x, y, z, rotation);
        break;
      case 'powerTools':
        this.createPowerTools(room, x, y, z, rotation);
        break;
      case 'gardeningTools':
        this.createGardeningTools(room, x, y, z, rotation);
        break;
      case 'lawnMower':
        this.createLawnMower(room, x, y, z, rotation);
        break;
      case 'sportsEquipment':
        this.createSportsEquipment(room, x, y, z, rotation);
        break;
      case 'bicycles':
        this.createBicycles(room, x, y, z, rotation);
        break;

      // Documents and supplies
      case 'documents':
        this.createDocuments(room, x, y, z, rotation);
        break;
      case 'notebooks':
      case 'stickyNotes':
      case 'notepads':
        this.createNotebooks(room, x, y, z, rotation);
        break;
      case 'pens':
      case 'pencils':
      case 'writingInstruments':
        this.createPens(room, x, y, z, rotation);
        break;
      case 'paperSupplies':
        this.createPaperSupplies(room, x, y, z, rotation);
        break;
      case 'magazines':
      case 'books':
        this.createMagazines(room, x, y, z, rotation);
        break;
      case 'manuals':
      case 'personalReading':
        this.createManuals(room, x, y, z, rotation);
        break;

      // Maintenance and supplies
      case 'paintCans':
      case 'paintingSupplies':
        this.createPaintCans(room, x, y, z, rotation);
        break;
      case 'windshieldFluid':
      case 'carMaintenanceSupplies':
        this.createCarMaintenanceSupplies(room, x, y, z, rotation);
        break;
      case 'car':
        this.createCar(room, x, y, z, rotation);
        break;

      // Countertops and surfaces
      case 'countertops':
        this.createCountertops(room, x, y, z, rotation);
        break;
      case 'cabinets':
      case 'drawers':
        this.createCabinets(room, x, y, z, rotation);
        break;
      case 'faucets':
        this.createFaucets(room, x, y, z, rotation);
        break;

      // Food and beverages
      case 'food':
      case 'beverages':
        this.createFood(room, x, y, z, rotation);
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
        color: 0x8b4513,
        flatShading: true,
      });
    });

    const cushionMaterial = this.getSharedMaterial('cushion', () => {
      return new THREE.MeshLambertMaterial({
        color: 0xa0522d,
        flatShading: true,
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
        color: 0x8b4513,
        flatShading: true,
      });
    });

    const plantMaterial = this.getSharedMaterial('plant', () => {
      return new THREE.MeshLambertMaterial({
        color: 0x228b22,
        flatShading: true,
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
        color: 0xd2691e,
        flatShading: true,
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
        flatShading: true,
      });
    });

    let tableTopGeometry, legPositions;
    if (variant === 0) {
      tableTopGeometry = this.assetGeometries.tableTopSmall;
      legPositions = [
        [-0.65, 0.35, -0.45],
        [0.65, 0.35, -0.45],
        [-0.65, 0.35, 0.45],
        [0.65, 0.35, 0.45],
      ];
    } else if (variant === 2) {
      tableTopGeometry = this.assetGeometries.tableTopLarge;
      legPositions = [
        [-0.95, 0.35, -0.7],
        [0.95, 0.35, -0.7],
        [-0.95, 0.35, 0.7],
        [0.95, 0.35, 0.7],
      ];
    } else {
      tableTopGeometry = this.assetGeometries.tableTopMedium;
      legPositions = [
        [-0.8, 0.35, -0.55],
        [0.8, 0.35, -0.55],
        [-0.8, 0.35, 0.55],
        [0.8, 0.35, 0.55],
      ];
    }

    const group = new THREE.Group();

    const top = new THREE.Mesh(tableTopGeometry, tableMaterial);
    top.position.set(0, 0.7, 0);
    group.add(top);

    legPositions.forEach((pos) => {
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
        color: 0x8b7355,
        flatShading: true,
      });
    });

    const pictureHue = Math.random();
    const pictureColor = new THREE.Color().setHSL(pictureHue, 0.6, 0.5);
    const pictureMaterial = this.getSharedMaterial('picture_' + pictureColor.getHexString(), () => {
      return new THREE.MeshLambertMaterial({
        color: pictureColor,
        flatShading: true,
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

  // ===== BEDROOM ITEMS =====

  /**
   * Create an alarm clock
   */
  createAlarmClock(room, x, y, z, rotation) {
    const clockMaterial = this.getSharedMaterial('clock', () => {
      return new THREE.MeshLambertMaterial({
        color: 0x333333,
        flatShading: true,
      });
    });

    const screenMaterial = this.getSharedMaterial('clockScreen', () => {
      return new THREE.MeshLambertMaterial({
        color: 0x00ff00,
        flatShading: true,
      });
    });

    const group = new THREE.Group();

    // Clock body
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 0.15), clockMaterial);
    body.position.set(0, 0.05, 0);
    group.add(body);

    // Screen
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.08), screenMaterial);
    screen.position.set(0, 0.1, 0.08);
    group.add(screen);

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
   * Create a bed
   */
  createBed(room, x, y, z, rotation, variant) {
    const bedFrameMaterial = this.getSharedMaterial('bedFrame', () => {
      return new THREE.MeshLambertMaterial({
        color: 0x8b4513,
        flatShading: true,
      });
    });

    const mattressMaterial = this.getSharedMaterial('mattress', () => {
      return new THREE.MeshLambertMaterial({
        color: 0xf5f5dc,
        flatShading: true,
      });
    });

    const pillowMaterial = this.getSharedMaterial('pillow', () => {
      return new THREE.MeshLambertMaterial({
        color: 0xffe4b5,
        flatShading: true,
      });
    });

    const group = new THREE.Group();

    // Bed frame
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.1, 1.5), bedFrameMaterial);
    frame.position.set(0, 0.05, 0);
    group.add(frame);

    // Mattress
    const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.2, 1.3), mattressMaterial);
    mattress.position.set(0, 0.2, 0);
    group.add(mattress);

    // Pillows
    const pillow1 = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.15, 0.6), pillowMaterial);
    pillow1.position.set(-0.4, 0.35, 0.3);
    group.add(pillow1);

    const pillow2 = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.15, 0.6), pillowMaterial);
    pillow2.position.set(0.4, 0.35, 0.3);
    group.add(pillow2);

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
   * Create a nightstand
   */
  createNightstand(room, x, y, z, rotation) {
    const nightstandMaterial = this.getSharedMaterial('nightstand', () => {
      return new THREE.MeshLambertMaterial({
        color: 0x654321,
        flatShading: true,
      });
    });

    const group = new THREE.Group();

    // Top
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.05, 0.4), nightstandMaterial);
    top.position.set(0, 0.35, 0);
    group.add(top);

    // Legs
    const legPositions = [
      [-0.25, 0.175, -0.15],
      [0.25, 0.175, -0.15],
      [-0.25, 0.175, 0.15],
      [0.25, 0.175, 0.15],
    ];

    legPositions.forEach((pos) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.35, 0.05), nightstandMaterial);
      leg.position.set(...pos);
      group.add(leg);
    });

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
   * Create a dresser
   */
  createDresser(room, x, y, z, rotation) {
    const dresserMaterial = this.getSharedMaterial('dresser', () => {
      return new THREE.MeshLambertMaterial({
        color: 0x8b4513,
        flatShading: true,
      });
    });

    const group = new THREE.Group();

    // Main body
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.8, 0.5), dresserMaterial);
    body.position.set(0, 0.4, 0);
    group.add(body);

    // Top
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.05, 0.6), dresserMaterial);
    top.position.set(0, 0.825, 0);
    group.add(top);

    // Drawer handles
    const handleMaterial = this.getSharedMaterial('handle', () => {
      return new THREE.MeshLambertMaterial({
        color: 0xffd700,
        flatShading: true,
      });
    });

    const handle1 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.02, 0.03), handleMaterial);
    handle1.position.set(-0.3, 0.6, 0.26);
    group.add(handle1);

    const handle2 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.02, 0.03), handleMaterial);
    handle2.position.set(0.3, 0.6, 0.26);
    group.add(handle2);

    const handle3 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.02, 0.03), handleMaterial);
    handle3.position.set(-0.3, 0.2, 0.26);
    group.add(handle3);

    const handle4 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.02, 0.03), handleMaterial);
    handle4.position.set(0.3, 0.2, 0.26);
    group.add(handle4);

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
   * Create a wardrobe/closet
   */
  createWardrobe(room, x, y, z, rotation) {
    const wardrobeMaterial = this.getSharedMaterial('wardrobe', () => {
      return new THREE.MeshLambertMaterial({
        color: 0x654321,
        flatShading: true,
      });
    });

    const group = new THREE.Group();

    // Main body
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.0, 2.0, 0.6), wardrobeMaterial);
    body.position.set(0, 1.0, 0);
    group.add(body);

    // Top
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.1, 0.7), wardrobeMaterial);
    top.position.set(0, 2.05, 0);
    group.add(top);

    // Doors
    const doorMaterial = this.getSharedMaterial('wardrobeDoor', () => {
      return new THREE.MeshLambertMaterial({
        color: 0x8b4513,
        flatShading: true,
      });
    });

    const leftDoor = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.8, 0.05), doorMaterial);
    leftDoor.position.set(-0.25, 1.0, 0.3);
    group.add(leftDoor);

    const rightDoor = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.8, 0.05), doorMaterial);
    rightDoor.position.set(0.25, 1.0, 0.3);
    group.add(rightDoor);

    // Door handles
    const handleMaterial = this.getSharedMaterial('wardrobeHandle', () => {
      return new THREE.MeshLambertMaterial({
        color: 0xffd700,
        flatShading: true,
      });
    });

    const handle1 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.02), handleMaterial);
    handle1.position.set(-0.35, 1.0, 0.33);
    group.add(handle1);

    const handle2 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.02), handleMaterial);
    handle2.position.set(0.35, 1.0, 0.33);
    group.add(handle2);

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
   * Create a mirror
   */
  createMirror(room, x, y, z, rotation, variant) {
    const frameMaterial = this.getSharedMaterial('mirrorFrame', () => {
      return new THREE.MeshLambertMaterial({
        color: 0x8b7355,
        flatShading: true,
      });
    });

    const mirrorMaterial = this.getSharedMaterial('mirror', () => {
      return new THREE.MeshLambertMaterial({
        color: 0xe6e6fa,
        flatShading: true,
      });
    });

    const group = new THREE.Group();

    let frameWidth, frameHeight, mirrorWidth, mirrorHeight;
    if (variant === 0) {
      // Small mirror
      frameWidth = 0.6;
      frameHeight = 0.8;
      mirrorWidth = 0.5;
      mirrorHeight = 0.7;
    } else if (variant === 2) {
      // Large mirror
      frameWidth = 1.0;
      frameHeight = 1.4;
      mirrorWidth = 0.9;
      mirrorHeight = 1.3;
    } else {
      // Medium mirror
      frameWidth = 0.8;
      frameHeight = 1.1;
      mirrorWidth = 0.7;
      mirrorHeight = 1.0;
    }

    // Frame
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(frameWidth, frameHeight, 0.05),
      frameMaterial
    );
    frame.position.set(0, frameHeight / 2, 0);
    group.add(frame);

    // Mirror surface
    const mirror = new THREE.Mesh(
      new THREE.PlaneGeometry(mirrorWidth, mirrorHeight),
      mirrorMaterial
    );
    mirror.position.set(0, frameHeight / 2, 0.03);
    group.add(mirror);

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

  // ===== LIVING ROOM ITEMS =====

  /**
   * Create an armchair/recliner
   */
  createArmchair(room, x, y, z, rotation) {
    const chairMaterial = this.getSharedMaterial('armchair', () => {
      return new THREE.MeshLambertMaterial({
        color: 0x8b4513,
        flatShading: true,
      });
    });

    const cushionMaterial = this.getSharedMaterial('armchairCushion', () => {
      return new THREE.MeshLambertMaterial({
        color: 0xa0522d,
        flatShading: true,
      });
    });

    const group = new THREE.Group();

    // Seat base
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.1, 0.8), chairMaterial);
    seat.position.set(0, 0.4, 0);
    group.add(seat);

    // Back rest
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.1), chairMaterial);
    back.position.set(0, 0.8, -0.35);
    group.add(back);

    // Armrests
    const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.4, 0.8), chairMaterial);
    leftArm.position.set(-0.35, 0.6, 0);
    group.add(leftArm);

    const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.4, 0.8), chairMaterial);
    rightArm.position.set(0.35, 0.6, 0);
    group.add(rightArm);

    // Cushions
    const seatCushion = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.15, 0.7), cushionMaterial);
    seatCushion.position.set(0, 0.475, 0);
    group.add(seatCushion);

    const backCushion = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 0.05), cushionMaterial);
    backCushion.position.set(0, 0.8, -0.3);
    group.add(backCushion);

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
   * Create a sofa
   */
  createSofa(room, x, y, z, rotation) {
    const sofaMaterial = this.getSharedMaterial('sofa', () => {
      return new THREE.MeshLambertMaterial({
        color: 0x8b4513,
        flatShading: true,
      });
    });

    const cushionMaterial = this.getSharedMaterial('sofaCushion', () => {
      return new THREE.MeshLambertMaterial({
        color: 0xa0522d,
        flatShading: true,
      });
    });

    const group = new THREE.Group();

    // Base
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.6, 1.0), sofaMaterial);
    base.position.set(0, 0.3, 0);
    group.add(base);

    // Back
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.9, 0.2), sofaMaterial);
    back.position.set(0, 0.75, -0.4);
    group.add(back);

    // Armrests
    const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.75, 1.0), sofaMaterial);
    leftArm.position.set(-1.125, 0.675, 0);
    group.add(leftArm);

    const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.75, 1.0), sofaMaterial);
    rightArm.position.set(1.125, 0.675, 0);
    group.add(rightArm);

    // Cushions
    const cushion1 = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.3, 0.9), cushionMaterial);
    cushion1.position.set(-0.6, 0.75, 0.05);
    group.add(cushion1);

    const cushion2 = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.3, 0.9), cushionMaterial);
    cushion2.position.set(0.6, 0.75, 0.05);
    group.add(cushion2);

    const cushion3 = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.3, 0.9), cushionMaterial);
    cushion3.position.set(0, 0.75, 0.05);
    group.add(cushion3);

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
   * Create a coffee table
   */
  createCoffeeTable(room, x, y, z, rotation) {
    const tableMaterial = this.getSharedMaterial('coffeeTable', () => {
      return new THREE.MeshLambertMaterial({
        color: 0x654321,
        flatShading: true,
      });
    });

    const group = new THREE.Group();

    // Table top
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.05, 0.6), tableMaterial);
    top.position.set(0, 0.35, 0);
    group.add(top);

    // Legs
    const legPositions = [
      [-0.5, 0.175, -0.25],
      [0.5, 0.175, -0.25],
      [-0.5, 0.175, 0.25],
      [0.5, 0.175, 0.25],
    ];

    legPositions.forEach((pos) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.35, 0.05), tableMaterial);
      leg.position.set(...pos);
      group.add(leg);
    });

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
   * Create a side table
   */
  createSideTable(room, x, y, z, rotation) {
    // TODO: Implement side table creation
    console.log('Creating side table at', x, y, z);
  }

  /**
   * Create an entertainment center/TV stand
   */
  createEntertainmentCenter(room, x, y, z, rotation) {
    const centerMaterial = this.getSharedMaterial('entertainmentCenter', () => {
      return new THREE.MeshLambertMaterial({
        color: 0x654321,
        flatShading: true,
      });
    });

    const group = new THREE.Group();

    // Main body
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.6, 0.5), centerMaterial);
    body.position.set(0, 0.3, 0);
    group.add(body);

    // Top shelf
    const topShelf = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.05, 0.6), centerMaterial);
    topShelf.position.set(0, 0.625, 0);
    group.add(topShelf);

    // Bottom shelf
    const bottomShelf = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.05, 0.6), centerMaterial);
    bottomShelf.position.set(0, 0.025, 0);
    group.add(bottomShelf);

    // Legs
    const legPositions = [
      [-0.7, 0.3, -0.2],
      [0.7, 0.3, -0.2],
      [-0.7, 0.3, 0.2],
      [0.7, 0.3, 0.2],
    ];

    legPositions.forEach((pos) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.6, 0.05), centerMaterial);
      leg.position.set(...pos);
      group.add(leg);
    });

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
   * Create a television
   */
  createTelevision(room, x, y, z, rotation) {
    const tvMaterial = this.getSharedMaterial('television', () => {
      return new THREE.MeshLambertMaterial({
        color: 0x333333,
        flatShading: true,
      });
    });

    const screenMaterial = this.getSharedMaterial('tvScreen', () => {
      return new THREE.MeshLambertMaterial({
        color: 0x000000,
        flatShading: true,
      });
    });

    const group = new THREE.Group();

    // TV body
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.7, 0.1), tvMaterial);
    body.position.set(0, 0.35, 0);
    group.add(body);

    // Screen
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.6), screenMaterial);
    screen.position.set(0, 0.35, 0.06);
    group.add(screen);

    // Stand
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 0.2), tvMaterial);
    stand.position.set(0, 0.025, 0);
    group.add(stand);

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
   * Create a fireplace
   */
  createFireplace(room, x, y, z, rotation) {
    const fireplaceMaterial = this.getSharedMaterial('fireplace', () => {
      return new THREE.MeshLambertMaterial({
        color: 0x8b4513,
        flatShading: true,
      });
    });

    const fireMaterial = this.getSharedMaterial('fire', () => {
      return new THREE.MeshLambertMaterial({
        color: 0xff4500,
        flatShading: true,
      });
    });

    const group = new THREE.Group();

    // Fireplace base
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.8, 0.6), fireplaceMaterial);
    base.position.set(0, 0.4, 0);
    group.add(base);

    // Mantel
    const mantel = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.1, 0.3), fireplaceMaterial);
    mantel.position.set(0, 0.85, 0.15);
    group.add(mantel);

    // Fire opening
    const fireOpening = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.4, 0.1), fireMaterial);
    fireOpening.position.set(0, 0.2, 0.31);
    group.add(fireOpening);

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
   * Create a rug/carpet
   */
  createRug(room, x, y, z, rotation, variant) {
    const rugMaterial = this.getSharedMaterial('rug', () => {
      return new THREE.MeshLambertMaterial({
        color: 0x8b4513,
        flatShading: true,
      });
    });

    const group = new THREE.Group();

    let rugWidth, rugLength;
    if (variant === 0) {
      // Small rug
      rugWidth = 1.5;
      rugLength = 2.0;
    } else if (variant === 2) {
      // Large rug
      rugWidth = 2.5;
      rugLength = 3.5;
    } else {
      // Medium rug
      rugWidth = 2.0;
      rugLength = 3.0;
    }

    // Rug
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(rugWidth, rugLength), rugMaterial);
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0, 0.01, 0);
    group.add(rug);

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

  // ===== DINING ROOM ITEMS =====

  /**
   * Create a dining table
   */
  createDiningTable(room, x, y, z, rotation, variant) {
    // TODO: Implement dining table creation
    console.log('Creating dining table at', x, y, z);
  }

  /**
   * Create a dining chair
   */
  createDiningChair(room, x, y, z, rotation) {
    // TODO: Implement dining chair creation
    console.log('Creating dining chair at', x, y, z);
  }

  /**
   * Create a china cabinet/buffet
   */
  createChinaCabinet(room, x, y, z, rotation) {
    // TODO: Implement china cabinet creation
    console.log('Creating china cabinet at', x, y, z);
  }

  /**
   * Create a centerpiece
   */
  createCenterpiece(room, x, y, z, rotation) {
    // TODO: Implement centerpiece creation
    console.log('Creating centerpiece at', x, y, z);
  }

  // ===== KITCHEN ITEMS =====

  /**
   * Create a kitchen island
   */
  createKitchenIsland(room, x, y, z, rotation) {
    // TODO: Implement kitchen island creation
    console.log('Creating kitchen island at', x, y, z);
  }

  /**
   * Create a bar stool
   */
  createBarStool(room, x, y, z, rotation) {
    // TODO: Implement bar stool creation
    console.log('Creating bar stool at', x, y, z);
  }

  /**
   * Create a refrigerator
   */
  createRefrigerator(room, x, y, z, rotation) {
    const fridgeMaterial = this.getSharedMaterial('refrigerator', () => {
      return new THREE.MeshLambertMaterial({
        color: 0xffffff,
        flatShading: true,
      });
    });

    const handleMaterial = this.getSharedMaterial('fridgeHandle', () => {
      return new THREE.MeshLambertMaterial({
        color: 0x333333,
        flatShading: true,
      });
    });

    const group = new THREE.Group();

    // Main body
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.8, 0.7), fridgeMaterial);
    body.position.set(0, 0.9, 0);
    group.add(body);

    // Freezer door
    const freezerDoor = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.8, 0.05), fridgeMaterial);
    freezerDoor.position.set(0, 1.4, 0.35);
    group.add(freezerDoor);

    // Refrigerator door
    const fridgeDoor = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.9, 0.05), fridgeMaterial);
    fridgeDoor.position.set(0, 0.45, 0.35);
    group.add(fridgeDoor);

    // Handles
    const handle1 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.3, 0.02), handleMaterial);
    handle1.position.set(0.25, 1.4, 0.38);
    group.add(handle1);

    const handle2 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.3, 0.02), handleMaterial);
    handle2.position.set(0.25, 0.45, 0.38);
    group.add(handle2);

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
   * Create a stove/range
   */
  createStove(room, x, y, z, rotation) {
    const stoveMaterial = this.getSharedMaterial('stove', () => {
      return new THREE.MeshLambertMaterial({
        color: 0x333333,
        flatShading: true,
      });
    });

    const burnerMaterial = this.getSharedMaterial('burner', () => {
      return new THREE.MeshLambertMaterial({
        color: 0x666666,
        flatShading: true,
      });
    });

    const group = new THREE.Group();

    // Main body
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.9, 0.6), stoveMaterial);
    body.position.set(0, 0.45, 0);
    group.add(body);

    // Cooktop
    const cooktop = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.05, 0.6), stoveMaterial);
    cooktop.position.set(0, 0.925, 0);
    group.add(cooktop);

    // Burners
    const burnerPositions = [
      [-0.15, 0.95, -0.15],
      [0.15, 0.95, -0.15],
      [-0.15, 0.95, 0.15],
      [0.15, 0.95, 0.15],
    ];

    burnerPositions.forEach((pos) => {
      const burner = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, 0.02, 8),
        burnerMaterial
      );
      burner.position.set(...pos);
      group.add(burner);
    });

    // Control panel
    const controls = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.1, 0.05), stoveMaterial);
    controls.position.set(0, 0.5, 0.3);
    group.add(controls);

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
   * Create an oven
   */
  createOven(room, x, y, z, rotation) {
    const ovenMaterial = this.getSharedMaterial('oven', () => {
      return new THREE.MeshLambertMaterial({
        color: 0x333333,
        flatShading: true,
      });
    });

    const doorMaterial = this.getSharedMaterial('ovenDoor', () => {
      return new THREE.MeshLambertMaterial({
        color: 0x444444,
        flatShading: true,
      });
    });

    const group = new THREE.Group();

    // Main body
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.8, 0.5), ovenMaterial);
    body.position.set(0, 0.4, 0);
    group.add(body);

    // Oven door
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.7, 0.05), doorMaterial);
    door.position.set(0, 0.4, 0.25);
    group.add(door);

    // Door handle
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.02, 0.02), ovenMaterial);
    handle.position.set(0, 0.4, 0.28);
    group.add(handle);

    // Control panel
    const controls = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.1, 0.05), ovenMaterial);
    controls.position.set(0, 0.85, 0.25);
    group.add(controls);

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
   * Create a microwave
   */
  createMicrowave(room, x, y, z, rotation) {
    const microwaveMaterial = this.getSharedMaterial('microwave', () => {
      return new THREE.MeshLambertMaterial({
        color: 0x333333,
        flatShading: true,
      });
    });

    const doorMaterial = this.getSharedMaterial('microwaveDoor', () => {
      return new THREE.MeshLambertMaterial({
        color: 0x444444,
        flatShading: true,
      });
    });

    const group = new THREE.Group();

    // Main body
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.4), microwaveMaterial);
    body.position.set(0, 0.15, 0);
    group.add(body);

    // Door
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.25, 0.05), doorMaterial);
    door.position.set(0, 0.15, 0.2);
    group.add(door);

    // Door handle
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.02, 0.02), microwaveMaterial);
    handle.position.set(0.2, 0.15, 0.23);
    group.add(handle);

    // Control panel
    const controls = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 0.05), microwaveMaterial);
    controls.position.set(0, 0.325, 0.2);
    group.add(controls);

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
   * Create a dishwasher
   */
  createDishwasher(room, x, y, z, rotation) {
    // TODO: Implement dishwasher creation
    console.log('Creating dishwasher at', x, y, z);
  }

  /**
   * Create a sink
   */
  createSink(room, x, y, z, rotation) {
    const sinkMaterial = this.getSharedMaterial('sink', () => {
      return new THREE.MeshLambertMaterial({
        color: 0xffffff,
        flatShading: true,
      });
    });

    const faucetMaterial = this.getSharedMaterial('faucet', () => {
      return new THREE.MeshLambertMaterial({
        color: 0xc0c0c0,
        flatShading: true,
      });
    });

    const group = new THREE.Group();

    // Sink basin
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.2, 0.15, 16), sinkMaterial);
    basin.position.set(0, 0.075, 0);
    group.add(basin);

    // Countertop
    const counter = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.05, 0.6), sinkMaterial);
    counter.position.set(0, 0.1, 0);
    group.add(counter);

    // Faucet
    const faucet = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.2, 8), faucetMaterial);
    faucet.position.set(0, 0.2, 0.1);
    group.add(faucet);

    // Faucet base
    const faucetBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 0.05, 8),
      faucetMaterial
    );
    faucetBase.position.set(0, 0.125, 0.1);
    group.add(faucetBase);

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
   * Create a coffee maker
   */
  createCoffeeMaker(room, x, y, z, rotation) {
    // TODO: Implement coffee maker creation
    console.log('Creating coffee maker at', x, y, z);
  }

  /**
   * Create a toaster
   */
  createToaster(room, x, y, z, rotation) {
    // TODO: Implement toaster creation
    console.log('Creating toaster at', x, y, z);
  }

  /**
   * Create a blender
   */
  createBlender(room, x, y, z, rotation) {
    // TODO: Implement blender creation
    console.log('Creating blender at', x, y, z);
  }

  /**
   * Create a spice rack
   */
  createSpiceRack(room, x, y, z, rotation) {
    // TODO: Implement spice rack creation
    console.log('Creating spice rack at', x, y, z);
  }

  // ===== OFFICE ITEMS =====

  /**
   * Create a desk
   */
  createDesk(room, x, y, z, rotation, variant) {
    // TODO: Implement desk creation
    console.log('Creating desk at', x, y, z);
  }

  /**
   * Create an office chair
   */
  createOfficeChair(room, x, y, z, rotation) {
    // TODO: Implement office chair creation
    console.log('Creating office chair at', x, y, z);
  }

  /**
   * Create a computer/laptop
   */
  createComputer(room, x, y, z, rotation) {
    // TODO: Implement computer creation
    console.log('Creating computer at', x, y, z);
  }

  /**
   * Create a monitor
   */
  createMonitor(room, x, y, z, rotation) {
    // TODO: Implement monitor creation
    console.log('Creating monitor at', x, y, z);
  }

  /**
   * Create a keyboard
   */
  createKeyboard(room, x, y, z, rotation) {
    // TODO: Implement keyboard creation
    console.log('Creating keyboard at', x, y, z);
  }

  /**
   * Create a mouse
   */
  createMouse(room, x, y, z, rotation) {
    // TODO: Implement mouse creation
    console.log('Creating mouse at', x, y, z);
  }

  /**
   * Create a desk lamp
   */
  createDeskLamp(room, x, y, z, rotation) {
    // TODO: Implement desk lamp creation
    console.log('Creating desk lamp at', x, y, z);
  }

  /**
   * Create a printer
   */
  createPrinter(room, x, y, z, rotation) {
    // TODO: Implement printer creation
    console.log('Creating printer at', x, y, z);
  }

  /**
   * Create a filing cabinet
   */
  createFilingCabinet(room, x, y, z, rotation) {
    // TODO: Implement filing cabinet creation
    console.log('Creating filing cabinet at', x, y, z);
  }

  /**
   * Create a bookshelf
   */
  createBookshelf(room, x, y, z, rotation, variant) {
    // TODO: Implement bookshelf creation
    console.log('Creating bookshelf at', x, y, z);
  }

  /**
   * Create a calendar/planner
   */
  createCalendar(room, x, y, z, rotation) {
    // TODO: Implement calendar creation
    console.log('Creating calendar at', x, y, z);
  }

  // ===== BATHROOM ITEMS =====

  /**
   * Create a bathtub/shower
   */
  createBathtub(room, x, y, z, rotation) {
    // TODO: Implement bathtub creation
    console.log('Creating bathtub at', x, y, z);
  }

  /**
   * Create a toilet
   */
  createToilet(room, x, y, z, rotation) {
    // TODO: Implement toilet creation
    console.log('Creating toilet at', x, y, z);
  }

  /**
   * Create a bath mat
   */
  createBathMat(room, x, y, z, rotation) {
    // TODO: Implement bath mat creation
    console.log('Creating bath mat at', x, y, z);
  }

  /**
   * Create a towel rack
   */
  createTowelRack(room, x, y, z, rotation) {
    // TODO: Implement towel rack creation
    console.log('Creating towel rack at', x, y, z);
  }

  /**
   * Create a medicine cabinet
   */
  createMedicineCabinet(room, x, y, z, rotation) {
    // TODO: Implement medicine cabinet creation
    console.log('Creating medicine cabinet at', x, y, z);
  }

  /**
   * Create a toilet brush
   */
  createToiletBrush(room, x, y, z, rotation) {
    // TODO: Implement toilet brush creation
    console.log('Creating toilet brush at', x, y, z);
  }

  /**
   * Create a plunger
   */
  createPlunger(room, x, y, z, rotation) {
    // TODO: Implement plunger creation
    console.log('Creating plunger at', x, y, z);
  }

  /**
   * Create a scale
   */
  createScale(room, x, y, z, rotation) {
    // TODO: Implement scale creation
    console.log('Creating scale at', x, y, z);
  }

  // ===== LIGHTING =====

  /**
   * Create a chandelier/pendant light
   */
  createChandelier(room, x, y, z, rotation) {
    // TODO: Implement chandelier creation
    console.log('Creating chandelier at', x, y, z);
  }

  /**
   * Create a floor lamp/table lamp
   */
  createFloorLamp(room, x, y, z, rotation) {
    // TODO: Implement floor lamp creation
    console.log('Creating floor lamp at', x, y, z);
  }

  /**
   * Create a ceiling light
   */
  createCeilingLight(room, x, y, z, rotation) {
    // TODO: Implement ceiling light creation
    console.log('Creating ceiling light at', x, y, z);
  }

  // ===== STORAGE ITEMS =====

  /**
   * Create storage shelves
   */
  createStorageShelves(room, x, y, z, rotation) {
    // TODO: Implement storage shelves creation
    console.log('Creating storage shelves at', x, y, z);
  }

  /**
   * Create storage boxes
   */
  createStorageBoxes(room, x, y, z, rotation) {
    // TODO: Implement storage boxes creation
    console.log('Creating storage boxes at', x, y, z);
  }

  /**
   * Create a hamper
   */
  createHamper(room, x, y, z, rotation) {
    // TODO: Implement hamper creation
    console.log('Creating hamper at', x, y, z);
  }

  /**
   * Create a trash can
   */
  createTrashCan(room, x, y, z, rotation) {
    // TODO: Implement trash can creation
    console.log('Creating trash can at', x, y, z);
  }

  /**
   * Create a recycling bin
   */
  createRecyclingBin(room, x, y, z, rotation) {
    // TODO: Implement recycling bin creation
    console.log('Creating recycling bin at', x, y, z);
  }

  // ===== DECORATIVE ITEMS =====

  /**
   * Create artwork/photographs
   */
  createArtwork(room, x, y, z, rotation, variant) {
    // TODO: Implement artwork creation
    console.log('Creating artwork at', x, y, z);
  }

  /**
   * Create candles/candlesticks
   */
  createCandles(room, x, y, z, rotation) {
    // TODO: Implement candles creation
    console.log('Creating candles at', x, y, z);
  }

  /**
   * Create plants/flowers
   */
  createPlants(room, x, y, z, rotation, variant) {
    // TODO: Implement plants creation
    console.log('Creating plants at', x, y, z);
  }

  /**
   * Create decorative objects
   */
  createDecorativeObjects(room, x, y, z, rotation) {
    // TODO: Implement decorative objects creation
    console.log('Creating decorative objects at', x, y, z);
  }

  /**
   * Create a vase
   */
  createVase(room, x, y, z, rotation) {
    // TODO: Implement vase creation
    console.log('Creating vase at', x, y, z);
  }

  // ===== WINDOW TREATMENTS =====

  /**
   * Create curtains/blinds
   */
  createCurtains(room, x, y, z, rotation) {
    // TODO: Implement curtains creation
    console.log('Creating curtains at', x, y, z);
  }

  /**
   * Create window treatments
   */
  createWindowTreatments(room, x, y, z, rotation) {
    // TODO: Implement window treatments creation
    console.log('Creating window treatments at', x, y, z);
  }

  // ===== ELECTRONICS =====

  /**
   * Create headphones
   */
  createHeadphones(room, x, y, z, rotation) {
    // TODO: Implement headphones creation
    console.log('Creating headphones at', x, y, z);
  }

  /**
   * Create a remote control
   */
  createRemoteControl(room, x, y, z, rotation) {
    // TODO: Implement remote control creation
    console.log('Creating remote control at', x, y, z);
  }

  /**
   * Create charging cables/power strips
   */
  createChargingCables(room, x, y, z, rotation) {
    // TODO: Implement charging cables creation
    console.log('Creating charging cables at', x, y, z);
  }

  /**
   * Create extension cords
   */
  createExtensionCords(room, x, y, z, rotation) {
    // TODO: Implement extension cords creation
    console.log('Creating extension cords at', x, y, z);
  }

  // ===== KITCHEN ACCESSORIES =====

  /**
   * Create a cutting board
   */
  createCuttingBoard(room, x, y, z, rotation) {
    // TODO: Implement cutting board creation
    console.log('Creating cutting board at', x, y, z);
  }

  /**
   * Create dish soap
   */
  createDishSoap(room, x, y, z, rotation) {
    // TODO: Implement dish soap creation
    console.log('Creating dish soap at', x, y, z);
  }

  /**
   * Create dish towels/oven mitts
   */
  createDishTowels(room, x, y, z, rotation) {
    // TODO: Implement dish towels creation
    console.log('Creating dish towels at', x, y, z);
  }

  /**
   * Create coasters
   */
  createCoasters(room, x, y, z, rotation) {
    // TODO: Implement coasters creation
    console.log('Creating coasters at', x, y, z);
  }

  /**
   * Create napkins/napkin rings
   */
  createNapkins(room, x, y, z, rotation) {
    // TODO: Implement napkins creation
    console.log('Creating napkins at', x, y, z);
  }

  /**
   * Create placemats/tablecloth
   */
  createPlacemats(room, x, y, z, rotation) {
    // TODO: Implement placemats creation
    console.log('Creating placemats at', x, y, z);
  }

  /**
   * Create serving dishes/platters
   */
  createServingDishes(room, x, y, z, rotation) {
    // TODO: Implement serving dishes creation
    console.log('Creating serving dishes at', x, y, z);
  }

  /**
   * Create salt and pepper shakers
   */
  createSaltPepperShakers(room, x, y, z, rotation) {
    // TODO: Implement salt pepper shakers creation
    console.log('Creating salt pepper shakers at', x, y, z);
  }

  /**
   * Create utensils/cooking tools
   */
  createUtensils(room, x, y, z, rotation) {
    // TODO: Implement utensils creation
    console.log('Creating utensils at', x, y, z);
  }

  /**
   * Create pots/pans/baking sheets
   */
  createPotsPans(room, x, y, z, rotation) {
    // TODO: Implement pots pans creation
    console.log('Creating pots pans at', x, y, z);
  }

  /**
   * Create dishes/glasses/silverware
   */
  createDishes(room, x, y, z, rotation) {
    // TODO: Implement dishes creation
    console.log('Creating dishes at', x, y, z);
  }

  /**
   * Create a soap dispenser
   */
  createSoapDispenser(room, x, y, z, rotation) {
    // TODO: Implement soap dispenser creation
    console.log('Creating soap dispenser at', x, y, z);
  }

  // ===== PERSONAL CARE ITEMS =====

  /**
   * Create toothbrush/toothpaste/dental floss
   */
  createToothbrush(room, x, y, z, rotation) {
    // TODO: Implement toothbrush creation
    console.log('Creating toothbrush at', x, y, z);
  }

  /**
   * Create shampoo/conditioner
   */
  createShampoo(room, x, y, z, rotation) {
    // TODO: Implement shampoo creation
    console.log('Creating shampoo at', x, y, z);
  }

  /**
   * Create body wash/face wash
   */
  createBodyWash(room, x, y, z, rotation) {
    // TODO: Implement body wash creation
    console.log('Creating body wash at', x, y, z);
  }

  /**
   * Create hairbrush/hair styling products
   */
  createHairbrush(room, x, y, z, rotation) {
    // TODO: Implement hairbrush creation
    console.log('Creating hairbrush at', x, y, z);
  }

  /**
   * Create brushes/combs
   */
  createBrushes(room, x, y, z, rotation) {
    // TODO: Implement brushes creation
    console.log('Creating brushes at', x, y, z);
  }

  /**
   * Create toiletries
   */
  createToiletries(room, x, y, z, rotation) {
    // TODO: Implement toiletries creation
    console.log('Creating toiletries at', x, y, z);
  }

  /**
   * Create towels
   */
  createTowels(room, x, y, z, rotation) {
    // TODO: Implement towels creation
    console.log('Creating towels at', x, y, z);
  }

  // ===== CLOTHING AND ACCESSORIES =====

  /**
   * Create clothing
   */
  createClothing(room, x, y, z, rotation) {
    // TODO: Implement clothing creation
    console.log('Creating clothing at', x, y, z);
  }

  /**
   * Create shoes
   */
  createShoes(room, x, y, z, rotation) {
    // TODO: Implement shoes creation
    console.log('Creating shoes at', x, y, z);
  }

  /**
   * Create blankets/throw pillows
   */
  createBlankets(room, x, y, z, rotation) {
    // TODO: Implement blankets creation
    console.log('Creating blankets at', x, y, z);
  }

  // ===== TOOLS AND EQUIPMENT =====

  /**
   * Create tool chest/pegboard
   */
  createToolChest(room, x, y, z, rotation) {
    // TODO: Implement tool chest creation
    console.log('Creating tool chest at', x, y, z);
  }

  /**
   * Create a workbench
   */
  createWorkbench(room, x, y, z, rotation) {
    // TODO: Implement workbench creation
    console.log('Creating workbench at', x, y, z);
  }

  /**
   * Create power tools
   */
  createPowerTools(room, x, y, z, rotation) {
    // TODO: Implement power tools creation
    console.log('Creating power tools at', x, y, z);
  }

  /**
   * Create gardening tools
   */
  createGardeningTools(room, x, y, z, rotation) {
    // TODO: Implement gardening tools creation
    console.log('Creating gardening tools at', x, y, z);
  }

  /**
   * Create a lawn mower
   */
  createLawnMower(room, x, y, z, rotation) {
    // TODO: Implement lawn mower creation
    console.log('Creating lawn mower at', x, y, z);
  }

  /**
   * Create sports equipment
   */
  createSportsEquipment(room, x, y, z, rotation) {
    // TODO: Implement sports equipment creation
    console.log('Creating sports equipment at', x, y, z);
  }

  /**
   * Create bicycles
   */
  createBicycles(room, x, y, z, rotation) {
    // TODO: Implement bicycles creation
    console.log('Creating bicycles at', x, y, z);
  }

  // ===== DOCUMENTS AND SUPPLIES =====

  /**
   * Create documents
   */
  createDocuments(room, x, y, z, rotation) {
    // TODO: Implement documents creation
    console.log('Creating documents at', x, y, z);
  }

  /**
   * Create notebooks/sticky notes/notepads
   */
  createNotebooks(room, x, y, z, rotation) {
    // TODO: Implement notebooks creation
    console.log('Creating notebooks at', x, y, z);
  }

  /**
   * Create pens/pencils/writing instruments
   */
  createPens(room, x, y, z, rotation) {
    // TODO: Implement pens creation
    console.log('Creating pens at', x, y, z);
  }

  /**
   * Create paper supplies
   */
  createPaperSupplies(room, x, y, z, rotation) {
    // TODO: Implement paper supplies creation
    console.log('Creating paper supplies at', x, y, z);
  }

  /**
   * Create magazines/books
   */
  createMagazines(room, x, y, z, rotation) {
    // TODO: Implement magazines creation
    console.log('Creating magazines at', x, y, z);
  }

  /**
   * Create manuals/personal reading
   */
  createManuals(room, x, y, z, rotation) {
    // TODO: Implement manuals creation
    console.log('Creating manuals at', x, y, z);
  }

  // ===== MAINTENANCE AND SUPPLIES =====

  /**
   * Create paint cans/painting supplies
   */
  createPaintCans(room, x, y, z, rotation) {
    // TODO: Implement paint cans creation
    console.log('Creating paint cans at', x, y, z);
  }

  /**
   * Create windshield fluid/car maintenance supplies
   */
  createCarMaintenanceSupplies(room, x, y, z, rotation) {
    // TODO: Implement car maintenance supplies creation
    console.log('Creating car maintenance supplies at', x, y, z);
  }

  /**
   * Create a car
   */
  createCar(room, x, y, z, rotation) {
    // TODO: Implement car creation
    console.log('Creating car at', x, y, z);
  }

  // ===== COUNTERTOPS AND SURFACES =====

  /**
   * Create countertops
   */
  createCountertops(room, x, y, z, rotation) {
    // TODO: Implement countertops creation
    console.log('Creating countertops at', x, y, z);
  }

  /**
   * Create cabinets/drawers
   */
  createCabinets(room, x, y, z, rotation) {
    // TODO: Implement cabinets creation
    console.log('Creating cabinets at', x, y, z);
  }

  /**
   * Create faucets
   */
  createFaucets(room, x, y, z, rotation) {
    // TODO: Implement faucets creation
    console.log('Creating faucets at', x, y, z);
  }

  // ===== FOOD AND BEVERAGES =====

  /**
   * Create food/beverages
   */
  createFood(room, x, y, z, rotation) {
    // TODO: Implement food creation
    console.log('Creating food at', x, y, z);
  }
}
