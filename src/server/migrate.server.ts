// Applies pending db/migrations/*.sql before the first request is answered, so a deploy that
// only pulls, builds and restarts still gets its schema changes. Same bookkeeping as
// scripts/migrate.mjs. Server-only.
import { db } from "./db.server";

const files = import.meta.glob<string>("../../db/migrations/*.sql", { query: "?raw", import: "default", eager: true });

let done: Promise<void> | undefined;

/** Runs once per server start; a failure is logged and tried again on the next request. */
export const migrated = () =>
  (done ??= migrate().catch((e) => {
    console.error("Database migration failed:", e);
    done = undefined;
  }));

async function migrate() {
  await db().begin(async (tx) => {
    // One server at a time, in case two start together.
    await tx`select pg_advisory_xact_lock(720041)`;
    await tx`create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())`;
    const applied = new Set((await tx<{ name: string }[]>`select name from schema_migrations`).map((r) => r.name));
    for (const path of Object.keys(files).sort()) {
      const name = path.split("/").pop()!;
      if (applied.has(name)) continue;
      await tx.unsafe(files[path]!);
      await tx`insert into schema_migrations (name) values (${name})`;
      console.log(`applied ${name}`);
    }
  });
}
