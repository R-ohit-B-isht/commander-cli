import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import express from "express";
import { Request, Response } from "express";
import { server } from './server.js';

export async function runHttpServer(port: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const app = express();
    app.use(express.json());

    app.post('/', async (req: Request, res: Response) => {
      try {
        const transport: StreamableHTTPServerTransport = new StreamableHTTPServerTransport({
          sessionIdGenerator: undefined,
        });
        res.on('close', () => {
          transport.close();
          server.close();
        });
        await server.connect(transport);
        await transport.handleRequest(req, res, req.body);
      } catch (error) {
        console.error('Error handling MCP request:', error);
        if (!res.headersSent) {
          res.status(500).json({
            jsonrpc: '2.0',
            error: {
              code: -32603,
              message: 'Internal server error',
            },
            id: null,
          });
        }
      }
    });

    const httpServerInstance = app.listen(port, () => {
      console.log(`MCP Stateless Streamable HTTP Server listening on port ${port}`);
    });

    httpServerInstance.on('error', (err) => {
      console.error(`HTTP Server failed to start or encountered an error: ${err.message}`);
      reject(err);
    });
  });
}
