// Parts shared by the daily report, team reports and teams pages.
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { AlertTriangle, CheckCircle2, ChevronLeft, ChevronRight, Clock, Search } from "lucide-react";
import { card } from "@/components/ra/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fmtDate } from "@/lib/data";
import { addMonths, monthOf, monthPeriod } from "@/lib/ra";
import { addDays, fmtDay } from "@/lib/room";
import { closedFor, dayState, hoursOf, lastPeriod, optionalOn, OTHER_WORK, showHours, type DayReport, type DayState, type Holiday } from "@/lib/work";
import { getProjectHours } from "@/lib/work.functions";

const CELL: Record<DayState, string> = {
  filled: "bg-completed/15 text-foreground ring-completed/40",
  leave: "bg-brand/10 text-foreground ring-brand/30",
  closed: "bg-muted text-muted-foreground ring-transparent",
  missing: "bg-destructive/10 text-destructive ring-destructive/40",
  due: "bg-card text-foreground ring-brand",
  none: "bg-card text-muted-foreground ring-border",
};
const LEGEND: [DayState, string][] = [["filled", "Report filed"], ["missing", "Not filed"], ["leave", "Leave"], ["closed", "Holiday"]];

/** One month of a person's reports. Weeks start on Sunday, as in the government calendar. */
export function MonthCalendar({ month, onMonth, today, since, reports, holidays, picked, onPick }: {
  month: string;
  onMonth: (m: string) => void;
  today: string;
  since: string | null;
  reports: DayReport[];
  holidays: Holiday[];
  picked?: string | undefined;
  onPick?: (day: string) => void;
}) {
  const { from, to, label } = monthPeriod(month);
  const days: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) days.push(d);
  const lead = new Date(`${from}T00:00:00Z`).getUTCDay();
  return (
    <div className={`${card} p-4`}>
      <div className="mb-3 flex items-center justify-between">
        <Button type="button" variant="ghost" size="icon" aria-label="Previous month" onClick={() => onMonth(addMonths(month, -1))}><ChevronLeft className="h-4 w-4" /></Button>
        <h2 className="font-serif text-base font-semibold">{label}</h2>
        <Button type="button" variant="ghost" size="icon" aria-label="Next month" onClick={() => onMonth(addMonths(month, 1))}><ChevronRight className="h-4 w-4" /></Button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => <span key={d} className="pb-1 text-[11px] font-medium text-muted-foreground">{d}</span>)}
        {Array.from({ length: lead }, (_, i) => <span key={i} />)}
        {days.map((d) => {
          const state = dayState(d, today, since, reports.find((r) => r.day === d), holidays);
          const optional = optionalOn(d, holidays);
          const word = state === "closed" ? closedFor(d, holidays) : state === "filled" ? "Report filed" : state === "leave" ? "Leave" : state === "missing" ? "Not filed" : state === "due" ? "Today" : "";
          const title = [fmtDay(d), word, optional && `Optional holiday: ${optional}`].filter(Boolean).join(" · ");
          const cls = `relative flex aspect-square items-center justify-center rounded-md text-sm font-medium tabular-nums ring-1 ring-inset ${CELL[state]} ${picked === d ? "outline-2 outline-offset-1 outline-primary" : ""}`;
          const inside = <>{Number(d.slice(8))}{optional && <span className="absolute bottom-1 h-1 w-1 rounded-full bg-brand" />}</>;
          return onPick
            ? <button key={d} type="button" title={title} aria-label={title} aria-pressed={picked === d} disabled={d > today} onClick={() => onPick(d)} className={`${cls} transition hover:brightness-95 disabled:cursor-default disabled:hover:brightness-100`}>{inside}</button>
            : <span key={d} title={title} className={cls}>{inside}</span>;
        })}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {LEGEND.map(([s, l]) => <li key={s} className="flex items-center gap-1.5"><span className={`h-3 w-3 rounded-sm ring-1 ring-inset ${CELL[s]}`} />{l}</li>)}
        <li className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-brand" />Optional holiday</li>
      </ul>
    </div>
  );
}

export const fmtTime = (t: string) => new Date(t).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });

