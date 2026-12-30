// Rules of teams, daily work done reports and the holiday calendar, shared by the server and
// the pages. Dates are YYYY-MM-DD, India time.
import type { Role } from "./types";
import { addDays } from "./room";

export const DAY_KINDS = ["Office", "Field visit", "Tour", "Training", "Leave"] as const;
export type DayKind = (typeof DAY_KINDS)[number];
/** A report can be written or corrected on its day and for this many days after. */
export const EDIT_DAYS = 7;
export const MAX_HOURS = 16;
export const MAX_LINES = 20;
export const OTHER_WORK = "Other office work";

export type Holiday = { id: string; day: string; name: string; optional: boolean };
export type DayEntry = { project_id: string | null; /** Null for other office work. */ project_name: string | null; work: string; hours: number; done: boolean };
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

/** Whether a report can be written for the day. */
export const canWrite = (day: string, today: string) => day <= today && day >= addDays(today, -EDIT_DAYS);

export type DayState = "filled" | "leave" | "closed" | "missing" | "due" | "none";
/** `since` is when reports began to be expected of the person; null while they are in no team. */
export function dayState(day: string, today: string, since: string | null, report: Pick<DayReport, "kind"> | undefined, holidays: Holiday[]): DayState {
  if (report) return report.kind === "Leave" ? "leave" : "filled";
  if (closedFor(day, holidays)) return "closed";
  if (!since || day < since || day > today) return "none";
  return day === today ? "due" : "missing";
}

export type DayDraft = { day: string; kind: DayKind; problem: string | null; entries: { project_id: string | null; work: string; hours: number; done: boolean }[] };
export const hoursOf = (entries: { hours: number }[]) => entries.reduce((a, e) => a + (Number.isFinite(e.hours) ? e.hours : 0), 0);

/** What stops a report being saved, or null. */
export function draftProblem(d: DayDraft, today: string) {
  if (d.day > today) return "A report can't be written for a day that hasn't come yet.";
  if (!canWrite(d.day, today)) return `Reports can be written or changed for ${EDIT_DAYS} days only.`;
  if (d.kind === "Leave") return null;
  if (!d.entries.length) return "Add at least one line of work.";
  if (d.entries.some((e) => !e.work.trim())) return "Write what was done on every line.";
  if (d.entries.some((e) => !(e.hours > 0) || (e.hours * 4) % 1)) return "Enter the hours on every line, in quarters: 0.25, 0.5, 1…";
  if (hoursOf(d.entries) > MAX_HOURS) return `The hours come to more than ${MAX_HOURS} for one day.`;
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

export const showHours = (h: number) => `${Number(h.toFixed(2))} ${h === 1 ? "hour" : "hours"}`;
