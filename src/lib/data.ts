import { queryOptions } from "@tanstack/react-query";
import { getMe, getProject, listProjects, listVerticals } from "./api.functions";
import type { Batch, Project, ProjectInput, Role, Vertical } from "./types";

export type { Project, ProjectInput, Role, Vertical } from "./types";

export type Me = {
  userId: string;
  email: string;
  role: Role | null;
  verticalId: string | null;
  name: string;
  mustChangePassword: boolean;
  /** Their own page in the Research Associate tracker. */
  raId: string | null;
  /** Belongs to a team, so a daily report is expected. */
  inTeam: boolean;
  leadsTeam: boolean;
};

export const fetchMe = (): Promise<Me | null> => getMe();

export const verticalsQuery = queryOptions({
  queryKey: ["verticals"],
  queryFn: (): Promise<Vertical[]> => listVerticals(),
});

export const projectsQuery = queryOptions({
  queryKey: ["projects"],
  queryFn: (): Promise<Project[]> => listProjects(),
});

export const projectQuery = (id: string) =>
  queryOptions({
    queryKey: ["projects", id],
    queryFn: (): Promise<Project> => getProject({ data: { id } }),
  });

export const inr = (n: number | null | undefined) =>
  "₹" + Number(n ?? 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });

const crores = (n: number, digits: number) => {
  const x = +(n / 1e7).toFixed(digits);
  return `₹${x} ${x === 1 ? "Crore" : "Crores"}`;
};

/**
 * Every amount is shown in crores, the one unit used across the app: ₹20.33 Crores, ₹0.0173 Crores.
 * Below one crore it keeps four decimals, as two would hide most of a small project's cost. Only
 * amounts under ₹1,000, which would round away, stay in rupees. Pair with `inr` in a title.
 */
export const inrCompact = (value: number | null | undefined) => {
  const n = Number(value ?? 0);
  return Math.abs(n) < 1e3 ? inr(n) : crores(n, Math.abs(n) >= 1e7 ? 2 : 4);
};

/** Crores to the last rupee (seven decimals), for a project's own record. */
export const inrExact = (value: number | null | undefined) => {
  const n = Number(value ?? 0);
  return Math.abs(n) < 1e3 ? inr(n) : crores(n, 7);
};

/**
 * The bare number for tables whose column header (or section title) already says "₹ Crores".
 * Same rounding as `inrCompact`; `exact` keeps every rupee. Nothing is left in rupees here,
 * since the header's unit has to hold for every row.
 */
export const inCrores = (value: number | null | undefined, exact = false) => {
  const n = Number(value ?? 0);
  const size = Math.abs(n);
  return (n / 1e7).toLocaleString("en-IN", { maximumFractionDigits: exact || size < 1e3 ? 7 : size >= 1e7 ? 2 : 4 });
};

/** Totals shared by the summary panel, vertical cards and reports. */
export const totals = (ps: Project[]) =>
  ps.reduce(
    (a, p) => ({
      count: a.count + 1,
      ongoing: a.ongoing + (p.status === "Ongoing" ? 1 : 0),
      completed: a.completed + (p.status === "Completed" ? 1 : 0),
      cost: a.cost + Number(p.total_cost),
      received: a.received + Number(p.amount_received),
      pending: a.pending + yetToReceive(p),
      expenditure: a.expenditure + Number(p.expenditure),
    }),
    { count: 0, ongoing: 0, completed: 0, cost: 0, received: 0, pending: 0, expenditure: 0 },
  );

/** Everything a search box should match: name, head, team, client and partner vendors. */
export const searchText = (p: Project) =>
  [p.name, p.project_head, p.team_members, p.client_name, ...(p.partner_vendors ?? []).map((v) => v.name)].filter(Boolean).join(" ").toLowerCase();

/** Latest start date first; projects without one come last, then A–Z. The order of every project list. */
export const byNewest = (a: Pick<Project, "start_date" | "name">, b: Pick<Project, "start_date" | "name">) =>
  (b.start_date ?? "").localeCompare(a.start_date ?? "") || a.name.localeCompare(b.name);

