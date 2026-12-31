#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const cliPath = resolve(__dirname, "../src/cli.ts");
const args = process.argv.slice(2);

const localTsx = resolve(
  __dirname,
  process.platform === "win32"
    ? "../node_modules/.bin/tsx.cmd"
    : "../node_modules/.bin/tsx",
);

const isWin = process.platform === "win32";
const command = existsSync(localTsx) ? localTsx : isWin ? "tsx.cmd" : "tsx";
const result = spawnSync(command, [cliPath, ...args], {
  stdio: "inherit",
  shell: isWin,
});

if (result.error) {
  const fallback = spawnSync(isWin ? "npx.cmd" : "npx", ["tsx", cliPath, ...args], {
    stdio: "inherit",
    shell: isWin,
  });
  if (fallback.error) {
    process.stderr.write(
      `[cortex] Unable to launch Cortex Studio via tsx. Install tsx or run: npx tsx ${cliPath} studio\n`,
    );
    process.exit(1);
  }
  process.exit(fallback.status ?? 0);
}

process.exit(result.status ?? 0);
