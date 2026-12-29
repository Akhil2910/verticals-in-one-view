import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { card, Empty, fileMap, Labelled, ProofField, selectCls, StateTag, Tag, type FileMap } from "@/components/ra/common";
import { ownPage } from "@/components/ra/own";
import { PageHeader } from "@/components/projects";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { monthOf, mustAskForWork, openWeeks, stateFor, taskRuns, TASK_STATUSES, type TaskStatus } from "@/lib/ra";
import { raChoicesQuery, raQuery, saveWeek, type RaRecord } from "@/lib/ra.functions";
import { addDays, fmtDay } from "@/lib/room";

export const Route = createFileRoute("/app/research/weekly")({
  head: () => ({ meta: [{ title: "Weekly update · Program Monitoring Center" }] }),
  ...ownPage,
  component: Weekly,
});

const weekLabel = (w: string) => `${fmtDay(addDays(w, -6), { day: "numeric", month: "short" })} to ${fmtDay(w, { weekday: "short", day: "numeric", month: "short", year: "numeric" })}`;

function Weekly() {
  const { me } = Route.useRouteContext();
  const { data } = useSuspenseQuery(raQuery(me.raId!));
  const weeks = openWeeks(data.person, data.today);
  const filled = (w: string) => data.weeks.some((x) => x.week === w);
  // The latest week that is due and still empty; otherwise the current one.
  const [week, setWeek] = useState(() => weeks.find((w) => w <= data.today && !filled(w)) ?? weeks[0] ?? "");
  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Research Associate" title="Weekly update" description="Fill this in every Friday, for each open task.">
        {weeks.length > 0 && <select aria-label="Week" className={`${selectCls} w-auto`} value={week} onChange={(e) => setWeek(e.target.value)}>{weeks.map((w) => <option key={w} value={w}>{weekLabel(w)}{filled(w) ? " (filled in)" : ""}</option>)}</select>}
      </PageHeader>
      {week ? <WeekForm key={week} week={week} data={data} files={fileMap(data.files)} /> : <div className={card}><Empty>Weekly updates begin with the week ending Friday, 8 January 2027.</Empty></div>}
    </div>
  );
}

type Line = { work_done: string; days: string; status: TaskStatus; reason: string; proof_link: string; proof_file: string | null };

function WeekForm({ week, data, files }: { week: string; data: RaRecord; files: FileMap }) {
  const { data: choices } = useQuery(raChoicesQuery);
  const qc = useQueryClient();
  const tasks = data.tasks.filter((t) => taskRuns(t, addDays(week, -6), week));
  const saved = data.weeks.find((w) => w.week === week);
  const [lines, setLines] = useState<Record<string, Line>>(() => Object.fromEntries(tasks.map((t) => {
    const u = data.updates.find((x) => x.task_id === t.id && x.week === week);
    return [t.id, { work_done: u?.work_done ?? "", days: u ? String(u.days_spent) : "", status: u?.status ?? "In progress", reason: u?.reason ?? "", proof_link: u?.proof_link ?? "", proof_file: u?.proof_file ?? null }];
  })));
  const [asked, setAsked] = useState({ name: saved?.asked_name ?? "", on: saved?.asked_on ?? "" });
  const [busy, setBusy] = useState(false);
  const state = stateFor(data.person, data.tasks, data.leave, monthOf(week), data.today);
  const ask = mustAskForWork(state);
  const put = (id: string, patch: Partial<Line>) => setLines((x) => ({ ...x, [id]: { ...x[id]!, ...patch } }));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const bare = tasks.find((t) => lines[t.id]!.status === "Done" && !lines[t.id]!.proof_link.trim() && !lines[t.id]!.proof_file);
    if (bare) return void toast.error(`Add a file or link as proof for “${bare.name}”.`);
    setBusy(true);
    try {
      await saveWeek({ data: { week, asked_name: ask ? asked.name : null, asked_on: ask ? asked.on || null : null, updates: tasks.map((t) => { const l = lines[t.id]!; return { task_id: t.id, work_done: l.work_done, days_spent: Number(l.days), status: l.status, reason: l.status === "Carried forward" ? l.reason : null, proof_link: l.proof_link || null, proof_file: l.proof_file }; }) } });
      toast.success("Weekly update saved");
      await qc.invalidateQueries({ queryKey: ["ra"] });
    } catch (err) { toast.error((err as Error).message); }
    setBusy(false);
  }

  return (
    <form onSubmit={save} className="space-y-4">
      {tasks.length === 0 && <div className={card}><Empty>You had no open task this week. <Link to="/app/research/tasks" className="font-medium text-brand hover:underline">Add a task</Link></Empty></div>}
      {tasks.map((t) => {
        const l = lines[t.id]!;
        return (
          <section key={t.id} className={card}>
            <header className="flex flex-wrap items-center gap-2 border-b bg-muted/40 px-5 py-3"><h2 className="font-serif text-base font-semibold">{t.name}</h2><Tag tone="plain">{t.given_by_name}</Tag></header>
            <div className="grid gap-4 p-5 sm:grid-cols-2">
              <Labelled label="Work done this week" required wide><Textarea required rows={3} maxLength={5000} value={l.work_done} onChange={(e) => put(t.id, { work_done: e.target.value })} /></Labelled>
              <Labelled label="Days spent" required><Input type="number" required min={0} max={7} step={0.5} value={l.days} onChange={(e) => put(t.id, { days: e.target.value })} /></Labelled>
              <Labelled label="Task status" required><select className={selectCls} value={l.status} onChange={(e) => put(t.id, { status: e.target.value as TaskStatus })}>{TASK_STATUSES.map((s) => <option key={s}>{s}</option>)}</select></Labelled>
              {l.status === "Carried forward" && <Labelled label="Reason" required wide><Textarea required rows={2} maxLength={2000} value={l.reason} onChange={(e) => put(t.id, { reason: e.target.value })} /></Labelled>}
              {l.status === "Done" && <Labelled label="Proof" required wide group hint="A file or a link"><ProofField file={l.proof_file} link={l.proof_link} files={files} onChange={(v) => put(t.id, { proof_file: v.file, proof_link: v.link })} /></Labelled>}
            </div>
          </section>
        );
      })}
      {ask && (
        <section className={card}>
          <header className="flex flex-wrap items-center gap-2 border-b bg-muted/40 px-5 py-3"><h2 className="font-serif text-base font-semibold">Whom did you ask for work, and on what date?</h2><StateTag state={state} /></header>
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <Labelled label="Officer" required><select required className={selectCls} value={asked.name} onChange={(e) => setAsked({ ...asked, name: e.target.value })}><option value="">Choose</option>{asked.name && !choices?.officers.some((o) => o.name === asked.name) && <option>{asked.name}</option>}{choices?.officers.map((o) => <option key={o.id}>{o.name}</option>)}</select></Labelled>
            <Labelled label="Date asked" required><Input type="date" required max={data.today} value={asked.on} onChange={(e) => setAsked({ ...asked, on: e.target.value })} /></Labelled>
          </div>
        </section>
      )}
      <div className="flex items-center justify-end gap-3">{saved && <span className="text-sm text-muted-foreground">Already filled in. Changes are recorded in the log.</span>}<Button disabled={busy || (!tasks.length && !ask)}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}{saved ? "Save changes" : "Submit update"}</Button></div>
    </form>
  );
}
