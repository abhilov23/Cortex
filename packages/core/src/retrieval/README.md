# Memory Retrieval

This area will provide a pipeline for finding memories relevant to a query or
agent task. Retrieval is a composition of stages, not a single database search.

Planned stages:

1. Understand the query and optionally rewrite it.
2. Generate candidates using available retrieval strategies.
3. Enforce scope and metadata constraints.
4. Fuse candidates and score relevance, recency, importance, and confidence.
5. Optionally rerank candidates and select the result set.

Candidate generation may include vector, lexical, structured, temporal, and
graph retrieval. Fusion, scoring, filters, and rerankers should remain
composable so applications can define retrieval policies without adopting one
fixed algorithm.

Mandatory authorization and scope constraints must be enforced during
candidate generation or filtering, not treated as optional ranking signals.
