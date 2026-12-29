import { createFileRoute } from "@tanstack/react-router";
import { ownPage } from "@/components/ra/own";
import { OutputForm } from "@/components/ra/output-form";
import { PageHeader } from "@/components/projects";

export const Route = createFileRoute("/app/research/outputs/new")({
  head: () => ({ meta: [{ title: "Add an output · Program Monitoring Center" }] }),
  ...ownPage,
  component: New,
});

function New() {
  const { me } = Route.useRouteContext();
  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Publications and outputs" title="Add an output" description="Choose the type first. The form then shows only the fields for that type." />
      <OutputForm output={null} files={{}} raId={me.raId!} />
    </div>
  );
}
