import { CheckCircle2, AlertTriangle, XCircle } from "lucide-react";
import type { Verification } from "@/lib/legal-types";

export function VerifyBadge({ v }: { v: Verification }) {
  const map = {
    VERIFIED: { cls: "border-success/40 bg-success/10 text-success", Icon: CheckCircle2 },
    UNVERIFIED: { cls: "border-warning/40 bg-warning/10 text-warning", Icon: AlertTriangle },
    MISMATCH: { cls: "border-destructive/40 bg-destructive/10 text-destructive", Icon: XCircle },
  }[v];
  return (
    <span className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold tracking-wider ${map.cls}`}>
      <map.Icon className="size-3" aria-hidden /> {v}
    </span>
  );
}

export function RiskBadge({ level }: { level: "low" | "medium" | "high" }) {
  const cls = { low: "border-success/40 text-success", medium: "border-warning/40 text-warning", high: "border-destructive/40 text-destructive" }[level];
  return <span className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${cls}`}>{level} risk</span>;
}

export function SampleBadge() {
  return <span className="inline-flex shrink-0 rounded-full border border-primary/40 bg-primary/10 px-2 py-0.5 text-[10px] font-semibold tracking-wider text-primary">FICTIONAL SAMPLE</span>;
}
