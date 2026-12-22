import { Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import { inCrores, inr, pct, totals, yetToReceive, type Project, type Vertical } from "@/lib/data";
import type { ProjectView } from "@/lib/drill";
import { averageProgress, byTotalCost } from "@/lib/insights";
import { verticalStyle } from "@/lib/vertical-style";
import { Drill } from "./drill";
import { FundsBar, STATUS_STYLE } from "./projects";

/**
 * One line per vertical: how much work, how far along, how much money. Verticals without
 * projects are named in a single line below instead of taking up rows of zeros.
 */
export function VerticalPerformance({ projects, verticals, styleFrom, base = {} }: { base?: ProjectView; projects: Project[]; verticals: Vertical[]; /** Full list, so colours stay put when `verticals` is filtered. */ styleFrom: Vertical[] }) {
  const rows = byTotalCost(verticals, projects).map((v) => ({ v, ps: projects.filter((p) => p.vertical_id === v.id) }));
  const active = rows.filter((r) => r.ps.length > 0);
  const quiet = rows.filter((r) => r.ps.length === 0).map((r) => r.v).sort((a, b) => a.name.localeCompare(b.name));
  return (
    <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-2.5">
        <h3 className="font-serif text-base font-semibold">How each vertical is doing</h3>
        <p className="text-xs text-muted-foreground">Costliest first. Click a vertical to open it.</p>
      </div>
      {active.length === 0 ? (
        <p className="px-4 py-8 text-center text-sm text-muted-foreground">No projects in this view.</p>
      ) : (
        <div className="relative overflow-x-auto">
          <table className="w-full min-w-[37rem] text-sm">
            <thead className="border-y bg-muted/30 text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-4 py-1.5 font-medium 2xl:w-[30%]">Vertical</th>
                <th className="px-2.5 py-1.5 text-right font-medium">Projects</th>
                <th className="w-[22%] px-2.5 py-1.5 font-medium">Status</th>
                <th className="whitespace-nowrap px-2.5 py-1.5 text-right font-medium" title="Average physical progress of ongoing work">Progress</th>
                <th className="whitespace-nowrap px-2.5 py-1.5 text-right font-medium">Cost (₹ Crores)</th>
                <th className="w-[17%] px-2.5 py-1.5 font-medium">Received</th>
                <th className="hidden w-8 2xl:table-cell"><span className="sr-only">Open</span></th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {active.map(({ v, ps }) => {
                const t = totals(ps);
                const { color, Icon } = verticalStyle(v, styleFrom);
                const progress = averageProgress(ps, verticals).percent;
                const status = ([["Ongoing", t.ongoing], ["Completed", t.completed]] as const).filter(([, n]) => n > 0);
                return (
                  <tr key={v.id} style={{ "--vc": color } as React.CSSProperties} className="group relative transition-colors hover:bg-muted/40">
                    <td className="px-4 py-2">
                      {/* The link covers the whole row. */}
                      <Link to="/app/verticals/$id" params={{ id: v.id }} className="flex items-center gap-2.5 font-medium leading-tight after:absolute after:inset-0 group-hover:text-primary">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[color-mix(in_oklch,var(--vc)_14%,transparent)] text-[var(--vc)]"><Icon className="h-4 w-4" /></span>
                        {v.name}
                      </Link>
                    </td>
                    <td className="px-2.5 py-2 text-right font-serif text-lg font-semibold tabular-nums"><Drill view={{ ...base, v: v.id }} hover="hover:text-brand hover:underline" className="relative z-10">{t.count}</Drill></td>
                    <td className="px-4 py-2">
                      <div className="flex h-2 gap-0.5 overflow-hidden rounded-full">
                        {status.map(([s, n]) => <div key={s} className={STATUS_STYLE[s]!.dot} style={{ flexGrow: n, flexBasis: 0 }} />)}
                      </div>
                      <div className="mt-1 flex flex-wrap gap-x-2.5 text-[11px] text-muted-foreground">
                        {status.map(([s, n]) => (
                          <Drill key={s} view={{ ...base, v: v.id, status: s }} hover="hover:text-brand hover:underline" className="relative z-10 !inline-flex items-center gap-1 whitespace-nowrap"><span className={`h-1.5 w-1.5 rounded-full ${STATUS_STYLE[s]!.dot}`} />{n} {s.toLowerCase()}</Drill>
                        ))}
                      </div>
                    </td>
                    <td className="px-2.5 py-2 text-right tabular-nums">{progress === null ? <span className="text-muted-foreground">—</span> : `${progress}%`}</td>
                    <td className="px-2.5 py-2 text-right font-medium tabular-nums" title={inr(t.cost)}>{t.cost ? <Drill view={{ ...base, v: v.id, show: "costed" }} hover="hover:text-brand hover:underline" className="relative z-10">{inCrores(t.cost)}</Drill> : <span className="font-normal text-muted-foreground">—</span>}</td>
                    <td className="px-4 py-2">
                      {t.cost > 0 ? (
                        <div className="flex min-w-20 items-center xl:min-w-0 2xl:min-w-20 gap-2">
                          <div className="flex-1 xl:hidden 2xl:block"><FundsBar received={t.received} pending={ps.reduce((a, p) => a + yetToReceive(p), 0)} /></div>
                          <span className="w-9 shrink-0 text-right text-xs tabular-nums">{pct(t.received, t.cost)}%</span>
                        </div>
                      ) : <span className="text-xs text-muted-foreground">No cost recorded</span>}
                    </td>
                    <td className="hidden pr-3 2xl:table-cell"><ChevronRight className="h-4 w-4 text-muted-foreground transition group-hover:translate-x-0.5" /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {quiet.length > 0 && active.length > 0 && (
        <p className="border-t bg-muted/20 px-4 py-2 text-xs leading-relaxed text-muted-foreground">
          <span className="font-medium text-foreground">No projects here yet:</span>{" "}
          {quiet.map((v, i) => <span key={v.id}>{i > 0 && ", "}<Link to="/app/verticals/$id" params={{ id: v.id }} className="hover:text-primary hover:underline">{v.name}</Link></span>)}
        </p>
      )}
    </div>
  );
}
