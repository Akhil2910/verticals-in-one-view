import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { keepPreviousData, useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowLeft, ChevronRight, FileDown } from "lucide-react";
import { PageHeader } from "@/components/projects";
import { card, Empty, selectCls } from "@/components/ra/common";
import { PeriodPicker } from "@/components/work";
import { Button } from "@/components/ui/button";
import { fmtDate, homeFor } from "@/lib/data";
import { addDays, fmtDay, indiaNow } from "@/lib/room";
import { readsProjects } from "@/lib/types";
import { analyse, lastPeriod, OTHER_WORK, periodOn, periodProblem, showDays, type Analysis } from "@/lib/work";
import { closingQuery, teamPeriodQuery } from "@/lib/work.functions";

const isDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
const MAX_DAYS = 92;

export const Route = createFileRoute("/app/team-analysis")({
  head: () => ({ meta: [{ title: "Work analysis · Program Monitoring Center" }] }),
  validateSearch: (s: Record<string, unknown>): { person?: string; team?: string; from?: string; to?: string } => ({
    ...(typeof s["person"] === "string" ? { person: s["person"] } : {}),
    ...(typeof s["team"] === "string" ? { team: s["team"] } : {}),
    ...(isDate(s["from"]) ? { from: s["from"] } : {}),
    ...(isDate(s["to"]) ? { to: s["to"] } : {}),
  }),
  beforeLoad: ({ context }) => {
    if (!context.me.leadsTeam && !readsProjects(context.me.role)) throw redirect({ to: homeFor(context.me.role) });
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(closingQuery),
  component: TeamAnalysis,
});

function TeamAnalysis() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const today = indiaNow().date;
  const closing = useSuspenseQuery(closingQuery).data;
  // The running month, or the one before while this one has only begun.
  const running = periodOn(today, closing);
  const base = addDays(running.from, 7) <= today ? { from: running.from, to: today } : lastPeriod(today, closing);
  const p = { from: search.from ?? base.from, to: search.to ?? base.to };
  const bad = periodProblem(p.from, p.to, MAX_DAYS);
  const { data, error, isPlaceholderData } = useQuery({ ...teamPeriodQuery(p.from, p.to), enabled: !bad, placeholderData: keepPreviousData });
  const teams = [...new Map((data?.people ?? []).flatMap((x) => x.teams).map((t) => [t.id, t.name])).entries()].sort((a, b) => a[1].localeCompare(b[1]));
  const rows = (data?.people ?? [])
    .filter((x) => !search.team || x.teams.some((t) => t.id === search.team))
    .map((x) => ({ ...x, a: analyse(p.from, p.to, data!.today, x.since, data!.reports.filter((r) => r.user_id === x.id), data!.holidays) }));
  const person = search.person ? rows.find((r) => r.id === search.person) : undefined;
  const open = (id: string | undefined) => { navigate({ search: (s) => { const { person: _, ...rest } = s; return id ? { ...rest, person: id } : rest; } }); window.scrollTo({ top: 0 }); };

  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Daily work" title={person ? person.name : "Work analysis"} description={person ? person.teams.map((t) => t.name).join(", ") : "What each person's daily reports show for a period. Click a name for the details."}>
        {person && <><Button variant="outline" onClick={() => open(undefined)}><ArrowLeft className="h-4 w-4" />Everyone</Button><Button asChild variant="outline"><Link to="/app/work-report" search={{ person: person.id, ...p }}><FileDown className="h-4 w-4" />Work done report (PDF)</Link></Button></>}
      </PageHeader>
      <PeriodPicker {...p} today={today} onChange={(x) => navigate({ search: (s) => ({ ...s, from: x.from, to: x.to }), replace: true })} />
      {!person && teams.length > 1 && <select aria-label="Team" className={`${selectCls} sm:!w-64`} value={search.team ?? ""} onChange={(e) => navigate({ search: (s) => { const { team: _, ...rest } = s; return e.target.value ? { ...rest, team: e.target.value } : rest; }, replace: true })}><option value="">All teams</option>{teams.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select>}
      {(bad || error) && <p className="rounded-lg border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm">{bad ?? error!.message}</p>}
      {data && !data.people.length && <div className={card}><Empty>No one is in a team yet. <Link to="/app/teams" className="font-medium text-brand hover:underline">Set up teams</Link></Empty></div>}
      {!bad && rows.length > 0 && <div className={isPlaceholderData ? "opacity-60" : ""}>{person ? <Person a={person.a} /> : <Everyone rows={rows} onOpen={open} />}</div>}
    </div>
  );
}

const share = (n: number, of: number) => (of ? Math.round((n / of) * 100) : 0);
function Bar({ value, of }: { value: number; of: number }) {
  return <span className="block h-2 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-brand" style={{ width: `${share(value, of)}%` }} /></span>;
}

