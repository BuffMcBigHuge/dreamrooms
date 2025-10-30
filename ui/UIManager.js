/**
 * UIManager - Manages all UI-related functionality
 * Handles toasts, transitions, status updates, and canvas display
 */
export class UIManager {
    constructor(renderer) {
        this.renderer = renderer;
        this.originalCanvas = null;
        this.originalCtx = null;
        this.aiOutputVisible = false;
    }
    
    /**
     * Setup original canvas for display
     */
    setupOriginalCanvas() {
        this.originalCanvas = document.getElementById('originalCanvas');
        this.originalCtx = this.originalCanvas.getContext('2d');
        // Set canvas resolution (will be scaled by CSS)
        this.originalCanvas.width = 400;
        this.originalCanvas.height = 300;
    }
    
    /**
     * Show toast notification
     */
    showToast(message) {
        const toastContainer = document.getElementById('toast-container');
        const toast = document.createElement('div');
        toast.className = 'toast';
        toast.textContent = message;
        toastContainer.appendChild(toast);
        
        setTimeout(() => {
            toast.remove();
        }, 3000);
    }
    
    /**
     * Show center toast (larger, more prominent)
     */
    showCenterToast(message) {
        const toast = document.createElement('div');
        toast.className = 'center-toast';
        toast.textContent = message;
        document.body.appendChild(toast);
        
        setTimeout(() => {
            toast.remove();
        }, 4000);
    }
    
    /**
     * Show transition overlay with message
     */
    async showTransition(message) {
        const overlay = document.getElementById('transition-overlay');
        const text = document.getElementById('transition-text');
        
        text.textContent = message;
        overlay.classList.add('show');
        
        // Fade in
        await this.fadeElement(overlay, 0, 1, 500);
        
        // Show text
        await this.fadeElement(text, 0, 1, 500);
        
        // Hold for dramatic effect
        await this.delay(1500);
        
        // Fade out text
        await this.fadeElement(text, 1, 0, 500);
        
        // Fade out overlay
        await this.fadeElement(overlay, 1, 0, 500);
        
        overlay.classList.remove('show');
    }
    
    /**
     * Fade element opacity
     */
    fadeElement(element, startOpacity, endOpacity, duration) {
        return new Promise((resolve) => {
            const startTime = performance.now();
            const animate = (currentTime) => {
                const elapsed = currentTime - startTime;
                const progress = Math.min(elapsed / duration, 1);
                element.style.opacity = startOpacity + (endOpacity - startOpacity) * progress;
                
                if (progress < 1) {
                    requestAnimationFrame(animate);
                } else {
                    resolve();
                }
            };
            requestAnimationFrame(animate);
        });
    }
    
    /**
     * Simple delay utility
     */
    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
    
    /**
     * Update stream status display
     */
    updateStreamStatus(message, type) {
        const statusEl = document.getElementById('streamStatus');
        statusEl.textContent = message;
        statusEl.className = `status ${type}`;
        statusEl.style.background = type === 'success' ? 'rgba(76, 175, 80, 0.2)' : 
                                   type === 'error' ? 'rgba(244, 67, 54, 0.2)' : 
                                   type === 'warning' ? 'rgba(255, 152, 0, 0.2)' : 
                                   'rgba(255,255,255,0.1)';
        
        // Also update pause menu status
        const pauseStatusEl = document.getElementById('pause-streamStatus');
        if (pauseStatusEl) {
            pauseStatusEl.textContent = message;
            pauseStatusEl.style.background = statusEl.style.background;
        }
    }
    
    /**
     * Update timer display
     */
    updateTimerDisplay(timeRemaining) {
        const timerValue = document.getElementById('timer-value');
        const seconds = Math.ceil(timeRemaining);
        timerValue.textContent = seconds;
        
        // Change color based on time remaining
        const timerDisplay = document.getElementById('timer-display');
        if (seconds <= 5) {
            timerDisplay.style.color = '#ff0000';
            timerDisplay.style.borderColor = 'rgba(255, 0, 0, 0.5)';
        } else if (seconds <= 10) {
            timerDisplay.style.color = '#ff9900';
            timerDisplay.style.borderColor = 'rgba(255, 153, 0, 0.5)';
        } else {
            timerDisplay.style.color = '#ffffff';
            timerDisplay.style.borderColor = 'rgba(255, 255, 255, 0.2)';
        }
    }
    
    /**
     * Update vignette overlay
     */
    updateVignette(timeRemaining) {
        if (timeRemaining <= 5) {
            // Scale from 0 to 1 as time goes from 5 to 0
            const vignetteStrength = 1 - (timeRemaining / 5);
            document.getElementById('vignette-overlay').style.opacity = vignetteStrength.toString();
        } else {
            document.getElementById('vignette-overlay').style.opacity = '0';
        }
    }
    
