import type { MemoryScope } from "../representation";

export interface RetrievalQuery {
  query: string;
  scope: MemoryScope;
  limit?: number;
}
