// A couple's link is their names: "Evans" and "Selina" -> evans-selina.

// Letters used in Ghanaian names that do not reduce to a plain one by themselves.
const LETTERS = { "\u0254": "o", "\u025b": "e", "\u014b": "n" };

const slugPart = (value) =>
  String(value ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[\u0254\u025b\u014b]/g, (letter) => LETTERS[letter])
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 30)
    .replace(/^-+|-+$/g, "");

export const coupleSlug = (g) => [slugPart(g.partnerOne), slugPart(g.partnerTwo)].filter(Boolean).join("-") || "wedding";

/** Two couples can share names: the later one gets the wedding year, then a number. */
export function freeSlug(couple, isTaken) {
  const base = coupleSlug(couple);
  if (!isTaken(base)) return base;
  const year = (couple.date || "").slice(0, 4);
  const start = year ? `${base}-${year}` : base;
  if (year && !isTaken(start)) return start;
  let n = 2;
  while (isTaken(`${start}-${n}`)) n += 1;
  return `${start}-${n}`;
}
