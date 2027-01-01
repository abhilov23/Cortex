import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { buildOpenApiSpec, createCortexHttpServer } from "../http-server";
import { handleMcpRequest } from "../mcp-stdio";
import { CORTEX_TOOL_DEFINITIONS, CortexToolService } from "../tool-service";

const tempDirs: string[] = [];

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe("@abhilov/cortex-mcp server and plugins", () => {
  it("handles MCP initialize, tools/list, and remember/recall/context/diagnose/forget calls with persistence", async () => {
    const dir = mkdtempSync(join(tmpdir(), "cortex-mcp-"));
    tempDirs.push(dir);
    const dataPath = join(dir, "memories.json");
    const tracePath = join(dir, "traces.json");

    const service = new CortexToolService({ dataPath, tracePath });

    const init = await handleMcpRequest(service, {
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
    });
    expect(init?.result).toMatchObject({
      serverInfo: { name: "cortex-memory" },
    });

    const list = await handleMcpRequest(service, {
      jsonrpc: "2.0",
      id: 2,
      method: "tools/list",
    });
    expect(
      (list?.result as { tools: unknown[] }).tools,
    ).toHaveLength(CORTEX_TOOL_DEFINITIONS.length);

    const rememberResp = await handleMcpRequest(service, {
      jsonrpc: "2.0",
      id: 3,
      method: "tools/call",
      params: {
        name: "cortex_remember",
        arguments: {
          content: "I use TypeScript for backend APIs.",
          organizationId: "org_acme",
          applicationId: "app_dev",
          userId: "u1",
        },
      },
    });
    const remembered = JSON.parse(
      (rememberResp?.result as { content: Array<{ text: string }> }).content[0]!
        .text,
    ) as { memories: Array<{ id: string }> };
    expect(remembered.memories).toHaveLength(1);
    const memId = remembered.memories[0]!.id;

    // Reload from disk to confirm memory AND trace persistence across restarts
    const reloaded = new CortexToolService({ dataPath, tracePath });
    const otherOrg = (await reloaded.callTool("cortex_list_memories", {
      organizationId: "org_other",
      applicationId: "app_dev",
      userId: "u1",
    })) as { count: number };
    expect(otherOrg.count).toBe(0);

    const hist = (await reloaded.callTool("cortex_memory_history", {
      memoryId: memId,
    })) as { count: number; history: Array<{ event: string }> };
    expect(hist.count).toBeGreaterThanOrEqual(1);
    expect(hist.history[0]?.event).toBe("created");

    const atSnap = (await reloaded.callTool("cortex_memory_at", {
      memoryId: memId,
      timestamp: new Date().toISOString(),
    })) as { content: string | null; status: string | null };
    expect(atSnap.content).toContain("TypeScript");
    expect(atSnap.status).toBe("active");

    const replay = (await reloaded.callTool("cortex_replay", {
      query: "server language",
      organizationId: "org_acme",
      applicationId: "app_dev",
      userId: "u1",
      original: { search: "hybrid", ranking: "rrf", retrieval: "topk" },
      replay: { search: "bm25", ranking: "weighted", retrieval: "mmr", lambda: 0.6 },
    })) as { mutatedProduction: boolean };
    expect(replay.mutatedProduction).toBe(false);

    const bench = (await reloaded.callTool("cortex_eval_compare", {
      pipelines: ["bm25", "hybrid"],
    })) as { rows: unknown[] };
    expect(bench.rows).toHaveLength(2);

    const opt = (await reloaded.callTool("cortex_optimize", {
      objective: { recall: "maximize", latency: "<50ms", contextTokens: "<3000" },
    })) as { evaluatedCount: number };
    expect(opt.evaluatedCount).toBe(16);

    const persistedTraces = (await reloaded.callTool("cortex_get_traces", {
      userId: "u1",
      limit: 20,
    })) as { count: number; traces: Array<{ kind: string }> };
    expect(persistedTraces.count).toBeGreaterThanOrEqual(2);
    expect(persistedTraces.traces.some((t) => t.kind === "formation")).toBe(true);
    const recallResp = await handleMcpRequest(reloaded, {
      jsonrpc: "2.0",
      id: 4,
      method: "tools/call",
      params: {
        name: "cortex_recall",
        arguments: {
          query: "server language",
          organizationId: "org_acme",
          applicationId: "app_dev",
          userId: "u1",
          limit: 3,
        },
      },
    });
    const recalled = JSON.parse(
      (recallResp?.result as { content: Array<{ text: string }> }).content[0]!
        .text,
    ) as { memories: Array<{ id: string }> };
    expect(recalled.memories[0]?.id).toBe(memId);

    const diag = (await reloaded.callTool("cortex_diagnose", {
      query: "server language",
      expectedTerm: "TypeScript",
      userId: "u1",
    })) as { failedStage: string };
    expect(diag.failedStage).toBe("none");

    const forgot = (await reloaded.callTool("cortex_forget", {
      memoryId: memId,
    })) as { deleted: boolean };
    expect(forgot.deleted).toBe(true);
  });

  it("serves OpenAPI 3.1 spec and authenticated HTTP tool routes", async () => {
    const spec = buildOpenApiSpec("http://localhost:3333");
    expect(spec.openapi).toBe("3.1.0");
    expect(Object.keys(spec.paths as Record<string, unknown>)).toContain(
      "/tools/cortex_remember",
    );

    const service = new CortexToolService();
    const server = createCortexHttpServer(service, { apiKey: "secret-123" });
    await new Promise<void>((resolve) => server.listen(0, resolve));

    try {
      const addr = server.address() as { port: number };
      const base = `http://127.0.0.1:${addr.port}`;

      const unauth = await fetch(`${base}/tools/cortex_remember`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ content: "I prefer pnpm.", userId: "u1" }),
      });
      expect(unauth.status).toBe(401);

      const ok = await fetch(`${base}/tools/cortex_remember`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: "Bearer secret-123",
        },
        body: JSON.stringify({ content: "I prefer pnpm.", userId: "u1" }),
      });
      expect(ok.status).toBe(200);
      const data = (await ok.json()) as { memories: Array<{ content: string }> };
      expect(data.memories).toHaveLength(1);
    } finally {
      await new Promise<void>((resolve, reject) =>
        server.close((err) => (err ? reject(err) : resolve())),
      );
    }
  });
});
