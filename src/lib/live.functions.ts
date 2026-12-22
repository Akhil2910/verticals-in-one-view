// Figures for the public /live page. No sign-in, so it returns headline counts and MoU photo
// titles only: never money, issues, statuses that flag a problem, project names or people.
import { createServerFn } from "@tanstack/react-start";

export type Live = {
  projects: number;
  completed: number;
  ongoing: number;
  participants: number;
  clients: number;
  verticals: { id: string; name: string; projects: number; completed: number }[];
  years: { fy: string; projects: number; participants: number }[];
  mous: { id: string; title: string; date: string | null }[];
};

// One result shared for a few seconds, so many open screens cost the database one query set.
const FRESH_MS = 5_000;
let cached: { at: number; value: Promise<Live> } | undefined;

export const getLive = createServerFn({ method: "GET" }).handler(async (): Promise<Live> => {
  if (cached && Date.now() - cached.at < FRESH_MS) return cached.value;
  const value = load();
  cached = { at: Date.now(), value };
  value.catch(() => (cached = undefined));
  return value;
});

async function load(): Promise<Live> {
  const { db } = await import("@/server/db.server");
  const sql = db();
  const [[t], verticals, byYear, mous] = await Promise.all([
    sql<Omit<Live, "verticals" | "years" | "mous">[]>`
      select count(*)::int as projects,
        count(*) filter (where status = 'Completed')::int as completed,
        count(*) filter (where status = 'Ongoing')::int as ongoing,
        coalesce(sum(participants), 0)::int as participants,
        count(distinct lower(regexp_replace(trim(client_name), '\\s+', ' ', 'g'))) filter (where trim(client_name) not in ('', '-', 'NA', 'N/A'))::int as clients
      from projects`,
    // Every vertical comes back, so its colour matches the one used inside the portal.
    sql<Live["verticals"]>`
      select v.id, v.name, count(p.id)::int as projects, count(p.id) filter (where p.status = 'Completed')::int as completed
      from verticals v left join projects p on p.vertical_id = v.id group by v.id order by v.name`,
    sql<{ y: number; projects: number; participants: number }[]>`
      select extract(year from start_date - interval '3 months')::int as y, count(*)::int as projects, coalesce(sum(participants), 0)::int as participants
      from projects where start_date <= current_date group by 1 order by 1`,
    sql<Live["mous"]>`select id, title, record_date as date from records where category = 'mou_photo' order by coalesce(record_date, created_at::date) desc, created_at desc`,
  ]);
  return { ...t!, verticals: [...verticals], years: lastYears(byYear), mous: [...mous] };
}

/** The latest five financial years with activity, quiet years between them included as zero. */
export function lastYears(rows: { y: number; projects: number; participants: number }[]): Live["years"] {
  if (!rows.length) return [];
  const end = Math.max(...rows.map((r) => r.y));
  const first = Math.min(...rows.map((r) => r.y).filter((y) => y > end - 5));
  return Array.from({ length: end - first + 1 }, (_, i) => {
    const y = first + i;
    const r = rows.find((x) => x.y === y);
    return { fy: `${y}-${String((y + 1) % 100).padStart(2, "0")}`, projects: r?.projects ?? 0, participants: r?.participants ?? 0 };
  });
}
