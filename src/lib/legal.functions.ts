import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { AgentKey, AmendmentRun, AnalysisResult, Architecture, Conflict, FeatureInput, Obligation, Policy, RetrievedSection } from "./legal-types";
import { emptyResult } from "./legal-types";
import { verifyQuote } from "./verify";

const featureSchema = z.object({
  productName: z.string().trim().min(1).max(200),
  description: z.string().trim().min(1).max(4000),
  feature: z.string().trim().min(1).max(4000),
  regions: z.string().trim().min(1).max(500),
  sector: z.string().trim().min(1).max(200),
  dataTypes: z.string().trim().min(1).max(1000),
  requirements: z.string().trim().max(4000),
});

const featureText = (f: FeatureInput) =>
  `Product: ${f.productName}\nDescription: ${f.description}\nProposed feature: ${f.feature}\nRegions: ${f.regions}\nSector: ${f.sector}\nData types: ${f.dataTypes}\nBusiness requirements: ${f.requirements}`;

// ---------- Documents ----------
export const listDocuments = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin.from("legal_documents").select("id,title,regulation,jurisdiction,is_sample,created_at").order("created_at", { ascending: false });
  const { data: secs } = await supabaseAdmin.from("legal_sections").select("document_id");
  const counts = new Map<string, number>();
  for (const s of secs ?? []) counts.set(s.document_id, (counts.get(s.document_id) ?? 0) + 1);
  return (data ?? []).map((d) => ({ ...d, sectionCount: counts.get(d.id) ?? 0 }));
});

export const getDocument = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: doc } = await supabaseAdmin.from("legal_documents").select("id,title,regulation,jurisdiction,is_sample,created_at").eq("id", data.id).maybeSingle();
    if (!doc) return null;
    const { data: secs } = await supabaseAdmin.from("legal_sections").select("id,section,text,position").eq("document_id", data.id).order("position");
    return { ...doc, sections: secs ?? [] };
  });

export const uploadDocument = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z.object({
      title: z.string().trim().min(1).max(300),
      regulation: z.string().trim().min(1).max(200),
      jurisdiction: z.string().trim().max(200),
      content: z.string().trim().min(20).max(400000),
    }).parse(d),
  )
  .handler(async ({ data }) => {
    const { insertDocument } = await import("./legal.server");
    return insertDocument({ ...data, isSample: false });
  });

export const deleteDocument = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("legal_documents").delete().eq("id", data.id);
    return { ok: true };
  });

export const loadSampleCorpus = createServerFn({ method: "POST" }).handler(async () => {
  const { seedSampleCorpus } = await import("./legal.server");
  return { added: await seedSampleCorpus() };
});

// ---------- Analyses ----------
export const listAnalyses = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin.from("analyses").select("id,product_name,status,created_at,result").order("created_at", { ascending: false }).limit(100);
  return (data ?? []).map((a) => {
    const r = a.result as unknown as AnalysisResult;
    const conflicts = r.conflicts ?? [];
    return {
      id: a.id,
      productName: a.product_name,
      status: a.status,
      createdAt: a.created_at,
      conflicts: conflicts.length,
      highRisk: conflicts.filter((c) => c.riskLevel === "high").length,
      verified: (r.obligations ?? []).filter((o) => o.verification === "VERIFIED").length,
      unverified: (r.obligations ?? []).filter((o) => o.verification !== "VERIFIED").length + conflicts.filter((c) => c.verificationA !== "VERIFIED" || c.verificationB !== "VERIFIED").length,
      amendments: (r.amendments ?? []).length,
    };
  });
});

export const getAnalysis = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: a } = await supabaseAdmin.from("analyses").select("*").eq("id", data.id).maybeSingle();
    if (!a) return null;
    return { id: a.id, status: a.status, createdAt: a.created_at, input: a.input as unknown as FeatureInput, result: a.result as unknown as AnalysisResult };
  });

