// One Research Associate's page: who they are, work, targets, publications and work since joining.
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { AlertCircle, BellRing, Printer } from "lucide-react";
import { DateRangeFilter } from "@/components/date-range-filter";
import { PageHeader } from "@/components/projects";
import { Button } from "@/components/ui/button";
import { fmtDate } from "@/lib/data";
import {
  addMonths, availableDays, COUNTING_FROM, isPublished, isSubmitted, monthOf, monthPeriod, monthsBetween, monthTarget, OUTPUT_TYPES, placeOf, plannedDays, publicationScore, quarterOf,
  quarterPeriod, quarterTarget, reminders, selfMarks, stateFor, taskRuns, valueOf, yearPeriod, yearTarget, type RaOutput, type Target,
} from "@/lib/ra";
import { PLACES } from "@/lib/ra-output";
import type { RaRecord } from "@/lib/ra.functions";
import { card, Empty, fileMap, Proof, StateTag, Tag, TargetTag, type FileMap } from "./common";
import { ChangeLog } from "./log";

const Block = ({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) => (
  <section className={`${card} print:rounded-none print:shadow-none`}>
    <header className="flex flex-wrap items-baseline justify-between gap-2 break-after-avoid border-b bg-muted/40 px-5 py-3">
      <h2 className="font-serif text-base font-semibold">{title}</h2>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </header>
    {children}
  </section>
);
const Table = ({ head, children }: { head: string[]; children: React.ReactNode }) => (
  <div className="overflow-x-auto print:overflow-visible">
    <table className="w-full text-sm print:text-[0.6875rem]">
      <thead className="text-left text-[0.6875rem] print:text-[0.5625rem] uppercase tracking-wide text-muted-foreground"><tr className="border-b">{head.map((h) => <th key={h} className="px-4 py-2 font-semibold print:px-1.5">{h}</th>)}</tr></thead>
      <tbody className="[&>tr]:border-b [&>tr:last-child]:border-b-0 [&_td]:px-4 [&_td]:py-2.5 [&_td]:align-top print:[&_td]:min-w-0 print:[&_td]:px-1.5 [&>tr]:break-inside-avoid">{children}</tbody>
    </table>
  </div>
);

export function RecordPage({ record }: { record: RaRecord }) {
  const { person, tasks, updates, weeks, outputs, past, leave, scores, today, own } = record;
  const [range, setRange] = useState({ from: "", to: "" });
  const files = fileMap(record.files);
  const inRange = (d: string | null | undefined) => (!range.from && !range.to) || (!!d && (!range.from || d >= range.from) && (!range.to || d <= range.to));

  const month = monthOf(today), last = addMonths(month, -1), quarter = quarterOf(today), year = today.slice(0, 4);
  const state = stateFor(person, tasks, leave, month, today);
  const open = tasks.filter((t) => t.status !== "Done" && t.date_given <= today);
  const available = availableDays(person, `${month}-01`, monthPeriod(month).to, leave);
  const notes = own ? reminders(person, weeks, outputs, leave, today) : [];
  const flags = openFlags(record);

  const joined = outputs.filter((o) => !o.date_submitted || o.date_submitted >= person.joining_date);
  const earlier = outputs.filter((o) => o.date_submitted && o.date_submitted < person.joining_date);
  const thisQuarter = joined.filter((o) => OUTPUT_TYPES[o.type].quarterly && o.date_submitted && quarterOf(o.date_submitted) === quarter && isSubmitted(o));
  const drafts = own ? joined.filter((o) => !isSubmitted(o)) : [];

  // Last month, planned against done.
  const lastP = monthPeriod(last);
  const lastTasks = tasks.filter((t) => taskRuns(t, lastP.from, lastP.to) && (t.planned[last] ?? 0) > 0);
  const lastRows = lastTasks.map((t) => {
    const u = updates.filter((x) => x.task_id === t.id && monthOf(x.week) === last);
    return { t, u, latest: u[0], spent: u.reduce((a, x) => a + x.days_spent, 0) };
  });
  const done = lastRows.filter((r) => r.latest?.status === "Done").length;
  const carried = lastRows.filter((r) => r.latest?.status === "Carried forward").length;

  return (
    <div className="space-y-5">
      <PageHeader eyebrow={person.unit} title={person.name} description={`${person.designation === "SRA" ? "Senior Research Associate" : "Research Associate"}${person.left_on ? `, left on ${fmtDate(person.left_on)}` : ""}`}>
        <DateRangeFilter from={range.from} to={range.to} onChange={(from, to) => setRange({ from, to })} />
        <Button variant="outline" onClick={() => window.print()}><Printer className="h-4 w-4" />Print or save as PDF</Button>
      </PageHeader>
      {(range.from || range.to) && <p className="text-sm text-muted-foreground">Work and publications {range.from ? `from ${fmtDate(range.from)} ` : ""}{range.to ? `to ${fmtDate(range.to)}` : "to today"}.</p>}

      {notes.length > 0 && (
        <ul className="no-print space-y-2">
          {notes.map((n) => (
            <li key={n.text} className="flex flex-wrap items-center gap-3 rounded-lg border border-alert/50 bg-alert/10 px-4 py-2.5 text-sm">
              <BellRing className="h-4 w-4 shrink-0" /><span className="flex-1 font-medium">{n.text}</span>
              <Link to={n.to} className="font-medium text-brand hover:underline">Fill in</Link>
            </li>
          ))}
        </ul>
      )}
      {flags.length > 0 && (
        <ul className="space-y-1.5 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm">
          {flags.map((f) => <li key={f} className="flex items-start gap-2"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />{f}</li>)}
        </ul>
      )}

      <Block title="Who they are">
        <dl className="grid gap-x-8 gap-y-3 px-5 py-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
          {[["Designation", person.designation], ["Unit", person.unit], ["Reporting Officer", person.reporting_officer], ["Joined", fmtDate(person.joining_date)], ["Area of expertise", person.expertise], ["ORCID number", person.orcid]].map(([k, v]) => (
            <div key={k}><dt className="text-xs text-muted-foreground">{k}</dt><dd>{v || "—"}</dd></div>
          ))}
        </dl>
      </Block>

      <Block title="Targets" {...(today < COUNTING_FROM ? { hint: "Counting starts on 1 January 2027." } : {})}>
        <div className="grid divide-y sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <TargetCell title="This month" label={monthPeriod(month).label} t={monthTarget(person, outputs, leave, month, today)} unit="output" />
          <TargetCell title="This quarter" label={quarterPeriod(quarter).label} t={quarterTarget(person, outputs, quarter, today)} unit="product" />
          <TargetCell title="Scopus journal, this year" label={yearPeriod(year).label} t={yearTarget(person, outputs, year, today)} unit="paper sent" units="papers sent" />
        </div>
      </Block>

      <Block title="Work in hand" hint={`${plannedDays(tasks, month)} of ${available} available days planned this month`}>
        <div className="flex items-center gap-2 border-b px-5 py-3 text-sm">{monthPeriod(month).label}: <StateTag state={state} /></div>
        {open.length === 0 ? <Empty>No open tasks.</Empty> : (
          <Table head={["Task", "Given by", "Due", "Days this month", "Last updated"]}>
            {open.map((t) => (
              <tr key={t.id}>
                <td className="min-w-56"><div className="font-medium">{t.name}</div><div className="text-xs text-muted-foreground">{t.expected_result}{t.project_name !== "None" && ` · ${t.project_name}`}</div></td>
                <td>{t.given_by_name}</td>
                <td className={`whitespace-nowrap ${t.due_date < today ? "font-medium text-destructive" : ""}`}>{fmtDate(t.due_date)}</td>
                <td className="tabular-nums">{t.planned[month] ?? "Not entered"}</td>
                <td className="whitespace-nowrap">{fmtDate(t.updated_at)}</td>
              </tr>
            ))}
          </Table>
        )}
      </Block>

      <Block title="Last month" hint={`${lastP.label}: ${lastRows.length} planned, ${done} done, ${carried} carried forward`}>
        {lastRows.length === 0 ? <Empty>No days were planned for {lastP.label}.</Empty> : (
          <Table head={["Task", "Planned", "Spent", "Status", "Proof or reason"]}>
            {lastRows.map(({ t, latest, spent }) => (
              <tr key={t.id}>
                <td className="min-w-56 font-medium">{t.name}</td>
                <td className="whitespace-nowrap tabular-nums">{t.planned[last]} days</td>
                <td className="whitespace-nowrap tabular-nums">{spent} days</td>
                <td>{latest ? latest.status : "No update"}</td>
                <td className="max-w-xs">{latest?.status === "Done" ? <Proof file={latest.proof_file} link={latest.proof_link} files={files} /> : latest?.reason || "—"}</td>
              </tr>
            ))}
          </Table>
        )}
      </Block>

      <Block title="This quarter's product" hint={quarterPeriod(quarter).label}>
        {thisQuarter.length === 0 ? <Empty>Nothing submitted yet this quarter.</Empty> : (
          <Table head={["Type", "Title", "Status"]}>
            {thisQuarter.map((o) => <tr key={o.id}><td className="whitespace-nowrap">{OUTPUT_TYPES[o.type].label}</td><td><OutputLink o={o} ra={person.id} /></td><td>{o.status === "Submitted" ? "Submitted" : `${o.status}, submitted`} {fmtDate(o.date_submitted)}</td></tr>)}
          </Table>
        )}
      </Block>

      <OutputsBlock title="Publications and outputs" outputs={joined.filter((o) => isSubmitted(o) && inRange(o.date_submitted))} record={record} />
      {drafts.length > 0 && (
        <div className="no-print"><Block title="Your drafts" hint="Only you see these. They don't count until submitted.">
          <Table head={["Type", "Title"]}>{drafts.map((o) => <tr key={o.id}><td className="whitespace-nowrap">{OUTPUT_TYPES[o.type].label}</td><td><OutputLink o={o} ra={person.id} /></td></tr>)}</Table>
        </Block></div>
      )}
      {earlier.length > 0 && <OutputsBlock title="Published before joining NIUM" outputs={earlier.filter((o) => inRange(o.date_submitted))} record={record} />}

      <WorkByMonth record={record} files={files} range={range} />
      {weeks.some((w) => w.asked_name && inRange(w.week)) && (
        <Block title="Asked for work">
          <Table head={["Week ending", "Officer asked", "Asked on"]}>
            {weeks.filter((w) => w.asked_name && inRange(w.week)).map((w) => <tr key={w.week}><td>{fmtDate(w.week)}</td><td>{w.asked_name}</td><td>{fmtDate(w.asked_on)}</td></tr>)}
          </Table>
        </Block>
      )}
      <div className="no-print"><ChangeLog log={record.log} files={files} /></div>
    </div>
  );
}

/** Flags of every period that has ended, plus high similarity. */
function openFlags({ person, outputs, leave, today }: RaRecord) {
  const out: string[] = [];
  if (today >= COUNTING_FROM) {
    const months = monthsBetween(monthOf(COUNTING_FROM), monthOf(today));
    for (const y of [...new Set(months.map((m) => m.slice(0, 4)))]) out.push(yearTarget(person, outputs, y, today).state === "flagged" ? yearTarget(person, outputs, y, today).note : "");
    for (const q of [...new Set(months.map((m) => quarterOf(`${m}-01`)))]) if (quarterTarget(person, outputs, q, today).state === "flagged") out.push(`Quarterly target not met, ${quarterPeriod(q).label}`);
    for (const m of months) out.push(monthTarget(person, outputs, leave, m, today).note);
  }
  for (const o of outputs) if (o.high_similarity) out.push(`High similarity: “${o.title}”${o.data["similarity"] ? ` (${o.data["similarity"]}%)` : ""}. It does not count until a corrected file and a new report at 10% or less are uploaded.`);
  return out.filter(Boolean);
}

function TargetCell({ title, label, t, unit, units = `${unit}s` }: { title: string; label: string; t: Target; unit: string; units?: string }) {
  return (
    <div className="space-y-1.5 px-5 py-4 text-sm">
      <div className="font-medium">{title}</div>
      <div className="text-xs text-muted-foreground">{label}</div>
      <TargetTag state={t.state} />
      <div className="text-xs text-muted-foreground">{t.state === "na" ? "Counted from the first full period after joining" : t.note || `${t.count} ${t.count === 1 ? unit : units}`}</div>
    </div>
  );
}

const OutputLink = ({ o, ra }: { o: RaOutput; ra: string }) => <Link to="/app/research/outputs/$id" params={{ id: o.id }} search={{ ra }} className="font-medium hover:text-primary hover:underline">{o.title}</Link>;

export const whereText = (o: RaOutput) => {
  const place = placeOf(o);
  const name = o.data["journal"] ?? o.data["conf_name"] ?? o.data["paper_name"] ?? o.data["magazine_name"];
  return place ? [name, PLACES[place as keyof typeof PLACES]].filter(Boolean).join(", ") : (o.data["submitted_to"] ?? "—");
};

/** "80", "Not yet published", or how far a policy paper was accepted. */
export function scoreText(o: RaOutput, scores: RaRecord["scores"]) {
  const s = publicationScore(o, scores);
  return o.type === "policy" ? (o.data["acceptance"] ?? "—") : s === null ? "No score" : s === "pending" ? "Not yet published" : String(s);
}
export function marksText(o: RaOutput) {
  const m = selfMarks(o);
  return !m ? "—" : m.corrected === null ? String(m.own) : `RA ${m.own}, corrected to ${m.corrected}`;
}
/** Until an officer corrects or checks an entry, it stands on the RA's word. The label asks nothing of the officer. */
export const isSelfDeclared = (o: RaOutput) => !o.checked_at && !o.corrections.length;

function OutputsBlock({ title, outputs, record }: { title: string; outputs: RaOutput[]; record: RaRecord }) {
  const scopus = outputs.filter((o) => placeOf(o) === "journal" && valueOf(o, "scopus") === "Yes").length;
  const cited = outputs.reduce((a, o) => a + Number(o.data["citations"] ?? 0), 0);
  return (
    <Block title={title} hint={`${outputs.length} ${outputs.length === 1 ? "entry" : "entries"}, ${scopus} in Scopus journals, ${cited} citations`}>
      {outputs.length === 0 ? <Empty>No entries for this period.</Empty> : (
        <Table head={["Title", "Where", "Status", "Scopus · impact factor", "Own role", "Publication score", "Self-marks"]}>
          {outputs.map((o) => {
            const journal = placeOf(o) === "journal";
            const impact = valueOf(o, "impact_factor");
            return (
              <tr key={o.id}>
                <td className="min-w-56">
                  <OutputLink o={o} ra={record.person.id} />
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                    {OUTPUT_TYPES[o.type].label}
                    {o.high_similarity && <Tag tone="red">High similarity</Tag>}
                    {isSelfDeclared(o) && <Tag tone="plain">Self-declared</Tag>}
                  </div>
                </td>
                <td className="min-w-36">{whereText(o)}</td>
                <td className="min-w-32">{o.status}<div className="text-xs text-muted-foreground">Submitted {fmtDate(o.date_submitted)}{isPublished(o) && o.data["publication_date"] && <><br />Published {fmtDate(o.data["publication_date"])}</>}</div></td>
                <td className="min-w-32">{journal ? <>{valueOf(o, "scopus") === "Yes" ? "In Scopus" : "Not in Scopus"}<div className="text-xs text-muted-foreground">{impact ? `IF ${impact} (${valueOf(o, "impact_year") || "year not given"})` : "No impact factor"}{o.data["citations"] && <><br />{o.data["citations"]} citations, {fmtDate(o.data["citations_date"] ?? null)}</>}</div></> : "—"}</td>
                <td>{(o.person_id === record.person.id ? o.data["role"] : o.co_role) ?? "Not entered"}</td>
                <td>{scoreText(o, record.scores)}</td>
                <td>{marksText(o)}</td>
              </tr>
            );
          })}
        </Table>
      )}
    </Block>
  );
}

type Entry = { key: string; kind: string; title: React.ReactNode; note: string; proof: React.ReactNode; proven: boolean };

function WorkByMonth({ record, files, range }: { record: RaRecord; files: FileMap; range: { from: string; to: string } }) {
  const { person, past, updates, tasks, outputs, today } = record;
  const end = person.left_on && person.left_on < today ? person.left_on : today;
  const from = range.from > person.joining_date ? range.from : person.joining_date;
  const to = range.to && range.to < end ? range.to : end;
  const byMonth = new Map<string, Entry[]>();
  const add = (date: string, e: Entry) => byMonth.set(monthOf(date), [...(byMonth.get(monthOf(date)) ?? []), e]);

  for (const p of past) {
    // A past entry has only a month, so it shows when any of that month is in the range.
    const m = monthPeriod(p.month);
    if (m.to >= from && m.from <= to) add(`${p.month}-01`, { key: p.id, kind: p.kind, title: p.title, note: `${p.description} Given by ${p.given_by_name}.`, proof: <Proof file={p.proof_file} link={p.proof_link} files={files} />, proven: !!(p.proof_file || p.proof_link) });
  }
  for (const u of updates) {
    const t = tasks.find((x) => x.id === u.task_id)!;
    if (u.week >= from && u.week <= (range.to || "9999")) add(u.week, { key: `${u.task_id}-${u.week}`, kind: `Task, week to ${fmtDate(u.week)}`, title: t.name, note: `${u.work_done} (${u.days_spent} days, ${u.status.toLowerCase()})`, proof: u.proof_file || u.proof_link ? <Proof file={u.proof_file} link={u.proof_link} files={files} /> : "—", proven: !!(u.proof_file || u.proof_link) });
  }
  for (const o of outputs)
    if (isSubmitted(o) && o.date_submitted && o.date_submitted >= from && o.date_submitted <= to) {
      const f = files[o.data["submission_proof"] ?? o.data["final_file"] ?? ""];
      add(o.date_submitted, { key: o.id, kind: OUTPUT_TYPES[o.type].label, title: <OutputLink o={o} ra={person.id} />, note: whereText(o), proof: <Proof file={f?.id} link={null} files={files} />, proven: !!f });
    }

  const all = [...byMonth.values()].flat();
  const months = from <= to ? monthsBetween(monthOf(from), monthOf(to)).reverse() : [];
  return (
    <Block title="Work since joining" hint={`${all.length} ${all.length === 1 ? "entry" : "entries"}, ${all.filter((e) => e.proven).length} with proof`}>
      <Table head={["Month", "Work", "Proof"]}>
        {months.flatMap((m) => {
          const rows = byMonth.get(m) ?? [];
          const label = <td className="whitespace-nowrap font-medium" rowSpan={rows.length || 1}>{monthPeriod(m).label}</td>;
          if (!rows.length) return [<tr key={m} className="bg-muted/30">{label}<td colSpan={2} className="text-muted-foreground">No entry</td></tr>];
          return rows.map((e, i) => (
            <tr key={e.key}>{i === 0 && label}
              <td className="min-w-64"><div className="text-xs text-muted-foreground">{e.kind}</div><div className="font-medium">{e.title}</div><div className="whitespace-pre-wrap text-muted-foreground">{e.note}</div></td>
              <td className="max-w-xs">{e.proof}</td>
            </tr>
          ));
        })}
      </Table>
    </Block>
  );
}
