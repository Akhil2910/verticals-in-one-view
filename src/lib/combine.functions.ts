// Combining batch projects: admins, and vertical heads in their own vertical.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { combine, type Part } from "./combine";
import { expenditureProblem, isTraining } from "./data";
import type { Project } from "./types";

const server = async () => ({ ...(await import("@/server/db.server")), ...(await import("@/server/auth.server")) });

export const combineProjects = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        name: z.string().trim().min(1, "Enter the project's name.").max(300),
        parts: z
          .array(z.object({ id: z.string().uuid(), batch: z.string().trim().min(1, "Every batch needs a name.").max(100), /** As the person saw it. */ updated_at: z.string() }))
          .min(2, "Choose at least two projects.")
          .max(50, "Choose 50 projects or fewer."),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { db, requireUser } = await server();
    const me = await requireUser(["admin", "vertical_head"]);
    const ids = data.parts.map((p) => p.id);
    if (new Set(ids).size !== ids.length) throw new Error("A project is chosen twice.");
    return db().begin(async (tx) => {
      const rows = await tx<(Project & { vertical: string })[]>`select p.*, v.name as vertical from projects p join verticals v on v.id = p.vertical_id where p.id = any(${ids}::uuid[]) order by p.id for update of p`;
      if (rows.length !== ids.length) throw new Error("One of these projects no longer exists. Reload the page.");
      if (me.role === "vertical_head" && rows.some((r) => r.vertical_id !== me.vertical_id)) throw new Error("You can only combine projects in your own vertical.");
      if (rows.some((r) => r.vertical_id !== rows[0]!.vertical_id)) throw new Error("Choose projects of one vertical.");
      if (!isTraining(rows[0]!.vertical)) throw new Error("Only training projects have batches.");
      const parts: Part[] = data.parts.map((x) => ({ project: rows.find((r) => r.id === x.id)!, batch: x.batch }));
      if (data.parts.some((x, i) => x.updated_at !== parts[i]!.project.updated_at)) throw new Error("One of these projects was changed meanwhile. Reload the page and check again.");
      const made = combine(data.name, parts);
      const wrong = expenditureProblem(made);
      if (wrong) throw new Error(wrong);
      if (made.batches.length > 200 || [made.partner_vendors, made.man_hours, made.other_expenses].some((l) => l.length > 50)) throw new Error("Together these projects have too many lines for one project. Combine fewer.");
      if (Object.values(made).some((v) => typeof v === "string" && v.length > 10_000)) throw new Error("Together the notes of these projects are too long for one project. Shorten them first, or combine fewer.");

      const [keep, ...others] = ids as [string, ...string[]];
      await tx`
        insert into project_combines (project_id, combined_by, combined_by_name, was)
        select ${keep}, ${me.id}, ${me.full_name ?? me.email}, jsonb_agg(jsonb_build_object('project', to_jsonb(p),
          'files', (select coalesce(jsonb_agg(jsonb_build_object('id', f.id, 'title', f.title)), '[]') from project_files f where f.project_id = p.id),
          'day_entries', (select coalesce(jsonb_agg(jsonb_build_array(e.report_id, e.position)), '[]') from day_entries e where e.project_id = p.id),
          'teams', (select coalesce(jsonb_agg(t.team_id), '[]') from team_projects t where t.project_id = p.id),
          'tasks', (select coalesce(jsonb_agg(k.id), '[]') from ra_tasks k where k.project_id = p.id)))
        from projects p where p.id = any(${ids}::uuid[])`;
      // Each file says which batch it came from.
      for (const x of data.parts) await tx`update project_files set title = ${x.batch} || ': ' || title, project_id = ${keep} where project_id = ${x.id}`;
      await tx`insert into team_projects (team_id, project_id) select distinct team_id, ${keep}::uuid from team_projects where project_id = any(${others}::uuid[]) on conflict do nothing`;
      // Only the link moves: reports keep the project's name as it was written, also in closed months.
      await tx`update day_entries set project_id = ${keep} where project_id = any(${others}::uuid[])`;
      await tx`update ra_tasks set project_id = ${keep} where project_id = any(${others}::uuid[])`;
      await tx`delete from projects where id = any(${others}::uuid[])`;
      await tx`
        update projects set ${tx({ ...made, batches: tx.json(made.batches), partner_vendors: tx.json(made.partner_vendors), man_hours: tx.json(made.man_hours), other_expenses: tx.json(made.other_expenses), updated_by: me.id, updated_by_name: me.full_name ?? me.email })}, updated_at = now()
        where id = ${keep}`;
      return { id: keep };
    });
  });
