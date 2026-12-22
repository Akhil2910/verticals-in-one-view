import { useNavigate } from "@tanstack/react-router";
import { Cell, Label, Pie, PieChart, Tooltip } from "recharts";
import { CircleDot, Layers, Wallet } from "lucide-react";
import { inCrores, inrCompact, pct, totals, type Project, type Vertical } from "@/lib/data";
import type { ProjectView } from "@/lib/drill";
import { byTotalCost } from "@/lib/insights";
import { verticalStyle } from "@/lib/vertical-style";
import { Panel } from "./insights";
import { STATUS_STYLE, STATUSES } from "./projects";

type Slice = { key: string; label: string; value: number; color: string };

/**
 * A donut with its legend beside it (value and share per slice). Clicking a slice or a
 * legend row calls `onSelect` with that slice's key, when given.
 */
function Donut({
  slices,
  center,
  centerLabel,
  format = (n) => n.toLocaleString("en-IN"),
  onSelect,
  small = false,
}: {
  slices: Slice[];
  center: string;
  centerLabel: string;
  format?: (n: number) => string;
  onSelect?: ((key: string) => void) | undefined;
  small?: boolean;
}) {
  const shown = slices.filter((s) => s.value > 0);
  const total = shown.reduce((a, s) => a + s.value, 0);
  if (total === 0) return <div className="flex h-44 items-center justify-center text-sm text-muted-foreground">Nothing in this view.</div>;
  return (
    <div className="flex flex-wrap items-center gap-4">
      <div className="relative shrink-0">
        <PieChart width={small ? 132 : 160} height={small ? 132 : 160}>
          <Tooltip
            cursor={false}
            content={({ payload }) =>
              payload?.[0] ? (
                <div className="rounded-md border bg-card px-2.5 py-1.5 text-xs shadow-md">
                  <span className="font-medium">{(payload[0].payload as Slice).label}</span>: {format(Number(payload[0].value))}
                </div>
              ) : null
            }
          />
          <Pie
            data={shown}
            dataKey="value"
            nameKey="label"
            innerRadius={small ? 42 : 50}
            outerRadius={small ? 64 : 76}
            strokeWidth={2}
            stroke="var(--card)"
            paddingAngle={shown.length > 1 ? 1.5 : 0}
            className={onSelect ? "cursor-pointer" : ""}
            onClick={(d: { key?: string }) => d.key && onSelect?.(d.key)}
            isAnimationActive={false}
          >
            {shown.map((s) => <Cell key={s.key} fill={s.color} />)}
            <Label
              content={({ viewBox }) =>
                viewBox && "cx" in viewBox ? (
                  <text x={viewBox.cx} y={viewBox.cy} textAnchor="middle" dominantBaseline="middle">
                    <tspan x={viewBox.cx} y={(viewBox.cy ?? 0) - 4} className="fill-foreground font-serif text-xl font-semibold">{center}</tspan>
                    <tspan x={viewBox.cx} y={(viewBox.cy ?? 0) + 15} className="fill-muted-foreground text-[10px]">{centerLabel}</tspan>
                  </text>
                ) : null
              }
            />
          </Pie>
        </PieChart>
      </div>
      <ul className={`${small ? "min-w-52" : "min-w-40"} flex-1 space-y-1.5 text-xs`}>
        {shown.map((s) => (
          <li key={s.key}>
            <button
              type="button"
              disabled={!onSelect}
              onClick={() => onSelect?.(s.key)}
              className="flex w-full items-center gap-2 rounded px-1 py-0.5 text-left enabled:hover:bg-muted"
            >
              <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: s.color }} />
              <span className="min-w-0 flex-1 leading-tight">{s.label}</span>
              <span className="font-medium tabular-nums">{format(s.value)}</span>
              <span className="w-9 text-right tabular-nums text-muted-foreground">{pct(s.value, total)}%</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ChartCard({ title, subtitle, icon: Icon, tone, className = "", children }: { title: string; subtitle: string; icon: typeof Layers; tone: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={`flex flex-col rounded-xl border bg-card p-5 shadow-sm ${className}`}>
      <div className="mb-4 flex items-start gap-3">
        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${tone}`}><Icon className="h-4 w-4" /></span>
        <div>
          <h3 className="font-serif text-base font-semibold">{title}</h3>
          <p className="text-xs text-muted-foreground">{subtitle}</p>
        </div>
      </div>
      <div className="flex flex-1 items-center">{children}</div>
    </div>
  );
}

/** Where the money is: each vertical's share of total project cost. */
export function CostByVertical({ projects, verticals, base = {} }: { projects: Project[]; verticals: Vertical[]; base?: ProjectView }) {
  const navigate = useNavigate();
  const slices: Slice[] = byTotalCost(verticals, projects).map((v) => ({ key: v.id, label: v.name, value: projects.reduce((a, p) => a + (p.vertical_id === v.id ? Number(p.total_cost) : 0), 0), color: verticalStyle(v, verticals).color }));
  return (
    <Panel title="Cost by vertical" hint="Share of total project cost, ₹ Crores." className="min-w-0">
      <Donut small slices={slices} center={inCrores(totals(projects).cost)} centerLabel="₹ Crores" format={(n) => inCrores(n)} onSelect={(v) => navigate({ to: "/app/projects", search: { ...base, v } })} />
    </Panel>
  );
}

/** Three small donuts: status mix, projects per vertical, and money received vs still due. */
export function PortfolioDonuts({
  projects,
  verticals,
  styleFrom,
  base = {},
}: {
  projects: Project[];
  verticals: Vertical[];
  styleFrom?: Vertical[];
  base?: ProjectView;
}) {
  const navigate = useNavigate();
  const open = (view: ProjectView) => navigate({ to: "/app/projects", search: { ...base, ...view } });
  const t = totals(projects);
  const status: Slice[] = STATUSES.map((s) => ({ key: s, label: s, value: projects.filter((p) => p.status === s).length, color: STATUS_STYLE[s]!.color }));
  const byVertical: Slice[] = verticals
    .map((v) => ({ key: v.id, label: v.name, value: projects.filter((p) => p.vertical_id === v.id).length, color: verticalStyle(v, styleFrom ?? verticals).color }))
    .sort((a, b) => b.value - a.value);
  const funds: Slice[] = [
    { key: "received", label: "Received", value: t.received, color: "var(--received)" },
    { key: "due", label: "Yet to receive", value: t.pending, color: "var(--due)" },
  ];
  return (
    <div className={`grid grid-cols-1 gap-4 md:grid-cols-2 ${verticals.length > 1 ? "xl:grid-cols-3" : ""}`}>
      <ChartCard title="By status" subtitle="Click a slice to see its projects." icon={CircleDot} tone="bg-ongoing/10 text-ongoing">
        <Donut slices={status} center={String(projects.length)} centerLabel="projects" onSelect={(status) => open({ status })} />
      </ChartCard>
      {verticals.length > 1 && (
        <ChartCard title="By vertical" subtitle="Share of projects in each vertical." icon={Layers} tone="bg-primary/10 text-primary">
          <Donut slices={byVertical} center={String(new Set(projects.map((p) => p.vertical_id)).size)} centerLabel="reporting" onSelect={(v) => open({ v })} />
        </ChartCard>
      )}
      <ChartCard title="Funds position" subtitle="Total project cost split by what has come in." icon={Wallet} tone="bg-received/10 text-received">
        <Donut slices={funds} center={`${pct(t.received, t.cost)}%`} centerLabel="received" format={(n) => inrCompact(n)} onSelect={(show) => open({ show })} />
      </ChartCard>
    </div>
  );
}
