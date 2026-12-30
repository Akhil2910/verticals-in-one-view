// Teams, daily work done reports and holidays. People write only their own reports; who reads
// them is `seesTeam` in ./work, and a lead reads only from the day a person joined the team.
import { queryOptions } from "@tanstack/react-query";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { addDays, indiaNow } from "./room";
import { monthPeriod } from "./ra";
import { PROJECT_ROLES } from "./types";
import { ACCESS_WORDS, DAY_KINDS, dayAccess, draftProblem, exportProblem, LOCK_DAYS, officePeriods, periodProblem, editsTeam, makesTeams, MAX_LINES, seesTeam } from "./work";

const server = async () => ({ ...(await import("@/server/db.server")), ...(await import("@/server/auth.server")), ...(await import("@/server/work.server")) });

const id = z.string().uuid();
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((s) => !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().startsWith(s), "Enter a date.");
const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);

// ---------- My daily report ----------

export const getMyMonth = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ month }).parse(d))
  .handler(async ({ data }) => {
    const { db, requireUser, allTeams, reportsOf, holidaysIn, exportsOf } = await server();
    const me = await requireUser();
    const p = monthPeriod(data.month);
    const mine = (await allTeams()).filter((t) => t.members.some((m) => m.id === me.id));
    const today = indiaNow().date;
    const [reports, holidays, exports, last, used] = await Promise.all([
      reportsOf([me.id], p.from, p.to),
      holidaysIn(p.from, p.to),
      exportsOf(me.id),
      // The newest earlier working report, for "copy from last time".
      db()<{ day: string }[]>`select day from day_reports where user_id = ${me.id} and kind <> 'Leave' and day < ${today} order by day desc limit 1`,
      db()<{ id: string }[]>`select e.project_id as id from day_entries e join day_reports r on r.id = e.report_id where r.user_id = ${me.id} and e.project_id is not null group by 1 order by max(r.day) desc, 1 limit 5`,
    ]);
    const lastReport = last[0] ? (await reportsOf([me.id], last[0].day, last[0].day))[0] : undefined;
    // Every project can be chosen, by name only: people help on projects outside their own team.
    const own = new Set(mine.flatMap((t) => t.projects).map((x) => x.id));
    const projects = (await db()<{ id: string; name: string; vertical: string }[]>`select p.id, p.name, v.name as vertical from projects p join verticals v on v.id = p.vertical_id order by v.name, p.name`).map((p) => {
      const at = used.findIndex((u) => u.id === p.id);
      return { ...p, own: own.has(p.id), recent: at < 0 ? null : at };
    });
    const since = mine.flatMap((t) => t.members.filter((m) => m.id === me.id).map((m) => m.since)).sort()[0] ?? null;
    return { today, reports, holidays, exports, projects, since, last: lastReport ?? null, teams: mine.map((t) => ({ name: t.name, lead: t.lead, vertical: t.vertical })) };
  });
export const myMonthQuery = (m: string) => queryOptions({ queryKey: ["work", "mine", m], queryFn: () => getMyMonth({ data: { month: m } }) });

export const saveDay = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        day: date,
        kind: z.enum(DAY_KINDS),
        problem: z.string().trim().max(1000).nullable().transform((s) => s || null),
        entries: z.array(z.object({ project_id: id.nullable(), work: z.string().trim().max(1000) })).max(MAX_LINES),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { db, requireUser, exportsOf } = await server();
    const me = await requireUser();
    const access = dayAccess(data.day, indiaNow().date, new Date(), await exportsOf(me.id));
    const wrong = access !== "open" ? ACCESS_WORDS[access] : draftProblem(data);
    if (wrong) throw new Error(wrong);
    const entries = data.kind === "Leave" ? [] : data.entries;
    const names = new Map((await db()<{ id: string; name: string }[]>`select id, name from projects`).map((p) => [p.id, p.name]));
    await db().begin(async (tx) => {
      const [r] = await tx<{ id: string }[]>`
        insert into day_reports (user_id, user_name, day, kind, problem) values (${me.id}, ${me.full_name ?? me.email}, ${data.day}, ${data.kind}, ${data.problem})
        on conflict (user_id, day) do update set kind = excluded.kind, problem = excluded.problem, user_name = excluded.user_name, updated_at = now() returning id`;
      if (entries.some((e) => e.project_id && !names.has(e.project_id))) throw new Error("A project chosen here no longer exists. Reload the page and choose again.");
      await tx`delete from day_entries where report_id = ${r!.id}`;
      if (entries.length)
        await tx`insert into day_entries ${tx(entries.map((e, i) => ({ report_id: r!.id, position: i, project_id: e.project_id, project_name: e.project_id ? names.get(e.project_id)! : null, work: e.work })))}`;
    });
    return { ok: true };
  });

