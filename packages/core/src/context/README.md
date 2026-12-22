# Context Construction

This area will prepare selected memories for inclusion in an agent's current
context.

Planned responsibilities:

- Combine retrieved memories with the request's relevant context.
- Apply context policies and ordering.
- Respect configured token or size budgets.
- Return a structured context result that callers can inspect.

Context construction consumes retrieval results; it should not own persistence
or provider-specific search behavior.
