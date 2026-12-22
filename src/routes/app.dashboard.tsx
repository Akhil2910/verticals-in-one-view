import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { ChevronDown, FileText } from "lucide-react";
import { Stats } from "@/components/projects";
import { YearOnYear } from "@/components/analytics";
import { CostByVertical } from "@/components/dashboard-charts";
import { FilterBar } from "@/components/dashboard-filters";
import { ClientsPanel, DeadlinesPanel, InsightStrip, Panel, PaymentPanel, RecentActivity, SchedulePanel, SizePanel, TopProjects, TrendChart, VendorsPanel } from "@/components/insights";
import { RoomToday } from "@/components/room-today";
import { VerticalPerformance } from "@/components/vertical-performance";
import { Button } from "@/components/ui/button";
import { projectsQuery, verticalsQuery } from "@/lib/data";
import { applyFilters, parseFilters, period, periodLabel, type DashboardFilters } from "@/lib/filters";
import { attention as findAttention, distinctClients, financialYears } from "@/lib/insights";

export const Route = createFileRoute("/app/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard · Program Monitoring Center" }] }),
  validateSearch: (search: Record<string, unknown>): DashboardFilters => parseFilters(search),
  beforeLoad: ({ context }) => {
    if (context.me.role === "vertical_head") throw redirect({ to: "/app/vertical" });
  },
  loader: ({ context }) =>
    Promise.all([context.queryClient.ensureQueryData(projectsQuery), context.queryClient.ensureQueryData(verticalsQuery)]),
  component: Dashboard,
});

function Dashboard() {
  const { data: all } = useSuspenseQuery(projectsQuery);
  const { data: verticals } = useSuspenseQuery(verticalsQuery);
  const filters = Route.useSearch();
  const navigate = Route.useNavigate();
  const setFilters = (patch: Partial<DashboardFilters>) => navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true });

  const projects = useMemo(() => applyFilters(all, filters), [all, filters]);
  const statusCounts = useMemo(() => applyFilters(all, filters, { ignoreStatus: true }), [all, filters]);
  const years = useMemo(() => financialYears(all), [all]);
  const clients = useMemo(() => distinctClients(all), [all]);
  const attention = useMemo(() => findAttention(projects), [projects]);
  const severalVerticals = new Set(projects.filter((p) => Number(p.total_cost) > 0).map((p) => p.vertical_id)).size > 1;
  const range = period(filters);
  const shownVerticals = filters.v ? verticals.filter((v) => v.id === filters.v) : verticals;
  const scope = [filters.v ? (verticals.find((v) => v.id === filters.v)?.name ?? "One vertical") : "All verticals", filters.c].filter(Boolean).join(" · ");
  const [more, setMore] = useState(false);
  const label = periodLabel(filters);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-3">
          <h1 className="text-2xl font-bold leading-tight">Institute overview</h1>
          <p className="text-sm text-muted-foreground">{scope}{label !== "All time" && <> · running during <span className="font-semibold text-foreground">{label}</span></>}</p>
        </div>
        <div className="no-print flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm">
            <Link to="/app/report" search={{ v: filters.v, status: filters.status }}><FileText className="h-4 w-4" />Report for this view</Link>
          </Button>
        </div>
      </div>

      <FilterBar filters={filters} verticals={verticals} clients={clients} years={years} counts={statusCounts} onChange={setFilters} />
      <RoomToday quiet />

      <section className="space-y-3" aria-label="Headline figures">
        <div className="grid grid-cols-1 gap-3 xl:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)]">
          <Stats projects={projects} base={filters} />
          <InsightStrip projects={projects} verticals={verticals} attention={attention} base={filters} />
        </div>
        <div className={`grid grid-cols-1 gap-3 md:grid-cols-2 ${severalVerticals ? "xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1.3fr)_minmax(0,0.85fr)]" : ""}`}>
          {severalVerticals && <CostByVertical projects={projects} verticals={verticals} base={filters} />}
          <YearOnYear projects={projects} base={filters} className={`min-w-0 ${severalVerticals ? "md:order-last md:col-span-2 xl:order-none xl:col-span-1" : ""}`} />
          <PaymentPanel projects={projects} verticals={verticals} base={filters} />
        </div>
      </section>

      <div className="grid grid-cols-1 items-start gap-3 xl:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)]">
        <VerticalPerformance projects={projects} verticals={shownVerticals} styleFrom={verticals} base={filters} />
        <TopProjects projects={projects} verticals={verticals} base={filters} />
      </div>

      {projects.some((p) => p.status === "Ongoing") && (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          <SchedulePanel projects={projects} verticals={verticals} base={filters} />
          <DeadlinesPanel projects={projects} verticals={verticals} attention={attention} base={filters} />
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <Panel title="Projects by cost" hint="Number of projects in each cost range."><SizePanel projects={projects} verticals={verticals} base={filters} /></Panel>
        <Panel title="Top clients" hint="By total project cost."><ClientsPanel projects={projects} base={filters} /></Panel>
      </div>

      {/* Supporting detail stays out of the way until someone asks for it. */}
      <section className="no-print space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="outline" size="sm" onClick={() => setMore((m) => !m)} aria-expanded={more} aria-controls="more-analysis">
            <ChevronDown className={`h-4 w-4 transition ${more ? "rotate-180" : ""}`} />{more ? "Hide detailed analysis" : "Show detailed analysis"}
          </Button>
          {!more && <p className="text-xs text-muted-foreground">Monthly activity, partner vendors and recent updates.</p>}
        </div>
        {more && (
          <div id="more-analysis" className="space-y-3">
            <Panel title="Activity by month" hint={range.from ? `Projects started during ${label}.` : "By month of commencement."}>
              <TrendChart projects={projects} range={range} base={filters} />
            </Panel>
            <div className="grid gap-3 lg:grid-cols-2">
              <Panel title="Partner vendors" hint="By total cost of their projects."><VendorsPanel projects={projects} base={filters} /></Panel>
              <Panel title="Recent updates" hint="Latest changes by vertical heads."><RecentActivity projects={projects} verticals={verticals} /></Panel>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
