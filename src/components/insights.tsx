import { Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { CalendarClock, Gauge, IndianRupee, Users, type LucideIcon } from "lucide-react";
import { verticalStyle } from "@/lib/vertical-style";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { fmtDate, inCrores, inr, inrCompact, pct, yetToReceive, type Project, type Vertical } from "@/lib/data";
import { SIZE_BANDS, applyView, type ProjectView } from "@/lib/drill";
import { averageProgress, clientKey, distinctClients, dueDate, measuredProgress, monthLabel, monthlyTrend, schedule, timeUsed, totalParticipants, type Attention } from "@/lib/insights";
import { Columns } from "./columns";
import { Drill } from "./drill";

/** A small row of choices for what a panel shows. */
export function Toggle<T extends string>({ options, value, onChange, label }: { options: readonly (readonly [T, string])[]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <div className="no-print flex rounded-md bg-muted p-0.5 text-xs" role="group" aria-label={label}>
      {options.map(([k, l]) => (
        <button key={k} type="button" aria-pressed={value === k} onClick={() => onChange(k)} className={`rounded px-2 py-1 font-medium transition ${value === k ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>{l}</button>
      ))}
    </div>
  );
}

/** Second row of headline figures: the ones the summary panel doesn't cover. */
export function InsightStrip({ projects, verticals, attention, base = {} }: { projects: Project[]; verticals: Vertical[]; attention: Attention; base?: ProjectView }) {
  const progress = averageProgress(projects, verticals);
  const dueOnDone = attention.duesOnCompleted.reduce((a, p) => a + yetToReceive(p), 0);
  const many = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
  const trained = totalParticipants(projects);
  const items: [string, string, string, LucideIcon, string, string, boolean][] = [
    ["People trained", trained.toLocaleString("en-IN"), "in training programmes", Users, "bg-spent/10 text-spent", "trained", trained > 0],
    ["Average progress", progress.percent === null ? "—" : `${progress.percent}%`, `of ${many(progress.projects, "ongoing project")}`, Gauge, "bg-ongoing/10 text-ongoing", "progress", progress.projects > 0],
    ["Past the due date", String(attention.overdue.length), attention.dueSoon.length ? `${attention.dueSoon.length} more due in 90 days` : "none due in the next 90 days", CalendarClock, "bg-alert/10 text-[#b5481c]", "overdue", attention.overdue.length > 0],
    ["Due on completed work", inrCompact(dueOnDone), `from ${many(attention.duesOnCompleted.length, "project")}`, IndianRupee, "bg-due/15 text-[#0b7a8e]", "payment-due", dueOnDone > 0],
  ];
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-2">
      {items.map(([k, v, sub, Icon, tone, show, on]) => (
        <Drill key={k} view={{ ...base, show }} on={on} hover="hover:border-brand/50 hover:shadow-md" className="!flex items-center gap-2.5 !rounded-xl border bg-card px-3 py-2.5 shadow-sm">
          <span className={`hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg 2xl:flex ${tone}`}><Icon className="h-4 w-4" /></span>
          <div className="min-w-0">
            <div className="text-xs text-muted-foreground">{k}</div>
            <div className="whitespace-nowrap font-serif text-xl font-semibold leading-tight tabular-nums text-foreground xl:text-[17px] 2xl:text-xl">{v}</div>
            <div className="text-[11px] leading-tight text-muted-foreground">{sub}</div>
          </div>
        </Drill>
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
  const sum = (ps: Project[]) => ps.reduce((a, p) => a + amount(p), 0);
  const vName = (id: string) => verticals.find((v) => v.id === id)?.name ?? "—";
  return (
    <section className="rounded-xl border bg-card p-3 shadow-sm">
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 px-1">
        <h3 className="font-serif text-base font-semibold">Largest projects</h3>
        <Toggle options={[["cost", "By cost"], ["due", "Yet to receive"]] as const} value={by} onChange={setBy} label="Rank by" />
      </div>
      {all.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">{by === "cost" ? "No project costs recorded in this view." : "Nothing is waiting to be received."}</p>}
      <ol>
        {all.slice(0, n).map((p) => (
          <li key={p.id}>
            <Link to="/app/projects/$id" params={{ id: p.id }} title={p.name} className="block rounded-lg px-1 py-1 transition-colors hover:bg-muted/50">
              <div className="flex items-baseline gap-3 text-sm">
                <span className="min-w-0 flex-1 truncate font-medium">{p.name}</span>
                <span className="shrink-0 font-semibold tabular-nums" title={inr(amount(p))}>{inrCompact(amount(p))}</span>
              </div>
              <div className="flex justify-between gap-3 text-[11px] leading-tight text-muted-foreground">
                <span className="truncate">{vName(p.vertical_id)}</span><span className="shrink-0">{pct(Number(p.amount_received), Number(p.total_cost))}% received</span>
              </div>
            </Link>
          </li>
        ))}
      </ol>
      {all.length > 5 && (
        <div className="mt-1.5 border-t px-1 pt-2 text-xs">
          <div className="mb-1 flex justify-between gap-2"><span className="text-muted-foreground">Share of the 5 largest</span><span className="font-semibold tabular-nums">{pct(sum(all.slice(0, 5)), sum(all))}%</span></div>
          <div className="h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-brand" style={{ width: `${pct(sum(all.slice(0, 5)), sum(all))}%` }} /></div>
        </div>
      )}
      {all.length > n && <Drill view={{ ...base, show: by === "cost" ? "costed" : "due" }} hover="hover:underline" className="mt-1 px-1 text-xs font-medium text-brand">See all {all.length} projects</Drill>}
    </section>
  );
}

export function RecentActivity({ projects, verticals, n = 6 }: { projects: Project[]; verticals: Vertical[]; n?: number }) {
  const recent = [...projects].sort((a, b) => b.updated_at.localeCompare(a.updated_at)).slice(0, n);
  const vName = (id: string) => verticals.find((v) => v.id === id)?.name ?? "—";
  if (recent.length === 0) return <p className="py-8 text-center text-sm text-muted-foreground">No activity in this view.</p>;
  return (
    <ul className="space-y-3">
      {recent.map((p) => (
        <li key={p.id} className="flex gap-3">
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

export function Panel({ id, title, hint, action, className = "", children }: { id?: string; title: string; hint?: string; action?: React.ReactNode; className?: string; children: React.ReactNode }) {
  return (
    <section id={id} className={`scroll-mt-32 rounded-xl border bg-card p-4 shadow-sm ${className}`}>
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-serif text-base font-semibold">{title}</h3>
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
    <ol className="space-y-1.5">
      {rows.map((r) => (
        <li key={r.key}>
          <Drill view={r.view} on={r.value > 0} className="px-1 py-0.5">
            <div className="flex items-baseline gap-2 text-sm">
              <span className="min-w-0 truncate font-medium" title={r.label}>{r.label}</span>
              <span className="ml-auto shrink-0 text-[11px] text-muted-foreground">{r.sub}</span>
              <span className="min-w-6 shrink-0 text-right font-semibold tabular-nums">{r.display}</span>
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-brand" style={{ width: r.value ? `${Math.max(3, (r.value / max) * 100)}%` : 0 }} /></div>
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
    return { key: b.key, label: b.label, sub: cost ? inrCompact(cost) : "", view: { ...base, show: b.key }, value: ps.length, display: `${ps.length}`, color: b.key === "size-0" ? "color-mix(in oklch, var(--muted-foreground) 45%, transparent)" : "var(--brand)", title: `${b.label}: ${ps.length} projects` };
  }).filter((i) => i.value > 0 || i.key !== "size-0");
  return <Columns items={items} height="h-40" label="Number of projects in each cost range" />;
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
            <Link to="/app/projects/$id" params={{ id: p.id }} className="block rounded-lg px-1 py-1.5 transition-colors hover:bg-muted/50">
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
    return { key: show, label, sub: `${ps.length} project${ps.length === 1 ? "" : "s"}`, view: { ...base, show }, value: cost, display: cost ? inCrores(cost) : "—", color, title: `${label}: ${inrCompact(cost)}` };
  });
  return (
    <Panel title="Has the money come in?" hint="Project cost, ₹ Crores." className="min-w-0">
      {items.some((i) => i.value > 0) ? <Columns items={items} label="Project cost by payment received" /> : <p className="py-8 text-center text-sm text-muted-foreground">No project costs recorded in this view.</p>}
    </Panel>
  );
}

/** Whether ongoing work keeps pace with its dates: four groups, and the costliest projects running late. */
export function SchedulePanel({ projects, verticals, base = {}, n = 4 }: { projects: Project[]; verticals: Vertical[]; base?: ProjectView; n?: number }) {
  const s = schedule(projects, verticals);
  const groups = [
    ["Past due date", s.overdue.length, "bg-alert", "overdue"],
    ["Behind", s.behind.length, "bg-alert/45", "behind"],
    ["On schedule", s.onTrack.length, "bg-ongoing", "on-track"],
    ["Not known", s.unknown.length, "bg-muted-foreground/35", "no-schedule"],
  ] as const;
  const late = [...s.overdue, ...s.behind].sort((a, b) => Number(b.total_cost) - Number(a.total_cost));
  return (
    <Panel title="Is ongoing work on schedule?" hint="Behind: time used is 20 points or more ahead of work done. Not known: dates or progress missing." className="min-w-0">
      <div className="flex h-2 gap-0.5 overflow-hidden rounded-full">
        {groups.filter(([, c]) => c > 0).map(([k, c, tone]) => <div key={k} className={tone} style={{ flexGrow: c, flexBasis: 0 }} />)}
      </div>
      <div className="mt-2 grid grid-cols-2 gap-1 sm:grid-cols-4">
        {groups.map(([k, c, tone, show]) => (
          <Drill key={k} view={{ ...base, show }} on={c > 0} className="px-1 py-0.5">
            <div className="flex items-center gap-1.5 whitespace-nowrap text-xs text-muted-foreground"><span className={`h-2 w-2 rounded-full ${tone}`} />{k}</div>
            <div className="text-lg font-semibold leading-tight tabular-nums">{c}</div>
          </Drill>
        ))}
      </div>
      {late.length > 0 && (
        <div className="mt-2 border-t pt-2">
          <div className="flex justify-between gap-3 px-1 text-[11px] text-muted-foreground"><span>Costliest running late</span><span className="flex gap-3"><span className="flex items-center gap-1"><span className="h-1.5 w-3 rounded-full bg-ongoing" />Work done</span><span className="flex items-center gap-1"><span className="h-3 w-0.5 bg-alert" />Time used</span></span></div>
          <ul>
            {late.slice(0, n).map((p) => {
              const used = timeUsed(p);
              return (
                <li key={p.id}>
                  <Link to="/app/projects/$id" params={{ id: p.id }} title={p.name} className="block rounded-lg px-1 py-1 transition-colors hover:bg-muted/50">
                    <div className="flex items-baseline gap-3 text-sm">
                      <span className="min-w-0 flex-1 truncate font-medium">{p.name}</span>
                      <span className="shrink-0 text-[11px] text-muted-foreground"><span className="font-semibold text-foreground">{Number(p.physical_progress)}%</span> done{used !== null && ` · ${used}% of time`}</span>
                    </div>
                    <div className="relative my-1 h-1.5 rounded-full bg-muted">
                      <div className="h-full rounded-full bg-ongoing" style={{ width: `${Number(p.physical_progress)}%` }} />
                      {used !== null && <div className="absolute -inset-y-0.5 w-0.5 bg-alert" style={{ left: `min(${used}%, calc(100% - 2px))` }} />}
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
          {late.length > n && <Drill view={{ ...base, show: "late" }} hover="hover:underline" className="mt-1 px-1 text-xs font-medium text-brand">See all {late.length} projects</Drill>}
        </div>
      )}
    </Panel>
  );
}

/** Ongoing projects due in the next 90 days, soonest first, with how far along they are. */
export function DeadlinesPanel({ projects, verticals, attention, base = {}, n = 6 }: { projects: Project[]; verticals: Vertical[]; attention: Attention; base?: ProjectView; n?: number }) {
  const measured = new Set(measuredProgress(projects, verticals));
  const list = attention.dueSoon;
  // Whole days from today's date to the due date, both taken as UTC midnights.
  const today = Date.parse(new Date().toISOString().slice(0, 10));
  const daysLeft = (p: Project) => Math.round((Date.parse(dueDate(p)!) - today) / 86_400_000);
  const inDays = (d: number) => (d === 0 ? "today" : d === 1 ? "tomorrow" : `in ${d} days`);
  return (
    <Panel title="Finishing in the next 90 days" hint="Ongoing projects, soonest first." className="min-w-0">
      {list.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">No ongoing project is due in the next 90 days.</p>
      ) : (
        <ul>
          {list.slice(0, n).map((p) => (
            <li key={p.id}>
              <Link to="/app/projects/$id" params={{ id: p.id }} title={p.name} className="block rounded-lg px-1 py-1 transition-colors hover:bg-muted/50">
                <div className="flex items-baseline gap-3 text-sm">
                  <span className="min-w-0 flex-1 truncate font-medium">{p.name}</span>
                  <span className="shrink-0 font-semibold tabular-nums">{fmtDate(dueDate(p))}</span>
                </div>
                <div className="flex justify-between gap-3 text-[11px] leading-tight text-muted-foreground">
                  <span className="truncate">{verticals.find((v) => v.id === p.vertical_id)?.name ?? "—"}{measured.has(p) && ` · ${Number(p.physical_progress)}% done`}</span>
                  <span className="shrink-0">{inDays(daysLeft(p))}</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {list.length > n && <Drill view={{ ...base, show: "due-soon" }} hover="hover:underline" className="mt-1 px-1 text-xs font-medium text-brand">See all {list.length} projects</Drill>}
    </Panel>
  );
}
