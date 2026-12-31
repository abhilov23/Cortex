import type { MemoryInput } from "./formation-input";
import type { FormationResult } from "./formation-result";

export interface MemoryFormer {
  readonly name?: string;
  form(input: MemoryInput): Promise<FormationResult>;
}
