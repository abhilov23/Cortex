export function precisionAtK(
  retrievedIds: string[],
  expectedIds: string[],
  k: number,
): number {
  const topK = retrievedIds.slice(0, Math.max(0, k));
  if (topK.length === 0) return 0;
  const expected = new Set(expectedIds);
  let hits = 0;
  for (const id of topK) {
    if (expected.has(id)) hits += 1;
  }
  return hits / topK.length;
}

export function recallAtK(
  retrievedIds: string[],
  expectedIds: string[],
  k: number,
): number {
  if (expectedIds.length === 0) return 1;
  const topK = retrievedIds.slice(0, Math.max(0, k));
  const expected = new Set(expectedIds);
  let hits = 0;
  for (const id of topK) {
    if (expected.has(id)) hits += 1;
  }
  return hits / expected.size;
}

export function mrr(retrievedIds: string[], expectedIds: string[]): number {
  if (expectedIds.length === 0) return 1;
  const expected = new Set(expectedIds);
  for (let i = 0; i < retrievedIds.length; i += 1) {
    if (expected.has(retrievedIds[i]!)) {
      return 1 / (i + 1);
    }
  }
  return 0;
}

export function formationMetrics(
  truePositives: number,
  falsePositives: number,
  falseNegatives: number,
): { precision: number; recall: number; f1: number } {
  const precision =
    truePositives + falsePositives === 0
      ? 1
      : truePositives / (truePositives + falsePositives);
  const recall =
    truePositives + falseNegatives === 0
      ? 1
      : truePositives / (truePositives + falseNegatives);
  const f1 =
    precision + recall === 0
      ? 0
      : (2 * precision * recall) / (precision + recall);
  return { precision, recall, f1 };
}

export function contextRecall(
  injectedText: string,
  expectedTerms: string[],
): number {
  if (expectedTerms.length === 0) return 1;
  const lower = injectedText.toLowerCase();
  let matched = 0;
  for (const term of expectedTerms) {
    if (lower.includes(term.toLowerCase())) {
      matched += 1;
    }
  }
  return matched / expectedTerms.length;
}

export function contextUtilization(
  tokensUsed: number,
  tokenBudget: number,
): number {
  if (tokenBudget <= 0) return 0;
  return Math.max(0, Math.min(1, tokensUsed / tokenBudget));
}

export function ndcgAtK(
  retrievedIds: string[],
  relevance: string[] | Record<string, number>,
  k: number,
): number {
  const topK = retrievedIds.slice(0, Math.max(0, k));
  if (topK.length === 0) return 0;

  const gainOf = (id: string): number => {
    if (Array.isArray(relevance)) {
      return relevance.includes(id) ? 1 : 0;
    }
    return Math.max(0, relevance[id] ?? 0);
  };

  let dcg = 0;
  for (let i = 0; i < topK.length; i += 1) {
    const rel = gainOf(topK[i]!);
    if (rel > 0) dcg += (Math.pow(2, rel) - 1) / Math.log2(i + 2);
  }

  const allGains = Array.isArray(relevance)
    ? relevance.map(() => 1)
    : Object.values(relevance).map((g) => Math.max(0, g));
  allGains.sort((a, b) => b - a);
  const ideal = allGains.slice(0, Math.max(0, k));
  let idcg = 0;
  for (let i = 0; i < ideal.length; i += 1) {
    const rel = ideal[i]!;
    if (rel > 0) idcg += (Math.pow(2, rel) - 1) / Math.log2(i + 2);
  }

  return idcg === 0 ? 0 : dcg / idcg;
}

export function duplicateRate(contents: string[]): number {
  if (contents.length === 0) return 0;
  const seen = new Set<string>();
  let duplicates = 0;
  for (const raw of contents) {
    const norm = raw
      .toLowerCase()
      .replace(/[^\w\s]/g, "")
      .replace(/\s+/g, " ")
      .trim();
    if (seen.has(norm)) duplicates += 1;
    seen.add(norm);
  }
  return duplicates / contents.length;
}

export function contradictionRate(
  memories: Array<{ conflictsWith?: string[] }>,
): number {
  if (memories.length === 0) return 0;
  const conflicted = memories.filter(
    (m) => (m.conflictsWith?.length ?? 0) > 0,
  ).length;
  return conflicted / memories.length;
}

export function contextPollution(
  injectedContents: string[],
  expectedTerms: string[],
): number {
  if (injectedContents.length === 0) return 0;
  if (expectedTerms.length === 0) return 1;
  const terms = expectedTerms.map((t) => t.toLowerCase());
  const irrelevant = injectedContents.filter((txt) => {
    const lower = txt.toLowerCase();
    return !terms.some((t) => lower.includes(t));
  }).length;
  return irrelevant / injectedContents.length;
}

export function tokenEfficiency(
  expectedTerms: string[],
  injectedText: string,
  tokensUsed: number,
): number {
  if (tokensUsed <= 0 || expectedTerms.length === 0) return 0;
  const lower = injectedText.toLowerCase();
  const matched = expectedTerms.filter((t) =>
    lower.includes(t.toLowerCase()),
  ).length;
  return (matched / tokensUsed) * 100;
}
