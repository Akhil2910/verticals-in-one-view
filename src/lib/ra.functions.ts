// Research Associate tracker. RAs write only their own records; nothing waits for approval.
// A Reporting Officer can correct marks, the Scopus tick and the impact factor of their team;
// admins keep names, leave and score settings. Everyone else only reads what `canSee` allows.
import { queryOptions } from "@tanstack/react-query";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { allowedType, DOCUMENT_TYPES, looksLikeImage, MAX_FILE_BYTES, MAX_FILE_MB, PHOTO_TYPES } from "./files.functions";
import { addDays, indiaNow } from "./room";
import {
  addMonths, COUNTING_FROM, fridayOf, isPublished, isSubmitted, MARK_KEYS, MARKS, MAX_SIMILARITY, monthOf, monthTarget, mustAskForWork, openWeeks, OUTPUT_TYPES,
  ownValue, PAST_KINDS, placeOf, quarterTarget, stateFor, taskRuns, TASK_STATUSES, yearTarget,
  type RaFile, type RaLog, type RaOutput, type RaPastWork, type RaTask, type RaUpdate, type RaWeek, type OutputType, type MarkKey,
} from "./ra";
import { cleanOutput, fieldLabel, fileKeys, isDate, isLink, outputProblems, ROLES, similarityAfter } from "./ra-output";

const server = async () => ({ ...(await import("@/server/db.server")), ...(await import("@/server/auth.server")), ...(await import("@/server/ra.server")) });

const id = z.string().uuid();
const date = z.string().refine(isDate, "Enter a date.");
const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);
const need = (what: string, max = 300) => z.string().trim().min(1, `Enter ${what}.`).max(max);
const optional = (max: number) => z.string().trim().max(max).nullable().transform((s) => s || null);
const link = z.string().trim().max(2000).nullable().transform((s) => s || null).refine((s) => !s || isLink(s), "Enter a link starting with https://");

// ---------- Reading ----------

/** Names an RA picks from. Projects are names only: no money or progress. */
export const raChoices = createServerFn({ method: "GET" }).handler(async () => {
  const { db, requireUser } = await server();
  await requireUser(["admin", "official", "vertical_head", "reporting_officer", "research_associate"]);
  const sql = db();
  const [officers, associates, projects] = await Promise.all([
    sql<{ id: string; name: string }[]>`select id, coalesce(full_name, email) as name from users where role::text not in ('research_associate', 'staff') order by 2`,
    sql<{ id: string; name: string; unit: string }[]>`select p.id, p.name, v.name as unit from ra_people p join verticals v on v.id = p.vertical_id where p.left_on is null or p.left_on >= ${indiaNow().date} order by p.name`,
    sql<{ id: string; name: string; unit: string }[]>`select p.id, p.name, v.name as unit from projects p join verticals v on v.id = p.vertical_id order by p.start_date desc nulls last, p.name`,
  ]);
  return { officers, associates, projects };
});
export const raChoicesQuery = queryOptions({ queryKey: ["ra", "choices"], queryFn: () => raChoices() });

