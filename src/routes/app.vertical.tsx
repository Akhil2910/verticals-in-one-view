import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";

import { DateRangeFilter } from "@/components/date-range-filter";
import { Headline } from "@/components/headline";
import { RoomToday } from "@/components/room-today";
import { PageHeader, ProjectsTable, SectionTitle } from "@/components/projects";
import { inDateRange, projectsQuery, verticalsQuery } from "@/lib/data";

export const Route = createFileRoute("/app/vertical")({
  head: () => ({ meta: [{ title: "My Projects · Program Monitoring Center" }] }),
  loader: ({ context }) =>
    Promise.all([context.queryClient.ensureQueryData(projectsQuery), context.queryClient.ensureQueryData(verticalsQuery)]),
  component: MyVertical,
});

function MyVertical() {
  const { me } = Route.useRouteContext();
  const { data: projects } = useSuspenseQuery(projectsQuery);
  const { data: verticals } = useSuspenseQuery(verticalsQuery);
  const [range, setRange] = useState({ from: "", to: "" });
  const mine = projects.filter((p) => p.vertical_id === me.verticalId && inDateRange(p, range.from, range.to));
  const vName = verticals.find((v) => v.id === me.verticalId)?.name ?? "No vertical assigned";
  return (
    <div className="space-y-5">
      <PageHeader eyebrow="My vertical" title={vName} description="Projects and programmes you record for this vertical.">
        <DateRangeFilter from={range.from} to={range.to} onChange={(from, to) => setRange({ from, to })} />
      </PageHeader>
      <Headline projects={mine} verticals={verticals} base={{ from: range.from || undefined, to: range.to || undefined }} />
      <RoomToday />
      <section className="space-y-3">
        <SectionTitle title="Projects" hint="Click a row to view or edit it." />
        <ProjectsTable projects={mine} verticals={verticals} showVertical={false} />
      </section>
    </div>
  );
}
