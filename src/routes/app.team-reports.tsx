import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { keepPreviousData, useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { ChevronLeft, ChevronRight, FileDown, FileSpreadsheet } from "lucide-react";
import { DayForm } from "@/components/day-form";
import { PageHeader } from "@/components/projects";
import { card, Empty, selectCls } from "@/components/ra/common";
import { MonthCalendar, PeriodPicker, ReportLines } from "@/components/work";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { fmtDate, homeFor } from "@/lib/data";
import { monthOf } from "@/lib/ra";
import { addDays, fmtDay, indiaNow } from "@/lib/room";
import { readsProjects } from "@/lib/types";
import { closedFor, dayAccess, dayState, lastPeriod, optionalOn, OTHER_WORK, periodProblem, periodTotals, type DayReport, type DayState } from "@/lib/work";
import { closingQuery, getTeamPeriod, personMonthQuery, teamDayQuery } from "@/lib/work.functions";
import { downloadXlsx, type Cell } from "@/lib/xlsx";

export const Route = createFileRoute("/app/team-reports")({
  head: () => ({ meta: [{ title: "Team reports · Program Monitoring Center" }] }),
  beforeLoad: ({ context }) => {
    if (!context.me.leadsTeam && !readsProjects(context.me.role)) throw redirect({ to: homeFor(context.me.role) });
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(closingQuery),
  component: TeamReports,
});

type Row = { id: string; name: string; teams: { id: string; name: string }[]; report: DayReport | undefined; state: DayState; missed: number };
const VIEWS: { key: string; label: string; test: (r: Row) => boolean }[] = [
  { key: "all", label: "Everyone", test: () => true },
  { key: "filled", label: "Filed", test: (r) => r.state === "filled" },
  { key: "missing", label: "Not filed", test: (r) => r.state === "missing" || r.state === "due" },
  { key: "leave", label: "On leave", test: (r) => r.state === "leave" },
  { key: "help", label: "Needs help", test: (r) => !!r.report?.problem },
];

function TeamReports() {
  const now = indiaNow().date;
  const [day, setDay] = useState(now);
  const [team, setTeam] = useState("");
  const [view, setView] = useState("all");
  const [exporting, setExporting] = useState(false);
  const [person, setPerson] = useState<{ id: string; name: string } | null>(null);
  const { data, error, isPlaceholderData } = useQuery({ ...teamDayQuery(day), placeholderData: keepPreviousData });

  const rows: Row[] = (data?.people ?? [])
    .filter((p) => !team || p.teams.some((t) => t.id === team))
    .map((p) => {
      const own = data!.reports.filter((r) => r.user_id === p.id);
      const report = own.find((r) => r.day === day);
      let missed = 0;
      for (let d = data!.from; d < day; d = addDays(d, 1)) if (dayState(d, data!.today, p.since, own.find((r) => r.day === d), data!.holidays) === "missing") missed++;
      return { ...p, report, state: dayState(day, data!.today, p.since, report, data!.holidays), missed };
    });
  const closed = data && closedFor(day, data.holidays);
  const optional = data && optionalOn(day, data.holidays);
  const shown = rows.filter(VIEWS.find((v) => v.key === view)!.test);

  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Daily work" title="Team reports" description="Who has written their daily report, what they did, and who needs help.">
        {!!data?.people.length && <Button variant="outline" onClick={() => setExporting(true)}><FileDown className="h-4 w-4" />Export a period</Button>}
      </PageHeader>
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="icon" aria-label="Previous day" onClick={() => setDay(addDays(day, -1))}><ChevronLeft className="h-4 w-4" /></Button>
        <Input type="date" aria-label="Day" value={day} max={now} onChange={(e) => e.target.value && e.target.value <= now && setDay(e.target.value)} className="w-40" />
        <Button variant="outline" size="icon" aria-label="Next day" disabled={day >= now} onClick={() => setDay(addDays(day, 1))}><ChevronRight className="h-4 w-4" /></Button>
        {day !== now && <Button variant="outline" onClick={() => setDay(now)}>Today</Button>}
        {(data?.teams.length ?? 0) > 1 && <select aria-label="Team" className={`${selectCls} sm:ml-auto sm:!w-64`} value={team} onChange={(e) => setTeam(e.target.value)}><option value="">All teams</option>{data!.teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>}
      </div>
      <div className="flex flex-wrap items-baseline gap-x-3">
        <h2 className="font-serif text-lg font-semibold">{fmtDay(day, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</h2>
        {(closed || optional) && <span className="text-sm text-muted-foreground">{closed ? `Holiday: ${closed}` : `Optional holiday: ${optional}`}</span>}
      </div>
      {error && <p className="rounded-lg border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm">{error.message}</p>}
      {data && !data.people.length && <div className={card}><Empty>No one is in a team yet. <Link to="/app/teams" className="font-medium text-brand hover:underline">Set up teams</Link></Empty></div>}
      {rows.length > 0 && (
        <>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Show">
            {VIEWS.map((v) => (
              <button key={v.key} type="button" aria-pressed={view === v.key} onClick={() => setView(v.key)} className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${view === v.key ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-accent"}`}>
                {v.label}<span className="ml-1.5 tabular-nums opacity-75">{rows.filter(v.test).length}</span>
              </button>
            ))}
          </div>
          <ul className={`${card} divide-y ${isPlaceholderData ? "opacity-60" : ""}`}>
            {!shown.length && <li><Empty>No one.</Empty></li>}
            {shown.map((r) => (
              <li key={r.id} className="space-y-2 px-5 py-4">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <button type="button" onClick={() => setPerson(r)} className="font-medium hover:text-primary hover:underline">{r.name}</button>
                  <span className="text-xs text-muted-foreground">{r.teams.map((t) => t.name).join(", ")}</span>
                  <span className="ml-auto flex items-baseline gap-3 text-sm">
                    {r.missed > 0 && <span className="text-xs text-muted-foreground" title="Working days without a report in the 30 days before">{r.missed} missed in 30 days</span>}
                    {r.report ? <span className="font-medium">{r.report.kind}</span>
                      : <span className={r.state === "missing" ? "font-medium text-destructive" : "text-muted-foreground"}>{r.state === "missing" ? "Not filed" : r.state === "due" ? "Not filed yet" : r.state === "closed" ? "Holiday" : "Not in a team then"}</span>}
                  </span>
                </div>
                {r.report && <ReportLines r={r.report} />}
              </li>
            ))}
          </ul>
        </>
      )}
      <Dialog open={exporting} onOpenChange={setExporting}><DialogContent className="max-w-2xl">{data && <ExportTeams today={data.today} teams={data.teams} team={team} />}</DialogContent></Dialog>
      <Dialog open={!!person} onOpenChange={(o) => !o && setPerson(null)}><DialogContent className="max-h-[92dvh] max-w-3xl overflow-y-auto">{person && <PersonMonth key={person.id} person={person} start={monthOf(day)} />}</DialogContent></Dialog>
    </div>
  );
}

/** Excel files of everyone's reports. */
function ExportTeams({ today, teams, team: start }: { today: string; teams: { id: string; name: string }[]; team: string }) {
  const [p, setP] = useState<{ from: string; to: string }>(lastPeriod(today, useSuspenseQuery(closingQuery).data));
  const [team, setTeam] = useState(start);
  const [busy, setBusy] = useState(false);
  const wrong = periodProblem(p.from, p.to, 92);
  async function download(kind: "summary" | "lines") {
    setBusy(true);
    try {
      const d = await getTeamPeriod({ data: p });
      const people = d.people.filter((x) => !team || x.teams.some((t) => t.id === team));
      const header = kind === "summary" ? ["Name", "Teams", "Days reported", "Leave", "Not filed"] : ["Name", "Date", "Day", "Type", "Project", "Work done", "Needs help"];
      const rows = people.flatMap((x): Cell[][] => {
        const own = d.reports.filter((r) => r.user_id === x.id).sort((a, b) => a.day.localeCompare(b.day));
        if (kind === "summary") {
          const t = periodTotals(p.from, p.to, d.today, x.since, own, d.holidays);
          return [[x.name, x.teams.map((k) => k.name).join(", "), t.worked, t.leave, t.missing]];
        }
        return own.flatMap((r): Cell[][] => {
          const first: Cell[] = [x.name, fmtDate(r.day), fmtDay(r.day, { weekday: "short" }), r.kind];
          return r.entries.length ? r.entries.map((e, i) => [...first, e.project_name ?? OTHER_WORK, e.work, i ? null : r.problem]) : [[...first, null, null, r.problem]];
        });
      });
      if (!rows.length) toast.error("No reports in this period.");
      else downloadXlsx(`Daily work ${kind === "summary" ? "summary" : "details"} ${p.from} to ${p.to}.xlsx`, "Daily work", header, rows);
    } catch (e) { toast.error((e as Error).message); }
    setBusy(false);
  }
  return (
    <div className="space-y-5">
      <div><DialogTitle className="font-serif">Export a period</DialogTitle><DialogDescription>For one person's PDF, click their name in the list.</DialogDescription></div>
      <PeriodPicker {...p} today={today} onChange={setP} />
      {teams.length > 1 && <label className="block space-y-1 text-sm"><span className="font-medium">Team</span><select className={selectCls} value={team} onChange={(e) => setTeam(e.target.value)}><option value="">All teams</option>{teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>}
      {wrong && <p className="text-sm text-destructive">{wrong}</p>}
      <div className="flex flex-wrap gap-2">
        <Button disabled={busy || !!wrong} onClick={() => download("summary")}><FileSpreadsheet className="h-4 w-4" />Summary, one row per person</Button>
        <Button variant="outline" disabled={busy || !!wrong} onClick={() => download("lines")}><FileSpreadsheet className="h-4 w-4" />All work done</Button>
      </div>
    </div>
  );
}

function PersonMonth({ person, start }: { person: { id: string; name: string }; start: string }) {
  const [month, setMonth] = useState(start);
  const [day, setDay] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const go = (d: string | null) => { if (dirty && !confirm("Leave this day without saving what you wrote?")) return; setDirty(false); setDay(d); };
  const { data, error } = useQuery({ ...personMonthQuery(person.id, month), placeholderData: keepPreviousData });
  const canFix = (d: string) => !!data?.correct && d >= data.correct.since && dayAccess(d, data.today, data.closing) === "closed";
  const report = data?.reports.find((r) => r.day === day);
  return (
    <div className="space-y-4">
      <div><DialogTitle className="font-serif">{person.name}</DialogTitle><DialogDescription>{data ? `${data.reports.length} ${data.reports.length === 1 ? "report" : "reports"} this month` : "Loading…"}</DialogDescription><Button asChild variant="outline" size="sm" className="mt-3"><Link to="/app/work-report" search={{ person: person.id }}><FileDown className="h-4 w-4" />Report for a period (PDF)</Link></Button></div>
      {error && <p className="text-sm text-destructive">{error.message}</p>}
      {data && (
        <div className="grid items-start gap-4 sm:grid-cols-[18rem_minmax(0,1fr)]">
          <MonthCalendar month={month} onMonth={(m) => { if (dirty && !confirm("Leave this day without saving what you wrote?")) return; setDirty(false); setDay(null); setMonth(m); }} today={data.today} since={data.person.since} reports={data.reports} holidays={data.holidays} {...(data.correct ? { picked: day ?? undefined, onPick: go } : {})} />
          {day && data.correct ? (
            <div className="space-y-2">
              <Button variant="ghost" size="sm" onClick={() => go(null)}><ChevronLeft className="h-4 w-4" />All reports of the month</Button>
              {canFix(day) ? <DayForm key={`${day}-${report?.updated_at ?? "new"}`} day={day} report={report} data={{ today: data.today, holidays: data.holidays, closing: data.closing, projects: data.correct.projects, last: null }} onDirty={setDirty} member={person} onSaved={() => setDay(null)} />
                : <div className="space-y-2 text-sm"><p className="font-medium">{fmtDay(day)}</p>{report && <ReportLines r={report} />}<p className="text-muted-foreground">{day < data.correct.since ? "This person was not in your team then." : "This month is still open, so only the person can change it. You can after it closes."}</p></div>}
            </div>
          ) : <ul className="space-y-4">
            {data.correct && <li className="rounded-lg bg-brand/10 px-3 py-2 text-sm">You lead this person's team. Click a day of a closed month to correct it.</li>}
            {!data.reports.length && <li className="text-sm text-muted-foreground">No reports this month.</li>}
            {data.reports.map((r) => (
              <li key={r.id} className="space-y-1.5">
                <p className="text-sm font-medium">{fmtDay(r.day)} <span className="font-normal text-muted-foreground">{r.kind}</span></p>
                <ReportLines r={r} />
              </li>
            ))}
          </ul>}
        </div>
      )}
    </div>
  );
}
