import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Loader2, Pencil, Plus } from "lucide-react";
import { card, Empty, Labelled, selectCls, StateTag, Tag } from "@/components/ra/common";
import { ownPage } from "@/components/ra/own";
import { PageHeader } from "@/components/projects";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { fmtDate } from "@/lib/data";
import { addMonths, availableDays, monthOf, monthPeriod, stateFor, taskRuns, type RaTask } from "@/lib/ra";
import { raChoicesQuery, raQuery, savePlan, saveTask } from "@/lib/ra.functions";

export const Route = createFileRoute("/app/research/tasks")({
  head: () => ({ meta: [{ title: "Tasks · Program Monitoring Center" }] }),
  ...ownPage,
  component: Tasks,
});

function Tasks() {
  const { me } = Route.useRouteContext();
  const { data } = useSuspenseQuery(raQuery(me.raId!));
  const { tasks, person, leave, today } = data;
  const now = monthOf(today);
  const [month, setMonth] = useState(now);
  const [editing, setEditing] = useState<RaTask | "new" | null>(null);
  const p = monthPeriod(month);
  const running = tasks.filter((t) => taskRuns(t, p.from, p.to));
  const finished = tasks.filter((t) => t.done_on && !running.includes(t));

  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Research Associate" title="Tasks" description="Every task you have, who gave it, and the days you plan for it each month.">
        <Button onClick={() => setEditing("new")}><Plus className="h-4 w-4" />Add a task</Button>
      </PageHeader>
      <Plan key={`${month}-${running.map((t) => t.id + t.planned[month]).join()}`} month={month} tasks={running} available={availableDays(person, p.from, p.to, leave)} onEdit={setEditing}
        state={(planned) => stateFor(person, tasks.map((t) => ({ ...t, planned: { ...t.planned, [month]: planned[t.id] ?? 0 } })), leave, month, today)}
        picker={<select aria-label="Month" className={`${selectCls} w-auto`} value={month} onChange={(e) => setMonth(e.target.value)}>{[-1, 0, 1].map((n) => addMonths(now, n)).map((m) => <option key={m} value={m}>{monthPeriod(m).label}</option>)}</select>} />
      {finished.length > 0 && (
        <section className={card}>
          <h2 className="border-b bg-muted/40 px-5 py-3 font-serif text-base font-semibold">Finished earlier</h2>
          <ul className="divide-y text-sm">{finished.map((t) => <li key={t.id} className="flex flex-wrap justify-between gap-2 px-5 py-2.5"><span>{t.name}</span><span className="text-muted-foreground">Done {fmtDate(t.done_on)}</span></li>)}</ul>
        </section>
      )}
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}><DialogContent className="max-h-[92dvh] overflow-y-auto">{editing && <TaskForm task={editing === "new" ? null : editing} month={month} today={today} onDone={() => setEditing(null)} />}</DialogContent></Dialog>
    </div>
  );
}

