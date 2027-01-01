import { statSync } from "node:fs";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type {
  MemoryScope,
  MemoryStatus,
  MemoryType,
  RetrievalStrategy,
  TraceRecordKind,
} from "@abhilov/cortex-core";
import type { ConflictResolutionMode } from "@abhilov/cortex-memory";
import { StudioService } from "./studio-service";
import { renderStudioHtml } from "./ui-template";

const MAX_BODY_BYTES = 2 * 1024 * 1024;

export interface StudioServerOptions {
  host?: string;
  port?: number;
}

class BadRequestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BadRequestError";
  }
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "x-content-type-options": "nosniff",
    "cache-control": "no-store",
  });
  res.end(payload);
}

function sendHtml(res: ServerResponse, html: string): void {
  res.writeHead(200, {
    "content-type": "text/html; charset=utf-8",
    "x-content-type-options": "nosniff",
    "cache-control": "no-store",
  });
  res.end(html);
}

async function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  let total = 0;

  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.byteLength;
    if (total > MAX_BODY_BYTES) {
      throw new BadRequestError("Request body exceeds 2 MB limit.");
    }
    chunks.push(buf);
  }

  const raw = Buffer.concat(chunks).toString("utf8").trim();
  if (!raw) return {};

  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new BadRequestError("Expected a JSON object body.");
    }
    return parsed as Record<string, unknown>;
  } catch (err) {
    if (err instanceof BadRequestError) throw err;
    throw new BadRequestError("Invalid JSON request body.");
  }
}

function readScopeFromSearch(params: URLSearchParams): MemoryScope {
  const scope: MemoryScope = {};
  const orgId = params.get("organizationId")?.trim();
  const appId = params.get("applicationId")?.trim();
  const ns = params.get("namespace")?.trim();
  const userId = params.get("userId")?.trim();
  const agentId = params.get("agentId")?.trim();
  const sessionId = params.get("sessionId")?.trim();
  if (orgId) scope.organizationId = orgId;
  if (appId) scope.applicationId = appId;
  if (ns) scope.namespace = ns;
  if (userId) scope.userId = userId;
  if (agentId) scope.agentId = agentId;
  if (sessionId) scope.sessionId = sessionId;
  return scope;
}

function readScopeFromBody(raw: unknown): MemoryScope {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const obj = raw as Record<string, unknown>;
  const scope: MemoryScope = {};
  if (typeof obj.organizationId === "string" && obj.organizationId.trim()) {
    scope.organizationId = obj.organizationId.trim();
  }
  if (typeof obj.applicationId === "string" && obj.applicationId.trim()) {
    scope.applicationId = obj.applicationId.trim();
  }
  if (typeof obj.namespace === "string" && obj.namespace.trim()) {
    scope.namespace = obj.namespace.trim();
  }
  if (typeof obj.userId === "string" && obj.userId.trim()) {
    scope.userId = obj.userId.trim();
  }
  if (typeof obj.agentId === "string" && obj.agentId.trim()) {
    scope.agentId = obj.agentId.trim();
  }
  if (typeof obj.sessionId === "string" && obj.sessionId.trim()) {
    scope.sessionId = obj.sessionId.trim();
  }
  return scope;
}

function asString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function asNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function asBool(value: unknown): boolean | undefined {
  return typeof value === "boolean" ? value : undefined;
}

