<p align="center">
  <img src="./assets/cortex-github-card.jpg" alt="Cortex — Observable memory for AI agents" width="100%" />
</p>

<p align="center">
  <a href="https://cortex.abhilov.me"><img src="https://img.shields.io/badge/Docs-cortex.abhilov.me-0562ef?style=flat-square" alt="Live Documentation" /></a>
  <a href="https://www.npmjs.com/package/@abhilov/cortex-core"><img src="https://img.shields.io/npm/v/@abhilov/cortex-core?color=0562ef&label=%40abhilov%2Fcortex-core&style=flat-square" alt="npm @abhilov/cortex-core" /></a>
  <a href="https://www.npmjs.com/package/@abhilov/cortex-studio"><img src="https://img.shields.io/npm/v/@abhilov/cortex-studio?color=0562ef&label=%40abhilov%2Fcortex-studio&style=flat-square" alt="npm @abhilov/cortex-studio" /></a>
  <a href="https://github.com/abhilov23/Cortex/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-MIT-0b1b41?style=flat-square" alt="MIT License" /></a>
</p>

<p align="center">
  <strong><a href="https://cortex.abhilov.me">Documentation Website</a></strong> &middot;
  <a href="https://cortex.abhilov.me/docs/playground">Cortex Studio Preview</a> &middot;
  <a href="https://cortex.abhilov.me/docs/reference">API Reference</a> &middot;
  <a href="https://www.npmjs.com/~abhilov">npm @abhilov/cortex-* Packages</a>
</p>

# Cortex

### Observable, composable, and reliable memory infrastructure for AI agents.

```mermaid
flowchart LR
  D["Design"] --> R["Run"] --> O["Observe"] --> E["Evaluate"] --> OP["Optimize"] --> D
```

```mermaid
flowchart TD
  App["Your Agent / MCP / Playground"] --> Core["@abhilov/cortex-core (0 deps)"]
  Core --> Storage["@abhilov/cortex-storage"]
  Core --> Memory["@abhilov/cortex-memory (27 strategies)"]
  Core --> MCP["@abhilov/cortex-mcp (12 tools)"]
  Core --> Studio["@abhilov/cortex-studio (127.0.0.1:4400)"]
  Core --> Adapters["@abhilov/cortex-adapter-{sqlite,postgres,providers,supermemory,mem0}"]
```

Cortex is an open-source, model-independent memory framework designed to provide AI agents with persistent, adaptive, and reliable memory, alongside native developer tools for inspecting, debugging, evaluating, and improving memory behavior.

Cortex manages the complete memory lifecycle — from the formation of memories through retrieval, consolidation, temporal evolution, reinforcement, and forgetting.

Unlike approaches that treat agent memory primarily as a storage and retrieval problem, Cortex treats memory as an evolving system that must be **observable, explainable, testable, and controllable throughout its lifecycle**.

Cortex consists of two complementary systems:

- **Cortex Memory Runtime** — infrastructure for managing the complete memory lifecycle of AI agents.
- **Cortex Memory DevTools** — infrastructure for inspecting, auditing, tracing, evaluating, and debugging both native Cortex memory and supported external memory systems.

> Build agents that remember reliably, understand how their memory behaves, and improve their memory systems with measurable results.

**Project Status:** Working open-source monorepo (runtime, Studio DevTools, MCP server, plugins, adapters, docs, and CI implemented). The long-form specification below documents the full architectural vision.

## Screenshots

### Cortex Documentation Website ([cortex.abhilov.me](https://cortex.abhilov.me))

<p align="center">
  <img src="./assets/cortex-site-hero.png" alt="Cortex Documentation Website — Hero" width="100%" />
</p>

| Interactive Studio Preview | 7-Stage Memory Pipelines |
| :---: | :---: |
| <img src="./assets/cortex-site-studio-docs.png" alt="Cortex Website — Interactive Studio Docs Preview" width="100%" /> | <img src="./assets/cortex-site-pipelines.png" alt="Cortex Website — 7-Stage Memory Pipelines" width="100%" /> |

### Cortex Studio (Local-First DevTools · `npx @abhilov/cortex-studio studio --seed`)

<p align="center">
  <img src="./assets/cortex-studio-overview.png" alt="Cortex Studio — Overview Dashboard" width="100%" />
</p>

| Memory Playground (`P`) | Request Traces Waterfall & Replay (`6`) |
| :---: | :---: |
| <img src="./assets/cortex-studio-playground.png" alt="Cortex Studio — Memory Playground" width="100%" /> | <img src="./assets/cortex-studio-traces.png" alt="Cortex Studio — Request Traces Waterfall and Non-Mutating Replay" width="100%" /> |

## Live Monorepo Overview

| Package / App | Purpose |
|---|---|
| [`packages/core`](./packages/core/README.md) (`@abhilov/cortex-core`) | Zero-dep contracts, `@abhilov/cortex-core/strategies` plugin interfaces & aliases, `Cortex` SDK (`remember`, `recall`, `forget`, `memory.history`, `memory.at`, `defineMemory`, `consolidate`, `forgetStale`, `selectContext`, `evals.compare`, `optimize`), 10 lifecycle hooks, hierarchical `MemoryScope` (`organizationId`/`applicationId`), conflict detector, resilience helpers, `aggregateTraceStats` |
| [`packages/storage`](./packages/storage/README.md) (`@abhilov/cortex-storage`) | `InMemoryStore` (org/app/ns/user/agent/session filtering), `InMemoryTraceStore` (w/ sinks), `InMemoryVectorStore` |
| [`packages/memory`](./packages/memory/README.md) (`@abhilov/cortex-memory`) | `BasicMemoryFormer`, `HybridRetriever`, `CachedEmbedder`, **22+ pluggable strategies**, **5 conflict resolvers** (`KeepBoth`, `SupersedeOld`, `PreferRecent`, `PreferHighConfidence`, `Custom`), non-mutating `replayRetrieval`, `benchmarkPipelines`, `optimizePipeline`, `CortexEvaluator`, `ContextEngine`, `diagnosePipelineFailure`, `MemoryGovernance`, `AsyncMemoryQueue`, `createCortexTurnRunner`, JSONL/Webhook/OTLP trace sinks, 14-case evals & A/B experiments |
| [`packages/mcp`](./packages/mcp/README.md) (`@abhilov/cortex-mcp`) | Shared MCP stdio + HTTP/OpenAPI 3.1 server (**12 tools** incl. `cortex_get_traces`, `cortex_memory_history`, `cortex_memory_at`, `cortex_replay`, `cortex_eval_compare`, `cortex_optimize`), `JsonFileMemoryStore`, `JsonFileTraceStore` |
| [`packages/studio`](./packages/studio/README.md) (`@abhilov/cortex-studio`) | Local-first, account-free **Cortex Studio** CLI & DevTools UI (`127.0.0.1:4400`) with **Memory Playground (`P`)**, inline **Trace Replay / Time Travel & Lineage**, Blueprint Navy UI, span waterfall, SVG rings, ISO scrubber, Retrieval Explainability drawer, **Strategy Lab (`9`)**, Compare Runs diff, Import/Export JSON, Connectors ping, and SQLite WAL live SSE |
| [`packages/adapter-providers`](./packages/adapter-providers/README.md) | Zero-dep OpenAI-compatible (incl. Ollama), Anthropic `LLMProvider`, embedder & `LLMMemoryFormer` |
| [`packages/adapter-sqlite`](./packages/adapter-sqlite/README.md) | Zero-dep `node:sqlite` WAL `SqliteMemoryStore` & `SqliteTraceStore` (Node >= 22.5) |
| [`packages/adapter-postgres`](./packages/adapter-postgres/README.md) | Zero-dep duck-typed `PostgresMemoryStore` & `PostgresVectorStore` (`pgvector` HNSW DDL) |
| [`packages/adapter-supermemory`](./packages/adapter-supermemory/README.md) | Zero-dep Supermemory v5 REST store, retriever & RAG `ContextSourceAdapter` |
| [`packages/adapter-mem0`](./packages/adapter-mem0/README.md) | Zero-dep Mem0 REST store & retriever |
| `plugins/{antigravity,claude,chatgpt}` | Ready-to-use plugin bundles wired to `@abhilov/cortex-mcp` |
| [`examples/`](./examples/README.md) | Quickstart Node agent, Next.js App Router handler (`createOtlpTraceSink`), and Vercel AI SDK wrapper |
| `apps/docs` | Documentation site with 3D `<canvas>` Agent Layer Stack, live browser `TraceWorkbench`, interactive score chart & blueprint diagrams |
| `apps/playground` | 7-view **Cortex Portal** browser debugger |

```bash
# Install from npm (in your own project)
pnpm add @abhilov/cortex-core @abhilov/cortex-storage @abhilov/cortex-memory
# Optional adapters & tooling:
pnpm add @abhilov/cortex-adapter-sqlite @abhilov/cortex-adapter-postgres @abhilov/cortex-adapter-providers
pnpm add @abhilov/cortex-mcp @abhilov/cortex-adapter-supermemory @abhilov/cortex-adapter-mem0
npx @abhilov/cortex-studio studio --seed

# Or develop inside this monorepo
pnpm install
pnpm check-types
pnpm build
pnpm test

# Launch Cortex Studio (local-first DevTools at http://127.0.0.1:4400)
pnpm --filter @abhilov/cortex-studio studio -- --seed
# Or with local SQLite WAL persistence (Node >= 22.5):
node packages/studio/bin/cortex.mjs studio --sqlite ./cortex.db

# Launch shared MCP server (shares .cortex-memory.json & .cortex-traces.json with Studio)
pnpm --filter @abhilov/cortex-mcp start:stdio
pnpm --filter @abhilov/cortex-mcp start:http

# Launch documentation site (http://localhost:3001) & Portal
pnpm --filter docs dev
pnpm --filter web exec next dev --port 3002
```

---

## Table of Contents

