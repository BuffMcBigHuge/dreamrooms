import express from 'express';
import cors from 'cors';

const app = express();
const PORT = 3001;

app.use(cors());
app.use(express.json());

// Proxy endpoint for Daydream API
app.post('/api/streams', async (req, res) => {
    try {
        const apiKey = req.headers.authorization;
        
        if (!apiKey) {
            return res.status(401).json({ error: 'Authorization header required' });
        }

        console.log('Proxying request to Daydream API...');
        console.log('Body:', JSON.stringify(req.body, null, 2));

        const response = await fetch('https://api.daydream.live/v1/streams', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': apiKey,
            },
            body: JSON.stringify(req.body),
        });

        const data = await response.json();
        
        if (!response.ok) {
            console.error('Daydream API error:', data);
            return res.status(response.status).json(data);
        }

        console.log('Stream created successfully:', data.id);
        res.json(data);
    } catch (error) {
        console.error('Proxy error:', error);
        res.status(500).json({ error: error.message });
    }
});

// Proxy endpoint for updating stream parameters
app.patch('/api/streams/:streamId', async (req, res) => {
    try {
        const { streamId } = req.params;
        const apiKey = req.headers.authorization;
        
        if (!apiKey) {
            return res.status(401).json({ error: 'Authorization header required' });
        }

        console.log(`Proxying PATCH request to Daydream API for stream ${streamId}...`);
        console.log('Body:', JSON.stringify(req.body, null, 2));

        const response = await fetch(`https://api.daydream.live/v1/streams/${streamId}`, {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': apiKey,
            },
            body: JSON.stringify(req.body),
        });

        const data = await response.json();
        
        if (!response.ok) {
            console.error('Daydream API error:', data);
            return res.status(response.status).json(data);
        }

        console.log('Stream updated successfully');
        res.json(data);
    } catch (error) {
        console.error('Proxy error:', error);
        res.status(500).json({ error: error.message });
    }
});

// Proxy endpoint for submitting prompts
app.post('/api/streams/:streamId/prompts', async (req, res) => {
    try {
        const { streamId } = req.params;
        const apiKey = req.headers.authorization;
        
        if (!apiKey) {
            return res.status(401).json({ error: 'Authorization header required' });
        }

        console.log(`Proxying prompt submission to Daydream API for stream ${streamId}...`);
        console.log('Body:', JSON.stringify(req.body, null, 2));

        const response = await fetch(`https://api.daydream.live/beta/streams/${streamId}/prompts`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': apiKey,
            },
            body: JSON.stringify(req.body),
        });

        const data = await response.json();
        
        if (!response.ok) {
            console.error('Daydream API error:', data);
            return res.status(response.status).json(data);
        }

        console.log('Prompt submitted successfully');
        res.json(data);
    } catch (error) {
        console.error('Proxy error:', error);
        res.status(500).json({ error: error.message });
    }
});

app.listen(PORT, () => {
    console.log(`🚀 CORS Proxy server running on http://localhost:${PORT}`);
    console.log(`   Forwarding to: https://api.daydream.live`);
});