export const getRa = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ id }).parse(d))
  .handler(async ({ data }) => {
    const { db, requireUser, personFor, tasksOf, outputsOf, allLeave, scoreVersions } = await server();
    const me = await requireUser();
    const person = await personFor(me, data.id);
    const sql = db();
    const [tasks, updates, weeks, outputs, past, leave, scores, files, log] = await Promise.all([
      tasksOf([person.id]),
      sql<RaUpdate[]>`select u.* from ra_updates u join ra_tasks t on t.id = u.task_id where t.person_id = ${person.id} order by u.week desc`,
      sql<RaWeek[]>`select * from ra_weeks where person_id = ${person.id} order by week desc`,
      outputsOf([person.id]),
      sql<RaPastWork[]>`select id, month, kind, title, description, given_by_name, proof_link, proof_file from ra_past_work where person_id = ${person.id} order by month desc, title`,
      allLeave(),
      scoreVersions(),
      // A joint output's files belong to whoever entered it.
      sql<RaFile[]>`select id, file_name, mime_type, size_bytes, created_at from ra_files
        where person_id = ${person.id} or person_id in (select person_id from ra_outputs where co_person_id = ${person.id})`,
      sql<RaLog[]>`select id, at, by_name, record, record_id, record_name, field, old_value, new_value from ra_log
        where person_id = ${person.id} or record_id in (select id from ra_outputs where co_person_id = ${person.id}) order by at desc limit 500`,
    ]);
    const own = person.user_id === me.id;
    // A draft is seen only by the RAs writing it.
    const shown = outputs.filter((o) => own || isSubmitted(o));
    // A partner's unrelated uploads stay out: only files an output on this page points to.
    const used = JSON.stringify(shown.map((o) => o.data)) + JSON.stringify([updates, past, log]);
    return {
      person,
      tasks, updates, weeks, past, scores, log,
      outputs: shown,
      leave: leave.filter((l) => !l.person_id || l.person_id === person.id),
      files: files.filter((f) => used.includes(f.id)),
      today: indiaNow().date,
      /** The page belongs to the person looking at it. */
      own,
      corrects: person.reporting_officer_id === me.id,
    };
  });
export type RaRecord = Awaited<ReturnType<typeof getRa>>;
export const raQuery = (raId: string) => queryOptions({ queryKey: ["ra", raId], queryFn: () => getRa({ data: { id: raId } }) });

/** The main screen: one row per RA the caller may see. */
export const listRa = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ month, quarter: z.string().regex(/^\d{4}-Q[1-4]$/), year: z.string().regex(/^\d{4}$/) }).parse(d))
  .handler(async ({ data }) => {
    const { db, requireUser, visiblePeople, tasksOf, outputsOf, allLeave } = await server();
    const me = await requireUser(["admin", "official", "vertical_head", "reporting_officer"]);
    const today = indiaNow().date;
    const people = (await visiblePeople(me)).filter((p) => !p.left_on || p.left_on >= `${data.month}-01`);
    const ids = people.map((p) => p.id);
    const [tasks, outputs, leave, touched] = await Promise.all([
      tasksOf(ids),
      outputsOf(ids),
      allLeave(),
      db()<{ person_id: string; at: string }[]>`
        select person_id, max(at) as at from (
          select person_id, updated_at as at from ra_tasks union all select person_id, saved_at from ra_weeks
          union all select person_id, updated_at from ra_outputs union all select person_id, updated_at from ra_past_work) x
        where person_id = any(${ids}::uuid[]) group by person_id`,
    ]);
    return {
      today,
      rows: people.map((p) => {
        const mine = outputs.filter((o) => o.person_id === p.id || o.co_person_id === p.id);
        return {
          id: p.id, name: p.name, designation: p.designation, unit: p.unit, reporting_officer: p.reporting_officer,
          state: stateFor(p, tasks.filter((t) => t.person_id === p.id), leave, data.month, today),
          month: monthTarget(p, mine, leave, data.month, today),
          quarter: quarterTarget(p, mine, data.quarter, today),
          year: yearTarget(p, mine, data.year, today),
          high_similarity: mine.filter((o) => o.high_similarity).length,
          updated_at: touched.find((t) => t.person_id === p.id)?.at ?? null,
        };
      }),
    };
  });
export type RaRow = Awaited<ReturnType<typeof listRa>>["rows"][number];
export const raListQuery = (data: { month: string; quarter: string; year: string }) => queryOptions({ queryKey: ["ra", "list", data], queryFn: () => listRa({ data }) });

// ---------- Own details, at first sign-in ----------

/** What an RA whose login has no record yet still has to fill in; null once they have. */
export const myDetailsToFill = createServerFn({ method: "GET" }).handler(async () => {
  const { db, requireUser } = await server();
  const me = await requireUser(["research_associate"]);
  if (me.ra_id) return null;
  const [u] = await db()<{ designation: "RA" | "SRA" | null }[]>`select ra_designation as designation from users where id = ${me.id}`;
  return { name: me.full_name ?? me.email, designation: u?.designation ?? null };
});