export const createAnalysis = createServerFn({ method: "POST" })
  .inputValidator((d) => featureSchema.parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin
      .from("analyses")
      .insert({ product_name: data.productName, input: data, result: JSON.parse(JSON.stringify(emptyResult())) })
      .select("id")
      .single();
    if (error || !row) throw new Error("Could not create analysis");
    return { id: row.id };
  });

export const deleteAnalysis = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("analyses").delete().eq("id", data.id);
    return { ok: true };
  });

function verifyConflict(c: Omit<Conflict, "id" | "verificationA" | "verificationB" | "note">, i: number, secs: RetrievedSection[], prefix = "C"): Conflict {
  const a = verifyQuote(c.aRef, c.aQuote, secs);
  const b = verifyQuote(c.bRef, c.bQuote, secs);
  return { ...c, id: `${prefix}${i + 1}`, verificationA: a.status, verificationB: b.status, note: `A: ${a.note} B: ${b.note}` };
}

export const runAgent = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ id: z.string().uuid(), agent: z.enum(["research", "regional", "conflict", "evidence", "architect", "policy"]) }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const L = await import("./legal.server");
    const { data: row } = await supabaseAdmin.from("analyses").select("input,result").eq("id", data.id).single();
    if (!row) throw new Error("Analysis not found");
    const input = row.input as unknown as FeatureInput;
    const r = { ...emptyResult(), ...(row.result as unknown as AnalysisResult) };
    const agent = data.agent as AgentKey;
    const ctx = featureText(input);
    const save = async (status?: string) => {
      await supabaseAdmin.from("analyses").update({ result: JSON.parse(JSON.stringify(r)), ...(status ? { status } : {}) }).eq("id", data.id);
    };
    try {
      if (agent === "research") {
        const { count } = await supabaseAdmin.from("legal_documents").select("id", { count: "exact", head: true });
        if ((count ?? 0) === 0) await L.seedSampleCorpus();
        r.retrieved = await L.retrieve(`${input.feature}\n${input.dataTypes}\n${input.sector}\n${input.regions}\n${input.description}`);
        r.usedSampleCorpus = r.retrieved.some((s) => s.isSample);
        const regs = new Set(r.retrieved.map((s) => s.regulation));
        r.agents.research = { status: "done", summary: `Retrieved ${r.retrieved.length} statutory sections from ${regs.size} regulation(s) by semantic search over the corpus.${r.usedSampleCorpus ? " Includes FICTIONAL sample statutes." : ""}` };
      } else if (agent === "regional") {
        const out = await L.aiJson<{ obligations: { ref: string; quote: string; obligation: string; applicability: string; mandatory: boolean }[]; summary: string }>(
          `You are the Regional Regulation Agent of a legal compliance-engineering system. Identify obligations from the provided statute sections that apply to the proposed feature in the selected regions and sector. Skip sections that do not apply.\n${L.GROUNDING_RULES}`,
          `${ctx}\n\nSOURCE SECTIONS:\n${L.corpusBlock(r.retrieved)}`,
          "obligations",
          L.obj({ summary: L.S, obligations: L.arr(L.obj({ ref: L.S, quote: L.S, obligation: L.S, applicability: L.S, mandatory: { type: "boolean" } })) }),
        );
        r.obligations = out.obligations.map((o, i): Obligation => {
          const v = verifyQuote(o.ref, o.quote, r.retrieved);
          return { ...o, id: `O${i + 1}`, verification: v.status, verificationNote: v.note };
        });
        r.agents.regional = { status: "done", summary: out.summary };
      } else if (agent === "conflict") {
        const out = await L.aiJson<{ conflicts: Omit<Conflict, "id" | "verificationA" | "verificationB" | "note">[]; summary: string }>(
          `You are the Conflict Detection Agent. Find DIRECT contradictions between two provided legal obligations as applied to the proposed design (both cannot be satisfied simultaneously by it). Only report genuine conflicts; an empty list is acceptable. The workaround must satisfy BOTH obligations without weakening either.\n${L.GROUNDING_RULES}`,
          `${ctx}\n\nIDENTIFIED OBLIGATIONS:\n${r.obligations.map((o) => `${o.ref}: ${o.obligation}`).join("\n")}\n\nSOURCE SECTIONS:\n${L.corpusBlock(r.retrieved)}`,
          "conflicts",
          L.obj({ summary: L.S, conflicts: L.arr(L.conflictSchema) }),
        );
        r.conflicts = out.conflicts.map((c, i) => verifyConflict(c, i, r.retrieved));
        r.agents.conflict = { status: "done", summary: out.summary };
      } else if (agent === "evidence") {
        // Deterministic re-verification of every claim: no AI involved.
        r.obligations = r.obligations.map((o) => {
          const v = verifyQuote(o.ref, o.quote, r.retrieved);
          return { ...o, verification: v.status, verificationNote: v.note };
        });
        r.conflicts = r.conflicts.map((c, i) => verifyConflict(c, i, r.retrieved));
        const total = r.obligations.length + r.conflicts.length * 2;
        const ok = r.obligations.filter((o) => o.verification === "VERIFIED").length + r.conflicts.reduce((n, c) => n + (c.verificationA === "VERIFIED" ? 1 : 0) + (c.verificationB === "VERIFIED" ? 1 : 0), 0);
        r.agents.evidence = { status: "done", summary: `${ok} of ${total} quotations matched their cited source section verbatim. ${total - ok} flagged as UNVERIFIED or MISMATCH and excluded from established obligations.` };
      } else if (agent === "architect") {
        const verified = r.obligations.filter((o) => o.verification === "VERIFIED");
        const out = await L.aiJson<Architecture>(
          `You are the Compliance Architect Agent. Design a technical architecture for the proposed feature that satisfies every VERIFIED mandatory obligation and resolves the listed conflicts without removing, weakening or bypassing any statutory right. Be concrete and technical (components, regions, keys, retention jobs). Diagram: 6-12 nodes; zone is one of "Client", "Edge", "Application", "Data", "Regional", "External". In rightsPreserved list each statutory right preserved with its source ref.\n${L.GROUNDING_RULES}`,
          `${ctx}\n\nVERIFIED OBLIGATIONS:\n${verified.map((o) => `${o.ref}: ${o.obligation} — "${o.quote}"`).join("\n") || "(none)"}\n\nCONFLICTS:\n${r.conflicts.map((c) => `${c.id} ${c.aRef} vs ${c.bRef}: ${c.explanation}. Workaround: ${c.workaround}`).join("\n") || "(none)"}\n\nSOURCE SECTIONS:\n${L.corpusBlock(r.retrieved)}`,
          "architecture",
          L.architectureSchema,
        );
        r.architecture = out;
        r.agents.architect = { status: "done", summary: `Architecture with ${out.diagram.nodes.length} components; preserves ${out.rightsPreserved.length} statutory right(s).` };
      } else if (agent === "policy") {
        const out = await L.aiJson<Policy>(
          `You are the Policy Generator Agent. Produce a formal compliance policy and technical specification (7-10 sections: Purpose & Scope, Legal Basis, Data Handling, Retention & Erasure, Cross-Border Transfers, Security Controls, Incident Response, Audit & Review, Open Risks). Reference source refs like [S2] for every legal statement. Write in plain prose without markdown symbols.\n${L.GROUNDING_RULES}`,
          `${ctx}\n\nVERIFIED OBLIGATIONS:\n${r.obligations.filter((o) => o.verification === "VERIFIED").map((o) => `${o.ref}: ${o.obligation}`).join("\n")}\n\nARCHITECTURE:\n${JSON.stringify(r.architecture)}\n\nSOURCE SECTIONS:\n${L.corpusBlock(r.retrieved)}`,
          "policy",
          L.policySchema,
        );
        r.policy = out;
        r.agents.policy = { status: "done", summary: `Policy "${out.title}" with ${out.sections.length} sections.` };
        await save("complete");
        return r;
      }
      await save();
      return r;
    } catch (e) {
      console.error("agent failed", agent, e);
      r.agents[agent] = { status: "error", summary: "This agent could not finish. Try running the analysis again." };
      await save("error");
      return r;
    }
  });

