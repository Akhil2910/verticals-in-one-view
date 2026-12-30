import { createFileRoute, redirect } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/projects";
import { card, selectCls } from "@/components/ra/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fmtDate, homeFor } from "@/lib/data";
import { addMonths, monthPeriod } from "@/lib/ra";
import { addDays, fmtDay, indiaNow } from "@/lib/room";
import { closingProblem, GRACE_DAYS, monthState, periodFor, periodOn, type Closing } from "@/lib/work";
import { closingQuery, saveClosing, saveUsualDay } from "@/lib/work.functions";

export const Route = createFileRoute("/app/admin/closing")({
  head: () => ({ meta: [{ title: "Closing dates · Program Monitoring Center" }] }),
  beforeLoad: ({ context }) => {
    if (context.me.role !== "admin") throw redirect({ to: homeFor(context.me.role) });
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(closingQuery),
  component: ClosingDates,
});

const nth = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th"}`;
const STATE = { running: "Open", grace: "Last days for corrections", ready: "Closed, waiting for HR", exported: "Exported by HR" };

function ClosingDates() {
  const { data: c } = useSuspenseQuery(closingQuery);
  const qc = useQueryClient();
  const today = indiaNow().date;
  const now = periodOn(today, c).month;
  const [usual, setUsual] = useState(c.usual);
  const [busy, setBusy] = useState(false);
  async function act(work: () => Promise<unknown>, done: string) {
    setBusy(true);
    try {
      await work();
      await qc.invalidateQueries({ queryKey: ["work"] });
      toast.success(done);
    } catch (e) { toast.error((e as Error).message); }
    setBusy(false);
  }
  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Administration" title="Closing dates" description={`When each month's daily reports close. People can write and correct them for ${GRACE_DAYS} more days; then only a team's lead can, and HR can export them.`} />
      <form onSubmit={(e) => { e.preventDefault(); act(() => saveUsualDay({ data: { day: usual } }), "Usual closing day saved"); }} className={`${card} flex flex-wrap items-end gap-3 p-5`}>
        <label className="space-y-1 text-sm"><span className="block font-medium">Usual closing day of every month</span>
          <select className={`${selectCls} !w-56`} value={usual} onChange={(e) => setUsual(Number(e.target.value))}>{Array.from({ length: 31 }, (_, i) => <option key={i} value={i + 1}>{i === 30 ? "Last day of the month" : nth(i + 1)}</option>)}</select>
        </label>
        <Button disabled={busy || usual === c.usual}>Save</Button>
        <p className="basis-full text-xs text-muted-foreground">Months that are over, and months given their own date below, do not move.</p>
      </form>
      <section className={card}>
        <header className="border-b bg-muted/40 px-5 py-3"><h2 className="font-serif text-base font-semibold">Month by month</h2><p className="text-xs text-muted-foreground">Change one month when its usual day does not suit, for example because of a holiday.</p></header>
        <ul className="divide-y text-sm">{[-1, 0, 1, 2, 3].map((i) => addMonths(now, i)).map((m) => <MonthRow key={`${m}-${periodFor(m, c).to}`} month={m} c={c} today={today} busy={busy} onSave={(day) => act(() => saveClosing({ data: { month: m, day } }), "Closing date saved")} />)}</ul>
      </section>
    </div>
  );
}

function MonthRow({ month, c, today, busy, onSave }: { month: string; c: Closing; today: string; busy: boolean; onSave: (day: string) => void }) {
  const p = periodFor(month, c);
  const [day, setDay] = useState(p.to);
  const state = monthState(p, today, c);
  const changed = day !== p.to;
  const wrong = changed ? (day ? closingProblem(month, day, today, c) : "Choose a date.") : null;
  const until = day && !wrong ? addDays(day, GRACE_DAYS) : p.until;
  return (
    <li className="flex flex-wrap items-center gap-x-6 gap-y-2 px-5 py-3">
      <div className="w-full sm:w-52"><p className="font-medium">{monthPeriod(month).label}</p><p className="text-xs text-muted-foreground">{fmtDate(p.from)} to {fmtDate(day && !wrong ? day : p.to)}</p></div>
      <form onSubmit={(e) => { e.preventDefault(); if (changed && !wrong) onSave(day); }} className="flex items-center gap-2">
        <Input type="date" aria-label={`Closing date of ${monthPeriod(month).label}`} className="w-40" value={day} disabled={state === "exported"} onChange={(e) => setDay(e.target.value)} />
        {changed && <Button size="sm" disabled={busy || !!wrong}>Save</Button>}
      </form>
      <p className="min-w-0 flex-1 basis-56 text-muted-foreground">{wrong ? <span className="text-destructive">{wrong}</span> : <>Corrections until <b className="font-medium text-foreground">{fmtDay(until)}</b>, HR from <b className="font-medium text-foreground">{fmtDay(addDays(until, 1))}</b></>}</p>
      <span className="text-xs font-medium">{state === "running" && p.from > today ? "Not started" : STATE[state]}</span>
    </li>
  );
}
