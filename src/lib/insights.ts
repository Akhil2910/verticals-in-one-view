// Derived figures for the dashboard. Pure functions of the project list, so they're easy to test.
import { progressNotApplicable, yetToReceive, type Project, type Vertical } from "./data";

const DAY = 86_400_000;
const iso = (d: Date) => d.toISOString().slice(0, 10);

/** The date a project is meant to finish: expected completion if given, else the proposed end date. */
export const dueDate = (p: Pick<Project, "expected_completion" | "end_date">) => p.expected_completion ?? p.end_date;

export type Attention = {
  overdue: Project[];
  duesOnCompleted: Project[];
  dueSoon: Project[];
};

/** Projects behind the due-date and payment headline figures, as of `today`. */
export function attention(projects: Project[], today = new Date(), soonDays = 90): Attention {
  const t = iso(today);
  const soon = iso(new Date(today.getTime() + soonDays * DAY));
  const open = projects.filter((p) => p.status !== "Completed");
  const byDue = (a: Project, b: Project) => (dueDate(a) ?? "").localeCompare(dueDate(b) ?? "");
  return {
    overdue: open.filter((p) => p.status === "Ongoing" && dueDate(p) && dueDate(p)! < t).sort(byDue),
    duesOnCompleted: projects.filter((p) => p.status === "Completed" && yetToReceive(p) > 0).sort((a, b) => yetToReceive(b) - yetToReceive(a)),
    dueSoon: open.filter((p) => p.status === "Ongoing" && dueDate(p) && dueDate(p)! >= t && dueDate(p)! <= soon).sort(byDue),
  };
}

