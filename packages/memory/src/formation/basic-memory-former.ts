import type {
  FormationCandidateTrace,
  FormationResult,
  MemoryCandidate,
  MemoryFormer,
  MemoryInput,
  MemoryType,
} from "@abhilov/cortex-core";

export interface BasicMemoryFormerOptions {
  minImportance?: number;
  minConfidence?: number;
}

const FILLER_PATTERNS = [
  /^(hi|hello|hey|yo|sup|hiya)(\s+there)?[.!]*$/i,
  /^(thanks|thank you|thx|ty)(\s+(so much|a lot|very much))?[.!]*$/i,
  /^(ok|okay|sure|yep|yeah|yes|no|nope|nah|got it|understood|alright|cool|nice|great|awesome|bye|goodbye|see ya)[.!]*$/i,
  /^(good\s+(morning|afternoon|evening|night))[.!]*$/i,
];

const PROCEDURAL_PATTERNS = [
  /\b(how to|steps to|workflow|procedure|checklist|make sure to|remember to|be sure to|before deploying|after deploying|when deploying|always run|never run|deploy by)\b/i,
];

const EPISODIC_PATTERNS = [
  /\b(yesterday|last week|last month|last year|earlier today|this morning|happened|failed because|crashed because|deployed|migrated|released|met with|fixed|completed|on \d{4}-\d{2}-\d{2})\b/i,
];

const ENTITY_PATTERNS = [
  /\b(my name is|is named|is called|works at|works on|lives in|based in|founded|is a|is an)\b/i,
];

const HIGH_IMPORTANCE_PATTERNS = [
  /\b(prefer|prefers|primarily|always|never|important|critical|must|require|requires|required|favorite|hate|love|strongly|essential|strictly)\b/i,
];

const DOMAIN_SIGNAL_PATTERNS = [
  /\b(use|uses|using|build|building|built|deploy|stack|language|framework|database|architecture|repo|repository|monorepo|project|workflow|runtime|backend|frontend|typescript|javascript|python|rust|go|pnpm|npm|postgres|redis|next|react|node)\b/i,
  /\b(my name is|works at|works on|lives in|team|company|client|deadline)\b/i,
];

const EXPLICIT_MEMORY_PATTERNS = [/\b(remember that|note that|keep in mind|fyi)\b/i];

const HEDGE_PATTERNS = [
  /\b(maybe|might|probably|possibly|perhaps|i think|not sure|guess|sometimes|sort of|kind of|temporarily|for now)\b/i,
];

const DIRECT_CONFIDENCE_PATTERNS = [
  /\b(i prefer|i use|i primarily|i always|i never|my name is|we use|we prefer|always|never|definitely|strictly)\b/i,
];

function roundScore(value: number): number {
  return Math.round(clamp(value) * 100) / 100;
}

