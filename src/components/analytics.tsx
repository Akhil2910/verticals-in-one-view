// Analytics panels for the dashboard: year on year and data completeness. Figures come from the pure functions in lib/insights.ts.
import { Link } from "@tanstack/react-router";
import { inCrores, inr, pct, type Project, type Vertical } from "@/lib/data";
import { byFinancialYear, completeness, COMPLETENESS_FIELDS } from "@/lib/insights";

const empty = (text: string) => <p className="rounded-lg border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">{text}</p>;

/** Projects started and their value per financial year, each measure with its own scale. */
export function YearOnYear({ projects }: { projects: Project[] }) {
  const rows = byFinancialYear(projects);
  if (!rows.length) return empty("No dated projects in this view.");
  const maxN = Math.max(...rows.map((r) => r.projects), 1);
  const maxCost = Math.max(...rows.map((r) => r.cost), 1);
  return (
    <div className="overflow-x-auto">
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
            <tr key={r.fy}>
              <td className="py-2.5 pr-4 font-medium">FY {r.fy}</td>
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

// Cell shade by share filled: one blue ramp; dark cells switch to white text.
const shade = (v: number) => (v >= 90 ? ["#1c5cab", "#fff"] : v >= 70 ? ["#5598e7", "#fff"] : v >= 40 ? ["#b7d3f6", "#1b3561"] : v > 0 ? ["#e6effb", "#1b3561"] : ["#f4f6f9", "#5b6575"]);

/** How fully each vertical has filled in the details the analytics rely on. */
export function DataCompleteness({ projects, verticals }: { projects: Project[]; verticals: Vertical[] }) {
  const rows = completeness(projects, verticals);
  if (!rows.length) return empty("No projects in this view.");
  const overall = COMPLETENESS_FIELDS.map((f) => pct(projects.filter(f.has).length, projects.length));
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[36rem] border-separate border-spacing-1 text-sm">
        <thead>
          <tr className="text-xs text-muted-foreground">
            <th className="text-left font-medium">Vertical</th>
            {COMPLETENESS_FIELDS.map((f) => <th key={f.key} className="font-medium">{f.label}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.vertical.id}>
              <td className="pr-3 font-medium">
                <Link to="/app/verticals/$id" params={{ id: r.vertical.id }} className="hover:text-brand hover:underline">{r.vertical.name}</Link>
                <span className="ml-1 text-xs font-normal text-muted-foreground">({r.count})</span>
              </td>
              {r.fields.map((v, i) => {
                const [bg, fg] = shade(v);
                return <td key={i} className="rounded-md py-1.5 text-center text-xs font-semibold tabular-nums" style={{ background: bg, color: fg }}>{v}%</td>;
              })}
            </tr>
          ))}
          <tr>
            <td className="pr-3 pt-1 text-xs font-semibold text-muted-foreground">All projects</td>
            {overall.map((v, i) => <td key={i} className="pt-1 text-center text-xs font-semibold tabular-nums">{v}%</td>)}
          </tr>
        </tbody>
      </table>
    </div>
  );
}
