import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Sparkles, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { createAnalysis } from "@/lib/legal.functions";
import type { FeatureInput } from "@/lib/legal-types";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/analyze")({
  head: () => ({
    meta: [
      { title: "New Legal Analysis — Legal AI Engine" },
      { name: "description", content: "Describe a product feature and analyse it against your legal corpus." },
      { property: "og:title", content: "New Legal Analysis — Legal AI Engine" },
      { property: "og:description", content: "Describe a product feature and analyse it against your legal corpus." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Analyze,
});

const EXAMPLE: FeatureInput = {
  productName: "PayNova Wallet",
  description: "A mobile wallet for peer-to-peer payments used across several regions.",
  feature: "One-tap 'Delete my account' that permanently erases all user data, plus face-ID login using stored biometric templates, with all data hosted in a single central cloud region.",
  regions: "Region Alpha, Region Beta, Region Gamma",
  sector: "Fintech / payments",
  dataTypes: "Full name, identity document number, transaction history, facial biometric template, device location",
  requirements: "Single global database for cost; instant account deletion; frictionless biometric login.",
};

const FIELDS: { key: keyof FeatureInput; label: string; long?: boolean; placeholder: string }[] = [
  { key: "productName", label: "Product or Application Name", placeholder: "e.g. PayNova Wallet" },
  { key: "sector", label: "Industry Sector", placeholder: "e.g. Fintech, Healthcare" },
  { key: "description", label: "Product Description", long: true, placeholder: "What the product does and who uses it" },
  { key: "feature", label: "Proposed Feature", long: true, placeholder: "The feature you want to launch" },
  { key: "regions", label: "Countries or Regions", placeholder: "Comma separated" },
  { key: "dataTypes", label: "Data Types Collected", placeholder: "e.g. name, location, biometrics" },
  { key: "requirements", label: "Business Requirements", long: true, placeholder: "Commercial constraints and goals" },
];

function Analyze() {
  const [form, setForm] = useState<FeatureInput>({ productName: "", description: "", feature: "", regions: "", sector: "", dataTypes: "", requirements: "" });
  const navigate = useNavigate();
  const create = useServerFn(createAnalysis);
  const m = useMutation({
    mutationFn: (d: FeatureInput) => create({ data: d }),
    onSuccess: ({ id }) => navigate({ to: "/analyses/$id", params: { id } }),
    onError: () => toast.error("Could not start the analysis. Please check all required fields."),
  });

  return (
    <div className="mx-auto max-w-4xl animate-rise">
      <p className="text-xs font-semibold uppercase tracking-[0.3em] text-primary">Step 1</p>
      <h1 className="mt-2 text-4xl font-bold">Product feature input</h1>
      <p className="mt-2 text-muted-foreground">Describe the feature. The agents will retrieve relevant statute sections from your corpus and test the design against them.</p>
      <form className="mt-8 grid gap-5 rounded-2xl border border-border bg-card/70 p-6 md:grid-cols-2 md:p-8"
        onSubmit={(e) => { e.preventDefault(); m.mutate(form); }}>
        {FIELDS.map((f) => (
          <div key={f.key} className={f.long ? "md:col-span-2" : ""}>
            <Label htmlFor={f.key}>{f.label}{f.key !== "requirements" && <span className="text-primary"> *</span>}</Label>
            {f.long ? (
              <Textarea id={f.key} required={f.key !== "requirements"} rows={3} className="mt-1.5" placeholder={f.placeholder}
                value={form[f.key]} onChange={(e) => setForm({ ...form, [f.key]: e.target.value })} />
            ) : (
              <Input id={f.key} required className="mt-1.5" placeholder={f.placeholder}
                value={form[f.key]} onChange={(e) => setForm({ ...form, [f.key]: e.target.value })} />
            )}
          </div>
        ))}
        <div className="flex flex-col gap-3 md:col-span-2 sm:flex-row sm:justify-between">
          <button type="button" onClick={() => setForm(EXAMPLE)} className="rounded-lg border border-border px-4 py-3 text-sm hover:bg-accent">Fill example (fictional)</button>
          <button type="submit" disabled={m.isPending}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-gold px-8 py-3 text-lg font-semibold text-primary-foreground shadow-gold transition-transform hover:-translate-y-0.5 disabled:opacity-60">
            {m.isPending ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <Sparkles className="size-5" aria-hidden />} Analyze Feature
          </button>
        </div>
      </form>
    </div>
  );
}
