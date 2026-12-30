import { createFileRoute, Link } from "@tanstack/react-router";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { CopyPlus, FileDown, Loader2, Plus, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/projects";
import { card, selectCls } from "@/components/ra/common";
import { fmtTime, MonthCalendar, ReportLines } from "@/components/work";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { monthOf } from "@/lib/ra";
import { fmtDay, indiaNow } from "@/lib/room";
import { ACCESS_WORDS, closedFor, dayAccess, DAY_KINDS, dayState, draftProblem, EDIT_DAYS, hoursOf, locksOn, MAX_LINES, optionalOn, OTHER_WORK, showHours, type DayDraft, type DayExport, type DayReport, type Holiday } from "@/lib/work";
import { myMonthQuery, saveDay } from "@/lib/work.functions";

export const Route = createFileRoute("/app/day")({
  head: () => ({ meta: [{ title: "My daily report · Program Monitoring Center" }] }),
  component: MyDay,
});

function MyDay() {
  const now = indiaNow().date;
  const [day, setDay] = useState(now);
  const [month, setMonth] = useState(monthOf(now));
  const [dirty, setDirty] = useState(false);
  const shown = useQuery({ ...myMonthQuery(month), placeholderData: keepPreviousData });
  // The day being written can be in another month than the one on show.
  const own = useQuery(myMonthQuery(monthOf(day)));
  const report = own.data?.reports.find((r) => r.day === day);
  const go = (d: string) => {
    if (d === day || (dirty && !confirm("Leave this day without saving what you wrote?"))) return;
    setDirty(false);
    setDay(d);
    // On a phone the form is above the calendar.
    if (window.innerWidth < 1024) window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const error = shown.error ?? own.error;
  const missing = shown.data && !shown.isPlaceholderData ? daysMissing(shown.data, month) : 0;
  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Daily work" title="My daily report" description={!own.data ? "What you worked on each day." : own.data.teams.length ? `Your reports can be read by ${readers(own.data.teams)}, officials and admins.` : "You are not in a team yet, so no one else sees these reports. Ask your lead or the IT admin to add you."}>
        <Button variant="outline" asChild><Link to="/app/work-report"><FileDown className="h-4 w-4" />Monthly report</Link></Button>
      </PageHeader>
      {error && <p className="rounded-lg border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm">{error.message}</p>}
      <div className="grid items-start gap-5 lg:grid-cols-[21rem_minmax(0,1fr)]">
        <div className="order-last space-y-3 lg:order-none">
          {shown.data && <MonthCalendar month={month} onMonth={setMonth} today={shown.data.today} since={shown.data.since} reports={shown.data.reports} holidays={shown.data.holidays} picked={day} onPick={go} />}
          {missing > 0 && <p className="text-sm text-muted-foreground"><b className="text-destructive">{missing} {missing === 1 ? "day" : "days"} not filed</b> this month. You can still write the last {EDIT_DAYS} days.</p>}
        </div>
        {own.data ? <DayForm key={`${day}-${report?.updated_at ?? "new"}`} day={day} report={report} data={own.data} onDirty={setDirty} /> : !error && <p className="py-10 text-center text-sm text-muted-foreground">Loading…</p>}
      </div>
    </div>
  );
}

const readers = (teams: { lead: string | null; vertical: string | null }[]) => [...new Set(teams.flatMap((t) => [t.lead ?? "your team's lead", ...(t.vertical ? [`the head of ${t.vertical}`] : [])]))].join(", ");

type MonthData = { today: string; since: string | null; reports: DayReport[]; holidays: Holiday[]; exports: DayExport[]; projects: { id: string; name: string }[]; last: DayReport | null };

function daysMissing(d: MonthData, month: string) {
  let n = 0;
  for (let i = 1; i <= 31; i++) {
    const day = `${month}-${String(i).padStart(2, "0")}`;
    if (day < d.today && !Number.isNaN(Date.parse(day)) && dayState(day, d.today, d.since, d.reports.find((r) => r.day === day), d.holidays) === "missing") n++;
  }
  return n;
}

type Line = { project_id: string | null; work: string; hours: string; done: boolean };
const blank = (project_id: string | null): Line => ({ project_id, work: "", hours: "", done: false });
const toLines = (r: DayReport): Line[] => r.entries.map((e) => ({ project_id: e.project_id, work: e.work, hours: String(e.hours), done: e.done }));

function DayForm({ day, report, data, onDirty }: { day: string; report: DayReport | undefined; data: MonthData; onDirty: (d: boolean) => void }) {
  const qc = useQueryClient();
  const [kind, setKind] = useState(report?.kind ?? "Office");
  const [lines, setLines] = useState<Line[]>(report?.entries.length ? toLines(report) : [blank(data.projects[0]?.id ?? null)]);
  const [problem, setProblem] = useState(report?.problem ?? "");
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false);
  const [changed, setChanged] = useState(false);
  useEffect(() => onDirty(changed), [changed, onDirty]);
  const touch = () => setChanged(true);
  const closed = closedFor(day, data.holidays);
  const optional = optionalOn(day, data.holidays);
  const access = dayAccess(day, data.today, new Date(), data.exports);
  const locks = locksOn(day, data.exports);
  // A project this report already names stays on offer after its team changes.
  const projects = [...data.projects, ...(report?.entries ?? []).filter((e) => e.project_id && !data.projects.some((p) => p.id === e.project_id)).map((e) => ({ id: e.project_id!, name: e.project_name ?? "" }))].filter((p, i, all) => all.findIndex((x) => x.id === p.id) === i);
  const draft: DayDraft = { day, kind, problem: problem.trim() || null, entries: lines.map((l) => ({ ...l, work: l.work.trim(), hours: Number(l.hours) })) };
  const wrong = draftProblem(draft);
  const put = (i: number, patch: Partial<Line>) => { touch(); setLines((all) => all.map((l, j) => (j === i ? { ...l, ...patch } : l))); };

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setTried(true);
    if (wrong) return;
    setBusy(true);
    try {
      await saveDay({ data: draft });
      setChanged(false);
      toast.success(report ? "Changes saved" : "Report saved");
      await qc.invalidateQueries({ queryKey: ["work"] });
    } catch (err) { toast.error((err as Error).message); }
    setBusy(false);
  }

  const heading = (
    <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b bg-muted/40 px-5 py-3">
      <h2 className="font-serif text-lg font-semibold">{fmtDay(day, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</h2>
      <span className="text-sm text-muted-foreground">{closed ? `Holiday: ${closed}. A report is not needed.` : optional ? `Optional holiday: ${optional}` : day === data.today ? "Today" : ""}</span>
    </header>
  );

  if (access !== "open")
    return (
      <section className={card}>
        {heading}
        <div className="space-y-3 p-5 text-sm">
          {report ? <><p className="font-medium">{report.kind}{report.entries.length > 0 && `, ${showHours(hoursOf(report.entries))}`}</p><ReportLines r={report} /></> : <p className="text-muted-foreground">No report for this day.</p>}
          <p className="text-xs text-muted-foreground">{ACCESS_WORDS[access]}</p>
        </div>
      </section>
    );

  return (
    <form onSubmit={save} noValidate className={card}>
      {heading}
      <div className="space-y-5 p-5">
        {locks && <p className="rounded-lg bg-brand/10 px-3 py-2 text-sm">You have exported this day. It can be corrected until {fmtTime(locks)}. After a change, export the report again.</p>}
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Where you worked">
          {DAY_KINDS.map((k) => (
            <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => { touch(); setKind(k); }} className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${kind === k ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-accent"}`}>{k}</button>
          ))}
        </div>

        {kind === "Leave" ? (
          <p className="text-sm text-muted-foreground">Nothing more to fill in. This only marks the day; it does not apply for leave.</p>
        ) : (
          <div className="space-y-3">
            {lines.map((l, i) => (
              <div key={i} className="space-y-2 rounded-lg border bg-muted/20 p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <select aria-label={`Line ${i + 1}: project`} className={`${selectCls} min-w-0 flex-1 basis-56`} value={l.project_id ?? ""} onChange={(e) => put(i, { project_id: e.target.value || null })}>
                    {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                    <option value="">{OTHER_WORK}</option>
                  </select>
                  <label className="flex items-center gap-2 text-sm">Hours<Input type="number" inputMode="decimal" min={0.25} max={16} step={0.25} aria-label={`Line ${i + 1}: hours`} aria-invalid={tried && !(Number(l.hours) > 0)} value={l.hours} onChange={(e) => put(i, { hours: e.target.value })} className="w-20" /></label>
                  <select aria-label={`Line ${i + 1}: status`} className={`${selectCls} !w-32`} value={l.done ? "1" : ""} onChange={(e) => put(i, { done: !!e.target.value })}><option value="">In progress</option><option value="1">Done</option></select>
                  {lines.length > 1 && <Button type="button" variant="ghost" size="icon" aria-label={`Remove line ${i + 1}`} onClick={() => { touch(); setLines(lines.filter((_, j) => j !== i)); }}><Trash2 className="h-4 w-4" /></Button>}
                </div>
                <Textarea rows={2} maxLength={1000} aria-label={`Line ${i + 1}: work done`} aria-invalid={tried && !l.work.trim()} placeholder="What you did, e.g. Checked the DPR drawings and sent comments to the consultant" value={l.work} onChange={(e) => put(i, { work: e.target.value })} />
              </div>
            ))}
            <div className="flex flex-wrap items-center gap-2">
              {lines.length < MAX_LINES && <Button type="button" variant="outline" size="sm" onClick={() => { touch(); setLines([...lines, blank(lines.at(-1)!.project_id)]); }}><Plus className="h-4 w-4" />Add another work</Button>}
              {!report && data.last && data.last.day !== day && <Button type="button" variant="ghost" size="sm" title="Copies the lines, so you only change what is different" onClick={() => { touch(); setKind(data.last!.kind); setLines(toLines(data.last!).map((l) => ({ ...l, project_id: projects.some((p) => p.id === l.project_id) ? l.project_id : null }))); }}><CopyPlus className="h-4 w-4" />Copy from {fmtDay(data.last.day)}</Button>}
              <span className="ml-auto text-sm font-medium tabular-nums">Total {showHours(hoursOf(draft.entries))}</span>
            </div>
          </div>
        )}

        {kind !== "Leave" && <label className="block space-y-1 text-sm"><span className="font-medium">Any problem your lead should know about?</span><Textarea rows={2} maxLength={1000} placeholder="Leave empty if there is none" value={problem} onChange={(e) => { touch(); setProblem(e.target.value); }} /></label>}
      </div>
      <footer className="flex flex-wrap items-center justify-end gap-3 border-t bg-muted/20 px-5 py-3">
        <span role="status" className={`mr-auto text-sm ${tried && wrong ? "font-medium text-destructive" : "text-muted-foreground"}`}>{tried && wrong ? wrong : report ? "Saved. You can still change it." : "Not saved yet"}</span>
        <Button disabled={busy || (!!report && !changed)}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}{report ? "Save changes" : "Save report"}</Button>
      </footer>
    </form>
  );
}
