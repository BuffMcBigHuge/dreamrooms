# DreamRooms Environment File Format Specification

## Overview

DreamRooms environment files are JSON-based definition files that allow you to create custom 3D environments with predefined rooms, furniture, and connections.

**Note**: This format was originally called "SPZ" but has been renamed to avoid confusion with the Niantic 3D Gaussian Splatting SPZ format. See `FORMAT_CLARIFICATION.md` for details.

## File Extensions

- `.droom` (recommended - DreamRooms environment)
- `.drm` (alternative)
- `.json` (also supported)

## Structure

### Root Object

```json
{
  "name": "Environment Name",
  "author": "Creator Name",
  "version": "1.0",
  "description": "Optional description",
  "rooms": []
}
```

### Room Object

Each room in the `rooms` array has the following structure:

```json
{
  "id": 0,
  "name": "Room Name",
  "position": { "x": 0, "y": 0, "z": 0 },
  "size": 10,
  "colors": {
    "walls": "#8B7355",
    "floor": "#654321",
    "ceiling": "#3D2817"
  },
  "doors": [],
  "furniture": [],
  "collectibles": []
}
```

#### Room Properties

- **id** (number, required): Unique identifier for the room
- **name** (string, optional): Display name for the room
- **position** (object, required): 3D position of the room center
  - **x** (number): X coordinate
  - **y** (number): Y coordinate (typically 0)
  - **z** (number): Z coordinate
- **size** (number, required): Room dimensions (creates a square room)
- **colors** (object, optional): Custom colors for room surfaces
  - **walls** (string): Hex color code
  - **floor** (string): Hex color code
  - **ceiling** (string): Hex color code

### Door Object

Doors connect rooms and define entry/exit points:

```json
{
  "side": "north",
  "width": 2,
  "height": 3
}
```

#### Door Properties

- **side** (string, required): Wall placement - `"north"`, `"south"`, `"east"`, or `"west"`
- **width** (number, required): Door width in units (typically 2)
- **height** (number, required): Door height in units (typically 3)

### Furniture Object

Furniture items to populate the room:

```json
{
  "type": "couch",
  "position": { "x": 0, "y": 0, "z": 3.5 },
  "rotation": 3.14159,
  "variant": 0
}
```

#### Furniture Properties

- **type** (string, required): Type of furniture (see Available Furniture Types below)
- **position** (object, required): Position relative to room center
  - **x** (number): X offset from room center
  - **y** (number): Y offset from floor (0 for floor level)
  - **z** (number): Z offset from room center
- **rotation** (number, optional): Rotation in radians around Y-axis (default: 0)
- **variant** (number, optional): Size/style variant (0, 1, or 2)

### Collectible Object

Collectible items that players can find and collect in each room:

```json
{
  "type": "crystal",
  "position": { "x": 2, "y": 0.5, "z": 3 },
  "color": "#9370DB",
  "name": "Magic Crystal"
}
```

#### Collectible Properties

- **type** (string, optional): Type of collectible shape
  - `"crystal"`: Octahedron shape (fantasy/magic themes)
  - `"orb"`: Sphere shape (space/underwater themes)
  - `"cube"`: Box shape (gaming/tech themes)
  - `"star"`: Star shape (cartoon/dream themes)
  - Default: Matches environment theme automatically
- **position** (object, required): Position relative to room center
  - **x** (number): X offset from room center
  - **y** (number): Y offset from floor (typically 0.5 for waist height)
  - **z** (number): Z offset from room center
- **color** (string, optional): Hex color code (e.g., `"#FF0000"`)
  - Default: Matches environment theme automatically
- **name** (string, optional): Display name for the collectible
  - Default: Matches environment theme automatically

#### Auto-Generation

If a room does not have a `collectibles` array defined, the system will automatically generate 1 collectible per room (except exit rooms) using the environment's theme. To disable collectibles in a specific room, use an empty array: `"collectibles": []`

### Available Furniture Types

