import { createFileRoute, Link, Outlet, useMatchRoute } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { FileText, Loader2, Trash2, Upload, Library } from "lucide-react";
import { toast } from "sonner";
import { deleteDocument, loadSampleCorpus, uploadDocument } from "@/lib/legal.functions";
import { documentsQuery } from "@/lib/queries";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { SampleBadge } from "@/components/legal/Badges";

export const Route = createFileRoute("/documents")({
  head: () => ({
    meta: [
      { title: "Legal Corpus — Legal AI Engine" },
      { name: "description", content: "Upload statutes and regulations to ground the legal analysis." },
      { property: "og:title", content: "Legal Corpus — Legal AI Engine" },
      { property: "og:description", content: "Upload statutes and regulations to ground the legal analysis." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(documentsQuery()),
  component: Documents,
  errorComponent: ({ error }) => <p className="text-destructive">{error instanceof Error ? error.message : "Could not load documents"}</p>,
  notFoundComponent: () => <p>Not found</p>,
});

function Documents() {
  const { data: docs } = useSuspenseQuery(documentsQuery());
  const qc = useQueryClient();
  const matchRoute = useMatchRoute();
  const upload = useServerFn(uploadDocument);
  const del = useServerFn(deleteDocument);
  const seed = useServerFn(loadSampleCorpus);
  const [f, setF] = useState({ title: "", regulation: "", jurisdiction: "", content: "" });

  const up = useMutation({
    mutationFn: () => upload({ data: f }),
    onSuccess: (r) => { toast.success(`Indexed ${r.sections} section(s).`); setF({ title: "", regulation: "", jurisdiction: "", content: "" }); qc.invalidateQueries({ queryKey: ["documents"] }); },
    onError: () => toast.error("Upload failed. The text needs at least 20 characters."),
  });
  const rm = useMutation({ mutationFn: (id: string) => del({ data: { id } }), onSuccess: () => qc.invalidateQueries({ queryKey: ["documents"] }) });
  const sd = useMutation({
    mutationFn: () => seed(),
    onSuccess: (r) => { toast.success(r.added ? "Sample corpus loaded (fictional statutes)." : "Sample corpus already loaded."); qc.invalidateQueries({ queryKey: ["documents"] }); },
    onError: () => toast.error("Could not load the sample corpus."),
  });

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    if (!/\.(txt|md|text)$/i.test(file.name) && !file.type.startsWith("text/")) { toast.error("Please upload a plain text (.txt) or Markdown (.md) file."); return; }
    const content = await file.text();
    const base = file.name.replace(/\.[^.]+$/, "");
    setF((p) => ({ ...p, content, title: p.title || base, regulation: p.regulation || base }));
  };

  return (
    <div className="space-y-6 animate-rise">
      <div>
        <h1 className="text-4xl font-bold">Legal corpus</h1>
        <p className="mt-2 text-muted-foreground">Every legal claim the agents make must be quoted from these documents. Headings such as “Section 4” or “Article 17” are detected automatically as statutory sections.</p>
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <div className="space-y-6">
          <form className="space-y-4 rounded-2xl border border-border bg-card/70 p-6" onSubmit={(e) => { e.preventDefault(); up.mutate(); }}>
            <h2 className="flex items-center gap-2 text-2xl font-semibold"><Upload className="size-5 text-primary" aria-hidden />Upload legal document</h2>
            <div>
              <Label htmlFor="file">Text or Markdown file</Label>
              <Input id="file" type="file" accept=".txt,.md,text/plain,text/markdown" className="mt-1.5" onChange={(e) => onFile(e.target.files?.[0])} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div><Label htmlFor="title">Document title</Label><Input id="title" required className="mt-1.5" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></div>
              <div><Label htmlFor="regulation">Regulation short name</Label><Input id="regulation" required placeholder="e.g. GDPR" className="mt-1.5" value={f.regulation} onChange={(e) => setF({ ...f, regulation: e.target.value })} /></div>
            </div>
            <div><Label htmlFor="jurisdiction">Jurisdiction</Label><Input id="jurisdiction" placeholder="e.g. European Union" className="mt-1.5" value={f.jurisdiction} onChange={(e) => setF({ ...f, jurisdiction: e.target.value })} /></div>
            <div><Label htmlFor="content">Statute text</Label><Textarea id="content" required rows={8} className="mt-1.5 font-mono text-xs" placeholder="Paste the official text, or choose a file above" value={f.content} onChange={(e) => setF({ ...f, content: e.target.value })} /></div>
            <button disabled={up.isPending} className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-gold px-4 py-3 font-semibold text-primary-foreground disabled:opacity-60">
              {up.isPending && <Loader2 className="size-4 animate-spin" aria-hidden />} Upload & index
            </button>
          </form>
          <div className="rounded-2xl border border-border bg-card/70 p-6">
            <h2 className="flex items-center gap-2 text-xl font-semibold"><Library className="size-5 text-primary" aria-hidden />No corpus yet?</h2>
            <p className="mt-2 text-sm text-muted-foreground">Load three clearly labelled FICTIONAL statutes to see the workflow end to end. They are not real laws.</p>
            <button onClick={() => sd.mutate()} disabled={sd.isPending} className="mt-4 inline-flex items-center gap-2 rounded-lg border border-primary/50 px-4 py-2 text-sm text-primary hover:bg-accent disabled:opacity-60">
              {sd.isPending && <Loader2 className="size-4 animate-spin" aria-hidden />} Load sample corpus
            </button>
          </div>
        </div>
        <div className="space-y-4">
          <div className="rounded-2xl border border-border bg-card/70 p-4">
            <h2 className="px-2 text-xl font-semibold">Documents ({docs.length})</h2>
            {docs.length === 0 && <p className="p-2 text-sm text-muted-foreground">No documents uploaded.</p>}
            <ul className="mt-2 space-y-1">
              {docs.map((d) => {
                const active = matchRoute({ to: "/documents/$id", params: { id: d.id } });
                return (
                  <li key={d.id} className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-lg px-2 ${active ? "bg-accent" : "hover:bg-muted/60"}`}>
                    <Link to="/documents/$id" params={{ id: d.id }} className="flex min-w-0 items-center gap-3 py-2.5">
                      <FileText className="size-4 shrink-0 text-primary" aria-hidden />
                      <span className="min-w-0"><span className="block truncate text-sm font-medium">{d.title}</span><span className="block text-xs text-muted-foreground">{d.regulation} · {d.sectionCount} sections</span></span>
                      {d.is_sample && <SampleBadge />}
                    </Link>
                    <button aria-label={`Delete ${d.title}`} onClick={() => { if (confirm("Delete this document?")) rm.mutate(d.id); }} className="rounded p-2 text-muted-foreground hover:text-destructive"><Trash2 className="size-4" /></button>
                  </li>
                );
              })}
            </ul>
          </div>
          <Outlet />
        </div>
      </div>
    </div>
  );
}
