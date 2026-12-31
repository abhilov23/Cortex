import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.ts", "src/bin/stdio.ts", "src/bin/http.ts"],
  format: ["esm"],
  clean: true,
  noExternal: [/^@cortex\/(core|storage|memory)$/],
  external: ["@cortex/adapter-sqlite"],
});
