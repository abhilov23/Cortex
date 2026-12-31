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

export interface MemoryScope {
  userId?: string;
  agentId?: string;
  sessionId?: string;
}

export interface MemoryProvenance {
  source: string;
  createdBy: string;
  interactionId?: string;
  messageId?: string;
}

export type MemoryMetadata = Record<string, unknown>;

export interface Memory {
  id: string;
  content: string;
  type: MemoryType;
  scope: MemoryScope;
  importance: number;
  confidence: number;
  provenance: MemoryProvenance;
  metadata?: MemoryMetadata;
  createdAt: Date;
  updatedAt: Date;
}`;

const FORMATION_TYPES = `export interface MemoryInput {
  content: string;
  scope: MemoryScope;
  source?: string;
  createdBy?: string;
  interactionId?: string;
  messageId?: string;
  metadata?: MemoryMetadata;
}

export interface MemoryCandidate {
  content: string;
  type: MemoryType;
  importance: number;
  confidence: number;
  metadata?: MemoryMetadata;
}

export type FormationDecision = "store" | "skip";

export interface FormationCandidateTrace {
  content: string;
  type?: MemoryType;
  importance?: number;
  confidence?: number;
  decision: FormationDecision;
  reason: string;
  memoryId?: string;
  duplicateOfMemoryId?: string;
  metadata?: MemoryMetadata;
}

export interface FormationTrace {
  input: string;
  candidateCount: number;
  acceptedCount: number;
  skippedCount: number;
  candidates: FormationCandidateTrace[];
  durationMs: number;
}

export interface FormationResult {
  candidates: MemoryCandidate[];
  trace: FormationTrace;
}

export interface MemoryFormer {
  readonly name?: string;
  form(input: MemoryInput): Promise<FormationResult>;
}`;

const STORAGE_TYPES = `export interface MemoryQuery {
  userId?: string;
  agentId?: string;
  sessionId?: string;
  type?: MemoryType;
}

export interface MemoryStore {
  create(memory: Memory): Promise<Memory>;
  get(id: string): Promise<Memory | null>;
  update(id: string, updates: Partial<Memory>): Promise<Memory | null>;
  delete(id: string): Promise<boolean>;
  list(query: MemoryQuery): Promise<Memory[]>;
}`;

const RETRIEVAL_TYPES = `export interface RetrievalQuery {
  query: string;
  scope: MemoryScope;
  limit?: number;
}

export interface RetrievalCandidateTrace {
  memoryId: string;
  content?: string;
  memoryType?: MemoryType;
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
}

export interface RetrievalResult {
  memories: Memory[];
  trace: RetrievalTrace;
}

export interface Retriever {
  retrieve(query: RetrievalQuery): Promise<RetrievalResult>;
}`;

const MEMORY_PACKAGE_TYPES = `export interface BasicMemoryFormerOptions {
  minImportance?: number; // default: 0.4
  minConfidence?: number; // default: 0.5
}

export class BasicMemoryFormer implements MemoryFormer {
  readonly name = "basic-memory-former";
  constructor(options?: BasicMemoryFormerOptions);
  form(input: MemoryInput): Promise<FormationResult>;
}

export class BasicRetriever implements Retriever {
  constructor(store: MemoryStore);
  retrieve(query: RetrievalQuery): Promise<RetrievalResult>;
}

export function lexicalScore(query: string, content: string): number;
export function recencyScore(createdAt: Date, now?: Date): number;`;

export default function ApiReferencePage() {
  return (
    <DocsShell
      title="API Reference"
      lead="Exact TypeScript contracts exported by @cortex/core, @cortex/storage, and @cortex/memory in V0.1."
    >
      <section className="docs-section" id="cortex">
        <h2>Cortex runtime</h2>
        <p>
          Exported from <code>@cortex/core</code> and{" "}
          <code>@cortex/core/runtime</code>. Pass <code>idGenerator</code> and{" "}
          <code>now</code> when writing deterministic unit tests.
        </p>
        <CodeBlock filename="@cortex/core/runtime" code={CORTEX_TYPES} />
      </section>

      <section className="docs-section" id="representation">
        <h2>Representation</h2>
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
        <h2>Storage contracts and adapter</h2>
        <p>
          Types are defined in <code>@cortex/core/storage</code> and re-exported
          from <code>@cortex/storage</code> alongside <code>InMemoryStore</code>.
        </p>
        <CodeBlock filename="@cortex/core/storage" code={STORAGE_TYPES} />
        <div className="table-wrap">
          <table className="api-table">
            <thead>
              <tr>
                <th>InMemoryStore method</th>
                <th>Behavior</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <code>create(memory)</code>
                </td>
                <td>Throws if a memory with the same id already exists.</td>
              </tr>
              <tr>
                <td>
                  <code>get(id)</code>
                </td>
                <td>Returns the memory or <code>null</code>.</td>
              </tr>
              <tr>
                <td>
                  <code>update(id, updates)</code>
                </td>
                <td>
                  Merges updates, preserves <code>id</code> and{" "}
                  <code>createdAt</code>, refreshes <code>updatedAt</code>, or
                  returns <code>null</code>.
                </td>
              </tr>
              <tr>
                <td>
                  <code>delete(id)</code>
                </td>
                <td>Returns <code>true</code> if removed, <code>false</code> otherwise.</td>
              </tr>
              <tr>
                <td>
                  <code>list(query)</code>
                </td>
                <td>
                  Filters strictly by any provided <code>userId</code>,{" "}
                  <code>agentId</code>, <code>sessionId</code>, and{" "}
                  <code>type</code>.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="docs-section" id="retrieval">
        <h2>Retrieval contracts</h2>
        <p>
          Exported from <code>@cortex/core</code> and{" "}
          <code>@cortex/core/retrieval</code>.
        </p>
        <CodeBlock filename="@cortex/core/retrieval" code={RETRIEVAL_TYPES} />
      </section>

      <section className="docs-section" id="memory-package">
        <h2>Default implementations (@cortex/memory)</h2>
        <p>
          Ready-to-use deterministic formation, retrieval, and scoring helpers.
        </p>
        <CodeBlock filename="@cortex/memory" code={MEMORY_PACKAGE_TYPES} />
      </section>
    </DocsShell>
  );
}
