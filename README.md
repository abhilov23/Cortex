# Cortex

> **Context and memory infrastructure for intelligent AI agents.**

Cortex is an experimental infrastructure layer for building **stateful, memory-aware, context-aware AI agents**.

Modern agents have access to increasingly large context windows, tools, external knowledge, conversation histories, memories, and persistent state. The difficult problem is no longer simply providing information to an LLM.

The harder problem is:

> **What information should the model see at this exact moment?**

Cortex explores this problem through two closely related areas:

- **Agent Memory**
- **Context Engineering**

The long-term goal is to provide developers with a programmable runtime that can manage:

- memory
- retrieval
- agent state
- context selection
- context ranking
- context compression
- token budgeting
- context lifecycle
- observability
- evaluation

Instead of every agent implementing these systems independently, Cortex aims to provide them as reusable infrastructure.

---

# Core Idea

A typical agent gradually accumulates information from many different sources:

```text
User
 │
 ▼
Agent
 │
 ├── Conversation
 ├── Memory
 ├── Documents
 ├── Knowledge Bases
 ├── Tool Results
 ├── Agent State
 ├── Environment State
 └── External Systems
```

Passing all of this information directly to an LLM is inefficient and eventually impossible.

The context window is finite.

Therefore an agent needs a system capable of deciding:

```text
What information exists?
        │
        ▼
What information is relevant?
        │
        ▼
What information should be retrieved?
        │
        ▼
What information should be removed?
        │
        ▼
What information should be compressed?
        │
        ▼
How should the token budget be allocated?
        │
        ▼
What should the model see RIGHT NOW?
```

Cortex aims to become that layer.

---

# Context Engineering

Prompt engineering asks:

> **What instructions should we give the model?**

Context engineering asks:

> **What information should the model have access to when performing the current task?**

An agent's context may contain:

```text
Context
│
├── System Instructions
├── Current Task
├── Conversation
├── Working State
├── Long-Term Memory
├── Retrieved Knowledge
├── Tool Results
├── Environment State
└── Available Tools
```

Cortex treats context construction as a **runtime systems problem**, rather than simply concatenating messages into a prompt.

---

# Memory vs Context

Memory and context are related, but they are not the same thing.

```text
MEMORY

"What information should survive
across time?"

        │
        │ retrieval
        ▼

CONTEXT

"What information should the model
see right now?"
```

Memory is therefore one **source of context**.

Cortex manages both sides of this problem.

---

# High-Level Architecture

```text
                       CORTEX

              Context Infrastructure

┌──────────────────────────────────────────────┐
│                                              │
│                  CONTEXT                     │
│                     │                        │
│          ┌──────────┼──────────┐             │
│          │          │          │             │
│        Memory    Retrieval    State          │
│          │          │          │             │
│          └──────────┼──────────┘             │
│                     │                        │
│              Context Runtime                 │
│                     │                        │
│        Select → Rank → Compress              │
│              → Budget → Assemble             │
│                     │                        │
│                     ▼                        │
│                Agent / LLM                   │
│                                              │
└──────────────────────────────────────────────┘
```

---

# Core Engines

The system can be viewed as several major engines.

```text
Cortex
│
├── Memory Engine
│
├── Retrieval Engine
│
├── Context Engine
│
├── State Engine
│
├── Evaluation
│
└── Integrations
```

### Memory Engine

Responsible for storing, updating, consolidating and forgetting information over time.

This is the **first subsystem to build**.

### Retrieval Engine

Finds the most useful information from memory and external knowledge sources.

### Context Engine

The eventual **core differentiator of Cortex**.

Responsible for deciding what information should enter the model's context window.

### State Engine

Maintains state across sessions, tasks, agents and workspaces.

### Evaluation

Measures whether memory retrieval and context construction actually improve agent performance.

### Integrations

Allows Cortex to work with different agent frameworks and model providers without being coupled to one ecosystem.

---

# System Structure

