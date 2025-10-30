// Configuration for Dreamrooms
// Switch between development and production API endpoints

const isDevelopment = window.location.hostname === 'localhost' || 
                      window.location.hostname === '127.0.0.1';

export const config = {
    // API Proxy URL
    PROXY_URL: isDevelopment 
        ? 'http://localhost:3001/api'
        : 'https://dreamrooms.live/api', // Temp (Undeployed)
    
    // Environment
    isDevelopment,
    isProduction: !isDevelopment,
    
    // Debug mode
    debug: isDevelopment,
};

// Log configuration on load (only in development)
if (config.debug) {
    console.log('🔧 Dreamrooms Config:', config);
    console.log('📡 API Proxy:', config.PROXY_URL);
}

