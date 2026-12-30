// Making staff logins from the names written as project heads and team members. Admins only.
import { queryOptions } from "@tanstack/react-query";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { isName, nameKey, renameIn, splitNames, teamPeople, type TeamProject } from "./people";
import { LOGIN_NAME } from "./ra-import";

const server = async () => ({ ...(await import("@/server/db.server")), ...(await import("@/server/auth.server")) });
type Tx = import("postgres").TransactionSql;

export const getTeamPeople = createServerFn({ method: "GET" }).handler(async () => {
  const { db, requireUser } = await server();
  await requireUser(["admin"]);
  const [projects, users] = await Promise.all([
    db()<TeamProject[]>`select id, name, vertical_id, project_head, team_members from projects`,
    db()<{ name: string; person: boolean }[]>`select full_name as name, role::text in ('staff', 'hr', 'research_associate', 'reporting_officer') or designation is not null as person from users where trim(full_name) <> ''`,
  ]);
  // Shared logins of a vertical or office are not offered as a person.
  return { ...teamPeople(projects, users.map((u) => u.name)), logins: users.filter((u) => u.person).map((u) => u.name.trim()) };
});
export const teamPeopleQuery = queryOptions({ queryKey: ["team-people"], queryFn: () => getTeamPeople() });

/** One name, so that it stays one name in a project's line of names. */
const name = z.string().trim().min(2, "Enter the name.").max(60).transform((s) => s.replace(/\s+/g, " "))
  .refine((s) => splitNames(s).length === 1 && isName(s), "Write one person's name, without commas, “and” or numbers.");

/** Only the names change: who last updated the project, and when, stay as they were. */
async function rename(tx: Tx, from: string, to: string) {
  const rows = await tx<{ id: string; project_head: string | null; team_members: string | null }[]>`select id, project_head, team_members from projects order by id for update`;
  let changed = 0;
  for (const p of rows) {
    const head = renameIn(p.project_head, from, to);
    const team = renameIn(p.team_members, from, to);
    if (head === null && team === null) continue;
    await tx`update projects set project_head = ${head ?? p.project_head}, team_members = ${team ?? p.team_members} where id = ${p.id}`;
    changed++;
  }
  return changed;
}

/** Two spellings are one person: writes the first as the second in every project. */
export const joinNamesInProjects = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ from: z.string().trim().min(1).max(60), to: name }).parse(d))
  .handler(async ({ data }) => {
    const { db, requireUser } = await server();
    await requireUser(["admin"]);
    return { projects: await db().begin((tx) => rename(tx, data.from, data.to)) };
  });

const person = z.object({
  /** As the projects have it now; they get `name` if that differs. */
  written: z.string().trim().min(1).max(60),
  name,
  email: z.string().trim().toLowerCase().max(255).regex(LOGIN_NAME, "Enter an email, or a username of letters, digits, dots and dashes."),
  designation: z.string().trim().max(120).nullable().transform((s) => s || null),
  section: z.string().trim().max(120).nullable(),
});

/** Makes staff logins, all or none. The temporary passwords are returned once and never stored as they are. */
export const createTeamLogins = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ people: z.array(person).min(1).max(100) }).parse(d))
  .handler(async ({ data }) => {
    const { db, requireUser, hashPassword, temporaryPassword } = await server();
    await requireUser(["admin"]);
    const twice = (list: string[]) => list.find((x, i) => list.indexOf(x) !== i);
    const email = twice(data.people.map((p) => p.email));
    if (email) throw new Error(`${email} is given to two people.`);
    const same = twice(data.people.map((p) => nameKey(p.name)));
    if (same) throw new Error(`Two rows have the name ${data.people.find((p) => nameKey(p.name) === same)!.name}. Join them first if they are one person.`);
    const logins: (z.infer<typeof person> & { password: string; hash: string })[] = [];
    for (const p of data.people) { const password = temporaryPassword(); logins.push({ ...p, password, hash: await hashPassword(password) }); }
    await db().begin(async (tx) => {
      const taken = await tx<{ email: string; name: string | null }[]>`select email, full_name as name from users`;
      for (const p of logins) {
        if (taken.some((t) => t.email === p.email)) throw new Error(`A login with ${p.email} already exists.`);
        if (taken.some((t) => t.name && nameKey(t.name) === nameKey(p.name))) throw new Error(`${p.name} already has a login.`);
        await tx`insert into users (email, password_hash, full_name, role, must_change_password, designation, section)
                 values (${p.email}, ${p.hash}, ${p.name}, 'staff', true, ${p.designation}, ${p.section})`;
        if (p.name !== p.written) await rename(tx, p.written, p.name);
      }
    });
    return logins.map((p) => ({ name: p.name, email: p.email, password: p.password }));
  });
