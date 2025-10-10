# Collectibles System Guide

## Overview

The collectibles system adds gamification to DreamRooms by placing themed items in rooms that players can find and collect. When players reach the exit door, they see a completion screen showing how many items they found.

## Architecture

The collectibles system is built using the **CollectiblesFactory** class (`collectibles/collectibles.js`), following the same architectural pattern as the furniture system. This provides:
- Clean separation of concerns
- Reusable collectibles logic
- Easy maintenance and testing
- Consistent codebase structure

## How It Works

### Auto-Generation (Default)
If you don't specify collectibles in your `.droom` file, the system automatically:
- Generates **1 collectible per room** (except exit rooms)
- Uses collectibles **themed to your environment name**
- Places them at **random positions** avoiding doors and walls

### Manual Configuration
You can fully customize collectibles by adding a `collectibles` array to any room in your `.droom` file.

## Collectible Types

### Available Shapes
- **`crystal`** - Octahedron shape (best for fantasy/magic themes)
- **`orb`** - Sphere shape (best for space/underwater themes)  
- **`cube`** - Box shape (best for gaming/tech themes)
- **`star`** - 5-pointed star (best for cartoon/dream themes)

### Theme-Based Auto Colors
The system automatically assigns collectibles based on environment name:

| Environment Theme | Type | Color | Name |
|------------------|------|-------|------|
| Fantasy/Castle | Crystal | Purple (#9370DB) | Magic Crystal |
| Space/Station | Orb | Cyan (#00FFFF) | Energy Cell |
| Underwater/Ocean | Orb | Turquoise (#48D1CC) | Pearl |
| Gaming/Arcade | Cube | Pink (#FF69B4) | Power Cube |
| Haunted/Ghost | Orb | Green (#9ACD32) | Spirit Wisp |
| Western/Saloon | Cube | Gold (#FFD700) | Gold Nugget |
| Museum/Gallery | Crystal | Red (#FF6347) | Relic |
| Cartoon/Animated | Star | Yellow (#FFFF00) | Dream Star |
| Elemental | Crystal | Orange (#FF4500) | Element Crystal |
| Default | Orb | Lavender (#E6E6FA) | Memory Fragment |

## Configuration Examples

### Basic Example - Custom Collectibles
```json
{
  "id": 0,
  "name": "Treasure Room",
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
    { "type": "table", "position": { "x": 0, "y": 0, "z": 0 }, "variant": 2 }
  ],
  "collectibles": [
    {
      "type": "crystal",
      "position": { "x": -3, "y": 0.5, "z": -3 },
      "color": "#9370DB",
      "name": "Purple Crystal"
    },
    {
      "type": "orb",
      "position": { "x": 3, "y": 0.5, "z": 3 },
      "color": "#00FFFF",
      "name": "Cyan Orb"
    }
  ]
}
```

### Minimal Example - Use Theme Defaults
```json
{
  "collectibles": [
    {
      "position": { "x": 2, "y": 0.5, "z": 3 }
    }
  ]
}
```
This will use the environment's default type, color, and name.

### No Collectibles in Specific Room
```json
{
  "collectibles": []
}
```
Empty array disables auto-generation for this room.

### Mix of Custom and Default
```json
{
  "collectibles": [
    {
      "type": "star",
      "position": { "x": -3, "y": 0.5, "z": 0 },
      "name": "Special Star"
      // Uses default color for environment
    },
    {
      "position": { "x": 3, "y": 0.5, "z": 0 }
      // Uses all defaults for environment
    }
  ]
}
```

## Collectible Properties

### Full Property List
```json
{
  "type": "crystal",           // Optional: "crystal", "orb", "cube", or "star"
  "position": {                // Required: relative to room center
    "x": 2,                    // X offset from room center
    "y": 0.5,                  // Y offset from floor (0.5 = waist height)
    "z": 3                     // Z offset from room center
  },
  "color": "#9370DB",          // Optional: hex color code
  "name": "Magic Crystal"      // Optional: display name
}
```

### Position Guidelines
- **X/Z Range**: For a 10x10 room, use -4 to 4 (stay 1 unit from walls)
- **Y Height**: 
  - `0.5` - Waist height (recommended, easy to see)
  - `1.0` - Chest height
  - `0.2` - Floor level
- Position is **relative to room center**, not world coordinates

### Color Guidelines
- Use hex format with `#` prefix: `"#FF0000"`
- Bright, saturated colors work best (they have emissive glow)
- Avoid very dark colors (hard to see)

## Game Flow

1. **Collection**: Player walks within 0.8 units of collectible
2. **Feedback**: 
   - Item disappears from scene
   - Toast notification appears
   - Icon added to top bar
   - Counter updates "X / N items"
3. **Completion**: When player reaches black exit door
   - Shows "LEVEL COMPLETE!" screen
   - Displays "X out of N items found"
   - Lists all collected items with icons
   - Press SPACEBAR to continue to next level

## UI Elements

### Top Bar (During Play)
- **Collected Icons**: Glowing circular icons with item colors
- **Counter**: Shows "X / N items" progress
- Icons persist throughout the level

### Level Complete Screen
- **Title**: "LEVEL COMPLETE!" in green
- **Stats**: "X out of N items found" 
- **Item List**: Shows collected items with names and colored icons
- **Instruction**: "Press SPACEBAR to continue"

## Testing Your Collectibles

1. Create a test `.droom` file with custom collectibles
2. Add it to `availableDrooms` array in `game-droom.js`
3. Refresh the page and play
4. Check console for:
   - `"Using X configured collectibles for room Y"`
   - Collection logs when picking up items
   - UI update logs

## Tips & Best Practices

### Placement
✅ **DO:**
- Place items in open areas
- Keep 2+ units away from doors
- Keep 1+ unit from walls
- Use waist height (y: 0.5) for visibility

❌ **DON'T:**
- Place in doorways (blocks player)
- Place behind furniture (hard to find)
- Place too high or low (hard to see)
- Cluster items together

### Design
✅ **DO:**
- Match collectible type to environment theme
- Use bright, vibrant colors
- Give meaningful names
- Create variety (mix types/colors)

❌ **DON'T:**
- Use dark colors (invisible)
- Use generic names only
- Make all items identical
- Overload rooms (3-5 items max recommended)

### Balance
- **Easy Level**: 5-8 total collectibles, obvious placement
- **Medium Level**: 10-15 total collectibles, mixed placement
- **Hard Level**: 20+ collectibles, hidden/tricky placement

## Examples by Theme

### Fantasy Environment
```json
"collectibles": [
  { "type": "crystal", "position": { "x": -3, "y": 0.5, "z": 2 }, "color": "#9370DB", "name": "Amethyst Shard" },
  { "type": "crystal", "position": { "x": 3, "y": 0.5, "z": -2 }, "color": "#FF69B4", "name": "Ruby Crystal" },
  { "type": "star", "position": { "x": 0, "y": 1.2, "z": 0 }, "color": "#FFD700", "name": "Wish Star" }
]
```

### Space Station
```json
"collectibles": [
  { "type": "orb", "position": { "x": -2, "y": 0.5, "z": 3 }, "color": "#00FFFF", "name": "Data Core" },
  { "type": "cube", "position": { "x": 2, "y": 0.5, "z": -3 }, "color": "#FF4500", "name": "Power Cell" }
]
```

### Underwater
```json
"collectibles": [
  { "type": "orb", "position": { "x": 0, "y": 0.3, "z": 3 }, "color": "#48D1CC", "name": "Sea Pearl" },
  { "type": "star", "position": { "x": -3, "y": 0.5, "z": 0 }, "color": "#FFA500", "name": "Starfish" }
]
```

## Troubleshooting

**Icons not showing in top bar?**
- Check browser console for "collectibles-bar element not found"
- Hard refresh (Ctrl+Shift+R or Cmd+Shift+R)
- Check CSS animations are working

**Collectibles in same spot?**
- Fixed in latest version (positions are now relative to room center)
- Make sure you're using latest code

**Can't reach collectibles?**
- Check Y position (should be 0.5 for waist height)
- Ensure they're not behind walls (check X/Z ranges)
- Collection radius is 0.8 units

**Level complete not showing?**
- Latest code creates screen dynamically if missing
- Check for "Level complete screen element not found" in console
- Hard refresh browser

## Advanced: Procedural Generation

You can also generate collectibles programmatically in your `.droom` file using a script:

```javascript
// Generate 5 random collectibles in a room
const collectibles = [];
for (let i = 0; i < 5; i++) {
  collectibles.push({
    type: ['crystal', 'orb', 'cube', 'star'][Math.floor(Math.random() * 4)],
    position: {
      x: (Math.random() - 0.5) * 6,
      y: 0.5,
      z: (Math.random() - 0.5) * 6
    },
    color: '#' + Math.floor(Math.random()*16777215).toString(16).padStart(6, '0')
  });
}
```

Then add to your room definition.

