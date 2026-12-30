// Reading teams, daily reports and holidays. Server-only: import with `await import(...)`.
import { db } from "./db.server";
import type { SessionUser } from "./auth.server";
import { indiaNow } from "@/lib/room";
import { officePeriods, seesTeam, type Closing, type DayExport, type DayReport, type Holiday, type ProjectChoice, type StaffDetails, type Team } from "@/lib/work";

export const allTeams = () => db()<Team[]>`
  select t.id, t.name, t.lead_id, coalesce(l.full_name, l.email) as lead, t.vertical_id, v.name as vertical,
    coalesce((select jsonb_agg(jsonb_build_object('id', u.id, 'name', coalesce(u.full_name, u.email), 'since', m.since) order by coalesce(u.full_name, u.email))
      from team_members m join users u on u.id = m.user_id where m.team_id = t.id), '[]'::jsonb) as members,
    coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name) order by p.name)
      from team_projects x join projects p on p.id = x.project_id where x.team_id = t.id), '[]'::jsonb) as projects
  from teams t left join users l on l.id = t.lead_id left join verticals v on v.id = t.vertical_id order by lower(t.name)`;

/** The people whose reports the caller may read, each from the day they joined a team the caller sees. */
export async function readable(me: SessionUser) {
  const teams = (await allTeams()).filter((t) => seesTeam(me, t));
  const people = new Map<string, { id: string; name: string; since: string; teams: { id: string; name: string }[] }>();
  for (const t of teams)
    for (const m of t.members) {
      const p = people.get(m.id) ?? { ...m, teams: [] };
      p.teams.push({ id: t.id, name: t.name });
      if (m.since < p.since) p.since = m.since;
      people.set(m.id, p);
    }
  return { teams, people: [...people.values()].sort((a, b) => a.name.localeCompare(b.name)) };
}

export const reportsOf = (users: string[], from: string, to: string) => db()<DayReport[]>`
  select r.id, r.user_id, r.day, r.kind, r.problem, r.created_at, r.updated_at,
    coalesce((select jsonb_agg(to_jsonb(e) - 'report_id' - 'position' order by e.position) from day_entries e where e.report_id = r.id), '[]'::jsonb) as entries,
    (select jsonb_build_object('by', c.changed_by_name, 'at', c.changed_at, 'reason', c.reason) from day_corrections c where c.report_id = r.id order by c.changed_at desc limit 1) as corrected
  from day_reports r where r.user_id = any(${users}::uuid[]) and r.day between ${from} and ${to} order by r.day desc`;

export async function detailsOf(user_id: string) {
  const [u] = await db()<(StaffDetails & { name: string })[]>`select coalesce(full_name, email) as name, designation, employee_id, section, reporting_to from users where id = ${user_id}`;
  if (!u) throw new Error("Person not found.");
  const { name, ...details } = u;
  return { name, details };
}

export const exportsOf = (user_id: string) => db()<DayExport[]>`
  select e.id, e.from_day, e.to_day, e.exported_at, e.details,
    (select count(*)::int from day_reports r where r.user_id = e.user_id and r.day between e.from_day and e.to_day and r.updated_at > e.exported_at) as changed
  from day_exports e where e.user_id = ${user_id} order by e.exported_at desc`;

export async function closingOf(): Promise<Closing> {
  const [[s], months] = await Promise.all([
    db()<{ closing_day: number }[]>`select closing_day from report_settings`,
    db()<{ month: string; closes_on: string; exported: boolean }[]>`select month, closes_on, exported_at is not null as exported from report_months`,
  ]);
  return { usual: s?.closing_day ?? 21, months: Object.fromEntries(months.map((m) => [m.month, m.closes_on])), exported: months.filter((m) => m.exported).map((m) => m.month) };
}

/** Every project, by name only: people help on projects outside their own team. */
export async function projectChoices(user_id: string, teams: Team[]): Promise<ProjectChoice[]> {
  const [all, used] = await Promise.all([
    db()<{ id: string; name: string; vertical: string }[]>`select p.id, p.name, v.name as vertical from projects p join verticals v on v.id = p.vertical_id order by v.name, p.name`,
    db()<{ id: string }[]>`select e.project_id as id from day_entries e join day_reports r on r.id = e.report_id where r.user_id = ${user_id} and e.project_id is not null group by 1 order by max(r.day) desc, 1 limit 5`,
  ]);
  const own = new Set(teams.filter((t) => t.members.some((m) => m.id === user_id)).flatMap((t) => t.projects).map((x) => x.id));
  return all.map((p) => {
    const at = used.findIndex((u) => u.id === p.id);
    return { ...p, own: own.has(p.id), recent: at < 0 ? null : at };
  });
}

export type SheetPerson = { id: string; name: string; details: StaffDetails; since: string | null; teams: { name: string; lead: string | null; vertical: string | null }[] };
/** Everyone HR expects a report from in a period: staff, team members, and whoever wrote one. */
export async function employeesIn(from: string, to: string): Promise<SheetPerson[]> {
  const [teams, users] = await Promise.all([
    allTeams(),
    db()<(StaffDetails & { id: string; name: string })[]>`
      select u.id, coalesce(u.full_name, u.email) as name, u.designation, u.employee_id, u.section, u.reporting_to from users u
      where (u.role::text in ('staff', 'hr') and (u.created_at at time zone 'Asia/Kolkata')::date <= ${to}) or exists (select 1 from team_members m where m.user_id = u.id and m.since <= ${to})
        or exists (select 1 from day_reports r where r.user_id = u.id and r.day between ${from} and ${to}) order by lower(coalesce(u.full_name, u.email))`,
  ]);
  return users.map(({ id, name, ...details }) => {
    const mine = teams.filter((t) => t.members.some((m) => m.id === id));
    return { id, name, details, since: mine.flatMap((t) => t.members.filter((m) => m.id === id).map((m) => m.since)).sort()[0] ?? null, teams: mine.map((t) => ({ name: t.name, lead: t.lead, vertical: t.vertical })) };
  });
}
export async function firstReportDay() {
  return (await db()<{ day: string | null }[]>`select min(day) as day from day_reports`)[0]?.day ?? null;
}
export const hrPeriods = async () => {
  const [c, first] = await Promise.all([closingOf(), firstReportDay()]);
  return { closing: c, periods: first ? officePeriods(first, indiaNow().date, c) : [] };
};

export const holidaysIn = (from: string, to: string) => db()<Holiday[]>`select id, day, name, optional from holidays where day between ${from} and ${to} order by day, optional, name`;
