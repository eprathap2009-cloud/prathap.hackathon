import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { FilePlus2, Upload, History, GitCompareArrows, ShieldCheck, ArrowRight, Scale } from "lucide-react";
import { analysesQuery, documentsQuery } from "@/lib/queries";
import { Disclaimer } from "@/components/legal/AppShell";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Dashboard — Legal AI Engine" },
      { name: "description", content: "Start legal conflict analyses, manage your legal corpus and review compliance reports." },
      { property: "og:title", content: "Legal AI Engine Dashboard" },
      { property: "og:description", content: "Multi-agent legal conflict detection and compliance engineering." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => Promise.all([context.queryClient.ensureQueryData(analysesQuery()), context.queryClient.ensureQueryData(documentsQuery())]),
  component: Dashboard,
});

function Dashboard() {
  const { data: analyses } = useSuspenseQuery(analysesQuery());
  const { data: docs } = useSuspenseQuery(documentsQuery());
  const conflicts = analyses.reduce((n, a) => n + a.conflicts, 0);
  const high = analyses.reduce((n, a) => n + a.highRisk, 0);
  const verified = analyses.reduce((n, a) => n + a.verified, 0);
  const flagged = analyses.reduce((n, a) => n + a.unverified, 0);
  const rate = verified + flagged ? Math.round((verified / (verified + flagged)) * 100) : 0;

  const actions = [
    { to: "/analyze", icon: FilePlus2, title: "Start New Legal Analysis", text: "Run six AI agents against a proposed feature." },
    { to: "/documents", icon: Upload, title: "Upload Legal Documents", text: `${docs.length} document(s) in the corpus.` },
    { to: "/analyses", icon: History, title: "Previous Analyses", text: `${analyses.length} saved analysis run(s).` },
    { to: "/analyses", icon: GitCompareArrows, title: "Regulatory Conflict Reports", text: `${conflicts} conflict(s), ${high} high risk.` },
  ] as const;

  return (
    <div className="space-y-8">
      <section className="animate-rise relative overflow-hidden rounded-2xl border border-border bg-card/70 p-8 shadow-gold md:p-12">
        <Scale className="absolute -right-6 -top-6 size-48 text-primary/5" aria-hidden />
        <p className="text-xs font-semibold uppercase tracking-[0.3em] text-primary">Multi-agent compliance engineering</p>
        <h1 className="mt-3 max-w-3xl text-4xl font-bold leading-tight md:text-6xl">Detect where laws collide <span className="text-gold">before you ship.</span></h1>
        <p className="mt-4 max-w-2xl text-muted-foreground">Ground every legal claim in your own statute corpus, verify each quotation verbatim, and get an architecture that respects every mandatory right.</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link to="/analyze" className="inline-flex items-center gap-2 rounded-lg bg-gold px-5 py-3 font-semibold text-primary-foreground shadow-gold transition-transform hover:-translate-y-0.5">
            Start New Legal Analysis <ArrowRight className="size-4" aria-hidden />
          </Link>
          <Link to="/documents" className="inline-flex items-center gap-2 rounded-lg border border-border px-5 py-3 font-medium hover:bg-accent">Upload Legal Documents</Link>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {actions.map((a, i) => (
          <Link key={a.title} to={a.to} style={{ animationDelay: `${i * 70}ms` }}
            className="animate-rise group rounded-xl border border-border bg-card/70 p-5 transition-all hover:-translate-y-1 hover:border-primary/50 hover:shadow-gold">
            <a.icon className="size-7 text-primary" aria-hidden />
            <h2 className="mt-3 text-xl font-semibold">{a.title}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{a.text}</p>
          </Link>
        ))}
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-xl border border-border bg-card/70 p-6">
          <div className="flex items-center gap-2"><ShieldCheck className="size-5 text-primary" aria-hidden /><h2 className="text-2xl font-semibold">Compliance Status</h2></div>
          <div className="mt-5 flex items-end gap-2"><span className="font-display text-6xl font-bold text-gold">{rate}%</span><span className="pb-2 text-sm text-muted-foreground">citations verified</span></div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted"><div className="h-full bg-gold transition-all" style={{ width: `${rate}%` }} /></div>
          <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
            <Stat label="Verified quotes" value={verified} />
            <Stat label="Flagged quotes" value={flagged} />
            <Stat label="Conflicts found" value={conflicts} />
            <Stat label="High risk" value={high} />
          </dl>
        </div>
        <div className="rounded-xl border border-border bg-card/70 p-6 lg:col-span-2">
          <div className="flex items-center justify-between"><h2 className="text-2xl font-semibold">Recent analyses</h2><Link to="/analyses" className="text-sm text-primary hover:underline">View all</Link></div>
          {analyses.length === 0 ? (
            <p className="mt-6 text-sm text-muted-foreground">No analyses yet. Start one to see conflict reports here.</p>
          ) : (
            <ul className="mt-4 divide-y divide-border">
              {analyses.slice(0, 6).map((a) => (
                <li key={a.id}>
                  <Link to="/analyses/$id" params={{ id: a.id }} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3 hover:text-primary">
                    <div className="min-w-0"><p className="truncate font-medium">{a.productName}</p><p className="text-xs text-muted-foreground">{new Date(a.createdAt).toLocaleString()} · {a.status}</p></div>
                    <span className="text-xs text-muted-foreground">{a.conflicts} conflicts</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
      <Disclaimer />
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return <div className="rounded-lg bg-muted/60 p-3"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="text-xl font-semibold">{value}</dd></div>;
}
