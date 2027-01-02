// Rules of teams, daily work done reports and the holiday calendar, shared by the server and
// the pages. Dates are YYYY-MM-DD, India time.
import type { Role } from "./types";
import { addMonths, monthOf } from "./ra";
import { addDays } from "./room";

export const DAY_KINDS = ["Office", "Field visit", "Tour", "Training", "Leave"] as const;
export type DayKind = (typeof DAY_KINDS)[number];
/** After a month closes, people can still write and correct its reports for this many days. */
export const GRACE_DAYS = 2;
export const MAX_LINES = 20;
export const OTHER_WORK = "Other office work";

export type Holiday = { id: string; day: string; name: string; optional: boolean };
export type DayEntry = { project_id: string | null; /** Null for other office work. */ project_name: string | null; work: string };
export type DayReport = { id: string; user_id: string; day: string; kind: DayKind; problem: string | null; created_at: string; updated_at: string; entries: DayEntry[]; /** The lead's last change after the month closed. */ corrected: { by: string; at: string; reason: string } | null };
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
export type DayExport = { id: string; from_day: string; to_day: string; exported_at: string; /** The person's details on that day; null on older exports. */ details: StaffDetails | null; /** Reports of the period changed since. */ changed: number };
/** The number printed on the PDF. */
export const exportRef = (e: Pick<DayExport, "id">) => `DWR-${e.id.slice(0, 8).toUpperCase()}`;

/** When months close: the usual day, and the months with a date of their own. */
export type Closing = { usual: number; months: Record<string, string>; /** Months HR has exported. */ exported: string[] };
export type Period = { month: string; from: string; to: string; /** The last day on which people can write or correct their reports. */ until: string };
const usualDate = (month: string, usual: number) => {
  const end = addDays(`${addMonths(month, 1)}-01`, -1);
  return usual >= Number(end.slice(8)) ? end : `${month}-${String(usual).padStart(2, "0")}`;
};
export const closesOn = (month: string, c: Closing) => c.months[month] ?? usualDate(month, c.usual);
/** A month's reports run from the day after the month before closed. */
export function periodFor(month: string, c: Closing): Period {
  const to = closesOn(month, c);
  return { month, from: addDays(closesOn(addMonths(month, -1), c), 1), to, until: addDays(to, GRACE_DAYS) };
}
export function periodOn(day: string, c: Closing): Period {
  // A month can close a little before it starts or after it ends.
  for (let m = addMonths(monthOf(day), -1); ; m = addMonths(m, 1)) if (closesOn(m, c) >= day) return periodFor(m, c);
}
/** The last period that is complete. */
export function lastPeriod(today: string, c: Closing): Period {
  const p = periodOn(today, c);
  return p.to === today ? p : periodFor(addMonths(p.month, -1), c);
}
/** The periods from the first report until today, newest first. The running one ends today. */
export function officePeriods(first: string, today: string, c: Closing, max = 36) {
  const now = periodOn(today, c);
  const list: (Period & { running: boolean })[] = now.to === today ? [] : [{ ...now, to: today, running: true }];
  for (let p = lastPeriod(today, c); p.to >= first && list.length < max; p = periodFor(addMonths(p.month, -1), c)) list.push({ ...p, running: false });
  return list;
}

export type DayAccess = "open" | "future" | "closed";
/** Whether people can write their own report for the day. Once closed, only their lead can change it. */
export const dayAccess = (day: string, today: string, c: Closing): DayAccess => (day > today ? "future" : today > periodOn(day, c).until ? "closed" : "open");
export const ACCESS_WORDS: Record<Exclude<DayAccess, "open">, string> = {
  future: "A report can't be written for a day that hasn't come yet.",
  closed: "This month is closed. Only your team's lead can change it now.",
};
/** Where a month stands for HR, who can export it only when no one can change their own report any more. */
export const monthState = (p: Period, today: string, c: Closing): "running" | "grace" | "ready" | "exported" => (c.exported.includes(p.month) ? "exported" : today <= p.to ? "running" : today <= p.until ? "grace" : "ready");

