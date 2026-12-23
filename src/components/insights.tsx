import { Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { ArrowRight, Info } from "lucide-react";
import { verticalStyle } from "@/lib/vertical-style";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { fmtDate, inCrores, inr, inrCompact, pct, yetToReceive, type Project, type Vertical } from "@/lib/data";
import { SIZE_BANDS, applyView, type ProjectView } from "@/lib/drill";
import { clientKey, distinctClients, dueDate, measuredProgress, monthLabel, monthlyTrend, schedule, timeUsed, type Attention } from "@/lib/insights";
import { Donut, Ring } from "./charts";
import { Columns } from "./columns";
import { Drill } from "./drill";

/** A small row of choices for what a panel shows. */
export function Toggle<T extends string>({ options, value, onChange, label }: { options: readonly (readonly [T, string])[]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <div className="no-print flex rounded-md bg-muted p-0.5 text-xs" role="group" aria-label={label}>
      {options.map(([k, l]) => (
        <button key={k} type="button" aria-pressed={value === k} onClick={() => onChange(k)} className={`rounded px-2.5 py-1 font-medium transition active:scale-95 ${value === k ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>{l}</button>
      ))}
    </div>
  );
}

const trendConfig = {
  started: { label: "Projects started", color: "var(--ongoing)" },
  participants: { label: "Participants trained", color: "var(--spent)" },
} satisfies ChartConfig;

/**
 * Two small charts on the same month axis: projects started, and participants trained.
 * Two measures of different scale get a chart each - never one chart with two y-axes.
 */
export function TrendChart({ projects, range, base = {} }: { projects: Project[]; range?: { from: string; to: string }; base?: ProjectView }) {
  const data = monthlyTrend(projects, range).map((d) => ({ ...d, label: monthLabel(d.month) }));
  if (data.length === 0) return <div className="flex h-56 items-center justify-center text-sm text-muted-foreground">No projects started in this period.</div>;
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <MonthBars data={data} dataKey="started" title="Projects started" base={base} />
      <MonthBars data={data} dataKey="participants" title="Participants trained" base={base} />
    </div>
  );
}

function MonthBars({ data, dataKey, title, base }: { base: ProjectView; data: { month: string; label: string; started: number; participants: number }[]; dataKey: "started" | "participants"; title: string }) {
  const navigate = useNavigate();
  const total = data.reduce((a, d) => a + d[dataKey], 0);
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between gap-2 text-xs">
        <span className="flex items-center gap-1.5 font-medium text-foreground">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: trendConfig[dataKey].color }} />
          {title}
        </span>
        <span className="tabular-nums text-muted-foreground">{total.toLocaleString("en-IN")} in total</span>
      </div>
      <ChartContainer config={trendConfig} className="aspect-auto h-52 w-full">
        <BarChart data={data} margin={{ left: 0, right: 4, top: 4 }}>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: "var(--input)" }} interval="preserveStartEnd" minTickGap={12} />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={36} />
          <ChartTooltip cursor={{ fill: "var(--muted)" }} content={<ChartTooltipContent />} />
          <Bar dataKey={dataKey} fill={`var(--color-${dataKey})`} radius={[4, 4, 0, 0]} maxBarSize={22} className="cursor-pointer" onClick={(d: { payload?: { month: string } }) => d.payload && navigate({ to: "/app/projects", search: { ...base, sm: d.payload.month, show: dataKey === "participants" ? "trained" : undefined } })} />
        </BarChart>
      </ChartContainer>
    </div>
  );
}

/** The projects that matter most by money: the costliest, or those with the most still to come in. */
export function TopProjects({ projects, verticals, base = {}, n = 7 }: { projects: Project[]; verticals: Vertical[]; base?: ProjectView; n?: number }) {
  const [by, setBy] = useState<"cost" | "due">("cost");
  const amount = (p: Project) => (by === "cost" ? Number(p.total_cost) : yetToReceive(p));
  const all = projects.filter((p) => amount(p) > 0).sort((a, b) => amount(b) - amount(a));
  const max = all[0] ? amount(all[0]) : 1;
  const sum = (ps: Project[]) => ps.reduce((a, p) => a + amount(p), 0);
  const vName = (id: string) => verticals.find((v) => v.id === id)?.name ?? "—";
  return (
    <Panel title="Largest projects" hint={all.length > 5 ? `₹ Crores. The top 5 hold ${pct(sum(all.slice(0, 5)), sum(all))}%.` : "₹ Crores."} className="min-w-0" action={<Toggle options={[["cost", "By cost"], ["due", "Yet to receive"]] as const} value={by} onChange={setBy} label="Rank by" />}>
      {all.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">{by === "cost" ? "No project costs recorded in this view." : "Nothing is waiting to be received."}</p>}
      <ol key={by} className="space-y-1">
        {all.slice(0, n).map((p) => (
          <li key={p.id}>
            <Link to="/app/projects/$id" params={{ id: p.id }} title={`${p.name} · ${vName(p.vertical_id)} · ${pct(Number(p.amount_received), Number(p.total_cost))}% received`} className="group block rounded-lg px-2 py-1.5 transition duration-200 hover:bg-accent active:scale-[0.99]">
              <div className="flex items-baseline gap-3 text-sm">
                <span className="min-w-0 flex-1 truncate group-hover:text-primary">{p.name}</span>
                <span className="shrink-0 font-semibold tabular-nums">{inCrores(amount(p))}</span>
              </div>
              <div className="grow-x mt-1.5 flex h-2 overflow-hidden rounded-full bg-due" style={{ width: `${Math.max(2, (amount(p) / max) * 100)}%` }}>
                {by === "cost" && <div className="bg-received" style={{ width: `${Math.min(100, pct(Number(p.amount_received), Number(p.total_cost)))}%` }} />}
              </div>
            </Link>
          </li>
        ))}
      </ol>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-2 text-xs text-muted-foreground">
        <span className="flex gap-4">{by === "cost" && <Key color="bg-received">Received</Key>}<Key color="bg-due">Yet to receive</Key></span>
        {all.length > n && <SeeAll view={{ ...base, show: by === "cost" ? "costed" : "due" }} n={all.length} />}
      </div>
    </Panel>
  );
}

export const Key = ({ color, children }: { color: string; children: React.ReactNode }) => <span className="flex items-center gap-1.5"><span className={`h-2 w-2 rounded-full ${color}`} />{children}</span>;

const SeeAll = ({ view, n }: { view: ProjectView; n: number }) => <Drill view={view} hover="hover:underline" className="group !inline-flex items-center gap-1 text-xs font-medium text-brand">See all {n}<ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" /></Drill>;

export function RecentActivity({ projects, verticals, n = 6 }: { projects: Project[]; verticals: Vertical[]; n?: number }) {
  const recent = [...projects].sort((a, b) => b.updated_at.localeCompare(a.updated_at)).slice(0, n);
  const vName = (id: string) => verticals.find((v) => v.id === id)?.name ?? "—";
  if (recent.length === 0) return <p className="py-8 text-center text-sm text-muted-foreground">No activity in this view.</p>;
  return (
    <ul className="space-y-1">
      {recent.map((p) => (
        <li key={p.id} className="-mx-2 flex gap-3 rounded-lg px-2 py-1 transition-colors hover:bg-accent">
          <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: verticalStyle({ id: p.vertical_id, name: vName(p.vertical_id) }, verticals).color }} />
          <div className="min-w-0 text-sm">
            <Link to="/app/projects/$id" params={{ id: p.id }} className="block truncate font-medium hover:text-primary hover:underline">{p.name}</Link>
            <div className="text-xs text-muted-foreground">
              {ago(p.updated_at)}{p.updated_by_name ? ` · ${p.updated_by_name}` : ""} · {vName(p.vertical_id)}
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** "3 days ago" style, falling back to the date after a month. */
function ago(isoTime: string) {
  const days = Math.floor((Date.now() - new Date(isoTime).getTime()) / 86_400_000);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 30) return `${days} days ago`;
  return fmtDate(isoTime);
}

export function Panel({ id, title, hint, info, action, className = "", children }: { id?: string; title: string; hint?: string; /** Explanation behind a small “i”. */ info?: string; action?: React.ReactNode; className?: string; children: React.ReactNode }) {
  return (
    <section id={id} className={`scroll-mt-32 rounded-2xl border bg-card p-5 shadow-sm transition-shadow duration-200 hover:shadow-md ${className}`}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-1.5 font-serif text-lg font-semibold leading-snug">
            {title}
            {info && (
              <span tabIndex={0} className="no-print group relative inline-flex font-sans text-muted-foreground outline-none hover:text-brand focus:text-brand" aria-label={info}>
                <Info className="h-4 w-4" />
                <span role="tooltip" className="pointer-events-none absolute -right-2 top-6 z-20 hidden w-60 rounded-lg sm:left-1/2 sm:right-auto sm:-translate-x-1/2 bg-primary px-3 py-2 text-xs font-normal leading-relaxed text-primary-foreground shadow-lg group-hover:block group-focus:block">{info}</span>
              </span>
            )}
          </h3>
          {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Ranked rows with a share bar; each opens its projects. */
function RankedList({ rows, empty }: { rows: { key: string; label: string; sub: string; value: number; display: string; view: ProjectView }[]; empty: string }) {
  if (rows.length === 0) return <p className="rounded-lg border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">{empty}</p>;
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <ol className="space-y-1">
      {rows.map((r) => (
        <li key={r.key}>
          <Drill view={r.view} on={r.value > 0} className="px-2 py-1.5 active:scale-[0.99]">
            <div className="flex items-baseline gap-2 text-sm">
              <span className="min-w-0 truncate font-medium" title={r.label}>{r.label}</span>
              <span className="ml-auto shrink-0 text-[11px] text-muted-foreground">{r.sub}</span>
              <span className="min-w-6 shrink-0 text-right font-semibold tabular-nums">{r.display}</span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted"><div className="grow-x h-full rounded-full bg-brand" style={{ width: r.value ? `${Math.max(3, (r.value / max) * 100)}%` : 0 }} /></div>
          </Drill>
        </li>
      ))}
    </ol>
  );
}

/** Clients by total project cost, with project counts. */
export function ClientsPanel({ projects, base = {}, n = 6 }: { projects: Project[]; base?: ProjectView; n?: number }) {
  const total = projects.reduce((a, p) => a + Number(p.total_cost), 0);
  const rows = distinctClients(projects)
    .map((name) => {
      const ps = projects.filter((p) => clientKey(p.client_name) === clientKey(name));
      const cost = ps.reduce((a, p) => a + Number(p.total_cost), 0);
      return { key: name, label: name, view: { ...base, c: name }, value: cost || ps.length, display: cost ? inrCompact(cost) : `${ps.length}`, sub: `${ps.length} project${ps.length === 1 ? "" : "s"}${cost ? ` · ${pct(cost, total) || "<1"}% of cost` : " · no cost recorded"}` };
    })
    .sort((a, b) => b.value - a.value)
    .slice(0, n);
  const missing = projects.filter((p) => !p.client_name?.trim()).length;
  return (
    <>
      <RankedList rows={rows} empty="No client recorded yet. Add it under Client / Department when editing a project." />
      {missing > 0 && rows.length > 0 && <p className="mt-3 text-[11px] text-muted-foreground">{missing} project{missing === 1 ? " has" : "s have"} no client recorded.</p>}
    </>
  );
}

/** Partner vendors by the total cost of the projects they work on, with the total work order value where given. */
export function VendorsPanel({ projects, base = {}, n = 6 }: { projects: Project[]; base?: ProjectView; n?: number }) {
  const m = new Map<string, { label: string; projects: Set<string>; cost: number; amount: number }>();
  for (const p of projects)
    for (const v of p.partner_vendors ?? []) {
      const k = clientKey(v.name);
      const row = m.get(k) ?? { label: v.name.trim(), projects: new Set<string>(), cost: 0, amount: 0 };
      if (!row.projects.has(p.id)) row.cost += Number(p.total_cost);
      row.projects.add(p.id);
      row.amount += v.amount ?? 0;
      m.set(k, row);
    }
  const rows = [...m.entries()]
    .map(([key, r]) => ({ key, label: r.label, view: { ...base, vendor: r.label }, value: r.cost || r.projects.size, display: r.cost ? inrCompact(r.cost) : `${r.projects.size}`, sub: `${r.projects.size} project${r.projects.size === 1 ? "" : "s"}${r.amount ? ` · work orders ${inrCompact(r.amount)}` : ""}` }))
    .sort((a, b) => b.value - a.value || a.label.localeCompare(b.label))
    .slice(0, n);
  return <RankedList rows={rows} empty="No partner vendors recorded yet. Add them in the Financials step when editing a project." />;
}

/** How the projects spread across cost bands, costliest band first. */
export function SizePanel({ projects, verticals, base = {} }: { projects: Project[]; verticals: Vertical[]; base?: ProjectView }) {
  if (!projects.length) return <p className="py-8 text-center text-sm text-muted-foreground">No projects in this view.</p>;
  const items = SIZE_BANDS.map((b) => {
    const ps = applyView(projects, { show: b.key }, verticals);
    const cost = ps.reduce((a, p) => a + Number(p.total_cost), 0);
    return { key: b.key, label: b.label, sub: cost ? inrCompact(cost) : "", view: { ...base, show: b.key }, value: ps.length, display: `${ps.length}`, color: b.key === "size-0" ? "color-mix(in oklch, var(--muted-foreground) 45%, transparent)" : "var(--brand)", title: `${b.label}: ${ps.length} project${ps.length === 1 ? "" : "s"}` };
  }).filter((i) => i.value > 0 || i.key !== "size-0");
  return <Columns items={items} label="Number of projects in each cost range" />;
}

/** The projects with the most money still to come in. */
export function PendingPanel({ projects, verticals, base = {}, n = 5 }: { projects: Project[]; verticals: Vertical[]; base?: ProjectView; n?: number }) {
  const all = projects.filter((p) => yetToReceive(p) > 0).sort((a, b) => yetToReceive(b) - yetToReceive(a));
  if (!all.length) return <p className="py-8 text-center text-sm text-muted-foreground">Nothing is waiting to be received.</p>;
  return (
    <>
      <ol className="space-y-1">
        {all.slice(0, n).map((p) => (
          <li key={p.id}>
            <Link to="/app/projects/$id" params={{ id: p.id }} className="block rounded-lg px-2 py-1.5 transition duration-200 hover:bg-accent active:scale-[0.99]">
              <div className="flex items-baseline gap-3 text-sm">
                <span className="line-clamp-2 min-w-0 flex-1 font-medium">{p.name}</span>
                <span className="shrink-0 font-semibold tabular-nums" title={inr(yetToReceive(p))}>{inrCompact(yetToReceive(p))}</span>
              </div>
              <div className="text-[11px] text-muted-foreground">{verticals.find((v) => v.id === p.vertical_id)?.name ?? "—"} · {p.status}</div>
            </Link>
          </li>
        ))}
      </ol>
      {all.length > n && <Drill view={{ ...base, show: "due" }} hover="hover:underline" className="mt-2 px-1 text-xs font-medium text-brand">See all {all.length} projects</Drill>}
    </>
  );
}

/** Project cost split by how much of it has come in. */
export function PaymentPanel({ projects, verticals, base = {} }: { projects: Project[]; verticals: Vertical[]; base?: ProjectView }) {
  const groups = [["paid-full", "All received", "var(--received)"], ["paid-part", "Part received", "var(--due)"], ["unpaid", "Nothing yet", "var(--alert)"]] as const;
  const items = groups.map(([show, label, color]) => {
    const ps = applyView(projects, { show }, verticals);
    const cost = ps.reduce((a, p) => a + Number(p.total_cost), 0);
    return { key: show, label, sub: `${ps.length} project${ps.length === 1 ? "" : "s"}`, view: { ...base, show }, value: cost, display: cost ? inCrores(cost) : "—", color, title: `${label}: ${inrCompact(cost)}, ${ps.length} project${ps.length === 1 ? "" : "s"}` };
  });
  return (
    <Panel title="Has the money come in?" hint="₹ Crores of project cost." className="min-w-0">
      {items.some((i) => i.value > 0) ? <Columns items={items} height="h-64" label="Project cost by payment received" /> : <p className="py-8 text-center text-sm text-muted-foreground">No project costs recorded in this view.</p>}
    </Panel>
  );
}

/** Whether ongoing work keeps pace with its dates: four groups, and the costliest projects running late. */
export function SchedulePanel({ projects, verticals, base = {}, n = 4 }: { projects: Project[]; verticals: Vertical[]; base?: ProjectView; n?: number }) {
  const navigate = useNavigate();
  const s = schedule(projects, verticals);
  const slices = [
    { key: "overdue", label: "Past due date", value: s.overdue.length, color: "var(--alert)" },
    { key: "behind", label: "Behind", value: s.behind.length, color: "color-mix(in oklch, var(--alert) 50%, white)" },
    { key: "on-track", label: "On schedule", value: s.onTrack.length, color: "var(--ongoing)" },
    { key: "no-schedule", label: "Not known", value: s.unknown.length, color: "#c3cad5" },
  ];
  const late = [...s.overdue, ...s.behind].sort((a, b) => Number(b.total_cost) - Number(a.total_cost));
  return (
    <Panel title="Is ongoing work on schedule?" info="Behind: the time used is 20 points or more ahead of the work done. Not known: dates are missing, or progress does not apply." className="min-w-0">
      <Donut counts size={168} slices={slices} center={String(slices.reduce((a, x) => a + x.value, 0))} centerLabel="ongoing" onSelect={(show) => navigate({ to: "/app/projects", search: { ...base, show } })} />
      {late.length > 0 && (
        <div className="mt-5 border-t pt-4">
          <div className="mb-1 flex flex-wrap justify-between gap-3 px-2 text-xs text-muted-foreground"><span>Costliest running late</span><span className="flex gap-4"><Key color="bg-ongoing">Work done</Key><span className="flex items-center gap-1.5"><span className="h-3 w-0.5 bg-alert" />Time used</span></span></div>
          <ul>
            {late.slice(0, n).map((p) => {
              const used = timeUsed(p);
              const done = Number(p.physical_progress);
              return (
                <li key={p.id}>
                  <Link to="/app/projects/$id" params={{ id: p.id }} title={`${p.name}: ${done}% of the work done${used === null ? "" : `, ${used}% of the time used`}`} className="block rounded-lg px-2 py-1.5 transition duration-200 hover:bg-accent active:scale-[0.99]">
                    <div className="flex items-baseline gap-3 text-sm"><span className="min-w-0 flex-1 truncate">{p.name}</span><span className="font-semibold tabular-nums">{done}%</span></div>
                    <div className="relative mb-1 mt-1.5 h-2 rounded-full bg-muted">
                      <div className="grow-x h-full rounded-full bg-ongoing" style={{ width: `${done}%` }} />
                      {used !== null && <div className="absolute -inset-y-1 w-0.5 bg-alert" style={{ left: `min(${used}%, calc(100% - 2px))` }} />}
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
          {late.length > n && <div className="mt-2 px-2"><SeeAll view={{ ...base, show: "late" }} n={late.length} /></div>}
        </div>
      )}
    </Panel>
  );
}

/** Ongoing projects due in the next 90 days, soonest first, with how far along they are. */
export function DeadlinesPanel({ projects, verticals, attention, base = {}, n = 7 }: { projects: Project[]; verticals: Vertical[]; attention: Attention; base?: ProjectView; n?: number }) {
  const measured = new Set(measuredProgress(projects, verticals));
  const list = attention.dueSoon;
  // Whole days from today's date to the due date, both taken as UTC midnights.
  const today = Date.parse(new Date().toISOString().slice(0, 10));
  const daysLeft = (p: Project) => Math.round((Date.parse(dueDate(p)!) - today) / 86_400_000);
  const inDays = (d: number) => (d === 0 ? "Today" : d === 1 ? "Tomorrow" : `In ${d} days`);
  const part = (p: Project, o: Intl.DateTimeFormatOptions) => new Date(`${dueDate(p)}T00:00:00`).toLocaleDateString("en-IN", o);
  return (
    <Panel title="Finishing in the next 90 days" className="min-w-0">
      {list.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">No ongoing project is due in the next 90 days.</p>
      ) : (
        <ul className="space-y-1">
          {list.slice(0, n).map((p) => (
            <li key={p.id}>
              <Link to="/app/projects/$id" params={{ id: p.id }} title={`${p.name} · due ${fmtDate(dueDate(p))}`} className="group flex items-center gap-3 rounded-xl p-2 transition duration-200 hover:bg-accent active:scale-[0.99]">
                <span className="w-12 shrink-0 overflow-hidden rounded-lg border bg-card text-center transition-colors group-hover:border-brand/50">
                  <span className="block bg-brand/10 text-[10px] font-semibold uppercase leading-4 text-brand">{part(p, { month: "short" })}</span>
                  <span className="block font-serif text-lg font-semibold leading-6 tabular-nums">{part(p, { day: "numeric" })}</span>
                </span>
                <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{p.name}</span><span className="block text-xs text-muted-foreground">{inDays(daysLeft(p))}</span></span>
                {measured.has(p) && <Ring value={Number(p.physical_progress)} color="var(--ongoing)" size={42} width={10}><span className="text-[10px]">{Number(p.physical_progress)}%</span></Ring>}
              </Link>
            </li>
          ))}
        </ul>
      )}
      {list.length > n && <div className="mt-2 px-2"><SeeAll view={{ ...base, show: "due-soon" }} n={list.length} /></div>}
    </Panel>
  );
}
