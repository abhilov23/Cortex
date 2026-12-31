import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.ts", "src/cli.ts"],
  format: ["esm"],
  clean: true,
  noExternal: [/^@cortex\/(core|storage|memory|mcp)$/],
  external: ["@cortex/adapter-sqlite"],
});