/** Any two dates, with the office's 22nd to 21st period one click away. */
export function PeriodPicker({ from, to, today, onChange }: { from: string; to: string; today: string; onChange: (p: { from: string; to: string }) => void }) {
  const last = lastPeriod(today);
  const m = monthOf(today);
  const quick = [
    { label: "Last 22nd to 21st", ...last },
    { label: "Since the 22nd", from: addDays(last.to, 1), to: today },
    { label: "This month", from: `${m}-01`, to: today },
    { label: "Last month", from: monthPeriod(addMonths(m, -1)).from, to: monthPeriod(addMonths(m, -1)).to },
  ].filter((q) => q.from <= q.to);
  return (
    <div className="flex flex-wrap items-end gap-3">
      <label className="space-y-1 text-sm"><span className="block font-medium">From</span><Input type="date" value={from} onChange={(e) => onChange({ from: e.target.value, to })} className="w-40" /></label>
      <label className="space-y-1 text-sm"><span className="block font-medium">To</span><Input type="date" value={to} max={today} onChange={(e) => onChange({ from, to: e.target.value })} className="w-40" /></label>
      <div className="flex flex-wrap gap-2">
        {quick.map((q) => <button key={q.label} type="button" aria-pressed={q.from === from && q.to === to} onClick={() => onChange({ from: q.from, to: q.to })} className={`rounded-full border px-3 py-1.5 text-sm transition ${q.from === from && q.to === to ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-accent"}`}>{q.label}</button>)}
      </div>
    </div>
  );
}

/** What one report says, for reading. */
export function ReportLines({ r }: { r: DayReport }) {
  return (
    <div className="@container space-y-2 text-sm">
      {r.entries.length > 0 && (
        <ul className="divide-y rounded-lg border">
          {r.entries.map((e, i) => (
            <li key={i} className="grid gap-x-4 gap-y-1 px-3 py-2 @xl:grid-cols-[14rem_minmax(0,1fr)_auto]">
              <span className="font-medium">{e.project_name ?? OTHER_WORK}</span>
              <span className="whitespace-pre-line break-words">{e.work}</span>
              <span className="flex items-center gap-3 text-xs text-muted-foreground @xl:justify-end">
                <span className="tabular-nums">{showHours(e.hours)}</span>
                {e.done ? <span className="inline-flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5 text-completed" />Done</span> : <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" />In progress</span>}
              </span>
            </li>
          ))}
        </ul>
      )}
      {r.problem && <p className="flex items-start gap-2 rounded-lg bg-alert/10 px-3 py-2"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-alert" /><span className="whitespace-pre-line break-words"><b>Needs help:</b> {r.problem}</span></p>}
    </div>
  );
}

/** Ticking several names from a list that can be long. */
export function PickMany({ label, options, value, onChange, empty }: { label: string; options: { id: string; name: string; note?: string }[]; value: string[]; onChange: (ids: string[]) => void; empty: string }) {
  const [q, setQ] = useState("");
  const has = new Set(value);
  // Those chosen when the list opened come first; the order then holds still while ticking.
  const [first] = useState(has);
  const shown = options.filter((o) => `${o.name} ${o.note ?? ""}`.toLowerCase().includes(q.trim().toLowerCase())).sort((a, b) => Number(first.has(b.id)) - Number(first.has(a.id)));
  return (
    <fieldset className="space-y-1.5 text-sm">
      <legend className="mb-1.5 font-medium">{label} <span className="font-normal text-muted-foreground">({value.length} chosen)</span></legend>
      <div className="relative"><Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" aria-label={`Search ${label.toLowerCase()}`} className="pl-8" /></div>
      <ul className="h-48 divide-y overflow-y-auto rounded-md border bg-card">
        {!shown.length && <li className="p-4 text-center text-muted-foreground">{options.length ? "No match." : empty}</li>}
        {shown.map((o) => (
          <li key={o.id}>
            <label className="flex cursor-pointer items-start gap-2.5 px-3 py-2 hover:bg-accent">
              <input type="checkbox" className="mt-0.5 h-4 w-4" checked={has.has(o.id)} onChange={(e) => onChange(e.target.checked ? [...value, o.id] : value.filter((x) => x !== o.id))} />
              <span className="min-w-0"><span className="block">{o.name}</span>{o.note && <span className="block text-xs text-muted-foreground">{o.note}</span>}</span>
            </label>
          </li>
        ))}
      </ul>
    </fieldset>
  );
}

/** Hours that daily reports give to one project. Shown only once there are some. */
export function ProjectHours({ projectId }: { projectId: string }) {
  const { data } = useQuery({ queryKey: ["work", "project", projectId], queryFn: () => getProjectHours({ data: { project_id: projectId } }) });
  if (!data?.length) return null;
  return (
    <section className={card}>
      <header className="flex flex-wrap items-baseline justify-between gap-2 border-b bg-muted/40 px-5 py-3">
        <h2 className="font-serif text-base font-semibold">Hours from daily reports</h2>
        <span className="text-sm font-semibold tabular-nums">{showHours(hoursOf(data))}</span>
      </header>
      <ul className="divide-y text-sm">
        {data.map((h, i) => <li key={i} className="flex justify-between gap-4 px-5 py-2.5"><span>{h.name}<span className="text-muted-foreground"> · last on {fmtDate(h.last)}</span></span><span className="tabular-nums">{showHours(h.hours)}</span></li>)}
      </ul>
    </section>
  );
}
