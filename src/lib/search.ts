/** Combine independently ranked results without allowing one source to duplicate another. */
export function mergeSearchResults<T extends { id: string }>(lexical: T[], semantic: T[]): T[] {
  const scores = new Map<string, { item: T; score: number; order: number }>();
  for (const list of [lexical, semantic]) {
    list.forEach((item, rank) => {
      const existing = scores.get(item.id);
      if (existing) existing.score += 1 / (60 + rank);
      else scores.set(item.id, { item, score: 1 / (60 + rank), order: scores.size });
    });
  }
  return [...scores.values()].sort((a, b) => b.score - a.score || a.order - b.order).map(({ item }) => item);
}

/** Reserve the first five slots for semantic results and page lexical results after them. */
export function searchPageWindow(page: number, semanticCount: number, size = 20) {
  const firstCount = page === 0 ? semanticCount : 0;
  return { offset: Math.max(0, page * size - semanticCount), limit: size - firstCount };
}
