# Memory Formation

This area will turn agent observations into candidate memories that can be
reviewed and persisted by the runtime.

Planned responsibilities:

- Normalize observations and their source context.
- Extract candidate memories, optionally using an LLM provider.
- Classify candidates and estimate salience or importance.
- Validate candidates against evidence and memory policies.
- Emit formation events suitable for tracing and evaluation.

Formation should preserve provenance so downstream retrieval and auditing can
explain where a memory came from.
