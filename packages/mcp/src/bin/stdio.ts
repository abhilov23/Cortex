#!/usr/bin/env node
import { resolve } from "node:path";
import { CortexToolService, startMcpStdioServer } from "../index";

async function main() {
  const sqlitePath = process.env.CORTEX_SQLITE_PATH
    ? resolve(process.env.CORTEX_SQLITE_PATH)
    : undefined;
  if (sqlitePath) {
    const modName = "@abhilov/cortex-adapter-sqlite";
    const sqlite = (await import(modName)) as {
      SqliteMemoryStore: new (filePath: string) => import("@abhilov/cortex-core").MemoryStore;
      SqliteTraceStore: new (filePath: string) => import("@abhilov/cortex-core").TraceStore;
    };
    startMcpStdioServer(
      new CortexToolService({
        store: new sqlite.SqliteMemoryStore(sqlitePath),
        traceStore: new sqlite.SqliteTraceStore(sqlitePath),
      }),
    );
    return;
  }

  const dataPath = process.env.CORTEX_DATA_PATH
    ? resolve(process.env.CORTEX_DATA_PATH)
    : resolve(process.cwd(), ".cortex-memory.json");
  const tracePath = process.env.CORTEX_TRACE_PATH
    ? resolve(process.env.CORTEX_TRACE_PATH)
    : resolve(process.cwd(), ".cortex-traces.json");

  startMcpStdioServer(new CortexToolService({ dataPath, tracePath }));
}

void main();