/** Creates the RA's own record, once. Later changes to these details are the admin's, as targets depend on them. */
export const fillMyDetails = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        name: need("your name", 120),
        designation: z.enum(["RA", "SRA"]),
        vertical_id: z.string().uuid("Choose your vertical."),
        joining_date: date,
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { db, requireUser } = await server();
    const me = await requireUser(["research_associate"]);
    if (me.ra_id) throw new Error("Your details are already saved. Ask the IT admin to change them.");
    if (data.joining_date > indiaNow().date) throw new Error("The joining date is in the future.");
    const sql = db();
    const [u] = await sql<{ designation: "RA" | "SRA" | null; officer: string | null }[]>`select ra_designation as designation, ra_reporting_officer_id as officer from users where id = ${me.id}`;
    const [v] = await sql`select 1 from verticals where id = ${data.vertical_id}`;
    if (!v) throw new Error("Choose your vertical.");
    // The designation the admin gave the login stands, whatever is sent.
    // The Reporting Officer is the one the admin chose with the login, if any.
    return sql.begin(async (tx) => {
      const [made] = await tx<{ id: string }[]>`
        insert into ra_people ${tx({ ...data, designation: u?.designation ?? data.designation, reporting_officer_id: u?.officer ?? null, user_id: me.id })} returning id`;
      await tx`update users set full_name = ${data.name} where id = ${me.id}`;
      return made!;
    });
  });

// ---------- Files ----------

export const uploadRaFile = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => {
    const file = d instanceof FormData ? d.get("file") : null;
    if (!(file instanceof File) || file.size === 0) throw new Error("Choose a file to upload.");
    return { file };
  })
  .handler(async ({ data: { file } }) => {
    const { db, requireUser, ownRecord } = await server();
    const person = await ownRecord(await requireUser(["research_associate"]));
    const type = allowedType(file.type, file.name, DOCUMENT_TYPES);
    if (!type) throw new Error("That file type isn't allowed. Use PDF, Word, Excel, PowerPoint, CSV, text, ZIP or an image.");
    if (file.size > MAX_FILE_BYTES) throw new Error(`Files can be at most ${MAX_FILE_MB} MB.`);
    const bytes = Buffer.from(await file.arrayBuffer());
    if (PHOTO_TYPES[type] && !looksLikeImage(bytes)) throw new Error("That file isn't a valid image.");
    const [row] = await db()<RaFile[]>`
      insert into ra_files (person_id, file_name, mime_type, size_bytes, data)
      values (${person.id}, ${file.name.slice(0, 255)}, ${type}, ${bytes.length}, ${bytes})
      returning id, file_name, mime_type, size_bytes, created_at`;
    return row!;
  });

/** The files must be this person's own uploads, so an entry can't point at someone else's. */
async function checkFiles(personId: string, ids: (string | null | undefined)[]) {
  const wanted = [...new Set(ids.filter((x): x is string => !!x))];
  if (!wanted.length) return [];
  const { db } = await server();
  if (wanted.some((x) => !id.safeParse(x).success)) throw new Error("Upload the file again.");
  const found = await db()<{ id: string; mime_type: string }[]>`select id, mime_type from ra_files where person_id = ${personId} and id = any(${wanted}::uuid[])`;
  if (found.length !== wanted.length) throw new Error("Upload the file again.");
  return found;
}

// ---------- Tasks and weekly updates ----------

/** The project's name as picked, or "None". */
async function projectName(projectId: string | null) {
  if (!projectId) return "None";
  const { db } = await server();
  const [p] = await db()<{ name: string }[]>`select name from projects where id = ${projectId}`;
  if (!p) throw new Error("That project no longer exists. Choose another.");
  return p.name;
}

const planned = z.number({ message: "Enter the days planned." }).min(0).max(31, "A month has at most 31 days.");

