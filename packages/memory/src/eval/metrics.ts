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
