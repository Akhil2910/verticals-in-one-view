import { useNavigate } from "@tanstack/react-router";
import { inCrores, totals, type Project, type Vertical } from "@/lib/data";
import type { ProjectView } from "@/lib/drill";
import { byTotalCost } from "@/lib/insights";
import { verticalStyle } from "@/lib/vertical-style";
import { Donut } from "./charts";
import { Panel } from "./insights";

/** Where the money is: each vertical's share of total project cost. */
export function CostByVertical({ projects, verticals, base = {} }: { projects: Project[]; verticals: Vertical[]; base?: ProjectView }) {
  const navigate = useNavigate();
  const slices = byTotalCost(verticals, projects).map((v) => ({ key: v.id, label: v.name, value: projects.reduce((a, p) => a + (p.vertical_id === v.id ? Number(p.total_cost) : 0), 0), color: verticalStyle(v, verticals).color }));
  return (
    <Panel title="Cost by vertical" className="min-w-0">
      <Donut size={232} slices={slices} center={inCrores(totals(projects).cost)} centerLabel="₹ Crores" format={(n) => inCrores(n)} onSelect={(v) => navigate({ to: "/app/projects", search: { ...base, v } })} />
    </Panel>
  );
}