```text
CORTEX
│
├── Memory
│   │
│   ├── episodic
│   ├── semantic
│   ├── procedural
│   ├── temporal
│   │
│   ├── consolidation
│   ├── forgetting
│   └── conflict resolution
│
├── Retrieval
│   │
│   ├── semantic
│   ├── keyword
│   ├── graph
│   ├── hybrid
│   └── reranking
│
├── Context
│   │
│   ├── planning
│   ├── source selection
│   ├── ranking
│   ├── compression
│   ├── deduplication
│   ├── token budgeting
│   └── assembly
│
├── State
│   │
│   ├── session
│   ├── task
│   ├── agent
│   └── workspace
│
├── Lifecycle
│   │
│   ├── persistence
│   ├── compaction
│   ├── consolidation
│   └── expiration
│
└── Observability
    │
    ├── context trace
    ├── memory trace
    ├── retrieval trace
    ├── token usage
    └── evaluation
```

---

# Memory

The Memory Engine provides persistent information that can survive beyond a single model call.

## Episodic Memory

Stores events and experiences.

Examples:

```text
"The user deployed the authentication service yesterday."

"The agent attempted migration X and it failed."

"The user previously rejected architecture Y."
```

Episodic memory answers:

> **What happened?**

---

## Semantic Memory

Stores facts and knowledge extracted from experiences.

Examples:

```text
"The project uses PostgreSQL."

"The user prefers TypeScript."

"The authentication system uses JWT."
```

Semantic memory answers:

> **What do we know?**

---

## Procedural Memory

Stores knowledge about how tasks should be performed.

Examples:

```text
Deployment procedure

Code review conventions

Testing workflow

Repository contribution workflow
```

Procedural memory answers:

> **How should something be done?**

---

## Temporal Memory

Tracks how information changes over time.

```text
old fact
   │
   ▼
new fact
   │
   ▼
current truth
```

This enables Cortex to reason about:

- recency
- stale information
- changing preferences
- historical state
- temporal conflicts

---

## Memory Consolidation

Multiple memories may describe the same underlying fact.

```text
Memory A
Memory B
Memory C
   │
   ▼
Consolidation
   │
   ▼
Canonical Memory
```

---

## Forgetting

Not every memory should exist forever.

Forgetting may consider:

```text
recency
importance
usage frequency
confidence
redundancy
relevance
```

---

## Conflict Resolution

Memories may disagree.

```text
Memory A
"Project uses MongoDB"

Memory B
"Project migrated to PostgreSQL"

        │
        ▼

Temporal + confidence analysis

        │
        ▼

Current belief
"Project uses PostgreSQL"
```

---

# Retrieval

Storing memory is useless unless Cortex can retrieve the correct information.

```text
Query
  │
  ▼
Retrieval Engine
  │
  ├── Semantic Search
  ├── Keyword Search
  ├── Graph Search
  └── Metadata Filtering
           │
           ▼
       Candidates
           │
           ▼
        Reranking
           │
           ▼
    Relevant Information
```

---

## Semantic Retrieval

Uses embeddings to retrieve information based on semantic similarity.

---

## Keyword Retrieval

Uses lexical matching for cases where exact terminology matters.

---

## Graph Retrieval

Retrieves information through relationships between entities.

Example:

```text
User
 │
 └── works_on
        │
        ▼
      Cortex
        │
        ├── uses → TypeScript
        │
        └── uses → PostgreSQL
```

---

## Hybrid Retrieval

Combines multiple retrieval strategies.

```text
semantic
   +
keyword
   +
metadata
   +
graph
   │
   ▼
Hybrid Retrieval
```

---

## Reranking

Initial retrieval produces candidates.

A reranker determines which candidates are actually most useful for the current task.

---

# Context Engine

The Context Engine is responsible for transforming all available information into the **smallest useful set of high-value information for the current model call**.

```text
Context Sources
      │
      ├── Memory
      ├── Conversation
      ├── Knowledge
      ├── State
      ├── Tools
      └── Environment
              │
              ▼
        Context Planner
              │
              ▼
       Source Selection
              │
              ▼
          Retrieval
              │
              ▼
           Ranking
              │
              ▼
        Deduplication
              │
              ▼
         Compression
              │
              ▼
        Token Budgeting
              │
              ▼
          Assembly
              │
              ▼
        Final Context
              │
              ▼
             LLM
```

