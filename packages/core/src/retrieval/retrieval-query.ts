import type { MemoryScope } from "../representation";

export type RetrievalStrategy = "lexical" | "semantic" | "hybrid";

export interface RetrievalQuery {
  query: string;
  scope: MemoryScope;
  /** Optional explicit allow-list of searchable scopes (hard isolation). */
  scopes?: MemoryScope[];
  limit?: number;
  strategy?: RetrievalStrategy;
  asOf?: Date;
  includeInactive?: boolean;
}
