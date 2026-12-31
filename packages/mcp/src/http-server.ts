import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import {
  CORTEX_TOOL_DEFINITIONS,
  CortexToolService,
} from "./tool-service";

export function buildOpenApiSpec(baseUrl: string): Record<string, unknown> {
  const paths: Record<string, unknown> = {
    "/health": {
      get: {
        operationId: "healthCheck",
        summary: "Health check for Cortex Memory server",
        responses: {
          "200": { description: "Server is healthy" },
        },
      },
    },
  };

  for (const tool of CORTEX_TOOL_DEFINITIONS) {
    paths[`/tools/${tool.name}`] = {
      post: {
        operationId: tool.name,
        summary: tool.description,
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: tool.inputSchema,
            },
          },
        },
        responses: {
          "200": {
            description: "Structured Cortex result including traces",
            content: {
              "application/json": {
                schema: { type: "object" },
              },
            },
          },
          "400": { description: "Invalid request or tool error" },
        },
      },
    };
  }

  return {
    openapi: "3.1.0",
    info: {
      title: "Cortex Memory API",
      version: "0.1.0",
      description:
        "Observable memory and context runtime API for ChatGPT Actions, Claude, Antigravity, and HTTP agents.",
    },
    servers: [{ url: baseUrl }],
    paths,
  };
}

async function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const text = Buffer.concat(chunks).toString("utf8").trim();
  if (!text) return {};
  return JSON.parse(text) as Record<string, unknown>;
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "access-control-allow-origin": "*",
    "access-control-allow-methods": "GET,POST,OPTIONS",
    "access-control-allow-headers": "content-type,authorization",
  });
  res.end(JSON.stringify(body));
}

export function createCortexHttpServer(
  service: CortexToolService,
  options: { baseUrl?: string; apiKey?: string } = {},
) {
  return createServer((req, res) => {
    void (async () => {
      if (req.method === "OPTIONS") {
        res.writeHead(204, {
          "access-control-allow-origin": "*",
          "access-control-allow-methods": "GET,POST,OPTIONS",
          "access-control-allow-headers": "content-type,authorization",
        });
        res.end();
        return;
      }

      const url = new URL(req.url ?? "/", options.baseUrl ?? "http://localhost:3333");

      if (req.method === "GET" && url.pathname === "/health") {
        sendJson(res, 200, { ok: true, server: "cortex-memory", version: "0.1.0" });
        return;
      }

      if (req.method === "GET" && url.pathname === "/openapi.json") {
        sendJson(
          res,
          200,
          buildOpenApiSpec(options.baseUrl ?? `http://${req.headers.host ?? "localhost:3333"}`),
        );
        return;
      }

      if (options.apiKey) {
        const auth = req.headers.authorization;
        if (auth !== `Bearer ${options.apiKey}`) {
          sendJson(res, 401, { error: "Unauthorized" });
          return;
        }
      }

      if (req.method === "POST" && url.pathname.startsWith("/tools/")) {
        const toolName = url.pathname.slice("/tools/".length);
        try {
          const body = await readJsonBody(req);
          const output = await service.callTool(toolName, body);
          sendJson(res, 200, output);
        } catch (error) {
          sendJson(res, 400, {
            error: error instanceof Error ? error.message : "Tool call failed.",
          });
        }
        return;
      }

      sendJson(res, 404, { error: `Route not found: ${url.pathname}` });
    })();
  });
}