export const saveTask = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        id: id.nullable(),
        name: need("the task name"),
        /** Null for the RA's own research. */
        given_by: id.nullable(),
        date_given: date,
        due_date: date,
        project_id: id.nullable(),
        expected_result: need("what will be produced", 1000),
        month,
        planned_days: planned,
      })
      .refine((t) => t.due_date >= t.date_given, "The due date is before the date given.")
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { db, requireUser, ownRecord, logChanges } = await server();
    const me = await requireUser(["research_associate"]);
    const person = await ownRecord(me);
    checkPlanMonth(data.month);
    if (data.date_given > indiaNow().date) throw new Error("The date given is in the future.");
    let given_by_name = "Own research";
    if (data.given_by) {
      const [o] = await db()<{ name: string }[]>`select coalesce(full_name, email) as name from users where id = ${data.given_by} and role::text <> 'research_associate'`;
      if (!o) throw new Error("Choose the officer from the list.");
      given_by_name = o.name;
    }
    const row = {
      name: data.name, own_research: !data.given_by, given_by: data.given_by, given_by_name, date_given: data.date_given, due_date: data.due_date,
      project_id: data.project_id, project_name: await projectName(data.project_id), expected_result: data.expected_result,
    };
    await db().begin(async (tx) => {
      let taskId = data.id;
      if (taskId) {
        const [old] = await tx<RaTask[]>`select * from ra_tasks where id = ${taskId} and person_id = ${person.id} for update`;
        if (!old) throw new Error("Task not found.");
        await tx`update ra_tasks set ${tx(row)}, updated_at = now() where id = ${taskId}`;
        const keep = (t: Partial<RaTask>) => ({ name: t.name, given_by: t.given_by_name, date_given: t.date_given, due_date: t.due_date, project: t.project_name, expected_result: t.expected_result });
        await logChanges(tx, me, { person_id: person.id, record: "Task", record_id: taskId, record_name: row.name }, keep(old), keep(row));
      } else {
        const [made] = await tx<{ id: string }[]>`insert into ra_tasks ${tx({ ...row, person_id: person.id })} returning id`;
        taskId = made!.id;
      }
      await planDays(tx, me, person.id, taskId, row.name, data.month, data.planned_days);
    });
    return { ok: true };
  });

/** Days can be planned for last month, this month and the next. */
function checkPlanMonth(m: string) {
  const now = monthOf(indiaNow().date);
  if (m < addMonths(now, -1) || m > addMonths(now, 1)) throw new Error("Days can be planned for last month, this month or next month only.");
}

type Server = Awaited<ReturnType<typeof server>>;
type Tx = Parameters<Server["logChanges"]>[0];
type User = Parameters<Server["logChanges"]>[1];

async function planDays(tx: Tx, me: User, personId: string, taskId: string, name: string, m: string, days: number) {
  const { logChanges } = await server();
  const [old] = await tx<{ planned_days: number }[]>`select planned_days from ra_task_months where task_id = ${taskId} and month = ${m}`;
  await tx`insert into ra_task_months (task_id, month, planned_days) values (${taskId}, ${m}, ${days}) on conflict (task_id, month) do update set planned_days = excluded.planned_days`;
  if (old) await logChanges(tx, me, { person_id: personId, record: "Task", record_id: taskId, record_name: name }, { [`Days planned, ${m}`]: old.planned_days }, { [`Days planned, ${m}`]: days });
}

export const savePlan = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ month, days: z.array(z.object({ task_id: id, planned_days: planned })).max(200) }).parse(d))
  .handler(async ({ data }) => {
    const { db, requireUser, ownRecord } = await server();
    const me = await requireUser(["research_associate"]);
    const person = await ownRecord(me);
    checkPlanMonth(data.month);
    await db().begin(async (tx) => {
      for (const x of data.days) {
        const [t] = await tx<{ name: string }[]>`update ra_tasks set updated_at = now() where id = ${x.task_id} and person_id = ${person.id} returning name`;
        if (!t) throw new Error("Task not found.");
        await planDays(tx, me, person.id, x.task_id, t.name, data.month, x.planned_days);
      }
    });
    return { ok: true };
  });