    /**
     * Copy main canvas to original canvas
     */
    copyCanvasToOriginal() {
        if (this.originalCtx && this.renderer.domElement) {
            try {
                // Use toDataURL to get image data from WebGL canvas
                const imageData = this.renderer.domElement.toDataURL();
                const img = new Image();
                img.onload = () => {
                    this.originalCtx.drawImage(img, 0, 0, this.originalCanvas.width, this.originalCanvas.height);
                };
                img.src = imageData;
            } catch (error) {
                // Fallback: try direct drawImage
                try {
                    this.originalCtx.drawImage(this.renderer.domElement, 0, 0, this.originalCanvas.width, this.originalCanvas.height);
                } catch (e) {
                    // If both fail, skip this frame
                }
            }
        }
    }
    
    /**
     * Show AI output in main canvas area
     */
    showAIOutputInMainCanvas(playbackUrl) {
        const canvasContainer = document.getElementById('canvas-container');
        const originalCanvas = this.renderer.domElement;
        
        // Keep the original Three.js canvas visible (don't hide it!)
        // The AI output will overlay on top with transparency
        
        // Check if this is a StreamDiffusion or Daydream stream
        const isStreamDiffusion = playbackUrl.includes('/api/stream/');
        
        if (isStreamDiffusion) {
            // For StreamDiffusion: Create an img element for MJPEG stream
            let aiImage = document.getElementById('mainAIOutput');
            
            // Remove iframe if it exists (from previous Daydream session)
            const existingIframe = document.getElementById('mainAIOutput');
            if (existingIframe && existingIframe.tagName === 'IFRAME') {
                console.log('Removing existing iframe for StreamDiffusion');
                existingIframe.remove();
                aiImage = null;
            }
            
            if (!aiImage) {
                console.log('Creating new img element for StreamDiffusion output');
                aiImage = document.createElement('img');
                aiImage.id = 'mainAIOutput';
                aiImage.style.position = 'absolute';
                aiImage.style.top = '0';
                aiImage.style.left = '0';
                aiImage.style.width = '100%';
                aiImage.style.height = '100%';
                aiImage.style.objectFit = 'cover'; // Stretch to fill entire canvas
                aiImage.style.zIndex = '10';
                aiImage.style.opacity = '0.98'; // 80% opacity = 20% transparency
                aiImage.style.mixBlendMode = 'normal'; // Normal blending
                aiImage.style.pointerEvents = 'none'; // Let clicks pass through to canvas below
                canvasContainer.appendChild(aiImage);
                console.log('Image element created and added to canvas container (full stretch)');
            } else {
                console.log('Reusing existing img element for StreamDiffusion');
                // Update existing image to have transparency and stretch
                aiImage.style.position = 'absolute';
                aiImage.style.top = '0';
                aiImage.style.left = '0';
                aiImage.style.width = '100%';
                aiImage.style.height = '100%';
                aiImage.style.objectFit = 'cover';
                aiImage.style.opacity = '0.8';
                aiImage.style.mixBlendMode = 'normal';
            }
            
            console.log('Setting StreamDiffusion image source to:', playbackUrl);
            aiImage.src = playbackUrl;
            
            // Add load and error handlers for debugging
            aiImage.onload = () => {
                console.log('✅ StreamDiffusion image loaded successfully');
            };
            aiImage.onerror = (error) => {
                console.error('❌ StreamDiffusion image failed to load:', error);
                console.error('Image src was:', aiImage.src);
            };            
        } else {
            // For Daydream: Use iframe for full-screen experience with transparency
            let aiIframe = document.getElementById('mainAIOutput');
            
            // Remove img if it exists (from previous StreamDiffusion session)
            const existingImage = document.getElementById('mainAIOutput');
            if (existingImage && existingImage.tagName === 'IMG') {
                existingImage.remove();
                aiIframe = null;
            }
            
            if (!aiIframe) {
                aiIframe = document.createElement('iframe');
                aiIframe.id = 'mainAIOutput';
                aiIframe.style.width = '100%';
                aiIframe.style.height = '100%';
                aiIframe.style.border = 'none';
                aiIframe.style.position = 'absolute';
                aiIframe.style.top = '0';
                aiIframe.style.left = '0';
                aiIframe.style.zIndex = '10';
                aiIframe.style.opacity = '0.8'; // 80% opacity = 20% transparency
                aiIframe.style.pointerEvents = 'none'; // Let clicks pass through to canvas below
                canvasContainer.appendChild(aiIframe);
            } else {
                // Update existing iframe to have transparency
                aiIframe.style.opacity = '0.8';
            }
            
            aiIframe.src = playbackUrl;
            console.log('Daydream output displayed as overlay with 20% transparency:', playbackUrl);
        }
        
        this.aiOutputVisible = true;
        
        // We no longer need the original canvas overlay since we're keeping the Three.js canvas visible
        // But we can still show it for debugging purposes if desired
        // const originalOverlay = document.getElementById('original-canvas-overlay');
        // if (originalOverlay) {
        //     originalOverlay.classList.add('show');
        // }
    }
    
    /**
     * Set AI output opacity (transparency)
     * @param {number} opacity - Value between 0 (fully transparent) and 1 (fully opaque)
     */
    setAIOutputOpacity(opacity) {
        const aiOutput = document.getElementById('mainAIOutput');
        if (aiOutput) {
            aiOutput.style.opacity = opacity.toString();
            console.log(`AI output opacity set to ${opacity} (${(1 - opacity) * 100}% transparency)`);
        }
    }
    
