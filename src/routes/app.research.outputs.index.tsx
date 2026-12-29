import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { ownPage } from "@/components/ra/own";
import { card, Empty, Tag } from "@/components/ra/common";
import { marksText, scoreText, whereText } from "@/components/ra/record";
import { PageHeader } from "@/components/projects";
import { Button } from "@/components/ui/button";
import { fmtDate } from "@/lib/data";
import { isSubmitted, OUTPUT_TYPES } from "@/lib/ra";
import { raQuery } from "@/lib/ra.functions";

export const Route = createFileRoute("/app/research/outputs/")({
  head: () => ({ meta: [{ title: "Publications and outputs · Program Monitoring Center" }] }),
  ...ownPage,
  component: Outputs,
});

function Outputs() {
  const { me } = Route.useRouteContext();
  const { data } = useSuspenseQuery(raQuery(me.raId!));
  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Research Associate" title="Publications and outputs" description="Add papers, articles, proposals and knowledge bank documents, with their files. Update the same entry when a paper is published.">
        <Button asChild><Link to="/app/research/outputs/new"><Plus className="h-4 w-4" />Add an output</Link></Button>
      </PageHeader>
      <div className={`${card} divide-y`}>
        {!data.outputs.length && <Empty>Nothing added yet.</Empty>}
        {data.outputs.map((o) => {
          const mine = o.person_id === me.raId;
          return (
            <Link key={o.id} to="/app/research/outputs/$id" params={{ id: o.id }} search={mine && !isSubmitted(o) ? { edit: true } : {}} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3.5 transition hover:bg-accent/50">
              <span className="min-w-0 flex-1 basis-64"><span className="block font-medium">{o.title}</span><span className="text-xs text-muted-foreground">{OUTPUT_TYPES[o.type].label}{isSubmitted(o) && ` · ${whereText(o)} · submitted ${fmtDate(o.date_submitted)}`}{!mine && ` · entered by ${o.person_name}`}</span></span>
              {!mine && !o.co_contribution && <Tag tone="amber">Add your contribution</Tag>}
              {o.high_similarity && <Tag tone="red">High similarity</Tag>}
              {isSubmitted(o) && <span className="text-xs text-muted-foreground">{o.type === "policy" ? scoreText(o, data.scores) : OUTPUT_TYPES[o.type].scored ? `Publication score: ${scoreText(o, data.scores)}` : "No score"}{OUTPUT_TYPES[o.type].marked && ` · Self-marks: ${marksText(o)}`}</span>}
              <Tag tone={isSubmitted(o) ? "blue" : "plain"}>{o.status}</Tag>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
