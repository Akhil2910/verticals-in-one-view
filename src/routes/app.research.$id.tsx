import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { RecordPage } from "@/components/ra/record";
import { raQuery } from "@/lib/ra.functions";

export const Route = createFileRoute("/app/research/$id")({
  head: () => ({ meta: [{ title: "Research Associate · Program Monitoring Center" }] }),
  loader: ({ context, params }) => context.queryClient.ensureQueryData(raQuery(params.id)),
  component: Page,
});

function Page() {
  const { id } = Route.useParams();
  const { data } = useSuspenseQuery(raQuery(id));
  return <RecordPage key={id} record={data} />;
}