export const saveWeek = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        week: date,
        asked_name: optional(200),
        asked_on: date.nullable(),
        updates: z
          .array(
            z.object({
              task_id: id,
              work_done: need("the work done for every open task", 5000),
              days_spent: z.number({ message: "Enter the days spent on every open task." }).min(0).max(7, "A week has at most 7 days."),
              status: z.enum(TASK_STATUSES),
              reason: optional(2000),
              proof_link: link,
              proof_file: id.nullable(),
            }),
          )
          .max(200),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { db, requireUser, ownRecord, tasksOf, allLeave, logChanges } = await server();
    const me = await requireUser(["research_associate"]);
    const person = await ownRecord(me);
    const today = indiaNow().date;
    const { week } = data;
    if (week !== fridayOf(week) || !openWeeks(person, today).includes(week)) throw new Error("Choose one of the weeks in the list.");
    const [tasks, leave] = await Promise.all([tasksOf([person.id]), allLeave()]);

    const due = tasks.filter((t) => taskRuns(t, addDays(week, -6), week));
    if (due.length !== data.updates.length || due.some((t) => !data.updates.some((u) => u.task_id === t.id))) throw new Error("Your open tasks have changed. Reload the page and fill in every one.");
    for (const u of data.updates) {
      if (u.status === "Carried forward" && !u.reason) throw new Error("Give the reason for every task carried forward.");
      if (u.status === "Done" && !u.proof_link && !u.proof_file) throw new Error("Add a file or link as proof for every task marked Done.");
    }
    const ask = mustAskForWork(stateFor(person, tasks, leave, monthOf(week), today));
    if (ask && (!data.asked_name || !data.asked_on)) throw new Error("Enter whom you asked for work, and on what date.");
    if (data.asked_on && data.asked_on > today) throw new Error("The date you asked for work is in the future.");
    await checkFiles(person.id, data.updates.map((u) => u.proof_file));

    await db().begin(async (tx) => {
      const asked = { asked_name: ask ? data.asked_name : null, asked_on: ask ? data.asked_on : null };
      const [before] = await tx<RaWeek[]>`select * from ra_weeks where person_id = ${person.id} and week = ${week} for update`;
      await tx`insert into ra_weeks ${tx({ person_id: person.id, week, ...asked })} on conflict (person_id, week) do update set asked_name = excluded.asked_name, asked_on = excluded.asked_on, saved_at = now()`;
      if (before) await logChanges(tx, me, { person_id: person.id, record: "Weekly update", record_id: person.id, record_name: `Week to ${week}` }, { asked_name: before.asked_name, asked_on: before.asked_on }, asked);
      for (const u of data.updates) {
        const { task_id, ...now } = u;
        const [old] = await tx<RaUpdate[]>`select * from ra_updates where task_id = ${task_id} and week = ${week}`;
        await tx`insert into ra_updates ${tx({ ...u, week })} on conflict (task_id, week) do update set ${tx(now)}`;
        if (old) {
          const { task_id: _t, week: _w, ...was } = old;
          await logChanges(tx, me, { person_id: person.id, record: "Weekly update", record_id: task_id, record_name: `${due.find((t) => t.id === task_id)!.name}, week to ${week}` }, was, now);
        }
        // The task follows its latest update. Done on the Friday, or today if that is sooner.
        await tx`
          update ra_tasks t set status = l.status, updated_at = now(),
            done_on = case when l.status = 'Done' then greatest(t.date_given, least(l.week, ${today}::date)) end
          from (select status, week from ra_updates where task_id = ${task_id} order by week desc limit 1) l where t.id = ${task_id}`;
      }
    });
    return { ok: true };
  });

// ---------- Outputs ----------

