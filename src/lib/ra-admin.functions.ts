// Admin side of the Research Associate tracker: people and their logins, leave, holidays, scores.
import { queryOptions } from "@tanstack/react-query";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { LOGIN_NAME } from "./ra-import";
import { isDate } from "./ra-output";

const server = async () => ({ ...(await import("@/server/db.server")), ...(await import("@/server/auth.server")), ...(await import("@/server/ra.server")) });
const id = z.string().uuid();
const date = z.string().refine(isDate, "Enter a date.");
const optional = (max: number) => z.string().trim().max(max).nullable().transform((s) => s || null);

export const getRaAdmin = createServerFn({ method: "GET" }).handler(async () => {
  const { db, requireUser, allPeople, allLeave, scoreVersions } = await server();
  await requireUser(["admin"]);
  const [people, leave, scores, officers, waiting] = await Promise.all([
    allPeople(), allLeave(), scoreVersions(),
    db()<{ id: string; name: string; email: string }[]>`select id, coalesce(full_name, email) as name, email from users where role::text not in ('research_associate', 'staff') order by 2`,
    // Logins whose owner has not filled in their details yet.
    db()<{ id: string; name: string; email: string; designation: "RA" | "SRA" | null }[]>`
      select u.id, coalesce(u.full_name, u.email) as name, u.email, u.ra_designation as designation from users u
      where u.role::text = 'research_associate' and not exists (select 1 from ra_people p where p.user_id = u.id) order by 2`,
  ]);
  return { people, leave, scores, officers, waiting };
});
export const raAdminQuery = queryOptions({ queryKey: ["ra", "admin"], queryFn: () => getRaAdmin() });

const person = z
  .object({
    name: z.string().trim().min(1, "Enter the name.").max(120),
    designation: z.enum(["RA", "SRA"]),
    vertical_id: id,
    reporting_officer_id: id.nullable(),
    joining_date: date,
    left_on: date.nullable(),
    orcid: optional(19).refine((s) => !s || /^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/.test(s), "Write the ORCID number as 0000-0000-0000-0000."),
    expertise: optional(500),
  })
  .refine((p) => !p.left_on || p.left_on >= p.joining_date, "The last day is before the joining date.");
/** What they sign in with: an email, or a username such as "a.kumar". */
const email = z.string().trim().toLowerCase().max(255).regex(LOGIN_NAME, "Enter an email, or a username of letters, digits, dots and dashes.");

type Tx = import("@/server/ra.server").Tx;
type User = import("@/server/auth.server").SessionUser;

/** A random temporary password without look-alike letters. It has to be changed at first sign-in. */
function temporaryPassword() {
  const letters = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from(crypto.getRandomValues(new Uint32Array(10)), (n) => letters[n % letters.length]).join("");
}

async function savePersonRow(tx: Tx, me: User, personId: string | null, row: z.infer<typeof person>, login: string | null) {
  const { logChanges } = await server();
  if (row.reporting_officer_id) {
    const [o] = await tx<{ ra: boolean }[]>`select role::text = 'research_associate' as ra from users where id = ${row.reporting_officer_id}`;
    if (!o || o.ra) throw new Error("Choose the Reporting Officer from the list.");
  }
  let user_id: string | null = null;
  if (personId) {
    const [old] = await tx<Record<string, unknown>[]>`select name, designation, vertical_id, reporting_officer_id, joining_date, left_on, orcid, expertise, user_id from ra_people where id = ${personId} for update`;
    if (!old) throw new Error("Research Associate not found.");
    const { user_id: was, ...before } = old;
    user_id = was as string | null;
    await tx`update ra_people set ${tx(row)} where id = ${personId}`;
    if (user_id) await tx`update users set full_name = ${row.name} where id = ${user_id}`;
    // Ids become names so the log can be read.
    const named = async (p: Record<string, unknown>) => {
      const [n] = await tx<{ unit: string; officer: string | null }[]>`select (select name from verticals where id = ${p["vertical_id"] as string}) as unit, (select coalesce(full_name, email) from users where id = ${p["reporting_officer_id"] as string | null}::uuid) as officer`;
      const { vertical_id: _v, reporting_officer_id: _r, ...rest } = p;
      return { ...rest, unit: n!.unit, reporting_officer: n!.officer };
    };
    await logChanges(tx, me, { person_id: personId, record: "Person", record_id: personId, record_name: row.name }, await named(before), await named(row));
  } else {
    const [made] = await tx<{ id: string }[]>`insert into ra_people ${tx(row)} returning id`;
    personId = made!.id;
  }
  if (!login || user_id) return null;
  // A login made earlier, whose owner has not filled in their details, is joined to this record.
  const [waiting] = await tx<{ id: string }[]>`
    select id from users u where lower(email) = ${login} and role::text = 'research_associate' and not exists (select 1 from ra_people p where p.user_id = u.id)`;
  const made = waiting ? null : await makeLogin(tx, { name: row.name, designation: row.designation, email: login, reporting_officer_id: null });
  await tx`update ra_people set user_id = ${waiting?.id ?? made!.id} where id = ${personId}`;
  return made && made.login;
}

