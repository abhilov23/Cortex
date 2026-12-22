# Memory Representation

This area will define the core memory model and its validated representation.

Planned responsibilities:

- Define memory records and supported memory types.
- Represent scope, provenance, confidence, and importance metadata.
- Represent temporal validity and memory lifecycle state.
- Provide validation for data crossing the core boundary.

Keep the representation independent of databases, embedding providers, and
agent frameworks. Storage-specific serialization belongs in provider
implementations.
