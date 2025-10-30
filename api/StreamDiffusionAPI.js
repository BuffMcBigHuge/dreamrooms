/**
 * StreamDiffusionAPI - Manages all StreamDiffusion local API interactions
 * Handles WebSocket connection, frame streaming, and parameter updates
 */
export class StreamDiffusionAPI {
    constructor(renderer, updateStatusCallback) {
        this.renderer = renderer;
        this.updateStatus = updateStatusCallback;
        
        // StreamDiffusion state
        this.streamDiffusionUrl = 'http://localhost:7860';
        this.streamDiffusionWs = null;
        this.streamDiffusionUserId = null;
        this.streamDiffusionConnected = false;
        this.streamDiffusionStreamUrl = null;
        this.streamDiffusionFrameReady = false;
        this.streamDiffusionLastBlob = null;
        
        this.lastDelta = null;
    }
    
    /**
     * Check if connected
     */
    isConnected() {
        return this.streamDiffusionConnected;
    }
    
    /**
     * Generate UUID for session
     */
    generateUUID() {
        return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
            const r = Math.random() * 16 | 0;
            const v = c === 'x' ? r : (r & 0x3 | 0x8);
            return v.toString(16);
        });
    }
    
    /**
     * Create StreamDiffusion stream
     */
    async createStream() {
        const sdUrl = document.getElementById('streamdiffusionUrl')?.value.trim() || this.streamDiffusionUrl;
        this.streamDiffusionUrl = sdUrl;
        
        this.updateStatus('Connecting to StreamDiffusion...', 'warning');
        
        try {
            // Generate a unique user ID for this session
            this.streamDiffusionUserId = this.generateUUID();
            
            // Set up the stream URL for viewing BEFORE connecting
            this.streamDiffusionStreamUrl = `${sdUrl}/api/stream/${this.streamDiffusionUserId}`;
            
            // Connect to WebSocket
            const wsUrl = `${sdUrl.replace('http://', 'ws://').replace('https://', 'wss://')}/api/ws/${this.streamDiffusionUserId}`;
            console.log('Connecting to StreamDiffusion WebSocket:', wsUrl);
            console.log('StreamDiffusion stream URL:', this.streamDiffusionStreamUrl);
            
            this.streamDiffusionWs = new WebSocket(wsUrl);
            
            // Set binary type to arraybuffer for receiving binary data
            this.streamDiffusionWs.binaryType = 'arraybuffer';
            
            this.streamDiffusionWs.onopen = () => {
                console.log('StreamDiffusion WebSocket connected');
                this.streamDiffusionConnected = true;
                this.updateStatus('Connected to StreamDiffusion!', 'success');
                
                // Start the continuous frame capture loop
                this.captureFrameForStreamDiffusion();
            };
            
            this.streamDiffusionWs.onmessage = (event) => {
                try {
                    const message = JSON.parse(event.data);
                    console.log('StreamDiffusion message:', message);
                    
                    if (message.status === 'connected') {
                        console.log('StreamDiffusion confirmed connection');
                    } else if (message.status === 'wait') {
                        console.log('StreamDiffusion ready, waiting for frames');
                    } else if (message.status === 'send_frame') {
                        // StreamDiffusion is requesting a frame
                        this.sendFrameToStreamDiffusion();
                    } else if (message.status === 'timeout') {
                        console.warn('StreamDiffusion session timeout:', message.message);
                        this.updateStatus('Session timeout', 'error');
                    } else if (message.status === 'error') {
                        console.error('StreamDiffusion error:', message.message);
                        this.updateStatus('Error: ' + message.message, 'error');
                    }
                } catch (error) {
                    console.error('Error parsing StreamDiffusion message:', error);
                }
            };
            
            this.streamDiffusionWs.onerror = (error) => {
                console.error('StreamDiffusion WebSocket error:', error);
                this.updateStatus('WebSocket error - is StreamDiffusion running?', 'error');
                this.streamDiffusionConnected = false;
            };
            
            this.streamDiffusionWs.onclose = () => {
                console.log('StreamDiffusion WebSocket closed');
                this.streamDiffusionConnected = false;
                this.updateStatus('Disconnected from StreamDiffusion', 'error');
            };
            
            // Return stream URL for display (it's set before connection now)
            return this.streamDiffusionStreamUrl;
            
        } catch (error) {
            console.error('Error creating StreamDiffusion stream:', error);
            this.updateStatus('Failed to connect: ' + error.message, 'error');
            return null;
        }
    }
    
    /**
     * Send frame to StreamDiffusion
     */
    async sendFrameToStreamDiffusion() {
        if (!this.streamDiffusionWs || !this.streamDiffusionConnected || this.streamDiffusionWs.readyState !== WebSocket.OPEN) {
            return;
        }
        
        try {
            // Always send frames to keep connection alive, even when paused
            const blob = this.streamDiffusionLastBlob;
            
            if (!blob || !this.streamDiffusionFrameReady) {
                // If no frame ready, send an empty response to keep connection alive
                this.streamDiffusionWs.send(JSON.stringify({ status: 'next_frame' }));
                this.streamDiffusionWs.send(JSON.stringify({}));
                const emptyBlob = new Blob([], { type: 'image/jpeg' });
                this.streamDiffusionWs.send(emptyBlob);
                return;
            }
            
            // Send the actual frame
            this.streamDiffusionWs.send(JSON.stringify({ status: 'next_frame' }));
            this.streamDiffusionWs.send(JSON.stringify({})); // params are sent separately via updateParameters
            this.streamDiffusionWs.send(blob);
            
            // Mark that we need a new frame
            this.streamDiffusionFrameReady = false;
            
        } catch (error) {
            console.error('Error in sendFrameToStreamDiffusion:', error);
        }
    }
    
    /**
     * Continuously capture frames for StreamDiffusion
     */
    captureFrameForStreamDiffusion() {
        if (!this.streamDiffusionConnected) {
            // Not connected, stop capturing
            return;
        }
        
        // Schedule next capture - always continue even if paused
        requestAnimationFrame(() => this.captureFrameForStreamDiffusion());
        
        // Only capture if we don't have a frame ready (throttling)
        if (this.streamDiffusionFrameReady) {
            return;
        }
        
        // Continue capturing frames even when paused to keep connection alive
        // The renderer is still running, so we can capture frames
        this.renderer.domElement.toBlob((blob) => {
            if (blob && this.streamDiffusionConnected) {
                this.streamDiffusionLastBlob = blob;
                this.streamDiffusionFrameReady = true;
            }
        }, 'image/jpeg', 0.85); // Reduced quality for better performance
    }
    
    /**
     * Update AI parameters
     */
    async updateParameters(customPrompt = null) {
        if (!this.streamDiffusionConnected) {
            this.updateStatus('Not connected to StreamDiffusion', 'error');
            return;
        }
        
        const sdUrl = document.getElementById('streamdiffusionUrl')?.value.trim() || this.streamDiffusionUrl;
        const pipelineParamsText = document.getElementById('pipelineParams').value.trim();
        
        console.log('updateStreamDiffusionParameters called with:', {
            hasCustomParams: !!pipelineParamsText,
            customPrompt: customPrompt
        });
        
        try {
            let pipelineParams = {};
            let promptToSend = customPrompt;
            
            if (pipelineParamsText) {
                try {
                    const rawParams = JSON.parse(pipelineParamsText);
                    console.log('Raw custom parameters:', rawParams);
                    
                    // Extract only the supported parameters for /api/params
                    if (rawParams.guidance_scale !== undefined) {
                        pipelineParams.guidance_scale = parseFloat(rawParams.guidance_scale);
                    }
                    if (rawParams.delta !== undefined) {
                        pipelineParams.delta = parseFloat(rawParams.delta);
                    }
                    if (rawParams.num_inference_steps !== undefined) {
                        pipelineParams.num_inference_steps = parseInt(rawParams.num_inference_steps);
                    }
                    if (rawParams.seed !== undefined) {
                        pipelineParams.seed = parseInt(rawParams.seed);
                    }
                    if (rawParams.t_index_list !== undefined && Array.isArray(rawParams.t_index_list)) {
                        pipelineParams.t_index_list = rawParams.t_index_list.map(v => parseInt(v));
                    }
                    
                    // Also extract prompt if present and no custom prompt provided
                    if (!promptToSend && rawParams.prompt) {
                        promptToSend = rawParams.prompt;
                    }
                    
                    console.log('Filtered StreamDiffusion parameters:', pipelineParams);
                } catch (error) {
                    console.error('Error parsing custom pipeline parameters:', error);
                    this.updateStatus('Invalid JSON in pipeline parameters', 'error');
                    return;
                }
            }
            
            // Update prompts via blending API if we have a prompt
            if (promptToSend) {
                await this.updatePrompt(sdUrl, promptToSend);
            }
            
            // Send params even if empty - this ensures the server knows we're ready
            if (Object.keys(pipelineParams).length === 0 && !promptToSend) {
                console.log('No parameters or prompt to update');
                return;
            }
            
            // Send params update to StreamDiffusion via HTTP API (if we have any)
            if (Object.keys(pipelineParams).length > 0) {
                const response = await fetch(`${sdUrl}/api/params`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify(pipelineParams),
                });
                
                if (!response.ok) {
                    const errorText = await response.text();
                    throw new Error(`HTTP error! status: ${response.status} - ${errorText}`);
                }
                
                const result = await response.json();
                console.log('StreamDiffusion parameters updated:', result);
            }
            
            this.updateStatus('Parameters updated successfully', 'success');
            
        } catch (error) {
            console.error('Error updating StreamDiffusion parameters:', error);
            this.updateStatus('Failed to update parameters: ' + error.message, 'error');
        }
    }
    
    /**
     * Update prompt via blending API
     */
    async updatePrompt(sdUrl, prompt) {
        try {
            const response = await fetch(`${sdUrl}/api/blending`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    prompt_list: [[prompt, 1.0]] // Single prompt with weight 1.0
                }),
            });
            
            if (response.ok) {
                console.log('StreamDiffusion prompt updated:', prompt);
            } else {
                console.warn('Failed to update StreamDiffusion prompt:', await response.text());
            }
        } catch (error) {
            console.error('Error updating StreamDiffusion prompt:', error);
        }
    }
    
    /**
     * Update parameters with delta (for timer-based denoise control)
     */
    async updateParametersWithDelta(delta) {
        if (!this.streamDiffusionConnected) return;
        
        const sdUrl = document.getElementById('streamdiffusionUrl')?.value.trim() || this.streamDiffusionUrl;
        const pipelineParamsText = document.getElementById('pipelineParams').value.trim();
        
        // Start with just delta
        let pipelineParams = { delta: delta };
        
        // If there are custom params, extract only the supported StreamDiffusion parameters
        if (pipelineParamsText) {
            try {
                const rawParams = JSON.parse(pipelineParamsText);
                
                // Extract only supported parameters (excluding delta since we're setting it)
                if (rawParams.guidance_scale !== undefined) {
                    pipelineParams.guidance_scale = parseFloat(rawParams.guidance_scale);
                }
                if (rawParams.num_inference_steps !== undefined) {
                    pipelineParams.num_inference_steps = parseInt(rawParams.num_inference_steps);
                }
                if (rawParams.seed !== undefined) {
                    pipelineParams.seed = parseInt(rawParams.seed);
                }
                if (rawParams.t_index_list !== undefined && Array.isArray(rawParams.t_index_list)) {
                    pipelineParams.t_index_list = rawParams.t_index_list.map(v => parseInt(v));
                }
                
                // Always override delta with the calculated value
                pipelineParams.delta = delta;
            } catch (error) {
                console.error('Error parsing custom pipeline parameters:', error);
                // Continue with just delta if parsing fails
                pipelineParams = { delta: delta };
            }
        }
        
        try {
            const response = await fetch(`${sdUrl}/api/params`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(pipelineParams),
            });
            
            if (response.ok) {
                console.log(`StreamDiffusion delta updated to ${delta.toFixed(2)}`);
            }
        } catch (error) {
            console.error('Error updating StreamDiffusion delta:', error);
        }
    }
    
    /**
     * Disconnect and cleanup
     */
    disconnect() {
        if (this.streamDiffusionWs) {
            this.streamDiffusionWs.close();
            this.streamDiffusionWs = null;
        }
        
        this.streamDiffusionConnected = false;
        this.streamDiffusionUserId = null;
        this.streamDiffusionStreamUrl = null;
        this.streamDiffusionFrameReady = false;
        this.streamDiffusionLastBlob = null;
        
        this.updateStatus('Disconnected from StreamDiffusion', 'warning');
    }
}

