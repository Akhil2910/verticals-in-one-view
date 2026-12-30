// Rules of teams, daily work done reports and the holiday calendar, shared by the server and
// the pages. Dates are YYYY-MM-DD, India time.
import type { Role } from "./types";
import { addDays } from "./room";

export const DAY_KINDS = ["Office", "Field visit", "Tour", "Training", "Leave"] as const;
export type DayKind = (typeof DAY_KINDS)[number];
/** A report can be written or corrected on its day and for this many days after. */
export const EDIT_DAYS = 30;
/** Days of an exported period can still be corrected for this many days; then only an admin can reopen them. */
export const LOCK_DAYS = 2;
export const MAX_LINES = 20;
export const OTHER_WORK = "Other office work";

export type Holiday = { id: string; day: string; name: string; optional: boolean };
export type DayEntry = { project_id: string | null; /** Null for other office work. */ project_name: string | null; work: string };
export type DayReport = { id: string; user_id: string; day: string; kind: DayKind; problem: string | null; created_at: string; updated_at: string; entries: DayEntry[] };
export type Team = {
  id: string;
  name: string;
  lead_id: string | null;
  lead: string | null;
  vertical_id: string | null;
  vertical: string | null;
  members: { id: string; name: string; since: string }[];
  projects: { id: string; name: string }[];
};

const weekday = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay();

/** Why the office is closed that day, or null on a working day. Optional holidays are working days. */
export function closedFor(date: string, holidays: Holiday[]) {
  const named = holidays.filter((h) => h.day === date && !h.optional).map((h) => h.name);
  if (named.length) return named.join(", ");
  const day = weekday(date);
  if (day === 0) return "Sunday";
  const d = Number(date.slice(8));
  return day === 6 && d >= 8 && d <= 14 ? "Second Saturday" : null;
}

export const optionalOn = (date: string, holidays: Holiday[]) => holidays.filter((h) => h.day === date && h.optional).map((h) => h.name).join(", ") || null;

export type StaffDetails = { designation: string | null; employee_id: string | null; section: string | null; reporting_to: string | null };
/** Details kept with an export win; what was empty then is filled from today's. */
export const mergeDetails = (kept: StaffDetails | null | undefined, now: StaffDetails): StaffDetails => ({
  designation: kept?.designation || now.designation,
  employee_id: kept?.employee_id || now.employee_id,
  section: kept?.section || now.section,
  reporting_to: kept?.reporting_to || now.reporting_to,
});
export type DayExport = { id: string; from_day: string; to_day: string; exported_at: string; locks_at: string; reopened_at: string | null; reopened_by: string | null; /** The person's details on that day; null on older exports. */ details: StaffDetails | null; /** Reports of the period changed since. */ changed: number };
/** The number printed on the PDF. */
export const exportRef = (e: Pick<DayExport, "id">) => `DWR-${e.id.slice(0, 8).toUpperCase()}`;
const covers = (e: Pick<DayExport, "from_day" | "to_day">, day: string) => e.from_day <= day && day <= e.to_day;
export const isLocked = (e: Pick<DayExport, "locks_at">, now: Date) => new Date(e.locks_at) <= now;

export type DayAccess = "open" | "future" | "old" | "locked";
/** Whether the day's report can be written. The earliest export decides, so exporting again never gives more time. */
export function dayAccess(day: string, today: string, now: Date, exports: DayExport[]): DayAccess {
  if (day > today) return "future";
  const own = exports.filter((e) => covers(e, day));
  if (own.some((e) => isLocked(e, now))) return "locked";
  return day >= addDays(today, -EDIT_DAYS) || own.some((e) => e.reopened_at) ? "open" : "old";
}
export const ACCESS_WORDS: Record<Exclude<DayAccess, "open">, string> = {
  future: "A report can't be written for a day that hasn't come yet.",
  old: `Reports can be written or changed for ${EDIT_DAYS} days only.`,
  locked: `This day is in a report that was exported more than ${LOCK_DAYS} days ago, so it is locked. An admin can reopen it.`,
};
/** When the day will lock, if it is in an exported period. */
export const locksOn = (day: string, exports: DayExport[]) => exports.filter((e) => covers(e, day)).map((e) => e.locks_at).sort((a, b) => Date.parse(a) - Date.parse(b))[0] ?? null;

