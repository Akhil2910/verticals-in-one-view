import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, Eye, FileDown, Loader2, LockOpen, Pencil, Printer } from "lucide-react";
import { PageHeader } from "@/components/projects";
import { card } from "@/components/ra/common";
import { DetailsDialog } from "@/components/staff-details";
import { fmtTime, PeriodPicker } from "@/components/work";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { fmtDate } from "@/lib/data";
import { fmtDay, indiaNow } from "@/lib/room";
import { closedFor, daysOf, dayState, exportProblem, exportRef, isLocked, lastPeriod, LOCK_DAYS, mergeDetails, OTHER_WORK, periodProblem, periodTotals, showDays, type DayExport } from "@/lib/work";
import { exportPeriod, periodQuery, periodsQuery, reopenExport } from "@/lib/work.functions";

const isDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);

export const Route = createFileRoute("/app/work-report")({
  head: () => ({ meta: [{ title: "Work done report · Program Monitoring Center" }] }),
  // Someone else's report is opened from Team reports; without `person` it is the caller's own.
  validateSearch: (s: Record<string, unknown>): { person?: string; from?: string; to?: string } => ({
    ...(typeof s["person"] === "string" ? { person: s["person"] } : {}),
    ...(isDate(s["from"]) ? { from: s["from"] } : {}),
    ...(isDate(s["to"]) ? { to: s["to"] } : {}),
  }),
  component: WorkReport,
});

const bar = "border border-primary/30 bg-primary/5 px-3 py-1.5 text-left font-serif text-sm font-semibold text-primary";
const th = "border border-primary/30 bg-muted/40 px-3 py-1.5 text-left text-xs font-semibold";
const td = "border border-primary/30 px-3 py-1.5 align-top";

/** Text for the margin of a printed page, as a CSS string. */
const css = (t: string) => `"${t.replace(/[\\"<\n\r]/g, " ")}"`;

