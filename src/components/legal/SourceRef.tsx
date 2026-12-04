import { Link } from "@tanstack/react-router";
import type { RetrievedSection } from "@/lib/legal-types";
import { normalizeForMatch } from "@/lib/verify";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from "@/components/ui/dialog";
import { SampleBadge } from "./Badges";

function Highlighted({ text, quote }: { text: string; quote: string }) {
  const t = normalizeForMatch(text), q = normalizeForMatch(quote).replace(/^["']|["']$/g, "");
  const i = q.length >= 12 ? t.indexOf(q) : -1;
  if (i < 0) return <>{t}</>;
  return <>{t.slice(0, i)}<mark className="rounded bg-primary/30 px-0.5 text-foreground">{t.slice(i, i + q.length)}</mark>{t.slice(i + q.length)}</>;
}

/** Shows a citation; clicking opens the retrieved statute section with the quote highlighted. */
export function SourceRef({ refId, quote, sections }: { refId: string; quote?: string; sections: RetrievedSection[] }) {
  const s = sections.find((x) => x.ref === refId);
  if (!s) return <span className="text-xs font-semibold text-warning">{refId} · UNVERIFIED SOURCE</span>;
  return (
    <Dialog>
      <DialogTrigger className="text-left text-xs font-semibold text-primary underline-offset-2 hover:underline">
        [{s.ref}] {s.regulation} · {s.section}
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">{s.regulation} — {s.section}</DialogTitle>
          <DialogDescription>{s.documentTitle} · {s.jurisdiction} · relevance {s.score}</DialogDescription>
        </DialogHeader>
        <div className="flex gap-2">{s.isSample && <SampleBadge />}</div>
        <p className="max-h-[50vh] overflow-y-auto whitespace-pre-wrap rounded-lg bg-muted/50 p-4 font-serif text-sm leading-relaxed">
          <Highlighted text={s.text} quote={quote ?? ""} />
        </p>
        {s.documentId && <Link to="/documents/$id" params={{ id: s.documentId }} className="text-sm text-primary hover:underline">Open full document</Link>}
      </DialogContent>
    </Dialog>
  );
}