function clamp(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function splitStatements(input: string): string[] {
  const lines = input
    .split(/\r?\n+/)
    .map((line) => line.trim())
    .filter(Boolean);

  const statements: string[] = [];

  for (const line of lines) {
    const parts = line
      .split(/(?<=[.!?])\s+/)
      .map((part) => part.trim())
      .filter(Boolean);

    statements.push(...parts);
  }

  return statements;
}

function countWords(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

function classifyType(statement: string): { type: MemoryType; rule: string } {
  if (PROCEDURAL_PATTERNS.some((pattern) => pattern.test(statement))) {
    return { type: "procedural", rule: "procedural-cue" };
  }

  if (EPISODIC_PATTERNS.some((pattern) => pattern.test(statement))) {
    return { type: "episodic", rule: "episodic-cue" };
  }

  if (ENTITY_PATTERNS.some((pattern) => pattern.test(statement))) {
    return { type: "entity", rule: "entity-cue" };
  }

  return { type: "semantic", rule: "default-semantic" };
}

function scoreImportance(statement: string): number {
  let score = 0.5;

  if (HIGH_IMPORTANCE_PATTERNS.some((pattern) => pattern.test(statement))) {
    score += 0.25;
  }

  if (DOMAIN_SIGNAL_PATTERNS.some((pattern) => pattern.test(statement))) {
    score += 0.15;
  }

  if (EXPLICIT_MEMORY_PATTERNS.some((pattern) => pattern.test(statement))) {
    score += 0.1;
  }

  return roundScore(score);
}

function scoreConfidence(statement: string): number {
  let score = 0.8;

  if (HEDGE_PATTERNS.some((pattern) => pattern.test(statement))) {
    score -= 0.25;
  }

  if (DIRECT_CONFIDENCE_PATTERNS.some((pattern) => pattern.test(statement))) {
    score += 0.1;
  }

  return roundScore(score);
}

export class BasicMemoryFormer implements MemoryFormer {
  readonly name = "basic-memory-former";
  private readonly minImportance: number;
  private readonly minConfidence: number;

  constructor(options: BasicMemoryFormerOptions = {}) {
    this.minImportance = clamp(options.minImportance ?? 0.4);
    this.minConfidence = clamp(options.minConfidence ?? 0.5);
  }

  async form(input: MemoryInput): Promise<FormationResult> {
    const startedAt = performance.now();
    const raw = input.content;

    if (!raw.trim()) {
      return {
        candidates: [],
        trace: {
          input: raw,
          candidateCount: 1,
          acceptedCount: 0,
          skippedCount: 1,
          candidates: [
            {
              content: raw,
              decision: "skip",
              reason: "Input content is empty or whitespace only.",
            },
          ],
          durationMs: performance.now() - startedAt,
        },
      };
    }

    const statements = splitStatements(raw);
    const candidates: MemoryCandidate[] = [];
    const candidateTraces: FormationCandidateTrace[] = [];

    for (const statement of statements) {
      if (FILLER_PATTERNS.some((pattern) => pattern.test(statement))) {
        candidateTraces.push({
          content: statement,
          decision: "skip",
          reason: "Statement is conversational filler or a greeting.",
        });
        continue;
      }

      if (statement.endsWith("?")) {
        candidateTraces.push({
          content: statement,
          decision: "skip",
          reason: "Questions do not represent factual memories to store.",
        });
        continue;
      }

      if (statement.length < 8 || countWords(statement) < 3) {
        candidateTraces.push({
          content: statement,
          decision: "skip",
          reason: "Statement is too short to form a useful memory.",
        });
        continue;
      }

      const { type, rule } = classifyType(statement);
      const importance = scoreImportance(statement);
      const confidence = scoreConfidence(statement);
      const metadata = {
        ...input.metadata,
        extractor: this.name,
        rule,
      };

      if (importance < this.minImportance) {
        candidateTraces.push({
          content: statement,
          type,
          importance,
          confidence,
          decision: "skip",
          reason: `Importance (${importance.toFixed(2)}) is below threshold (${this.minImportance.toFixed(2)}).`,
          metadata,
        });
        continue;
      }

      if (confidence < this.minConfidence) {
        candidateTraces.push({
          content: statement,
          type,
          importance,
          confidence,
          decision: "skip",
          reason: `Confidence (${confidence.toFixed(2)}) is below threshold (${this.minConfidence.toFixed(2)}).`,
          metadata,
        });
        continue;
      }

      candidates.push({
        content: statement,
        type,
        importance,
        confidence,
        metadata,
      });

      candidateTraces.push({
        content: statement,
        type,
        importance,
        confidence,
        decision: "store",
        reason: `Accepted as ${type} memory (matched ${rule} heuristic).`,
        metadata,
      });
    }

    const acceptedCount = candidates.length;

    return {
      candidates,
      trace: {
        input: raw,
        candidateCount: candidateTraces.length,
        acceptedCount,
        skippedCount: candidateTraces.length - acceptedCount,
        candidates: candidateTraces,
        durationMs: performance.now() - startedAt,
      },
    };
  }
}
