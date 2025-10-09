# DreamRooms - Daydream API Integration

This project integrates your Three.js DreamRooms game with the Daydream API for real-time AI transformation of your game canvas.

## Features

- **Real-time AI Processing**: Stream your Three.js game canvas to Daydream API
- **Live Video-to-Video Transformation**: AI transforms your game visuals in real-time
- **Interactive Controls**: Adjust AI prompts and parameters on the fly
- **WebRTC Streaming**: Low-latency streaming using WebRTC technology

## Setup Instructions

### 1. Get Your Daydream API Key

1. Visit [daydream.live](https://daydream.live) and sign up for an account
2. Navigate to your API settings to get your API key
3. Copy your API key

### 2. Configure the Integration

1. Open `index.html` in your browser
2. Enter your Daydream API key in the "Enter your Daydream API key" field
3. Click "Create AI Stream" to start the integration

### 3. Using the AI Integration

- **Create AI Stream**: Establishes connection to Daydream API and starts streaming your game canvas
- **Update AI**: Sends new prompts and parameters to the AI pipeline
- **AI Prompt**: Enter descriptive text for how you want the AI to transform your game (e.g., "dreamy room", "cyberpunk environment")
- **Negative Prompt**: Specify what you don't want in the AI output (e.g., "blurry, low quality")

## How It Works

1. **Canvas Capture**: The Three.js renderer canvas is captured as a video stream
2. **WebRTC Streaming**: The canvas stream is sent to Daydream API via WebRTC
3. **AI Processing**: Daydream processes the stream using StreamDiffusion with ControlNet
4. **Live Output**: The AI-transformed video is displayed in the AI output panel

## Technical Details

- **Pipeline**: Uses `pip_qpUgXycjWF6YMeSL` (StreamDiffusion live video-to-video)
- **Model**: `stabilityai/sd-turbo` for fast inference
- **ControlNets**: 
  - OpenPose for pose detection
  - Canny edge detection for structure preservation
- **Streaming**: 30 FPS WebRTC stream
- **Latency**: Low-latency streaming for real-time interaction

## Requirements

- **HTTPS or localhost**: WebRTC requires a secure context
- **Modern Browser**: Chrome, Firefox, Safari, or Edge with WebRTC support
- **Stable Internet**: For streaming to Daydream API

## Troubleshooting

### If the stream fails to connect:
- Ensure you're using HTTPS or localhost
- Check your internet connection
- Verify your API key is correct
- Check browser console for detailed error messages

### If AI output doesn't load:
- Wait 5-10 seconds for the stream to initialize
- Check that the stream was created successfully
- Try refreshing the page and creating a new stream

### Performance Tips:
- The game runs at 30 FPS for optimal streaming
- AI processing may add some latency
- Adjust browser zoom if needed for optimal display

## API Endpoints Used

- `POST https://api.daydream.live/v1/streams` - Create stream
- `POST https://api.daydream.live/beta/streams/{id}/prompts` - Update parameters
- WebRTC WHIP endpoint - Stream video data

## Game Controls

- **WASD/Arrow Keys**: Move around
- **Mouse**: Look around
- **Click**: Lock pointer for first-person control
- **ESC**: Release pointer

Enjoy exploring your AI-transformed dream rooms!
