import { createFileRoute, redirect } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { fileMap } from "@/components/ra/common";
import { OutputForm } from "@/components/ra/output-form";
import { OutputView } from "@/components/ra/output-view";
import { PageHeader } from "@/components/projects";
import { raQuery } from "@/lib/ra.functions";

// `ra` is whose page the output was opened from; RAs open their own without it.
export const Route = createFileRoute("/app/research/outputs/$id")({
  validateSearch: (s: Record<string, unknown>): { ra?: string; edit?: boolean } => ({ ...(typeof s["ra"] === "string" ? { ra: s["ra"] } : {}), ...(s["edit"] === true ? { edit: true } : {}) }),
  head: () => ({ meta: [{ title: "Output · Program Monitoring Center" }] }),
  loaderDeps: ({ search }) => ({ ra: search.ra }),
  loader: async ({ context, deps }) => {
    const ra = context.me.raId ?? deps.ra;
    if (!ra) throw redirect({ to: "/app/research" });
    await context.queryClient.ensureQueryData(raQuery(ra));
    return { ra };
  },
  component: Output,
});

function Output() {
  const { id } = Route.useParams();
  const { ra } = Route.useLoaderData();
  const { edit } = Route.useSearch();
  const { data } = useSuspenseQuery(raQuery(ra));
  const o = data.outputs.find((x) => x.id === id);
  if (!o) return <p className="rounded-xl border bg-card px-5 py-8 text-center text-sm">This output was not found.</p>;
  if (!edit || !data.own || o.person_id !== ra) return <OutputView o={o} record={data} />;
  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Publications and outputs" title={o.title} description={o.status === "Drafting" ? "Draft" : "Update this entry when its status changes. It still counts once."} />
      <OutputForm key={o.id} output={o} files={fileMap(data.files)} raId={ra} />
    </div>
  );
}