export function createStudioServer(service: StudioService): Server {
  const html = renderStudioHtml();

  return createServer(async (req, res) => {
    try {
      const method = req.method ?? "GET";
      const url = new URL(req.url ?? "/", "http://127.0.0.1");
      const path = url.pathname;

      if (method === "GET" && (path === "/" || path === "/index.html")) {
        sendHtml(res, html);
        return;
      }

      if (method === "GET" && path === "/api/events") {
        res.writeHead(200, {
          "content-type": "text/event-stream; charset=utf-8",
          "cache-control": "no-cache, no-transform",
          connection: "keep-alive",
          "x-content-type-options": "nosniff",
        });
        const snap = () => {
          const readSig = (fp: string) => {
            if (!fp || fp.startsWith("(")) return "";
            let sig = "";
            for (const suffix of ["", "-wal", "-shm"]) {
              try {
                const s = statSync(`${fp}${suffix}`);
                sig += `${s.mtimeMs}:${s.size},`;
              } catch {
                // File or WAL sidecar may not exist yet.
              }
            }
            return sig;
          };
          return `${readSig(service.dataPath)}|${readSig(service.tracePath)}`;
        };
        let last = snap();
        let ticks = 0;
        res.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);
        const timer = setInterval(() => {
          ticks += 1;
          const next = snap();
          if (next !== last) {
            last = next;
            res.write(
              `event: update\ndata: ${JSON.stringify({ at: new Date().toISOString() })}\n\n`,
            );
          } else if (ticks % 20 === 0) {
            res.write(": keep-alive\n\n");
          }
        }, 750);
        req.once("close", () => clearInterval(timer));
        return;
      }

      if (method === "GET" && path === "/api/health") {
        sendJson(res, 200, {
          ok: true,
          mode: "local-first",
          dataPath: service.dataPath,
          tracePath: service.tracePath,
        });
        return;
      }

      if (method === "GET" && path === "/api/overview") {
        const scope = readScopeFromSearch(url.searchParams);
        sendJson(res, 200, await service.getOverview(scope));
        return;
      }

      if (method === "GET" && path === "/api/memories") {
        const scope = readScopeFromSearch(url.searchParams);
        const type = url.searchParams.get("type")?.trim() as MemoryType | undefined;
        const status = url.searchParams.get("status")?.trim() as MemoryStatus | undefined;
        const source = url.searchParams.get("source")?.trim() || undefined;
        const q = url.searchParams.get("q") ?? undefined;
        const conflictsOnly = url.searchParams.get("conflictsOnly") === "true";

        sendJson(
          res,
          200,
          await service.listMemories({
            ...scope,
            type: type || undefined,
            status: status || undefined,
            source,
            q,
            conflictsOnly,
          }),
        );
        return;
      }

      if (method === "POST" && path === "/api/memories") {
        const body = await readJsonBody(req);
        const content = asString(body.content)?.trim();
        if (!content) {
          throw new BadRequestError("Field 'content' must be a non-empty string.");
        }
        const scope = readScopeFromBody(body.scope);
        const result = await service.remember({
          content,
          scope,
          source: asString(body.source)?.trim() || undefined,
          correlationId: asString(body.correlationId)?.trim() || undefined,
          idempotencyKey: asString(body.idempotencyKey)?.trim() || undefined,
          ttlMs: asNumber(body.ttlMs),
        });
        sendJson(res, 201, result);
        return;
      }

      const memAtMatch = /^\/api\/memories\/([^/]+)\/at$/.exec(path);
      if (memAtMatch && method === "GET") {
        const id = decodeURIComponent(memAtMatch[1]!);
        const ts = url.searchParams.get("timestamp")?.trim();
        if (!ts) {
          throw new BadRequestError("Query parameter 'timestamp' is required.");
        }
        const snap = await service.getMemoryAt(id, ts);
        if (!snap) {
          sendJson(res, 404, { error: `Memory "${id}" not found.` });
          return;
        }
        sendJson(res, 200, snap);
        return;
      }

      const memoryMatch = /^\/api\/memories\/([^/]+)$/.exec(path);
      if (memoryMatch) {
        const id = decodeURIComponent(memoryMatch[1]!);
        if (method === "GET") {
          const detail = await service.getMemoryDetail(id);
          if (!detail) {
            sendJson(res, 404, { error: `Memory "${id}" not found.` });
            return;
          }
          sendJson(res, 200, detail);
          return;
        }
        if (method === "PATCH") {
          const body = await readJsonBody(req);
          const action = asString(body.action);
          const reason = asString(body.reason);
          if (action === "archive") {
            const archived = await service.archiveMemory(id, reason);
            if (!archived) {
              sendJson(res, 404, { error: `Memory "${id}" not found.` });
              return;
            }
            sendJson(res, 200, archived);
            return;
          }
          const content = asString(body.content)?.trim();
          if (!content) {
            throw new BadRequestError(
              "Field 'content' is required unless action is 'archive'.",
            );
          }
          const updated = await service.updateMemory(id, content, reason);
          if (!updated) {
            sendJson(res, 404, { error: `Memory "${id}" not found.` });
            return;
          }
          sendJson(res, 200, updated);
          return;
        }
        if (method === "DELETE") {
          const deleted = await service.forgetMemory(id);
          if (!deleted.deleted) {
            sendJson(res, 404, { error: `Memory "${id}" not found.` });
            return;
          }
          sendJson(res, 200, deleted);
          return;
        }
      }

      if (method === "POST" && path === "/api/lifecycle/supersede") {
        const body = await readJsonBody(req);
        const oldId = asString(body.oldId)?.trim();
        const newId = asString(body.newId)?.trim();
        if (!oldId || !newId) {
          throw new BadRequestError("Fields 'oldId' and 'newId' are required.");
        }
        const resPair = await service.supersedeMemory(
          oldId,
          newId,
          asString(body.reason),
        );
        if (!resPair) {
          sendJson(res, 404, { error: "Could not supersede (check memory IDs)." });
          return;
        }
        sendJson(res, 200, resPair);
        return;
      }

      if (method === "POST" && path === "/api/lifecycle/resolve-conflict") {
        const body = await readJsonBody(req);
        const keepId = asString(body.keepId)?.trim();
        const otherId = asString(body.otherId)?.trim();
        const mode = asString(body.mode) as ConflictResolutionMode | undefined;
        if (
          !keepId ||
          !otherId ||
          !mode ||
          !["supersede", "archive-other", "keep-both"].includes(mode)
        ) {
          throw new BadRequestError(
            "Fields 'keepId', 'otherId', and valid 'mode' are required.",
          );
        }
        const result = await service.resolveConflict(
          keepId,
          otherId,
          mode,
          asString(body.reason),
        );
        if (!result) {
          sendJson(res, 404, { error: "Conflict memories not found." });
          return;
        }
        sendJson(res, 200, result);
        return;
      }

      if (method === "POST" && path === "/api/lifecycle/consolidate") {
        const body = await readJsonBody(req);
        const scope = readScopeFromBody(body.scope);
        sendJson(
          res,
          200,
          await service.consolidate(scope, {
            similarityThreshold: asNumber(body.similarityThreshold),
            dryRun: asBool(body.dryRun) ?? true,
          }),
        );
        return;
      }

      if (method === "POST" && path === "/api/lifecycle/decay") {
        const body = await readJsonBody(req);
        const scope = readScopeFromBody(body.scope);
        const halfLifeDays = asNumber(body.halfLifeDays);
        const minAgeDays = asNumber(body.minAgeDays);
        const archiveThreshold = asNumber(body.archiveThreshold);
        const expireThreshold = asNumber(body.expireThreshold);
        const dryRun = asBool(body.dryRun) ?? true;
        sendJson(
          res,
          200,
          await service.decay(
            scope,
            {
              ...(halfLifeDays !== undefined ? { halfLifeDays } : {}),
              ...(minAgeDays !== undefined ? { minAgeDays } : {}),
              ...(archiveThreshold !== undefined ? { archiveThreshold } : {}),
              ...(expireThreshold !== undefined ? { expireThreshold } : {}),
            },
            dryRun,
          ),
        );
        return;
      }

      if (method === "POST" && path === "/api/recall") {
        const body = await readJsonBody(req);
        const query = asString(body.query)?.trim();
        if (!query) {
          throw new BadRequestError("Field 'query' must be a non-empty string.");
        }
        const strategy = asString(body.strategy) as RetrievalStrategy | undefined;
        sendJson(
          res,
          200,
          await service.recall({
            query,
            scope: readScopeFromBody(body.scope),
            limit: asNumber(body.limit),
            strategy,
            asOf: asString(body.asOf)?.trim() || undefined,
            correlationId: asString(body.correlationId)?.trim() || undefined,
          }),
        );
        return;
      }

      if (method === "POST" && path === "/api/context") {
        const body = await readJsonBody(req);
        const query = asString(body.query)?.trim();
        if (!query) {
          throw new BadRequestError("Field 'query' must be a non-empty string.");
        }
        const tokenBudget = asNumber(body.tokenBudget) ?? 120;
        sendJson(
          res,
          200,
          await service.buildContext({
            query,
            scope: readScopeFromBody(body.scope),
            tokenBudget,
            maxMemories: asNumber(body.maxMemories),
            strategy: asString(body.strategy) as RetrievalStrategy | undefined,
            deduplicate: asBool(body.deduplicate),
            compress: asBool(body.compress),
            systemPrompt: asString(body.systemPrompt),
            ragSnippet: asString(body.ragSnippet),
            toolSnippet: asString(body.toolSnippet),
            correlationId: asString(body.correlationId)?.trim() || undefined,
          }),
        );
        return;
      }

      if (method === "GET" && path === "/api/traces") {
        const kind = url.searchParams.get("kind")?.trim() as TraceRecordKind | undefined;
        const correlationId = url.searchParams.get("correlationId")?.trim() || undefined;
        const organizationId = url.searchParams.get("organizationId")?.trim() || undefined;
        const applicationId = url.searchParams.get("applicationId")?.trim() || undefined;
        const userId = url.searchParams.get("userId")?.trim() || undefined;
        const namespace = url.searchParams.get("namespace")?.trim() || undefined;
        const agentId = url.searchParams.get("agentId")?.trim() || undefined;
        const limitRaw = Number(url.searchParams.get("limit") ?? "200");
        const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? limitRaw : 200;

        const traces = await service.listTraces({
          kind: kind || undefined,
          correlationId,
          organizationId,
          applicationId,
          userId,
          namespace,
          agentId,
          limit,
        });
        sendJson(res, 200, { count: traces.length, traces });
        return;
      }

      if (method === "DELETE" && path === "/api/traces") {
        sendJson(res, 200, await service.clearTraces());
        return;
      }

      if (method === "GET" && path === "/api/requests") {
        const limitRaw = Number(url.searchParams.get("limit") ?? "30");
        const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? limitRaw : 30;
        const requests = await service.listRequestPipelines(limit);
        sendJson(res, 200, { count: requests.length, requests });
        return;
      }

      if (method === "POST" && path === "/api/diagnose") {
        const body = await readJsonBody(req);
        const query = asString(body.query)?.trim();
        const expectedTerm = asString(body.expectedTerm)?.trim();
        if (!query || !expectedTerm) {
          throw new BadRequestError(
            "Fields 'query' and 'expectedTerm' are required.",
          );
        }
        sendJson(
          res,
          200,
          await service.diagnose({
            query,
            expectedTerm,
            scope: readScopeFromBody(body.scope),
            limit: asNumber(body.limit),
            tokenBudget: asNumber(body.tokenBudget),
            modelOutput: asString(body.modelOutput),
          }),
        );
        return;
      }

      if (method === "POST" && path === "/api/evals") {
        const body = await readJsonBody(req);
        const strategy = (asString(body.strategy) as RetrievalStrategy | undefined) ?? "hybrid";
        const report = await service.runEval({
          label: asString(body.label)?.trim() || `Studio (${strategy})`,
          strategy,
          enableReranking: asBool(body.enableReranking) ?? true,
          deduplicate: asBool(body.deduplicate) ?? true,
          compress: asBool(body.compress) ?? false,
        });
        sendJson(res, 200, report);
        return;
      }

      if (method === "GET" && path === "/api/connectors") {
        sendJson(res, 200, service.getConnectorsStatus());
        return;
      }

      if (method === "POST" && path === "/api/connectors/ping") {
        sendJson(res, 200, await service.pingConnectors());
        return;
      }

      if (method === "POST" && path === "/api/import") {
        const body = await readJsonBody(req);
        const list = Array.isArray(body.memories) ? body.memories : null;
        if (!list) {
          throw new BadRequestError("Field 'memories' must be an array.");
        }
        sendJson(
          res,
          200,
          await service.importMemories(
            list as Parameters<StudioService["importMemories"]>[0],
          ),
        );
        return;
      }

      if (method === "GET" && path === "/api/runs") {
        const runs = service.listRuns();
        sendJson(res, 200, { count: runs.length, runs });
        return;
      }

      if (method === "POST" && path === "/api/experiments") {
        const body = await readJsonBody(req);
        if (Array.isArray(body.dataset) && body.dataset.length > 0) {
          sendJson(
            res,
            200,
            await service.runCustomExperiment(
              asString(body.name) ?? "Custom Studio Experiment",
              body.dataset as Parameters<StudioService["runCustomExperiment"]>[1],
            ),
          );
          return;
        }
        sendJson(res, 200, await service.runExperimentSuite());
        return;
      }

      if (method === "GET" && path === "/api/strategies/registry") {
        sendJson(res, 200, service.getStrategyRegistry());
        return;
      }

      if (method === "POST" && path === "/api/playground/remember") {
        const body = await readJsonBody(req);
        const content = asString(body.content)?.trim();
        if (!content) {
          throw new BadRequestError("Field 'content' must be a non-empty string.");
        }
        const meta =
          body.metadata && typeof body.metadata === "object" && !Array.isArray(body.metadata)
            ? (body.metadata as Record<string, unknown>)
            : undefined;
        sendJson(
          res,
          201,
          await service.playgroundRemember({
            content,
            scope: readScopeFromBody(body.scope),
            source: asString(body.source)?.trim() || undefined,
            metadata: meta,
            correlationId: asString(body.correlationId)?.trim() || undefined,
          }),
        );
        return;
      }

      if (method === "POST" && path === "/api/playground/recall") {
        const body = await readJsonBody(req);
        const query = asString(body.query)?.trim();
        if (!query) {
          throw new BadRequestError("Field 'query' must be a non-empty string.");
        }
        sendJson(
          res,
          200,
          await service.playgroundRecall({
            query,
            scope: readScopeFromBody(body.scope),
            search: asString(body.search),
            ranking: asString(body.ranking),
            retrieval: asString(body.retrieval),
            context: asString(body.context),
            limit: asNumber(body.limit),
            tokenBudget: asNumber(body.tokenBudget),
            semanticWeight: asNumber(body.semanticWeight),
            lambda: asNumber(body.lambda),
            minScore: asNumber(body.minScore),
            correlationId: asString(body.correlationId)?.trim() || undefined,
          }),
        );
        return;
      }

      const traceReplayMatch = /^\/api\/traces\/([^/]+)\/replay$/.exec(path);
      if (traceReplayMatch && method === "POST") {
        const id = decodeURIComponent(traceReplayMatch[1]!);
        const body = await readJsonBody(req);
        const out = await service.replayTraceById(id, {
          search: asString(body.search),
          ranking: asString(body.ranking),
          retrieval: asString(body.retrieval),
          context: asString(body.context),
          limit: asNumber(body.limit),
          tokenBudget: asNumber(body.tokenBudget),
          semanticWeight: asNumber(body.semanticWeight),
          lambda: asNumber(body.lambda),
          threshold: asNumber(body.threshold),
        });
        if (!out) {
          sendJson(res, 404, { error: `Trace "${id}" not found.` });
          return;
        }
        sendJson(res, 200, out);
        return;
      }

      const traceLineageMatch = /^\/api\/traces\/([^/]+)\/lineage$/.exec(path);
      if (traceLineageMatch && method === "GET") {
        const id = decodeURIComponent(traceLineageMatch[1]!);
        const out = await service.getTraceLineage(id);
        if (!out) {
          sendJson(res, 404, { error: `Trace "${id}" not found.` });
          return;
        }
        sendJson(res, 200, out);
        return;
      }

      if (method === "POST" && path === "/api/strategies/run") {
        const body = await readJsonBody(req);
        const query = asString(body.query)?.trim();
        if (!query) {
          throw new BadRequestError("Field 'query' is required.");
        }
        sendJson(
          res,
          200,
          await service.runStrategyPipeline({
            query,
            scope: readScopeFromBody(body.scope),
            search: asString(body.search),
            ranking: asString(body.ranking),
            retrieval: asString(body.retrieval),
            deduplication: asString(body.deduplication),
            consolidation: asString(body.consolidation),
            forgetting: asString(body.forgetting),
            context: asString(body.context),
            semanticWeight: asNumber(body.semanticWeight),
            lambda: asNumber(body.lambda),
            threshold: asNumber(body.threshold),
            limit: asNumber(body.limit),
            tokenBudget: asNumber(body.tokenBudget),
          }),
        );
        return;
      }

      if (method === "POST" && path === "/api/strategies/compare") {
        const body = await readJsonBody(req);
        const dataset = Array.isArray(body.dataset) && body.dataset.length > 0
          ? (body.dataset as Parameters<StudioService["compareStrategyPresets"]>[0])
          : undefined;
        sendJson(res, 200, await service.compareStrategyPresets(dataset));
        return;
      }

      if (method === "POST" && path === "/api/replay") {
        const body = await readJsonBody(req);
        const query = asString(body.query)?.trim();
        if (!query) throw new BadRequestError("Field 'query' is required.");
        const orig = (body.original ?? {}) as Record<string, unknown>;
        const rep = (body.replay ?? {}) as Record<string, unknown>;
        sendJson(
          res,
          200,
          await service.replay({
            query,
            scope: readScopeFromBody(body.scope),
            limit: asNumber(body.limit),
            tokenBudget: asNumber(body.tokenBudget),
            expectedTerms: Array.isArray(body.expectedTerms)
              ? (body.expectedTerms as string[])
              : undefined,
            original: {
              search: asString(orig.search),
              ranking: asString(orig.ranking),
              retrieval: asString(orig.retrieval),
              context: asString(orig.context),
              semanticWeight: asNumber(orig.semanticWeight),
              lambda: asNumber(orig.lambda),
            },
            replay: {
              search: asString(rep.search),
              ranking: asString(rep.ranking),
              retrieval: asString(rep.retrieval),
              context: asString(rep.context),
              semanticWeight: asNumber(rep.semanticWeight),
              lambda: asNumber(rep.lambda),
            },
          }),
        );
        return;
      }

      if (method === "POST" && path === "/api/evals/compare") {
        const body = await readJsonBody(req);
        const pipelines = Array.isArray(body.pipelines)
          ? (body.pipelines as string[])
          : undefined;
        const dataset =
          Array.isArray(body.dataset) && body.dataset.length > 0
            ? (body.dataset as Parameters<StudioService["benchmarkPipelines"]>[1])
            : undefined;
        sendJson(res, 200, await service.benchmarkPipelines(pipelines, dataset));
        return;
      }

      if (method === "POST" && path === "/api/optimize") {
        const body = await readJsonBody(req);
        const objective =
          body.objective && typeof body.objective === "object"
            ? (body.objective as {
                recall?: "maximize" | number;
                latency?: string;
                contextTokens?: string;
              })
            : undefined;
        const dataset =
          Array.isArray(body.dataset) && body.dataset.length > 0
            ? (body.dataset as Parameters<StudioService["optimizeStrategies"]>[0]["dataset"])
            : undefined;
        sendJson(res, 200, await service.optimizeStrategies({ dataset, objective }));
        return;
      }

      if (method === "POST" && path === "/api/seed") {
        const body = await readJsonBody(req);
        const scope = readScopeFromBody(body.scope);
        const effectiveScope =
          Object.keys(scope).length > 0
            ? scope
            : { namespace: "demo", userId: "user_1" };
        sendJson(res, 200, await service.seedDemo(effectiveScope));
        return;
      }

      if (method === "GET" && path === "/api/export") {
        const scope = readScopeFromSearch(url.searchParams);
        sendJson(res, 200, await service.exportAll(scope));
        return;
      }

      sendJson(res, 404, { error: `Route not found: ${method} ${path}` });
    } catch (err) {
      if (err instanceof BadRequestError) {
        sendJson(res, 400, { error: err.message });
        return;
      }
      const message =
        err instanceof Error ? err.message : "Internal Studio server error.";
      sendJson(res, 500, { error: message });
    }
  });
}

export async function startStudioServer(
  service: StudioService,
  options: StudioServerOptions = {},
): Promise<{ server: Server; host: string; port: number; url: string }> {
  const host = options.host ?? "127.0.0.1";
  const requestedPort = options.port ?? 4400;
  const server = createStudioServer(service);

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(requestedPort, host, () => {
      server.removeListener("error", reject);
      resolve();
    });
  });

  const addr = server.address();
  const port = typeof addr === "object" && addr ? addr.port : requestedPort;
  const url = `http://${host}:${port}`;
  return { server, host, port, url };
}