function WorkReport() {
  const { me } = Route.useRouteContext();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const qc = useQueryClient();
  const today = indiaNow().date;
  const base = lastPeriod(today);
  const [p, setP] = useState({ from: search.from ?? base.from, to: search.to ?? base.to });
  const person = search.person ?? null;
  const bad = periodProblem(p.from, p.to);
  const { data, error } = useQuery({ ...periodQuery(person, p.from, p.to), enabled: !bad });
  const periods = useQuery(periodsQuery(person));
  const [asking, setAsking] = useState(false);
  const [editing, setEditing] = useState(false);
  // Set by "Download" in the list of months: acted on once that month is on the page.
  const [wanted, setWanted] = useState(false);
  const [busy, setBusy] = useState(false);
  const choose = ({ from, to }: { from: string; to: string }) => {
    const n = { from, to };
    setP(n);
    if (!periodProblem(n.from, n.to)) navigate({ search: (s) => ({ ...s, ...n }), replace: true });
  };

  const same = data?.exports.filter((e) => e.from_day === p.from && e.to_day === p.to) ?? [];
  // The newest export of exactly this period stands for as long as nothing in it has changed.
  const current = same[0] && !same[0].changed ? same[0] : undefined;
  const t = data && periodTotals(p.from, p.to, data.today, data.since, data.reports, data.holidays);
  const leads = [...new Set(data?.teams.map((x) => x.lead).filter(Boolean))].join(", ");
  const details = data && mergeDetails(current?.details, data.details);
  // What the person left empty comes from their team.
  const officer = details?.reporting_to || leads;
  const section = details?.section || [...new Set(data?.teams.map((x) => x.vertical).filter(Boolean))].join(", ");
  const days = bad ? [] : daysOf(p.from, p.to);
  // Part of the last day's rows, so the signatures never land on a page of their own.
  const signatures = (
    <tr><td colSpan={3} className="pt-6"><div className="grid grid-cols-2 border border-primary/30 text-xs">
      <p className="px-3 pb-2 pt-14">Signature of <b>{data?.name}</b></p><p className="border-l border-primary/30 px-3 pb-2 pt-14">Signature of the reporting officer{officer && <>, <b>{officer}</b></>}</p>
    </div></td></tr>
  );
  const facts: [string, string][] = [
    ["Name", data?.name ?? ""],
    ["Designation", details?.designation || "Not given"],
    ...([["Employee ID", details?.employee_id], ["Section", section], ["Reporting to", officer]] as [string, string | null | undefined][]).filter((x): x is [string, string] => !!x[1]),
    ["Reference", current ? exportRef(current) : "Not exported"],
    current ? ["Exported", fmtTime(current.exported_at)] : ["Status", "Draft"],
  ];
  const cannot = exportProblem(p.from, p.to, today);

  const ready = !!data;
  const mustExport = !!data?.own && !current;
  useEffect(() => {
    if (!wanted || !ready) return;
    setWanted(false);
    if (mustExport) setAsking(true);
    else setTimeout(() => window.print(), 300);
  }, [wanted, ready, mustExport]);
  const editDetails = data?.own || me.role === "admin";

  async function doExport() {
    setBusy(true);
    try {
      await exportPeriod({ data: p });
      await qc.invalidateQueries({ queryKey: ["work"] });
      setAsking(false);
      // Printed once the reference is on the page and the dialog has gone.
      setTimeout(() => window.print(), 500);
    } catch (e) { toast.error((e as Error).message); }
    setBusy(false);
  }
  async function reopen(e: DayExport) {
    if (!confirm(`Reopen ${fmtDate(e.from_day)} to ${fmtDate(e.to_day)} for ${data?.name}? They can correct these days for ${LOCK_DAYS} days.`)) return;
    try {
      await reopenExport({ data: { id: e.id } });
      await qc.invalidateQueries({ queryKey: ["work"] });
      toast.success(`Reopened for ${LOCK_DAYS} days`);
    } catch (err) { toast.error((err as Error).message); }
  }

  return (
    <div className="space-y-5">
      <div className="no-print space-y-5">
        <PageHeader eyebrow="Daily work" title={data && !data.own ? `Work done report: ${data.name}` : "Monthly report"} description={data && !data.own ? "Everything this person reported in the period you choose." : "Choose a period, check it, then export it as a PDF."}>
          {data && editDetails && <Button variant="outline" onClick={() => setEditing(true)}><Pencil className="h-4 w-4" />{data.own ? "My details" : "Edit details"}</Button>}
          {data && (data.own
            ? current
              ? <Button onClick={() => window.print()}><Printer className="h-4 w-4" />Print or save PDF again</Button>
              : <Button disabled={!!cannot || busy} onClick={() => setAsking(true)}><FileDown className="h-4 w-4" />{same.length ? "Export again" : "Export PDF"}</Button>
            : <Button onClick={() => window.print()}><Printer className="h-4 w-4" />Print or save as PDF</Button>)}
        </PageHeader>
        <div className={`${card} space-y-3 p-5`}>
          <PeriodPicker {...p} today={today} onChange={choose} />
          {(bad || (data?.own && cannot)) && <p className="text-sm text-destructive">{bad ?? cannot}</p>}
          {same[0] && !current && <p className="flex items-start gap-2 rounded-lg bg-alert/10 px-3 py-2 text-sm"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-alert" />{same[0].changed} {same[0].changed === 1 ? "day was" : "days were"} changed after the PDF {exportRef(same[0])} was exported. {data?.own ? "That PDF is out of date, so export again." : "Ask for a new PDF, or use this page."}</p>}
        </div>
        {data?.own && !data.details.designation && <p className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-brand/10 px-4 py-3 text-sm">Your designation is not on the report yet.<button type="button" onClick={() => setEditing(true)} className="font-medium text-brand hover:underline">Add your details</button></p>}
        {!!periods.data?.length && (
          <section className={card}>
            <header className="border-b bg-muted/40 px-5 py-3"><h2 className="font-serif text-base font-semibold">Month by month</h2><p className="text-xs text-muted-foreground">Every month from the first report, 22nd to 21st.</p></header>
            <ul className="max-h-72 divide-y overflow-y-auto text-sm">
              {periods.data.map((m) => {
                const e = data?.exports.find((x) => x.from_day === m.from && x.to_day === m.to);
                const on = m.from === p.from && m.to === p.to;
                return (
                  <li key={m.from} className={`flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-2 ${on ? "bg-primary/5" : ""}`}>
                    <span className="w-full font-medium sm:w-52">{fmtDate(m.from)} to {fmtDate(m.to)}</span>
                    <span className="w-full text-muted-foreground sm:w-auto sm:min-w-0 sm:flex-1">{showDays(m.reports)} reported{m.running ? ", still running" : e ? e.changed ? ", changed after export" : `, exported ${fmtTime(e.exported_at)}` : ", not exported"}</span>
                    <span className="-ml-3 flex gap-1 sm:ml-0">
                      <Button variant="ghost" size="sm" onClick={() => choose(m)} aria-label={`View ${fmtDate(m.from)} to ${fmtDate(m.to)}`}><Eye className="h-4 w-4" />View</Button>
                      <Button variant="outline" size="sm" disabled={!data} onClick={() => { choose(m); setWanted(true); }} aria-label={`Download ${fmtDate(m.from)} to ${fmtDate(m.to)}`}><FileDown className="h-4 w-4" />Download</Button>
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
        {error && <p className="rounded-lg border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm">{error.message}</p>}
      </div>

      {data && t && !bad && (
        <article className="mx-auto max-w-[210mm] space-y-6 bg-white px-4 py-6 text-[13px] text-foreground shadow-md ring-1 ring-border sm:px-[14mm] sm:py-[12mm] print:max-w-none print:p-0 print:shadow-none print:ring-0">
          {/* In the page margins: whose report it is from page 2 on, and page numbers. */}
          <style>{`@media print {
            @page { margin: 16mm 12mm;
              @top-left { content: ${css(`Work Done Report (continued): ${data.name}`)}; font: 600 9pt sans-serif; color: #1a3560; }
              @top-right { content: ${css(`${fmtDate(p.from)} to ${fmtDate(p.to)} | ${current ? exportRef(current) : "DRAFT"}`)}; font: 9pt sans-serif; color: #444; }
              @bottom-left { content: "Program Monitoring Center, NIUM"; font: 8pt sans-serif; color: #666; }
              @bottom-right { content: "Page " counter(page) " of " counter(pages); font: 8pt sans-serif; color: #666; } }
            @page :first { @top-left { content: none; } @top-right { content: none; } }
          }`}</style>

          <header className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-primary pb-4">
            <img src="/nium-logo.png" alt="National Institute of Urban Management" width={433} height={116} className="h-auto w-48" />
            <div className="sm:text-right print:text-right"><h2 className="font-serif text-2xl font-bold leading-tight text-primary">Work Done Report</h2><p className="mt-1 text-sm font-medium">{fmtDate(p.from)} to {fmtDate(p.to)}</p></div>
          </header>

          {!current && <p className="rounded border-2 border-destructive px-3 py-1.5 text-center text-sm font-bold text-destructive">DRAFT: {same.length ? "changed after it was exported" : "not exported"}</p>}

          <section className="print-break border border-primary/30">
            <dl className="grid sm:grid-cols-2 print:grid-cols-2">
              {facts.map(([k, v]) => <div key={k} className="-mb-px flex gap-3 border-b border-primary/30 px-3 py-1.5 sm:odd:border-r sm:last:odd:col-span-2 sm:last:odd:border-r-0 print:odd:border-r print:last:odd:col-span-2 print:last:odd:border-r-0"><dt className="w-24 shrink-0 text-muted-foreground">{k}</dt><dd className="min-w-0 break-words font-semibold">{v}</dd></div>)}
            </dl>
            <dl className="grid grid-cols-2 border-t border-primary/30 bg-primary/5 sm:grid-cols-5 print:grid-cols-5">
              {[["Days reported", t.worked], ["Projects", t.byProject.filter(([name]) => name !== OTHER_WORK).length], ["Leave", t.leave], ["Holidays", t.closed], ["Not filed", t.missing]].map(([k, v]) => <div key={k} className="flex flex-col-reverse px-2 py-2.5 text-center sm:border-l sm:border-primary/30 sm:first:border-l-0 print:border-l print:border-primary/30 print:first:border-l-0"><dt className="text-xs text-muted-foreground">{k}</dt><dd className={`font-serif text-xl font-semibold tabular-nums ${k === "Not filed" && v ? "text-destructive" : "text-primary"}`}>{v}</dd></div>)}
            </dl>
          </section>

          {t.byProject.length > 0 && (
            <table className="w-full border-collapse">
              <thead><tr><th colSpan={2} className={bar}>1. Projects worked on</th></tr></thead>
              <tbody>
                {t.byProject.map(([name, h]) => <tr key={name} className="print-break"><td className={td}>{name}</td><td className={`${td} w-28 text-right tabular-nums`}>{showDays(h)}</td></tr>)}
              </tbody>
            </table>
          )}

          <div className="overflow-x-auto print:overflow-visible">
            {/* The heading rows repeat on every page; each day is its own body, so it stays in one piece. */}
            <table className="w-full min-w-[36rem] border-collapse print:min-w-0">
              <thead>
                <tr><th colSpan={3} className={bar}>{t.byProject.length ? "2" : "1"}. Day by day</th></tr>
                <tr><th className={`${th} w-28`}>Date</th><th className={`${th} w-[34%]`}>Project</th><th className={th}>Work done</th></tr>
              </thead>
              {days.map((d) => {
                const sign = d === p.to && signatures;
                const r = data.reports.find((x) => x.day === d);
                const state = dayState(d, data.today, data.since, r, data.holidays);
                if (!r?.entries.length)
                  return <tbody key={d} className="print-break"><tr className={state === "closed" ? "bg-muted/40" : ""}><td className={`${td} tabular-nums`}>{fmtDay(d)}</td><td colSpan={2} className={`${td} ${state === "missing" ? "font-medium text-destructive" : "text-muted-foreground"}`}>{state === "leave" ? "Leave" : state === "closed" ? closedFor(d, data.holidays) : state === "missing" ? "Not filed" : state === "due" ? "Not filed yet" : "No report"}</td></tr>{sign}</tbody>;
                return (
                  <tbody key={d} className="print-break">
                    {r.entries.map((e, i) => (
                      <tr key={i}>
                        {i === 0 && <td rowSpan={r.entries.length} className={`${td} tabular-nums`}>{fmtDay(d)}{r.kind !== "Office" && <span className="block text-xs text-muted-foreground">{r.kind}</span>}</td>}
                        <td className={`${td} font-medium`}>{e.project_name ?? OTHER_WORK}</td>
                        <td className={td}><span className="block whitespace-pre-line break-words">{e.work}</span>{i === r.entries.length - 1 && r.problem && <span className="mt-1 block whitespace-pre-line break-words text-xs"><b>Needs help:</b> {r.problem}</span>}</td>
                      </tr>
                    ))}
                    {sign}
                  </tbody>
                );
              })}
            </table>
          </div>

        </article>
      )}

      {!!data?.exports.length && (
        <section className={`${card} no-print`}>
          <header className="border-b bg-muted/40 px-5 py-3"><h2 className="font-serif text-base font-semibold">Exported reports</h2><p className="text-xs text-muted-foreground">Compare the reference with the one printed on the PDF.</p></header>
          <ul className="divide-y text-sm">
            {data.exports.map((e) => {
              // An earlier export of the same days locks this one's days too.
              const locks = data.exports.filter((x) => x.from_day <= e.from_day && x.to_day >= e.to_day).map((x) => x.locks_at).sort()[0]!;
              const locked = isLocked({ locks_at: locks }, new Date());
              return (
                <li key={e.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-2.5">
                  <button type="button" onClick={() => choose({ from: e.from_day, to: e.to_day })} className="font-medium hover:text-primary hover:underline">{fmtDate(e.from_day)} to {fmtDate(e.to_day)}</button>
                  <span className="text-muted-foreground">{exportRef(e)}, {fmtTime(e.exported_at)}</span>
                  {e.changed > 0 && <span className="inline-flex items-center gap-1 font-medium"><AlertTriangle className="h-3.5 w-3.5 text-alert" />Changed after export</span>}
                  <span className="ml-auto text-muted-foreground">{locked ? "Locked" : `Locks ${fmtTime(locks)}`}{e.reopened_by && `, reopened by ${e.reopened_by}`}</span>
                  {locked && me.role === "admin" && <Button variant="outline" size="sm" onClick={() => reopen(e)}><LockOpen className="h-4 w-4" />Reopen</Button>}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <Dialog open={editing} onOpenChange={setEditing}><DialogContent className="max-w-xl"><DetailsDialog userId={person} onDone={() => setEditing(false)} /></DialogContent></Dialog>
      <Dialog open={asking} onOpenChange={setAsking}>
        <DialogContent className="max-w-md">
          <DialogTitle className="font-serif">Export {fmtDate(p.from)} to {fmtDate(p.to)}?</DialogTitle>
          <DialogDescription>You can correct these days for {LOCK_DAYS} more days. After that they are locked, and only an admin can reopen them. Exporting again does not give more time.</DialogDescription>
          {!!t?.missing && <p className="flex items-start gap-2 rounded-lg bg-alert/10 px-3 py-2 text-sm"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-alert" /><span><b>{t.missing} {t.missing === 1 ? "day has" : "days have"} no report.</b> Write what is missing first under <Link to="/app/day" className="font-medium text-brand hover:underline">My daily report</Link>, or the PDF will say “Not filed”.</span></p>}
          <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setAsking(false)}>Cancel</Button><Button disabled={busy} onClick={doExport}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />}Export PDF</Button></div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
