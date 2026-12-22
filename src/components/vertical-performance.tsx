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
      {active.length === 0 ? (
        <p className="px-5 py-8 text-center text-sm text-muted-foreground">No projects in this view.</p>
      ) : (
        <div className="relative overflow-x-auto">
          <table className="w-full min-w-[46rem] text-sm">
            <thead className="border-b bg-muted/30 text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-5 py-2.5 font-medium">Vertical</th>
                <th className="px-4 py-2.5 text-right font-medium">Projects</th>
                <th className="w-[24%] px-4 py-2.5 font-medium">Status</th>
                <th className="px-4 py-2.5 text-right font-medium">Average progress<span className="block font-normal">of ongoing work</span></th>
                <th className="px-4 py-2.5 text-right font-medium">Total cost<span className="block font-normal">(₹ Crores)</span></th>
                <th className="w-[18%] px-4 py-2.5 font-medium">Received</th>
                <th className="w-10"><span className="sr-only">Open</span></th>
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
                    <td className="px-5 py-3.5">
                      {/* The link covers the whole row. */}
                      <Link to="/app/verticals/$id" params={{ id: v.id }} className="flex items-center gap-3 font-medium after:absolute after:inset-0 group-hover:text-primary">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[color-mix(in_oklch,var(--vc)_14%,transparent)] text-[var(--vc)]"><Icon className="h-4 w-4" /></span>
                        {v.name}
                      </Link>
                    </td>
                    <td className="px-4 py-3.5 text-right font-serif text-xl font-semibold tabular-nums"><Drill view={{ ...base, v: v.id }} hover="hover:text-brand hover:underline" className="relative z-10">{t.count}</Drill></td>
                    <td className="px-4 py-3.5">
                      <div className="flex h-2 gap-0.5 overflow-hidden rounded-full">
                        {status.map(([s, n]) => <div key={s} className={STATUS_STYLE[s]!.dot} style={{ flexGrow: n, flexBasis: 0 }} />)}
                      </div>
                      <div className="mt-1.5 flex flex-wrap gap-x-3 text-xs text-muted-foreground">
                        {status.map(([s, n]) => (
                          <Drill key={s} view={{ ...base, v: v.id, status: s }} hover="hover:text-brand hover:underline" className="relative z-10 !inline-flex items-center gap-1 whitespace-nowrap"><span className={`h-1.5 w-1.5 rounded-full ${STATUS_STYLE[s]!.dot}`} />{n} {s.toLowerCase()}</Drill>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-right tabular-nums">{progress === null ? <span className="text-muted-foreground">—</span> : `${progress}%`}</td>
                    <td className="px-4 py-3.5 text-right font-medium tabular-nums" title={inr(t.cost)}>{t.cost ? <Drill view={{ ...base, v: v.id, show: "costed" }} hover="hover:text-brand hover:underline" className="relative z-10">{inCrores(t.cost)}</Drill> : <span className="font-normal text-muted-foreground">—</span>}</td>
                    <td className="px-4 py-3.5">
                      {t.cost > 0 ? (
                        <div className="flex items-center gap-2">
                          <FundsBar received={t.received} pending={ps.reduce((a, p) => a + yetToReceive(p), 0)} />
                          <span className="w-9 shrink-0 text-right text-xs tabular-nums">{pct(t.received, t.cost)}%</span>
                        </div>
                      ) : <span className="text-xs text-muted-foreground">No cost recorded</span>}
                    </td>
                    <td className="pr-4"><ChevronRight className="h-4 w-4 text-muted-foreground transition group-hover:translate-x-0.5" /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {quiet.length > 0 && active.length > 0 && (
        <p className="border-t bg-muted/20 px-5 py-3 text-xs leading-relaxed text-muted-foreground">
          <span className="font-medium text-foreground">No projects here yet:</span>{" "}
          {quiet.map((v, i) => <span key={v.id}>{i > 0 && ", "}<Link to="/app/verticals/$id" params={{ id: v.id }} className="hover:text-primary hover:underline">{v.name}</Link></span>)}
        </p>
      )}
    </div>
  );
}
