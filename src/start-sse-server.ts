#!/usr/bin/env node
/**
 * SSE server implementation using proper MCP SDK patterns
 */

import { SSEServerTransport } from '@modelcontextprotocol/sdk/server/sse.js';
import { server } from './server.js';
import express from 'express';
import { Request, Response } from 'express';

const DEFAULT_PORT = 3000;

export async function runSseServer(port: number = DEFAULT_PORT): Promise<void> {
  return new Promise((resolve, reject) => {
    const app = express();
    
    const allowedOrigins = process.env.MCP_ALLOWED_ORIGINS
      ? process.env.MCP_ALLOWED_ORIGINS.split(',').map(o => o.trim())
      : null;

    app.use((req: Request, res: Response, next) => {
      const origin = req.headers.origin;
      if (allowedOrigins) {
        if (origin && allowedOrigins.includes(origin)) {
          res.header('Access-Control-Allow-Origin', origin);
          res.header('Vary', 'Origin');
        }
      } else {
        // Default to localhost only when no origins configured
        if (origin && (origin.startsWith('http://localhost') || origin.startsWith('http://127.0.0.1'))) {
          res.header('Access-Control-Allow-Origin', origin);
          res.header('Vary', 'Origin');
        }
      }
      res.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.header('Access-Control-Allow-Headers', 'Content-Type, Accept');
      
      if (req.method === 'OPTIONS') {
        res.status(200).end();
        return;
      }
      
      next();
    });

    const sessions = new Map<string, SSEServerTransport>();

    app.use(express.json());

    app.get('/sse', async (req: Request, res: Response) => {
      try {
        const transport = new SSEServerTransport('/sse', res);
        
        await server.connect(transport);
        
        sessions.set(transport.sessionId, transport);
        
        res.on('close', () => {
          sessions.delete(transport.sessionId);
          transport.close();
        });
        
      } catch (error) {
        console.error('Error setting up SSE connection:', error);
        if (!res.headersSent) {
          res.status(500).json({
            error: 'Failed to establish SSE connection'
          });
        }
      }
    });
    
    app.post('/sse', async (req: Request, res: Response) => {
      try {
        const sessionId = req.query.sessionId as string;
        if (!sessionId) {
          res.status(400).json({ error: 'Missing sessionId parameter' });
          return;
        }

        const transport = sessions.get(sessionId);
        if (!transport) {
          res.status(404).json({ error: 'Session not found' });
          return;
        }

        await transport.handlePostMessage(req, res, req.body);
        
      } catch (error) {
        console.error('Error handling POST message:', error);
        if (!res.headersSent) {
          res.status(500).json({
            error: 'Failed to handle message'
          });
        }
      }
    });

    const httpServer = app.listen(port, () => {
      console.log(`MCP SSE Server listening on port ${port}`);
      console.log(`SSE endpoint available at: http://localhost:${port}/sse`);
    });

    httpServer.on('error', (err) => {
      console.error(`SSE Server failed to start: ${err.message}`);
      reject(err);
    });
  });
}

async function main() {
  const args = process.argv.slice(2);
  let port = DEFAULT_PORT;
  
  const portArgIndex = args.indexOf('--port');
  if (portArgIndex !== -1 && portArgIndex + 1 < args.length) {
    const portArg = parseInt(args[portArgIndex + 1], 10);
    if (!isNaN(portArg)) {
      port = portArg;
    }
  }

  try {
    await runSseServer(port);
  } catch (error) {
    console.error('Failed to start SSE server:', error);
    process.exit(1);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}
