import type { Architecture } from "@/lib/legal-types";

const ZONES = ["Client", "Edge", "Application", "Data", "Regional", "External"];

export function ArchDiagram({ diagram }: { diagram: Architecture["diagram"] }) {
  const zones = ZONES.filter((z) => diagram.nodes.some((n) => n.zone === z));
  const other = diagram.nodes.filter((n) => !ZONES.includes(n.zone));
  if (other.length) zones.push("Other");
  const colW = 190, rowH = 78, padTop = 46;
  const pos = new Map<string, { x: number; y: number }>();
  let maxRows = 1;
  zones.forEach((z, ci) => {
    const nodes = z === "Other" ? other : diagram.nodes.filter((n) => n.zone === z);
    maxRows = Math.max(maxRows, nodes.length);
    nodes.forEach((n, ri) => pos.set(n.id, { x: 20 + ci * colW, y: padTop + ri * rowH }));
  });
  const W = Math.max(zones.length * colW + 20, 400), H = padTop + maxRows * rowH + 10;
  return (
    <div className="overflow-x-auto rounded-xl border border-border bg-background/60 p-2">
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} role="img" aria-label="Architecture data flow diagram" className="min-w-full">
        <defs>
          <marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" className="fill-primary" />
          </marker>
        </defs>
        {zones.map((z, ci) => (
          <g key={z}>
            <rect x={10 + ci * colW} y={6} width={colW - 10} height={H - 12} rx={10} className="fill-card/40 stroke-border" />
            <text x={10 + ci * colW + (colW - 10) / 2} y={28} textAnchor="middle" className="fill-primary text-[11px] font-semibold uppercase tracking-widest">{z}</text>
          </g>
        ))}
        {diagram.edges.map((e, i) => {
          const a = pos.get(e.from), b = pos.get(e.to);
          if (!a || !b) return null;
          const x1 = a.x + 160, y1 = a.y + 26, x2 = b.x, y2 = b.y + 26;
          const back = x2 <= a.x;
          const d = back ? `M${a.x + 80},${a.y + 52} C${a.x + 80},${a.y + 80} ${b.x + 80},${b.y + 80} ${b.x + 80},${b.y + 52}` : `M${x1},${y1} C${x1 + 30},${y1} ${x2 - 30},${y2} ${x2},${y2}`;
          return (
            <g key={i}>
              <path d={d} fill="none" className="stroke-primary/60" strokeWidth={1.5} markerEnd="url(#arr)" />
              <text x={(x1 + x2) / 2} y={(y1 + y2) / 2 - 4} textAnchor="middle" className="fill-muted-foreground text-[9px]">{e.label.slice(0, 28)}</text>
            </g>
          );
        })}
        {diagram.nodes.map((n) => {
          const p = pos.get(n.id);
          if (!p) return null;
          return (
            <g key={n.id}>
              <rect x={p.x} y={p.y} width={160} height={52} rx={8} className="fill-secondary stroke-primary/50" />
              <foreignObject x={p.x + 6} y={p.y + 4} width={148} height={44}>
                <div className="flex h-full items-center justify-center text-center text-[11px] leading-tight text-foreground">{n.label}</div>
              </foreignObject>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