---

# Context Planning

The system first determines what information is required.

Example:

```text
"What did we decide about authentication yesterday?"
```

The planner may determine:

```text
memory       → HIGH
conversation → HIGH
codebase     → LOW
tools        → NONE
```

For:

```text
"Why is auth.service.ts failing?"
```

it might determine:

```text
codebase     → HIGH
tool results → HIGH
memory       → LOW
conversation → MEDIUM
```

---

# Source Selection

Not every context source should be queried for every request.

Cortex selects relevant sources dynamically.

```text
Memory
Conversation
Knowledge
Tools
State
Environment

        │
        ▼

Context Planner

        │
        ▼

Selected Sources
```

---

# Ranking

Retrieved context items receive scores based on signals such as:

```text
semantic relevance
recency
importance
confidence
task relevance
source reliability
usage history
```

---

# Compression

Large pieces of context may be compressed before entering the context window.

```text
Large Conversation
        │
        ▼
     Compress
        │
        ▼
Important Decisions
Current State
Open Problems
```

---

# Deduplication

Different sources may contain the same information.

Cortex should prevent duplicated information from wasting context tokens.

---

# Token Budgeting

Context windows are finite resources.

Suppose Cortex has a `32k` token budget:

```text
32,000 tokens
│
├── System Instructions
├── Current Task
├── Working State
├── Conversation
├── Memory
├── Knowledge
├── Tool Results
└── Reserved Output
```

Token allocation should eventually become dynamic.

Different tasks require different context distributions.

---

# Context Assembly

After retrieval and optimization, Cortex constructs the final model context.

```text
Context Candidates
        │
        ▼
     Ranking
        │
        ▼
   Deduplication
        │
        ▼
    Compression
        │
        ▼
   Token Budget
        │
        ▼
Context Assembly
        │
        ▼
   Model Context
```

---

# State Engine

Agents operate across multiple scopes of state.

```text
State
│
├── Session
├── Task
├── Agent
└── Workspace
```

## Session State

Information relevant to the current conversation or execution session.

## Task State

Information relevant to the current task.

```text
goal
plan
current step
completed steps
open problems
```

## Agent State

Persistent state associated with an individual agent.

## Workspace State

Shared state associated with a project or environment.

---

# Context Lifecycle

Context is not static.

During long-running tasks it continuously evolves.

```text
Context
   │
   ▼
Use
   │
   ▼
Observe
   │
   ▼
Evaluate
   │
   ▼
Compress
   │
   ▼
Persist
   │
   ▼
Retrieve
   │
   ▼
Reconstruct
   │
   ▼
Context
```

Cortex should manage this lifecycle.

---

# Observability

Developers need to understand **why an agent received particular context**.

Cortex should therefore expose context traces.

Example:

```text
CONTEXT TRACE
────────────────────────────────

Token Budget             32,000

System                    2,100
Current Task                500
Working State             2,900
Conversation              4,200
Memory                    3,800
Knowledge                 9,300
Tool Results              2,000

Reserved Output           4,000
```

Cortex should also explain rejected context:

```text
Rejected Items

17 memories
 8 documents
12 messages

Reasons

duplicate
low relevance
stale
low confidence
token budget exceeded
```

This makes context engineering observable and debuggable.

---

# Context Policies

Developers should remain in control of agent behavior.

Cortex should provide policies rather than behave like an unpredictable black box.

Conceptually:

```ts
contextPolicy({
  always: [
    "system",
    "project.instructions",
    "current.task",
  ],

  retrieve: [
    "memory",
    "conversation",
    "knowledge",
  ],

  prefer: [
    "recent-decisions",
    "current-files",
  ],

  discard: [
    "resolved-errors",
    "stale-tool-results",
  ],
});
```

The developer defines:

```text
WHAT matters
```

Cortex determines:

```text
HOW to efficiently provide it
```

---

# Context Isolation

Different agents should not necessarily receive the same context.

Consider:

```text
                 Agent System

                     │
                 Coordinator
                     │
          ┌──────────┼──────────┐
          ▼          ▼          ▼
      Researcher    Coder    Reviewer
```

