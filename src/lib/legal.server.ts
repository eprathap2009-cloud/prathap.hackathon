import { generateEmbeddings, streamResponse } from "@lovable.dev/ai-gateway";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { RetrievedSection } from "./legal-types";
import { SAMPLE_CORPUS } from "./sample-corpus";

const HEADING = /^\s*((?:section|sec\.|article|art\.|§|clause|rule|regulation)\s*[\w.\-()]+)/i;

export function splitSections(content: string): { section: string; text: string }[] {
  const lines = content.replace(/\r/g, "").split("\n");
  const out: { section: string; text: string }[] = [];
  let cur: { section: string; lines: string[] } | null = null;
  for (const line of lines) {
    const m = line.match(HEADING);
    if (m && m[1]) {
      if (cur) out.push({ section: cur.section, text: cur.lines.join("\n").trim() });
      cur = { section: m[1].replace(/[.:]$/, ""), lines: [line] };
    } else if (cur) cur.lines.push(line);
    else cur = { section: "Preamble", lines: [line] };
  }
  if (cur) out.push({ section: cur.section, text: cur.lines.join("\n").trim() });
  const filtered = out.filter((s) => s.text.length > 0);
  if (filtered.length > 1) return filtered;
  // No headings: fall back to paragraphs, labelled as such (not as statutory sections).
  return content
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((text, i) => ({ section: `Paragraph ${i + 1}`, text }));
}

export async function embed(texts: string[]): Promise<number[][]> {
  const out: number[][] = [];
  for (let i = 0; i < texts.length; i += 50) {
    const batch = texts.slice(i, i + 50).map((t) => t.slice(0, 6000));
    const res = await generateEmbeddings({ model: "google/gemini-embedding-2", input: batch });
    for (const d of res.data) out.push(d.embedding as number[]);
  }
  return out;
}

function cosine(a: number[], b: number[]): number {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) {
    const x = a[i] ?? 0, y = b[i] ?? 0;
    dot += x * y; na += x * x; nb += y * y;
  }
  return dot / (Math.sqrt(na) * Math.sqrt(nb) || 1);
}

export async function insertDocument(doc: { title: string; regulation: string; jurisdiction: string; content: string; isSample: boolean }) {
  const { data, error } = await supabaseAdmin
    .from("legal_documents")
    .insert({ title: doc.title, regulation: doc.regulation, jurisdiction: doc.jurisdiction, content: doc.content, is_sample: doc.isSample })
    .select("id")
    .single();
  if (error || !data) throw new Error("Could not save document");
  const sections = splitSections(doc.content);
  const vectors = await embed(sections.map((s) => `${doc.regulation} ${s.section}\n${s.text}`));
  const rows = sections.map((s, i) => ({ document_id: data.id, section: s.section, text: s.text, position: i, embedding: vectors[i] ?? null }));
  const { error: e2 } = await supabaseAdmin.from("legal_sections").insert(rows);
  if (e2) throw new Error("Could not save sections");
  return { id: data.id, sections: sections.length };
}

export async function seedSampleCorpus() {
  const { count } = await supabaseAdmin.from("legal_documents").select("id", { count: "exact", head: true }).eq("is_sample", true);
  if ((count ?? 0) > 0) return 0;
  for (const d of SAMPLE_CORPUS) await insertDocument({ ...d, isSample: true });
  return SAMPLE_CORPUS.length;
}

export async function retrieve(query: string, k = 14): Promise<RetrievedSection[]> {
  const { data: docs } = await supabaseAdmin.from("legal_documents").select("id,title,regulation,jurisdiction,is_sample");
  if (!docs || docs.length === 0) return [];
  const { data: secs } = await supabaseAdmin.from("legal_sections").select("id,document_id,section,text,embedding").limit(2000);
  const [qv] = await embed([query]);
  const byId = new Map(docs.map((d) => [d.id, d]));
  const scored = (secs ?? [])
    .map((s) => ({ s, score: qv && Array.isArray(s.embedding) ? cosine(qv, s.embedding as number[]) : 0 }))
    .sort((a, b) => b.score - a.score)
    .slice(0, k);
  return scored.map(({ s, score }, i) => {
    const d = byId.get(s.document_id);
    return {
      ref: `S${i + 1}`,
      sectionId: s.id,
      documentId: s.document_id,
      documentTitle: d?.title ?? "",
      regulation: d?.regulation ?? "",
      jurisdiction: d?.jurisdiction ?? "",
      section: s.section,
      text: s.text,
      score: Math.round(score * 1000) / 1000,
      isSample: d?.is_sample ?? false,
    };
  });
}

export function corpusBlock(sections: RetrievedSection[]): string {
  return sections
    .map((s) => `[${s.ref}] ${s.regulation} — ${s.section} (Jurisdiction: ${s.jurisdiction})\n"""\n${s.text}\n"""`)
    .join("\n\n");
}

export const GROUNDING_RULES = `STRICT RULES:
- Use ONLY the numbered source sections provided. Never cite any law, section or text that is not provided.
- Every quote must be copied character-for-character from the cited source section (a contiguous excerpt). Do not paraphrase inside quotes.
- If something cannot be supported by a provided section, do not state it as a legal obligation.
- Never propose removing, weakening or bypassing a mandatory statutory right or obligation.`;

/** Streams a strict-JSON Responses call to completion and parses it. */
export async function aiJson<T>(instructions: string, prompt: string, name: string, schema: Record<string, unknown>): Promise<T> {
  const stream = await streamResponse({
    model: "openai/gpt-6-astra",
    instructions,
    input: [{ role: "user", content: prompt }],
    text: { format: { type: "json_schema", name, schema, strict: true } },
  });
  let text = "";
  for await (const ev of stream) {
    if (ev.type === "response.output_text.delta") text += ev.delta;
  }
  return JSON.parse(text) as T;
}

const str = { type: "string" };
export const obj = (props: Record<string, unknown>) => ({
  type: "object",
  properties: props,
  required: Object.keys(props),
  additionalProperties: false,
});
export const arr = (items: unknown) => ({ type: "array", items });
export const S = str;

export const conflictSchema = obj({
  aRef: S, aQuote: S, bRef: S, bQuote: S, explanation: S, whyIncompatible: S, applicability: S, workaround: S, residualRisk: S,
  riskLevel: { type: "string", enum: ["low", "medium", "high"] },
});

export const architectureSchema = obj({
  systemArchitecture: S, dataFlow: S, dataStorage: S, accessControl: S, encryption: S, crossBorder: S, audit: S, compliancePolicy: S, riskAssessment: S,
  rightsPreserved: arr(S),
  diagram: obj({
    nodes: arr(obj({ id: S, label: S, zone: S })),
    edges: arr(obj({ from: S, to: S, label: S })),
  }),
});

export const policySchema = obj({ title: S, sections: arr(obj({ heading: S, body: S })) });