const loginInput = z.object({ name: z.string().trim().min(1, "Enter the name.").max(120), designation: z.enum(["RA", "SRA"]), email, reporting_officer_id: id.nullable() });

/** Makes a Research Associate's login. The temporary password is returned once and never stored as it is. */
async function makeLogin(tx: Tx, who: z.infer<typeof loginInput>) {
  const { hashPassword } = await server();
  if (who.reporting_officer_id) {
    const [o] = await tx`select 1 from users where id = ${who.reporting_officer_id} and role::text <> 'research_associate'`;
    if (!o) throw new Error("Choose the Reporting Officer from the list.");
  }
  const password = temporaryPassword();
  const [taken] = await tx`select 1 from users where lower(email) = ${who.email}`;
  if (taken) throw new Error(`The login ${who.email} already exists.`);
  const [u] = await tx<{ id: string }[]>`
    insert into users (email, password_hash, full_name, role, must_change_password, ra_designation, ra_reporting_officer_id)
    values (${who.email}, ${await hashPassword(password)}, ${who.name}, 'research_associate', true, ${who.designation}, ${who.reporting_officer_id}) returning id`;
  return { id: u!.id, login: { name: who.name, email: who.email, password } };
}

/** A login only: the person fills in their own details at first sign-in. */
export const createRaLogin = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => loginInput.parse(d))
  .handler(async ({ data }) => {
    const { db, requireUser } = await server();
    await requireUser(["admin"]);
    return (await db().begin((tx) => makeLogin(tx, data))).login;
  });

/** Saves one person; with an email, also makes their login and returns its temporary password once. */
export const savePerson = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ id: id.nullable(), person, email: email.nullable() }).parse(d))
  .handler(async ({ data }) => {
    const { db, requireUser } = await server();
    const me = await requireUser(["admin"]);
    const login = await db().begin((tx) => savePersonRow(tx, me, data.id, data.person, data.email));
    return { login };
  });

/** Loads the Excel list: all rows or none. A row whose email is already an RA's updates that person. */
export const importPeople = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z
      .object({
        rows: z
          // Without a unit and joining date a row makes a login only.
          .array(z.union([z.object({ person, email: email.nullable() }), z.object({ login: loginInput })]))
          .min(1)
          .max(500),
      })
      .parse(d))
  .handler(async ({ data }) => {
    const { db, requireUser, allPeople } = await server();
    const me = await requireUser(["admin"]);
    const people = await allPeople();
    const logins: { name: string; email: string; password: string }[] = [];
    let updated = 0;
    await db().begin(async (tx) => {
      for (const [i, r] of data.rows.entries()) {
        if ("login" in r) {
          try {
            logins.push((await makeLogin(tx, r.login)).login);
          } catch (e) {
            throw new Error(`Row ${i + 2}: ${(e as Error).message}`);
          }
          continue;
        }
        const same = people.find((p) => (r.email && p.email ? p.email.toLowerCase() === r.email : p.name.toLowerCase() === r.person.name.toLowerCase() && p.vertical_id === r.person.vertical_id));
        if (same) updated++;
        try {
          const login = await savePersonRow(tx, me, same?.id ?? null, { ...r.person, left_on: r.person.left_on ?? same?.left_on ?? null }, r.email);
          if (login) logins.push(login);
        } catch (e) {
          throw new Error(`Row ${i + 2}: ${(e as Error).message}`);
        }
      }
    });
    return { added: data.rows.length - updated, updated, logins };
  });

export const addLeave = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ person_id: id, from_date: date, to_date: date, note: optional(200) }).refine((l) => l.to_date >= l.from_date, "The last day is before the first.").parse(d))
  .handler(async ({ data }) => {
    const { db, requireUser } = await server();
    await requireUser(["admin"]);
    await db()`insert into ra_leave ${db()(data)}`;
    return { ok: true };
  });

export const deleteLeave = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ id }).parse(d))
  .handler(async ({ data }) => {
    const { db, requireUser } = await server();
    await requireUser(["admin"]);
    await db()`delete from ra_leave where id = ${data.id}`;
    return { ok: true };
  });

const score = z.number({ message: "Enter every score." }).int().min(0).max(100, "Scores go up to 100.");
/** Adds a new version, used for entries published from now on. */
export const saveScores = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        bands: z.array(z.object({ from: z.number({ message: "Enter every limit." }).min(0).max(999), score })).length(4),
        conference_scopus: score, journal_reviewed: score, conference: score, press: score, journal: score, nium_magazine: score, kb: score,
      })
      .refine((s) => s.bands[3]!.from === 0 && s.bands.every((b, i) => i === 0 || b.from < s.bands[i - 1]!.from), "The impact factor limits must go down from one line to the next.")
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { db, requireUser } = await server();
    const me = await requireUser(["admin"]);
    await db()`insert into ra_score_settings (scores, by_name) values (${db().json(data)}, ${me.full_name ?? me.email})`;
    return { ok: true };
  });
