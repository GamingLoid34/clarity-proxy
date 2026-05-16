/** Rensar Haiku-titlar från markdown och oönskade tecken innan de sparas i DB. */
export function sanitizeGeneratedTitle(raw: string): string {
  let s = raw.replace(/\r\n/g, "\n").trim();
  s = s.replace(/^["'`""''„«»]+|["'`""''„«»]+$/gu, "");
  const firstLine = (s.split("\n")[0] ?? "").trim();
  s = firstLine.replace(/^#{1,6}\s+/, "").trim();
  s = s.replace(/^[*\-–—]\s+/, "").trim();
  s = s.replace(/^#{1,6}\s*/, "").trim();
  s = s.replace(/^[*\-–—]+\s*/, "").trim();
  s = s.replace(/^["'`""''„«»]+|["'`""''„«»]+$/gu, "").trim();
  return s.slice(0, 120);
}
