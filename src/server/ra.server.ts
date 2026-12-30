// Reading and guarding Research Associate records. Server-only: import with `await import(...)`.
import { db } from "./db.server";
import type { SessionUser } from "./auth.server";
import { indiaNow } from "@/lib/room";
import type { RaLeave, RaOutput, RaPerson, RaTask, ScoreVersion } from "@/lib/ra";

export type Tx = Parameters<Parameters<ReturnType<typeof db>["begin"]>[1]>[0];

/** Who may see whom: RAs themselves, officers their team, heads their unit (and team), officials and admins everyone. */
export const canSee = (me: SessionUser, p: Pick<RaPerson, "user_id" | "vertical_id" | "reporting_officer_id">) =>
  me.role === "admin" ||
  me.role === "official" ||
  (me.role === "research_associate" ? p.user_id === me.id : p.reporting_officer_id === me.id || (me.role === "vertical_head" && p.vertical_id === me.vertical_id));

export const allPeople = () => db()<RaPerson[]>`
  select p.id, p.user_id, p.name, p.designation, p.vertical_id, v.name as unit, p.reporting_officer_id,
    coalesce(o.full_name, o.email) as reporting_officer, p.joining_date, p.left_on, p.orcid, p.expertise, u.email
  from ra_people p join verticals v on v.id = p.vertical_id
  left join users o on o.id = p.reporting_officer_id left join users u on u.id = p.user_id
  order by p.name`;

export const visiblePeople = async (me: SessionUser) => (await allPeople()).filter((p) => canSee(me, p));

/** One person the caller may see. The same message either way, so ids can't be probed. */
export async function personFor(me: SessionUser, id: string) {
  const p = (await allPeople()).find((x) => x.id === id);
  if (!p || !canSee(me, p)) throw new Error("Research Associate not found.");
  return p;
}

/** The signed-in RA's own record, for saving. */
export async function ownRecord(me: SessionUser) {
  const p = (await allPeople()).find((x) => x.user_id === me.id);
  if (me.role !== "research_associate" || !p) throw new Error("Your login is not linked to a Research Associate record. Contact the IT admin.");
  if (p.left_on && p.left_on < indiaNow().date) throw new Error("Your record is closed, so it can no longer be changed.");
  return p;
}

export const tasksOf = (ids: string[]) => db()<RaTask[]>`
  select t.id, t.person_id, t.name, t.own_research, t.given_by, t.given_by_name, t.date_given, t.due_date, t.project_id, t.project_name,
    t.expected_result, t.status, t.done_on, t.updated_at,
    coalesce((select jsonb_object_agg(m.month, m.planned_days) from ra_task_months m where m.task_id = t.id), '{}'::jsonb) as planned
  from ra_tasks t where t.person_id = any(${ids}::uuid[]) order by t.done_on is not null, t.due_date, t.name`;

export const outputsOf = (ids: string[]) => db()<RaOutput[]>`
  select o.id, o.person_id, p.name as person_name, o.co_person_id, c.name as co_name, o.co_role, o.co_contribution, o.type, o.title, o.status,
    o.date_submitted, o.data, o.authors, o.marks, o.high_similarity, o.published_at, o.checked_by_name, o.checked_at, o.updated_at,
    coalesce((select jsonb_agg(to_jsonb(x) - 'output_id' order by x.at) from ra_corrections x where x.output_id = o.id), '[]'::jsonb) as corrections
  from ra_outputs o join ra_people p on p.id = o.person_id left join ra_people c on c.id = o.co_person_id
  where o.person_id = any(${ids}::uuid[]) or o.co_person_id = any(${ids}::uuid[])
  order by o.date_submitted desc nulls first, o.created_at desc`;

/** Everyone's leave, and the office holidays (person_id null) from the shared calendar. */
export const allLeave = () => db()<RaLeave[]>`
  select id, person_id, from_date, to_date, note from ra_leave
  union all select id, null, day, day, name from holidays where not optional
  order by from_date desc`;
export const scoreVersions = () => db()<ScoreVersion[]>`select applies_from, scores, by_name from ra_score_settings order by applies_from desc`;

type Values = Record<string, unknown>;
const asText = (v: unknown) => (v === null || v === undefined || v === "" ? null : typeof v === "object" ? JSON.stringify(v) : String(v));

/** Adds one line to the change log for every field that differs. */
export async function logChanges(tx: Tx, me: SessionUser, entry: { person_id: string; record: string; record_id: string; record_name: string }, before: Values, after: Values) {
  const rows = [...new Set([...Object.keys(before), ...Object.keys(after)])]
    .map((field) => ({ field, old_value: asText(before[field]), new_value: asText(after[field]) }))
    .filter((r) => r.old_value !== r.new_value)
    .map((r) => ({ ...entry, ...r, by_name: me.full_name ?? me.email }));
  if (rows.length) await tx`insert into ra_log ${tx(rows)}`;
}
