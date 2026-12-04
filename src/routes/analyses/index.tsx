import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Trash2 } from "lucide-react";
import { analysesQuery } from "@/lib/queries";
import { deleteAnalysis } from "@/lib/legal.functions";

export const Route = createFileRoute("/analyses/")({
  head: () => ({
    meta: [
      { title: "Conflict Reports — Legal AI Engine" },
      { name: "description", content: "Previous analyses and regulatory conflict reports." },
      { property: "og:title", content: "Conflict Reports — Legal AI Engine" },
      { property: "og:description", content: "Previous analyses and regulatory conflict reports." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(analysesQuery()),
  component: List,
  errorComponent: () => <p className="text-destructive">Could not load reports.</p>,
  notFoundComponent: () => <p>Not found</p>,
});

function List() {
  const { data } = useSuspenseQuery(analysesQuery());
  const qc = useQueryClient();
  const del = useServerFn(deleteAnalysis);
  const m = useMutation({ mutationFn: (id: string) => del({ data: { id } }), onSuccess: () => qc.invalidateQueries({ queryKey: ["analyses"] }) });
  return (
    <div className="animate-rise space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="text-4xl font-bold">Previous analyses & conflict reports</h1><p className="mt-2 text-muted-foreground">Open a report to see its agents, conflict matrix, architecture and amendments.</p></div>
        <Link to="/analyze" className="rounded-lg bg-gold px-4 py-2.5 font-semibold text-primary-foreground">New analysis</Link>
      </div>
      {data.length === 0 ? <p className="rounded-xl border border-border bg-card/70 p-8 text-center text-muted-foreground">No analyses yet.</p> : (
        <div className="grid gap-4 md:grid-cols-2">
          {data.map((a) => (
            <div key={a.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 rounded-xl border border-border bg-card/70 p-5 transition-all hover:border-primary/50 hover:shadow-gold">
              <Link to="/analyses/$id" params={{ id: a.id }} className="min-w-0">
                <h2 className="truncate text-2xl font-semibold">{a.productName}</h2>
                <p className="text-xs text-muted-foreground">{new Date(a.createdAt).toLocaleString()} · <span className="uppercase">{a.status}</span></p>
                <div className="mt-3 flex flex-wrap gap-2 text-xs">
                  <span className="rounded-full bg-muted px-2.5 py-1">{a.conflicts} conflicts</span>
                  <span className="rounded-full bg-destructive/15 px-2.5 py-1 text-destructive">{a.highRisk} high risk</span>
                  <span className="rounded-full bg-success/15 px-2.5 py-1 text-success">{a.verified} verified</span>
                  <span className="rounded-full bg-warning/15 px-2.5 py-1 text-warning">{a.unverified} flagged</span>
                  {a.amendments > 0 && <span className="rounded-full bg-primary/15 px-2.5 py-1 text-primary">{a.amendments} amendment sim.</span>}
                </div>
              </Link>
              <button aria-label="Delete analysis" onClick={() => { if (confirm("Delete this analysis?")) m.mutate(a.id); }} className="self-start rounded p-2 text-muted-foreground hover:text-destructive"><Trash2 className="size-4" /></button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