/** The office's reporting period runs from the 22nd to the 21st: the last one that is complete. */
export function lastPeriod(today: string) {
  const end = `${Number(today.slice(8)) >= 21 ? today.slice(0, 7) : addDays(`${today.slice(0, 7)}-01`, -1).slice(0, 7)}-21`;
  return { from: `${addDays(`${end.slice(0, 7)}-01`, -1).slice(0, 7)}-22`, to: end };
}
/** The 22nd to 21st periods from the first report until today, newest first. The running one ends today. */
export function officePeriods(first: string, today: string, max = 36) {
  const last = lastPeriod(today);
  const list: { from: string; to: string; running: boolean }[] = last.to === today ? [] : [{ from: addDays(last.to, 1), to: today, running: true }];
  for (let p = last; p.to >= first && list.length < max; p = lastPeriod(addDays(p.from, -1))) list.push({ ...p, running: false });
  return list;
}
export function daysOf(from: string, to: string) {
  const days: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) days.push(d);
  return days;
}
/** What is wrong with a chosen period, or null. */
export function periodProblem(from: string, to: string, maxDays = 366) {
  if (!from || !to) return "Choose both dates.";
  if (to < from) return "The end date is before the start date.";
  return addDays(from, maxDays) <= to ? `Choose ${maxDays} days or fewer.` : null;
}
/** What stops a period being exported, or null. */
export const exportProblem = (from: string, to: string, today: string) => periodProblem(from, to) ?? (to > today ? "The period isn't over yet. Choose an end date up to today." : null);

/** The counts at the top of a report for a period. */
export function periodTotals(from: string, to: string, today: string, since: string | null, reports: DayReport[], holidays: Holiday[]) {
  const states = daysOf(from, to).map((d) => dayState(d, today, since, reports.find((r) => r.day === d), holidays));
  const count = (s: DayState) => states.filter((x) => x === s).length;
  const byProject = new Map<string, number>();
  // Days on which each project was worked on; one day can count for several.
  for (const r of reports) for (const name of new Set(r.entries.map((e) => e.project_name ?? OTHER_WORK))) byProject.set(name, (byProject.get(name) ?? 0) + 1);
  return { worked: count("filled"), leave: count("leave"), closed: count("closed"), missing: count("missing"), byProject: [...byProject].sort((a, b) => b[1] - a[1]) };
}

export type DayState = "filled" | "leave" | "closed" | "missing" | "due" | "none";
/** `since` is when reports began to be expected of the person; null while they are in no team. */
export function dayState(day: string, today: string, since: string | null, report: Pick<DayReport, "kind"> | undefined, holidays: Holiday[]): DayState {
  if (report) return report.kind === "Leave" ? "leave" : "filled";
  if (closedFor(day, holidays)) return "closed";
  if (!since || day < since || day > today) return "none";
  return day === today ? "due" : "missing";
}

export type ProjectChoice = { id: string; name: string; vertical: string; /** One of the person's own teams' projects. */ own: boolean; /** 0 for the one reported last, then 1, 2…; null if not used lately. */ recent: number | null };
/** Projects that have every word typed, anywhere in the name or vertical: used and team projects first. */
export function findProjects(all: ProjectChoice[], q: string, vertical: string | null) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const rank = (p: ProjectChoice) => (p.recent !== null ? 0 : p.own ? 1 : 2);
  return all.filter((p) => (!vertical || p.vertical === vertical) && words.every((w) => `${p.name} ${p.vertical}`.toLowerCase().includes(w))).sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
}

export type DayDraft = { day: string; kind: DayKind; problem: string | null; entries: { project_id: string | null; work: string }[] };

/** What stops a report being saved, or null. */
export function draftProblem(d: Omit<DayDraft, "day">) {
  if (d.kind === "Leave") return null;
  if (!d.entries.length) return "Add at least one line of work.";
  if (d.entries.some((e) => !e.work.trim())) return "Write what was done on every line.";
  return null;
}

type Person = { id: string; role: Role; vertical_id: string | null };
/** Admins and officials see every team; a lead their own; a vertical head those of the vertical too. */
export const seesTeam = (me: Person, t: Pick<Team, "lead_id" | "vertical_id">) =>
  me.role === "admin" || me.role === "official" || t.lead_id === me.id || (me.role === "vertical_head" && !!t.vertical_id && t.vertical_id === me.vertical_id);
/** Officials only read, except a team they lead themselves. */
export const editsTeam = (me: Person, t: Pick<Team, "lead_id" | "vertical_id">) => (me.role !== "official" || t.lead_id === me.id) && seesTeam(me, t);
/** Who may make a team and name its lead. A lead without this changes only members and projects. */
export const makesTeams = (role: Role | null) => role === "admin" || role === "vertical_head";

export const showDays = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;
