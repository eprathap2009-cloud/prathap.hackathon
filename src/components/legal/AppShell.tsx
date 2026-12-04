import { Link } from "@tanstack/react-router";
import { Scale, ShieldAlert } from "lucide-react";
import type { ReactNode } from "react";
import { DISCLAIMER } from "@/lib/legal-types";

const NAV = [
  { to: "/", label: "Dashboard" },
  { to: "/analyze", label: "New Analysis" },
  { to: "/documents", label: "Legal Corpus" },
  { to: "/analyses", label: "Reports" },
] as const;

export function Disclaimer({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`flex gap-3 rounded-lg border border-warning/30 bg-warning/5 ${compact ? "p-3 text-xs" : "p-4 text-sm"} text-muted-foreground`}>
      <ShieldAlert className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
      <p><span className="font-semibold text-warning">Disclaimer. </span>{DISCLAIMER}</p>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-background bg-hero">
      <header className="sticky top-0 z-30 border-b border-border bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3">
          <Link to="/" className="flex min-w-0 items-center gap-2.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-gold shadow-gold">
              <Scale className="size-5 text-primary-foreground" aria-hidden />
            </span>
            <span className="truncate font-display text-xl font-bold tracking-[0.12em] text-gold">LEGAL AI ENGINE</span>
          </Link>
          <nav className="hidden gap-1 md:flex">
            {NAV.map((n) => (
              <Link key={n.to} to={n.to} activeOptions={{ exact: n.to === "/" }}
                className="rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground data-[status=active]:bg-accent data-[status=active]:text-accent-foreground">
                {n.label}
              </Link>
            ))}
          </nav>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-2 md:hidden">
          {NAV.map((n) => (
            <Link key={n.to} to={n.to} activeOptions={{ exact: n.to === "/" }}
              className="shrink-0 rounded-md px-3 py-1.5 text-xs text-muted-foreground data-[status=active]:bg-accent data-[status=active]:text-accent-foreground">
              {n.label}
            </Link>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-8">{children}</main>
      <footer className="mx-auto max-w-7xl px-4 pb-10">
        <Disclaimer compact />
      </footer>
    </div>
  );
}
