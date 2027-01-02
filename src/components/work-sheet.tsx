// One person's work done report as it is printed, for the person and for HR.
import { fmtTime } from "@/components/work";
import { fmtDate } from "@/lib/data";
import { fmtDay } from "@/lib/room";
import { closedFor, daysOf, dayState, OTHER_WORK, periodTotals, showDays, type DayReport, type Holiday, type StaffDetails } from "@/lib/work";

export const bar = "border border-primary/30 bg-primary/5 px-3 py-1.5 text-left font-serif text-sm font-semibold text-primary";
export const th = "border border-primary/30 bg-muted/40 px-3 py-1.5 text-left text-xs font-semibold";
export const td = "border border-primary/30 px-3 py-2 align-top";
/** The paper itself: a page on screen, the whole sheet in print. */
export const paper = "mx-auto max-w-[210mm] space-y-6 bg-white px-4 py-6 text-[0.8125rem] text-foreground shadow-md ring-1 ring-border sm:px-[14mm] sm:py-[12mm] print:max-w-none print:p-0 print:shadow-none print:ring-0";
/** Text for the margin of a printed page, as a CSS string. */
const css = (t: string) => `"${t.replace(/[\\"<\n\r]/g, " ")}"`;

/** What is printed in the margins of the pages called `page`: whose report it is, and page numbers. */
export function PageMargins({ page, left, right, last }: { page: string; left: string; right: string; last?: boolean }) {
  return (
    <style>{`@media print {
      @page ${page} { margin: 16mm 12mm;
        @top-left { content: ${css(left)}; font: 600 9pt sans-serif; color: #1a3560; }
        @top-right { content: ${css(right)}; font: 9pt sans-serif; color: #444; }
        @bottom-left { content: "Program Monitoring Center, NIUM"; font: 8pt sans-serif; color: #666; }
        @bottom-right { content: "Page " counter(page) " of " counter(pages); font: 8pt sans-serif; color: #666; } }
      ${last ? `/* What follows the sheet stays on its page, or a blank one is added. */ body { page: ${page}; }` : ""}
      @page ${page}:first { @top-left { content: none; } @top-right { content: none; } }
    }`}</style>
  );
}

export function SheetHeader({ title, from, to }: { title: string; from: string; to: string }) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-primary pb-4">
      <img src="/nium-logo.png" alt="National Institute of Urban Management" width={433} height={116} className="h-auto w-48" />
      <div className="sm:text-right print:text-right"><h2 className="font-serif text-2xl font-bold leading-tight text-primary">{title}</h2><p className="mt-1 text-sm font-medium">{fmtDate(from)} to {fmtDate(to)}</p></div>
    </header>
  );
}

export function Facts({ facts, counts }: { facts: [string, string][]; counts: [string, number][] }) {
  return (
    <section className="print-break border border-primary/30">
      <dl className="grid sm:grid-cols-2 print:grid-cols-2">
        {facts.map(([k, v]) => <div key={k} className="-mb-px flex gap-3 border-b border-primary/30 px-3 py-1.5 sm:odd:border-r sm:last:odd:col-span-2 sm:last:odd:border-r-0 print:odd:border-r print:last:odd:col-span-2 print:last:odd:border-r-0"><dt className="w-24 shrink-0 text-muted-foreground">{k}</dt><dd className="min-w-0 break-words font-semibold">{v}</dd></div>)}
      </dl>
      <dl className="grid grid-cols-2 border-t border-primary/30 bg-primary/5 sm:grid-cols-5 print:grid-cols-5">
        {counts.map(([k, v]) => <div key={k} className="flex flex-col-reverse px-2 py-2.5 text-center sm:border-l sm:border-primary/30 sm:first:border-l-0 print:border-l print:border-primary/30 print:first:border-l-0"><dt className="text-xs text-muted-foreground">{k}</dt><dd className={`font-serif text-xl font-semibold tabular-nums ${k === "Not filed" && v ? "text-destructive" : "text-primary"}`}>{v}</dd></div>)}
      </dl>
    </section>
  );
}