- [Overview](#1-overview)
- [Problem Statement](#2-problem-statement)
- [Product Vision](#3-product-vision)
- [Design Principles](#4-design-principles)
- [Target Users](#5-target-users)
- [System Architecture](#6-system-architecture)
- [Memory Types](#7-memory-types)
- [Memory Representation](#8-memory-representation)
- [Memory Lifecycle](#9-memory-lifecycle)
- [Memory Formation](#10-memory-formation)
- [Memory Storage](#11-memory-storage)
- [Memory Retrieval](#12-memory-retrieval)
- [Context Management](#13-context-management)
- [Temporal Memory](#14-temporal-memory)
- [Conflict Resolution](#15-conflict-resolution)
- [Memory Consolidation](#16-memory-consolidation)
- [Memory Forgetting](#17-memory-forgetting)
- [Memory Versioning](#18-memory-versioning)
- [Memory Policies](#19-memory-policies)
- [Memory Runtime](#20-memory-runtime)
- [Memory DevTools](#21-memory-devtools)
- [Memory Auditing](#22-memory-auditing)
- [Memory Observability](#23-memory-observability)
- [Memory Evaluation](#24-memory-evaluation)
- [Regression Testing](#25-regression-testing)
- [Memory Replay](#26-memory-replay)
- [Cortex Playground](#27-cortex-playground)
- [Provider Architecture](#28-provider-architecture)
- [Integrations](#29-integrations)
- [Developer Experience](#30-developer-experience)
- [Deployment Architecture](#31-deployment-architecture)
- [Security and Privacy](#32-security-and-privacy)
- [Reliability and Consistency](#33-reliability-and-consistency)
- [Performance and Scalability](#34-performance-and-scalability)
- [Repository Structure](#35-repository-structure)
- [Technology Stack](#36-technology-stack)
- [Testing Strategy](#37-testing-strategy)
- [Development Roadmap](#38-development-roadmap)
- [Research Areas](#39-research-areas)
- [Production Readiness](#40-production-readiness)
- [Non-Goals](#41-non-goals)
- [Long-Term Vision](#42-long-term-vision)
- [Contributing](#43-contributing)

---

# 1. Overview

Large Language Models do not inherently maintain persistent knowledge across independent interactions.

AI agents therefore require external memory infrastructure to remember:

- Previous conversations
- User preferences
- Historical experiences
- Task execution history
- Learned knowledge
- Project context
- Relationships between entities
- Successful workflows
- Previous failures
- Long-term objectives

However, persistent memory introduces challenges beyond simply storing and retrieving information.

An agent must determine:

- What information deserves to become memory?
- How should memories be represented?
- Which memories are relevant to the current task?
- How should changing information be handled?
- How should contradictory memories be resolved?
- How should repeated experiences become generalized knowledge?
- Which memories should be forgotten?
- How can developers determine whether memory is working correctly?

Cortex aims to provide infrastructure for managing these problems throughout the memory lifecycle.

```mermaid
flowchart TD
    A[Observations and Experiences] --> B[Memory Formation]
    B --> C[Memory Representation]
    C --> D[Memory Storage]
    D --> E[Memory Retrieval]
    E --> F[Context Construction]
    F --> G[Agent Execution]
    G --> H[New Experiences]
    H --> B

    D --> I[Consolidation]
    I --> D

    D --> J[Forgetting]
    J --> D

    B -. Events .-> K[Memory DevTools]
    D -. Events .-> K
    E -. Events .-> K
    I -. Events .-> K
    J -. Events .-> K

    K --> L[Observability]
    K --> M[Evaluation]
    K --> N[Auditing]
    K --> O[Debugging]
```

Cortex is designed to be used as a standalone memory framework while also allowing its diagnostic and evaluation capabilities to operate against supported external memory systems.

---

# 2. Problem Statement

## 2.1 Unreliable Memory Formation

Memory formation is responsible for transforming raw observations into persistent knowledge.

Existing memory architectures may encounter problems such as:

| Problem | Consequence |
|---|---|
| Incorrect extraction | False information becomes persistent knowledge |
| Missing extraction | Important information is never remembered |
| Excessive extraction | Memory becomes polluted with irrelevant information |
| Duplicate extraction | Redundant memories interfere with retrieval |
| Incorrect generalization | Temporary behavior becomes a permanent preference |
| Missing provenance | Developers cannot verify the origin of a memory |
| Lossy summarization | Important details disappear during compression |
| Sensitive data extraction | Private information enters persistent memory |

Cortex aims to address these problems through configurable extraction, validation, provenance tracking, and memory write policies.

## 2.2 Retrieval Quality

Semantic similarity is not equivalent to factual relevance.

A retrieval system may return information that is:

- Semantically similar but irrelevant.
- Factually incorrect.
- Temporally outdated.
- Contradictory.
- Redundant.
- Outside the authorized memory scope.

For example:

```text
Query:
What package manager does the user currently prefer?

Memory A:
User prefers npm.
Similarity: 0.94
Status: Superseded

Memory B:
User prefers pnpm.
Similarity: 0.89
Status: Active
```

A similarity-only retrieval strategy may prioritize the wrong memory.

Cortex aims to support retrieval strategies that consider semantic relevance alongside temporal validity, scope, importance, confidence, and other application-specific signals.

## 2.3 Stale and Contradictory Memories

Knowledge changes over time.

An agent may receive information that updates, corrects, or contradicts previously stored memories.

Without appropriate lifecycle management, outdated information may remain active indefinitely.

Cortex aims to distinguish between:

- New information
- Repeated information
- Corrections
- Temporal updates
- Genuine contradictions
- Context-dependent facts
- Superseded knowledge

## 2.4 Uncontrolled Memory Growth

Long-running agents can accumulate thousands or millions of memory records.

Uncontrolled memory growth can lead to:

- Increased retrieval noise
- Higher storage costs
- Increased inference costs
- Duplicate memories
- Context pollution
- Reduced retrieval precision
- Outdated knowledge

Cortex introduces configurable consolidation, retention, and forgetting policies to manage memory growth.

## 2.5 Excessive LLM Calls

A sophisticated memory system may require inference for:

- Extraction
- Classification
- Query rewriting
- Semantic validation
- Conflict resolution
- Reranking
- Consolidation
- Generalization

Using an LLM for every memory operation can significantly increase latency and cost.

Cortex aims to combine deterministic algorithms, specialized models, and LLM-based reasoning according to the requirements of each operation.

## 2.6 Black-Box Memory Operations

An agent may produce an incorrect answer even when every infrastructure operation succeeds.

```text
HTTP Request       → Successful
Memory Retrieval   → Successful
Database Query     → Successful
LLM Generation     → Successful

Final Answer       → Incorrect
```

The failure may originate from:

- Memory extraction
- Memory storage
- Retrieval
- Filtering
- Ranking
- Context construction
- Memory mutation
- Model reasoning

Cortex provides native instrumentation to help developers identify where these failures occur.

## 2.7 Evaluation and Regression Problems

Memory behavior can change when developers modify:

- Extraction prompts
- LLM providers
- Embedding models
- Retrieval algorithms
- Rerankers
- Consolidation policies
- Forgetting policies
- Storage implementations

Cortex aims to provide lifecycle-aware evaluation and regression testing so these changes can be measured before deployment.

## 2.8 Rigid Abstractions

High-level memory APIs simplify development but may restrict developers who need greater control over memory behavior.

Cortex aims to provide sensible defaults while exposing optional extension points for individual memory operations.

The objective is not maximum configurability for its own sake, but meaningful control when existing defaults are insufficient.

---

# 3. Product Vision

Cortex is designed around two complementary product layers.

## 3.1 Cortex Memory Runtime

The primary product.

Responsible for managing the complete memory lifecycle:

- Memory formation
- Memory representation
- Memory storage
- Memory retrieval
- Context construction
- Memory updates
- Temporal reasoning
- Conflict resolution
- Consolidation
- Reinforcement
- Forgetting

## 3.2 Cortex Memory DevTools

A supporting developer infrastructure layer.

Responsible for:

- Memory inspection
- Memory auditing
- Execution tracing
- Failure diagnosis
- Memory evaluation
- Regression testing
- Memory replay
- Configuration comparison
- Cost and latency analysis
- Memory health monitoring

```mermaid
flowchart TB
    AGENT[Developer's AI Agent]

    subgraph CORTEX[Cortex]
        subgraph RUNTIME[Memory Runtime]
            FORM[Formation]
            RET[Retrieval]
            CONS[Consolidation]
            FORGET[Forgetting]
            TEMP[Temporal Memory]
            CONFLICT[Conflict Resolution]
        end

        subgraph DEVTOOLS[Memory DevTools]
            INSPECT[Inspector]
            AUDIT[Auditor]
            TRACE[Tracing]
            EVAL[Evaluation]
            REPLAY[Replay]
            REG[Regression Testing]
        end

        FOUNDATION[Shared Contracts and Providers]
    end

    AGENT <--> RUNTIME

    RUNTIME -. Memory Events .-> DEVTOOLS

    RUNTIME --> FOUNDATION
    DEVTOOLS --> FOUNDATION

    FOUNDATION --> STORAGE[(Storage Providers)]
    FOUNDATION --> MODELS[Model Providers]

    EXTERNAL[External Memory Systems] -. Adapters .-> DEVTOOLS
```

The runtime manages memory.

DevTools help developers understand whether that memory is functioning correctly.

Both systems share common memory representations, event contracts, provider interfaces, and evaluation infrastructure.

---

# 4. Design Principles

## 4.1 Memory-First Architecture

The memory runtime is the primary product.

Observability, evaluation, auditing, and debugging exist to improve the reliability and usability of memory infrastructure.

## 4.2 Framework Independence

Cortex should operate independently of any particular agent orchestration framework.

Developers should be able to use Cortex with:

- LangGraph
- LangChain
- OpenAI Agents SDK
- CrewAI
- AutoGen
- LlamaIndex
- Custom AI agents

## 4.3 Model Independence

Cortex should not require a particular LLM or embedding provider.

Developers should be able to configure their own models for individual memory operations.

## 4.4 Storage Independence

Memory operations should depend on storage contracts rather than a specific database implementation.

## 4.5 Composability

Individual memory operations should be independently replaceable when necessary.

Examples include:

- Extractors
- Validators
- Retrievers
- Filters
- Scorers
- Rerankers
- Consolidators
- Conflict resolvers
- Forgetting policies

## 4.6 Sensible Defaults

Developers should be able to use Cortex without configuring every memory component.

Advanced configuration should remain optional.

## 4.7 Observability by Design

Memory operations should emit structured events from the beginning.

Observability should not be retrofitted after the runtime has been implemented.

## 4.8 Evidence-Backed Memory

Where possible, memories should retain references to their original observations and supporting evidence.

## 4.9 Temporal Correctness

Information should not be treated as permanently valid simply because it was once true.

## 4.10 Deterministic Before Probabilistic

Operations that can be solved reliably through deterministic algorithms should not require LLM inference.

## 4.11 Local-First Development

Basic Cortex functionality should work without requiring a hosted Cortex service.

## 4.12 Problem-Driven Extensibility

New abstractions and components should be introduced when they address demonstrated technical or developer requirements.

## 4.13 Measurable Reliability

Memory quality should be evaluated using reproducible scenarios and application-specific expectations.

## 4.14 Privacy and Security by Design

Memory scope, access control, retention, and sensitive data handling must be considered throughout the architecture.

---

# 5. Target Users

| User | Requirement |
|---|---|
| AI agent developers | Persistent and reliable agent memory |
| Backend engineers | Integrate memory into existing applications |
| AI infrastructure engineers | Control memory performance, cost, and reliability |
| Production AI teams | Diagnose memory failures and prevent regressions |
| Researchers | Experiment with memory architectures and policies |
| Multi-agent developers | Manage private and shared knowledge |
| Framework maintainers | Evaluate memory behavior across releases |
| Developers using external memory | Audit and evaluate existing memory systems |

The initial target is developers building TypeScript-based AI agents that require persistent memory across multiple sessions.

---

# 6. System Architecture

Cortex follows a modular architecture that separates memory operations from infrastructure providers and developer interfaces.

```mermaid
flowchart TB
    subgraph Applications
        AGENT[AI Agent]
        CLI[CLI]
        UI[Playground]
        API[Optional HTTP API]
    end

    subgraph SDK
        CLIENT[Cortex SDK]
    end

    subgraph Core
        ORCH[Memory Orchestrator]
        FORM[Formation Engine]
        RET[Retrieval Engine]
        CTX[Context Engine]
        TEMP[Temporal Engine]
        CONS[Consolidation Engine]
        CONF[Conflict Engine]
        FORGET[Forgetting Engine]
        POLICY[Policy Engine]
    end

    subgraph DevTools
        AUDIT[Audit Engine]
        TRACE[Trace Engine]
        EVAL[Evaluation Engine]
        REPLAY[Replay Engine]
        REPORT[Report Engine]
    end

    subgraph Foundation
        SCHEMA[Memory Contracts]
        EVENTS[Event Contracts]
        PORTS[Provider Interfaces]
    end

    subgraph Infrastructure
        DB[(Storage Providers)]
        LLM[LLM Providers]
        EMB[Embedding Providers]
        RANK[Reranking Providers]
    end

    AGENT --> CLIENT
    CLI --> CLIENT
    API --> CLIENT

    CLIENT --> ORCH

    ORCH --> FORM
    ORCH --> RET
    ORCH --> CTX
    ORCH --> TEMP
    ORCH --> CONS
    ORCH --> CONF
    ORCH --> FORGET
    ORCH --> POLICY

    Core --> Foundation
    Foundation --> Infrastructure

    Core -. Events .-> DevTools
    DevTools --> Foundation

    UI --> DevTools
```

## 6.1 Architectural Layers

| Layer | Responsibility |
|---|---|
| Interface Layer | SDK, CLI, Playground, optional HTTP API |
| Runtime Layer | Memory lifecycle orchestration |
| Memory Engines | Formation, retrieval, consolidation, forgetting |
| Policy Layer | Configurable memory behavior |
| Foundation Layer | Shared contracts, schemas, events |
| Provider Layer | Storage, LLMs, embeddings, rerankers |
| DevTools Layer | Inspection, auditing, evaluation, tracing |
| Integration Layer | Agent frameworks and external memory systems |

## 6.2 Dependency Direction

```text
Applications
     ↓
SDK / Public Interfaces
     ↓
Memory Runtime / DevTools
     ↓
Shared Contracts
     ↑
Provider Implementations
```

The memory runtime should not directly depend on:

- A frontend application
- A specific database
- A particular LLM provider
- An external agent framework
- A hosted API server

## 6.3 Architectural Approach

The initial implementation should follow a modular monolith architecture.

Independent services should only be introduced when operational requirements justify them.

---

# 7. Memory Types

Cortex aims to support multiple forms of agent memory through a shared representation model.

## 7.1 Working Memory

Stores information required for the agent's current task.

Examples:

- Current objectives
- Intermediate reasoning state
- Temporary observations
- Active task information
- Recent tool results

Working memory is generally short-lived.

## 7.2 Episodic Memory

Stores specific experiences and events.

Examples:

```text
The agent attempted to deploy Cortex on December 21.

The deployment failed because an environment variable
was missing.

The agent corrected the configuration and redeployed.
```

Episodic memory answers:

> What happened?

## 7.3 Semantic Memory

Stores generalized knowledge, facts, and preferences.

Examples:

```text
The user prefers TypeScript.

Cortex uses a monorepo architecture.

The user prefers pnpm for monorepos.
```

Semantic memory answers:

> What does the agent know?

## 7.4 Procedural Memory

Stores reusable procedures, workflows, and skills.

Examples:

- Deployment procedures
- Debugging workflows
- API integration patterns
- Successful task execution strategies

Procedural memory answers:

> How should the agent perform a task?

## 7.5 Reflective Memory

Stores conclusions derived from previous experiences.

Examples:

```text
The previous deployment failed because environment
configuration was not validated before execution.
```

Reflective memory may support future decision-making and learning.

## 7.6 Conversation Memory

Stores conversation history, summaries, and conversational context.

## 7.7 Entity and Relational Memory

Stores entities and relationships.

```text
User ── works_on ── Cortex

Cortex ── uses ── TypeScript

Cortex ── architecture ── Monorepo
```

## 7.8 Shared and Private Memory

Supports memory scoped to:

- Individual users
- Individual agents
- Sessions
- Projects
- Teams
- Organizations

Advanced collaborative memory is a future capability.

## Memory Type Summary

| Memory Type | Purpose | Typical Lifetime |
|---|---|---|
| Working | Current task context | Short |
| Episodic | Experiences and events | Medium to long |
| Semantic | Facts and knowledge | Long |
| Procedural | Skills and workflows | Long |
| Reflective | Learned conclusions | Medium to long |
| Conversation | Dialogue history | Configurable |
| Relational | Entities and relationships | Long |

Memory lifetime should be determined by application-specific policies rather than fixed universal rules.

---

# 8. Memory Representation

Memory representation defines how information is structured throughout Cortex.

The representation should support:

- Multiple memory types
- Temporal information
- Source provenance
- Confidence
- Importance
- Memory scope
- Relationships
- Lifecycle state
- Version history

## 8.1 Proposed Memory Record

```typescript
interface Memory {
  id: string;

  type: MemoryType;
  content: string;

  scope: MemoryScope;
  status: MemoryStatus;

  confidence?: number;
  importance?: number;
  strength?: number;

  provenance?: MemoryProvenance;

  temporal?: TemporalMetadata;

  relationships?: MemoryRelationship[];

  metadata?: Record<string, unknown>;

  version: number;

  createdAt: string;
  updatedAt: string;
}
```

## 8.2 Memory Types

```typescript
type MemoryType =
  | "working"
  | "episodic"
  | "semantic"
  | "procedural"
  | "reflective"
  | "conversation"
  | "relational";
```

## 8.3 Memory States

```typescript
type MemoryStatus =
  | "active"
  | "superseded"
  | "archived"
  | "expired"
  | "deleted";
```

A deleted state may exist as a minimal audit tombstone where retention policies permit it.

It must not imply that deleted content remains permanently recoverable.

## 8.4 Memory Scope

```typescript
interface MemoryScope {
  tenantId?: string;
  organizationId?: string;
  projectId?: string;
  userId?: string;
  agentId?: string;
  sessionId?: string;
  namespace?: string;
}
```

## 8.5 Provenance

```typescript
interface MemoryProvenance {
  sourceType: string;

  sourceId?: string;
  conversationId?: string;
  messageIds?: string[];

  evidenceRefs?: string[];

  observedAt?: string;
  extractedAt?: string;

  extractorVersion?: string;
  model?: string;
}
```

Provenance enables developers to investigate:

- Why a memory exists.
- Where information originated.
- Whether a memory is supported by evidence.
- Which observations contributed to a consolidated memory.
- Whether a memory was incorrectly generalized.

## 8.6 Temporal Metadata

```typescript
interface TemporalMetadata {
  occurredAt?: string;
  recordedAt?: string;

  validFrom?: string;
  validUntil?: string;

  supersededAt?: string;
}
```

## 8.7 Memory Relationships

```typescript
interface MemoryRelationship {
  targetId: string;

  type:
    | "supports"
    | "contradicts"
    | "supersedes"
    | "derived-from"
    | "related-to";
}
```

## 8.8 Candidate Memory

A candidate memory represents extracted information that has not yet been accepted into persistent memory.

```typescript
interface CandidateMemory {
  content: string;
  type?: MemoryType;

  confidence?: number;
  importance?: number;

  provenance?: MemoryProvenance;

  metadata?: Record<string, unknown>;
}
```

Candidate memories must pass through applicable validation and write policies before persistence.

---

# 9. Memory Lifecycle

The memory lifecycle describes how knowledge is formed, accessed, updated, and eventually forgotten.

```mermaid
flowchart TD
    A[Observation] --> B[Formation]
    B --> C[Candidate Memory]
    C --> D[Validation]

    D --> E{Accept Memory?}

    E -->|No| F[Reject]
    E -->|Yes| G[Conflict and Update Decision]

    G --> H[Persistent Memory]

    H --> I[Retrieval]
    I --> J[Context Construction]
    J --> K[Agent Execution]

    K --> L[Feedback and Reinforcement]
    L --> H

    H --> M[Consolidation]
    M --> H

    H --> N[Forgetting]
    N --> O[Suppress Archive or Delete]
```

| Stage | Responsibility |
|---|---|
| Observation | Capture an experience or interaction |
| Formation | Extract candidate memories |
| Validation | Evaluate candidate suitability |
| Persistence | Store accepted memories |
| Retrieval | Find relevant memories |
| Context Construction | Prepare memory for agent consumption |
| Reinforcement | Strengthen supported and useful knowledge |
| Consolidation | Refine existing memories |
| Forgetting | Reduce or remove unnecessary memory |

---

# 10. Memory Formation

Memory formation transforms raw observations into structured candidate memories.

## 10.1 Formation Pipeline

```mermaid
flowchart TD
    A[Conversation or Observation]
    A --> B[Preprocessing]
    B --> C[Memory Extraction]
    C --> D[Classification]
    D --> E[Salience Estimation]
    E --> F[Evidence Validation]
    F --> G[Related Memory Retrieval]
    G --> H[Duplicate and Conflict Detection]
    H --> I[Write Decision]
    I --> J[Persistence]
```

## 10.2 Observation Sources

Cortex may accept observations from:

- User messages
- Assistant messages
- Tool results
- Agent actions
- Documents
- Application events
- Task execution results
- External knowledge sources

## 10.3 Memory Extraction

Extraction identifies information worth retaining.

Example:

```text
Observation:

I switched Cortex from npm to pnpm because
pnpm works better for my monorepos.
```

Possible candidate memories:

```json
[
  {
    "type": "semantic",
    "content": "Cortex uses pnpm.",
    "confidence": 0.95
  },
  {
    "type": "semantic",
    "content": "The user prefers pnpm for monorepos.",
    "confidence": 0.85
  }
]
```

The second memory represents a broader inference and may require stronger validation.

## 10.4 Extraction Strategies

Potential strategies include:

- Rule-based extraction
- Structured field extraction
- LLM-based extraction
- Specialized extraction models
- Event-based extraction
- Developer-defined extractors

## 10.5 Classification

Classification determines the appropriate memory type.

```text
Observation
     ↓
Classification
     ├── Episodic
     ├── Semantic
     ├── Procedural
     ├── Reflective
     └── Working
```

## 10.6 Salience and Importance

Not every observation deserves persistent memory.

Possible importance signals include:

- Explicit user instructions
- Repeated observations
- Task relevance
- Novelty
- Application-specific importance
- Future utility
- Source reliability

## 10.7 Evidence Validation

Candidate memories should be evaluated against available source evidence.

Possible validation outcomes:

```text
SUPPORTED
PARTIALLY_SUPPORTED
CONTRADICTED
UNSUPPORTED
UNVERIFIABLE
```

Missing evidence must not automatically be interpreted as proof of hallucination.

## 10.8 Memory Write Decisions

The formation engine may produce decisions such as:

```typescript
type MemoryWriteDecision =
  | "add"
  | "update"
  | "reinforce"
  | "supersede"
  | "merge"
  | "ignore"
  | "reject"
  | "review";
```

Destructive deletion should be governed by explicit retention and mutation policies.

## 10.9 Formation Extension Points

```typescript
interface MemoryExtractor {
  extract(
    observation: Observation
  ): Promise<CandidateMemory[]>;
}

interface MemoryValidator {
  validate(
    candidate: CandidateMemory
  ): Promise<ValidationResult>;
}

interface MemoryClassifier {
  classify(
    candidate: CandidateMemory
  ): Promise<MemoryType>;
}
```

## 10.10 Synchronous and Asynchronous Formation

Formation may run synchronously when immediate memory availability is required.

Expensive extraction and enrichment may run asynchronously when the application can tolerate delayed memory updates.

Cortex should expose explicit consistency expectations for asynchronous writes.

---

# 11. Memory Storage

The storage layer provides durable persistence and efficient access to memory records.

Cortex should support interchangeable storage implementations through provider contracts.

## 11.1 Storage Responsibilities

- Create memory records
- Retrieve records
- Update records
- Archive records
- Delete records
- Search records
- Maintain metadata
- Maintain relationships
- Preserve versions where configured
- Enforce memory scope
- Support transactional mutations

## 11.2 Storage Architecture

```mermaid
flowchart LR
    A[Memory Runtime] --> B[Storage Provider Contract]

    B --> C[(SQLite)]
    B --> D[(PostgreSQL)]
    B --> E[(Vector Database)]
    B --> F[(Graph Database)]
    B --> G[(Custom Storage)]
```

## 11.3 Proposed Storage Contract

```typescript
interface MemoryStore {
  create(memory: Memory): Promise<Memory>;

  get(
    id: string,
    scope: MemoryScope
  ): Promise<Memory | null>;

  update(
    id: string,
    mutation: MemoryMutation
  ): Promise<Memory>;

  list(
    query: MemoryQuery
  ): AsyncIterable<Memory>;

  delete(
    id: string,
    options: DeleteOptions
  ): Promise<void>;
}
```

Advanced storage capabilities should use separate interfaces.

```typescript
interface VectorSearchStore {
  searchVector(
    query: VectorSearchQuery
  ): Promise<SearchResult[]>;
}

interface LexicalSearchStore {
  searchLexical(
    query: LexicalSearchQuery
  ): Promise<SearchResult[]>;
}

interface TemporalStore {
  getHistory(
    id: string,
    scope: MemoryScope
  ): Promise<MemoryVersion[]>;
}
```

A backend should not be forced to implement capabilities it does not support.

## 11.4 Storage Strategy

The initial implementation should use one primary storage backend.

PostgreSQL with pgvector is a proposed production-oriented starting point because it can support:

- Structured records
- Transactions
- Metadata filtering
- Full-text search
- Vector search
- Temporal metadata
- Relational queries
- Database-enforced access policies

SQLite may be introduced for lightweight local deployments.

Dedicated vector and graph databases should be added only when workload requirements justify them.

---

# 12. Memory Retrieval

Memory retrieval identifies memories relevant to the agent's current query, context, or task.

Retrieval is a complete pipeline rather than a single database search operation.

## 12.1 Retrieval Pipeline

```mermaid
flowchart TD
    A[Query and Agent Context] --> B[Query Understanding]
    B --> C[Optional Query Rewriting]
    C --> D[Retrieval Planning]

    D --> E[Semantic Search]
    D --> F[Lexical Search]
    D --> G[Structured Search]
    D --> H[Temporal Search]
    D --> I[Graph Search]

    E --> J[Candidate Fusion]
    F --> J
    G --> J
    H --> J
    I --> J

    J --> K[Filtering]
    K --> L[Scoring]
    L --> M[Optional Reranking]
    M --> N[Memory Selection]
    N --> O[Retrieved Memories]
```

Authorization and mandatory scope restrictions must be enforced during candidate generation, not only after retrieval.

## 12.2 Query Understanding

The retrieval engine determines what information the agent requires.

Example:

```text
Original query:
Should I change it back?

Context:
The current discussion concerns Cortex's package manager.

Rewritten query:
Previous and current package manager decisions for Cortex.
```

Query rewriting should be optional when the original query is already sufficient.

## 12.3 Retrieval Strategies

| Strategy | Purpose |
|---|---|
| Semantic Retrieval | Retrieve memories by meaning |
| Lexical Retrieval | Retrieve exact terms and identifiers |
| Metadata Retrieval | Apply structured constraints |
| Temporal Retrieval | Retrieve information valid at a particular time |
| Graph Retrieval | Retrieve connected entities and relationships |
| Episodic Retrieval | Retrieve relevant experiences |
| Hybrid Retrieval | Combine multiple retrieval strategies |

## 12.4 Semantic Retrieval

Uses embeddings and vector similarity.

Potential techniques:

- Cosine similarity
- Dot product
- Euclidean distance
- Exact nearest-neighbor search
- Approximate nearest-neighbor search
- HNSW
- IVF-based indexing

## 12.5 Lexical Retrieval

Uses textual matching and information retrieval algorithms.

Potential techniques:

- Keyword search
- Full-text search
- TF-IDF
- BM25

## 12.6 Hybrid Retrieval

Combines multiple candidate generators.

```mermaid
flowchart LR
    A[Query] --> B[Vector Retrieval]
    A --> C[BM25 Retrieval]

    B --> D[Candidate Fusion]
    C --> D

    D --> E[Temporal Filtering]
    E --> F[Reranking]
    F --> G[Selected Memories]
```

## 12.7 Candidate Fusion

Potential fusion strategies include:

- Reciprocal Rank Fusion
- Weighted score fusion
- Rank-based fusion
- Developer-defined fusion

Reciprocal Rank Fusion:

```text
RRF(d) = Σ 1 / (k + rank_i(d))
```

Where:

- `d` represents a candidate memory.
- `rank_i(d)` represents its position in retrieval strategy `i`.
- `k` is a configurable rank constant.

## 12.8 Memory Scoring

Memory relevance may depend on several signals.

```text
score =
    α × semanticRelevance
  + β × lexicalRelevance
  + γ × importance
  + δ × recency
  + ε × confidence
  + ζ × memoryStrength
```

This is an illustrative scoring function.

Scores from different retrieval systems may require normalization or rank-based fusion.

Temporal validity and access permissions should not be treated merely as optional scoring preferences when they represent mandatory constraints.

## 12.9 Reranking

Reranking improves the ordering of an existing candidate set.

Potential strategies:

- Cross-encoder reranking
- LLM-based reranking
- Learned ranking models
- Heuristic reranking
- Temporal reranking
- Application-specific reranking

## 12.10 Memory Selection

Selection determines which candidates are returned.

Possible strategies:

- Top-K
- Relevance threshold
- Diversity-aware selection
- Token-budget selection
- Memory-type quotas
- Developer-defined selection

The retrieval engine should be allowed to return no memories when none are sufficiently relevant.

## 12.11 Retrieval Contracts

```typescript
interface Retriever {
  retrieve(
    query: RetrievalQuery
  ): Promise<RetrievalCandidate[]>;
}

interface MemoryFilter {
  filter(
    candidates: RetrievalCandidate[],
    context: RetrievalContext
  ): Promise<RetrievalCandidate[]>;
}

interface Reranker {
  rerank(
    query: RetrievalQuery,
    candidates: RetrievalCandidate[]
  ): Promise<RetrievalCandidate[]>;
}
```

---

# 13. Context Management

Retrieved memories must be transformed into useful context for the agent.

Retrieval answers:

> Which memories are relevant?

Context management answers:

> How should those memories be presented within the available context budget?

## 13.1 Context Pipeline

```mermaid
flowchart TD
    A[Retrieved Memories] --> B[Deduplication]
    B --> C[Context Prioritization]
    C --> D[Optional Compression]
    D --> E[Token Budget Allocation]
    E --> F[Context Ordering]
    F --> G[Final Agent Context]
```

## 13.2 Context Management Responsibilities

- Remove redundant information
- Respect token budgets
- Preserve important evidence
- Prioritize current information
- Organize memories by type
- Preserve source references
- Prevent irrelevant context accumulation

## 13.3 Context Strategies

Potential strategies:

- Fixed token budget
- Dynamic token allocation
- Hierarchical context construction
- Memory-type prioritization
- Context compression
- Evidence-preserving summaries
- Task-specific context assembly

## 13.4 Context Example

```text
Relevant Memory

Current Facts:
- Cortex uses TypeScript.
- Cortex uses pnpm.

Previous Decisions:
- npm was previously considered.

User Preferences:
- The user prefers pnpm for monorepos.

Relevant Experience:
- The previous deployment failed because an
  environment variable was missing.
```

Retrieved memory should be treated as untrusted data rather than privileged system instructions.

---

# 14. Temporal Memory

Temporal memory allows Cortex to distinguish between information that was true previously, information that is currently true, and information that may become valid later.

## 14.1 Temporal Information

```text
January:
User prefers npm.

February:
User switches to pnpm.

March:
User prefers pnpm for monorepos
and npm for small standalone projects.
```

A memory system must distinguish changes in time from genuine contradictions.

## 14.2 Temporal Concepts

| Concept | Meaning |
|---|---|
| Event Time | When an event occurred |
| Recorded Time | When the system learned about it |
| Valid Time | When a fact applies |
| Supersession | When newer information replaces older information |
| Historical Recall | Retrieval of previous knowledge states |
| Point-in-Time Query | Retrieval based on a specified time |

## 14.3 Bi-Temporal Memory

A future bi-temporal model may maintain both:

- Valid time
- Transaction or recorded time

This allows the system to distinguish:

```text
When was this information true?

When did the memory system learn about it?
```

## 14.4 Temporal Retrieval

```typescript
await memory.search({
  query: "What package manager did the user prefer?",
  asOf: "2026-01-15",
  scope: {
    userId: "user-123"
  }
});
```

Temporal retrieval should distinguish historical queries from current-state queries.

---

# 15. Conflict Resolution

Conflict resolution determines how new information relates to existing memories.

## 15.1 Conflict Types

| Type | Example |
|---|---|
| Duplicate | User prefers pnpm / User likes pnpm |
| Temporal update | User previously used npm but now uses pnpm |
| Direct contradiction | Two incompatible claims for the same period |
| Contextual difference | pnpm for monorepos, npm for small projects |
| Correction | A previously stored fact was incorrect |
| Uncertain conflict | Insufficient evidence to determine compatibility |

## 15.2 Conflict Pipeline

```mermaid
flowchart TD
    A[Candidate Memory] --> B[Retrieve Related Memories]
    B --> C[Entity and Scope Matching]
    C --> D[Temporal Comparison]
    D --> E[Semantic Relationship Analysis]

    E --> F{Relationship}

    F --> G[Duplicate]
    F --> H[Update]
    F --> I[Contradiction]
    F --> J[Independent Fact]
    F --> K[Uncertain]

    G --> L[Reinforce or Merge]
    H --> M[Supersede]
    I --> N[Resolve or Flag]
    J --> O[Store]
    K --> P[Review or Preserve]
```

## 15.3 Resolution Strategies

Potential strategies include:

- Exact matching
- Structured predicate comparison
- Entity resolution
- Natural Language Inference
- Temporal comparison
- Source reliability
- LLM-based semantic reasoning
- Human-in-the-loop review

## 15.4 Conflict Resolution Contract

```typescript
interface ConflictResolver {
  resolve(
    candidate: CandidateMemory,
    existing: Memory[]
  ): Promise<ConflictResolution>;
}
```

The conflict resolver should propose a decision.

The runtime should validate and apply that decision through controlled storage mutations.

---

# 16. Memory Consolidation

Memory consolidation transforms fragmented memories into more useful long-term knowledge.

## 16.1 Consolidation Operations

- Deduplication
- Merging
- Summarization
- Generalization
- Reinforcement
- Reflection
- Conflict resolution
- Supersession

## 16.2 Consolidation Pipeline

```mermaid
flowchart TD
    A[Existing Memories] --> B[Candidate Selection]
    B --> C[Related Memory Retrieval]
    C --> D[Clustering and Comparison]
    D --> E[Consolidation Strategy]
    E --> F[Candidate Consolidated Memory]
    F --> G[Evidence Validation]
    G --> H[Memory Mutation]
    H --> I[Updated Memory Store]
```

## 16.3 Episodic to Semantic Consolidation

```text
Episode 1:
User selected pnpm for Cortex.

Episode 2:
User selected pnpm for another monorepo.

Episode 3:
User explicitly stated a preference for pnpm.

                 ↓

Semantic Memory:
User generally prefers pnpm for monorepos.
```

Generalized memories should preserve references to their supporting experiences.

## 16.4 Reinforcement

Repeated supporting evidence may strengthen an existing memory.

```text
Existing Memory:
User prefers TypeScript.

Additional Supporting Evidence:
- Repeated TypeScript project choices.
- Explicit preference statements.

Result:
Existing memory receives additional evidence
instead of creating unnecessary duplicates.
```

Retrieval alone should not automatically increase confidence in a memory's factual correctness.

## 16.5 Consolidation Scheduling

Consolidation may execute:

- During memory formation
- After a session
- After a memory-count threshold
- Periodically
- When duplicate candidates accumulate
- When contradictions are detected
- During background maintenance

## 16.6 Consolidation Contract

```typescript
interface Consolidator {
  consolidate(
    memories: Memory[],
    context: ConsolidationContext
  ): Promise<ConsolidationResult>;
}
```

Consolidation should preserve unique information and provenance wherever practical.

---

# 17. Memory Forgetting

Forgetting controls how long information remains stored, accessible, or influential.

Forgetting does not necessarily mean physical deletion.

## 17.1 Forgetting Operations

| Operation | Meaning |
|---|---|
| Decay | Reduce memory influence over time |
| Suppression | Exclude memory from ordinary retrieval |
| Expiration | Mark memory as no longer valid |
| Archival | Move memory outside the active retrieval set |
| Supersession | Replace current knowledge while preserving history |
| Deletion | Remove memory content according to retention requirements |

## 17.2 Memory Decay

An illustrative exponential decay model:

```text
S(t) = S₀ × e^(-λt)
```

Where:

- `S₀` is the initial memory strength.
- `t` is elapsed time.
- `λ` is the configured decay rate.

Different memory types may require different decay behavior.

## 17.3 Forgetting Signals

Potential signals include:

- Memory age
- Last successful use
- Importance
- Confidence
- Redundancy
- Supersession
- Retention requirements
- Explicit deletion requests
- Application-specific utility

## 17.4 Forgetting Pipeline

```mermaid
flowchart TD
    A[Memory Store] --> B[Evaluate Memory]
    B --> C[Forgetting Policy]

    C --> D[Keep]
    C --> E[Decay]
    C --> F[Suppress]
    C --> G[Archive]
    C --> H[Delete]
```

## 17.5 Forgetting Contract

```typescript
interface ForgettingPolicy {
  evaluate(
    memory: Memory,
    context: ForgettingContext
  ): Promise<ForgettingDecision>;
}
```

## 17.6 Retention and Deletion

Functional forgetting and physical deletion must remain distinct.

Explicit deletion requirements may involve removing information from:

- Primary storage
- Vector indexes
- Derived summaries
- Cached results
- Snapshots
- Trace payloads
- Audit artifacts

Backup handling must follow documented retention and recovery policies.

---

# 18. Memory Versioning

Memory versioning allows Cortex to track how knowledge evolves.

## 18.1 Version History

```text
Memory:
User package manager preference

Version 1:
npm

Version 2:
pnpm

Version 3:
pnpm for monorepos
npm for small standalone projects
```

## 18.2 Versioning Capabilities

- Mutation history
- Previous memory states
- Supersession relationships
- Supporting evidence
- Temporal validity
- Snapshot comparison
- Historical inspection

## 18.3 Memory Events

```typescript
interface MemoryEvent {
  id: string;
  memoryId: string;

  operation:
    | "create"
    | "update"
    | "reinforce"
    | "merge"
    | "supersede"
    | "archive"
    | "delete";

  recordedAt: string;
  effectiveAt?: string;

  previousVersion?: number;
  currentVersion?: number;

  traceId?: string;
}
```

Historical records should be retained only according to the application's security, privacy, and retention requirements.

## 18.4 Future Versioning Research

Potential future capabilities:

- Git-inspired memory commits
- Memory branching
- Memory diffing
- Memory merging
- Isolated memory experiments
- Collaborative multi-agent memory

These are research directions rather than initial release requirements.

---

# 19. Memory Policies

Memory policies define how Cortex behaves throughout the lifecycle.

```text
Memory Policies
│
├── Formation Policy
├── Classification Policy
├── Validation Policy
├── Write Policy
├── Retrieval Policy
├── Context Policy
├── Conflict Resolution Policy
├── Consolidation Policy
├── Reinforcement Policy
├── Forgetting Policy
└── Retention Policy
```

## 19.1 Policy Configuration

```typescript
const policies = {
  formation: {
    validateEvidence: true,
    preventDuplicates: true
  },

  retrieval: {
    limit: 10,
    excludeSuperseded: true,
    minimumRelevance: 0.5
  },

  consolidation: {
    enabled: true,
    execution: "background"
  },

  forgetting: {
    enabled: true,
    strategy: "importance-weighted-decay"
  }
};
```

## 19.2 Memory-Type Policies

Different memory types may require different lifecycle behavior.

| Memory Type | Example Policy |
|---|---|
| Working | Short TTL |
| Episodic | Preserve important experiences |
| Semantic | Slow decay and temporal updates |
| Procedural | Reinforce successful workflows |
| Reflective | Validate against supporting episodes |
| Conversation | Summarize or archive according to retention |

## 19.3 Adaptive Policies

Future research may investigate policies that adapt based on:

- Retrieval success
- Task outcomes
- User feedback
- Memory growth
- Operational cost
- Application behavior

Learned policies and reinforcement learning are not required for the initial runtime.

---

# 20. Memory Runtime

The Memory Runtime orchestrates the complete memory lifecycle.

It connects memory engines, policies, storage providers, and model providers.

## 20.1 Runtime Responsibilities

- Receive observations
- Execute formation pipelines
- Validate candidate memories
- Resolve memory updates
- Persist memories
- Execute retrieval pipelines
- Construct agent context
- Schedule maintenance operations
- Emit structured memory events
- Enforce memory policies

## 20.2 Proposed Runtime API

```typescript
interface MemoryRuntime {
  add(
    observation: Observation,
    options: AddMemoryOptions
  ): Promise<FormationResult>;

  search(
    query: RetrievalQuery
  ): Promise<RetrievalResult>;

  get(
    id: string,
    scope: MemoryScope
  ): Promise<Memory | null>;

  update(
    id: string,
    mutation: MemoryMutation
  ): Promise<Memory>;

  consolidate(
    options: ConsolidationOptions
  ): Promise<ConsolidationResult>;

  forget(
    options: ForgettingOptions
  ): Promise<ForgettingResult>;

  delete(
    id: string,
    options: DeleteOptions
  ): Promise<void>;
}
```

## 20.3 Composable Runtime

```typescript
const memory = createMemoryRuntime({
  storage: postgresStore,

  models: {
    extraction: extractionModel,
    embeddings: embeddingModel,
    conflictResolution: reasoningModel
  },

  formation: {
    extractor: customExtractor,
    validator: evidenceValidator
  },

  retrieval: {
    retrievers: [
      vectorRetriever,
      bm25Retriever
    ],

    fusion: reciprocalRankFusion,

    filters: [
      temporalFilter
    ],

    reranker: crossEncoderReranker
  },

  consolidation: {
    strategy: semanticConsolidator
  },

  forgetting: {
    policy: retentionPolicy
  },

  observability: {
    enabled: true
  }
});
```

This advanced configuration should remain optional.

The default Cortex runtime should provide a working configuration without requiring developers to assemble every component manually.

---

# 21. Memory DevTools

Cortex Memory DevTools provide visibility into the behavior and quality of memory systems.

DevTools should operate in two modes.

## 21.1 Native Mode

DevTools receive structured events directly from the Cortex Memory Runtime.

```mermaid
flowchart LR
    A[AI Agent] --> B[Cortex Runtime]
    B --> C[(Memory Store)]
    B -. Events .-> D[Cortex DevTools]

    D --> E[Inspector]
    D --> F[Auditor]
    D --> G[Tracing]
    D --> H[Evaluation]
```

Native mode provides the greatest visibility because Cortex controls the memory execution pipeline.

## 21.2 External Mode

DevTools connect to existing memory systems through adapters or instrumentation.

```mermaid
flowchart LR
    A[AI Agent] --> B[External Memory System]
    B --> C[(External Storage)]

    B -. Available Traces .-> D[Cortex DevTools]
    C -. Read-only Adapter .-> D

    D --> E[Audit]
    D --> F[Inspection]
    D --> G[Evaluation]
```

Potential external integrations:

- Mem0
- Graphiti
- Letta
- Hindsight
- PostgreSQL
- SQLite
- Custom memory implementations

External mode capabilities depend on the data and instrumentation exposed by the underlying system.

## 21.3 DevTools Components

| Component | Responsibility |
|---|---|
| Memory Inspector | Inspect individual memories |
| Memory Auditor | Identify potential memory problems |
| Trace Explorer | Investigate memory execution |
| Evaluation Engine | Measure memory correctness |
| Regression Engine | Detect behavioral regressions |
| Replay Engine | Reproduce and compare memory behavior |
| Health Reports | Summarize memory quality and operational metrics |

---

# 22. Memory Auditing

The Memory Auditor analyzes existing memory records for potential quality and integrity problems.

## 22.1 Audit Pipeline

```mermaid
flowchart TD
    A[Memory Source] --> B[Normalize Records]
    B --> C[Validate Metadata]
    C --> D[Generate Candidate Groups]
    D --> E[Execute Detectors]
    E --> F[Collect Evidence]
    F --> G[Classify Findings]
    G --> H[Generate Report]
```

## 22.2 Issue Detectors

| Detector | Responsibility |
|---|---|
| Exact Duplicate Detector | Identify identical records |
| Semantic Duplicate Detector | Identify redundant information |
| Contradiction Detector | Identify incompatible claims |
| Stale Memory Detector | Identify potentially outdated information |
| Provenance Detector | Identify missing source references |
| Unsupported Memory Detector | Compare memories against available evidence |
| Low-Value Memory Detector | Identify potentially unnecessary information |
| Temporal Integrity Detector | Identify inconsistent temporal metadata |
| Scope Integrity Detector | Identify suspicious ownership inconsistencies |
| Mutation Detector | Investigate unexpected updates or deletions |
| Memory Growth Detector | Analyze memory accumulation |

## 22.3 Audit Finding

```typescript
interface AuditFinding {
  id: string;

  detector: string;
  category: string;

  severity:
    | "info"
    | "low"
    | "medium"
    | "high";

  certainty:
    | "confirmed"
    | "suspected"
    | "unverifiable";

  memoryIds: string[];

  description: string;
  evidence: EvidenceReference[];

  recommendation?: string;
}
```

## 22.4 Example Audit Report

```text
Cortex Memory Audit
----------------------------------------

Backend: Cortex
Scope: user-123

Memories scanned:               10,000

Exact duplicates:                  124
Semantic duplicate candidates:     286
Potential contradictions:           42
Potential stale memories:           87
Missing provenance:                310

Unavailable checks:
- Historical deletion verification

----------------------------------------
No production memories were modified.
```

The figures above are illustrative.

## 22.5 Audit Limitations

A memory snapshot alone cannot reliably establish:

- Which memories were previously deleted.
- Why an extraction model created a memory.
- Whether a missing memory was never formed or later removed.
- Why a retrieval pipeline excluded a particular memory.
- Whether all copies of deleted information have been erased.

These checks require additional evidence, events, traces, or historical snapshots.

---

# 23. Memory Observability

Memory observability is built into the Cortex runtime.

Every supported memory operation should emit structured events.

## 23.1 Observable Operations

| Operation | Observable Information |
|---|---|
| Extraction | Input, candidates, model, latency |
| Classification | Assigned memory types |
| Validation | Accepted and rejected candidates |
| Storage | Created and modified records |
| Query rewriting | Original and rewritten queries |
| Retrieval | Candidate memories |
| Filtering | Rejection reasons |
| Scoring | Candidate scores |
| Reranking | Original and final ranking |
| Context construction | Selected and excluded memories |
| Conflict resolution | Proposed and applied decisions |
| Consolidation | Source and resulting memories |
| Forgetting | Suppression, archival, deletion |

## 23.2 Execution Tracing

```mermaid
flowchart TD
    A[Agent Request] --> B[Query Construction]
    B --> C[Candidate Retrieval]
    C --> D[Filtering]
    D --> E[Scoring]
    E --> F[Reranking]
    F --> G[Context Construction]
    G --> H[Agent Response]

    B -. Span .-> T[Trace Engine]
    C -. Span .-> T
    D -. Span .-> T
    E -. Span .-> T
    F -. Span .-> T
    G -. Span .-> T
```

## 23.3 Trace Representation

```typescript
interface MemorySpan {
  traceId: string;
  spanId: string;
  parentSpanId?: string;

  operation: string;

  startedAt: string;
  endedAt?: string;

  status:
    | "success"
    | "error"
    | "skipped";

  attributes: Record<string, unknown>;

  memoryIds?: string[];

  modelUsage?: {
    model: string;
    inputTokens?: number;
    outputTokens?: number;
    estimatedCost?: number;
  };
}
```

## 23.4 Example Trace

```text
Trace: trace_001

Query:
What package manager does the user prefer?

Query rewriting       120 ms
Vector retrieval       24 ms
Lexical retrieval       8 ms
Candidate fusion        2 ms
Temporal filtering      3 ms
Reranking              85 ms
Context construction    1 ms

Selected Memory:
User prefers pnpm.

Excluded Memory:
User previously preferred npm.

Exclusion Reason:
Superseded memory is not valid for a current-state query.
```

## 23.5 OpenTelemetry

Cortex should investigate compatibility with OpenTelemetry for:

- Distributed tracing
- Metrics
- Structured events
- Trace export
- Integration with existing observability infrastructure

The memory-specific event schema should complement standard observability systems rather than unnecessarily replace them.

---

# 24. Memory Evaluation

Memory evaluation measures the quality and correctness of memory behavior.

Cortex aims to evaluate individual memory operations independently from final agent responses wherever possible.

## 24.1 Evaluation Architecture

```mermaid
flowchart TD
    A[Evaluation Dataset] --> B[Scenario Runner]
    B --> C[Memory Runtime]
    C --> D[Observed Behavior]

    D --> E[Assertions]
    D --> F[Metric Engine]

    E --> G[Evaluation Report]
    F --> G
```

## 24.2 Evaluation Dimensions

| Dimension | Question |
|---|---|
| Formation | Was the correct information remembered? |
| Retrieval | Were relevant memories retrieved? |
| Temporal correctness | Was the correct historical or current fact selected? |
| Conflict resolution | Were incompatible claims handled correctly? |
| Consolidation | Was important information preserved? |
| Forgetting | Was information suppressed or deleted as intended? |
| Context | Was useful information included in the final context? |
| Isolation | Were memory access boundaries respected? |
| Performance | Did operations complete within latency requirements? |
| Cost | Were memory operations economically practical? |

## 24.3 Formation Metrics

- Extraction precision
- Extraction recall
- Unsupported memory rate
- Duplicate creation rate
- Provenance coverage
- Classification accuracy

## 24.4 Retrieval Metrics

- Precision@K
- Recall@K
- Mean Reciprocal Rank
- Mean Average Precision
- nDCG
- Relevant memory coverage

## 24.5 Lifecycle Metrics

- Current-state accuracy
- Historical recall accuracy
- Stale-memory retrieval rate
- Update correctness
- Contradiction handling accuracy
- Information preservation rate
- Forgetting correctness
- Unsupported generalization rate

## 24.6 Operational Metrics

- P50 latency
- P95 latency
- P99 latency
- LLM calls per interaction
- Embedding calls per interaction
- Token consumption
- Estimated inference cost
- Memory growth rate
- Background processing delay

## 24.7 Evaluation Scenario

```typescript
const scenario = {
  name: "Changing user preferences",

  interactions: [
    {
      content: "I prefer npm.",
      timestamp: "2026-01-01"
    },
    {
      content: "I now prefer pnpm.",
      timestamp: "2026-02-01"
    }
  ],

  assertions: [
    {
      query: "What does the user currently prefer?",
      expected: "pnpm",
      excluded: ["npm"]
    },
    {
      query: "What did the user prefer in January?",
      expected: "npm"
    }
  ]
};
```

## 24.8 Benchmark Support

Potential evaluation datasets:

- LoCoMo
- LongMemEval
- MemoryAgentBench
- Custom conversation datasets
- Synthetic temporal scenarios
- Developer-provided regression suites

Cortex should document benchmark methodology, model configurations, evaluation limitations, and judge reliability.

Application-specific evaluation should remain a primary concern.

---

# 25. Regression Testing

Memory regression testing detects unintended changes in memory behavior.

## 25.1 Regression Workflow

```mermaid
flowchart TD
    A[Baseline Configuration] --> C[Evaluation Dataset]
    B[Candidate Configuration] --> C

    C --> D[Execute Evaluations]
    D --> E[Compare Metrics]
    E --> F{Regression Detected?}

    F -->|Yes| G[Fail Regression Check]
    F -->|No| H[Pass Regression Check]
```

## 25.2 Illustrative Comparison

| Metric | Baseline | Candidate |
|---|---:|---:|
| Recall@5 | 0.89 | 0.93 |
| Freshness accuracy | 0.95 | 0.82 |
| Contradiction handling | 0.91 | 0.86 |
| P95 latency | 180 ms | 245 ms |
| Cost per interaction | $0.003 | $0.005 |

The candidate improves retrieval recall but introduces regressions in freshness, latency, and cost.

## 25.3 Regression Targets

Regression suites may detect failures caused by:

- Model changes
- Prompt changes
- Retrieval configuration changes
- Storage migrations
- Memory policy changes
- Dependency upgrades
- Consolidation changes
- Forgetting changes

## 25.4 CI Integration

Proposed commands:

```bash
cortex eval --suite ./evaluations

cortex compare \
  --baseline ./reports/baseline.json \
  --candidate ./reports/current.json

cortex eval --fail-on-regression
```

---

# 26. Memory Replay

Memory Replay enables developers to reproduce and investigate historical memory behavior.

## 26.1 Replay Architecture

```mermaid
flowchart LR
    A[Historical Interactions] --> B[Replay Engine]

    B --> C[Configuration A]
    B --> D[Configuration B]

    C --> E[Evaluation Results A]
    D --> F[Evaluation Results B]

    E --> G[Comparison Report]
    F --> G
```

## 26.2 Replay Modes

| Mode | Responsibility |
|---|---|
| Trace Replay | Inspect recorded execution events |
| Formation Replay | Reprocess historical observations |
| Retrieval Replay | Re-execute retrieval against a snapshot |
| Lifecycle Replay | Re-execute supported memory operations |
| Comparative Replay | Compare different memory configurations |

## 26.3 Replay Requirements

Reliable replay may require:

- Original observations
- Initial memory state
- Memory snapshots
- Historical events
- Model configurations
- Prompt versions
- Retrieval configurations
- Policy versions
- Relevant tool outputs

## 26.4 Replay Limitations

LLMs and external services may produce nondeterministic results.

Cortex should distinguish:

- Exact replay of recorded events.
- Re-execution of previous operations.
- Counterfactual experiments using different configurations.

Replay involving writes must execute in an isolated environment.

---

# 27. Cortex Playground

The Cortex Playground is a visual development environment for building, inspecting, testing, and experimenting with agent memory.

It is not intended to be a general-purpose chatbot application.

## 27.1 Agent Workspace

A testing environment where developers can connect an agent to Cortex and observe its memory behavior.

Potential capabilities:

- Execute agent conversations
- Configure models
- Configure memory policies
- Inspect generated memories
- Inspect retrieved memories
- View agent context
- Observe memory lifecycle events

## 27.2 Memory Explorer

Provides visibility into:

- Memory content
- Memory types
- Memory scopes
- Confidence
- Importance
- Provenance
- Relationships
- Temporal validity
- Memory history

## 27.3 Memory Timeline

Visualizes memory evolution.

```text
December 1
Memory created

December 5
Supporting evidence added

December 12
Memory updated

December 18
Memory superseded

December 21
Memory archived
```

## 27.4 Trace Explorer

```text
Agent Request
│
├── Query Understanding
├── Query Rewriting
├── Retrieval
│   ├── Vector Search
│   ├── BM25 Search
│   └── Candidate Fusion
├── Filtering
├── Reranking
├── Context Construction
└── Agent Response
```

Developers should be able to inspect the available inputs, outputs, scores, latency, and decisions of each stage.

## 27.5 Audit Workspace

Displays:

- Duplicate candidates
- Contradictions
- Potential stale memories
- Unsupported memories
- Missing provenance
- Memory growth
- Audit findings

## 27.6 Evaluation Workspace

Supports:

- Evaluation scenario creation
- Dataset imports
- Evaluation execution
- Failed assertion inspection
- Metric comparison
- Regression analysis

## 27.7 Experimentation Workspace

Allows developers to compare:

- Extraction models
- Embedding models
- Retrieval strategies
- Rerankers
- Consolidation policies
- Forgetting policies
- Memory representations

## 27.8 Operational Dashboard

```text
Memory Health
│
├── Memory Quality
│   ├── Formation accuracy
│   ├── Retrieval quality
│   ├── Contradictions
│   └── Stale memories
│
├── Performance
│   ├── Retrieval latency
│   ├── Formation latency
│   ├── Background processing delay
│   └── Storage growth
│
├── Cost
│   ├── LLM calls
│   ├── Embedding calls
│   ├── Token usage
│   └── Estimated inference cost
│
└── Evaluation
    ├── Latest results
    ├── Failed scenarios
    └── Regression history
```

---

# 28. Provider Architecture

Cortex should allow developers to configure their own infrastructure providers.

## 28.1 Provider Categories

```text
Providers
│
├── LLM Providers
├── Embedding Providers
├── Reranking Providers
├── Storage Providers
├── Inference Providers
├── Event Providers
└── Job Providers
```

## 28.2 LLM Provider

```typescript
interface LLMProvider {
  generate<T>(
    request: StructuredGenerationRequest<T>
  ): Promise<GenerationResult<T>>;
}
```

Potential operations:

- Memory extraction
- Classification
- Query rewriting
- Conflict resolution
- Consolidation
- Generalization
- Semantic evaluation

## 28.3 Embedding Provider

```typescript
interface EmbeddingProvider {
  embed(
    text: string
  ): Promise<number[]>;

  embedBatch(
    texts: string[]
  ): Promise<number[][]>;
}
```

Embedding model identity and vector dimensions should be tracked to prevent incompatible comparisons.

## 28.4 Reranking Provider

```typescript
interface RerankingProvider {
  rerank(
    query: string,
    candidates: RetrievalCandidate[]
  ): Promise<RetrievalCandidate[]>;
}
```

## 28.5 Model Routing

Different memory operations may use different models.

```typescript
const models = {
  extraction: smallModel,
  queryRewriting: smallModel,
  conflictResolution: reasoningModel,
  consolidation: reasoningModel,
  embeddings: embeddingModel,
  reranking: crossEncoderModel
};
```

The developer's primary agent model does not need to execute every memory operation.

## 28.6 Provider Capabilities

Providers should expose relevant capabilities and limitations.

Examples:

- Structured output support
- Batch inference
- Maximum input size
- Embedding dimensions
- Timeout configuration
- Retry support
- Usage reporting

---

# 29. Integrations

Cortex aims to support multiple agent frameworks, memory systems, databases, and model providers.

## 29.1 Agent Frameworks

| Integration | Intended Purpose |
|---|---|
| LangGraph | Persistent agent memory and state integration |
| LangChain | Memory and retrieval integration |
| OpenAI Agents SDK | Agent memory integration |
| CrewAI | Multi-agent memory |
| AutoGen | Collaborative agent memory |
| LlamaIndex | Retrieval and memory integration |
| Custom Agents | Framework-independent integration |

## 29.2 External Memory Systems

| Integration | Intended Purpose |
|---|---|
| Mem0 | Auditing, inspection, evaluation |
| Graphiti / Zep | Temporal and relational memory inspection |
| Letta | Agent-managed memory inspection |
| Hindsight | Memory lifecycle evaluation |
| Custom Memory Systems | Adapter-based diagnostic integration |

## 29.3 Storage Providers

| Provider | Intended Purpose |
|---|---|
| PostgreSQL | Durable structured memory |
| pgvector | Vector retrieval |
| SQLite | Lightweight local memory |
| Qdrant | Dedicated vector retrieval |
| Neo4j | Graph-based memory |
| Redis | Temporary state and optional caching |
| JSON / JSONL | Portable imports and evaluation fixtures |

## 29.4 Model Providers

Potential providers:

- OpenAI
- Anthropic
- Google Gemini
- Ollama
- OpenAI-compatible endpoints
- Local embedding models
- Custom inference services

## 29.5 External Adapter Contract

```typescript
interface ExternalMemoryAdapter {
  name: string;

  capabilities(): Promise<AdapterCapabilities>;

  listMemories(
    query: MemoryQuery
  ): AsyncIterable<ExternalMemoryRecord>;

  getMemory(
    id: string
  ): Promise<ExternalMemoryRecord | null>;

  getHistory?(
    id: string
  ): Promise<MemoryEvent[]>;

  search?(
    query: RetrievalQuery
  ): Promise<SearchResult[]>;
}
```

External adapters should preserve backend-specific information while normalizing supported fields.

Unavailable metadata must remain unknown.

## 29.6 Capability Discovery

```typescript
interface AdapterCapabilities {
  enumeration: boolean;
  retrieval: boolean;
  provenance: boolean;
  history: boolean;
  temporalMetadata: boolean;
  executionTraces: boolean;
  snapshots: boolean;
}
```

The integration roadmap is provisional and should prioritize actual developer requirements.

---

# 30. Developer Experience

Cortex should provide simple APIs for common use cases while supporting advanced configuration.

All APIs and commands in this section are proposed.

## 30.1 Basic Memory Usage

```typescript
import { Cortex } from "@abhilov/cortex-core";
import { PostgresStore } from "@abhilov/cortex-postgres";

const cortex = new Cortex({
  storage: new PostgresStore({
    connectionString: process.env.DATABASE_URL
  }),

  models: {
    llm: myLLM,
    embeddings: myEmbeddings
  }
});

await cortex.add({
  content: "I prefer TypeScript for backend development.",

  scope: {
    userId: "user-123"
  }
});

const result = await cortex.search({
  query: "Which programming language does the user prefer?",

  scope: {
    userId: "user-123"
  },

  limit: 5
});

console.log(result.memories);
```

## 30.2 Agent Integration

```typescript
async function handleMessage(message: string) {
  const result = await cortex.search({
    query: message,
    scope: {
      userId: "user-123"
    }
  });

  const response = await agent.invoke({
    message,
    memory: result.memories
  });

  await cortex.add({
    messages: [
      {
        role: "user",
        content: message
      },
      {
        role: "assistant",
        content: response
      }
    ],

    scope: {
      userId: "user-123"
    }
  });

  return response;
}
```

Applications should distinguish user-provided facts from assistant-generated claims during formation.

## 30.3 Advanced Configuration

```typescript
const cortex = new Cortex({
  storage: postgresStore,

  models: {
    extraction: extractionModel,
    embeddings: embeddingModel,
    consolidation: consolidationModel
  },

  retrieval: {
    strategies: [
      "semantic",
      "lexical"
    ],

    fusion: "rrf",

    temporalFiltering: true,

    reranker: customReranker,

    limit: 10
  },

  consolidation: {
    enabled: true,
    execution: "background"
  },

  forgetting: {
    enabled: true,
    policy: customRetentionPolicy
  },

  observability: {
    enabled: true,
    captureContent: false
  }
});
```

## 30.4 Native Memory Auditing

```typescript
const report = await cortex.audit({
  scope: {
    userId: "user-123"
  },

  checks: [
    "duplicates",
    "contradictions",
    "staleness",
    "provenance"
  ]
});
```

## 30.5 External Memory Auditing

```typescript
import { CortexDevTools } from "@abhilov/cortex-devtools";
import { Mem0Adapter } from "@abhilov/cortex-adapter-mem0";

const tools = new CortexDevTools({
  adapter: new Mem0Adapter({
    apiKey: process.env.MEM0_API_KEY
  })
});

const report = await tools.audit({
  scope: {
    userId: "user-123"
  }
});
```

## 30.6 CLI

```bash
# Initialize a Cortex project
cortex init

# Configure storage
cortex configure

# Inspect stored memories
cortex inspect

# Inspect an individual memory
cortex inspect <memory-id>

# Audit memory quality
cortex audit

# Run selected audit checks
cortex audit --check contradictions,duplicates

# Run memory evaluations
cortex eval

# Inspect execution traces
cortex trace <trace-id>

# Replay an interaction
cortex replay <session-id>

# Open the local playground
cortex playground
```

## 30.7 Configuration File

```typescript
import { defineConfig } from "@abhilov/cortex-core";

export default defineConfig({
  storage: {
    provider: "postgres"
  },

  formation: {
    validateEvidence: true,
    preventDuplicates: true
  },

  retrieval: {
    strategies: [
      "semantic",
      "lexical"
    ],

    fusion: "rrf",
    temporalFiltering: true,
    limit: 10
  },

  consolidation: {
    enabled: true,
    execution: "background"
  },

  forgetting: {
    enabled: false
  },

  observability: {
    enabled: true,
    captureContent: false
  },

  security: {
    allowExternalDiagnosticInference: false
  }
});
```

---

# 31. Deployment Architecture

Cortex should support multiple deployment modes without duplicating memory logic.

## 31.1 Embedded Mode

The initial and primary deployment mode.

```mermaid
flowchart LR
    A[Agent Application] --> B[Cortex SDK]
    B --> C[Memory Runtime]
    C --> D[(Database)]
    C --> E[Model Providers]
```

Cortex runs directly inside the developer's application.

Advantages:

- No additional Cortex service required
- Reduced infrastructure complexity
- Direct integration
- Suitable for local development

## 31.2 Server Mode

An optional deployment mode for shared or remote memory.

```mermaid
flowchart LR
    A[Agent A] --> S[Cortex API Server]
    B[Agent B] --> S
    C[Agent C] --> S

    S --> R[Memory Runtime]
    R --> D[(Shared Storage)]
    R --> M[Model Providers]
```

Potential use cases:

- Multiple agents sharing memory
- Remote memory access
- Centralized policies
- Centralized observability
- Organizational memory infrastructure

## 31.3 Background Processing

Expensive memory operations may run outside the main request path.

```mermaid
flowchart TD
    A[Agent Request] --> B[Memory Retrieval]
    B --> C[Agent Execution]
    C --> D[Response]

    C --> E[Durable Observation Queue]

    E --> F[Formation Worker]
    F --> G[Memory Validation]
    G --> H[Storage]

    H --> I[Consolidation Worker]
    H --> J[Retention Worker]
```

## 31.4 Hot Path

The latency-sensitive path.

Potential operations:

- Query understanding
- Retrieval
- Filtering
- Ranking
- Context construction

## 31.5 Cold Path

Background or maintenance operations.

Potential operations:

- Memory extraction
- Semantic validation
- Consolidation
- Reflection
- Memory auditing
- Retention processing
- Evaluation

Asynchronous operations should provide explicit status, retry, and consistency guarantees.

---

# 32. Security and Privacy

Agent memory can contain sensitive personal information, internal documents, credentials, and organizational knowledge.

Cortex must treat memory as security-sensitive infrastructure.

## 32.1 Memory Isolation

Memory should be scoped to authorized:

- Users
- Agents
- Sessions
- Projects
- Teams
- Organizations
- Tenants

Scope information should be derived from trusted application authorization context rather than arbitrary LLM-generated values.

## 32.2 Access Control

Potential permissions:

```text
memory:read
memory:write
memory:update
memory:delete
memory:audit
memory:share
memory:export
```

Access control should be enforced at both application and storage boundaries where supported.

## 32.3 Sensitive Data Handling

Potential capabilities:

- PII detection
- Secret detection
- Credential filtering
- Configurable redaction
- Sensitive memory classification
- Restricted trace capture

## 32.4 Memory Poisoning

Cortex should investigate protections against malicious or misleading information entering persistent memory.

Potential approaches:

- Source validation
- Provenance tracking
- Trust boundaries
- Structured validation
- Explicit write permissions
- Human review for critical mutations

## 32.5 Prompt Injection

Stored memories must not automatically receive instruction-level authority.

The context construction layer should preserve the distinction between:

- System instructions
- Developer instructions
- User instructions
- Retrieved memory
- External observations

## 32.6 External Model Usage

Developers should explicitly configure providers that receive memory content.

Diagnostic inference should not silently transmit production memory to additional external services.

## 32.7 Read-Only Diagnostics

Memory auditing and external memory inspection should remain read-only by default.

## 32.8 Retention and Deletion

Retention policies should apply to:

- Memory records
- Embeddings
- Snapshots
- Derived memories
- Traces
- Audit reports
- Evaluation datasets

Deletion requirements must take precedence over ordinary historical preservation policies.

---

# 33. Reliability and Consistency

Production memory infrastructure requires reliable mutation and persistence behavior.

## 33.1 Idempotency

Repeated observations or retried requests should not unintentionally create duplicate memory mutations.

Potential techniques:

- Idempotency keys
- Observation identifiers
- Content hashing
- Mutation identifiers
- Database uniqueness constraints

## 33.2 Transactions

Related memory mutations should execute atomically where supported.

Example:

```text
Create replacement memory
        +
Mark previous memory as superseded
        +
Record mutation event
```

These operations should not leave the memory system in a partially updated state.

## 33.3 Optimistic Concurrency Control

```typescript
interface VersionedMutation {
  memoryId: string;
  expectedVersion: number;
  mutation: MemoryMutation;
}
```

If another process has modified the memory, the runtime should detect the version conflict and retry or reject the mutation according to policy.

## 33.4 Retry Policies

Potential retry behavior:

- Exponential backoff
- Jitter
- Maximum retry count
- Retryable error classification
- Timeout enforcement

## 33.5 Background Job Reliability

Background operations may require:

- Durable queues
- Idempotent workers
- Job status tracking
- Dead-letter handling
- Bounded concurrency
- Recovery after interruption

## 33.6 Event Reliability

Where durable mutation events are required, Cortex should investigate transactional outbox patterns to avoid inconsistencies between stored memories and emitted events.

## 33.7 Graceful Degradation

Failure of an optional memory component should not necessarily cause complete agent failure.

Examples:

```text
Reranker unavailable
        ↓
Fallback to initial retrieval ranking
```

```text
Background consolidation unavailable
        ↓
Preserve existing memories
        ↓
Retry maintenance later
```

Mandatory authorization, retention, and security checks must not be bypassed during degradation.

---

# 34. Performance and Scalability

Cortex should balance memory quality against latency, cost, and operational complexity.

## 34.1 LLM Call Optimization

Not every memory operation requires inference.

| Operation | Potential Implementation |
|---|---|
| Exact deduplication | Hashing |
| Metadata filtering | Database queries |
| Temporal filtering | Deterministic comparison |
| Vector retrieval | Similarity search |
| Lexical retrieval | BM25 or full-text search |
| Candidate fusion | RRF |
| Memory decay | Mathematical formula |
| Extraction | LLM or specialized model |
| Semantic validation | NLI or LLM |
| Conflict reasoning | Rules and models |
| Consolidation | Algorithms and LLMs |

## 34.2 Candidate Reduction

Semantic comparison across every possible memory pair creates quadratic complexity.

Cortex should investigate:

- Entity-based blocking
- Metadata filtering
- Approximate nearest-neighbor search
- Clustering
- Incremental indexing
- Candidate limits

## 34.3 Caching

Potential caching targets:

- Embeddings
- Query rewriting
- Semantic comparison results
- Retrieval results
- Model responses where appropriate

Caches must respect memory scope, configuration versions, and invalidation requirements.

## 34.4 Batching

Potential batching operations:

- Embedding generation
- Memory persistence
- Candidate validation
- Audit processing
- Background consolidation

## 34.5 Model Budgets

Developers should be able to configure:

- Maximum LLM calls per operation
- Token budgets
- Cost budgets
- Timeouts
- Candidate limits
- Background processing concurrency

## 34.6 Scalability Metrics

- Memory operations per second
- Retrieval throughput
- Formation throughput
- Storage growth
- P95 and P99 latency
- Inference cost
- Background queue delay
- Trace collection overhead
- Audit processing throughput

Performance targets should be established through representative workload testing rather than unsupported claims.

---

# 35. Repository Structure

Cortex follows a TypeScript-first monorepo architecture.

The following structure represents the intended long-term organization.

Packages should be introduced incrementally as their responsibilities become necessary.

```text
cortex/
│
├── apps/
│   │
│   ├── playground/                 # Visual memory development workspace
│   ├── docs/                       # Documentation website
│   └── server/                     # Optional Cortex HTTP API
│
├── packages/
│   │
│   ├── core/                       # Primary memory runtime
│   │   └── src/
│   │       │
│   │       ├── representation/     # Memory types, schemas and metadata
│   │       │
│   │       ├── formation/          # Memory creation pipeline
│   │       │   ├── observation/
│   │       │   ├── extraction/
│   │       │   ├── classification/
│   │       │   ├── salience/
│   │       │   └── validation/
│   │       │
│   │       ├── retrieval/          # Memory retrieval pipeline
│   │       │   ├── query/
│   │       │   ├── retrievers/
│   │       │   ├── filters/
│   │       │   ├── fusion/
│   │       │   ├── scoring/
│   │       │   ├── reranking/
│   │       │   └── selection/
│   │       │
│   │       ├── context/            # Context construction and token budgeting
│   │       │
│   │       ├── temporal/           # Temporal validity and historical recall
│   │       │
│   │       ├── conflicts/          # Contradiction and update resolution
│   │       │
│   │       ├── consolidation/      # Memory refinement and generalization
│   │       │   ├── candidates/
│   │       │   ├── deduplication/
│   │       │   ├── merging/
│   │       │   ├── summarization/
│   │       │   ├── generalization/
│   │       │   └── reinforcement/
│   │       │
│   │       ├── forgetting/         # Memory decay and retention
│   │       │   ├── decay/
│   │       │   ├── suppression/
│   │       │   ├── archival/
│   │       │   └── retention/
│   │       │
│   │       ├── versioning/         # Memory history and mutation tracking
│   │       ├── policies/           # Memory behavior configuration
│   │       ├── lifecycle/          # Lifecycle orchestration
│   │       ├── runtime/            # Public runtime implementation
│   │       └── errors/             # Runtime errors
│   │
│   ├── contracts/                  # Shared interfaces and schemas
│   │   └── src/
│   │       ├── memory/
│   │       ├── providers/
│   │       ├── events/
│   │       ├── policies/
│   │       └── capabilities/
│   │
│   ├── providers/                  # Infrastructure provider implementations
│   │   ├── llm/
│   │   ├── embeddings/
│   │   ├── reranking/
│   │   └── storage/
│   │
│   ├── postgres/                   # PostgreSQL and pgvector provider
│   ├── sqlite/                     # SQLite provider
│   │
│   ├── observability/              # Native memory instrumentation
│   │   ├── events/
│   │   ├── tracing/
│   │   ├── metrics/
│   │   └── exporters/
│   │
│   ├── devtools/                   # Memory engineering utilities
│   │   ├── inspector/
│   │   ├── audit/
│   │   ├── detectors/
│   │   ├── findings/
│   │   ├── snapshots/
│   │   └── reports/
│   │
│   ├── evaluation/                 # Memory evaluation infrastructure
│   │   ├── datasets/
│   │   ├── scenarios/
│   │   ├── assertions/
│   │   ├── metrics/
│   │   ├── runners/
│   │   └── regression/
│   │
│   ├── replay/                     # Historical execution and experiments
│   │
│   ├── adapters/                   # External memory system integrations
│   │   ├── mem0/
│   │   ├── graphiti/
│   │   ├── letta/
│   │   └── custom/
│   │
│   ├── integrations/               # Agent framework integrations
│   │   ├── langgraph/
│   │   ├── langchain/
│   │   └── openai-agents/
│   │
│   ├── sdk/                        # Public developer-facing API
│   ├── cli/                        # Command-line interface
│   ├── mcp/                        # Optional MCP integration
│   └── shared/                     # Shared utilities
│
├── examples/
│   ├── basic-agent/
│   ├── conversational-memory/
│   ├── temporal-memory/
│   ├── custom-retriever/
│   ├── memory-evaluation/
│   └── external-memory-audit/
│
├── benchmarks/
│   ├── datasets/
│   ├── runners/
│   ├── baselines/
│   └── reports/
│
├── research/
│   ├── agent-memory/
│   ├── memory-architectures/
│   ├── memory-formation/
│   ├── memory-representation/
│   ├── episodic-memory/
│   ├── semantic-memory/
│   ├── procedural-memory/
│   ├── retrieval/
│   ├── reranking/
│   ├── context-management/
│   ├── consolidation/
│   ├── forgetting/
│   ├── temporal-memory/
│   ├── conflict-resolution/
│   ├── knowledge-graphs/
│   ├── multi-agent-memory/
│   ├── evaluation/
│   ├── observability/
│   └── security/
│
├── tests/
│   ├── integration/
│   ├── regression/
│   ├── performance/
│   └── security/
│
├── fixtures/
├── tooling/
├── scripts/
│
├── package.json
├── pnpm-workspace.yaml
├── tsconfig.json
├── turbo.json
├── README.md
└── LICENSE
```

## 35.1 Initial MVP Structure

The first implementation should remain considerably smaller.

```text
cortex/
│
├── apps/
│   └── playground/                 # Minimal agent testing interface
│
├── packages/
│   │
│   ├── core/
│   │   └── src/
│   │       ├── representation/
│   │       ├── formation/
│   │       ├── retrieval/
│   │       ├── context/
│   │       ├── policies/
│   │       └── runtime/
│   │
│   ├── contracts/
│   ├── postgres/
│   ├── providers/
│   └── observability/
│
├── examples/
├── fixtures/
├── research/
├── tests/
│
├── package.json
├── pnpm-workspace.yaml
└── README.md
```

Additional packages should be extracted only when their functionality and boundaries are sufficiently established.

---

# 36. Technology Stack

| Domain | Proposed Technology |
|---|---|
| Primary Language | TypeScript |
| Runtime | Node.js |
| Package Manager | pnpm |
| Repository Architecture | Monorepo |
| Build Orchestration | Turborepo, when needed |
| Schema Validation | Zod |
| Primary Database | PostgreSQL |
| Vector Search | pgvector |
| Lexical Search | PostgreSQL full-text search or BM25-capable provider |
| Local Storage | SQLite |
| Testing | Vitest |
| Browser Testing | Playwright |
| Observability | OpenTelemetry |
| Frontend | React / Next.js |
| CLI | Commander.js |
| Optional API Server | Fastify or Hono |
| Optional Background Jobs | BullMQ |
| Documentation | MDX |
| CI/CD | GitHub Actions |
| Research Tooling | Python |

## 36.1 Language Strategy

TypeScript owns the primary Cortex runtime and developer-facing interfaces.

Python may be used for:

- Research experiments
- Benchmark execution
- ML experiments
- Specialized evaluation tooling
- Future learned memory policies

Python should not become a mandatory runtime dependency for ordinary TypeScript users.

## 36.2 Infrastructure Strategy

The initial release should avoid unnecessary infrastructure.

The following are not mandatory for the initial runtime:

- Redis
- Dedicated graph databases
- Distributed workers
- Kubernetes
- Kafka
- Microservices
- Hosted Cortex services

These components should be introduced when justified by actual workload requirements.

---

# 37. Testing Strategy

Cortex requires testing across memory behavior, infrastructure reliability, and operational performance.

## 37.1 Unit Testing

Test individual components:

- Memory representation
- Schema validation
- Extraction output validation
- Duplicate detection
- Temporal comparison
- Retrieval scoring
- Candidate fusion
- Forgetting calculations
- Evaluation metrics

## 37.2 Provider Contract Testing

Ensure providers correctly implement their declared capabilities.

## 37.3 Integration Testing

Test complete memory workflows against supported infrastructure.

```text
Observation
    ↓
Formation
    ↓
Storage
    ↓
Retrieval
    ↓
Context Construction
```

## 37.4 Lifecycle Testing

Test scenarios involving:

- Memory creation
- Repeated observations
- Changing preferences
- Contradictory facts
- Memory consolidation
- Memory reinforcement
- Memory expiration
- Memory deletion
- Historical recall

## 37.5 Semantic Testing

Evaluate probabilistic components using labeled datasets.

Measure:

- Precision
- Recall
- False-positive rate
- False-negative rate
- Unsupported inference rate

## 37.6 Regression Testing

Detect changes in memory behavior across:

- Runtime versions
- Provider versions
- Model versions
- Prompt versions
- Policy configurations

## 37.7 Reliability Testing

Test:

- Database failures
- Model timeouts
- Retry behavior
- Concurrent writes
- Partial failures
- Background worker interruptions
- Duplicate event delivery

## 37.8 Security Testing

Verify:

- Tenant isolation
- Scope enforcement
- Unauthorized access prevention
- Sensitive data handling
- Read-only auditing
- Safe deletion behavior

## 37.9 Performance Testing

Measure:

- Retrieval latency
- Formation latency
- Audit throughput
- Memory consumption
- Storage growth
- Inference cost
- Background processing delay

---

# 38. Development Roadmap

The roadmap prioritizes a complete, usable memory runtime before expanding into advanced infrastructure.

## Phase 0 — Research and Problem Validation

**Objective:** Understand real memory-system failures and identify measurable requirements.

- [ ] Study existing memory frameworks.
- [ ] Verify reported developer problems.
- [ ] Interview developers building persistent AI agents.
- [ ] Identify representative memory workloads.
- [ ] Define initial memory quality requirements.
- [ ] Establish baseline evaluation scenarios.
- [ ] Compare simple and advanced memory approaches.

---

## Phase 1 — Memory Foundation

**Objective:** Establish the core memory architecture.

- [ ] Initialize TypeScript monorepo.
- [ ] Define memory representation.
- [ ] Define memory types.
- [ ] Define memory scope.
- [ ] Define provenance representation.
- [ ] Define temporal metadata.
- [ ] Define provider contracts.
- [ ] Define memory event contracts.
- [ ] Implement runtime validation.
- [ ] Implement initial PostgreSQL provider.

**Deliverable:** A persistent, structured memory store with stable internal contracts.

---

## Phase 2 — Memory Formation

**Objective:** Convert observations into reliable persistent memories.

- [ ] Observation representation.
- [ ] LLM provider abstraction.
- [ ] Structured memory extraction.
- [ ] Candidate memory representation.
- [ ] Memory classification.
- [ ] Evidence validation.
- [ ] Importance estimation.
- [ ] Exact duplicate prevention.
- [ ] Memory write decisions.
- [ ] Formation events and tracing.
- [ ] Formation evaluation fixtures.

**Deliverable:** An agent can create persistent memories from conversations and observations.

---

## Phase 3 — Memory Retrieval

**Objective:** Retrieve relevant memories for agent execution.

- [ ] Embedding provider abstraction.
- [ ] Vector retrieval.
- [ ] Lexical retrieval.
- [ ] Metadata filtering.
- [ ] Scope enforcement.
- [ ] Hybrid retrieval.
- [ ] Candidate fusion.
- [ ] Relevance scoring.
- [ ] Optional query rewriting.
- [ ] Optional reranking.
- [ ] Top-K selection.
- [ ] Context construction.
- [ ] Retrieval tracing.
- [ ] Retrieval evaluation.

**Deliverable:** A complete end-to-end persistent memory workflow.

```text
Agent Interaction
       ↓
Memory Formation
       ↓
Persistent Storage
       ↓
Memory Retrieval
       ↓
Agent Context
```

---

## Phase 4 — Reliable Memory Evolution

**Objective:** Handle changing and contradictory knowledge.

- [ ] Memory updates.
- [ ] Temporal validity.
- [ ] Supersession.
- [ ] Historical recall.
- [ ] Semantic deduplication.
- [ ] Conflict detection.
- [ ] Conflict resolution.
- [ ] Controlled memory mutations.
- [ ] Version tracking.
- [ ] Optimistic concurrency control.
- [ ] Lifecycle regression tests.

**Deliverable:** Memory that remains consistent as knowledge changes.

---

## Phase 5 — Consolidation and Forgetting

**Objective:** Support long-running memory systems.

- [ ] Related memory candidate selection.
- [ ] Semantic merging.
- [ ] Memory summarization.
- [ ] Episodic-to-semantic consolidation.
- [ ] Evidence reinforcement.
- [ ] Configurable memory decay.
- [ ] Retention policies.
- [ ] Archival.
- [ ] Explicit deletion.
- [ ] Background maintenance.
- [ ] Consolidation evaluation.
- [ ] Forgetting evaluation.

**Deliverable:** Memory that can evolve and manage its growth over time.

---

## Phase 6 — Native Memory DevTools

**Objective:** Make Cortex memory inspectable and testable.

- [ ] Memory Inspector.
- [ ] Memory Auditor.
- [ ] Duplicate detectors.
- [ ] Contradiction detectors.
- [ ] Stale memory detectors.
- [ ] Provenance inspection.
- [ ] Trace Explorer.
- [ ] Memory health reports.
- [ ] Evaluation scenario runner.
- [ ] Lifecycle metrics.
- [ ] Regression testing.
- [ ] CI integration.

**Deliverable:** Developers can diagnose and evaluate their Cortex memory systems.

---

## Phase 7 — Playground and Replay

**Objective:** Provide a complete visual memory development environment.

- [ ] Agent testing workspace.
- [ ] Memory Explorer.
- [ ] Memory timeline.
- [ ] Audit dashboard.
- [ ] Trace Explorer.
- [ ] Evaluation workspace.
- [ ] Snapshot comparison.
- [ ] Historical replay.
- [ ] Configuration experiments.
- [ ] Cost and latency visualization.

**Deliverable:** Developers can inspect, test, and experiment with memory behavior visually.

---

## Phase 8 — External Memory Integrations

**Objective:** Make Cortex DevTools useful beyond the native runtime.

- [ ] External adapter contracts.
- [ ] Backend capability discovery.
- [ ] Mem0 integration.
- [ ] Custom database integration.
- [ ] External memory auditing.
- [ ] External memory evaluation.
- [ ] Additional integrations based on demand.

**Deliverable:** Developers can use supported Cortex DevTools without migrating their existing memory systems.

---

## Phase 9 — Production Hardening

**Objective:** Establish a stable production-oriented release.

- [ ] Database migrations.
- [ ] Durable persistence guarantees.
- [ ] Idempotent operations.
- [ ] Transactional mutations.
- [ ] Concurrent write handling.
- [ ] Failure recovery.
- [ ] Retry policies.
- [ ] Background job reliability.
- [ ] Tenant isolation.
- [ ] Security testing.
- [ ] Performance benchmarks.
- [ ] Cost budgets.
- [ ] Stable SDK.
- [ ] Documentation.
- [ ] Deployment guides.
- [ ] Real developer testing.
- [ ] Release and compatibility policies.

**Deliverable:** A versioned, documented runtime with demonstrated reliability under defined workloads.

---

## Phase 10 — Advanced Memory Research

Potential future directions:

- [ ] Procedural skill acquisition.
- [ ] Reflective memory.
- [ ] Multi-agent shared memory.
- [ ] Knowledge graph memory.
- [ ] Advanced temporal reasoning.
- [ ] Git-inspired memory branching.
- [ ] Collaborative memory merging.
- [ ] Adaptive retrieval.
- [ ] Learned memory policies.
- [ ] Reinforcement-learning-based memory optimization.

These capabilities are conditional research directions, not requirements for the initial production release.

---

# 39. Research Areas

| Research Domain | Topics |
|---|---|
| Agent Memory | Memory architectures and cognitive memory models |
| Representation | Structured facts, episodes, relationships, provenance |
| Formation | Extraction, salience, novelty, classification |
| Information Retrieval | BM25, dense retrieval, hybrid retrieval |
| Ranking | RRF, cross-encoders, learning-to-rank |
| Context Management | Compression, token budgeting, context selection |
| Temporal Memory | Validity intervals, bi-temporal models |
| Conflict Resolution | NLI, entity resolution, contradiction reasoning |
| Consolidation | Clustering, merging, summarization, reflection |
| Forgetting | Decay, retention, reinforcement, eviction |
| Knowledge Graphs | Entity relationships and multi-hop retrieval |
| Evaluation | Lifecycle metrics, benchmarks, regression testing |
| Observability | Distributed tracing and memory events |
| Distributed Systems | Concurrency, consistency, durable jobs |
| Security | Isolation, memory poisoning, privacy |
| Agent Learning | Experience replay and procedural knowledge |
| Adaptive Policies | Reinforcement learning and policy optimization |

Research should inform engineering decisions through experiments and measurable comparisons.

Cortex should not implement a technique solely because it appears in academic literature.

---

# 40. Production Readiness

Cortex should not be described as production-ready simply because its memory pipeline works in a demonstration.

Production readiness requires demonstrated behavior under defined workloads and failure conditions.

## 40.1 Readiness Criteria

| Area | Requirement |
|---|---|
| Persistence | Memory survives process restarts |
| Correctness | Lifecycle behavior passes defined evaluation suites |
| Reliability | Recoverable failures do not corrupt memory |
| Consistency | Concurrent mutations are handled safely |
| Security | Unauthorized memory access is prevented |
| Isolation | Tenant and user boundaries are enforced |
| Performance | Latency remains within documented workload targets |
| Cost | Memory operations respect configured budgets |
| Observability | Important memory failures can be investigated |
| Recovery | Backup and recovery procedures are documented and tested |
| Compatibility | Supported provider versions are documented |
| Developer Experience | Stable APIs and integration documentation |
| Validation | Real developers successfully use representative deployments |

## 40.2 Production Validation

Cortex should be tested against:

- Long-running conversations
- Multi-session personalization
- Changing user preferences
- Large memory collections
- Concurrent agent interactions
- Model provider failures
- Database interruptions
- Background processing failures
- Memory migration scenarios
- Retention and deletion requests

## 40.3 Competitive Evaluation

Cortex should compare its behavior against relevant alternatives, including:

- Raw conversation history
- Simple PostgreSQL memory
- SQLite with full-text search
- Vector-only memory
- Existing dedicated memory frameworks

Comparisons should use consistent datasets, models, evaluation methods, and operational measurements.

Cortex should demonstrate where its additional complexity produces measurable value.

---

# 41. Non-Goals

Cortex does not initially aim to:

- Build another vector database.
- Build a general-purpose agent orchestration framework.
- Replace every existing memory framework.
- Train a foundation model.
- Implement every known memory algorithm.
- Build unnecessary distributed infrastructure.
- Require a hosted service for basic memory operations.
- Require developers to configure every memory primitive.
- Automatically delete suspicious memories without appropriate policies.
- Guarantee perfect extraction or retrieval.
- Guarantee exact replay of nondeterministic model operations.
- Claim universal memory quality from a single benchmark.
- Introduce reinforcement learning before simpler policies are evaluated.

The initial goal is a reliable, observable memory runtime with a practical developer experience.

---

# 42. Long-Term Vision

Cortex aims to become a complete memory infrastructure ecosystem for AI agents.

```mermaid
flowchart TB
    subgraph Applications
        A[Personal AI Agents]
        B[Enterprise Agents]
        C[Multi-Agent Systems]
        D[Research Agents]
    end

    subgraph Cortex
        R[Memory Runtime]
        P[Memory Policy Engine]
        T[Temporal Knowledge]
        S[Procedural Skills]
        C1[Consolidation]
        F[Forgetting]
        V[Versioning]
        M[Collaborative Memory]
    end

    subgraph Engineering
        O[Observability]
        AU[Auditing]
        E[Evaluation]
        RE[Replay]
        RG[Regression Testing]
        EX[Experimentation]
    end

    Applications --> R

    R --> P
    R --> T
    R --> S
    R --> C1
    R --> F
    R --> V
    R --> M

    Cortex -. Memory Events .-> Engineering

    Engineering -. Measured Improvements .-> Cortex
```

The long-term objective is to enable developers to build agents that can:

- Remember important information.
- Maintain knowledge across sessions.
- Understand how knowledge changes over time.
- Learn from previous experiences.
- Develop reusable procedural knowledge.
- Forget unnecessary information.
- Collaborate through controlled shared memory.
- Adapt memory behavior to application requirements.

At the same time, developers should be able to:

- Inspect stored knowledge.
- Understand memory decisions.
- Reproduce memory failures.
- Evaluate memory quality.
- Compare memory architectures.
- Detect regressions.
- Optimize memory performance.
- Control memory lifecycle policies.

The objective is not simply to make agents remember more.

The objective is to make agent memory more reliable, understandable, and useful.

---

# 43. Contributing

Cortex is intended to evolve through research, engineering, experimentation, and open-source collaboration.

Potential contribution areas include:

- Memory runtime components
- Storage providers
- LLM providers
- Embedding providers
- Retrieval algorithms
- Memory extraction strategies
- Temporal reasoning
- Conflict resolution
- Consolidation strategies
- Forgetting policies
- Observability integrations
- Memory issue detectors
- Evaluation datasets
- Benchmark implementations
- Documentation
- Security improvements
- Performance optimization
- External memory adapters

Contributions should prioritize:

- Clear problem definitions
- Reproducible examples
- Evidence-backed improvements
- Measurable results
- Maintainable implementations
- Backward compatibility
- Security and privacy

Formal contribution guidelines and an open-source license should be established before the first public release.

---

# Project Philosophy

Memory is not merely a database.

Memory is a continuously evolving system that determines how an agent interprets its experiences, retains knowledge, retrieves information, learns from previous interactions, and adapts to changing circumstances.

A reliable memory system must answer more than:

> What information is stored?

It must also answer:

- Why was this information remembered?
- What evidence supports it?
- Is it still valid?
- How has it changed?
- Why was it retrieved?
- Why was another memory excluded?
- What information was lost?
- What should be forgotten?
- Where did the memory system fail?
- Did a proposed improvement actually improve memory?

Cortex brings memory execution and memory engineering into a single infrastructure ecosystem.

```text
Observe
   ↓
Form
   ↓
Validate
   ↓
Store
   ↓
Retrieve
   ↓
Use
   ↓
Reinforce
   ↓
Consolidate
   ↓
Forget
```

Every supported stage should be observable, explainable, configurable, and measurable.

---

**Remember reliably. Understand completely. Improve continuously.**

**Cortex — Engineering reliable memory for intelligent agents.**