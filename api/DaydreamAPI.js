import { config } from '../config.js';

/**
 * DaydreamAPI - Manages all Daydream API interactions
 * Handles stream creation, WebRTC setup, and parameter updates
 */
export class DaydreamAPI {
    constructor(renderer, updateStatusCallback) {
        this.renderer = renderer;
        this.updateStatus = updateStatusCallback;
        
        // Daydream state
        this.stream = null;
        this.streamId = null;
        this.peerConnection = null;
        this.animationId = null;
        this.animationTime = 0;
        
        // Default pipeline parameters
        this.defaultParams = {
            seed: 42,
            delta: 0.7,
            width: 512,
            height: 512,
            prompt: "room",
            model_id: "stabilityai/sdxl-turbo",
            lora_dict: null,
            ip_adapter: {
                type: "regular",
                scale: 1,
                enabled: false
            },
            controlnets: [
                {
                    enabled: true,
                    model_id: "xinsir/controlnet-depth-sdxl-1.0",
                    preprocessor: "depth_tensorrt",
                    conditioning_scale: 0.58,
                    preprocessor_params: {},
                    control_guidance_end: 1,
                    control_guidance_start: 0
                },
                {
                    enabled: false,
                    model_id: "xinsir/controlnet-canny-sdxl-1.0",
                    preprocessor: "canny",
                    conditioning_scale: 0,
                    preprocessor_params: {
                        low_threshold: 100,
                        high_threshold: 200
                    },
                    control_guidance_end: 1,
                    control_guidance_start: 0
                },
                {
                    enabled: true,
                    model_id: "xinsir/controlnet-tile-sdxl-1.0",
                    preprocessor: "feedback",
                    conditioning_scale: 0.21,
                    preprocessor_params: {
                        feedback_strength: 0.5
                    },
                    control_guidance_end: 1,
                    control_guidance_start: 0
                }
            ],
            acceleration: "tensorrt",
            do_add_noise: true,
            t_index_list: [26],
            use_lcm_lora: true,
            guidance_scale: 1,
            negative_prompt: "blurry, low quality",
            num_inference_steps: 50,
            use_denoising_batch: true,
            normalize_seed_weights: true,
            normalize_prompt_weights: true,
            seed_interpolation_method: "linear",
            ip_adapter_style_image_url: "https://storage.googleapis.com/thom-vod-testing/style-presets/default_preset.png",
            enable_similar_image_filter: false,
            prompt_interpolation_method: "linear",
            similar_image_filter_threshold: 0.98,
            similar_image_filter_max_skip_frame: 10
        };
        
        this.lastDelta = null;
    }
    
    /**
     * Get default parameters
     */
    getDefaultParams() {
        return this.defaultParams;
    }
    
    /**
     * Check if connected
     */
    isConnected() {
        return this.streamId !== null;
    }
    
    /**
     * Start canvas streaming
     */
    startCanvasStream() {
        try {
            // Check if we're in a secure context (required for WebRTC)
            if (!window.isSecureContext) {
                throw new Error(
                    'WebRTC requires HTTPS or localhost. Please serve this page over HTTPS or from localhost.'
                );
            }
            
            // Start continuous animation to keep stream alive
            this.animateCanvas();
            
            // Create the stream
            this.stream = this.renderer.domElement.captureStream(30); // 30 FPS
            console.log('Canvas stream created successfully with continuous animation');
        } catch (error) {
            console.error('Failed to create canvas stream:', error);
            this.updateStatus(`Failed to create canvas stream: ${error.message}`, 'error');
        }
    }
    
    /**
     * Animation function to keep canvas stream alive
     */
    animateCanvas() {
        this.animationTime += 0.016; // ~60fps
        this.animationId = requestAnimationFrame(() => this.animateCanvas());
    }
    
    /**
     * WebRTC streaming setup
     */
    async setupWebRTCStreaming(whipUrl) {
        try {
            console.log('Setting up WebRTC streaming to:', whipUrl);
            
            // Capture the canvas as a stream
            this.stream = this.renderer.domElement.captureStream(30); // 30 FPS
            console.log('Canvas stream created with tracks:', this.stream.getTracks().length);
            
            // Create peer connection
            this.peerConnection = new RTCPeerConnection({
                iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
            });
            
            // Add the canvas stream tracks to peer connection
            this.stream.getTracks().forEach((track) => {
                console.log('Adding track to peer connection:', track.kind, track.label);
                this.peerConnection.addTrack(track, this.stream);
            });
            
            // Create offer and set local description
            const offer = await this.peerConnection.createOffer();
            await this.peerConnection.setLocalDescription(offer);
            console.log('Created WebRTC offer');
            
            // Send offer to WHIP endpoint
            console.log('Sending offer to WHIP endpoint...');
            const response = await fetch(whipUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/sdp',
                },
                body: offer.sdp,
            });
            
            console.log('WHIP response status:', response.status);
            
            if (!response.ok) {
                const errorText = await response.text();
                console.error('WHIP error response:', errorText);
                throw new Error(`WHIP error! status: ${response.status} - ${errorText}`);
            }
            
            const answerSdp = await response.text();
            console.log('Received WHIP answer, setting remote description...');
            await this.peerConnection.setRemoteDescription({
                type: 'answer',
                sdp: answerSdp,
            });
            
