# DreamRooms - First Person Room Navigator

A Three.js-based first-person navigation experience where you explore interconnected rooms. Create your own environments with custom SPZ files or explore procedurally generated spaces.

## Features

- **Three Viewing Modes**:
  - **Procedural Mode** (`index.html`): Infinite randomly generated rooms
  - **Custom Environments** (`index-spz.html`): Load DreamRooms environment files (.droom)
  - **Gaussian Splat Viewer** (`index-gaussian.html`): View photorealistic Niantic SPZ files (requires spark.js)
- **First-person controls**: WASD/Arrow keys for movement, mouse for looking around
- **Room-to-room navigation**: Walk through doors to enter connected rooms
- **Custom Environment Creation**: Use the SPZ Creator tool to design your own environments
- **Procedural surface variation**: Walls, floors, and ceilings feature subtle Gaussian noise displacement for organic, non-uniform surfaces
- **Furnished living rooms**: Each room includes low-poly procedural furniture:
  - Two-seat couch with cushions
  - Small table with four legs
  - Planters with green plants
  - Piled boxes in corners
  - Picture frames on walls
- **Event system**: Each room entry triggers a JavaScript event (currently shows a toast notification)
- **Modern UI**: Overlay instructions, room counter, and toast notifications
- **Optimized rendering**: Shared geometries and materials for smooth 60+ FPS
- **Collision detection**: Proper wall and doorway collision handling

## Controls

- **W / Arrow Up**: Move forward
- **S / Arrow Down**: Move backward
- **A / Arrow Left**: Strafe left
- **D / Arrow Right**: Strafe right
- **Mouse**: Look around (click to lock pointer)
- **ESC**: Release pointer lock

## How to Run

### Procedural Mode (Infinite Rooms)
Simply open `index.html` in a modern web browser. The game uses CDN-hosted Three.js libraries, so no build process is required.

### Custom Environments Mode (DreamRooms)
1. Open `index-spz.html` in a modern web browser
2. Click "Load Default" to see an example environment, or
3. Click "Load Environment" to load your own `.droom` or `.drm` file

### Gaussian Splat Viewer (Photorealistic SPZ)
1. Open `index-gaussian.html` in a browser
2. Load Niantic SPZ files (Gaussian Splatting format)
3. **Note**: Requires spark.js library installation for full functionality
4. See `GAUSSIAN_SPZ_INTEGRATION.md` for setup instructions

### Environment Creator Tool
Open `spz-creator.html` to create your own custom DreamRooms environments with a visual editor.

### Local Server (Optional)
For best results, serve the files with a local server:

```bash
# Python 3
python -m http.server 8000

# Node.js (with http-server)
npx http-server
```

Then navigate to `http://localhost:8000` in your browser.

## Technical Details

### Technologies Used
- **Three.js**: 3D rendering engine
- **PointerLockControls**: First-person camera controls
- **ES6 Modules**: Modern JavaScript module system

### Architecture

The game is structured as a single class `DreamRoomsGame` that manages:
- Scene setup and rendering
- Room generation with doors
- Player movement and collision detection
- Door traversal and room transitions
- Event handling (room entry events)

### Performance Optimizations

The game is heavily optimized for smooth performance, preparing for future asset additions:

#### Draw Call Reduction (CPU Optimization)
- **Shared Materials**: All rooms reuse the same material instances, drastically reducing draw calls
- **Shared Geometries**: Floor, ceiling, wall, and door frame geometries are created once and reused across all rooms
- **Material Reuse**: Same color materials are shared across multiple meshes

#### GPU Optimizations
- **MeshLambertMaterial**: Uses simpler Lambert shading instead of Standard/PBR materials
- **Flat Shading**: Enabled for performance with minimal visual quality loss
- **No Antialiasing**: Disabled for better frame rates
- **Limited Pixel Ratio**: Capped at 2x for high-DPI displays
- **No Shadows**: Shadow mapping disabled for significant performance gain

#### Lighting Optimizations
- **Hemisphere Light**: Single efficient light replacing expensive point lights
- **Global Lighting Only**: No per-room lights to minimize light calculations
- **Scene Fog**: Hides distant objects and reduces rendering load

#### JavaScript & Render Loop
- **Static Matrix Updates**: `matrixAutoUpdate = false` for static objects (walls, floors, ceilings)
- **Reusable Objects**: Vectors and objects created once, not in the render loop
- **Efficient Collision Detection**: Simple AABB collision without expensive raycasting

#### Performance Monitoring
- **Real-time Stats Display**: Shows FPS, draw calls, triangles, and memory usage
- Live monitoring in bottom-left corner helps identify performance regressions

These optimizations ensure the game runs smoothly even with many rooms, and provides headroom for adding furniture, decorations, and other assets in the future.

### Customization

The game can be easily extended by modifying the `enterNewRoom()` method to trigger custom events:

```javascript
enterNewRoom(door) {
    // Your custom event handling here
    // Example: Call an API, update game state, etc.
    console.log('Room entered:', {
        roomNumber: this.roomsVisited,
        position: { x: newOffsetX, y: newOffsetY, z: newOffsetZ }
    });
}
```

## Procedural Furniture System

Each room is automatically populated with low-poly 3D furniture and decorations:

