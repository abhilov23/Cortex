import { resolve } from "node:path";
import { CortexToolService, startMcpStdioServer } from "../index";

const dataPath = process.env.CORTEX_DATA_PATH
  ? resolve(process.env.CORTEX_DATA_PATH)
  : resolve(process.cwd(), ".cortex-memory.json");
const tracePath = process.env.CORTEX_TRACE_PATH
  ? resolve(process.env.CORTEX_TRACE_PATH)
  : resolve(process.cwd(), ".cortex-traces.json");

const service = new CortexToolService({ dataPath, tracePath });
startMcpStdioServer(service);
