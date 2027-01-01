# Contributing to Cortex

Thank you for contributing to Cortex!

## Local Setup

```bash
pnpm install
pnpm check-types
```

## Running Tests

```bash
pnpm --filter @abhilov/cortex-storage test
pnpm --filter @abhilov/cortex-memory test
pnpm --filter @abhilov/cortex-mcp test
pnpm --filter @abhilov/cortex-studio test
pnpm --filter @abhilov/cortex-adapter-supermemory test
pnpm --filter @abhilov/cortex-adapter-mem0 test
pnpm --filter @abhilov/cortex-adapter-providers test
pnpm --filter @abhilov/cortex-adapter-sqlite test
pnpm --filter @abhilov/cortex-adapter-postgres test
```

## Architectural Rules

1. Keep `@abhilov/cortex-core` strictly zero-dependency (contracts + minimal SDK + resilience helpers).
2. Keep the package dependency graph acyclic (`core` ← `storage` ← `memory` ← `mcp` ← `studio`).
3. Prefer structured traces over `console.log`. Never fabricate internal scoring signals for hosted external adapters.
4. Keep unit tests offline and deterministic (inject mock `fetchImpl` or use in-memory/temp stores).
5. Run `pnpm check-types`, relevant Vitest suites, and `pnpm --filter docs lint` before opening a PR.
