import type { AnalysisResult, Architecture, FeatureInput } from "./legal-types";
import { ARCH_FIELDS, DISCLAIMER } from "./legal-types";

/** Browser-only: builds and downloads the full analysis report as a PDF. */
export async function downloadReportPdf(input: FeatureInput, r: AnalysisResult) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), M = 48;
  let y = M;
  const ensure = (h: number) => { if (y + h > H - M) { doc.addPage(); y = M; } };
  const text = (t: string, size = 10, bold = false, color: [number, number, number] = [30, 24, 18]) => {
    doc.setFont("helvetica", bold ? "bold" : "normal"); doc.setFontSize(size); doc.setTextColor(...color);
    for (const line of doc.splitTextToSize(t || "—", W - 2 * M) as string[]) { ensure(size + 4); doc.text(line, M, y); y += size + 4; }
  };
  const h = (t: string) => { y += 8; ensure(30); doc.setFillColor(176, 137, 58); doc.rect(M, y - 11, 4, 16, "F"); text(`  ${t}`, 14, true, [120, 88, 30]); y += 2; };
  const sec = (ref: string) => { const s = r.retrieved.find((x) => x.ref === ref); return s ? `${s.regulation}, ${s.section}${s.isSample ? " [FICTIONAL SAMPLE]" : ""}` : `${ref} [UNVERIFIED SOURCE]`; };

  doc.setFillColor(26, 20, 15); doc.rect(0, 0, W, 90, "F");
  doc.setTextColor(232, 200, 120); doc.setFont("helvetica", "bold"); doc.setFontSize(22); doc.text("LEGAL AI ENGINE", M, 50);
  doc.setFontSize(10); doc.setFont("helvetica", "normal"); doc.text(`Compliance Engineering Report — ${input.productName} — ${new Date().toLocaleDateString()}`, M, 70);
  y = 120;
  text(DISCLAIMER, 8, false, [140, 60, 20]);
  if (r.usedSampleCorpus) text("NOTE: This analysis uses FICTIONAL sample statutes for demonstration. They are not real laws.", 9, true, [140, 60, 20]);

  h("1. Product Feature");
  text(`Product: ${input.productName}\nFeature: ${input.feature}\nRegions: ${input.regions}\nSector: ${input.sector}\nData types: ${input.dataTypes}\nBusiness requirements: ${input.requirements}`);

  h("2. Applicable Obligations");
  r.obligations.forEach((o) => { text(`${o.id} · ${sec(o.ref)} · ${o.verification}`, 10, true); text(o.obligation); text(`"${o.quote}"`, 9, false, [90, 80, 70]); y += 4; });

  h("3. Legal Conflict Matrix");
  if (r.conflicts.length === 0) text("No direct conflicts detected.");
  r.conflicts.forEach((c) => {
    text(`${c.id} · ${c.riskLevel.toUpperCase()} RISK`, 11, true);
    text(`A: ${sec(c.aRef)} [${c.verificationA}]`, 9, true); text(`"${c.aQuote}"`, 9);
    text(`B: ${sec(c.bRef)} [${c.verificationB}]`, 9, true); text(`"${c.bQuote}"`, 9);
    text(`Conflict: ${c.explanation}`); text(`Why both cannot be satisfied: ${c.whyIncompatible}`);
    text(`Applicability: ${c.applicability}`); text(`Workaround: ${c.workaround}`); text(`Residual risk: ${c.residualRisk}`); y += 6;
  });

  const arch = (a: Architecture, title: string) => {
    h(title);
    ARCH_FIELDS.forEach((f) => { text(f.label, 10, true); text(a[f.key]); y += 2; });
    text("Statutory rights preserved", 10, true); a.rightsPreserved.forEach((x) => text(`• ${x}`));
    text("Data flow", 10, true); a.diagram.edges.forEach((e) => text(`${a.diagram.nodes.find((n) => n.id === e.from)?.label ?? e.from} → ${a.diagram.nodes.find((n) => n.id === e.to)?.label ?? e.to}: ${e.label}`, 9));
  };
  if (r.architecture) arch(r.architecture, "4. Compliance Architecture");
  if (r.policy) { h(`5. ${r.policy.title}`); r.policy.sections.forEach((s) => { text(s.heading, 10, true); text(s.body); y += 2; }); }

  r.amendments.forEach((a, i) => {
    h(`6.${i + 1} Simulated Amendment — ${a.amendment.regulation} ${a.amendment.section}`);
    text(`"${a.amendment.text}"`, 9);
    text("Changes", 10, true); a.changes.forEach((c) => text(`• ${c.area}: ${c.before} → ${c.after} (${c.reason})`, 9));
    text("Outdated requirements", 10, true); a.outdated.forEach((o) => text(`• ${o.requirement}: ${o.reason}`, 9));
    text("New conflicts", 10, true); a.newConflicts.forEach((c) => text(`• ${sec(c.aRef)} vs ${sec(c.bRef)}: ${c.explanation} [${c.verificationA}/${c.verificationB}]`, 9));
    arch(a.after, `Updated architecture after amendment ${i + 1}`);
  });

  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) { doc.setPage(p); doc.setFontSize(7); doc.setTextColor(120); doc.text(`Draft for legal review — not legal advice · Page ${p}/${pages}`, M, H - 20); }
  doc.save(`${input.productName.replace(/[^\w-]+/g, "_")}_legal_report.pdf`);
}
