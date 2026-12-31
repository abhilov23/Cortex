import type { RetrievalQuery } from "./retrieval-query";
import type { RetrievalResult } from "./retrieval-result";

export interface Retriever {
  retrieve(query: RetrievalQuery): Promise<RetrievalResult>;
}
