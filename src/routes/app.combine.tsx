import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, Combine, Loader2, X } from "lucide-react";
import { card, Empty, Labelled, selectCls } from "@/components/ra/common";
import { PageHeader, StatusBadge } from "@/components/projects";
import { PickMany } from "@/components/work";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { batchGroups, combine, partsOf, type Part } from "@/lib/combine";
import { combineProjects } from "@/lib/combine.functions";
import { expenditureProblem, fmtDate, homeFor, inrExact, isTraining, projectsQuery, verticalsQuery } from "@/lib/data";

export const Route = createFileRoute("/app/combine")({
  head: () => ({ meta: [{ title: "Combine batches · Program Monitoring Center" }] }),
  validateSearch: (s: Record<string, unknown>): { v?: string } => (typeof s["v"] === "string" ? { v: s["v"] } : {}),
  beforeLoad: ({ context }) => {
    if (context.me.role !== "admin" && context.me.role !== "vertical_head") throw redirect({ to: homeFor(context.me.role) });
  },
  loader: ({ context }) => Promise.all([context.queryClient.ensureQueryData(projectsQuery), context.queryClient.ensureQueryData(verticalsQuery)]),
  component: CombinePage,
});

function CombinePage() {
  const { me } = Route.useRouteContext();
  const { v } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data: projects } = useSuspenseQuery(projectsQuery);
  const { data: verticals } = useSuspenseQuery(verticalsQuery);
  const training = verticals.filter((x) => isTraining(x.name) && (me.role === "admin" || x.id === me.verticalId));
  const vertical = training.find((x) => x.id === v) ?? training[0];
  const mine = projects.filter((p) => p.vertical_id === vertical?.id);
  const groups = batchGroups(mine);
  const [picked, setPicked] = useState<string[]>([]);
  const [check, setCheck] = useState<{ name: string; parts: Part[] } | null>(null);
  const start = (name: string, ids: string[]) => { setCheck({ name, parts: partsOf(mine.filter((p) => ids.includes(p.id))) }); window.scrollTo({ top: 0 }); };

  if (!vertical) return <div className="space-y-5"><PageHeader title="Combine batches" /><div className={card}><Empty>Only training verticals have batches.</Empty></div></div>;
  if (check) return <Check start={check} onBack={() => setCheck(null)} />;
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader eyebrow={vertical.name} title="Combine batches" description="Batches of one training that were entered as separate projects become one project. Nothing changes until you check and confirm." />
      {training.length > 1 && <select aria-label="Vertical" className={`${selectCls} sm:!w-72`} value={vertical.id} onChange={(e) => { setPicked([]); navigate({ search: { v: e.target.value } }); }}>{training.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>}
      <section className={card}>
        <header className="border-b bg-muted/40 px-5 py-3"><h2 className="font-serif text-base font-semibold">Found by name</h2><p className="text-xs text-muted-foreground">Projects whose names differ only by the batch.</p></header>
        {!groups.length && <Empty>None found.</Empty>}
        <ul className="divide-y">
          {groups.map((g) => (
            <li key={g.projects[0]!.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4">
              <div className="min-w-0 flex-1 basis-72"><p className="font-medium">{g.training}</p><p className="text-sm text-muted-foreground">{g.projects.length} projects · {g.projects.reduce((a, p) => a + (p.participants ?? 0), 0).toLocaleString("en-IN")} participants</p></div>
              <Button variant="outline" onClick={() => start(g.training, g.projects.map((p) => p.id))}>Check</Button>
            </li>
          ))}
        </ul>
      </section>
      <section className={`${card} space-y-4 p-5`}>
        <div><h2 className="font-serif text-base font-semibold">Choose them yourself</h2><p className="text-sm text-muted-foreground">For batches whose names are not alike.</p></div>
        <PickMany key={vertical.id} label="Projects" options={mine.map((p) => ({ id: p.id, name: p.name, note: [fmtDate(p.start_date), p.participants != null && `${p.participants} participants`].filter(Boolean).join(" · ") }))} value={picked} onChange={setPicked} empty="No projects in this vertical." />
        <Button variant="outline" disabled={picked.length < 2} onClick={() => start(partsOf(mine.filter((p) => picked.includes(p.id)))[0]!.project.name, picked)}>Check {picked.length > 1 ? `${picked.length} projects` : ""}</Button>
      </section>
    </div>
  );
}