const outputInput = z.object({
  id: id.nullable(),
  type: z.enum(Object.keys(OUTPUT_TYPES) as [OutputType, ...OutputType[]]),
  data: z.record(z.string().max(60), z.string().max(20_000)),
  authors: z.array(z.object({ name: z.string().max(200), organisation: z.string().max(300), person_id: id.nullable() })).max(30),
  marks: z.object(Object.fromEntries(MARK_KEYS.map((k) => [k, z.object({ mark: z.number().nullable(), reason: z.string().max(500) }).optional()])) as Record<MarkKey, z.ZodOptional<z.ZodObject<{ mark: z.ZodNullable<z.ZodNumber>; reason: z.ZodString }>>>),
});

/** An output as flat fields, for the change log. */
const flat = (o: Pick<RaOutput, "type" | "data" | "authors" | "marks">) => ({
  type: OUTPUT_TYPES[o.type].label,
  ...o.data,
  other_authors: o.authors.map((a) => `${a.name} (${a.organisation})`).join("; "),
  ...Object.fromEntries(MARK_KEYS.map((k) => [`mark_${k}`, o.marks[k]?.mark != null ? `${o.marks[k]!.mark}: ${o.marks[k]!.reason}` : null])),
});

export const saveOutput = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => outputInput.parse(d))
  .handler(async ({ data }) => {
    const { db, requireUser, ownRecord, logChanges } = await server();
    const me = await requireUser(["research_associate"]);
    const person = await ownRecord(me);
    const draft = cleanOutput({ ...data, marks: data.marks as RaOutput["marks"] });
    const problems = Object.entries(outputProblems(draft, indiaNow().date));
    if (problems.length) throw new Error(`${fieldLabel(problems[0]![0])}: ${problems[0]![1]}`);

    const files = await checkFiles(person.id, fileKeys(draft).map((k) => draft.data[k]));
    const typeOf = (key: string) => files.find((x) => x.id === draft.data[key])?.mime_type ?? "";
    if (draft.data["final_file"] && !/pdf|word/.test(typeOf("final_file"))) throw new Error("The final file must be PDF or Word.");
    if (draft.data["report_file"] && typeOf("report_file") !== "application/pdf") throw new Error("The similarity report must be a PDF.");
    if (draft.data["project"]) draft.data["project_name"] = await projectName(draft.data["project"] === "none" ? null : draft.data["project"]);

    const sql = db();
    const co = draft.authors.find((a) => a.person_id)?.person_id ?? null;
    if (co === person.id) throw new Error("You are already an author. Add only the others.");
    if (co) {
      const [p] = await sql<{ name: string }[]>`select name from ra_people where id = ${co}`;
      if (!p) throw new Error("Choose the other RA from the list.");
      draft.authors.find((a) => a.person_id)!.name = p.name;
    }

    const outputId = await sql.begin(async (tx) => {
      const [old] = data.id ? await tx<(RaOutput & { flagged_files: { final_file?: string; report_file?: string } | null })[]>`select * from ra_outputs where id = ${data.id} and person_id = ${person.id} for update` : [];
      if (data.id && !old) throw new Error("Output not found.");
      const status = draft.data["status"]!;
      const wasSubmitted = !!old && isSubmitted(old);
      if (wasSubmitted && !isSubmitted({ status })) throw new Error("A submitted entry can't go back to Drafting.");
      if (wasSubmitted && old.type !== draft.type) throw new Error("The type can't be changed after submission.");
      // A draft can't be flagged: it doesn't count yet.
      const similarity = isSubmitted({ status }) ? similarityAfter(draft.data, old?.flagged_files ?? null, MAX_SIMILARITY) : { high: false, flagged: null };
      const published = isPublished({ status });
      const row = {
        type: draft.type,
        title: draft.data["title"]!,
        status,
        date_submitted: draft.data["date_submitted"] ?? null,
        data: tx.json(draft.data),
        authors: tx.json(draft.authors),
        marks: tx.json(draft.marks),
        co_person_id: co,
        high_similarity: similarity.high,
        flagged_files: similarity.flagged ? tx.json(similarity.flagged) : null,
        published_at: published ? (old?.published_at ?? new Date().toISOString()) : null,
      };
      if (!old) {
        const [made] = await tx<{ id: string }[]>`insert into ra_outputs ${tx({ ...row, person_id: person.id })} returning id`;
        return made!.id;
      }
      await tx`update ra_outputs set ${tx(row)}, updated_at = now() where id = ${old.id}`;
      if (old.co_person_id !== co) await tx`update ra_outputs set co_role = null, co_contribution = null where id = ${old.id}`;
      if (wasSubmitted) {
        // Shown through project_name; the id says nothing to a reader.
        const { project: _a, ...was } = flat(old) as Record<string, unknown>;
        const { project: _b, ...now } = flat(draft) as Record<string, unknown>;
        await logChanges(tx, me, { person_id: person.id, record: "Output", record_id: old.id, record_name: row.title }, was, now);
      }
      return old.id;
    });
    return { id: outputId };
  });

