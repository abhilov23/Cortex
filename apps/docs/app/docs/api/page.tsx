import type { Metadata } from "next";
import { CodeBlock } from "../../../components/code-block";
import { DocsShell } from "../../../components/docs-shell";

export const metadata: Metadata = {
  title: "API Reference — Cortex Documentation",
  description:
    "TypeScript API reference for @cortex/core, @cortex/storage, and @cortex/memory.",
};

const CORTEX_TYPES = `export interface CortexOptions {
  store: MemoryStore;
  former: MemoryFormer;
  retriever: Retriever;
  traceStore?: TraceStore;
  idGenerator?: () => string;
  now?: () => Date;
}

export interface RememberResult {
  memories: Memory[];
  trace: FormationTrace;
}

export type RecallResult = RetrievalResult;

export class Cortex {
  constructor(options: CortexOptions);
  remember(input: MemoryInput): Promise<RememberResult>;
  recall(query: RetrievalQuery): Promise<RetrievalResult>;
  forget(memoryId: string): Promise<boolean>;
}`;

const MEMORY_TYPES = `export type MemoryType = "semantic" | "episodic" | "procedural" | "entity";
export type MemoryStatus = "active" | "superseded" | "archived";
export type MemoryLifecycleEvent =
  | "created" | "updated" | "reinforced"
  | "conflicted" | "superseded" | "archived" | "deleted";

export interface MemoryHistoryEntry {
  event: MemoryLifecycleEvent;
  at: Date;
  reason: string;
  version: number;
  previousContent?: string;
  nextContent?: string;
  relatedMemoryId?: string;
}

export interface Memory {
  id: string;
  content: string;
  type: MemoryType;
  scope: MemoryScope;
  importance: number;
  confidence: number;
  status?: MemoryStatus;
  version?: number;
  reinforcementCount?: number;
  lastReinforcedAt?: Date;
  supersedes?: string;
  supersededBy?: string;
  conflictsWith?: string[];
  history?: MemoryHistoryEntry[];
  provenance: MemoryProvenance;
  metadata?: MemoryMetadata;
  createdAt: Date;
  updatedAt: Date;
}`;

const FORMATION_TYPES = `export type FormationDecision = "store" | "skip";

export interface FormationCandidateTrace {
  content: string;
  type?: MemoryType;
  importance?: number;
  confidence?: number;
  decision: FormationDecision;
  reason: string;
  memoryId?: string;
  duplicateOfMemoryId?: string;
  conflictWithMemoryIds?: string[];
  lifecycleEvent?: MemoryLifecycleEvent;
  metadata?: MemoryMetadata;
}

export interface FormationTrace {
  input: string;
  candidateCount: number;
  acceptedCount: number;
  skippedCount: number;
  candidates: FormationCandidateTrace[];
  durationMs: number;
}`;

const STORAGE_TYPES = `export interface MemoryQuery {
  userId?: string;
  agentId?: string;
  sessionId?: string;
  type?: MemoryType;
  status?: MemoryStatus;
}

export interface MemoryStore {
  create(memory: Memory): Promise<Memory>;
  get(id: string): Promise<Memory | null>;
  update(id: string, updates: Partial<Memory>): Promise<Memory | null>;
  delete(id: string): Promise<boolean>;
  list(query: MemoryQuery): Promise<Memory[]>;
}

export type TraceRecordKind =
  | "formation" | "retrieval" | "context" | "lifecycle" | "storage";

export interface TraceRecord<TKind extends TraceRecordKind = TraceRecordKind, TPayload = unknown> {
  id: string;
  kind: TKind;
  timestamp: Date;
  durationMs: number;
  summary: string;
  scope?: MemoryScope;
  payload: TPayload;
}

export interface TraceStore {
  record(entry: TraceRecord): Promise<TraceRecord>;
  list(filter?: { kind?: TraceRecordKind; userId?: string; limit?: number }): Promise<TraceRecord[]>;
  clear(): Promise<void>;
}`;

const RETRIEVAL_TYPES = `export interface RetrievalCandidateTrace {
  memoryId: string;
  content?: string;
  memoryType?: MemoryType;
  status?: MemoryStatus;
  rank?: number;
  relevanceScore: number;
  importanceScore: number;
  recencyScore: number;
  finalScore: number;
  selected: boolean;
  reason?: string;
}

export interface RetrievalTrace {
  query: string;
  candidateCount: number;
  selectedCount: number;
  candidates: RetrievalCandidateTrace[];
  durationMs: number;
}`;

