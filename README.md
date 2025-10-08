# DreamRooms - First Person Room Navigator

A simple Three.js-based first-person navigation game where you explore interconnected rooms.

## Features

- **First-person controls**: WASD/Arrow keys for movement, mouse for looking around
- **Room-to-room navigation**: Walk through doors to enter new procedurally placed rooms
- **Event system**: Each room entry triggers a JavaScript event (currently shows a toast notification)
- **Modern UI**: Overlay instructions, room counter, and toast notifications
- **Dynamic lighting**: Ambient and point lights with shadows
- **Collision detection**: Proper wall and doorway collision handling

## Controls

- **W / Arrow Up**: Move forward
- **S / Arrow Down**: Move backward
- **A / Arrow Left**: Strafe left
- **D / Arrow Right**: Strafe right
- **Mouse**: Look around (click to lock pointer)
- **ESC**: Release pointer lock

## How to Run

Simply open `index.html` in a modern web browser. The game uses CDN-hosted Three.js libraries, so no build process is required.

Alternatively, you can serve it with a local server:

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

## Future Enhancements

Potential additions could include:
- Multiple door configurations per room
- Different room sizes and shapes
- Textures and materials
- Room generation algorithms (maze-like structures)
- Audio feedback
- Mini-map
- Items and collectibles

## Browser Compatibility

Requires a modern browser with WebGL support:
- Chrome 90+
- Firefox 88+
- Safari 14+
- Edge 90+

## License

Free to use and modify for any purpose.

