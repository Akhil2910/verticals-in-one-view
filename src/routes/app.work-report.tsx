import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, Eye, FileDown, Loader2, Pencil, Printer } from "lucide-react";
import { PageHeader } from "@/components/projects";
import { card } from "@/components/ra/common";
import { DetailsDialog } from "@/components/staff-details";
import { fmtTime, PeriodPicker } from "@/components/work";
import { WorkSheet } from "@/components/work-sheet";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { fmtDate } from "@/lib/data";
import { indiaNow } from "@/lib/room";
import { exportProblem, exportRef, lastPeriod, mergeDetails, periodProblem, periodTotals, showDays } from "@/lib/work";
import { closingQuery, exportPeriod, periodQuery, periodsQuery } from "@/lib/work.functions";

const isDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);

export const Route = createFileRoute("/app/work-report")({
  head: () => ({ meta: [{ title: "Work done report · Program Monitoring Center" }] }),
  // Someone else's report is opened from Team reports; without `person` it is the caller's own.
  validateSearch: (s: Record<string, unknown>): { person?: string; from?: string; to?: string } => ({
    ...(typeof s["person"] === "string" ? { person: s["person"] } : {}),
    ...(isDate(s["from"]) ? { from: s["from"] } : {}),
    ...(isDate(s["to"]) ? { to: s["to"] } : {}),
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(closingQuery),
  component: WorkReport,
});

function WorkReport() {
  const { me } = Route.useRouteContext();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const qc = useQueryClient();
  const today = indiaNow().date;
  const base = lastPeriod(today, useSuspenseQuery(closingQuery).data);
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
  const details = data && mergeDetails(current?.details, data.details);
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
            <header className="border-b bg-muted/40 px-5 py-3"><h2 className="font-serif text-base font-semibold">Month by month</h2><p className="text-xs text-muted-foreground">Every month from the first report, by its closing date.</p></header>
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

      {data && details && !bad && (
        <WorkSheet page="report" person={{ name: data.name, details, teams: data.teams }} from={p.from} to={p.to} today={data.today} since={data.since} reports={data.reports} holidays={data.holidays}
          reference={current ? exportRef(current) : "DRAFT"} draft={current ? null : same.length ? "changed after it was exported" : "not exported"}
          stamp={[["Reference", current ? exportRef(current) : "Not exported"], current ? ["Exported", fmtTime(current.exported_at)] : ["Status", "Draft"]]} />
      )}

      {!!data?.exports.length && (
        <section className={`${card} no-print`}>
          <header className="border-b bg-muted/40 px-5 py-3"><h2 className="font-serif text-base font-semibold">Exported reports</h2><p className="text-xs text-muted-foreground">Compare the reference with the one printed on the PDF.</p></header>
          <ul className="divide-y text-sm">
            {data.exports.map((e) => {
              return (
                <li key={e.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-2.5">
                  <button type="button" onClick={() => choose({ from: e.from_day, to: e.to_day })} className="font-medium hover:text-primary hover:underline">{fmtDate(e.from_day)} to {fmtDate(e.to_day)}</button>
                  <span className="text-muted-foreground">{exportRef(e)}, {fmtTime(e.exported_at)}</span>
                  {e.changed > 0 && <span className="inline-flex items-center gap-1 font-medium"><AlertTriangle className="h-3.5 w-3.5 text-alert" />Changed after export</span>}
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
          <DialogDescription>The PDF gets its own reference. If a day in it changes later, export it again.</DialogDescription>
          {!!t?.missing && <p className="flex items-start gap-2 rounded-lg bg-alert/10 px-3 py-2 text-sm"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-alert" /><span><b>{t.missing} {t.missing === 1 ? "day has" : "days have"} no report.</b> Write what is missing first under <Link to="/app/day" className="font-medium text-brand hover:underline">My daily report</Link>, or the PDF will say “Not filed”.</span></p>}
          <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setAsking(false)}>Cancel</Button><Button disabled={busy} onClick={doExport}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />}Export PDF</Button></div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
