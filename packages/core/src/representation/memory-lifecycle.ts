export type MemoryStatus = "active" | "superseded" | "archived" | "expired";

export type MemoryLifecycleEvent =
  | "created"
  | "updated"
  | "reinforced"
  | "conflicted"
  | "resolved"
  | "merged"
  | "decayed"
  | "superseded"
  | "archived"
  | "expired"
  | "deleted";

export interface MemoryHistoryEntry {
  event: MemoryLifecycleEvent;
  at: Date;
  reason: string;
  version: number;
  previousContent?: string;
  nextContent?: string;
  relatedMemoryId?: string;
}
