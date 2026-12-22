// What a click on a dashboard figure opens: the project list narrowed to exactly the projects
// behind that figure. Lives in the URL of /app/projects, on top of the dashboard's own filters.
import { yetToReceive, type Project, type Vertical } from "./data";
import { applyFilters, parseFilters, periodLabel, type DashboardFilters } from "./filters";
import { attention, clientKey, fyOf, measuredProgress, monthLabel, schedule } from "./insights";

const cost = (p: Project) => Number(p.total_cost);
const CRORE = 1e7;

/** Cost bands, costliest first. Together they hold every project once. */
export const SIZE_BANDS = [
  { key: "size-1", label: "1 Crore and above", min: CRORE, max: Infinity },
  { key: "size-2", label: "0.5 to 1 Crore", min: CRORE / 2, max: CRORE },
  { key: "size-3", label: "0.1 to 0.5 Crores", min: CRORE / 10, max: CRORE / 2 },
  { key: "size-4", label: "Below 0.1 Crores", min: Number.MIN_VALUE, max: CRORE / 10 },
  { key: "size-0", label: "Cost not entered", min: -Infinity, max: Number.MIN_VALUE },
] as const;
const inBand = (b: (typeof SIZE_BANDS)[number]) => (ps: Project[]) => ps.filter((p) => cost(p) >= b.min && cost(p) < b.max);

type Pick = (ps: Project[], verticals: Vertical[]) => Project[];
const SHOWS = new Map<string, { label: string; pick: Pick }>([
  ["costed", { label: "With a project cost", pick: (ps) => ps.filter((p) => cost(p) > 0) }],
  ["received", { label: "Money received", pick: (ps) => ps.filter((p) => Number(p.amount_received) > 0) }],
  ["due", { label: "Money yet to be received", pick: (ps) => ps.filter((p) => yetToReceive(p) > 0) }],
  ["unpaid", { label: "Nothing received yet", pick: (ps) => ps.filter((p) => cost(p) > 0 && Number(p.amount_received) <= 0) }],
  ["paid-full", { label: "Fully received", pick: (ps) => ps.filter((p) => cost(p) > 0 && Number(p.amount_received) >= cost(p)) }],
  ["paid-part", { label: "Partly received", pick: (ps) => ps.filter((p) => Number(p.amount_received) > 0 && Number(p.amount_received) < cost(p)) }],
  ["spent", { label: "With expenditure", pick: (ps) => ps.filter((p) => Number(p.expenditure) > 0) }],
  ["trained", { label: "With people trained", pick: (ps) => ps.filter((p) => (p.participants ?? 0) > 0) }],
  ["progress", { label: "Ongoing, progress measured", pick: measuredProgress }],
  ["overdue", { label: "Past the due date", pick: (ps) => attention(ps).overdue }],
  ["behind", { label: "Behind schedule", pick: (ps, vs) => schedule(ps, vs).behind }],
  ["late", { label: "Past due or behind schedule", pick: (ps, vs) => { const s = schedule(ps, vs); return [...s.overdue, ...s.behind]; } }],
  ["on-track", { label: "On schedule", pick: (ps, vs) => schedule(ps, vs).onTrack }],
  ["no-schedule", { label: "Ongoing, schedule not known", pick: (ps, vs) => schedule(ps, vs).unknown }],
  ["due-soon", { label: "Due in the next 90 days", pick: (ps) => attention(ps).dueSoon }],
  ["payment-due", { label: "Completed, payment due", pick: (ps) => attention(ps).duesOnCompleted }],
  ...SIZE_BANDS.map((b) => [b.key, { label: b.key === "size-0" ? b.label : `Cost: ${b.label}`, pick: inBand(b) }] as [string, { label: string; pick: Pick }]),
]);

export type ProjectView = DashboardFilters & {
  show?: string | undefined; // a key of SHOWS
  sy?: string | undefined; // work began in this financial year, "2026-27"
  sm?: string | undefined; // work began in this month, "2026-04"
  vendor?: string | undefined; // partner vendor
};

const match = (x: unknown, re: RegExp) => (typeof x === "string" && re.test(x) ? x : undefined);

export function parseView(search: Record<string, unknown>): ProjectView {
  return {
    ...parseFilters(search),
    show: typeof search["show"] === "string" && SHOWS.has(search["show"]) ? search["show"] : undefined,
    sy: match(search["sy"], /^\d{4}-\d{2}$/),
    sm: match(search["sm"], /^\d{4}-\d{2}$/),
    vendor: match(search["vendor"], /\S/),
  };
}

export function applyView(projects: Project[], view: ProjectView, verticals: Vertical[]) {
  const vendor = view.vendor ? clientKey(view.vendor) : null;
  const list = applyFilters(projects, view).filter(
    (p) =>
      (!view.sy || (p.start_date && fyOf(p.start_date) === view.sy)) &&
      (!view.sm || p.start_date?.slice(0, 7) === view.sm) &&
      (!vendor || (p.partner_vendors ?? []).some((x) => clientKey(x.name) === vendor)),
  );
  // Checked against the filtered list, so the order it arrived in (costliest first) is kept.
  const picked = view.show ? new Set(SHOWS.get(view.show)?.pick(list, verticals)) : null;
  return picked ? list.filter((p) => picked.has(p)) : list;
}

/** What a view is narrowed to, in words. Empty for the full list. */
export function viewLabels(view: ProjectView, verticals: Vertical[]) {
  const period = periodLabel(view);
  return [
    view.show && SHOWS.get(view.show)?.label,
    view.v && (verticals.find((v) => v.id === view.v)?.name ?? "One vertical"),
    view.status,
    view.c && `Client: ${view.c}`,
    view.vendor && `Partner: ${view.vendor}`,
    view.sy && `Began in FY ${view.sy}`,
    view.sm && `Began in ${monthLabel(view.sm)}`,
    period !== "All time" && `Active in ${period}`,
    view.q && `Search: ${view.q}`,
  ].filter((x): x is string => !!x);
}
