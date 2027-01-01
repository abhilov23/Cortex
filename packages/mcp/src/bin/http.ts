#!/usr/bin/env node
import { resolve } from "node:path";
import { CortexToolService, createCortexHttpServer } from "../index";

async function main() {
  const port = Number.parseInt(process.env.PORT ?? "3333", 10);
  const baseUrl = process.env.CORTEX_BASE_URL ?? `http://localhost:${port}`;
  const apiKey = process.env.CORTEX_API_KEY;
  const sqlitePath = process.env.CORTEX_SQLITE_PATH
    ? resolve(process.env.CORTEX_SQLITE_PATH)
    : undefined;

  let service: CortexToolService;
  let dataLabel: string;
  let traceLabel: string;

  if (sqlitePath) {
    const modName = "@abhilov/cortex-adapter-sqlite";
    const sqlite = (await import(modName)) as {
      SqliteMemoryStore: new (filePath: string) => import("@abhilov/cortex-core").MemoryStore;
      SqliteTraceStore: new (filePath: string) => import("@abhilov/cortex-core").TraceStore;
    };
    service = new CortexToolService({
      store: new sqlite.SqliteMemoryStore(sqlitePath),
      traceStore: new sqlite.SqliteTraceStore(sqlitePath),
    });
    dataLabel = sqlitePath;
    traceLabel = sqlitePath;
  } else {
    const dataPath = process.env.CORTEX_DATA_PATH
      ? resolve(process.env.CORTEX_DATA_PATH)
      : resolve(process.cwd(), ".cortex-memory.json");
    const tracePath = process.env.CORTEX_TRACE_PATH
      ? resolve(process.env.CORTEX_TRACE_PATH)
      : resolve(process.cwd(), ".cortex-traces.json");
    service = new CortexToolService({ dataPath, tracePath });
    dataLabel = dataPath;
    traceLabel = tracePath;
  }

  const server = createCortexHttpServer(service, { baseUrl, apiKey });
  server.listen(port, () => {
    console.log(`Cortex Memory HTTP + OpenAPI server listening on ${baseUrl}`);
    console.log(`OpenAPI spec: ${baseUrl}/openapi.json`);
    console.log(`Data file:    ${dataLabel}`);
    console.log(`Trace file:   ${traceLabel}`);
  });
}

void main();