const CONTEXT_TYPES = `export type ContextFormat = "bullets" | "numbered" | "plain";

export interface ContextRequest {
  query: string;
  scope: MemoryScope;
  tokenBudget: number;
  maxMemories?: number;
  minScore?: number;
  format?: ContextFormat;
}

export interface ContextItemTrace {
  memoryId: string;
  content: string;
  memoryType?: MemoryType;
  status?: MemoryStatus;
  score: number;
  estimatedTokens: number;
  stage: "injected" | "excluded";
  retrieved: boolean;
  selected: boolean;
  injected: boolean;
  reason: string;
}

export interface ContextTrace {
  query: string;
  tokenBudget: number;
  tokensUsed: number;
  tokensRemaining: number;
  availableCount: number;
  retrievedCount: number;
  selectedCount: number;
  injectedCount: number;
  excludedCount: number;
  items: ContextItemTrace[];
  durationMs: number;
}

export interface ContextResult {
  text: string;
  memories: Memory[];
  trace: ContextTrace;
}`;

const MEMORY_PACKAGE_TYPES = `// Formation & Retrieval
export class BasicMemoryFormer implements MemoryFormer { ... }
export class BasicRetriever implements Retriever { ... }
export function lexicalScore(query: string, content: string): number;
export function recencyScore(createdAt: Date, now?: Date): number;

// Lifecycle
export class MemoryLifecycle {
  constructor(options: { store: MemoryStore; traceStore?: TraceStore; now?: () => Date });
  update(id: string, nextContent: string, reason?: string): Promise<Memory | null>;
  archive(id: string, reason?: string): Promise<Memory | null>;
  supersede(oldId: string, newId: string, reason?: string): Promise<{ superseded: Memory; replacement: Memory } | null>;
}

// Context Engineering
export function estimateTokens(text: string): number;
export class BasicContextBuilder implements ContextBuilder {
  constructor(options: { store: MemoryStore; retriever: Retriever; traceStore?: TraceStore; now?: () => Date });
  build(request: ContextRequest): Promise<ContextResult>;
}

// Evals
export const DEFAULT_EVAL_CASES: EvalCase[];
export function runEvalSuite(cases?: EvalCase[]): Promise<EvalSuiteResult>;`;

export default function ApiReferencePage() {
  return (
    <DocsShell
      title="API Reference"
      lead="Exact TypeScript contracts exported by @cortex/core, @cortex/storage, and @cortex/memory."
    >
      <section className="docs-section" id="cortex">
        <h2>Cortex runtime</h2>
        <p>
          Exported from <code>@cortex/core</code> and{" "}
          <code>@cortex/core/runtime</code>. Pass <code>traceStore</code> to
          record operation history, and <code>idGenerator</code> /{" "}
          <code>now</code> for deterministic tests.
        </p>
        <CodeBlock filename="@cortex/core/runtime" code={CORTEX_TYPES} />
      </section>

      <section className="docs-section" id="representation">
        <h2>Representation &amp; lifecycle</h2>
        <p>
          Exported from <code>@cortex/core</code> and{" "}
          <code>@cortex/core/representation</code>.
        </p>
        <CodeBlock filename="@cortex/core/representation" code={MEMORY_TYPES} />
      </section>

      <section className="docs-section" id="formation">
        <h2>Formation contracts</h2>
        <p>
          Exported from <code>@cortex/core</code> and{" "}
          <code>@cortex/core/formation</code>.
        </p>
        <CodeBlock filename="@cortex/core/formation" code={FORMATION_TYPES} />
      </section>

      <section className="docs-section" id="storage">
        <h2>Storage &amp; TraceStore contracts</h2>
        <p>
          Contracts live in <code>@cortex/core/storage</code> and{" "}
          <code>@cortex/core/observability</code>.{" "}
          <code>@cortex/storage</code> exports <code>InMemoryStore</code> and{" "}
          <code>InMemoryTraceStore</code>.
        </p>
        <CodeBlock
          filename="@cortex/core/storage + observability"
          code={STORAGE_TYPES}
        />
      </section>

      <section className="docs-section" id="retrieval">
        <h2>Retrieval contracts</h2>
        <p>
          Exported from <code>@cortex/core</code> and{" "}
          <code>@cortex/core/retrieval</code>.
        </p>
        <CodeBlock filename="@cortex/core/retrieval" code={RETRIEVAL_TYPES} />
      </section>

      <section className="docs-section" id="context">
        <h2>Context contracts</h2>
        <p>
          Exported from <code>@cortex/core</code> and{" "}
          <code>@cortex/core/context</code>.
        </p>
        <CodeBlock filename="@cortex/core/context" code={CONTEXT_TYPES} />
      </section>

      <section className="docs-section" id="memory-package">
        <h2>Default implementations (@cortex/memory)</h2>
        <p>
          Deterministic formation, retrieval, lifecycle mutations, context
          building, and eval runner.
        </p>
        <CodeBlock filename="@cortex/memory" code={MEMORY_PACKAGE_TYPES} />
      </section>
    </DocsShell>
  );
}