/** Indian financial year (April–March) containing a date, e.g. "2026-27". */
export function fyOf(date: string) {
  const y = Number(date.slice(0, 4));
  const start = Number(date.slice(5, 7)) >= 4 ? y : y - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, "0")}`;
}

/** From–to dates for a financial year label like "2026-27". */
export function fyRange(fy: string) {
  const start = Number(fy.slice(0, 4));
  return { from: `${start}-04-01`, to: `${start + 1}-03-31` };
}

/** Financial years that any project runs in, newest first. */
export function financialYears(projects: Project[], today = new Date()) {
  const set = new Set<string>([fyOf(iso(today))]);
  for (const p of projects) for (const d of [p.start_date, p.end_date, p.expected_completion]) if (d) set.add(fyOf(d));
  return [...set].sort().reverse();
}

/** Projects started and participants trained per month (by commencement date), oldest first.
 *  Months with no activity in between are included as zeros so the time axis stays even. */
export function monthlyTrend(projects: Project[], range: { from?: string; to?: string } = {}) {
  const m = new Map<string, { month: string; started: number; completed: number; participants: number }>();
  for (const p of projects) {
    if (!p.start_date) continue;
    if ((range.from && p.start_date < range.from) || (range.to && p.start_date > range.to)) continue;
    const key = p.start_date.slice(0, 7);
    const row = m.get(key) ?? { month: key, started: 0, completed: 0, participants: 0 };
    row.started++;
    if (p.status === "Completed") row.completed++;
    row.participants += p.participants ?? 0;
    m.set(key, row);
  }
  const keys = [...m.keys()].sort();
  if (keys.length === 0) return [];
  const out = [];
  for (let [y, mo] = keys[0]!.split("-").map(Number) as [number, number]; ; mo === 12 ? (y++, (mo = 1)) : mo++) {
    const key = `${y}-${String(mo).padStart(2, "0")}`;
    out.push(m.get(key) ?? { month: key, started: 0, completed: 0, participants: 0 });
    if (key === keys.at(-1)) return out;
  }
}

/** "2026-04" → "Apr 26" */
export const monthLabel = (ym: string) =>
  new Date(`${ym}-01T00:00:00`).toLocaleDateString("en-IN", { month: "short", year: "2-digit" });

/** Distinct client names, spelled as first entered, A–Z. Case and extra spaces don't make a new client. */
export function distinctClients(projects: Pick<Project, "client_name">[]) {
  const m = new Map<string, string>();
  for (const p of projects) {
    const name = p.client_name?.trim().replace(/\s+/g, " ");
    if (name && !m.has(name.toLowerCase())) m.set(name.toLowerCase(), name);
  }
  return [...m.values()].sort((a, b) => a.localeCompare(b));
}

/** Same normalisation, for comparing a project's client with a selected one. */
export const clientKey = (s: string | null | undefined) => (s ?? "").trim().replace(/\s+/g, " ").toLowerCase();

/** Verticals by the total cost of their projects, highest first. Equal totals (often zero) go by number of projects. */
export function byTotalCost<V extends { id: string }>(verticals: V[], projects: Pick<Project, "vertical_id" | "total_cost">[]) {
  return verticals
    .map((v) => {
      const ps = projects.filter((p) => p.vertical_id === v.id);
      return { v, n: ps.length, cost: ps.reduce((a, p) => a + Number(p.total_cost), 0) };
    })
    .sort((a, b) => b.cost - a.cost || b.n - a.n)
    .map((r) => r.v);
}

export const totalParticipants = (projects: Project[]) => projects.reduce((a, p) => a + (p.participants ?? 0), 0);

/** Ongoing projects whose physical progress applies. */
export const measuredProgress = (projects: Project[], verticals: Pick<Vertical, "id" | "name">[]) =>
  projects.filter((p) => p.status === "Ongoing" && !progressNotApplicable(p, verticals.find((v) => v.id === p.vertical_id)?.name ?? ""));

/** Mean physical progress of ongoing work, leaving out projects where progress doesn't apply. */
export function averageProgress(projects: Project[], verticals: Pick<Vertical, "id" | "name">[]) {
  const measured = measuredProgress(projects, verticals);
  const sum = measured.reduce((a, p) => a + Number(p.physical_progress), 0);
  return { percent: measured.length ? Math.round(sum / measured.length) : null, projects: measured.length };
}

/** Share of a project's time that has passed (0–100), or null without usable dates. */
export function timeUsed(p: Pick<Project, "start_date" | "expected_completion" | "end_date">, today = new Date()) {
  const due = dueDate(p);
  if (!p.start_date || !due || due <= p.start_date) return null;
  const start = Date.parse(p.start_date);
  return Math.round(Math.min(1, Math.max(0, (Date.parse(iso(today)) - start) / (Date.parse(due) - start))) * 100);
}

/** Points by which time used may run ahead of work done before a project counts as behind. */
export const BEHIND_BY = 20;

/** Every ongoing project in exactly one group, in the order given. */
export function schedule(projects: Project[], verticals: Pick<Vertical, "id" | "name">[], today = new Date()) {
  const out = { overdue: [] as Project[], behind: [] as Project[], onTrack: [] as Project[], unknown: [] as Project[] };
  const measured = new Set(measuredProgress(projects, verticals));
  for (const p of projects) {
    if (p.status !== "Ongoing") continue;
    const due = dueDate(p);
    const used = timeUsed(p, today);
    if (due && due < iso(today)) out.overdue.push(p);
    else if (used === null || !measured.has(p)) out.unknown.push(p);
    else if (used - Number(p.physical_progress) >= BEHIND_BY) out.behind.push(p);
    else out.onTrack.push(p);
  }
  return out;
}

/** Projects started and their total cost per financial year (by commencement date), oldest first. */
export function byFinancialYear(projects: Project[]) {
  const m = new Map<string, { fy: string; projects: number; cost: number; received: number; participants: number }>();
  for (const p of projects) {
    if (!p.start_date) continue;
    const fy = fyOf(p.start_date);
    const row = m.get(fy) ?? { fy, projects: 0, cost: 0, received: 0, participants: 0 };
    row.projects += 1;
    row.cost += Number(p.total_cost);
    row.received += Number(p.amount_received);
    row.participants += p.participants ?? 0;
    m.set(fy, row);
  }
  return [...m.values()].sort((a, b) => a.fy.localeCompare(b.fy));
}
