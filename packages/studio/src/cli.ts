import { resolve } from "node:path";
import { startStudioServer } from "./studio-server";
import { StudioService } from "./studio-service";

interface ParsedArgs {
  command: string;
  port: number;
  host: string;
  dataPath: string;
  tracePath: string;
  sqlitePath?: string;
  seed: boolean;
  redact: boolean;
  help: boolean;
}

function parseArgs(argv: string[]): ParsedArgs {
  let command = "studio";
  let port = 4400;
  let host = "127.0.0.1";
  let dataPath = ".cortex-memory.json";
  let tracePath = ".cortex-traces.json";
  let sqlitePath: string | undefined;
  let seed = false;
  let redact = true;
  let help = false;

  const args = [...argv];
  if (args[0] && !args[0].startsWith("-")) {
    command = args.shift()!;
  }

  for (let i = 0; i < args.length; i += 1) {
    const token = args[i]!;
    if (token === "--help" || token === "-h") {
      help = true;
    } else if (token === "--seed") {
      seed = true;
    } else if (token === "--no-redact") {
      redact = false;
    } else if (token === "--port" || token === "-p") {
      const next = Number(args[i + 1]);
      if (!Number.isInteger(next) || next < 0 || next > 65535) {
        throw new Error(`Invalid --port value: ${args[i + 1] ?? ""}`);
      }
      port = next;
      i += 1;
    } else if (token === "--host") {
      host = args[i + 1] ?? host;
      i += 1;
    } else if (token === "--data") {
      dataPath = args[i + 1] ?? dataPath;
      i += 1;
    } else if (token === "--traces") {
      tracePath = args[i + 1] ?? tracePath;
      i += 1;
    } else if (token === "--sqlite") {
      sqlitePath = args[i + 1];
      if (!sqlitePath) throw new Error("--sqlite requires a file path.");
      i += 1;
    } else {
      throw new Error(`Unknown flag: ${token}`);
    }
  }

  return {
    command,
    port,
    host,
    dataPath: resolve(process.cwd(), dataPath),
    tracePath: resolve(process.cwd(), tracePath),
    ...(sqlitePath ? { sqlitePath: resolve(process.cwd(), sqlitePath) } : {}),
    seed,
    redact,
    help,
  };
}

function printHelp(): void {
  process.stdout.write(`
Cortex Studio — local-first observability UI for AI memory & context

Usage:
  npx cortex studio [options]

Options:
  -p, --port <number>   Port to bind (default: 4400)
      --host <address>  Host to bind (default: 127.0.0.1)
      --data <path>     JSON memory file (default: .cortex-memory.json)
      --traces <path>   JSON trace file (default: .cortex-traces.json)
      --sqlite <path>   Use SQLite WAL file for memories & traces (Node >= 22.5)
      --seed            Seed demo memories and correlated pipeline trace
      --no-redact       Disable automatic PII redaction on remember()
  -h, --help            Show this help text
`);
}

async function main(): Promise<void> {
  const parsed = parseArgs(process.argv.slice(2));
  if (parsed.help) {
    printHelp();
    return;
  }

  if (parsed.command !== "studio") {
    throw new Error(
      `Unknown command "${parsed.command}". Run "cortex studio --help".`,
    );
  }

  let service: StudioService;
  if (parsed.sqlitePath) {
    const modName = "@abhilov/cortex-adapter-sqlite";
    const sqlite = (await import(modName)) as {
      SqliteMemoryStore: new (filePath: string) => import("@abhilov/cortex-core").MemoryStore;
      SqliteTraceStore: new (filePath: string) => import("@abhilov/cortex-core").TraceStore;
    };
    service = new StudioService({
      dataPath: parsed.sqlitePath,
      tracePath: parsed.sqlitePath,
      store: new sqlite.SqliteMemoryStore(parsed.sqlitePath),
      traceStore: new sqlite.SqliteTraceStore(parsed.sqlitePath),
      redact: parsed.redact,
    });
  } else {
    service = new StudioService({
      dataPath: parsed.dataPath,
      tracePath: parsed.tracePath,
      redact: parsed.redact,
    });
  }

  if (parsed.seed) {
    const existing = await service.listMemories({});
    if (existing.count === 0) {
      const seeded = await service.seedDemo({
        namespace: "demo",
        userId: "user_1",
      });
      process.stdout.write(
        `Seeded ${seeded.seeded} demo interaction(s) (correlationId: ${seeded.correlationId}).\n`,
      );
    }
  }

  const { server, url } = await startStudioServer(service, {
    host: parsed.host,
    port: parsed.port,
  });

  process.stdout.write(`
  Cortex Studio running locally
  URL:     ${url}
  Memory:  ${parsed.dataPath}
  Traces:  ${parsed.tracePath}
  Privacy: Local-first, account-free (bound to ${parsed.host})

  Press Ctrl+C to stop.
\n`);

  const shutdown = () => {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 1500).unref();
  };

  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}

main().catch((err) => {
  process.stderr.write(
    `[cortex-studio] ${err instanceof Error ? err.message : String(err)}\n`,
  );
  process.exit(1);
});
