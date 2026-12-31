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

Representation and retrieval contracts are currently implemented under
`src/representation` and `src/retrieval`. The other directories document
planned boundaries and do not imply that those APIs have been implemented.

Import the public API from the package entry point:

```typescript
import type { Memory, RetrievalQuery } from "@cortex/core";
```

The narrower `@cortex/core/representation` and `@cortex/core/retrieval`
subpaths are also exported.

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
