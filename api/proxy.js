// Vercel Edge Function for Daydream API proxy
// Place this file in: /api/proxy.js

export const config = {
    runtime: 'edge',
};

export default async function handler(req) {
    // Enable CORS
    const headers = {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
        'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS',
        'Content-Type': 'application/json'
    };

    // Handle OPTIONS preflight request
    if (req.method === 'OPTIONS') {
        return new Response(null, { status: 200, headers });
    }

    try {
        const url = new URL(req.url);
        const path = url.pathname.replace('/api/proxy', '');
        const authorization = req.headers.get('authorization');

        if (!authorization) {
            return new Response(
                JSON.stringify({ error: 'Authorization header required' }),
                { status: 401, headers }
            );
        }

        // Determine the Daydream API endpoint
        let daydreamUrl = '';
        if (path === '/streams' && req.method === 'POST') {
            daydreamUrl = 'https://api.daydream.live/v1/streams';
        } else if (path.match(/\/streams\/(.+)\/prompts/) && req.method === 'POST') {
            const streamId = path.match(/\/streams\/(.+)\/prompts/)[1];
            daydreamUrl = `https://api.daydream.live/beta/streams/${streamId}/prompts`;
        } else if (path.match(/\/streams\/(.+)/) && req.method === 'PATCH') {
            const streamId = path.match(/\/streams\/(.+)/)[1];
            daydreamUrl = `https://api.daydream.live/v1/streams/${streamId}`;
        } else {
            return new Response(
                JSON.stringify({ error: 'Endpoint not found' }),
                { status: 404, headers }
            );
        }

        const body = req.method !== 'GET' ? await req.json() : undefined;

        const response = await fetch(daydreamUrl, {
            method: req.method,
            headers: {
                'Content-Type': 'application/json',
                'Authorization': authorization,
            },
            body: body ? JSON.stringify(body) : undefined,
        });

        const data = await response.json();

        return new Response(JSON.stringify(data), {
            status: response.status,
            headers
        });

    } catch (error) {
        return new Response(
            JSON.stringify({ error: error.message }),
            { status: 500, headers }
        );
    }
}

