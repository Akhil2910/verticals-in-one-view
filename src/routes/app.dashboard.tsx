import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { AlertTriangle, CalendarRange, ChevronDown, FileText, Layers, List, Plus, Trophy, type LucideIcon } from "lucide-react";
import { PageHeader, Stats } from "@/components/projects";
import { DataCompleteness, YearOnYear } from "@/components/analytics";
import { FilterBar } from "@/components/dashboard-filters";
import { AttentionPanel, ClientsPanel, InsightStrip, Panel, RecentActivity, TopProjects, TrendChart, VendorsPanel } from "@/components/insights";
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
  const { me } = Route.useRouteContext();
  const navigate = Route.useNavigate();
  const setFilters = (patch: Partial<DashboardFilters>) => navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true });

  const projects = useMemo(() => applyFilters(all, filters), [all, filters]);
  const statusCounts = useMemo(() => applyFilters(all, filters, { ignoreStatus: true }), [all, filters]);
  const years = useMemo(() => financialYears(all), [all]);
  const clients = useMemo(() => distinctClients(all), [all]);
  const attention = useMemo(() => findAttention(projects), [projects]);
  const range = period(filters);
  const shownVerticals = filters.v ? verticals.filter((v) => v.id === filters.v) : verticals;
  const scope = [filters.v ? (verticals.find((v) => v.id === filters.v)?.name ?? "One vertical") : "All verticals", filters.c].filter(Boolean).join(" · ");
  const [more, setMore] = useState(false);
  const label = periodLabel(filters);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow={scope}
        title="Institute overview"
        description={label === "All time" ? "Every project and programme across NIUM, in one view." : <>Activity during <span className="font-semibold text-foreground">{label}</span>: projects running at any point in this period.</>}
      >
        <Button asChild variant="outline" className="h-9">
          <Link to="/app/projects"><List className="h-4 w-4" />All projects</Link>
        </Button>
        <Button asChild variant="outline" className="h-9">
          <Link to="/app/report" search={{ v: filters.v, status: filters.status }}><FileText className="h-4 w-4" />Report for this view</Link>
        </Button>
        {me.role === "admin" && (
          <Button asChild className="h-9">
            <Link to="/app/projects/new" search={{ v: filters.v }}><Plus className="h-4 w-4" />Add project</Link>
          </Button>
        )}
      </PageHeader>

      <FilterBar filters={filters} verticals={verticals} clients={clients} years={years} counts={statusCounts} onChange={setFilters} />

      <section className="space-y-4" aria-label="Headline figures">
        <Stats projects={projects} />
        <InsightStrip projects={projects} verticals={verticals} attention={attention} />
      </section>

      <RoomToday />

      <section className="space-y-3">
        <SectionHeading icon={Layers} title="How each vertical is doing" hint="Click a vertical to open it." />
        <VerticalPerformance projects={projects} verticals={shownVerticals} styleFrom={verticals} />
      </section>

      <div className="grid gap-6 xl:grid-cols-3">
        <section className="min-w-0 space-y-3 xl:col-span-2">
          <SectionHeading icon={AlertTriangle} title="Needs attention" />
          <AttentionPanel attention={attention} verticals={verticals} />
        </section>
        <section className="min-w-0 space-y-3">
          <SectionHeading icon={Trophy} title="Largest projects" />
          <div className="rounded-xl border bg-card p-5 shadow-sm"><TopProjects projects={projects} verticals={verticals} /></div>
        </section>
      </div>

      <section className="space-y-3">
        <SectionHeading icon={CalendarRange} title="Year on year" hint="By the financial year in which work began (April to March)." />
        <div className="rounded-xl border bg-card p-5 shadow-sm"><YearOnYear projects={projects} /></div>
      </section>

      {/* Supporting detail stays out of the way until someone asks for it. */}
      <section className="no-print space-y-4 border-t pt-6">
        <Button variant="outline" onClick={() => setMore((m) => !m)} aria-expanded={more} aria-controls="more-analysis">
          <ChevronDown className={`h-4 w-4 transition ${more ? "rotate-180" : ""}`} />{more ? "Hide detailed analysis" : "Show detailed analysis"}
        </Button>
        {!more && <p className="text-xs text-muted-foreground">Monthly activity, clients, partner vendors, recent updates and data quality.</p>}
        {more && (
          <div id="more-analysis" className="space-y-4">
            <Panel title="Activity by month" hint={range.from ? `Projects started during ${label}.` : "By month of commencement."}>
              <TrendChart projects={projects} range={range} />
            </Panel>
            <div className="grid gap-4 lg:grid-cols-3">
              <Panel title="Clients" hint="By total project cost. Click one to filter.">
                <ClientsPanel projects={projects} onSelect={(c) => setFilters({ c: filters.c === c ? undefined : c })} />
              </Panel>
              <Panel title="Partner vendors" hint="By number of projects."><VendorsPanel projects={projects} /></Panel>
              <Panel title="Recent updates" hint="Latest changes by vertical heads."><RecentActivity projects={projects} verticals={verticals} /></Panel>
            </div>
            <Panel title="Data quality" hint="Share of projects with each detail filled in. Gaps here leave the figures above incomplete.">
              <DataCompleteness projects={projects} verticals={verticals} />
            </Panel>
          </div>
        )}
      </section>
    </div>
  );
}

function SectionHeading({ title, hint, icon: Icon }: { title: string; hint?: string; icon: LucideIcon }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <h2 className="flex items-center gap-2 text-xl font-semibold">
        <span className="flex h-7 w-7 items-center justify-center self-center rounded-lg bg-primary/10 text-primary"><Icon className="h-4 w-4" /></span>
        {title}
      </h2>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}
