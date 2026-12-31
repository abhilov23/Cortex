import { resolve } from "node:path";
import { CortexToolService, createCortexHttpServer } from "../index";

const port = Number.parseInt(process.env.PORT ?? "3333", 10);
const baseUrl = process.env.CORTEX_BASE_URL ?? `http://localhost:${port}`;
const apiKey = process.env.CORTEX_API_KEY;
const dataPath = process.env.CORTEX_DATA_PATH
  ? resolve(process.env.CORTEX_DATA_PATH)
  : resolve(process.cwd(), ".cortex-memory.json");

const service = new CortexToolService({ dataPath });
const server = createCortexHttpServer(service, { baseUrl, apiKey });

server.listen(port, () => {
  console.log(`Cortex Memory HTTP + OpenAPI server listening on ${baseUrl}`);
  console.log(`OpenAPI spec: ${baseUrl}/openapi.json`);
  console.log(`Data file:    ${dataPath}`);
});