/** What stops a month getting this closing date, or null. */
export function closingProblem(month: string, day: string, today: string, c: Closing) {
  if (c.exported.includes(month)) return "HR has exported this month, so its closing date can't change.";
  if (day < today) return "Choose today or a later date.";
  if (day <= closesOn(addMonths(month, -1), c)) return "Choose a date after the month before closes.";
  if (day >= closesOn(addMonths(month, 1), c)) return "Choose a date before the next month closes.";
  return null;
}
/** A new usual day never moves months that are over: the closing dates to fix first, or what is wrong. */
export function changeUsual(usual: number, first: string, today: string, c: Closing): { fix: Record<string, string> } | { problem: string } {
  const now = periodOn(today, c).month;
  const fix: Record<string, string> = {};
  for (let m = first; m < now; m = addMonths(m, 1)) fix[m] = closesOn(m, c);
  // The running month keeps its date if the new one has gone by already.
  if (!c.months[now] && usualDate(now, usual) < today) fix[now] = closesOn(now, c);
  const next: Closing = { ...c, usual, months: { ...c.months, ...fix } };
  for (let m = now, i = 0; i < 24; m = addMonths(m, 1), i++) if (closesOn(m, next) <= closesOn(addMonths(m, -1), next)) return { problem: "A month with a date of its own would then close out of order. Change that date first." };
  return { fix };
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

const indiaDate = (t: string) => new Date(t).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
const sameText = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");

/** What a lead reads from one person's reports in a period. Reports only say what was done, so this counts days, never quality. */
export function analyse(from: string, to: string, today: string, since: string | null, reports: DayReport[], holidays: Holiday[]) {
  const own = reports.filter((r) => r.day >= from && r.day <= to).sort((a, b) => a.day.localeCompare(b.day));
  const totals = periodTotals(from, to, today, since, own, holidays);
  const worked = own.filter((r) => r.kind !== "Leave");
  const projects = new Map<string, { name: string; days: number; lines: { day: string; work: string }[] }>();
  const seen = new Set<string>();
  let lines = 0;
  let repeated = 0;
  for (const r of worked) {
    const onDay = new Set<string>();
    for (const e of r.entries) {
      const key = e.project_id ?? e.project_name ?? "";
      const p = projects.get(key) ?? { name: e.project_name ?? OTHER_WORK, days: 0, lines: [] };
      projects.set(key, p);
      if (!onDay.has(key)) p.days++;
      onDay.add(key);
      p.lines.push({ day: r.day, work: e.work });
      lines++;
      if (seen.has(`${key} ${sameText(e.work)}`)) repeated++;
    }
    // Only after the whole day, so the same words twice on one day don't count.
    for (const e of r.entries) seen.add(`${e.project_id ?? e.project_name ?? ""} ${sameText(e.work)}`);
  }
  const weeks = new Map<string, { from: string; filed: number; due: number }>();
  for (const d of daysOf(from, to)) {
    const state = dayState(d, today, since, own.find((r) => r.day === d), holidays);
    const sunday = addDays(d, -weekday(d));
    const w = weeks.get(sunday) ?? { from: sunday < from ? from : sunday, filed: 0, due: 0 };
    weeks.set(sunday, w);
    if (state === "filled") w.filed++;
    if (state === "filled" || state === "missing") w.due++;
  }
  return {
    worked: totals.worked,
    leave: totals.leave,
    missing: totals.missing,
    /** Working days that are over, without leave. */
    due: totals.worked + totals.missing,
    /** Reports first written two or more days after the day itself. */
    late: worked.filter((r) => indiaDate(r.created_at) > addDays(r.day, 1)).length,
    lines,
    repeated,
    kinds: DAY_KINDS.filter((k) => k !== "Leave").map((kind) => ({ kind, days: worked.filter((r) => r.kind === kind).length })).filter((k) => k.days),
    projects: [...projects.values()].sort((a, b) => b.days - a.days || a.name.localeCompare(b.name)),
    weeks: [...weeks.values()].filter((w) => w.due),
    help: own.filter((r) => r.problem).map((r) => ({ day: r.day, text: r.problem! })).reverse(),
  };
}
export type Analysis = ReturnType<typeof analyse>;