// ---------- Reports for a period ----------

const period = { from: date, to: date };
const checkPeriod = (p: { from: string; to: string }, max?: number) => {
  const wrong = periodProblem(p.from, p.to, max);
  if (wrong) throw new Error(wrong);
};

/** One person's reports for a period: the caller's own, or of someone whose reports the caller may read. */
export const getPeriod = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ user_id: id.nullable(), ...period }).parse(d))
  .handler(async ({ data }) => {
    const { requireUser, allTeams, readable, reportsOf, holidaysIn, exportsOf, detailsOf } = await server();
    const me = await requireUser();
    checkPeriod(data);
    const own = !data.user_id || data.user_id === me.id;
    const user_id = data.user_id ?? me.id;
    const teams = (await allTeams()).filter((t) => t.members.some((m) => m.id === user_id));
    const person = own ? null : (await readable(me)).people.find((p) => p.id === user_id);
    if (!own && !person) throw new Error("Person not found.");
    const since = person?.since ?? teams.flatMap((t) => t.members.filter((m) => m.id === user_id).map((m) => m.since)).sort()[0] ?? null;
    const from = person && person.since > data.from ? person.since : data.from;
    const [reports, holidays, exports, { name, details }] = await Promise.all([reportsOf([user_id], from, data.to), holidaysIn(data.from, data.to), exportsOf(user_id), detailsOf(user_id)]);
    return { today: indiaNow().date, own, name, details, since, reports, holidays, exports, teams: teams.map((t) => ({ name: t.name, lead: t.lead, vertical: t.vertical })) };
  });
export const periodQuery = (user_id: string | null, from: string, to: string) => queryOptions({ queryKey: ["work", "period", user_id, from, to], queryFn: () => getPeriod({ data: { user_id, from, to } }) });

/** The office periods a person has reports for, newest first, with the days reported in each. */
export const getPeriods = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ user_id: id.nullable() }).parse(d))
  .handler(async ({ data }) => {
    const { db, requireUser, readable } = await server();
    const me = await requireUser();
    const own = !data.user_id || data.user_id === me.id;
    const person = own ? null : (await readable(me)).people.find((p) => p.id === data.user_id);
    if (!own && !person) throw new Error("Person not found.");
    const days = (await db()<{ day: string }[]>`select day from day_reports where user_id = ${data.user_id ?? me.id} and day >= ${person?.since ?? "2000-01-01"} order by day`).map((r) => r.day);
    return days[0] ? officePeriods(days[0], indiaNow().date).map((p) => ({ ...p, reports: days.filter((d) => d >= p.from && d <= p.to).length })) : [];
  });
export const periodsQuery = (user_id: string | null) => queryOptions({ queryKey: ["work", "periods", user_id], queryFn: () => getPeriods({ data: { user_id } }) });

const detail = z.string().trim().max(120).nullable().transform((s) => s || null);
export const getDetails = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ user_id: id.nullable() }).parse(d))
  .handler(async ({ data }) => {
    const { requireUser, detailsOf } = await server();
    const me = await requireUser(data.user_id ? ["admin"] : undefined);
    return detailsOf(data.user_id ?? me.id);
  });
/** People write their own details; an admin anyone's. */
export const saveDetails = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ user_id: id.nullable(), details: z.object({ designation: detail, employee_id: detail, section: detail, reporting_to: detail }) }).parse(d))
  .handler(async ({ data }) => {
    const { db, requireUser } = await server();
    const me = await requireUser(data.user_id ? ["admin"] : undefined);
    await db()`update users set ${db()(data.details)} where id = ${data.user_id ?? me.id}`;
    return { ok: true };
  });

/** Records that the caller exported their report. The days lock `LOCK_DAYS` later. */
export const exportPeriod = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object(period).parse(d))
  .handler(async ({ data }) => {
    const { db, requireUser, detailsOf } = await server();
    const me = await requireUser();
    const wrong = exportProblem(data.from, data.to, indiaNow().date);
    if (wrong) throw new Error(wrong);
    await db()`insert into day_exports (user_id, user_name, from_day, to_day, details, locks_at) values (${me.id}, ${me.full_name ?? me.email}, ${data.from}, ${data.to}, ${db().json((await detailsOf(me.id)).details)}, now() + make_interval(days => ${LOCK_DAYS}))`;
    return { ok: true };
  });

