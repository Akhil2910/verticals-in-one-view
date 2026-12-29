// Rules of the Research Associate tracker: periods, idle time, targets, scores and reminders.
// Plain functions shared by the server and the pages. Dates are YYYY-MM-DD, India time.
import { addDays, fmtDay } from "./room";

/** Nothing before this day counts for or against anyone. */
export const COUNTING_FROM = "2027-01-01";
export const MAX_SIMILARITY = 10;
/** Planned days below this share of available days mean "Has free time". */
const BUSY_PERCENT = 60;

// ---------- Records ----------

export type RaPerson = {
  id: string;
  user_id: string | null;
  name: string;
  designation: "RA" | "SRA";
  vertical_id: string;
  unit: string;
  reporting_officer_id: string | null;
  reporting_officer: string | null;
  joining_date: string;
  left_on: string | null;
  orcid: string | null;
  expertise: string | null;
  email: string | null;
};
export type RaLeave = { id: string; person_id: string | null; from_date: string; to_date: string; note: string | null };
export const TASK_STATUSES = ["In progress", "Done", "Carried forward"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];
export type RaTask = {
  id: string;
  person_id: string;
  name: string;
  own_research: boolean;
  given_by: string | null;
  given_by_name: string;
  date_given: string;
  due_date: string;
  project_id: string | null;
  project_name: string;
  expected_result: string;
  status: TaskStatus;
  done_on: string | null;
  updated_at: string;
  /** Days planned, by month. */
  planned: Record<string, number>;
};
export type RaUpdate = { task_id: string; week: string; work_done: string; days_spent: number; status: TaskStatus; reason: string | null; proof_link: string | null; proof_file: string | null };
export type RaWeek = { person_id: string; week: string; asked_name: string | null; asked_on: string | null; saved_at: string };
export const PAST_KINDS = ["Project", "Report", "Field visit", "Training", "Other"] as const;
export type RaPastWork = { id: string; month: string; kind: (typeof PAST_KINDS)[number]; title: string; description: string; given_by_name: string; proof_link: string | null; proof_file: string | null };
export type RaFile = { id: string; file_name: string; mime_type: string; size_bytes: number; created_at: string };
export type RaLog = { id: string; at: string; by_name: string; record: string; record_id: string | null; record_name: string; field: string; old_value: string | null; new_value: string | null };

export const OUTPUT_TYPES = {
  research: { label: "Research paper", quarterly: true, scored: true, marked: true },
  policy: { label: "Policy paper", quarterly: true, scored: false, marked: true },
  technical: { label: "Technical paper", quarterly: true, scored: false, marked: false },
  proposal: { label: "Project proposal", quarterly: true, scored: false, marked: false },
  article: { label: "Article", quarterly: false, scored: true, marked: true },
  internal: { label: "Internal document for the NIUM knowledge bank", quarterly: false, scored: true, marked: true },
} as const;
export type OutputType = keyof typeof OUTPUT_TYPES;

export const MARKS = {
  evidence: { label: "Data and evidence", max: 25 },
  original: { label: "Original contribution", max: 20 },
  method: { label: "Method and reasoning", max: 20 },
  fit: { label: "Fit with NIUM's areas", max: 15 },
  practical: { label: "Practical use for ULBs and the department", max: 10 },
  writing: { label: "Writing and references", max: 10 },
} as const;
export type MarkKey = keyof typeof MARKS;
export const MARK_KEYS = Object.keys(MARKS) as MarkKey[];
export type Marks = Partial<Record<MarkKey, { mark: number | null; reason: string }>>;

export type Correction = { field: string; value: string; reason: string; by_name: string; at: string };
export type Author = { name: string; organisation: string; person_id: string | null };
export type RaOutput = {
  id: string;
  person_id: string;
  person_name: string;
  co_person_id: string | null;
  co_name: string | null;
  co_role: string | null;
  co_contribution: string | null;
  type: OutputType;
  title: string;
  status: string;
  date_submitted: string | null;
  data: Record<string, string>;
  authors: Author[];
  marks: Marks;
  high_similarity: boolean;
  published_at: string | null;
  checked_by_name: string | null;
  checked_at: string | null;
  updated_at: string;
  corrections: Correction[];
};

// ---------- Periods ----------

