import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { LayoutDashboard, Plus, X } from "lucide-react";
import { PageHeader, ProjectsTable } from "@/components/projects";
import { Button } from "@/components/ui/button";
import { inrCompact, projectsQuery, totals, verticalsQuery } from "@/lib/data";
import { applyView, parseView, viewLabels, type ProjectView } from "@/lib/drill";
import { distinctClients } from "@/lib/insights";

// The full project list, and what every dashboard figure opens (narrowed by the URL, see lib/drill.ts).
// Vertical heads get here from their own figures; the server only ever sends them their projects.
export const Route = createFileRoute("/app/projects/")({
  head: () => ({ meta: [{ title: "All projects · Program Monitoring Center" }] }),
  validateSearch: (search: Record<string, unknown>): ProjectView => parseView(search),
  loader: ({ context }) => Promise.all([context.queryClient.ensureQueryData(projectsQuery), context.queryClient.ensureQueryData(verticalsQuery)]),
  component: AllProjects,
});

function AllProjects() {
  const { me } = Route.useRouteContext();
  const view = Route.useSearch();
  const { data: all } = useSuspenseQuery(projectsQuery);
  const { data: verticals } = useSuspenseQuery(verticalsQuery);
  const head = me.role === "vertical_head";
  const projects = useMemo(() => applyView(all, view, verticals), [all, view, verticals]);
  const labels = viewLabels(view, verticals);
  return (
    <div className="space-y-6">
      <PageHeader eyebrow={head ? "My vertical" : "All verticals"} title={labels.length ? "Projects" : "All projects"} description={`${projects.length} project${projects.length === 1 ? "" : "s"}, total cost ${inrCompact(totals(projects).cost)}. Costliest first; click a column to sort by it instead.`}>
        <Button asChild variant="outline" className="h-9">{head ? <Link to="/app/vertical"><LayoutDashboard className="h-4 w-4" />My vertical</Link> : <Link to="/app/dashboard"><LayoutDashboard className="h-4 w-4" />Dashboard</Link>}</Button>
        {me.role === "admin" && <Button asChild className="h-9"><Link to="/app/projects/new"><Plus className="h-4 w-4" />Add project</Link></Button>}
      </PageHeader>
      {labels.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted-foreground">Showing:</span>
          {labels.map((l) => <span key={l} className="rounded-full bg-brand/10 px-3 py-1 font-medium">{l}</span>)}
          <Link to="/app/projects" search={{}} className="no-print inline-flex items-center gap-1 px-1 text-muted-foreground hover:text-foreground"><X className="h-3.5 w-3.5" />Show all projects</Link>
        </div>
      )}
      <ProjectsTable projects={projects} verticals={verticals} showVertical={!head} clients={distinctClients(projects)} />
    </div>
  );
}
