// Year on year chart for the dashboard. Figures come from the pure functions in lib/insights.ts.
import { useState } from "react";
import { inCrores, inrCompact, pct, type Project } from "@/lib/data";
import type { ProjectView } from "@/lib/drill";
import { byFinancialYear } from "@/lib/insights";
import { Columns } from "./columns";
import { Key, Panel, Toggle } from "./insights";

const MEASURES = [["cost", "Cost"], ["projects", "Projects"], ["trained", "Trained"]] as const;
const HINTS = { cost: "₹ Crores, by the year work began.", projects: "Projects started in each year.", trained: "People trained." };

/** One measure at a time, so every figure has a scale of its own. */
export function YearOnYear({ projects, base = {}, className = "" }: { projects: Project[]; base?: ProjectView; className?: string }) {
  const [by, setBy] = useState<(typeof MEASURES)[number][0]>("cost");
  const rows = byFinancialYear(projects);
  const share = (a: number, b: number) => (a > 0 && pct(a, b) === 0 ? "<1%" : `${pct(a, b)}%`);
  return (
    <Panel title="Year on year" hint={HINTS[by]} className={className} action={<Toggle options={MEASURES} value={by} onChange={setBy} label="Measure" />}>
      {rows.length === 0 ? (
        <p className="rounded-lg border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">No dated projects in this view.</p>
      ) : (
        <>
          <Columns
            height="h-60"
            label={`Year on year: ${HINTS[by]}`}
            note={by === "cost" && <span className="flex gap-5"><Key color="bg-received">Received (% below)</Key><Key color="bg-due">Yet to receive</Key></span>}
            items={rows.map((r) => {
              const value = by === "cost" ? r.cost : by === "projects" ? r.projects : r.participants;
              return {
                key: r.fy,
                label: `’${r.fy.slice(2)}`,
                sub: by === "cost" && r.cost > 0 ? share(r.received, r.cost) : undefined,
                view: { ...base, sy: r.fy, show: by === "cost" ? "costed" : by === "trained" ? "trained" : undefined },
                value,
                display: !value ? "—" : by === "cost" ? inCrores(value) : value.toLocaleString("en-IN"),
                color: by === "cost" ? "var(--due)" : by === "projects" ? "var(--ongoing)" : "var(--spent)",
                part: by === "cost" ? { value: r.received, color: "var(--received)" } : undefined,
                title: [`FY ${r.fy}: ${r.projects} started`, `cost ${inrCompact(r.cost)}`, `received ${inrCompact(r.received)}`, `${r.participants.toLocaleString("en-IN")} trained`].join(" · "),
              };
            })}
          />
        </>
      )}
    </Panel>
  );
}