export const deleteDraft = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ id }).parse(d))
  .handler(async ({ data }) => {
    const { db, requireUser, ownRecord } = await server();
    const person = await ownRecord(await requireUser(["research_associate"]));
    const gone = await db()`delete from ra_outputs where id = ${data.id} and person_id = ${person.id} and status = 'Drafting' returning id`;
    if (!gone.length) throw new Error("Only a draft can be deleted.");
    return { ok: true };
  });

/** The second RA of a joint output writes only their own role and contribution. */
export const saveMyPart = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ id, role: z.enum(ROLES), contribution: need("your contribution", 5000) }).parse(d))
  .handler(async ({ data }) => {
    const { db, requireUser, ownRecord, logChanges } = await server();
    const me = await requireUser(["research_associate"]);
    const person = await ownRecord(me);
    await db().begin(async (tx) => {
      const [old] = await tx<RaOutput[]>`select * from ra_outputs where id = ${data.id} and co_person_id = ${person.id} for update`;
      if (!old) throw new Error("Output not found.");
      await tx`update ra_outputs set co_role = ${data.role}, co_contribution = ${data.contribution} where id = ${data.id}`;
      if (old.co_role)
        await logChanges(tx, me, { person_id: old.person_id, record: "Output", record_id: old.id, record_name: old.title }, { [`Role of ${person.name}`]: old.co_role, [`Contribution of ${person.name}`]: old.co_contribution }, { [`Role of ${person.name}`]: data.role, [`Contribution of ${person.name}`]: data.contribution });
    });
    return { ok: true };
  });

// ---------- Correction by the Reporting Officer ----------

async function outputForOfficer(outputId: string) {
  const { db, requireUser, personFor, outputsOf } = await server();
  const me = await requireUser(["admin", "official", "vertical_head", "reporting_officer"]);
  const [row] = await db()<{ person_id: string }[]>`select person_id from ra_outputs where id = ${outputId}`;
  if (!row) throw new Error("Output not found.");
  const person = await personFor(me, row.person_id);
  if (person.reporting_officer_id !== me.id) throw new Error("Only this person's Reporting Officer can do this.");
  const output = (await outputsOf([row.person_id])).find((o) => o.id === outputId)!;
  if (!isSubmitted(output)) throw new Error("This entry is still a draft.");
  return { me, output };
}

