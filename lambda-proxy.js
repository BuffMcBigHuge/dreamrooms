// AWS Lambda handler for Daydream API proxy
// Deploy this to AWS Lambda and set up API Gateway

import fetch from 'node-fetch';

export const handler = async (event) => {
    // Enable CORS
    const headers = {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
        'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS',
        'Content-Type': 'application/json'
    };

    // Handle OPTIONS preflight request
    if (event.httpMethod === 'OPTIONS') {
        return {
            statusCode: 200,
            headers,
            body: ''
        };
    }

    try {
        const path = event.path;
        const method = event.httpMethod;
        const body = event.body ? JSON.parse(event.body) : null;
        const authorization = event.headers.Authorization || event.headers.authorization;

        if (!authorization) {
            return {
                statusCode: 401,
                headers,
                body: JSON.stringify({ error: 'Authorization header required' })
            };
        }

        let daydreamUrl = '';
        
        // Route to appropriate Daydream endpoint
        if (path === '/api/streams' && method === 'POST') {
            daydreamUrl = 'https://api.daydream.live/v1/streams';
        } else if (path.match(/\/api\/streams\/(.+)\/prompts/) && method === 'POST') {
            const streamId = path.match(/\/api\/streams\/(.+)\/prompts/)[1];
            daydreamUrl = `https://api.daydream.live/beta/streams/${streamId}/prompts`;
        } else if (path.match(/\/api\/streams\/(.+)/) && method === 'PATCH') {
            const streamId = path.match(/\/api\/streams\/(.+)/)[1];
            daydreamUrl = `https://api.daydream.live/v1/streams/${streamId}`;
        } else {
            return {
                statusCode: 404,
                headers,
                body: JSON.stringify({ error: 'Endpoint not found' })
            };
        }

        console.log(`Proxying ${method} to ${daydreamUrl}`);

        const response = await fetch(daydreamUrl, {
            method,
            headers: {
                'Content-Type': 'application/json',
                'Authorization': authorization,
            },
            body: body ? JSON.stringify(body) : undefined,
        });

        const data = await response.json();

        return {
            statusCode: response.status,
            headers,
            body: JSON.stringify(data)
        };

    } catch (error) {
        console.error('Proxy error:', error);
        return {
            statusCode: 500,
            headers,
            body: JSON.stringify({ error: error.message })
        };
    }
};