/** Whole-number percentage, 0 when the base is 0. */
export const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

export const yetToReceive = (p: Pick<Project, "total_cost" | "amount_received">) =>
  Math.max(0, Number(p.total_cost) - Number(p.amount_received));

type Spending = Pick<ProjectInput, "man_hours" | "travel_expenses" | "equipment_expenses" | "other_expenses">;

/** Total expenditure: every expense line added up, to the paisa. */
export const totalExpenditure = (p: Spending) => {
  const lines = [...p.man_hours.map((m) => m.amount ?? 0), p.travel_expenses, p.equipment_expenses, ...p.other_expenses.map((x) => x.amount)];
  return Math.round(lines.reduce<number>((a, n) => a + Number(n) * 100, 0)) / 100;
};

/** Why the expenses can't be saved, or null. A project can't spend more than it costs. */
export function expenditureProblem(p: Spending & Pick<ProjectInput, "total_cost">) {
  const spent = totalExpenditure(p);
  const cost = Number(p.total_cost);
  const rs = (n: number) => `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
  if (spent <= cost) return null;
  if (!cost) return `Enter the total project cost first. Expenses of ${rs(spent)} can't be saved without it.`;
  return `Expenses come to ${rs(spent)}, which is ${rs(spent - cost)} more than the project cost of ${rs(cost)}. Correct the expenses or the project cost.`;
}

export const totalHours = (p: Pick<ProjectInput, "man_hours">) => p.man_hours.reduce((a, m) => a + Number(m.hours), 0);

export const fmtDate = (d: string | null) => (d ? new Date(d).toLocaleDateString("en-IN") : "—");

/** What a project still needs before an update can be saved; null once it has a document and a photo. */
export const missingFiles = (documents: number, photos: number) =>
  [documents ? null : "at least one document", photos ? null : "at least one photo"].filter(Boolean).join(" and ") || null;

export const isCapacityBuilding = (name: string) => name === "Training & Capacity Building";
/** Verticals whose projects are trainings, held in batches. */
export const isTraining = (name: string) => /\b(?:training|capacity|pgdm)\b/i.test(name);

export const batchParticipants = (batches: Batch[]) => batches.reduce((a, b) => a + Number(b.participants ?? 0), 0);
/** What stops the batches being saved, or null. */
export function batchProblem(batches: Batch[]) {
  const wrong = batches.find((b) => b.from && b.to && b.to < b.from);
  return wrong ? `${wrong.name || "A batch"} ends before it starts. Correct its dates.` : null;
}
/** The next row: the first takes over what the project already says, later ones the venue before. */
export function nextBatch(p: Pick<ProjectInput, "batches" | "participants" | "start_date" | "end_date">): Batch {
  const last = p.batches.at(-1);
  let n = p.batches.length + 1;
  while (p.batches.some((b) => b.name.trim().toLowerCase() === `batch ${n}`)) n++;
  return last ? { name: `Batch ${n}`, from: null, to: null, venue: last.venue, participants: null } : { name: "Batch 1", from: p.start_date, to: p.end_date, venue: null, participants: p.participants };
}

export const progressNotApplicable = (p: Pick<Project, "physical_progress_not_applicable">, verticalName: string) =>
  isCapacityBuilding(verticalName) && p.physical_progress_not_applicable;

export const homeFor = (role: Role | null) =>
  role === "admin" ? "/app/dashboard" : role === "official" ? "/app/dashboard" : role === "vertical_head" ? "/app/vertical" : role === "staff" ? "/app/day" : role === "hr" ? "/app/hr-reports" : role ? "/app/research" : "/";

/** Project period (commencement → proposed/completed date) overlaps the selected from–to range. */
export const inDateRange = (p: Pick<Project, "start_date" | "end_date">, from: string, to: string) => {
  if (!from && !to) return true;
  const start = p.start_date ?? p.end_date;
  const end = p.end_date ?? p.start_date;
  if (!start || !end) return false;
  return (!to || start <= to) && (!from || end >= from);
};
