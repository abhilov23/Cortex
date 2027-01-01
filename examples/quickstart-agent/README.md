# Quickstart Agent Example

Runs one correlated Cortex turn (`beforeTurn` → recall + `ContextEngine` → `afterTurn` → formation + `model_call` trace), prints the assembled prompt and JSONL trace stream, and persists `.cortex-memory.json` and `.cortex-traces.json` so you can inspect the exact pipeline inside **Cortex Studio**.

```bash
# Run the example from the repo root
npx tsx examples/quickstart-agent/index.ts

# Inspect the recorded request pipeline live in Cortex Studio
pnpm --filter @abhilov/cortex-studio studio
```
