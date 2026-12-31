const DAY_MS = 24 * 60 * 60 * 1000;

export function recencyScore(createdAt: Date, now: Date = new Date()): number {
  const ageMs = Math.max(0, now.getTime() - createdAt.getTime());
  const ageDays = ageMs / DAY_MS;

  return Math.exp(-ageDays / 30);
}
