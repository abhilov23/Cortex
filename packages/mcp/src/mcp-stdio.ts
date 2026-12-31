import { createInterface } from "node:readline";
import {
  CORTEX_TOOL_DEFINITIONS,
  CortexToolService,
} from "./tool-service";

export interface JsonRpcRequest {
  jsonrpc: "2.0";
  id?: string | number | null;
  method: string;
  params?: Record<string, unknown>;
}

export interface JsonRpcResponse {
  jsonrpc: "2.0";
  id: string | number | null;
  result?: unknown;
  error?: { code: number; message: string };
}

export async function handleMcpRequest(
  service: CortexToolService,
  request: JsonRpcRequest,
): Promise<JsonRpcResponse | null> {
  const id = request.id ?? null;

  if (request.method === "notifications/initialized") {
    return null;
  }

  if (request.method === "ping") {
    return { jsonrpc: "2.0", id, result: {} };
  }

  if (request.method === "initialize") {
    return {
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: "2024-11-05",
        capabilities: { tools: {} },
        serverInfo: {
          name: "cortex-memory",
          version: "0.1.0",
        },
      },
    };
  }

  if (request.method === "tools/list") {
    return {
      jsonrpc: "2.0",
      id,
      result: { tools: CORTEX_TOOL_DEFINITIONS },
    };
  }

  if (request.method === "tools/call") {
    const params = request.params ?? {};
    const toolName = params.name;
    const args = (params.arguments ?? {}) as Record<string, unknown>;

    if (typeof toolName !== "string") {
      return {
        jsonrpc: "2.0",
        id,
        error: { code: -32602, message: "Missing tool name." },
      };
    }

    try {
      const output = await service.callTool(toolName, args);
      return {
        jsonrpc: "2.0",
        id,
        result: {
          content: [{ type: "text", text: JSON.stringify(output, null, 2) }],
        },
      };
    } catch (error) {
      return {
        jsonrpc: "2.0",
        id,
        result: {
          isError: true,
          content: [
            {
              type: "text",
              text:
                error instanceof Error ? error.message : "Tool execution failed.",
            },
          ],
        },
      };
    }
  }

  return {
    jsonrpc: "2.0",
    id,
    error: { code: -32601, message: `Method not found: ${request.method}` },
  };
}

export function startMcpStdioServer(service: CortexToolService): void {
  const rl = createInterface({ input: process.stdin, crlfDelay: Infinity });

  rl.on("line", (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;

    void (async () => {
      try {
        const req = JSON.parse(trimmed) as JsonRpcRequest;
        const resp = await handleMcpRequest(service, req);
        if (resp) {
          process.stdout.write(`${JSON.stringify(resp)}\n`);
        }
      } catch (error) {
        const errResp: JsonRpcResponse = {
          jsonrpc: "2.0",
          id: null,
          error: {
            code: -32700,
            message:
              error instanceof Error ? error.message : "Invalid JSON-RPC input.",
          },
        };
        process.stdout.write(`${JSON.stringify(errResp)}\n`);
      }
    })();
  });
}