export type Period = { from: string; to: string; label: string };
const lastDay = (month: string) => {
  const [y, m] = month.split("-").map(Number) as [number, number];
  return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
};
export const monthOf = (date: string) => date.slice(0, 7);
export const addMonths = (month: string, n: number) => {
  const [y, m] = month.split("-").map(Number) as [number, number];
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
};
export const quarterOf = (date: string) => `${date.slice(0, 4)}-Q${Math.ceil(Number(date.slice(5, 7)) / 3)}`;
export const monthPeriod = (month: string): Period => ({ from: `${month}-01`, to: lastDay(month), label: fmtDay(`${month}-01`, { month: "long", year: "numeric" }) });
export const quarterPeriod = (q: string): Period => {
  const year = q.slice(0, 4);
  const first = Number(q.slice(-1)) * 3 - 2;
  const a = `${year}-${String(first).padStart(2, "0")}`;
  const b = addMonths(a, 2);
  return { from: `${a}-01`, to: lastDay(b), label: `${fmtDay(`${a}-01`, { month: "short" })} – ${fmtDay(`${b}-01`, { month: "short", year: "numeric" })}` };
};
export const yearPeriod = (year: string): Period => ({ from: `${year}-01-01`, to: `${year}-12-31`, label: year });
const within = (date: string | null | undefined, p: Period) => !!date && date >= p.from && date <= p.to;
/** Months from one to another, both included. */
export const monthsBetween = (from: string, to: string) => {
  const out: string[] = [];
  for (let m = from; m <= to; m = addMonths(m, 1)) out.push(m);
  return out;
};

// ---------- Idle time ----------

type Dates = Pick<RaPerson, "id" | "joining_date" | "left_on">;

/** Working days (Monday to Friday) from one date to another, less holidays, leave and days not employed. */
export function availableDays(person: Dates, from: string, to: string, leave: RaLeave[]) {
  const start = person.joining_date > from ? person.joining_date : from;
  const end = person.left_on && person.left_on < to ? person.left_on : to;
  const off = leave.filter((l) => l.person_id === null || l.person_id === person.id);
  let n = 0;
  for (let d = start; d <= end; d = addDays(d, 1)) {
    const day = new Date(`${d}T00:00:00Z`).getUTCDay();
    if (day !== 0 && day !== 6 && !off.some((l) => l.from_date <= d && d <= l.to_date)) n++;
  }
  return n;
}

export const taskRuns = (t: Pick<RaTask, "date_given" | "done_on">, from: string, to: string) => t.date_given <= to && (!t.done_on || t.done_on >= from);
export const plannedDays = (tasks: Pick<RaTask, "planned">[], month: string) => tasks.reduce((a, t) => a + (t.planned[month] ?? 0), 0);

export const STATES = { none: "No work given", free: "Has free time", busy: "Has work", leave: "On leave" } as const;
export type WorkState = keyof typeof STATES;

export function workState(available: number, tasks: Pick<RaTask, "own_research" | "date_given" | "done_on" | "planned">[], month: string): WorkState {
  if (available === 0) return "leave";
  const { from, to } = monthPeriod(month);
  if (!tasks.some((t) => !t.own_research && taskRuns(t, from, to))) return "none";
  return plannedDays(tasks, month) * 100 < available * BUSY_PERCENT ? "free" : "busy";
}

/** The state for a month, or null for one that isn't counted: before the tracker, not begun, or not employed. */
export function stateFor(person: Dates, tasks: Pick<RaTask, "own_research" | "date_given" | "done_on" | "planned">[], leave: RaLeave[], month: string, today: string) {
  const p = monthPeriod(month);
  if (p.from < COUNTING_FROM || p.from > today || person.joining_date > p.to || (person.left_on && person.left_on < p.from)) return null;
  return workState(availableDays(person, p.from, p.to, leave), tasks, month);
}

/** When short of work, the weekly update asks whom the RA asked for some. */
export const mustAskForWork = (s: WorkState | null) => s === "none" || s === "free";

// ---------- Targets ----------

export const isSubmitted = (o: Pick<RaOutput, "status">) => o.status !== "Drafting";
export const counts = (o: Pick<RaOutput, "status" | "high_similarity" | "date_submitted">) => isSubmitted(o) && !o.high_similarity && !!o.date_submitted;
export const isPublished = (o: Pick<RaOutput, "status">) => o.status === "Published" || o.status === "Published in the knowledge bank";