1. **couch**
   - Two-seat sofa with armrests
   - No variants (variant parameter ignored)
   - Recommended rotation: 0 (faces north), π (faces south)

2. **table**
   - Table with four legs
   - Variants:
     - 0: Small table
     - 1: Medium table (default)
     - 2: Large table

3. **planter**
   - Potted plant with multiple leaves
   - Variants:
     - 0: Small planter
     - 1: Medium planter (default)
     - 2: Large planter

4. **boxPile**
   - Stack of three boxes
   - No variants (variant parameter ignored)

5. **pictureFrame**
   - Decorative picture frame (wall-mounted)
   - Variants:
     - 0: Small frame
     - 1: Medium frame (default)
     - 2: Large frame
   - Recommended rotations:
     - 0: Faces south
     - π/2 (1.5708): Faces east
     - π (3.14159): Faces north
     - -π/2 (-1.5708): Faces west

## Coordinate System

- **X-axis**: Left (-) to Right (+)
- **Y-axis**: Down (-) to Up (+)
- **Z-axis**: North (-) to South (+)

### Room Positioning

Rooms should be positioned adjacent to each other if you want them to connect via doors. For a standard 10x10 room:

- North neighbor: `z - 10`
- South neighbor: `z + 10`
- East neighbor: `x + 10`
- West neighbor: `x - 10`

## Example

Here's a simple two-room environment:

```json
{
  "name": "Simple House",
  "author": "Example",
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
        "ceiling": "#4A3520"
      },
      "doors": [
        { "side": "north", "width": 2, "height": 3 }
      ],
      "furniture": [
        { 
          "type": "couch", 
          "position": { "x": 0, "y": 0, "z": 3 }, 
          "rotation": 3.14159 
        },
        { 
          "type": "table", 
          "position": { "x": -3, "y": 0, "z": -3 }, 
          "variant": 0 
        }
      ],
      "collectibles": [
        {
          "type": "orb",
          "position": { "x": 2, "y": 0.5, "z": 0 },
          "color": "#FFD700",
          "name": "Golden Orb"
        }
      ]
    },
    {
      "id": 1,
      "name": "Bedroom",
      "position": { "x": 0, "y": 0, "z": -10 },
      "size": 10,
      "colors": {
        "walls": "#6B5B4F",
        "floor": "#5C4033",
        "ceiling": "#3E342E"
      },
      "doors": [
        { "side": "south", "width": 2, "height": 3 }
      ],
      "furniture": [
        { 
          "type": "planter", 
          "position": { "x": 3, "y": 0, "z": 3 }, 
          "variant": 1 
        }
      ]
    }
  ]
}
```

## Tips for Creating SPZ Files

1. **Start with one room** and test it before adding more
2. **Use consistent room sizes** (typically 10 units)
3. **Align door positions** - opposite doors should match (north door in room A → south door in room B)
4. **Keep furniture away from doorways** to avoid blocking passages
5. **Use position offsets** relative to room center (range: -size/2 to +size/2)
6. **Test rotation values** - remember that π ≈ 3.14159
7. **Use color codes** in hex format with # prefix (e.g., `"#FF0000"` for red)

## Loading Environment Files

### In the Browser

1. Open `index-spz.html`
2. Click "Load Environment" and select your `.droom` or `.drm` file
3. Or click "Load Default" to see an example environment

### File Validation

The loader will check for:
- Valid JSON syntax
- Required `rooms` array
- Required room properties (id, position, size)
- Valid door sides (north, south, east, west)
- Valid furniture types

## Performance Considerations

- **Room Count**: 5-20 rooms is recommended for good performance
- **Furniture Per Room**: 3-10 items per room works best
- **Total Objects**: Keep total scene objects under 500 for smooth 60 FPS

## Version History

- **1.0** (2025): Initial SPZ format specification
  - Basic room definitions
  - Five furniture types
  - RGB color support
  - Door placement system

## Future Extensions

Potential features for future versions:
- Custom textures
- Lighting configurations
- Ambient sounds
- Interactive objects
- Custom geometry definitions
- Animations and transitions

