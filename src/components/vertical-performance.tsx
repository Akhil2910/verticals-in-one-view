import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { inr, inrCompact, pct, totals, type Project, type Vertical } from "@/lib/data";
import type { ProjectView } from "@/lib/drill";
import { averageProgress, byTotalCost } from "@/lib/insights";
import { verticalStyle } from "@/lib/vertical-style";
import { Ring } from "./charts";
import { Drill } from "./drill";
import { STATUS_STYLE } from "./projects";

/** One card per vertical with projects, costliest first; the others are named in a line below. */
export function VerticalPerformance({ projects, verticals, styleFrom, base = {} }: { base?: ProjectView; projects: Project[]; verticals: Vertical[]; /** Full list, so colours stay put when `verticals` is filtered. */ styleFrom: Vertical[] }) {
  const rows = byTotalCost(verticals, projects).map((v) => ({ v, ps: projects.filter((p) => p.vertical_id === v.id) }));
  const active = rows.filter((r) => r.ps.length > 0);
  const quiet = rows.filter((r) => r.ps.length === 0).map((r) => r.v).sort((a, b) => a.name.localeCompare(b.name));
  if (!active.length) return <p className="rounded-2xl border bg-card px-4 py-10 text-center text-sm text-muted-foreground">No projects in this view.</p>;
  return (
    <section>
      <h2 className="mb-3 text-lg font-semibold">Verticals</h2>
      <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,16.5rem),1fr))] gap-4">
        {active.map(({ v, ps }) => {
          const t = totals(ps);
          const { color, Icon } = verticalStyle(v, styleFrom);
          const progress = averageProgress(ps, verticals).percent;
          const status = ([["Ongoing", t.ongoing], ["Completed", t.completed]] as const).filter(([, n]) => n > 0);
          return (
            <li key={v.id} style={{ "--vc": color } as React.CSSProperties} className="lift group relative flex flex-col overflow-hidden rounded-2xl border bg-card p-5 shadow-sm">
              <span className="absolute inset-x-0 top-0 h-1 origin-left scale-x-0 bg-[var(--vc)] transition-transform duration-300 group-hover:scale-x-100" />
              {/* The link covers the whole card. */}
              <Link to="/app/verticals/$id" params={{ id: v.id }} className="flex items-center gap-3 font-serif text-base font-semibold leading-tight after:absolute after:inset-0">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[color-mix(in_oklch,var(--vc)_13%,transparent)] text-[var(--vc)] transition-colors duration-200 group-hover:bg-[var(--vc)] group-hover:text-white"><Icon className="h-5 w-5" /></span>
                <span className="min-w-0 flex-1">{v.name}</span>
                <ArrowRight className="h-4 w-4 shrink-0 -translate-x-1 text-[var(--vc)] opacity-0 transition duration-200 group-hover:translate-x-0 group-hover:opacity-100" />
              </Link>
              <div className="mt-4 flex items-center justify-between gap-3">
                <Drill view={{ ...base, v: v.id }} hover="hover:bg-accent" className="relative z-10 -mx-1.5 px-1.5 py-0.5">
                  <span className="font-serif text-4xl font-semibold leading-none tabular-nums">{t.count}</span><span className="ml-1.5 text-xs text-muted-foreground">project{t.count === 1 ? "" : "s"}</span>
                </Drill>
                {t.cost > 0 && <span className="flex flex-col items-center gap-1 text-[0.6875rem] text-muted-foreground"><Ring value={pct(t.received, t.cost)} color="var(--received)" track="var(--due)" size={56} width={10}><span className="text-foreground">{pct(t.received, t.cost)}%</span></Ring>received</span>}
              </div>
              <div className="mt-auto pt-4">
                <div className="flex h-2 gap-0.5 overflow-hidden rounded-full">
                  {status.map(([s, n]) => <div key={s} className={STATUS_STYLE[s]!.dot} style={{ flexGrow: n, flexBasis: 0 }} />)}
                </div>
                <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-3 text-xs text-muted-foreground">
                  <span className="flex gap-x-3">
                    {status.map(([s, n]) => <Drill key={s} view={{ ...base, v: v.id, status: s }} hover="hover:text-brand hover:underline" className="relative z-10 !inline-flex items-center gap-1.5 whitespace-nowrap"><span className={`h-1.5 w-1.5 rounded-full ${STATUS_STYLE[s]!.dot}`} />{n} {s.toLowerCase()}</Drill>)}
                  </span>
                  {progress !== null && <span className="whitespace-nowrap">{progress}% done</span>}
                </div>
                <div className="mt-3 border-t pt-3 text-sm font-semibold tabular-nums" title={inr(t.cost)}>
                  {t.cost ? <Drill view={{ ...base, v: v.id, show: "costed" }} hover="hover:text-brand hover:underline" className="relative z-10 !inline-block">{inrCompact(t.cost)}</Drill> : <span className="font-normal text-muted-foreground">No cost recorded</span>}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      {quiet.length > 0 && (
        <p className="mt-3 text-xs text-muted-foreground">
          No projects yet: {quiet.map((v, i) => <span key={v.id}>{i > 0 && ", "}<Link to="/app/verticals/$id" params={{ id: v.id }} className="transition-colors hover:text-brand hover:underline">{v.name}</Link></span>)}
        </p>
      )}
    </section>
  );
}
