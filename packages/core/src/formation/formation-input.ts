import type { MemoryMetadata, MemoryScope } from "../representation";

export interface MemoryInput {
  content: string;
  scope: MemoryScope;
  source?: string;
  createdBy?: string;
  interactionId?: string;
  messageId?: string;
  metadata?: MemoryMetadata;
}
