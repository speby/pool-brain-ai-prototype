/** Lowercase words only, so punctuation, casing and smart quotes never break a comparison. */
export const words = (s: string) =>
  s.toLowerCase().replace(/[’‘`]/g, "'").replace(/[^\p{L}\p{N}'.%]+/gu, " ").replace(/(^|\s)['.]+|['.]+(?=\s|$)/g, "$1").trim().split(/\s+/).filter(Boolean);

export const contains = (haystack: string, needle: string) => {
  const n = words(needle);
  return n.length > 0 && ` ${words(haystack).join(" ")} `.includes(` ${n.join(" ")} `);
};

/** Share of words in common, in order (0 to 1). */
export function similarity(a: string, b: string) {
  const x = words(a), y = words(b);
  if (!x.length || !y.length) return 0;
  let prev = new Array(y.length + 1).fill(0);
  for (const w of x) {
    const row = [0];
    for (let j = 1; j <= y.length; j++) row[j] = w === y[j - 1] ? prev[j - 1] + 1 : Math.max(prev[j], row[j - 1]);
    prev = row;
  }
  return (2 * prev[y.length]) / (x.length + y.length);
}
