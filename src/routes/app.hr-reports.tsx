import { createFileRoute, redirect } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, Eye, FileDown, Loader2, Lock } from "lucide-react";
import { PageHeader } from "@/components/projects";
import { card, Empty, selectCls } from "@/components/ra/common";
import { fmtTime } from "@/components/work";
import { bar, Facts, PageMargins, paper, SheetHeader, td, th, WorkSheet } from "@/components/work-sheet";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { fmtDate, homeFor } from "@/lib/data";
import { monthPeriod } from "@/lib/ra";
import { addDays, fmtDay } from "@/lib/room";
import { showDays } from "@/lib/work";
import { exportMonth, hrMonthQuery, hrMonthsQuery } from "@/lib/work.functions";

export const Route = createFileRoute("/app/hr-reports")({
  head: () => ({ meta: [{ title: "All employees' reports · Program Monitoring Center" }] }),
  beforeLoad: ({ context }) => {
    if (context.me.role !== "hr" && context.me.role !== "admin") throw redirect({ to: homeFor(context.me.role) });
  },
  component: HrReports,
});

const STATE = { running: "running", grace: "corrections", ready: "ready to export", exported: "exported" };

function HrReports() {
  const months = useQuery(hrMonthsQuery);
  const [picked, setPicked] = useState("");
  // Opens on the newest month that HR can work with.
  const month = picked || (months.data?.find((m) => m.state === "ready") ?? months.data?.find((m) => m.state === "exported") ?? months.data?.[0])?.month || "";
  return (
    <div className="space-y-5">
      <div className="no-print space-y-5">
        <PageHeader eyebrow="Daily work" title="All employees' reports" description="Who has filed in a month, and the work done reports of everyone as one PDF.">
          {!!months.data?.length && <select aria-label="Month" className={`${selectCls} !w-72`} value={month} onChange={(e) => setPicked(e.target.value)}>{months.data.map((m) => <option key={m.month} value={m.month}>{monthPeriod(m.month).label} ({STATE[m.state]})</option>)}</select>}
        </PageHeader>
        {months.error && <p className="rounded-lg border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm">{months.error.message}</p>}
        {months.data && !months.data.length && <div className={card}><Empty>No one has written a daily report yet.</Empty></div>}
      </div>
      {month && <Month key={month} month={month} />}
    </div>
  );
}

