// Reading teams, daily reports and holidays. Server-only: import with `await import(...)`.
import { db } from "./db.server";
import type { SessionUser } from "./auth.server";
import { seesTeam, type DayExport, type DayReport, type Holiday, type StaffDetails, type Team } from "@/lib/work";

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
    coalesce((select jsonb_agg(to_jsonb(e) - 'report_id' - 'position' order by e.position) from day_entries e where e.report_id = r.id), '[]'::jsonb) as entries
  from day_reports r where r.user_id = any(${users}::uuid[]) and r.day between ${from} and ${to} order by r.day desc`;

export async function detailsOf(user_id: string) {
  const [u] = await db()<(StaffDetails & { name: string })[]>`select coalesce(full_name, email) as name, designation, employee_id, section, reporting_to from users where id = ${user_id}`;
  if (!u) throw new Error("Person not found.");
  const { name, ...details } = u;
  return { name, details };
}

export const exportsOf = (user_id: string) => db()<DayExport[]>`
  select e.id, e.from_day, e.to_day, e.exported_at, e.locks_at, e.reopened_at, e.reopened_by, e.details,
    (select count(*)::int from day_reports r where r.user_id = e.user_id and r.day between e.from_day and e.to_day and r.updated_at > e.exported_at) as changed
  from day_exports e where e.user_id = ${user_id} order by e.exported_at desc`;

export const holidaysIn = (from: string, to: string) => db()<Holiday[]>`select id, day, name, optional from holidays where day between ${from} and ${to} order by day, optional, name`;