    /**
     * Set AI output display mode
     * @param {string} mode - 'cover' (stretch to fill), 'contain' (preserve aspect ratio), or 'fill' (stretch without ratio)
     */
    setAIOutputDisplayMode(mode = 'cover') {
        const aiOutput = document.getElementById('mainAIOutput');
        if (aiOutput) {
            if (mode === 'cover') {
                // Stretch to fill entire canvas (perfect alignment)
                aiOutput.style.position = 'absolute';
                aiOutput.style.top = '0';
                aiOutput.style.left = '0';
                aiOutput.style.width = '100%';
                aiOutput.style.height = '100%';
                aiOutput.style.objectFit = 'cover';
                aiOutput.style.transform = 'none';
                console.log('AI output set to COVER mode (stretch to fill, perfect alignment)');
            } else if (mode === 'contain') {
                // Preserve aspect ratio, centered
                aiOutput.style.position = 'absolute';
                aiOutput.style.top = '50%';
                aiOutput.style.left = '50%';
                aiOutput.style.width = 'auto';
                aiOutput.style.height = 'auto';
                aiOutput.style.maxWidth = '100%';
                aiOutput.style.maxHeight = '100%';
                aiOutput.style.objectFit = 'contain';
                aiOutput.style.transform = 'translate(-50%, -50%)';
                console.log('AI output set to CONTAIN mode (preserve aspect ratio)');
            } else if (mode === 'fill') {
                // Stretch without preserving aspect ratio
                aiOutput.style.position = 'absolute';
                aiOutput.style.top = '0';
                aiOutput.style.left = '0';
                aiOutput.style.width = '100%';
                aiOutput.style.height = '100%';
                aiOutput.style.objectFit = 'fill';
                aiOutput.style.transform = 'none';
                console.log('AI output set to FILL mode (stretch without aspect ratio)');
            }
        }
    }
    
    /**
     * Start copying main canvas to original canvas panel
     */
    startCanvasCopying() {
        let lastCopyTime = 0;
        const copyCanvas = () => {
            if (this.aiOutputVisible) {
                const now = performance.now();
                // Copy every 100ms to avoid performance issues
                if (now - lastCopyTime > 100) {
                    this.copyCanvasToOriginal();
                    lastCopyTime = now;
                }
                requestAnimationFrame(copyCanvas);
            }
        };
        copyCanvas();
    }
    
    /**
     * Update environment info display
     */
    updateEnvironmentInfo(spzData) {
        // Update UI with environment info (in settings panel and pause menu)
        document.getElementById('settings-env-name').textContent = spzData.name || 'Unnamed';
        document.getElementById('settings-env-author').textContent = spzData.author || 'Unknown';
        document.getElementById('settings-env-rooms').textContent = spzData.rooms.length;
        
        const pauseEnvName = document.getElementById('pause-env-name');
        const pauseEnvAuthor = document.getElementById('pause-env-author');
        const pauseEnvRooms = document.getElementById('pause-env-rooms');
        if (pauseEnvName) pauseEnvName.textContent = spzData.name || 'Unnamed';
        if (pauseEnvAuthor) pauseEnvAuthor.textContent = spzData.author || 'Unknown';
        if (pauseEnvRooms) pauseEnvRooms.textContent = spzData.rooms.length;
    }
    
    /**
     * Update room counter
     */
    updateRoomCounter(roomsVisited) {
        document.getElementById('settings-room-number').textContent = roomsVisited;
        const pauseRoomNumber = document.getElementById('pause-room-number');
        if (pauseRoomNumber) pauseRoomNumber.textContent = roomsVisited;
    }
    
    /**
     * Update performance stats
     */
    updateStats(fps, renderInfo) {
        // Update stats in settings panel
        document.getElementById('settings-fps').textContent = fps;
        document.getElementById('settings-calls').textContent = renderInfo.render.calls;
        document.getElementById('settings-triangles').textContent = renderInfo.render.triangles;
        
        // Update stats in pause menu
        const pauseFps = document.getElementById('pause-fps');
        const pauseCalls = document.getElementById('pause-calls');
        const pauseTriangles = document.getElementById('pause-triangles');
        if (pauseFps) pauseFps.textContent = fps;
        if (pauseCalls) pauseCalls.textContent = renderInfo.render.calls;
        if (pauseTriangles) pauseTriangles.textContent = renderInfo.render.triangles;
        
        // Also update old stats div if visible
        const statsDiv = document.getElementById('stats');
        if (statsDiv && statsDiv.style.display !== 'none') {
            statsDiv.innerHTML = `
                FPS: ${fps}<br>
                Draw Calls: ${renderInfo.render.calls}<br>
                Triangles: ${renderInfo.render.triangles}<br>
                Geometries: ${renderInfo.memory.geometries}<br>
                Textures: ${renderInfo.memory.textures}
            `;
        }
    }
}

