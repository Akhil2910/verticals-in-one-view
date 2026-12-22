// Figures for the public /live page. No sign-in, so it returns headline counts and the
// names of pictures and partners uploaded for this page only: never money, issues, statuses that flag a problem, project names or people.
import { createServerFn } from "@tanstack/react-start";

export type LivePicture = { id: string; title: string; date: string | null };

export type Live = {
  projects: number;
  completed: number;
  ongoing: number;
  participants: number;
  clients: number;
  verticals: { id: string; name: string; projects: number; completed: number }[];
  mous: LivePicture[];
  photos: LivePicture[];
  partners: LivePicture[];
  clientLogos: LivePicture[];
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

const byName = (list: LivePicture[]) => list.sort((a, b) => a.title.localeCompare(b.title));

async function load(): Promise<Live> {
  const { db } = await import("@/server/db.server");
  const sql = db();
  const [[t], verticals, pictures] = await Promise.all([
    sql<Omit<Live, "verticals" | "mous" | "photos" | "partners" | "clientLogos">[]>`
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
    sql<(LivePicture & { category: string })[]>`
      select id, category, title, record_date as date from records where category in ('mou_photo', 'event_photo', 'partner_logo', 'client_logo')
      order by coalesce(record_date, created_at::date) desc, created_at desc`,
  ]);
  const of = (category: string) => pictures.filter((p) => p.category === category).map(({ id, title, date }) => ({ id, title, date }));
  return { ...t!, verticals: [...verticals], mous: of("mou_photo"), photos: of("event_photo"), partners: byName(of("partner_logo")), clientLogos: byName(of("client_logo")) };
}