### Included Assets
1. **Two-Seat Couch**: Positioned against the south wall with base, back, armrests, and cushions (50% larger than initial size)
2. **Tables**: Four-legged tables in **3 size variants** (small, medium, large) - randomly chosen per room
3. **Planters**: Hexagonal pots with cone-shaped plants in **3 size variants** - table-top and floor placement with random sizes
4. **Piled Boxes**: Stack of three boxes (small, medium, large) with random rotations (50% larger)
5. **Picture Frames**: Wall-mounted frames in **3 size variants** with random colorful artwork

### Size Variations
Each room features **randomized asset sizes** for variety:
- **Tables**: Small (1.5×1.0), Medium (1.8×1.2), Large (2.1×1.5)
- **Planters**: Small, Medium, and Large pots with proportional plants
- **Picture Frames**: Small (0.8×1.0), Medium (1.0×1.3), Large (1.3×1.6)
- Every new room has different combinations creating unique layouts!

### Asset Design Philosophy
- **Low Poly**: All assets use simple primitive geometries (6-8 sides max for cylinders/cones)
- **Shared Geometries**: Each asset variant geometry is created once and instanced across rooms
- **Shared Materials**: Limited material palette (couch, cushion, pot, plant, box, table, frame)
- **Static Optimization**: All furniture has `matrixAutoUpdate = false` for performance
- **Flat Shading**: Simple lighting model for a stylized, performant look
- **50% Size Increase**: All assets scaled up 1.5× for better visibility and presence

### Performance Impact
- **~20-30 additional meshes per room**
- **~15 shared geometries total** (includes size variants)
- **~8 shared materials total**
- **Still maintains 60+ FPS** due to optimization techniques

## Procedural Surface Variation

Each room features **unique surface geometry** with Gaussian noise displacement:

### How It Works
- **Gaussian Noise Generation**: Uses Box-Muller transform for true Gaussian distribution
- **Vertex Displacement**: Each vertex is displaced along its normal direction
- **Multi-Octave Noise**: Combines two noise layers for richer, more organic patterns
- **Per-Room Variation**: Each room generates unique noise parameters

### Noise Parameters
- **Intensity**: Random between 0.05-0.13 units (floors), 0.04-0.1 (ceilings), 0.04-0.1 (walls)
- **Frequency**: Random between 2-5 (controls variation density)
- **Segments**: 20×20 subdivisions for floors/ceilings, dynamic for walls
- **Octaves**: 2 layers (primary + secondary at 0.5x intensity)

### Visual Effect
- **Floors**: Gentle undulations create worn, lived-in appearance
- **Ceilings**: Subtle texture adds depth without being distracting
- **Walls**: Imperfect surfaces catch light realistically
- **Variation**: Every room feels unique with different noise patterns

### Technical Benefits
- **Organic Look**: Breaks up flat, artificial geometry
- **Light Interaction**: Varied normals create interesting shadow/highlight patterns
- **Realism**: Simulates natural imperfections in construction
- **Minimal Cost**: Noise applied once at creation time, no runtime overhead

## SPZ Environment System

### What is SPZ?

SPZ (Serialized Procedural Zone) is a JSON-based file format for defining custom 3D environments. It allows you to create interconnected rooms with specific layouts, colors, furniture, and door placements.

### Creating SPZ Environments

**Option 1: Visual Editor**
- Open `spz-creator.html` in your browser
- Add rooms, set positions, colors, and metadata
- Download your `.spz` file

**Option 2: Manual Editing**
- See `SPZ_FORMAT.md` for detailed format specification
- Check `example.spz` for a working example
- Use any text editor to create `.json` or `.spz` files

### SPZ File Structure

```json
{
  "name": "My Environment",
  "author": "Your Name",
  "version": "1.0",
  "rooms": [
    {
      "id": 0,
      "name": "Living Room",
      "position": { "x": 0, "y": 0, "z": 0 },
      "size": 10,
      "colors": {
        "walls": "#8B7355",
        "floor": "#654321",
        "ceiling": "#3D2817"
      },
      "doors": [
        { "side": "north", "width": 2, "height": 3 }
      ],
      "furniture": [
        { "type": "couch", "position": { "x": 0, "y": 0, "z": 3 }, "rotation": 3.14159 }
      ]
    }
  ]
}
```

### Supported Furniture Types

- **couch**: Two-seat sofa with cushions
- **table**: Four-legged table (variants: 0=small, 1=medium, 2=large)
- **planter**: Potted plant (variants: 0=small, 1=medium, 2=large)
- **boxPile**: Stack of three boxes
- **pictureFrame**: Wall-mounted artwork (variants: 0=small, 1=medium, 2=large)

### Documentation

- **SPZ_FORMAT.md**: Complete format specification
- **example.spz**: Working example environment
- **spz-creator.html**: Visual environment editor

## Future Enhancements

Potential additions could include:
- More furniture variety (chairs, lamps, shelves, TVs)
- SPZ: Custom textures and materials
- SPZ: Ambient sound definitions
- SPZ: Interactive object behaviors
- Different room sizes and shapes
- Room generation algorithms (maze-like structures)
- Mini-map
- Items and collectibles
- Procedural room themes (bedroom, kitchen, office)

## Browser Compatibility

Requires a modern browser with WebGL support:
- Chrome 90+
- Firefox 88+
- Safari 14+
- Edge 90+

## License

Free to use and modify for any purpose.