Cortex could construct specialized context for each role.

```text
Researcher
├── research question
├── sources
└── previous findings

Coder
├── implementation task
├── relevant code
├── API documentation
└── compiler errors

Reviewer
├── requirements
├── implementation
├── diff
└── tests
```

This allows **role-specific context engineering**.

---

# Framework Independence

Cortex should not depend entirely on one agent framework or model provider.

The core should remain framework-independent.

```text
                    Cortex

                      │
        ┌─────────────┼──────────────┐
        │             │              │
        ▼             ▼              ▼

    LangChain      LangGraph    OpenAI Agents

        │             │              │
        └─────────────┼──────────────┘
                      │
                 Other SDKs
```

Possible integrations include:

- LangChain
- LangGraph
- OpenAI Agents SDK
- Vercel AI SDK
- raw model APIs
- custom agent frameworks

---

# Development Roadmap

Cortex should be developed incrementally.

The initial goal is **not** to build the entire architecture.

The first milestone is:

```text
Store Memory
     │
     ▼
Retrieve Correct Memory
     │
     ▼
Inject Into Context
     │
     ▼
Model Uses Memory
     │
     ▼
Measure Improvement
```

Everything else builds on this loop.

---

# Phase 1 — Memory Core

> **Start here.**

Build the fundamental memory storage abstraction.

```text
Memory Core
│
├── Memory Schema
│
├── Memory Types
│   ├── Episodic
│   ├── Semantic
│   └── Procedural (later)
│
├── Operations
│   ├── store()
│   ├── get()
│   ├── update()
│   └── delete()
│
└── Metadata
    ├── timestamp
    ├── source
    ├── importance
    └── namespace
```

Initial target API:

```ts
await cortex.memory.store({
  content: "User prefers TypeScript",
  type: "semantic",
  namespace: "user:123",
});
```

---

# Phase 2 — Retrieval

Build the system responsible for finding relevant memory.

```text
Retrieval
│
├── Embeddings
├── Semantic Search
├── Keyword Search
├── Hybrid Retrieval
├── Metadata Filtering
└── Reranking
```

Target:

```ts
const memories = await cortex.memory.search({
  query: "Which language should I use?",
  namespace: "user:123",
  limit: 5,
});
```

---

# Phase 3 — Memory Intelligence

Move beyond simple storage.

```text
Memory Intelligence
│
├── Memory Extraction
├── Importance Scoring
├── Deduplication
├── Consolidation
├── Conflict Resolution
├── Decay / Forgetting
└── Temporal Reasoning
```

At this stage Cortex begins deciding:

```text
What should become memory?

What should be updated?

What should be merged?

What should be forgotten?

Which information represents the current truth?
```

---

# Phase 4 — Context Core

Introduce the abstractions required for context engineering.

```text
Context Core
│
├── ContextSource
├── ContextItem
├── ContextPolicy
├── ContextBudget
└── ContextBuilder
```

Possible conceptual interface:

```ts
interface ContextItem {
  content: string;

  source: string;

  relevance?: number;
  importance?: number;
  confidence?: number;

  tokenCount?: number;

  metadata?: Record<string, unknown>;
}
```

---

# Phase 5 — Context Runtime

Build the first intelligent context construction pipeline.

```text
Context Runtime
│
├── Source Selection
├── Retrieval Planning
├── Relevance Scoring
├── Reranking
├── Deduplication
├── Compression
├── Token Allocation
└── Context Assembly
```

Target API:

```ts
const context = await cortex.context.build({
  query: "Help me implement this API",

  agentId: "coding-agent",
  sessionId: "session-123",

  maxTokens: 16_000,
});
```

Internally:

```text
build()
   │
   ▼
Analyze Task
   │
   ▼
Select Sources
   │
   ▼
Retrieve Candidates
   │
   ▼
Rank
   │
   ▼
Deduplicate
   │
   ▼
Compress
   │
   ▼
Allocate Tokens
   │
   ▼
Assemble Context
```

---

# Phase 6 — Context Lifecycle

Support long-running agents.

