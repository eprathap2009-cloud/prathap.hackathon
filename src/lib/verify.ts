import type { RetrievedSection, Verification } from "./legal-types";

/** Normalises only whitespace and quote/dash glyphs; wording, case and punctuation must match. */
export function normalizeForMatch(s: string): string {
  return s
    .replace(/[\u2018\u2019\u201B]/g, "'")
    .replace(/[\u201C\u201D\u201F]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

/** Strict citation check: the quote must appear verbatim in the cited section. */
export function verifyQuote(
  ref: string,
  quote: string,
  sections: RetrievedSection[],
): { status: Verification; note: string } {
  const q = normalizeForMatch(quote).replace(/^["']|["']$/g, "");
  const cited = sections.find((s) => s.ref === ref);
  if (!cited) return { status: "UNVERIFIED", note: `Cited source ${ref} was not retrieved from the corpus.` };
  if (q.length < 12) return { status: "UNVERIFIED", note: "Quotation too short to verify." };
  if (normalizeForMatch(cited.text).includes(q)) {
    return { status: "VERIFIED", note: `Exact match in ${cited.regulation} ${cited.section}.` };
  }
  const elsewhere = sections.find((s) => s.ref !== ref && normalizeForMatch(s.text).includes(q));
  if (elsewhere) {
    return { status: "MISMATCH", note: `Text exists but in ${elsewhere.regulation} ${elsewhere.section}, not the cited section.` };
  }
  return { status: "MISMATCH", note: "Quotation does not match the source text verbatim." };
}