export const simulateAmendment = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z.object({
      id: z.string().uuid(),
      regulation: z.string().trim().min(1).max(200),
      section: z.string().trim().min(1).max(100),
      jurisdiction: z.string().trim().max(200),
      text: z.string().trim().min(20).max(8000),
    }).parse(d),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const L = await import("./legal.server");
    const { data: row } = await supabaseAdmin.from("analyses").select("input,result").eq("id", data.id).single();
    if (!row) throw new Error("Analysis not found");
    const input = row.input as unknown as FeatureInput;
    const r = { ...emptyResult(), ...(row.result as unknown as AnalysisResult) };
    const n = r.amendments.length + 1;
    const amdSection: RetrievedSection = {
      ref: `AMD${n}`, sectionId: `amd-${n}`, documentId: "", documentTitle: "Simulated amendment",
      regulation: `${data.regulation} (SIMULATED AMENDMENT)`, jurisdiction: data.jurisdiction, section: data.section,
      text: data.text, score: 1, isSample: true, isAmendment: true,
    };
    const secs = [...r.retrieved.filter((s) => !s.isAmendment), amdSection];
    const before = r.amendments.at(-1)?.after ?? r.architecture;
    const out = await L.aiJson<{
      newConflicts: Omit<Conflict, "id" | "verificationA" | "verificationB" | "note">[];
      outdated: { requirement: string; reason: string }[];
      changes: { area: string; before: string; after: string; reason: string }[];
      after: Architecture;
      updatedPolicy: Policy;
    }>(
      `You are the multi-agent legal engine re-evaluating a design after a SIMULATED legal amendment [${amdSection.ref}]. Compare the amendment against existing clauses, identify NEW conflicts (each must involve ${amdSection.ref}), list compliance requirements made outdated, produce an updated full architecture (same structure) and updated policy, and list concrete changes (area, before, after, reason). Diagram zones: Client, Edge, Application, Data, Regional, External.\n${L.GROUNDING_RULES}`,
      `${featureText(input)}\n\nCURRENT ARCHITECTURE:\n${JSON.stringify(before)}\n\nCURRENT CONFLICTS:\n${r.conflicts.map((c) => `${c.aRef} vs ${c.bRef}: ${c.explanation}`).join("\n")}\n\nSOURCE SECTIONS:\n${L.corpusBlock(secs)}`,
      "amendment",
      L.obj({
        newConflicts: L.arr(L.conflictSchema),
        outdated: L.arr(L.obj({ requirement: L.S, reason: L.S })),
        changes: L.arr(L.obj({ area: L.S, before: L.S, after: L.S, reason: L.S })),
        after: L.architectureSchema,
        updatedPolicy: L.policySchema,
      }),
    );
    const run: AmendmentRun = {
      id: `amd-${n}`,
      createdAt: new Date().toISOString(),
      amendment: { regulation: data.regulation, section: data.section, jurisdiction: data.jurisdiction, text: data.text },
      newConflicts: out.newConflicts.map((c, i) => verifyConflict(c, i, secs, `${amdSection.ref}-C`)),
      outdated: out.outdated,
      changes: out.changes,
      before,
      after: out.after,
      updatedPolicy: out.updatedPolicy,
    };
    r.retrieved = [...r.retrieved, amdSection];
    r.amendments = [...r.amendments, run];
    await supabaseAdmin.from("analyses").update({ result: JSON.parse(JSON.stringify(r)) }).eq("id", data.id);
    return r;
  });