export const placeOf = (o: Pick<RaOutput, "type" | "data">) => (o.type === "internal" ? "kb" : o.type === "research" || o.type === "article" ? o.data["place"] : undefined);
const corrected = (o: Pick<RaOutput, "corrections">, field: string) => o.corrections.find((c) => c.field === field);
/** The RA's own value of a field an officer can correct. */
export const ownValue = (o: Pick<RaOutput, "type" | "data">, field: "scopus" | "impact_factor" | "impact_year") =>
  field === "scopus" ? (o.data[placeOf(o) === "conference" ? "conf_scopus" : "scopus"] ?? "") : o.data["has_impact"] === "Yes" ? (o.data[field] ?? "") : "";
/** The value in force: the officer's correction where there is one. */
export const valueOf = (o: Pick<RaOutput, "type" | "data" | "corrections">, field: "scopus" | "impact_factor" | "impact_year") => corrected(o, field)?.value ?? ownValue(o, field);

/** A paper in (or sent to) a peer-reviewed, Scopus-indexed journal. */
export const isScopusPaper = (o: Pick<RaOutput, "type" | "data" | "corrections">) =>
  placeOf(o) === "journal" && o.data["peer_reviewed"] === "Yes" && valueOf(o, "scopus") === "Yes";

export type TargetState = "met" | "not_yet" | "flagged" | "na";

function periodState(p: Period, met: boolean, person: Dates, today: string, onLeave = false): TargetState {
  // Counted from the first full month, quarter and year after joining.
  if (p.from < COUNTING_FROM || person.joining_date > p.from) return "na";
  if (met) return "met";
  if ((person.left_on && person.left_on < p.to) || onLeave) return "na";
  return today > p.to ? "flagged" : "not_yet";
}

export type Target = { state: TargetState; note: string; count: number };

export function monthTarget(person: Dates, outputs: RaOutput[], leave: RaLeave[], month: string, today: string): Target {
  const p = monthPeriod(month);
  const count = outputs.filter((o) => counts(o) && within(o.date_submitted, p)).length;
  const state = periodState(p, count > 0, person, today, availableDays(person, p.from, p.to, leave) === 0);
  return { state, count, note: state === "flagged" ? `No output in ${p.label}` : "" };
}

export function quarterTarget(person: Dates, outputs: RaOutput[], quarter: string, today: string): Target {
  const p = quarterPeriod(quarter);
  const count = outputs.filter((o) => counts(o) && OUTPUT_TYPES[o.type].quarterly && within(o.date_submitted, p)).length;
  const state = periodState(p, count > 0, person, today);
  return { state, count, note: state === "flagged" ? "Quarterly target not met" : "" };
}

/** Met only by a publication date in the year. `count` is the papers sent in the year. */
export function yearTarget(person: Dates, outputs: RaOutput[], year: string, today: string): Target {
  const p = yearPeriod(year);
  const papers = outputs.filter((o) => counts(o) && isScopusPaper(o));
  const met = papers.some((o) => isPublished(o) && within(o.data["publication_date"], p));
  const count = papers.filter((o) => within(o.date_submitted, p)).length;
  const state = periodState(p, met, person, today);
  const sent = count ? `${count} sent, not yet published` : "No paper sent";
  return { state, count, note: state === "met" || state === "na" ? "" : state === "flagged" ? `Not published in any Scopus-indexed journal in ${year}. ${sent}` : sent };
}

// ---------- Scores ----------

export type ScoreSettings = {
  /** Scopus journals: the first band whose lower limit the impact factor reaches. The last band is 0 and up, or none. */
  bands: { from: number; score: number }[];
  conference_scopus: number;
  journal_reviewed: number;
  conference: number;
  press: number;
  journal: number;
  nium_magazine: number;
  kb: number;
};
export const DEFAULT_SCORES: ScoreSettings = {
  bands: [{ from: 5, score: 100 }, { from: 3, score: 90 }, { from: 1, score: 80 }, { from: 0, score: 70 }],
  conference_scopus: 60,
  journal_reviewed: 50,
  conference: 40,
  press: 30,
  journal: 20,
  nium_magazine: 20,
  kb: 10,
};
export const SCORE_LABELS: Record<Exclude<keyof ScoreSettings, "bands">, string> = {
  conference_scopus: "Conference with Scopus-indexed proceedings",
  journal_reviewed: "Journal outside Scopus, peer-reviewed",
  conference: "Other conference",
  press: "Newspaper, magazine or website",
  journal: "Journal outside Scopus, not peer-reviewed",
  nium_magazine: "NIUM internal magazine",
  kb: "NIUM knowledge bank",
};
export type ScoreVersion = { applies_from: string; scores: ScoreSettings; by_name: string };

