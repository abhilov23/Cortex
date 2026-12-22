# Cortex Core

The core package is intended to provide the framework-independent memory
runtime. Its initial source layout follows the MVP structure in the repository
README:

```text
src/
├── representation/
├── formation/
├── retrieval/
├── context/
├── policies/
└── runtime/
```

These directories document planned boundaries; they do not imply that the
runtime or its APIs have been implemented.

## Responsibilities

- Represent validated memories and their metadata.
- Form candidate memories from observations.
- Retrieve and select memories relevant to a request.
- Assemble memory into useful agent context.
- Apply configurable memory policies.
- Coordinate memory operations through a runtime facade.

Infrastructure-specific behavior should be supplied through contracts and
providers rather than coupled directly to the core.

See [src/README.md](./src/README.md) for the source organization.
