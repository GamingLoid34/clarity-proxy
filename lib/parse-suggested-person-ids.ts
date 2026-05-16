/** Parse Haiku reply: comma/newline-separated numeric ids; ignore invalid. */
export function parseSuggestedPersonIds(reply: string, validIds: Set<number>): number[] {
  const tokens = reply.split(/[\s,;]+/).map((t) => t.trim()).filter(Boolean);
  const out: number[] = [];
  const seen = new Set<number>();
  for (const t of tokens) {
    const n = Number.parseInt(t, 10);
    if (!Number.isFinite(n) || n <= 0 || !validIds.has(n) || seen.has(n)) {
      continue;
    }
    seen.add(n);
    out.push(n);
  }
  return out;
}
