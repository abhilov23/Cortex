import type { MemoryScope } from "../representation";

export type RetrievalStrategy = "lexical" | "semantic" | "hybrid";

export interface RetrievalQuery {
  query: string;
  scope: MemoryScope;
  limit?: number;
  strategy?: RetrievalStrategy;
  asOf?: Date;
  includeInactive?: boolean;
}
