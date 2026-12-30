// Writing one day's report: the person's own, or a member's by their lead after the month closed.
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { CopyPlus, Loader2, Plus, Trash2 } from "lucide-react";
import { OTHER, ProjectPicker } from "@/components/project-picker";
import { card } from "@/components/ra/common";
import { ReportLines } from "@/components/work";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { fmtDay } from "@/lib/room";
import { ACCESS_WORDS, closedFor, dayAccess, DAY_KINDS, draftProblem, MAX_LINES, optionalOn, OTHER_WORK, type Closing, type DayDraft, type DayReport, type Holiday, type ProjectChoice } from "@/lib/work";
import { saveDay } from "@/lib/work.functions";

export type DayFormData = { today: string; holidays: Holiday[]; closing: Closing; projects: ProjectChoice[]; last: DayReport | null };

/** `project` is a project id, OTHER for other office work, or empty while nothing is chosen. */
type Line = { project: string; work: string };
const blank: Line = { project: "", work: "" };
const toLines = (r: DayReport): Line[] => r.entries.map((e) => ({ project: e.project_id ?? OTHER, work: e.work }));

/** With `member`, the caller is that person's lead and gives a reason for the change. */
export function DayForm({ day, report, data, onDirty, member, onSaved }: { day: string; report: DayReport | undefined; data: DayFormData; onDirty: (d: boolean) => void; member?: { id: string; name: string }; onSaved?: () => void }) {
  const qc = useQueryClient();
  const [kind, setKind] = useState(report?.kind ?? "Office");
  const [lines, setLines] = useState<Line[]>(report?.entries.length ? toLines(report) : [blank]);
  const [problem, setProblem] = useState(report?.problem ?? "");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false);
  const [changed, setChanged] = useState(false);
  useEffect(() => onDirty(changed), [changed, onDirty]);
  const touch = () => setChanged(true);
  const closed = closedFor(day, data.holidays);
  const optional = optionalOn(day, data.holidays);
  const access = dayAccess(day, data.today, data.closing);
  const draft: DayDraft = { day, kind, problem: problem.trim() || null, entries: lines.map((l) => ({ project_id: l.project === OTHER || !l.project ? null : l.project, work: l.work.trim() })) };
  const wrong = kind !== "Leave" && lines.some((l) => !l.project) ? `Choose a project on every line, or “${OTHER_WORK}”.` : (draftProblem(draft) ?? (member && reason.trim().length < 3 ? "Write why this is changed." : null));
  const put = (i: number, patch: Partial<Line>) => { touch(); setLines((all) => all.map((l, j) => (j === i ? { ...l, ...patch } : l))); };

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setTried(true);
    if (wrong) return;
    setBusy(true);
    try {
      await saveDay({ data: { ...draft, member: member ? { user_id: member.id, reason: reason.trim() } : null } });
      setChanged(false);
      toast.success(report ? "Changes saved" : "Report saved");
      await qc.invalidateQueries({ queryKey: ["work"] });
      onSaved?.();
    } catch (err) { toast.error((err as Error).message); }
    setBusy(false);
  }

  const heading = (
    <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b bg-muted/40 px-5 py-3">
      <h2 className="font-serif text-lg font-semibold">{fmtDay(day, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</h2>
      <span className="text-sm text-muted-foreground">{closed ? `Holiday: ${closed}. A report is not needed.` : optional ? `Optional holiday: ${optional}` : day === data.today ? "Today" : ""}</span>
    </header>
  );

  if (!member && access !== "open")
    return (
      <section className={card}>
        {heading}
        <div className="space-y-3 p-5 text-sm">
          {report ? <><p className="font-medium">{report.kind}</p><ReportLines r={report} /></> : <p className="text-muted-foreground">No report for this day.</p>}
          <p className="text-xs text-muted-foreground">{ACCESS_WORDS[access]}</p>
        </div>
      </section>
    );

  return (
    <form onSubmit={save} noValidate className={card}>
      {heading}
      <div className="space-y-5 p-5">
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
                <div className="flex items-center gap-2">
                  <ProjectPicker label={`Line ${i + 1}: project`} value={l.project} onChange={(project) => put(i, { project })} projects={data.projects} invalid={tried && !l.project} />
                  {lines.length > 1 && <Button type="button" variant="ghost" size="icon" aria-label={`Remove line ${i + 1}`} onClick={() => { touch(); setLines(lines.filter((_, j) => j !== i)); }}><Trash2 className="h-4 w-4" /></Button>}
                </div>
                <Textarea rows={2} maxLength={1000} aria-label={`Line ${i + 1}: work done`} aria-invalid={tried && !l.work.trim()} placeholder="What you did, e.g. Checked the DPR drawings and sent comments to the consultant" value={l.work} onChange={(e) => put(i, { work: e.target.value })} />
              </div>
            ))}
            <div className="flex flex-wrap items-center gap-2">
              {lines.length < MAX_LINES && <Button type="button" variant="outline" size="sm" onClick={() => { touch(); setLines([...lines, blank]); }}><Plus className="h-4 w-4" />Add another work</Button>}
              {!report && data.last && data.last.day !== day && <Button type="button" variant="ghost" size="sm" title="Copies the lines, so you only change what is different" onClick={() => { touch(); setKind(data.last!.kind); setLines(toLines(data.last!)); }}><CopyPlus className="h-4 w-4" />Copy from {fmtDay(data.last.day)}</Button>}
            </div>
          </div>
        )}

        {kind !== "Leave" && <label className="block space-y-1 text-sm"><span className="font-medium">{member ? "Problem reported" : "Any problem your lead should know about?"}</span><Textarea rows={2} maxLength={1000} placeholder="Leave empty if there is none" value={problem} onChange={(e) => { touch(); setProblem(e.target.value); }} /></label>}
        {member && <label className="block space-y-1 text-sm"><span className="font-medium">Why are you changing this?<span aria-hidden className="text-destructive"> *</span></span><Input maxLength={300} aria-invalid={tried && reason.trim().length < 3} placeholder="Printed on the report with your name" value={reason} onChange={(e) => { touch(); setReason(e.target.value); }} /></label>}
      </div>
      <footer className="flex flex-wrap items-center justify-end gap-3 border-t bg-muted/20 px-5 py-3">
        <span role="status" className={`mr-auto text-sm ${tried && wrong ? "font-medium text-destructive" : "text-muted-foreground"}`}>{tried && wrong ? wrong : member ? `You are changing ${member.name}'s report` : report ? "Saved. You can still change it." : "Not saved yet"}</span>
        <Button disabled={busy || (!!report && !changed)}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}{report ? "Save changes" : "Save report"}</Button>
      </footer>
    </form>
  );
}