export const correctOutput = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ id, field: z.string().max(40), value: z.string().trim().max(20), reason: need("the reason", 1000) }).parse(d))
  .handler(async ({ data }) => {
    const { db, logChanges } = await server();
    const { me, output } = await outputForOfficer(data.id);
    const { field, value } = data;
    const place = placeOf(output);
    let own: string;
    if (field in MARKS) {
      const max = MARKS[field as MarkKey].max;
      if (!OUTPUT_TYPES[output.type].marked) throw new Error("This type has no self-marks.");
      if (!/^\d{1,2}$/.test(value) || Number(value) > max) throw new Error(`Give a whole number from 0 to ${max}.`);
      own = String(output.marks[field as MarkKey]?.mark ?? "");
    } else if (field === "scopus" && (place === "journal" || place === "conference")) {
      if (value !== "Yes" && value !== "No") throw new Error("Choose Yes or No.");
      own = ownValue(output, "scopus");
    } else if ((field === "impact_factor" || field === "impact_year") && place === "journal") {
      // Empty means the journal has no impact factor.
      if (value && !(field === "impact_factor" ? /^\d{1,3}(\.\d{1,3})?$/ : /^(19|20)\d{2}$/).test(value)) throw new Error(field === "impact_factor" ? "Enter the impact factor with up to 3 decimals." : "Enter a year, such as 2025.");
      own = ownValue(output, field);
    } else throw new Error("That field can't be corrected.");

    const by = me.full_name ?? me.email;
    await db().begin(async (tx) => {
      const before = output.corrections.find((c) => c.field === field)?.value ?? own;
      await tx`insert into ra_corrections (output_id, field, value, reason, by_name) values (${data.id}, ${field}, ${value}, ${data.reason}, ${by})
        on conflict (output_id, field) do update set value = excluded.value, reason = excluded.reason, by_name = excluded.by_name, at = now()`;
      const label = field in MARKS ? `mark_${field}` : field;
      await logChanges(tx, me, { person_id: output.person_id, record: "Correction", record_id: data.id, record_name: output.title }, { [label]: before }, { [label]: `${value || "None"} (${data.reason})` });
    });
    return { ok: true };
  });

export const markChecked = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ id, checked: z.boolean() }).parse(d))
  .handler(async ({ data }) => {
    const { db } = await server();
    const { me } = await outputForOfficer(data.id);
    await db()`update ra_outputs set checked_by_name = ${data.checked ? (me.full_name ?? me.email) : null}, checked_at = ${data.checked ? new Date().toISOString() : null} where id = ${data.id}`;
    return { ok: true };
  });

// ---------- Work done before the tracker ----------

export const savePastWork = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({ id: id.nullable(), month, kind: z.enum(PAST_KINDS), title: need("the title"), description: need("the description", 5000), given_by_name: need("who gave this work", 200), proof_link: link, proof_file: id.nullable() }).parse(d),
  )
  .handler(async ({ data }) => {
    const { db, requireUser, ownRecord, logChanges } = await server();
    const me = await requireUser(["research_associate"]);
    const person = await ownRecord(me);
    const { id: workId, ...row } = data;
    if (row.month < monthOf(person.joining_date) || row.month >= monthOf(COUNTING_FROM)) throw new Error("Past work runs from your joining month to December 2026.");
    if (row.month > monthOf(indiaNow().date)) throw new Error("That month has not begun.");
    await checkFiles(person.id, [row.proof_file]);
    await db().begin(async (tx) => {
      if (!workId) return void (await tx`insert into ra_past_work ${tx({ ...row, person_id: person.id })}`);
      const [old] = await tx<RaPastWork[]>`select month, kind, title, description, given_by_name, proof_link, proof_file from ra_past_work where id = ${workId} and person_id = ${person.id} for update`;
      if (!old) throw new Error("Entry not found.");
      await tx`update ra_past_work set ${tx(row)}, updated_at = now() where id = ${workId}`;
      await logChanges(tx, me, { person_id: person.id, record: "Past work", record_id: workId, record_name: row.title }, { ...old }, row);
    });
    return { ok: true };
  });

export const deletePastWork = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ id }).parse(d))
  .handler(async ({ data }) => {
    const { db, requireUser, ownRecord, logChanges } = await server();
    const me = await requireUser(["research_associate"]);
    const person = await ownRecord(me);
    await db().begin(async (tx) => {
      const [old] = await tx<RaPastWork[]>`delete from ra_past_work where id = ${data.id} and person_id = ${person.id} returning month, title, description`;
      if (old) await logChanges(tx, me, { person_id: person.id, record: "Past work", record_id: data.id, record_name: old.title }, { Entry: `${old.month}: ${old.title}` }, { Entry: "Deleted" });
    });
    return { ok: true };
  });
