import { createFileRoute, Link } from "@tanstack/react-router";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { AlertTriangle, FileDown } from "lucide-react";
import { DayForm, type DayFormData } from "@/components/day-form";
import { PageHeader } from "@/components/projects";
import { MonthCalendar } from "@/components/work";
import { Button } from "@/components/ui/button";
import { monthOf } from "@/lib/ra";
import { fmtDay, indiaNow } from "@/lib/room";
import { dayState, showDays, type DayReport } from "@/lib/work";
import { myMonthQuery } from "@/lib/work.functions";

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
      {own.data?.open.map((p) => {
        const over = own.data.today > p.to;
        // The month that is closing in a day or two stands out; the running one is only a note.
        return (
          <p key={p.month} className={`flex items-start gap-2 rounded-lg px-4 py-2.5 text-sm ${over ? "bg-alert/10" : "bg-brand/10"}`}>
            {over && <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-alert" />}
            <span>{over ? <><b>Reports of {fmtDay(p.from)} to {fmtDay(p.to)} close on {fmtDay(p.until)}.</b> After that only your lead can change them.</> : <>Reports from {fmtDay(p.from)} close on {fmtDay(p.to)}. You can correct them until {fmtDay(p.until)}.</>}{p.missing > 0 && <b className="text-destructive"> {showDays(p.missing)} not filed.</b>}</span>
          </p>
        );
      })}
      <div className="grid items-start gap-5 lg:grid-cols-[21rem_minmax(0,1fr)]">
        <div className="order-last space-y-3 lg:order-none">
          {shown.data && <MonthCalendar month={month} onMonth={setMonth} today={shown.data.today} since={shown.data.since} reports={shown.data.reports} holidays={shown.data.holidays} picked={day} onPick={go} />}
          {missing > 0 && <p className="text-sm text-muted-foreground"><b className="text-destructive">{missing} {missing === 1 ? "day" : "days"} not filed</b> this month.</p>}
        </div>
        {own.data ? <DayForm key={`${day}-${report?.updated_at ?? "new"}`} day={day} report={report} data={own.data} onDirty={setDirty} /> : !error && <p className="py-10 text-center text-sm text-muted-foreground">Loading…</p>}
      </div>
    </div>
  );
}

const readers = (teams: { lead: string | null; vertical: string | null }[]) => [...new Set(teams.flatMap((t) => [t.lead ?? "your team's lead", ...(t.vertical ? [`the head of ${t.vertical}`] : [])]))].join(", ");

type MonthData = DayFormData & { since: string | null; reports: DayReport[] };

function daysMissing(d: MonthData, month: string) {
  let n = 0;
  for (let i = 1; i <= 31; i++) {
    const day = `${month}-${String(i).padStart(2, "0")}`;
    if (day < d.today && !Number.isNaN(Date.parse(day)) && dayState(day, d.today, d.since, d.reports.find((r) => r.day === day), d.holidays) === "missing") n++;
  }
  return n;
}