/** An admin gives the person `LOCK_DAYS` more to correct an exported period, in every export that shares its days. */
export const reopenExport = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ id }).parse(d))
  .handler(async ({ data }) => {
    const { db, requireUser } = await server();
    const me = await requireUser(["admin"]);
    const [e] = await db()<{ user_id: string | null; from_day: string; to_day: string }[]>`select user_id, from_day, to_day from day_exports where id = ${data.id}`;
    if (!e) throw new Error("Export not found.");
    const done = await db()`
      update day_exports set locks_at = now() + make_interval(days => ${LOCK_DAYS}), reopened_at = now(), reopened_by = ${me.full_name ?? me.email}
      where user_id = ${e.user_id} and from_day <= ${e.to_day} and to_day >= ${e.from_day} and locks_at <= now()`;
    if (!done.count) throw new Error("This period is not locked.");
    return { ok: true };
  });

/** Every report of the caller's teams for a period, for the Excel files. */
export const getTeamPeriod = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object(period).parse(d))
  .handler(async ({ data }) => {
    const { requireUser, readable, reportsOf, holidaysIn } = await server();
    const me = await requireUser();
    checkPeriod(data, 92);
    const { people } = await readable(me);
    const [all, holidays] = await Promise.all([reportsOf(people.map((p) => p.id), data.from, data.to), holidaysIn(data.from, data.to)]);
    return { today: indiaNow().date, people, holidays, reports: all.filter((r) => r.day >= people.find((p) => p.id === r.user_id)!.since) };
  });

// ---------- Team reports ----------

/** Everyone whose reports the caller may read, with that day's report and the days missed in the last month. */
export const getTeamDay = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ day: date }).parse(d))
  .handler(async ({ data }) => {
    const { requireUser, readable, reportsOf, holidaysIn } = await server();
    const me = await requireUser();
    const { teams, people } = await readable(me);
    const from = addDays(data.day, -30);
    const [all, holidays] = await Promise.all([reportsOf(people.map((p) => p.id), from, data.day), holidaysIn(from, data.day)]);
    const reports = all.filter((r) => r.day >= people.find((p) => p.id === r.user_id)!.since);
    return { today: indiaNow().date, from, people, teams: teams.map((t) => ({ id: t.id, name: t.name })), reports, holidays };
  });
export const teamDayQuery = (day: string) => queryOptions({ queryKey: ["work", "team", day], queryFn: () => getTeamDay({ data: { day } }) });

export const getPersonMonth = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ user_id: id, month }).parse(d))
  .handler(async ({ data }) => {
    const { requireUser, readable, reportsOf, holidaysIn } = await server();
    const me = await requireUser();
    const person = (await readable(me)).people.find((p) => p.id === data.user_id);
    if (!person) throw new Error("Person not found.");
    const p = monthPeriod(data.month);
    const [reports, holidays] = await Promise.all([reportsOf([person.id], p.from > person.since ? p.from : person.since, p.to), holidaysIn(p.from, p.to)]);
    return { today: indiaNow().date, person, reports, holidays };
  });
export const personMonthQuery = (user_id: string, m: string) => queryOptions({ queryKey: ["work", "person", user_id, m], queryFn: () => getPersonMonth({ data: { user_id, month: m } }) });

/** Days reported on one project, by person: for whoever can open the project. */
export const getProjectDays = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ project_id: id }).parse(d))
  .handler(async ({ data }) => {
    const { db, requireUser } = await server();
    const me = await requireUser(PROJECT_ROLES);
    const [p] = await db()<{ vertical_id: string }[]>`select vertical_id from projects where id = ${data.project_id}`;
    if (!p || (me.role === "vertical_head" && p.vertical_id !== me.vertical_id)) throw new Error("Project not found.");
    return db()<{ name: string; days: number; last: string }[]>`
      select r.user_name as name, count(distinct r.day)::int as days, max(r.day) as last from day_entries e join day_reports r on r.id = e.report_id
      where e.project_id = ${data.project_id} group by coalesce(r.user_id::text, r.user_name), r.user_name order by 2 desc`;
  });

// ---------- Teams ----------

export const getTeams = createServerFn({ method: "GET" }).handler(async () => {
  const { db, requireUser, allTeams } = await server();
  const me = await requireUser();
  const teams = (await allTeams()).filter((t) => seesTeam(me, t));
  if (!teams.length && !makesTeams(me.role) && me.role !== "official") throw new Error("You don't lead a team.");
  const [people, projects] = await Promise.all([
    db()<{ id: string; name: string; role: string }[]>`select id, coalesce(full_name, email) as name, role::text as role from users order by 2`,
    db()<{ id: string; name: string; vertical_id: string }[]>`select id, name, vertical_id from projects order by name`,
  ]);
  // Names only, and only of projects the caller could give to one of these teams.
  const own = new Set([...teams.map((t) => t.vertical_id), me.role === "vertical_head" ? me.vertical_id : null]);
  return { teams: teams.map((t) => ({ ...t, canEdit: editsTeam(me, t) })), people, projects: me.role === "admin" ? projects : projects.filter((p) => own.has(p.vertical_id)) };
});
export const teamsQuery = queryOptions({ queryKey: ["work", "teams"], queryFn: () => getTeams() });

