// Loads a file made by export-data.mjs, in one transaction.
// Run migrations first (the server does this on start, or `npm run db:migrate`).
// Usage: DATABASE_URL=postgres://... node scripts/restore-data.mjs <file.json> [--replace]
//   --replace  deletes all existing records (and sign-in sessions) first. The current
//              records are saved next to <file.json> as nium-data-before-replace-<time>.json.
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import postgres from "postgres";

const TABLES = [
  "verticals", "users", "projects", "project_files", "records", "room_bookings",
  "ra_people", "ra_leave", "ra_files", "ra_tasks", "ra_task_months", "ra_updates", "ra_weeks", "ra_outputs", "ra_corrections", "ra_past_work", "ra_score_settings", "ra_log",
  "teams", "team_members", "team_projects", "day_reports", "day_entries", "day_exports", "day_corrections", "report_settings", "report_months", "holidays", "project_combines",
];

const url = process.env.DATABASE_URL;
const args = process.argv.slice(2);
const replace = args.includes("--replace");
const file = args.find((a) => !a.startsWith("--"));
if (!url || !file) {
  console.error("Usage: DATABASE_URL=postgres://... node scripts/restore-data.mjs <file.json> [--replace]");
  process.exit(1);
}

const data = JSON.parse(await readFile(file, "utf8"));
if (data.format !== "nium-data") {
  console.error(`${file} is not a NIUM data export.`);
  process.exit(1);
}

const sql = postgres(url, { max: 1, onnotice: () => {} });
try {
  const counts = {};
  for (const t of TABLES) counts[t] = (await sql`select count(*)::int as n from ${sql(t)}`)[0].n;
  // The migrations fill in the holidays and the closing day themselves, so those alone don't count as records.
  const existing = TABLES.filter((t) => counts[t] > 0 && t !== "holidays" && t !== "report_settings");

  if (existing.length && !replace)
    throw new Error(`The database already has records (${existing.map((t) => `${t}: ${counts[t]}`).join(", ")}). Add --replace to overwrite them.`);

  if (existing.length) {
    // Keep what is about to be deleted, in the same format, so it can be put back.
    const tables = {};
    for (const t of TABLES) tables[t] = (await sql`select to_jsonb(r) as row from ${sql(t)} r`).map((r) => r.row);
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    const backup = path.join(path.dirname(file), `nium-data-before-replace-${stamp}.json`);
    await writeFile(backup, JSON.stringify({ format: "nium-data", version: 1, exported_at: new Date().toISOString(), tables }));
    console.log(`saved the current records to ${backup}`);
  }

  await sql.begin(async (tx) => {
    // Children first, so foreign keys never block the delete.
    for (const t of ["holidays", "report_settings"]) if (data.tables[t]) await tx`delete from ${tx(t)}`;
    for (const t of ["project_combines", "report_months", "day_corrections", "day_exports", "day_entries", "day_reports", "team_projects", "team_members", "teams", "ra_log", "ra_score_settings", "ra_past_work", "ra_corrections", "ra_outputs", "ra_weeks", "ra_updates", "ra_task_months", "ra_tasks", "ra_files", "ra_leave", "ra_people", "room_bookings", "records", "project_files", "projects", "sessions", "users", "verticals"]) await tx`delete from ${tx(t)}`;
    for (const t of TABLES) {
      const rows = data.tables[t] ?? [];
      // Only the columns the file has: ones added since it was exported keep their defaults.
      if (rows.length) {
        const cols = Object.keys(rows[0]);
        await tx`insert into ${tx(t)} (${tx(cols)}) select ${tx(cols)} from jsonb_populate_recordset(null::${tx(t)}, ${tx.json(rows)})`;
      }
      console.log(`${t}: ${rows.length}`);
    }
    // Files from before migration 006 may still hold the retired status.
    await tx`update projects set status = 'Ongoing' where status = 'On hold'`;
    // And from before 009, expenditure without a line for every part of it.
    await tx.unsafe(await readFile(new URL("../db/migrations/009_itemise_expenditure.sql", import.meta.url), "utf8"));
  });
  console.log(existing.length ? "replaced" : "restored");
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
} finally {
  await sql.end();
}
