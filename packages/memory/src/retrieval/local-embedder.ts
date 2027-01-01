import type { EmbeddingProvider } from "@abhilov/cortex-core";

const STOPWORDS = new Set([
  "a",
  "an",
  "and",
  "are",
  "as",
  "at",
  "be",
  "by",
  "do",
  "does",
  "for",
  "from",
  "has",
  "have",
  "i",
  "in",
  "is",
  "it",
  "me",
  "my",
  "of",
  "on",
  "or",
  "should",
  "that",
  "the",
  "this",
  "to",
  "user",
  "was",
  "we",
  "what",
  "when",
  "where",
  "which",
  "who",
  "with",
]);

/**
 * Lightweight concept groups so deterministic local embeddings capture common
 * developer-domain paraphrases (e.g. "server programming" <-> "backend development")
 * without requiring an external API or model download.
 */
const CONCEPT_GROUPS: Record<string, string[]> = {
  concept_backend: ["backend", "server", "api", "service", "services", "endpoint"],
  concept_frontend: ["frontend", "client", "ui", "browser", "react", "interface"],
  concept_language: ["language", "programming", "code", "coding", "stack"],
  concept_typescript: ["typescript", "ts", "javascript", "js", "node", "nodejs"],
  concept_pkg: ["pnpm", "npm", "yarn", "bun", "package", "packages", "manager", "monorepo", "monorepos"],
  concept_db: ["database", "db", "postgres", "postgresql", "sqlite", "redis", "storage", "sql"],
  concept_deploy: ["deploy", "deploying", "deployment", "release", "production", "staging", "ship"],
  concept_test: ["test", "tests", "testing", "vitest", "jest", "check", "typecheck", "typechecks"],
  concept_failure: ["fail", "failed", "failure", "error", "crash", "crashed", "missing", "bug", "incident"],
  concept_preference: ["prefer", "prefers", "primary", "primarily", "favorite", "like", "likes", "use", "uses"],
  concept_coffee: ["coffee", "espresso", "roast", "latte", "tea", "morning", "drink", "drinks"],
};

const TERM_TO_CONCEPTS = new Map<string, string[]>();
for (const [concept, terms] of Object.entries(CONCEPT_GROUPS)) {
  for (const term of terms) {
    const existing = TERM_TO_CONCEPTS.get(term) ?? [];
    existing.push(concept);
    TERM_TO_CONCEPTS.set(term, existing);
  }
}

function hashFnv1a(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function stemLight(token: string): string {
  if (token.length > 5 && token.endsWith("ing")) return token.slice(0, -3);
  if (token.length > 4 && token.endsWith("ed")) return token.slice(0, -2);
  if (token.length > 4 && token.endsWith("ment")) return token.slice(0, -4);
  if (token.length > 3 && token.endsWith("s") && !token.endsWith("ss")) {
    return token.slice(0, -1);
  }
  return token;
}

export function extractSignificantTokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\w\s]/g, " ")
    .split(/\s+/)
    .filter((token) => token.length > 1 && !STOPWORDS.has(token));
}

export class LocalHashEmbedder implements EmbeddingProvider {
  readonly name = "local-hash-embedder";
  readonly dimensions: number;

  constructor(dimensions = 128) {
    this.dimensions = Math.max(16, Math.floor(dimensions));
  }

  async embed(text: string): Promise<number[]> {
    const vector = new Array<number>(this.dimensions).fill(0);
    const tokens = extractSignificantTokens(text);

    const addFeature = (feature: string, weight: number) => {
      const h = hashFnv1a(feature);
      const index = h % this.dimensions;
      const sign = (h & 1) === 0 ? 1 : -1;
      vector[index] = (vector[index] ?? 0) + sign * weight;
    };

    for (const token of tokens) {
      addFeature(`tok:${token}`, 1.0);
      addFeature(`stem:${stemLight(token)}`, 0.9);

      const concepts = TERM_TO_CONCEPTS.get(token);
      if (concepts) {
        for (const concept of concepts) {
          addFeature(`con:${concept}`, 1.4);
        }
      }

      if (token.length >= 4) {
        for (let i = 0; i <= token.length - 3; i += 1) {
          addFeature(`tri:${token.slice(i, i + 3)}`, 0.25);
        }
      }
    }

    let normSq = 0;
    for (const value of vector) {
      normSq += value * value;
    }

    if (normSq === 0) {
      return vector;
    }

    const norm = Math.sqrt(normSq);
    return vector.map((value) => value / norm);
  }
}

export function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  if (len === 0) return 0;

  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < len; i += 1) {
    const av = a[i] ?? 0;
    const bv = b[i] ?? 0;
    dot += av * bv;
    normA += av * av;
    normB += bv * bv;
  }

  if (normA === 0 || normB === 0) return 0;
  return Math.max(0, Math.min(1, dot / (Math.sqrt(normA) * Math.sqrt(normB))));
}
