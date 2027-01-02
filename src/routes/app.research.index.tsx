import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Download } from "lucide-react";
import { DetailsForm } from "@/components/ra/details-form";
import { card, selectCls, StateTag, TargetTag, targetWord } from "@/components/ra/common";
import { PageHeader } from "@/components/projects";
import { Button } from "@/components/ui/button";
import { fmtDate } from "@/lib/data";
import { COUNTING_FROM, monthOf, monthPeriod, monthsBetween, quarterOf, quarterPeriod, STATES } from "@/lib/ra";
import { raListQuery, type RaRow } from "@/lib/ra.functions";
import { indiaNow } from "@/lib/room";
import { downloadXlsx } from "@/lib/xlsx";

export const Route = createFileRoute("/app/research/")({
  head: () => ({ meta: [{ title: "Research Associates · Program Monitoring Center" }] }),
  beforeLoad: ({ context }) => {
    if (context.me.role === "research_associate" && context.me.raId) throw redirect({ to: "/app/research/$id", params: { id: context.me.raId } });
  },
  component: Page,
});

function Page() {
  // An RA gets this far only until they have filled in their details.
  return Route.useRouteContext().me.role === "research_associate" ? <DetailsForm /> : <Board />;
}

/** The six counts. Each shows flags; targets still open are given as "not yet". */
const COUNTS: { key: string; label: string; tone: string; test: (r: RaRow) => boolean; open?: (r: RaRow) => boolean }[] = [
  { key: "none", label: "No work given", tone: "text-destructive", test: (r) => r.state === "none" },
  { key: "free", label: "Has free time", tone: "text-amber-700", test: (r) => r.state === "free" },
  { key: "month", label: "No output this month", tone: "text-destructive", test: (r) => r.month.state === "flagged", open: (r) => r.month.state === "not_yet" },
  { key: "quarter", label: "Quarterly target not met", tone: "text-destructive", test: (r) => r.quarter.state === "flagged", open: (r) => r.quarter.state === "not_yet" },
  { key: "year", label: "Not published in Scopus this year", tone: "text-destructive", test: (r) => r.year.state === "flagged", open: (r) => r.year.state === "not_yet" },
  { key: "similar", label: "High similarity", tone: "text-destructive", test: (r) => r.high_similarity > 0 },
];

