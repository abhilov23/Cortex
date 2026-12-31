export type MemorySource = string;
export type MemoryCreator = string;

export interface MemoryProvenance {
  source: MemorySource;
  createdBy: MemoryCreator;
  interactionId?: string;
  messageId?: string;
}