export type MemoryStatus =
  | "candidate"
  | "active"
  | "reinforced"
  | "consolidated"
  | "decayed"
  | "superseded"
  | "archived"
  | "expired";

export type MemoryLifecycleEvent =
  | "created"
  | "activated"
  | "updated"
  | "reinforced"
  | "consolidated"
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
  fromStatus?: MemoryStatus;
  toStatus?: MemoryStatus;
  strategy?: string;
  previousContent?: string;
  nextContent?: string;
  relatedMemoryId?: string;
}