/** The settings in force at a moment. ISO timestamps in UTC compare as text. */
export const scoresAt = (versions: ScoreVersion[], at: string) =>
  versions.filter((v) => v.applies_from <= at).sort((a, b) => (a.applies_from < b.applies_from ? 1 : -1))[0]?.scores ?? DEFAULT_SCORES;

/** The publication score, "pending" before publication, or null for types that have none. */
export function publicationScore(o: Pick<RaOutput, "type" | "status" | "data" | "corrections" | "published_at">, versions: ScoreVersion[]): number | "pending" | null {
  if (!OUTPUT_TYPES[o.type].scored) return null;
  if (!isPublished(o) || !o.published_at) return "pending";
  const s = scoresAt(versions, o.published_at);
  const scopus = valueOf(o, "scopus") === "Yes";
  switch (placeOf(o)) {
    case "journal": {
      if (!scopus) return o.data["peer_reviewed"] === "Yes" ? s.journal_reviewed : s.journal;
      const impact = Number(valueOf(o, "impact_factor") || 0);
      return (s.bands.find((b) => impact >= b.from) ?? s.bands.at(-1)!).score;
    }
    case "conference": return scopus ? s.conference_scopus : s.conference;
    case "newspaper":
    case "magazine": return s.press;
    case "nium_magazine": return s.nium_magazine;
    default: return s.kb;
  }
}

/** The RA's total and, once any mark is corrected, the total in force. Null when the type has no marks or none are entered. */
export function selfMarks(o: Pick<RaOutput, "type" | "marks" | "corrections">) {
  if (!OUTPUT_TYPES[o.type].marked || !MARK_KEYS.every((k) => o.marks[k]?.mark != null)) return null;
  const own = MARK_KEYS.reduce((a, k) => a + o.marks[k]!.mark!, 0);
  const now = MARK_KEYS.reduce((a, k) => a + Number(corrected(o, k)?.value ?? o.marks[k]!.mark), 0);
  const last = o.corrections.filter((c) => c.field in MARKS).sort((a, b) => (a.at < b.at ? 1 : -1))[0];
  return { own, corrected: last ? now : null, value: now, by: last ?? null };
}

// ---------- Weekly updates and reminders ----------

/** The Friday that ends the week holding `date` (Saturday to Friday). */
export const fridayOf = (date: string) => addDays(date, (12 - new Date(`${date}T00:00:00Z`).getUTCDay()) % 7);

/** Fridays an RA can fill in, latest first: this week's and the eight before it, once counting has begun. */
export const openWeeks = (person: Dates, today: string) =>
  Array.from({ length: 9 }, (_, i) => addDays(fridayOf(today), -7 * i)).filter((w) => addDays(w, -6) >= COUNTING_FROM && w >= person.joining_date && (!person.left_on || addDays(w, -6) <= person.left_on));

export type Reminder = { text: string; to: "/app/research/weekly" | "/app/research/outputs/new" };

export function reminders(person: Dates, weeks: Pick<RaWeek, "week">[], outputs: RaOutput[], leave: RaLeave[], today: string): Reminder[] {
  if (today < COUNTING_FROM || (person.left_on && person.left_on < today)) return [];
  const out: Reminder[] = [];
  const weekday = new Date(`${today}T00:00:00Z`).getUTCDay();
  // Friday to Sunday it is this week's update; from Monday it is late.
  const late = weekday >= 1 && weekday <= 4;
  const week = weekday === 5 ? today : addDays(fridayOf(today), -7);
  const due = addDays(week, -6) >= COUNTING_FROM && availableDays(person, addDays(week, -6), week, leave) > 0 && !weeks.some((w) => w.week === week);
  if (due) out.push({ text: late ? "Last week's update is missing" : "Fill in this week's update", to: "/app/research/weekly" });

  const add = (text: string) => out.push({ text, to: "/app/research/outputs/new" });
  const month = monthOf(today);
  if (Number(today.slice(8)) >= 25 && monthTarget(person, outputs, leave, month, today).state === "not_yet") add("No output yet this month");
  const quarter = quarterOf(today);
  if (month === monthOf(quarterPeriod(quarter).to) && quarterTarget(person, outputs, quarter, today).state === "not_yet") add("Quarterly product still due");
  const year = yearTarget(person, outputs, today.slice(0, 4), today);
  if (today.slice(5) >= "10-01" && year.state === "not_yet" && year.count === 0) add("No Scopus paper sent this year");
  return out;
}