            console.log('WebRTC connection established successfully');
            this.updateStatus('Canvas streaming to AI pipeline active!', 'success');
        } catch (error) {
            console.error('WebRTC setup error:', error);
            this.updateStatus('Canvas streaming setup failed: ' + error.message, 'error');
        }
    }
    
    /**
     * Create Daydream stream
     */
    async createStream() {
        const apiKey = document.getElementById('apiKey').value.trim();
        
        if (!apiKey || apiKey === 'Enter your Daydream API key') {
            this.updateStatus('Please enter a valid API key', 'error');
            return;
        }
        
        this.updateStatus('Creating Daydream AI stream...', 'warning');
        
        try {
            // Use local proxy server to avoid CORS issues
            const proxyUrl = `${config.PROXY_URL}/streams`;
            const response = await fetch(proxyUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${apiKey}`,
                },
                body: JSON.stringify({
                    pipeline_id: 'pip_SDXL-turbo',
                }),
            });
            
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            
            const streamData = await response.json();
            this.streamId = streamData.id;
            const outputPlaybackId = streamData.output_playback_id;
            
            this.updateStatus('Stream created! Setting up canvas streaming...', 'success');
            
            // Set up WebRTC streaming to send canvas to StreamDiffusion
            await this.setupWebRTCStreaming(streamData.whip_url);
            
            // Return playback URL for display
            const playbackUrl = `https://lvpr.tv/?v=${outputPlaybackId}&lowLatency=force`;
            console.log('Daydream stream playback URL:', playbackUrl);
            
            return playbackUrl;
            
        } catch (error) {
            console.error('Error creating Daydream stream:', error);
            this.updateStatus('Failed to create stream: ' + error.message, 'error');
            return null;
        }
    }
    
    /**
     * Update AI parameters
     */
    async updateParameters(customPrompt = null) {
        if (!this.streamId) {
            this.updateStatus('No active stream to update', 'error');
            return;
        }
        
        const apiKey = document.getElementById('apiKey').value.trim();
        const pipelineParamsText = document.getElementById('pipelineParams').value.trim();
        
        console.log('updateParameters called with:', {
            streamId: this.streamId,
            hasCustomParams: !!pipelineParamsText,
            customPrompt: customPrompt
        });
        
        // Default pipeline parameters (SDXL-turbo)
        let pipelineParams = this.defaultParams;
        
        // If custom JSON is provided, parse and merge it
        if (pipelineParamsText) {
            try {
                const customParams = JSON.parse(pipelineParamsText);
                // Merge custom params with defaults, custom takes precedence
                pipelineParams = { ...customParams, ...pipelineParams };
                console.log('Using custom pipeline parameters:', customParams);
            } catch (error) {
                console.error('Error parsing custom pipeline parameters:', error);
                this.updateStatus('Invalid JSON in pipeline parameters', 'error');
                return;
            }
        }
        
        const params = {
            model_id: 'streamdiffusion-sdxl',
            pipeline: 'live-video-to-video',
            params: pipelineParams
        };
        
        try {
            this.updateStatus('Updating parameters...', 'warning');
            console.log('Sending parameters to stream:', params);
            
            // Use local proxy server to avoid CORS issues
            const response = await fetch(
                `${config.PROXY_URL}/streams/${this.streamId}/prompts`,
                {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${apiKey}`,
                    },
                    body: JSON.stringify(params),
                }
            );
            
            console.log('Parameter update response status:', response.status);
            
            if (!response.ok) {
                const errorText = await response.text();
                console.error('Parameter update failed:', errorText);
                throw new Error(`HTTP error! status: ${response.status} - ${errorText}`);
            }
            
            const responseData = await response.json();
            console.log('Parameter update response:', responseData);
            this.updateStatus('Parameters updated successfully!', 'success');
            
        } catch (error) {
            console.error('Error updating parameters:', error);
            this.updateStatus('Failed to update parameters: ' + error.message, 'error');
        }
    }
    
    /**
     * Update parameters with delta (for timer-based denoise control)
     */
    async updateParametersWithDelta(delta) {
        if (!this.streamId) return;
        
        const apiKey = document.getElementById('apiKey').value.trim();
        if (!apiKey) return;
        
        const pipelineParamsText = document.getElementById('pipelineParams').value.trim();
        
        let pipelineParams = this.defaultParams;
        
        if (pipelineParamsText) {
            try {
                const customParams = JSON.parse(pipelineParamsText);
                pipelineParams = { ...pipelineParams, ...customParams, delta: delta };
            } catch (error) {
                console.error('Error parsing custom pipeline parameters:', error);
            }
        }
        
        const params = {
            model_id: 'streamdiffusion-sdxl',
            pipeline: 'live-video-to-video',
            params: pipelineParams
        };
        
        try {
            // Use local proxy server to avoid CORS issues
            const response = await fetch(
                `${config.PROXY_URL}/streams/${this.streamId}/prompts`,
                {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${apiKey}`,
                    },
                    body: JSON.stringify(params),
                }
            );
            
            if (!response.ok) {
                const errorText = await response.text();
                console.error('Parameter update failed:', errorText);
            }
        } catch (error) {
            console.error('Error updating parameters:', error);
        }
    }
    
    /**
     * Disconnect and cleanup
     */
    disconnect() {
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
            this.animationId = null;
        }
        
        if (this.peerConnection) {
            this.peerConnection.close();
            this.peerConnection = null;
        }
        
        if (this.stream) {
            this.stream.getTracks().forEach(track => track.stop());
            this.stream = null;
        }
        
        this.streamId = null;
        this.updateStatus('Disconnected from Daydream', 'warning');
    }
}