export const saveTeam = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({ id: id.nullable(), name: z.string().trim().min(1, "Enter the team's name.").max(120), lead_id: id.nullable(), vertical_id: id.nullable(), members: z.array(id).max(300), projects: z.array(id).max(300) })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { db, requireUser, allTeams } = await server();
    const me = await requireUser();
    const was = data.id ? (await allTeams()).find((t) => t.id === data.id) : undefined;
    if (data.id && (!was || !seesTeam(me, was))) throw new Error("Team not found.");
    if (was ? !editsTeam(me, was) : !makesTeams(me.role)) throw new Error("You don't have permission to do this.");
    // A lead changes the name, members and projects; naming the lead is for admins and vertical heads.
    const vertical_id = me.role === "admin" ? data.vertical_id : me.role === "vertical_head" && (!was || was.vertical_id === me.vertical_id) ? me.vertical_id : was!.vertical_id;
    const lead_id = makesTeams(me.role) ? data.lead_id : was!.lead_id;
    if (!lead_id) throw new Error("Choose who leads the team.");
    const members = [...new Set(data.members)];
    const projects = [...new Set(data.projects)];
    try {
      await db().begin(async (tx) => {
        if (me.role !== "admin") {
          const had = new Set(was?.projects.map((p) => p.id));
          const added = projects.filter((p) => !had.has(p));
          const [ok] = added.length ? await tx<{ n: number }[]>`select count(*)::int as n from projects where id = any(${added}::uuid[]) and vertical_id = ${vertical_id}` : [{ n: 0 }];
          if (ok!.n !== added.length) throw new Error("Choose projects of the team's own vertical.");
        }
        const team = { name: data.name, lead_id, vertical_id };
        const [t] = was ? await tx<{ id: string }[]>`update teams set ${tx(team)} where id = ${was.id} returning id` : await tx<{ id: string }[]>`insert into teams ${tx(team)} returning id`;
        await tx`delete from team_members where team_id = ${t!.id} and user_id <> all(${members}::uuid[])`;
        // Members who stay keep the day they joined.
        if (members.length) await tx`insert into team_members ${tx(members.map((user_id) => ({ team_id: t!.id, user_id, since: indiaNow().date })))} on conflict do nothing`;
        await tx`delete from team_projects where team_id = ${t!.id} and project_id <> all(${projects}::uuid[])`;
        if (projects.length) await tx`insert into team_projects ${tx(projects.map((project_id) => ({ team_id: t!.id, project_id })))} on conflict do nothing`;
      });
    } catch (e) {
      const code = (e as { code?: string }).code;
      if (code === "23505") throw new Error("There is already a team with this name.");
      if (code === "23503") throw new Error("A person or project chosen here no longer exists. Reload the page and try again.");
      throw e;
    }
    return { ok: true };
  });

export const deleteTeam = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ id }).parse(d))
  .handler(async ({ data }) => {
    const { db, requireUser, allTeams } = await server();
    const me = await requireUser(["admin", "vertical_head"]);
    const team = (await allTeams()).find((t) => t.id === data.id);
    if (!team || !editsTeam(me, team)) throw new Error("Team not found.");
    await db()`delete from teams where id = ${team.id}`;
    return { ok: true };
  });

// ---------- Holidays ----------

export const listHolidays = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ year: z.string().regex(/^\d{4}$/) }).parse(d))
  .handler(async ({ data }) => {
    const { requireUser, holidaysIn } = await server();
    await requireUser();
    return holidaysIn(`${data.year}-01-01`, `${data.year}-12-31`);
  });
export const holidaysQuery = (year: string) => queryOptions({ queryKey: ["work", "holidays", year], queryFn: () => listHolidays({ data: { year } }) });

export const saveHoliday = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ id: id.nullable(), day: date, name: z.string().trim().min(1, "Enter the holiday's name.").max(120), optional: z.boolean() }).parse(d))
  .handler(async ({ data: { id: old, ...h } }) => {
    const { db, requireUser } = await server();
    await requireUser(["admin"]);
    try {
      if (old) await db()`update holidays set ${db()(h)} where id = ${old}`;
      else await db()`insert into holidays ${db()(h)}`;
    } catch (e) {
      if ((e as { code?: string }).code === "23505") throw new Error("That holiday is already on this day.");
      throw e;
    }
    return { ok: true };
  });

export const deleteHoliday = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ id }).parse(d))
  .handler(async ({ data }) => {
    const { db, requireUser } = await server();
    await requireUser(["admin"]);
    await db()`delete from holidays where id = ${data.id}`;
    return { ok: true };
  });

