import { createFileRoute, notFound } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { documentQuery } from "@/lib/queries";
import { SampleBadge } from "@/components/legal/Badges";

export const Route = createFileRoute("/documents/$id")({
  loader: async ({ context, params }) => {
    const d = await context.queryClient.ensureQueryData(documentQuery(params.id));
    if (!d) throw notFound();
    return d;
  },
  component: Viewer,
  errorComponent: () => <p className="text-destructive">Could not open this document.</p>,
  notFoundComponent: () => <p className="text-muted-foreground">Document not found.</p>,
});

function Viewer() {
  const { id } = Route.useParams();
  const { data: d } = useSuspenseQuery(documentQuery(id));
  if (!d) return null;
  return (
    <article className="animate-rise rounded-2xl border border-border bg-card/70 p-6">
      <div className="flex flex-wrap items-center gap-2"><h2 className="text-2xl font-semibold">{d.title}</h2>{d.is_sample && <SampleBadge />}</div>
      <p className="text-sm text-muted-foreground">{d.regulation} · {d.jurisdiction || "Jurisdiction not set"}</p>
      <div className="mt-5 max-h-[70vh] space-y-4 overflow-y-auto pr-2">
        {d.sections.map((s) => (
          <section key={s.id} id={`sec-${s.id}`} className="rounded-lg border-l-2 border-primary/60 bg-background/50 p-4">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-primary">{s.section}</h3>
            <p className="mt-2 whitespace-pre-wrap font-serif text-sm leading-relaxed">{s.text}</p>
          </section>
        ))}
      </div>
    </article>
  );
}