export function WorkSheet({ page, person, from, to, today, since, reports, holidays, reference, stamp, draft, newPage, last = true }: {
  /** A name for the pages, different for every sheet printed together. */
  page: string;
  person: { name: string; details: StaffDetails; teams: { lead: string | null; vertical: string | null }[] };
  from: string;
  to: string;
  today: string;
  since: string | null;
  reports: DayReport[];
  holidays: Holiday[];
  reference: string;
  /** The last facts at the top, such as when it was exported. */
  stamp: [string, string][];
  draft?: string | null;
  newPage?: boolean;
  /** No other sheet is printed after it. */
  last?: boolean;
}) {
  const t = periodTotals(from, to, today, since, reports, holidays);
  // What the person left empty comes from their team.
  const names = (list: (string | null)[]) => [...new Set(list.filter(Boolean))].join(", ");
  const officer = person.details.reporting_to || names(person.teams.map((x) => (x.lead === person.name ? null : x.lead)));
  const section = person.details.section || names(person.teams.map((x) => x.vertical));
  const optional: [string, string | null][] = [["Employee ID", person.details.employee_id], ["Section", section], ["Reporting to", officer]];
  const facts: [string, string][] = [["Name", person.name], ["Designation", person.details.designation || "Not given"], ...optional.filter((x): x is [string, string] => !!x[1]), ...stamp];
  // Part of the last day's rows, so the signatures never land on a page of their own.
  const signatures = (
    <tr><td colSpan={3} className="pt-6"><div className="grid grid-cols-2 border border-primary/30 text-xs">
      <p className="px-3 pb-2 pt-14">Signature of <b>{person.name}</b></p><p className="border-l border-primary/30 px-3 pb-2 pt-14">Signature of the reporting officer{officer && <>, <b>{officer}</b></>}</p>
    </div></td></tr>
  );
  return (
    <article className={paper} style={{ page, ...(newPage ? { breakBefore: "page" } : {}) }}>
      <PageMargins page={page} left={`Work Done Report: ${person.name}`} right={`${fmtDate(from)} to ${fmtDate(to)} | ${reference}`} last={last} />
      <SheetHeader title="Work Done Report" from={from} to={to} />
      {draft && <p className="rounded border-2 border-destructive px-3 py-1.5 text-center text-sm font-bold text-destructive">DRAFT: {draft}</p>}
      <Facts facts={facts} counts={[["Days reported", t.worked], ["Projects", t.byProject.filter(([name]) => name !== OTHER_WORK).length], ["Leave", t.leave], ["Holidays", t.closed], ["Not filed", t.missing]]} />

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
          {daysOf(from, to).map((d) => {
            const sign = d === to && signatures;
            const r = reports.find((x) => x.day === d);
            const state = dayState(d, today, since, r, holidays);
            const corrected = r?.corrected && <span className="mt-1 block break-words text-xs text-muted-foreground">Corrected by {r.corrected.by}, {fmtTime(r.corrected.at)}: {r.corrected.reason}</span>;
            if (!r?.entries.length)
              return <tbody key={d} className="print-break"><tr className={state === "closed" ? "bg-muted/40" : ""}><td className={`${td} tabular-nums`}>{fmtDay(d)}</td><td colSpan={2} className={`${td} ${state === "missing" ? "font-medium text-destructive" : "text-muted-foreground"}`}>{state === "leave" ? "Leave" : state === "closed" ? closedFor(d, holidays) : state === "missing" ? "Not filed" : state === "due" ? "Not filed yet" : "No report"}{corrected}</td></tr>{sign}</tbody>;
            return (
              <tbody key={d} className="print-break">
                {r.entries.map((e, i) => (
                  <tr key={i}>
                    {i === 0 && <td rowSpan={r.entries.length} className={`${td} tabular-nums`}>{fmtDay(d)}{r.kind !== "Office" && <span className="block text-xs text-muted-foreground">{r.kind}</span>}</td>}
                    <td className={`${td} font-medium`}>{e.project_name ?? OTHER_WORK}</td>
                    <td className={td}><span className="block whitespace-pre-line break-words">{e.work}</span>{i === r.entries.length - 1 && <>{r.problem && <span className="mt-1 block whitespace-pre-line break-words text-xs"><b>Needs help:</b> {r.problem}</span>}{corrected}</>}</td>
                  </tr>
                ))}
                {sign}
              </tbody>
            );
          })}
        </table>
      </div>
    </article>
  );
}