```text
Context Lifecycle
│
├── Compaction
├── Working Context
├── Session Context
├── Context Persistence
└── Context Evolution
```

This allows agents to operate beyond a single model context window.

---

# Phase 7 — Observability & Evaluation

Make context behavior measurable and debuggable.

```text
Observability
│
├── Context Traces
├── Memory Traces
├── Retrieval Traces
├── Token Usage
│
├── Inclusion Reasons
├── Exclusion Reasons
│
└── Context Quality Evaluation
```

Important questions:

```text
Why was this memory retrieved?

Why was this document included?

Why was another document rejected?

How many tokens did retrieval consume?

Did compression remove useful information?

Did adding this context improve the answer?
```

---

# Phase 8 — Framework Adapters

Once the core runtime works, integrate Cortex with existing ecosystems.

```text
Integrations
│
├── LangChain
├── LangGraph
├── OpenAI Agents SDK
├── Vercel AI SDK
└── Raw Model APIs
```

Example:

```ts
const cortex = new Cortex();

const agent = createAgent({
  model,
  tools,
  context: cortex.middleware(),
});
```

Cortex should enhance agent frameworks rather than attempt to replace them.

---

# Research Directions

Cortex is also an exploration of several open problems in agent infrastructure.

## Context Selection

How should the system determine what information is relevant?

## Context Allocation

How many tokens should each context source receive?

## Context Ordering

Does the position of information affect agent performance?

## Context Compression

How aggressively can information be compressed without losing important details?

## Context Persistence

What information should survive across model calls and sessions?

## Context Retrieval

When should information be retrieved instead of remaining permanently in context?

## Context Isolation

What information should individual agents or subagents receive?

## Context Conflict

How should conflicting information be resolved?

## Context Freshness

How should stale information be detected?

## Memory Consolidation

When should multiple memories become a single representation?

## Forgetting

When should information disappear?

## Context Evaluation

How can we objectively measure whether context construction improved model performance?

## Context Observability

How can developers understand why information entered or left the context?

## Context Security

How should Cortex protect agents from malicious or untrusted retrieved context?

---

# Design Principles

Cortex should follow several core principles.

### 1. Context is a finite resource

More context does not automatically mean better context.

### 2. Memory is not context

Memory stores information across time.

Context determines what information is useful now.

### 3. Retrieval should be selective

Not every request requires every source.

### 4. Developers remain in control

Automation should operate within explicit policies and constraints.

### 5. Context decisions should be observable

Developers should be able to inspect why information was included or excluded.

### 6. Context should evolve

Long-running agents require context compaction, reconstruction and persistence.

### 7. Cortex should remain framework-independent

The core runtime should not require a specific model provider or agent framework.

### 8. Evaluation is part of the system

A context strategy is only useful if it measurably improves agent behavior.

---

# Initial Development Goal

Do **not** start by implementing the entire architecture.

The first working Cortex should prove one thing:

> **Giving an agent the right memory at the right time improves its behavior.**

Build:

```text
Memory Store
     │
     ▼
Memory Retrieval
     │
     ▼
Simple Reranking
     │
     ▼
Context Injection
     │
     ▼
LLM
     │
     ▼
Evaluation
```

Only after this loop works should Cortex progressively introduce:

```text
memory intelligence
        ↓
context policies
        ↓
context planning
        ↓
dynamic token budgeting
        ↓
compression
        ↓
context lifecycle
        ↓
observability
        ↓
framework integrations
```

---

# Long-Term Direction

The long-term goal is not simply:

> **Memory for AI agents.**

It is:

> **Context infrastructure for AI agents.**

Agent frameworks determine:

```text
What should the agent do?
```

Cortex focuses on:

```text
What should the agent know?

What should it remember?

What should it retrieve?

What should it forget?

And most importantly:

What should the model see right now?
```

---

# Status

> **Research / Early Development**

Current focus:

```text
Phase 1

Memory Core
    ↓
Storage
    ↓
Retrieval
    ↓
First end-to-end memory → context → LLM experiment
```

The architecture described in this document represents the **direction of Cortex**, not necessarily the scope of the first implementation.