function Board() {
  const { me } = Route.useRouteContext();
  const today = indiaNow().date;
  const now = today < COUNTING_FROM ? COUNTING_FROM : today;
  const [month, setMonth] = useState(monthOf(now));
  const [quarter, setQuarter] = useState(quarterOf(now));
  const [year, setYear] = useState(now.slice(0, 4));
  const [unit, setUnit] = useState("");
  const [officer, setOfficer] = useState("");
  const [picked, setPicked] = useState("");
  const { data, error, isPending, isPlaceholderData } = useQuery({ ...raListQuery({ month, quarter, year }), placeholderData: keepPreviousData });

  const months = monthsBetween(monthOf(COUNTING_FROM), monthOf(now)).reverse();
  const quarters = [...new Set(months.map((m) => quarterOf(`${m}-01`)))];
  const years = [...new Set(months.map((m) => m.slice(0, 4)))];
  const all = data?.rows ?? [];
  const names = (f: (r: RaRow) => string | null) => [...new Set(all.map(f).filter((x): x is string => !!x))].sort();
  const base = all.filter((r) => (!unit || r.unit === unit) && (!officer || r.reporting_officer === officer));
  const chosen = COUNTS.find((c) => c.key === picked);
  // Choosing a count lists its flags; with none yet, those still open.
  const rows = !chosen ? base : base.some(chosen.test) || !chosen.open ? base.filter(chosen.test) : base.filter(chosen.open);
  const units = names((r) => r.unit);
  const scope = me.role === "vertical_head" ? "Research Associates in your unit." : me.role === "reporting_officer" ? "Research Associates who report to you." : "What each Research Associate has worked on and published, and who has no work.";

  const download = () =>
    downloadXlsx(`Research Associates ${month}.xlsx`, "Research Associates",
      ["Name", "Designation", "Unit", "Reporting Officer", `State, ${monthPeriod(month).label}`, "Outputs this month", "Monthly target", `Quarterly target, ${quarterPeriod(quarter).label}`, `Scopus, ${year}`, "Scopus note", "High similarity", "Last updated"],
      rows.map((r) => [r.name, r.designation, r.unit, r.reporting_officer, r.state ? STATES[r.state] : "Not counted", r.month.count, targetWord(r.month.state), targetWord(r.quarter.state), targetWord(r.year.state), r.year.note, r.high_similarity, r.updated_at ? fmtDate(r.updated_at) : null]));

  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Research Associates" title={me.role === "vertical_head" ? "My unit's RAs" : me.role === "reporting_officer" ? "My team" : "RA tracker"} description={scope}>
        <Button variant="outline" onClick={download} disabled={!rows.length}><Download className="h-4 w-4" />Download Excel</Button>
      </PageHeader>
      {today < COUNTING_FROM && <p className="rounded-lg border bg-accent px-4 py-2.5 text-sm text-accent-foreground">Counting starts on 1 January 2027. Until then RAs can add past work and publications.</p>}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {units.length > 1 || unit ? <Pick label="Unit" value={unit} onChange={setUnit} options={[["", "All units"], ...units.map((u): [string, string] => [u, u])]} /> : null}
        <Pick label="Reporting Officer" value={officer} onChange={setOfficer} options={[["", "All officers"], ...names((r) => r.reporting_officer).map((o): [string, string] => [o, o])]} />
        <Pick label="Month" value={month} onChange={setMonth} options={months.map((m) => [m, monthPeriod(m).label])} />
        <Pick label="Quarter" value={quarter} onChange={setQuarter} options={quarters.map((q) => [q, quarterPeriod(q).label])} />
        <Pick label="Year" value={year} onChange={setYear} options={years.map((y) => [y, y])} />
      </div>
      {error && <p className="rounded-lg border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm">{error.message}</p>}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        {COUNTS.map((c) => {
          const n = base.filter(c.test).length;
          const open = c.open ? base.filter(c.open).length : 0;
          return (
            <button key={c.key} type="button" aria-pressed={picked === c.key} onClick={() => setPicked(picked === c.key ? "" : c.key)} className={`lift flex flex-col items-start rounded-xl border bg-card p-4 text-left shadow-sm ${picked === c.key ? "ring-2 ring-brand" : ""}`}>
              <span className={`block font-serif text-3xl font-bold tabular-nums ${n ? c.tone : "text-muted-foreground"}`}>{n}</span>
              <span className="mt-1 block text-sm font-medium leading-snug">{c.label}</span>
              {c.open && <span className="mt-0.5 block text-xs text-muted-foreground">{open} not yet</span>}
            </button>
          );
        })}
      </div>

      <div className={`${card} ${isPlaceholderData ? "opacity-60" : ""}`}>
        <div className="flex items-center justify-between gap-3 border-b bg-muted/30 px-4 py-2.5 text-sm">
          <span className="font-medium">{chosen ? chosen.label + (chosen.open && !base.some(chosen.test) ? ": not yet" : "") : "All Research Associates"}</span>
          <span className="text-xs text-muted-foreground">{rows.length} of {all.length}{picked && <button type="button" onClick={() => setPicked("")} className="ml-3 text-brand hover:underline">Show all</button>}</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-[0.6875rem] uppercase tracking-wide text-muted-foreground"><tr className="border-b">{["Name", "Unit", "State", "Outputs this month", "Quarterly target", `Scopus ${year}`, "Last updated"].map((h) => <th key={h} className="px-4 py-2.5 font-semibold">{h}</th>)}</tr></thead>
            <tbody>
              {!rows.length && <tr><td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">{isPending ? "Loading…" : all.length ? "Nobody here for this choice." : me.role === "admin" ? "No Research Associates yet. Add them under RA tracker settings." : "No Research Associates to show yet."}</td></tr>}
              {rows.map((r) => (
                <tr key={r.id} className="row-hover border-b last:border-b-0">
                  <td className="min-w-44 px-4 py-3"><Link to="/app/research/$id" params={{ id: r.id }} className="font-medium hover:text-primary hover:underline">{r.name}</Link><div className="text-xs text-muted-foreground">{r.designation}{r.reporting_officer && `, reports to ${r.reporting_officer}`}</div></td>
                  <td className="px-4 py-3 text-muted-foreground">{r.unit}</td>
                  <td className="px-4 py-3"><StateTag state={r.state} /></td>
                  <td className="px-4 py-3"><span className="mr-2 tabular-nums">{r.month.count}</span>{r.month.state !== "met" && <TargetTag state={r.month.state} />}</td>
                  <td className="px-4 py-3"><TargetTag state={r.quarter.state} /></td>
                  <td className="px-4 py-3"><TargetTag state={r.year.state} />{(r.year.state === "flagged" || r.year.state === "not_yet") && <div className="mt-1 text-xs text-muted-foreground">{r.year.count ? `${r.year.count} sent, not yet published` : "No paper sent"}</div>}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-xs text-muted-foreground">{r.updated_at ? fmtDate(r.updated_at) : "Nothing entered"}{r.high_similarity > 0 && <div className="font-medium text-destructive">High similarity</div>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

const Pick = ({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: [string, string][] }) => (
  <label className="space-y-1 text-xs text-muted-foreground"><span>{label}</span><select className={`${selectCls} text-foreground`} value={value} onChange={(e) => onChange(e.target.value)}>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
);
