// The headline figures at the top of the dashboard and of each vertical's page.
import { Banknote, CircleCheckBig, FolderKanban, Gauge, IndianRupee, Users, Wallet, type LucideIcon } from "lucide-react";
import { inr, inrCompact, pct, totals, yetToReceive, type Project, type Vertical } from "@/lib/data";
import type { ProjectView } from "@/lib/drill";
import { averageProgress, byFinancialYear, duesOnCompleted } from "@/lib/insights";
import { CountUp, Ring } from "./charts";
import { Drill } from "./drill";

/** The main figure is a link over the whole card; links inside `children` sit above it. */
function Tile({ icon: Icon, tone, label, value, view, on, title, side, children }: { icon: LucideIcon; tone: string; label: string; value: React.ReactNode; view: ProjectView; on: boolean; title?: string; side?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <section className={`relative flex flex-col rounded-2xl border bg-card p-5 shadow-sm ${on ? "lift group" : ""}`}>
      <div className="flex h-14 items-start justify-between gap-3">
        <h2 className="flex items-center gap-2 font-sans text-sm font-medium text-muted-foreground">
          <span className={`flex h-8 w-8 items-center justify-center rounded-lg transition-transform duration-200 group-hover:scale-110 ${tone}`}><Icon className="h-4 w-4" /></span>{label}
        </h2>
        {side}
      </div>
      <Drill view={view} on={on} label={title} hover="" className="mt-1 self-start whitespace-nowrap font-serif text-[2rem] font-semibold leading-none text-primary after:absolute after:inset-0 after:rounded-2xl">{value}</Drill>
      {children && <div className="mt-auto pt-4">{children}</div>}
    </section>
  );
}

const Part = ({ dot, label, value, view, on }: { dot: string; label: string; value: string; view: ProjectView; on: boolean }) => (
  <Drill view={view} on={on} className="relative z-10 -mx-1.5 px-1.5 py-1">
    <div className="flex items-center gap-1.5 text-xs text-muted-foreground"><span className={`h-2 w-2 shrink-0 rounded-full ${dot}`} />{label}</div>
    <div className="whitespace-nowrap text-sm font-semibold tabular-nums">{value}</div>
  </Drill>
);

function Slim({ icon: Icon, tone, label, value, sub, view, on }: { icon: LucideIcon; tone: string; label: string; value: string; sub: string; view: ProjectView; on: boolean }) {
  return (
    <Drill view={view} on={on} hover="" className={`!flex items-center gap-3 !rounded-2xl border bg-card px-5 py-3.5 shadow-sm ${on ? "lift group" : ""}`}>
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-transform duration-200 group-hover:scale-110 ${tone}`}><Icon className="h-4 w-4" /></span>
      <span className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-3">
        <span><span className="block whitespace-nowrap text-sm">{label}</span><span className="block whitespace-nowrap text-xs text-muted-foreground">{sub}</span></span>
        <span className="whitespace-nowrap font-serif text-xl font-semibold tabular-nums text-primary">{value}</span>
      </span>
    </Drill>
  );
}

export function Headline({ projects, verticals, base = {} }: { projects: Project[]; verticals: Vertical[]; base?: ProjectView }) {
  const t = totals(projects);
  const completed = projects.filter((p) => p.status === "Completed");
  const delivered = completed.reduce((a, p) => a + Number(p.total_cost), 0);
  const dues = duesOnCompleted(projects);
  const progress = averageProgress(projects, verticals);
  const owed = dues.reduce((a, p) => a + yetToReceive(p), 0);
  const years = byFinancialYear(projects).filter((y) => y.participants > 0);
  const trained = projects.reduce((a, p) => a + (p.participants ?? 0), 0);
  const most = Math.max(...years.map((y) => y.participants), 1);
  const many = (n: number) => `${n} project${n === 1 ? "" : "s"}`;
  const received = pct(t.received, t.cost);
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-4">
        <Tile icon={FolderKanban} tone="bg-ongoing/10 text-ongoing" label="Projects" value={<CountUp value={t.count} />} view={base} on={t.count > 0} side={<Ring value={pct(t.completed, t.count)} color="var(--completed)" size={60}><span className="text-[0.8125rem]">{pct(t.completed, t.count)}%</span></Ring>}>
          <div className="grid grid-cols-2 gap-3">
            <Part dot="bg-ongoing" label="Ongoing" value={String(t.ongoing)} view={{ ...base, status: "Ongoing" }} on={t.ongoing > 0} />
            <Part dot="bg-completed" label="Completed" value={String(t.completed)} view={{ ...base, status: "Completed" }} on={t.completed > 0} />
          </div>
        </Tile>
        <Tile icon={IndianRupee} tone="bg-received/10 text-received" label="Total cost" title={`${inr(t.cost)}: see the projects`} value={<CountUp value={t.cost} format={inrCompact} />} view={{ ...base, show: "costed" }} on={t.cost > 0} side={<Ring value={received} color="var(--received)" track="var(--due)" size={60}><span className="text-[0.8125rem]">{received}%</span></Ring>}>
          <div className="grid grid-cols-2 gap-3">
            <Part dot="bg-received" label="Received" value={inrCompact(t.received)} view={{ ...base, show: "received" }} on={t.received > 0} />
            <Part dot="bg-due" label="Yet to receive" value={inrCompact(t.pending)} view={{ ...base, show: "due" }} on={t.pending > 0} />
          </div>
        </Tile>
        <Tile icon={Gauge} tone="bg-brand/10 text-brand" label="Work done" value={progress.percent === null ? "—" : <CountUp value={progress.percent} format={(n) => `${Math.round(n)}%`} />} view={{ ...base, show: "progress" }} on={progress.projects > 0}>
          <div className="h-2.5 overflow-hidden rounded-full bg-muted"><div className="grow-x h-full rounded-full bg-ongoing" style={{ width: `${progress.percent ?? 0}%` }} /></div>
          <p className="mt-2 text-xs text-muted-foreground">Average of {many(progress.projects).replace("project", "ongoing project")}</p>
        </Tile>
        <Tile icon={Users} tone="bg-spent/10 text-spent" label="People trained" value={<CountUp value={trained} />} view={{ ...base, show: "trained" }} on={trained > 0}>
          {years.length > 0 && (
            <div className="flex h-11 items-end gap-1" aria-hidden>
              {years.map((y) => <div key={y.fy} title={`${y.fy}: ${y.participants.toLocaleString("en-IN")}`} className="grow-y relative z-10 min-h-1 max-w-16 flex-1 rounded-t bg-spent/35 transition-colors hover:bg-spent" style={{ height: `${(y.participants / most) * 100}%` }} />)}
            </div>
          )}
        </Tile>
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Slim icon={CircleCheckBig} tone="bg-completed/10 text-completed" label="Completed work" value={inrCompact(delivered)} sub={`${many(completed.length)} delivered`} view={{ ...base, status: "Completed" }} on={completed.length > 0} />
        <Slim icon={Banknote} tone="bg-brand/10 text-brand" label="Due on completed work" value={inrCompact(owed)} sub={`from ${many(dues.length)}`} view={{ ...base, show: "payment-due" }} on={owed > 0} />
        <Slim icon={Wallet} tone="bg-spent/10 text-spent" label="Expenditure" value={inrCompact(t.expenditure)} sub={t.cost ? `${t.expenditure > 0 && pct(t.expenditure, t.cost) === 0 ? "<1" : pct(t.expenditure, t.cost)}% of total cost` : "recorded so far"} view={{ ...base, show: "spent" }} on={t.expenditure > 0} />
      </div>
    </div>
  );
}
