import { createFileRoute, notFound, Link } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery, useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";
import { Bot, CheckCircle2, Download, Loader2, RotateCw, XCircle, Circle, FlaskConical, ArrowRight } from "lucide-react";
import { toast } from "sonner";
import { analysisQuery } from "@/lib/queries";
import { runAgent, simulateAmendment } from "@/lib/legal.functions";
import { AGENTS, ARCH_FIELDS, emptyResult, type AgentKey, type AnalysisResult, type Architecture, type Conflict, type RetrievedSection } from "@/lib/legal-types";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { VerifyBadge, RiskBadge, SampleBadge } from "@/components/legal/Badges";
import { SourceRef } from "@/components/legal/SourceRef";
import { ArchDiagram } from "@/components/legal/ArchDiagram";

const TABS = ["agents", "matrix", "evidence", "architecture", "policy", "amendment"] as const;
type Tab = (typeof TABS)[number];

export const Route = createFileRoute("/analyses/$id")({
  validateSearch: (s: Record<string, unknown>): { tab?: Tab } => {
    const t = s["tab"];
    return typeof t === "string" && (TABS as readonly string[]).includes(t) ? { tab: t as Tab } : {};
  },
  loader: async ({ context, params }) => {
    const a = await context.queryClient.ensureQueryData(analysisQuery(params.id));
    if (!a) throw notFound();
    return a;
  },
  head: ({ loaderData }) => ({
    meta: [
      { title: `${loaderData?.input.productName ?? "Analysis"} — Legal AI Engine` },
      { name: "description", content: "Multi-agent legal conflict analysis and compliance architecture." },
      { property: "og:title", content: `${loaderData?.input.productName ?? "Analysis"} — Legal AI Engine` },
      { property: "og:description", content: "Multi-agent legal conflict analysis and compliance architecture." },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AnalysisPage,
  errorComponent: () => <p className="text-destructive">Could not load this analysis.</p>,
  notFoundComponent: () => <div className="text-center"><p>Analysis not found.</p><Link to="/analyses" className="text-primary">Back to reports</Link></div>,
});

function AnalysisPage() {
  const { id } = Route.useParams();
  const { tab = "agents" } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data } = useSuspenseQuery(analysisQuery(id));
  const qc = useQueryClient();
  const run = useServerFn(runAgent);
  const [r, setR] = useState<AnalysisResult>({ ...emptyResult(), ...(data?.result ?? {}) });
  const [running, setRunning] = useState<AgentKey | null>(null);
  const started = useRef(false);

  const pipeline = async (fresh: boolean) => {
    if (fresh) setR((p) => ({ ...emptyResult(), amendments: p.amendments }));
    for (const a of AGENTS) {
      setRunning(a.key);
      setR((p) => ({ ...p, agents: { ...p.agents, [a.key]: { status: "running", summary: "Working…" } } }));
      try {
        const next = await run({ data: { id, agent: a.key } });
        setR(next);
        if (next.agents[a.key]?.status === "error") { toast.error(`${a.name} could not finish.`); break; }
      } catch {
        setR((p) => ({ ...p, agents: { ...p.agents, [a.key]: { status: "error", summary: "Request failed. Try again." } } }));
        toast.error(`${a.name} failed.`);
        break;
      }
    }
    setRunning(null);
    qc.invalidateQueries({ queryKey: ["analyses"] });
    qc.invalidateQueries({ queryKey: ["analysis", id] });
  };

  useEffect(() => {
    if (started.current || !data) return;
    if (data.status === "running" && Object.keys(data.result.agents ?? {}).length === 0) {
      started.current = true;
      void pipeline(false);
    }
  }, [data]);

  if (!data) return null;
  const input = data.input;
  const done = AGENTS.filter((a) => r.agents[a.key]?.status === "done").length;

  const download = async () => {
    const { downloadReportPdf } = await import("@/lib/pdf");
    await downloadReportPdf(input, r);
  };

  return (
    <div className="space-y-6 animate-rise">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-primary">Legal analysis</p>
          <h1 className="mt-1 truncate text-4xl font-bold">{input.productName}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{input.regions} · {input.sector}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => void pipeline(true)} disabled={running !== null} className="inline-flex items-center gap-2 rounded-lg border border-border px-4 py-2.5 text-sm hover:bg-accent disabled:opacity-50">
            <RotateCw className="size-4" aria-hidden /> Re-run analysis
          </button>
          <button onClick={download} disabled={running !== null || done === 0} className="inline-flex items-center gap-2 rounded-lg bg-gold px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-gold disabled:opacity-50">
            <Download className="size-4" aria-hidden /> Download PDF report
          </button>
        </div>
      </div>
      {r.usedSampleCorpus && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-primary/30 bg-primary/5 p-3 text-sm"><SampleBadge /> This analysis uses fictional sample statutes for demonstration. They are not real laws. <Link to="/documents" className="text-primary underline">Upload your real legal corpus</Link></div>
      )}
      <div>
        <div className="mb-1 flex justify-between text-xs text-muted-foreground"><span>{running ? `Running: ${AGENTS.find((a) => a.key === running)?.name}` : "Pipeline"}</span><span>{done}/6 agents complete</span></div>
        <div className="h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full bg-gold transition-all duration-700" style={{ width: `${(done / 6) * 100}%` }} /></div>
      </div>

      <Tabs value={tab} onValueChange={(v) => navigate({ search: { tab: v as Tab }, replace: true })}>
        <TabsList className="h-auto w-full flex-wrap justify-start gap-1 bg-card/70 p-1">
          <TabsTrigger value="agents">Agents</TabsTrigger>
          <TabsTrigger value="matrix">Conflict Matrix ({r.conflicts.length})</TabsTrigger>
          <TabsTrigger value="evidence">Evidence</TabsTrigger>
          <TabsTrigger value="architecture">Architecture</TabsTrigger>
          <TabsTrigger value="policy">Policy</TabsTrigger>
          <TabsTrigger value="amendment">Amendment Simulator</TabsTrigger>
        </TabsList>
        <TabsContent value="agents"><AgentsBoard r={r} /></TabsContent>
        <TabsContent value="matrix"><Matrix conflicts={r.conflicts} sections={r.retrieved} /></TabsContent>
        <TabsContent value="evidence"><Evidence r={r} /></TabsContent>
        <TabsContent value="architecture">{r.architecture ? <ArchView a={r.architecture} /> : <Empty text="The Compliance Architect Agent has not produced an architecture yet." />}</TabsContent>
        <TabsContent value="policy"><PolicyView r={r} /></TabsContent>
        <TabsContent value="amendment"><Amendment id={id} r={r} setR={setR} disabled={running !== null || !r.architecture} /></TabsContent>
      </Tabs>
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="rounded-xl border border-dashed border-border p-10 text-center text-muted-foreground">{text}</p>;
}

function AgentsBoard({ r }: { r: AnalysisResult }) {
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {AGENTS.map((a, i) => {
        const st = r.agents[a.key]?.status ?? "idle";
        const Icon = st === "done" ? CheckCircle2 : st === "error" ? XCircle : st === "running" ? Loader2 : Circle;
        return (
          <div key={a.key} style={{ animationDelay: `${i * 60}ms` }}
            className={`animate-rise relative rounded-xl border bg-card/70 p-5 transition-all ${st === "running" ? "border-primary animate-pulse-gold" : st === "done" ? "border-primary/40" : st === "error" ? "border-destructive/50" : "border-border"}`}>
            <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3">
              <span className="grid size-10 place-items-center rounded-lg bg-secondary"><Bot className="size-5 text-primary" aria-hidden /></span>
              <div className="min-w-0"><p className="text-[10px] uppercase tracking-widest text-muted-foreground">Agent {i + 1}</p><h3 className="truncate text-lg font-semibold">{a.name}</h3></div>
              <Icon className={`size-5 shrink-0 ${st === "done" ? "text-success" : st === "error" ? "text-destructive" : st === "running" ? "animate-spin text-primary" : "text-muted-foreground"}`} aria-label={st} />
            </div>
            <p className="mt-2 text-xs text-muted-foreground">{a.role}</p>
            <p className="mt-3 rounded-lg bg-background/50 p-3 text-sm">{r.agents[a.key]?.summary ?? "Waiting…"}</p>
            {a.key === "research" && r.retrieved.length > 0 && (
              <ul className="mt-3 max-h-40 space-y-1 overflow-y-auto text-xs">
                {r.retrieved.filter((s) => !s.isAmendment).map((s) => <li key={s.ref} className="flex justify-between gap-2"><SourceRef refId={s.ref} sections={r.retrieved} /><span className="text-muted-foreground">{s.score}</span></li>)}
              </ul>
            )}
            {a.key === "conflict" && st === "done" && <p className="mt-2 text-xs text-primary">{r.conflicts.length} conflict(s) · {r.conflicts.filter((c) => c.riskLevel === "high").length} high risk</p>}
          </div>
        );
      })}
    </div>
  );
}

