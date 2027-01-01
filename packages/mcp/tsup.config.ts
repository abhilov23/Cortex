import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.ts", "src/bin/stdio.ts", "src/bin/http.ts"],
  format: ["esm"],
  clean: true,
  noExternal: [/^@abhilov\/cortex-(core|storage|memory)$/],
  external: ["@abhilov/cortex-adapter-sqlite"],
});
