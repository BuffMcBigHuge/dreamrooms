# SPZ Splat Viewer

A Three.js + Spark.js application for viewing SPZ (and other splat format) files as 3D Gaussian splats.

## Features

- Load and render SPZ files directly in the browser
- Support for multiple splat formats: `.spz`, `.ply`, `.splat`, `.ksplat`
- Interactive 3D controls (orbit, pan, zoom)
- Progress tracking during file loading
- Auto-framing of loaded splats
- Responsive design

## Setup

1. Install dependencies:
```bash
npm install
```

2. Start the development server:
```bash
npm run dev
```

3. Open your browser to the URL shown (usually `http://localhost:5173`)

## Usage

1. Click "Choose File" button in the top-left control panel
2. Select an SPZ file (or other supported splat format) from your computer
3. The splat will automatically load and render in 3D
4. Use your mouse to interact with the scene:
   - **Left-click + drag**: Rotate camera around the splat
   - **Right-click + drag**: Pan camera
   - **Scroll wheel**: Zoom in/out

## Technical Details

This application uses:

- **Three.js** (v0.170.0) - 3D rendering engine
- **Spark.js** (v0.10.0) - Gaussian splatting renderer for Three.js
- **Vite** - Development server and build tool

### Key Implementation Details

- The WebGL renderer is created with `antialias: false` as required by Spark.js
- Files are loaded using `SplatLoader` with progress tracking
- Auto-centering and camera framing is applied to loaded splats
- OrbitControls provide intuitive camera interaction

## Build for Production

To create a production build:

```bash
npm run build
```

The built files will be in the `dist/` directory.

## Browser Compatibility

Requires a modern browser with WebGL 2.0 support.

## License

MIT