function Matrix({ conflicts, sections, title }: { conflicts: Conflict[]; sections: RetrievedSection[]; title?: string }) {
  const [open, setOpen] = useState<string | null>(conflicts[0]?.id ?? null);
  if (conflicts.length === 0) return <Empty text="No direct conflicts between verified obligations detected (or the Conflict Detection Agent has not run yet)." />;
  return (
    <div className="space-y-3">
      {title && <h3 className="text-xl font-semibold">{title}</h3>}
      {conflicts.map((c) => {
        const a = sections.find((s) => s.ref === c.aRef), b = sections.find((s) => s.ref === c.bRef);
        const isOpen = open === c.id;
        const proven = c.verificationA === "VERIFIED" && c.verificationB === "VERIFIED";
        return (
          <div key={c.id} className={`rounded-xl border bg-card/70 transition-all ${isOpen ? "border-primary/50 shadow-gold" : "border-border"}`}>
            <button onClick={() => setOpen(isOpen ? null : c.id)} className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4 text-left" aria-expanded={isOpen}>
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">{c.id}{!proven && <span className="ml-2 font-semibold text-warning">NOT ESTABLISHED — citation unverified</span>}</p>
                <p className="truncate font-medium">{a?.regulation ?? c.aRef} <span className="text-primary">⟷</span> {b?.regulation ?? c.bRef}</p>
              </div>
              <RiskBadge level={c.riskLevel} />
            </button>
            {isOpen && (
              <div className="space-y-4 border-t border-border p-4">
                <div className="grid gap-4 md:grid-cols-2">
                  {([["A", c.aRef, c.aQuote, c.verificationA, a], ["B", c.bRef, c.bQuote, c.verificationB, b]] as const).map(([k, ref, q, v, s]) => (
                    <div key={k} className="rounded-lg bg-background/60 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Regulation {k}</span><VerifyBadge v={v} /></div>
                      <p className="mt-1 font-semibold">{s?.regulation ?? "UNVERIFIED"}</p>
                      <p className="text-xs text-muted-foreground">Section: {s?.section ?? "—"} · {s?.jurisdiction}</p>
                      <blockquote className="mt-3 border-l-2 border-primary pl-3 font-serif text-sm italic">“{q}”</blockquote>
                      <div className="mt-2"><SourceRef refId={ref} quote={q} sections={sections} /></div>
                    </div>
                  ))}
                </div>
                <dl className="grid gap-3 text-sm md:grid-cols-2">
                  <Field k="Conflict explanation" v={c.explanation} />
                  <Field k="Why both requirements cannot be satisfied by the proposed design" v={c.whyIncompatible} />
                  <Field k="Legal applicability & jurisdiction" v={c.applicability} />
                  <Field k="Recommended technical workaround" v={c.workaround} />
                  <Field k="Residual legal risk" v={c.residualRisk} />
                  <Field k="Verification" v={c.note} />
                </dl>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function Field({ k, v }: { k: string; v: string }) {
  return <div className="rounded-lg bg-muted/40 p-3"><dt className="text-[11px] font-semibold uppercase tracking-wider text-primary">{k}</dt><dd className="mt-1">{v}</dd></div>;
}

function Evidence({ r }: { r: AnalysisResult }) {
  if (r.obligations.length === 0) return <Empty text="No obligations extracted yet." />;
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">Each quotation is checked character-for-character (ignoring only whitespace and quote style) against the cited section. Only VERIFIED items count as established obligations.</p>
      {r.obligations.map((o) => (
        <div key={o.id} className={`rounded-xl border bg-card/70 p-4 ${o.verification === "VERIFIED" ? "border-border" : "border-warning/40"}`}>
          <div className="flex flex-wrap items-center justify-between gap-2"><SourceRef refId={o.ref} quote={o.quote} sections={r.retrieved} /><div className="flex gap-2">{o.mandatory && <span className="rounded-full border border-border px-2 py-0.5 text-[10px] uppercase tracking-wider">Mandatory</span>}<VerifyBadge v={o.verification} /></div></div>
          <p className={`mt-2 font-medium ${o.verification !== "VERIFIED" ? "text-muted-foreground line-through decoration-warning/60" : ""}`}>{o.obligation}</p>
          <blockquote className="mt-2 border-l-2 border-primary/60 pl-3 font-serif text-sm italic text-muted-foreground">“{o.quote}”</blockquote>
          <p className="mt-2 text-xs text-muted-foreground">{o.applicability} · {o.verificationNote}</p>
        </div>
      ))}
    </div>
  );
}

function ArchView({ a }: { a: Architecture }) {
  return (
    <div className="space-y-5">
      <ArchDiagram diagram={a.diagram} />
      <div className="grid gap-4 md:grid-cols-2">
        {ARCH_FIELDS.map((f) => (
          <div key={f.key} className="rounded-xl border border-border bg-card/70 p-5"><h3 className="text-xl font-semibold text-primary">{f.label}</h3><p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed">{a[f.key]}</p></div>
        ))}
        <div className="rounded-xl border border-success/40 bg-success/5 p-5">
          <h3 className="text-xl font-semibold text-success">Statutory rights preserved</h3>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">{a.rightsPreserved.map((x) => <li key={x}>{x}</li>)}</ul>
        </div>
      </div>
    </div>
  );
}

function PolicyView({ r }: { r: AnalysisResult }) {
  if (!r.policy) return <Empty text="The Policy Generator Agent has not produced a policy yet." />;
  return (
    <article className="rounded-2xl border border-border bg-card/70 p-6 md:p-10">
      <h2 className="text-3xl font-bold text-gold">{r.policy.title}</h2>
      {r.policy.sections.map((s, i) => (
        <section key={i} className="mt-6"><h3 className="text-xl font-semibold">{i + 1}. {s.heading}</h3><p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-foreground/90">{s.body}</p></section>
      ))}
    </article>
  );
}

function Amendment({ id, r, setR, disabled }: { id: string; r: AnalysisResult; setR: (r: AnalysisResult) => void; disabled: boolean }) {
  const sim = useServerFn(simulateAmendment);
  const qc = useQueryClient();
  const [f, setF] = useState({ regulation: "", section: "", jurisdiction: "", text: "" });
  const m = useMutation({
    mutationFn: () => sim({ data: { id, ...f } }),
    onSuccess: (next) => { setR(next); setF({ regulation: "", section: "", jurisdiction: "", text: "" }); qc.invalidateQueries({ queryKey: ["analysis", id] }); toast.success("Amendment simulated."); },
    onError: () => toast.error("Simulation failed. Please try again."),
  });
  const example = () => setF({ regulation: "Alpha PDPA (Sample)", section: "Section 7A", jurisdiction: "Region Alpha (fictional)", text: "Section 7A. Erasure of financial data\nNotwithstanding any other law, a controller shall erase identity document numbers of a data subject within seven days of account closure, and shall not retain them for any other purpose." });
  return (
    <div className="space-y-6">
      <form onSubmit={(e) => { e.preventDefault(); m.mutate(); }} className="space-y-4 rounded-2xl border border-border bg-card/70 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="flex items-center gap-2 text-2xl font-semibold"><FlaskConical className="size-5 text-primary" aria-hidden />Inject a simulated amendment</h2><button type="button" onClick={example} className="text-sm text-primary hover:underline">Use example</button></div>
        <p className="text-sm text-muted-foreground">Simulated text is labelled SIMULATED and is never treated as real law.</p>
        <div className="grid gap-4 sm:grid-cols-3">
          <div><Label htmlFor="am-reg">Regulation</Label><Input id="am-reg" required className="mt-1.5" value={f.regulation} onChange={(e) => setF({ ...f, regulation: e.target.value })} /></div>
          <div><Label htmlFor="am-sec">Section</Label><Input id="am-sec" required className="mt-1.5" value={f.section} onChange={(e) => setF({ ...f, section: e.target.value })} /></div>
          <div><Label htmlFor="am-jur">Jurisdiction</Label><Input id="am-jur" className="mt-1.5" value={f.jurisdiction} onChange={(e) => setF({ ...f, jurisdiction: e.target.value })} /></div>
        </div>
        <div><Label htmlFor="am-text">Amendment text</Label><Textarea id="am-text" required rows={4} className="mt-1.5 font-serif" value={f.text} onChange={(e) => setF({ ...f, text: e.target.value })} /></div>
        <button disabled={disabled || m.isPending} className="inline-flex items-center gap-2 rounded-lg bg-gold px-5 py-2.5 font-semibold text-primary-foreground disabled:opacity-50">
          {m.isPending && <Loader2 className="size-4 animate-spin" aria-hidden />} Simulate amendment
        </button>
        {disabled && !m.isPending && <p className="text-xs text-muted-foreground">Available once the analysis has produced an architecture.</p>}
      </form>

      {[...r.amendments].reverse().map((a) => (
        <div key={a.id} className="space-y-4 rounded-2xl border border-primary/30 bg-card/70 p-6 animate-rise">
          <div className="flex flex-wrap items-center gap-2"><span className="rounded-full border border-warning/40 px-2 py-0.5 text-[10px] font-semibold tracking-wider text-warning">SIMULATED</span><h3 className="text-2xl font-semibold">{a.amendment.regulation} · {a.amendment.section}</h3></div>
          <blockquote className="border-l-2 border-primary pl-3 font-serif text-sm italic">{a.amendment.text}</blockquote>
          <div>
            <h4 className="mb-2 text-lg font-semibold">Requirements that changed and why</h4>
            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="w-full min-w-[640px] text-sm">
                <thead className="bg-muted/50 text-left text-xs uppercase tracking-wider text-primary"><tr><th className="p-3">Area</th><th className="p-3">Before</th><th className="p-3"></th><th className="p-3">After</th><th className="p-3">Reason</th></tr></thead>
                <tbody>{a.changes.map((c, i) => <tr key={i} className="border-t border-border align-top"><td className="p-3 font-medium">{c.area}</td><td className="p-3 text-muted-foreground">{c.before}</td><td className="p-3"><ArrowRight className="size-4 text-primary" aria-hidden /></td><td className="p-3">{c.after}</td><td className="p-3 text-muted-foreground">{c.reason}</td></tr>)}</tbody>
              </table>
            </div>
          </div>
          {a.outdated.length > 0 && (
            <div><h4 className="mb-2 text-lg font-semibold">Outdated compliance requirements</h4><ul className="space-y-1 text-sm">{a.outdated.map((o, i) => <li key={i} className="rounded-lg bg-warning/5 p-2"><span className="font-medium text-warning">{o.requirement}</span> — {o.reason}</li>)}</ul></div>
          )}
          <Matrix conflicts={a.newConflicts} sections={r.retrieved} title="Newly created conflicts" />
          <div>
            <h4 className="mb-2 text-lg font-semibold">Before / after architecture</h4>
            <div className="space-y-3">
              {ARCH_FIELDS.map((f) => {
                const before = a.before?.[f.key] ?? "—", after = a.after[f.key];
                const changed = before !== after;
                return (
                  <details key={f.key} open={changed} className={`rounded-lg border ${changed ? "border-primary/40" : "border-border"} bg-background/40`}>
                    <summary className="cursor-pointer p-3 font-medium">{f.label} {changed ? <span className="ml-2 text-xs text-primary">changed</span> : <span className="ml-2 text-xs text-muted-foreground">unchanged</span>}</summary>
                    <div className="grid gap-3 p-3 pt-0 md:grid-cols-2">
                      <div className="rounded bg-destructive/5 p-3 text-sm"><p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-destructive">Before</p>{before}</div>
                      <div className="rounded bg-success/5 p-3 text-sm"><p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-success">After</p>{after}</div>
                    </div>
                  </details>
                );
              })}
            </div>
          </div>
          <div><h4 className="mb-2 text-lg font-semibold">Updated architecture diagram</h4><ArchDiagram diagram={a.after.diagram} /></div>
          <details className="rounded-lg border border-border bg-background/40"><summary className="cursor-pointer p-3 font-medium">Updated policy: {a.updatedPolicy.title}</summary>
            <div className="space-y-3 p-4 pt-0">{a.updatedPolicy.sections.map((s, i) => <div key={i}><p className="font-semibold">{s.heading}</p><p className="text-sm text-muted-foreground">{s.body}</p></div>)}</div>
          </details>
        </div>
      ))}
    </div>
  );
}