function Month({ month }: { month: string }) {
  const qc = useQueryClient();
  const { data, error } = useQuery(hrMonthQuery(month));
  const [q, setQ] = useState("");
  const [onlyMissing, setOnlyMissing] = useState(false);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  /** Whose sheets are on the page: everyone's, one person's, or none. */
  const [show, setShow] = useState<string | null>(null);
  const [wanted, setWanted] = useState(false);
  const label = monthPeriod(month).label;
  const exported = data?.state === "exported";
  const name = data?.people.find((p) => p.id === show)?.name;

  useEffect(() => {
    if (!wanted || !exported || !show) return;
    setWanted(false);
    // The page title becomes the name of the PDF.
    const title = document.title;
    setTimeout(() => {
      document.title = `Work done reports ${label}${name ? ` ${name}` : ""}`;
      window.addEventListener("afterprint", () => { document.title = title; }, { once: true });
      window.print();
    }, 600);
  }, [wanted, exported, show, label, name]);

  if (error) return <p className="rounded-lg border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm">{error.message}</p>;
  if (!data) return <p className="py-10 text-center text-sm text-muted-foreground">Loading…</p>;
  const print = (who: string) => { setShow(who); setWanted(true); };
  const missing = data.people.filter((p) => p.missing > 0).length;
  const empty = data.people.filter((p) => !p.worked && !p.leave).length;
  const changed = data.people.filter((p) => p.changed > 0);
  const rows = data.people.filter((p) => (!onlyMissing || p.missing > 0 || (!p.worked && !p.leave)) && `${p.name} ${p.details.section ?? ""}`.toLowerCase().includes(q.trim().toLowerCase()));
  const reference = `MWR-${month}`;
  const sheets = show === "all" ? data.people.filter((p) => p.worked || p.leave) : data.people.filter((p) => p.id === show);

  async function doExport() {
    setBusy(true);
    try {
      await exportMonth({ data: { month } });
      await qc.invalidateQueries({ queryKey: ["work"] });
      setAsking(false);
      print("all");
    } catch (e) { toast.error((e as Error).message); }
    setBusy(false);
  }

  return (
    <>
      <div className="no-print space-y-5">
        <div className={`${card} flex flex-wrap items-center gap-x-6 gap-y-3 p-5`}>
          <div className="min-w-0 flex-1 basis-72 text-sm">
            <p className="font-serif text-lg font-semibold">{label}: {fmtDate(data.from)} to {fmtDate(data.to)}</p>
            <p className="text-muted-foreground">
              {data.state === "running" ? `Closes on ${fmtDay(data.to)}. You can export it from ${fmtDay(addDays(data.until, 1))}.`
                : data.state === "grace" ? `People can still correct their reports until ${fmtDay(data.until)}. You can export it from ${fmtDay(addDays(data.until, 1))}.`
                : data.state === "ready" ? "Closed. No one can change their own report any more, so it is ready to export."
                : `Exported on ${fmtTime(data.exported_at!)} by ${data.exported_by}. Reference ${reference}.`}
            </p>
          </div>
          {exported ? <Button onClick={() => print("all")}><FileDown className="h-4 w-4" />Download everyone (PDF)</Button>
            : <Button disabled={data.state !== "ready" || !data.people.length} onClick={() => setAsking(true)}>{data.state === "ready" ? <FileDown className="h-4 w-4" /> : <Lock className="h-4 w-4" />}Export everyone (PDF)</Button>}
        </div>
        {changed.length > 0 && <p className="flex items-start gap-2 rounded-lg bg-alert/10 px-4 py-2.5 text-sm"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-alert" /><span><b>Corrected by a lead after your export:</b> {changed.map((p) => p.name).join(", ")}. Download {changed.length === 1 ? "this person's" : "these people's"} PDF again.</span></p>}

        <section className={card}>
          <header className="flex flex-wrap items-center gap-3 border-b bg-muted/40 px-5 py-3">
            <h2 className="mr-auto font-serif text-base font-semibold">Employees <span className="font-sans text-sm font-normal text-muted-foreground">({data.people.length}, {missing} with days not filed, {empty} with no report)</span></h2>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4" checked={onlyMissing} onChange={(e) => setOnlyMissing(e.target.checked)} />Only with something missing</label>
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or section" aria-label="Search name or section" className="w-52" />
          </header>
          {!rows.length ? <Empty>No one.</Empty> : (
            <div className="relative overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-muted-foreground"><tr className="border-b [&>th]:px-5 [&>th]:py-2 [&>th]:font-medium"><th>Name</th><th>Section</th><th className="text-right">Reported</th><th className="text-right">Leave</th><th className="text-right">Not filed</th>{exported && <th><span className="sr-only">Report</span></th>}</tr></thead>
                <tbody className="divide-y">
                  {rows.map((p) => (
                    <tr key={p.id} className={`[&>td]:px-5 [&>td]:py-2 ${p.id === show ? "bg-primary/5" : ""}`}>
                      <td><span className="font-medium">{p.name}</span><span className="block text-xs text-muted-foreground">{p.details.designation ?? "No designation"}{p.changed > 0 && <b className="text-foreground">, corrected after export</b>}</span></td>
                      <td>{p.details.section || p.teams.map((t) => t.vertical).filter(Boolean).join(", ") || <span className="text-muted-foreground">None</span>}</td>
                      <td className="text-right tabular-nums">{p.worked}</td><td className="text-right tabular-nums">{p.leave}</td>
                      <td className={`text-right tabular-nums ${p.missing ? "font-medium text-destructive" : ""}`}>{p.since ? p.missing : <span className="text-xs text-muted-foreground">Not in a team</span>}</td>
                      {exported && <td className="whitespace-nowrap text-right"><Button variant="ghost" size="sm" aria-label={`View ${p.name}`} onClick={() => setShow(p.id)}><Eye className="h-4 w-4" />View</Button><Button variant="outline" size="sm" aria-label={`Download ${p.name}`} onClick={() => print(p.id)}><FileDown className="h-4 w-4" />PDF</Button></td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {exported && show === "all" && (
        <article className={paper} style={{ page: "cover" }}>
          <PageMargins page="cover" left={`Work Done Reports: ${label}`} right={`${fmtDate(data.from)} to ${fmtDate(data.to)} | ${reference}`} last={!sheets.length} />
          <SheetHeader title="Work Done Reports" from={data.from} to={data.to} />
          <Facts facts={[["Month", label], ["Reference", reference], ["Exported", fmtTime(data.exported_at!)], ["Exported by", data.exported_by ?? ""]]}
            counts={[["Employees", data.people.length], ["Days reported", data.people.reduce((n, p) => n + p.worked, 0)], ["Leave", data.people.reduce((n, p) => n + p.leave, 0)], ["Not filed", data.people.reduce((n, p) => n + p.missing, 0)], ["No report", empty]]} />
          <table className="w-full border-collapse">
            <thead>
              <tr><th colSpan={6} className={bar}>Employees</th></tr>
              <tr><th className={`${th} w-10`}>No.</th><th className={th}>Name and designation</th><th className={th}>Section</th><th className={`${th} w-20`}>Reported</th><th className={`${th} w-16`}>Leave</th><th className={`${th} w-20`}>Not filed</th></tr>
            </thead>
            <tbody>{data.people.map((p, i) => (
              <tr key={p.id} className="print-break"><td className={td}>{i + 1}</td><td className={td}><b className="font-semibold">{p.name}</b>{p.details.designation && <span className="block text-xs text-muted-foreground">{p.details.designation}</span>}</td><td className={td}>{p.details.section || p.teams.map((t) => t.vertical).filter(Boolean).join(", ")}</td><td className={`${td} tabular-nums`}>{p.worked}</td><td className={`${td} tabular-nums`}>{p.leave}</td><td className={`${td} tabular-nums ${p.missing ? "font-medium text-destructive" : ""}`}>{p.since ? p.missing : "No team"}</td></tr>
            ))}</tbody>
          </table>
        </article>
      )}
      {exported && sheets.map((p, i) => (
        <WorkSheet key={p.id} page={`sheet${i}`} newPage={show === "all"} last={i === sheets.length - 1} person={p} from={data.from} to={data.to} today={data.today} since={p.since} reports={data.reports.filter((r) => r.user_id === p.id)} holidays={data.holidays}
          reference={reference} stamp={[["Reference", reference], ["Exported", fmtTime(data.exported_at!)]]} />
      ))}

      <Dialog open={asking} onOpenChange={setAsking}>
        <DialogContent className="max-w-md">
          <DialogTitle className="font-serif">Export {label} for everyone?</DialogTitle>
          <DialogDescription>{fmtDate(data.from)} to {fmtDate(data.to)}, {data.people.length} {data.people.length === 1 ? "employee" : "employees"}. This fixes the month for good: its closing date can't change, and only a team's lead can still correct a report.</DialogDescription>
          {(missing > 0 || empty > 0) && <p className="flex items-start gap-2 rounded-lg bg-alert/10 px-3 py-2 text-sm"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-alert" /><span><b>{missing} {missing === 1 ? "person has" : "people have"} days not filed</b>{missing > 0 && ` (${showDays(data.people.reduce((n, p) => n + p.missing, 0))} in all)`}, and {empty} wrote no report. Their leads can still add these.</span></p>}
          <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setAsking(false)}>Cancel</Button><Button disabled={busy} onClick={doExport}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />}Export PDF</Button></div>
        </DialogContent>
      </Dialog>
    </>
  );
}
