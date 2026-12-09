/** Split text into matching and non-matching pieces for highlighting (R-SEARCH-1). Case is ignored. */
export interface Piece {
  text: string;
  match: boolean;
}

export function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function highlightParts(text: string, query: string): Piece[] {
  const q = query.trim();
  if (!q || !text) return text ? [{ text, match: false }] : [];
  const re = new RegExp(escapeRegExp(q), "gi");
  const out: Piece[] = [];
  let last = 0;
  for (const m of text.matchAll(re)) {
    const i = m.index ?? 0;
    if (i > last) out.push({ text: text.slice(last, i), match: false });
    out.push({ text: m[0], match: true });
    last = i + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last), match: false });
  return out;
}