function Everyone({ rows, onOpen }: { rows: { id: string; name: string; a: Analysis }[]; onOpen: (id: string) => void }) {
  return (
    <div className={`${card} overflow-x-auto`}>
      <table className="w-full text-sm">
        <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
          <tr><th className="px-4 py-2.5 font-medium">Name</th><th className="w-48 px-4 py-2.5 font-medium">Reports filed</th><th className="px-4 py-2.5 text-right font-medium">Not filed</th><th className="px-4 py-2.5 text-right font-medium">Leave</th><th className="px-4 py-2.5 text-right font-medium">Asked for help</th><th className="px-4 py-2.5 font-medium">Most days on</th><th /></tr>
        </thead>
        <tbody className="divide-y">
          {rows.map(({ id, name, a }) => (
            <tr key={id} className="row-hover cursor-pointer" onClick={() => onOpen(id)}>
              <td className="px-4 py-3"><button type="button" className="text-left font-medium hover:text-primary hover:underline">{name}</button></td>
              <td className="px-4 py-3"><Bar value={a.worked} of={a.due} /><span className="mt-1 block whitespace-nowrap text-xs tabular-nums text-muted-foreground">{a.worked} of {showDays(a.due)}</span></td>
              <td className={`px-4 py-3 text-right tabular-nums ${a.missing ? "font-medium text-destructive" : "text-muted-foreground"}`}>{a.missing}</td>
              <td className="px-4 py-3 text-right tabular-nums">{a.leave}</td>
              <td className="px-4 py-3 text-right tabular-nums">{a.help.length}</td>
              <td className="min-w-56 px-4 py-3">{a.projects[0] ? <>{a.projects[0].name} <span className="text-muted-foreground">({showDays(a.projects[0].days)}{a.projects.length > 1 && `, ${a.projects.length - 1} more`})</span></> : <span className="text-muted-foreground">—</span>}</td>
              <td className="pr-3 text-muted-foreground"><ChevronRight className="h-4 w-4" /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Panel({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className={card}>
      <header className="border-b bg-muted/40 px-5 py-3"><h2 className="font-serif text-base font-semibold">{title}</h2>{hint && <p className="text-xs text-muted-foreground">{hint}</p>}</header>
      <div className="px-5 py-4 text-sm">{children}</div>
    </section>
  );
}

function Person({ a }: { a: Analysis }) {
  const [openProject, setOpenProject] = useState<string | null>(null);
  const tiles: [string, string, string][] = [
    ["Reports filed", `${a.worked} of ${a.due}`, a.due ? `${share(a.worked, a.due)}% of working days` : "No working days yet"],
    ["Leave", showDays(a.leave), ""],
    ["Written late", String(a.late), "Two or more days after"],
    ["Projects worked on", String(a.projects.filter((p) => p.lines.length && p.name !== OTHER_WORK).length), `${a.lines} ${a.lines === 1 ? "line" : "lines"} of work`],
    ["Repeated lines", String(a.repeated), "Same words as an earlier day"],
  ];
  return (
    <div className="space-y-5">
      <dl className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {tiles.map(([label, value, note]) => <div key={label} className={`${card} px-4 py-3`}><dt className="text-xs text-muted-foreground">{label}</dt><dd className="font-serif text-xl font-semibold tabular-nums">{value}</dd><dd className="text-xs text-muted-foreground">{note}</dd></div>)}
      </dl>
      {!a.worked ? <div className={card}><Empty>No reports in this period.</Empty></div> : (
        <>
          <Panel title="Where the days went" hint="Days each project was worked on. One day can count for several. Click one to read the work.">
            <ul className="space-y-1">
              {a.projects.map((p, i) => {
                const key = `${i}-${p.name}`;
                const shown = openProject === key;
                return (
                  <li key={key}>
                    <button type="button" aria-expanded={shown} onClick={() => setOpenProject(shown ? null : key)} className="grid w-full items-center gap-x-4 gap-y-1 rounded-md px-2 py-2 text-left hover:bg-accent sm:grid-cols-[minmax(0,1fr)_14rem_5rem]">
                      <span className="flex items-start gap-1.5 font-medium"><ChevronRight className={`mt-0.5 h-4 w-4 shrink-0 text-muted-foreground transition-transform ${shown ? "rotate-90" : ""}`} />{p.name}</span>
                      <Bar value={p.days} of={a.worked} />
                      <span className="tabular-nums sm:text-right">{showDays(p.days)}</span>
                    </button>
                    {shown && <ul className="mb-2 ml-7 divide-y border-l pl-4">{[...p.lines].reverse().map((l, j) => <li key={j} className="grid gap-x-4 py-2 sm:grid-cols-[7rem_minmax(0,1fr)]"><span className="tabular-nums text-muted-foreground">{fmtDate(l.day)}</span><span className="whitespace-pre-line break-words">{l.work}</span></li>)}</ul>}
                  </li>
                );
              })}
            </ul>
          </Panel>
          <div className="grid items-start gap-5 lg:grid-cols-2">
            <Panel title="Week by week" hint="Reports filed out of the working days of each week.">
              <ul className="space-y-2.5">{a.weeks.map((w) => <li key={w.from} className="grid grid-cols-[6.5rem_minmax(0,1fr)_3.5rem] items-center gap-3"><span className="text-muted-foreground">From {fmtDay(w.from, { day: "numeric", month: "short" })}</span><Bar value={w.filed} of={w.due} /><span className="text-right tabular-nums">{w.filed} of {w.due}</span></li>)}</ul>
            </Panel>
            <Panel title="Where they worked">
              <ul className="space-y-2.5">{a.kinds.map((k) => <li key={k.kind} className="grid grid-cols-[6.5rem_minmax(0,1fr)_3.5rem] items-center gap-3"><span className="text-muted-foreground">{k.kind}</span><Bar value={k.days} of={a.worked} /><span className="whitespace-nowrap text-right tabular-nums">{showDays(k.days)}</span></li>)}</ul>
            </Panel>
          </div>
        </>
      )}
      {a.help.length > 0 && <Panel title="Asked for help"><ul className="divide-y">{a.help.map((h) => <li key={h.day} className="grid gap-x-4 py-2 first:pt-0 last:pb-0 sm:grid-cols-[7rem_minmax(0,1fr)]"><span className="tabular-nums text-muted-foreground">{fmtDate(h.day)}</span><span className="whitespace-pre-line break-words">{h.text}</span></li>)}</ul></Panel>}
    </div>
  );
}