function Plan({ month, tasks, available, state, picker, onEdit }: { month: string; tasks: RaTask[]; available: number; state: (planned: Record<string, number>) => ReturnType<typeof stateFor>; picker: React.ReactNode; onEdit: (t: RaTask) => void }) {
  const [days, setDays] = useState<Record<string, string>>(() => Object.fromEntries(tasks.map((t) => [t.id, t.planned[month] === undefined ? "" : String(t.planned[month])])));
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();
  const planned = Object.fromEntries(Object.entries(days).map(([k, v]) => [k, Number(v) || 0]));
  const total = Object.values(planned).reduce((a, n) => a + n, 0);
  const missing = tasks.filter((t) => days[t.id] === "").length;
  const changed = tasks.filter((t) => days[t.id] !== "" && Number(days[t.id]) !== t.planned[month]);
  async function save() {
    setBusy(true);
    try {
      await savePlan({ data: { month, days: changed.map((t) => ({ task_id: t.id, planned_days: Number(days[t.id]) })) } });
      toast.success("Planned days saved");
      await qc.invalidateQueries({ queryKey: ["ra"] });
    } catch (e) { toast.error((e as Error).message); }
    setBusy(false);
  }
  return (
    <section className={card}>
      <header className="flex flex-wrap items-center gap-3 border-b bg-muted/40 px-5 py-3 text-sm">
        {picker}<StateTag state={state(planned)} />
        <span className="text-muted-foreground">{total} of {available} available days planned</span>
      </header>
      {!tasks.length ? <Empty>No tasks in this month.</Empty> : (
        <ul className="divide-y">
          {tasks.map((t) => (
            <li key={t.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3.5 text-sm">
              <div className="min-w-0 flex-1 basis-64">
                <div className="font-medium">{t.name}</div>
                <div className="text-xs text-muted-foreground">{t.given_by_name} · due {fmtDate(t.due_date)} · {t.expected_result}{t.project_name !== "None" && ` · ${t.project_name}`}</div>
              </div>
              <Tag tone={t.status === "Done" ? "green" : t.status === "Carried forward" ? "amber" : "blue"}>{t.status}</Tag>
              <label className="flex items-center gap-2 text-xs text-muted-foreground"><Input type="number" min={0} max={31} step={0.5} className="w-20" aria-label={`Days planned for ${t.name}`} value={days[t.id]} onChange={(e) => setDays({ ...days, [t.id]: e.target.value })} />days</label>
              <Button variant="ghost" size="sm" onClick={() => onEdit(t)}><Pencil className="h-4 w-4" />Edit</Button>
            </li>
          ))}
        </ul>
      )}
      {tasks.length > 0 && (
        <footer className="flex flex-wrap items-center justify-end gap-3 border-t px-5 py-3">
          {missing > 0 && <span className="mr-auto text-sm font-medium text-[#b5481c]">Enter the planned days for {missing} {missing === 1 ? "task" : "tasks"}.</span>}
          <Button onClick={save} disabled={busy || !changed.length}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Save planned days</Button>
        </footer>
      )}
    </section>
  );
}

function TaskForm({ task, month, today, onDone }: { task: RaTask | null; month: string; today: string; onDone: () => void }) {
  const { data: choices } = useQuery(raChoicesQuery);
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState({
    name: task?.name ?? "", given_by: task ? (task.given_by ?? (task.own_research ? "own" : "")) : "", date_given: task?.date_given ?? today, due_date: task?.due_date ?? "",
    project: task ? (task.project_id ?? "none") : "", expected_result: task?.expected_result ?? "", days: task?.planned[month] === undefined ? "" : String(task.planned[month]),
  });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await saveTask({ data: { id: task?.id ?? null, name: f.name, given_by: f.given_by === "own" ? null : f.given_by, date_given: f.date_given, due_date: f.due_date, project_id: f.project === "none" ? null : f.project, expected_result: f.expected_result, month, planned_days: Number(f.days) } });
      toast.success(task ? "Task changed" : "Task added");
      await qc.invalidateQueries({ queryKey: ["ra"] });
      onDone();
    } catch (err) { toast.error((err as Error).message); setBusy(false); }
  }
  return (
    <form onSubmit={save} className="space-y-4">
      <div><DialogTitle className="font-serif text-xl">{task ? "Change task" : "Add a task"}</DialogTitle><DialogDescription className="mt-1">Every field is compulsory.</DialogDescription></div>
      <Labelled label="Task name" required><Input required maxLength={300} value={f.name} onChange={set("name")} /></Labelled>
      <Labelled label="Given by" required>
        <select required className={selectCls} value={f.given_by} onChange={set("given_by")}><option value="">Choose</option><option value="own">Own research</option>{choices?.officers.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select>
      </Labelled>
      <div className="grid gap-4 sm:grid-cols-2">
        <Labelled label="Date given" required><Input type="date" required max={today} value={f.date_given} onChange={set("date_given")} /></Labelled>
        <Labelled label="Due date" required><Input type="date" required min={f.date_given} value={f.due_date} onChange={set("due_date")} /></Labelled>
      </div>
      <Labelled label="Related NIUM project" required>
        <select required className={selectCls} value={f.project} onChange={set("project")}><option value="">Choose</option><option value="none">None</option>{choices?.projects.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.unit})</option>)}</select>
      </Labelled>
      <Labelled label="What will be produced" required hint="Such as a report, map or dataset"><Textarea required rows={2} maxLength={1000} value={f.expected_result} onChange={set("expected_result")} /></Labelled>
      <Labelled label={`Days planned in ${monthPeriod(month).label}`} required><Input type="number" required min={0} max={31} step={0.5} value={f.days} onChange={set("days")} /></Labelled>
      <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={onDone}>Close</Button><Button disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}{task ? "Save changes" : "Add task"}</Button></div>
    </form>
  );
}
