import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.ts", "src/cli.ts"],
  format: ["esm"],
  clean: true,
  noExternal: [/^@abhilov\/cortex-(core|storage|memory|mcp)$/],
  external: ["@abhilov/cortex-adapter-sqlite"],
});
