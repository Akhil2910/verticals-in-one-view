// Analytics panels for the dashboard: year on year. Figures come from the pure functions in lib/insights.ts.
import { Link } from "@tanstack/react-router";
import { inCrores, inr, pct, type Project } from "@/lib/data";
import type { ProjectView } from "@/lib/drill";
import { byFinancialYear } from "@/lib/insights";

const empty = (text: string) => <p className="rounded-lg border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">{text}</p>;

/** Projects started and their value per financial year, each measure with its own scale. */
export function YearOnYear({ projects, base = {} }: { projects: Project[]; base?: ProjectView }) {
  const rows = byFinancialYear(projects);
  if (!rows.length) return empty("No dated projects in this view.");
  const maxN = Math.max(...rows.map((r) => r.projects), 1);
  const maxCost = Math.max(...rows.map((r) => r.cost), 1);
  return (
    <div className="relative overflow-x-auto">
      <table className="w-full min-w-[34rem] text-sm">
        <thead>
          <tr className="text-left text-xs text-muted-foreground">
            <th className="pb-2 font-medium">Financial year</th>
            <th className="pb-2 font-medium">Projects started</th>
            <th className="pb-2 font-medium">Total project cost (₹ Crores)</th>
            <th className="pb-2 text-right font-medium">Received</th>
            <th className="pb-2 text-right font-medium">Participants</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((r) => (
            <tr key={r.fy} className="relative transition-colors hover:bg-muted/40">
              <td className="py-2.5 pr-4 font-medium">
                {/* The link covers the whole row. */}
                <Link to="/app/projects" search={{ ...base, sy: r.fy }} title="See the projects" className="after:absolute after:inset-0">FY {r.fy}</Link>
              </td>
              <td className="py-2.5 pr-4">
                <div className="flex items-center gap-2">
                  <div className="h-2 flex-1 rounded-full bg-muted"><div className="h-full rounded-full bg-ongoing" style={{ width: `${Math.max(3, (r.projects / maxN) * 100)}%` }} /></div>
                  <span className="w-8 text-right tabular-nums">{r.projects}</span>
                </div>
              </td>
              <td className="py-2.5 pr-4">
                <div className="flex items-center gap-2">
                  <div className="h-2 flex-1 rounded-full bg-muted">{r.cost > 0 && <div className="h-full rounded-full bg-spent" style={{ width: `${Math.max(3, (r.cost / maxCost) * 100)}%` }} />}</div>
                  <span className="w-16 whitespace-nowrap text-right tabular-nums" title={inr(r.cost)}>{r.cost ? inCrores(r.cost) : "—"}</span>
                </div>
              </td>
              <td className="py-2.5 text-right tabular-nums">{!r.cost ? "—" : r.received > 0 && pct(r.received, r.cost) === 0 ? "<1%" : `${pct(r.received, r.cost)}%`}</td>
              <td className="py-2.5 text-right tabular-nums">{r.participants ? r.participants.toLocaleString("en-IN") : "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
