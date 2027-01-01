import type { Memory } from "../representation";

interface FactClaim {
  slot: string;
  value: string;
}

const CLAIM_PATTERNS: Array<{ slot: string; regex: RegExp }> = [
  {
    slot: "use-for",
    regex: /\b(?:i|we|user)\s+(?:now\s+)?(?:primarily\s+)?uses?\s+([a-z0-9.+#-]+)\s+for\s+([a-z0-9\s-]+?)(?:[.!]|$)/i,
  },
  {
    slot: "prefer-for",
    regex: /\b(?:i|we|user)\s+(?:now\s+)?(?:strongly\s+)?prefers?\s+([a-z0-9.+#-]+)\s+(?:for|over)\s+([a-z0-9\s-]+?)(?:[.!]|$)/i,
  },
  {
    slot: "prefer",
    regex: /\b(?:i|we|user)\s+(?:now\s+)?(?:strongly\s+)?prefers?\s+([a-z0-9.+#-]+)(?:[.!]|$)/i,
  },
  {
    slot: "name",
    regex: /\b(?:my|user(?:'s)?)\s+name is\s+([a-z0-9\s-]+?)(?:[.!]|$)/i,
  },
  {
    slot: "work-at",
    regex: /\b(?:i|user)\s+works?\s+at\s+([a-z0-9\s.-]+?)(?:[.!]|$)/i,
  },
  {
    slot: "live-in",
    regex: /\b(?:i|user)\s+lives?\s+in\s+([a-z0-9\s.-]+?)(?:[.!]|$)/i,
  },
];

function normalizeSlotValue(raw: string): string {
  return raw.toLowerCase().replace(/\s+/g, " ").trim();
}

export function extractClaim(content: string): FactClaim | null {
  for (const { slot, regex } of CLAIM_PATTERNS) {
    const match = regex.exec(content);
    if (!match) continue;

    if (slot === "use-for" || slot === "prefer-for") {
      const value = normalizeSlotValue(match[1] ?? "");
      const target = normalizeSlotValue(match[2] ?? "");
      if (value && target) {
        return { slot: `${slot}:${target}`, value };
      }
      continue;
    }

    const value = normalizeSlotValue(match[1] ?? "");
    if (value) {
      return { slot, value };
    }
  }

  return null;
}

export interface DetectedConflict {
  memory: Memory;
  slot: string;
  existingValue: string;
  incomingValue: string;
}

export function detectConflicts(
  candidateContent: string,
  activeMemories: Memory[],
): DetectedConflict[] {
  const incoming = extractClaim(candidateContent);
  if (!incoming) {
    return [];
  }

  const conflicts: DetectedConflict[] = [];

  for (const memory of activeMemories) {
    const status = memory.status ?? "active";
    if (status !== "active" && status !== "reinforced" && status !== "consolidated") {
      continue;
    }

    const existing = extractClaim(memory.content);
    if (!existing) continue;

    if (existing.slot === incoming.slot && existing.value !== incoming.value) {
      conflicts.push({
        memory,
        slot: incoming.slot,
        existingValue: existing.value,
        incomingValue: incoming.value,
      });
    }
  }

  return conflicts;
}
