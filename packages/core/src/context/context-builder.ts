import type { ContextRequest, ContextResult } from "./context-types";

export interface ContextBuilder {
  build(request: ContextRequest): Promise<ContextResult>;
}