function Check({ start, onBack }: { start: { name: string; parts: Part[] }; onBack: () => void }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [name, setName] = useState(start.name);
  const [parts, setParts] = useState(start.parts);
  const [busy, setBusy] = useState(false);
  const made = combine(name, parts);
  const wrong = expenditureProblem(made);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!confirm(`Combine these ${parts.length} projects into “${name.trim()}”?\n\nThe separate projects are removed from the list. This can't be undone from the app.`)) return;
    setBusy(true);
    try {
      const { id } = await combineProjects({ data: { name, parts: parts.map((x) => ({ id: x.project.id, batch: x.batch, updated_at: x.project.updated_at })) } });
      await qc.invalidateQueries();
      toast.success(`${parts.length} projects are now one`);
      navigate({ to: "/app/projects/$id", params: { id } });
    } catch (err) { toast.error((err as Error).message); setBusy(false); }
  }
  const rows: [string, React.ReactNode][] = [
    ["Participants", (made.participants ?? 0).toLocaleString("en-IN")],
    ["Period", `${fmtDate(made.start_date)} → ${fmtDate(made.end_date)}`],
    ["Status", <StatusBadge key="s" s={made.status} />],
    ["Total project cost", inrExact(made.total_cost)],
    ["Amount received", inrExact(made.amount_received)],
    ["Total expenditure", inrExact(made.expenditure)],
    ["Client", made.client_name ?? "—"],
    ["Project head", made.project_head ?? "—"],
    ["Team members", made.team_members ?? "—"],
  ];
  return (
    <form onSubmit={save} className="mx-auto max-w-4xl space-y-6">
      <PageHeader eyebrow="Combine batches" title="Check before combining" description="Money, hours and participants are added up. Documents, photos, videos, teams and daily reports move to the one project."><Button type="button" variant="outline" onClick={onBack}><ArrowLeft className="h-4 w-4" />Back</Button></PageHeader>
      <Labelled label="Name of the one project" required><Input required maxLength={300} value={name} onChange={(e) => setName(e.target.value)} /></Labelled>
      <section className={card}>
        <header className="border-b bg-muted/40 px-5 py-3"><h2 className="font-serif text-base font-semibold">{parts.length} projects become {made.batches.length} batches</h2></header>
        <ul className="divide-y">
          {parts.map((x, i) => (
            <li key={x.project.id} className="grid grid-cols-[minmax(0,1fr)_2.25rem] items-center gap-x-3 gap-y-2 px-5 py-3 text-sm sm:grid-cols-[10rem_minmax(0,1fr)_2.25rem]">
              <Input required maxLength={100} aria-label={`Batch name for ${x.project.name}`} value={x.batch} onChange={(e) => setParts(parts.map((y, j) => (j === i ? { ...y, batch: e.target.value } : y)))} className="col-span-2 sm:col-span-1" />
              <span className="min-w-0"><span className="block">{x.project.name}</span><span className="text-xs text-muted-foreground">{fmtDate(x.project.start_date)} → {fmtDate(x.project.end_date)} · {x.project.participants ?? "no"} participants · {inrExact(x.project.total_cost)}</span></span>
              <Button type="button" variant="ghost" size="icon" disabled={parts.length < 3} title="Leave this one out" aria-label={`Leave out ${x.project.name}`} onClick={() => setParts(parts.filter((_, j) => j !== i))}><X className="h-4 w-4" /></Button>
            </li>
          ))}
        </ul>
      </section>
      <section className={card}>
        <header className="border-b bg-muted/40 px-5 py-3"><h2 className="font-serif text-base font-semibold">The one project</h2></header>
        <dl className="divide-y px-5 text-sm">{rows.map(([k, v]) => <div key={k} className="grid gap-1 py-2.5 sm:grid-cols-[12rem_minmax(0,1fr)]"><dt className="text-muted-foreground">{k}</dt><dd className="whitespace-pre-line font-medium">{v}</dd></div>)}</dl>
      </section>
      {wrong && <p className="text-sm font-medium text-destructive">{wrong}</p>}
      <div className="flex justify-end gap-2 border-t pt-4"><Button type="button" variant="ghost" onClick={onBack}>Cancel</Button><Button disabled={busy || !!wrong}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Combine className="h-4 w-4" />}Combine {parts.length} projects</Button></div>
    </form>
  );
}
