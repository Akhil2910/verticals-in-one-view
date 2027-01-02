// Making one project with batches out of batches that were entered as separate projects. Plain
// functions: the page shows what they give, and the server works it out again before saving.
import { batchParticipants, totalExpenditure } from "./data";
import { joinNames, splitNames } from "./people";
import type { Batch, Project } from "./types";

const ROMAN: Record<string, number> = { i: 1, ii: 2, iii: 3, iv: 4, v: 5, vi: 6, vii: 7, viii: 8, ix: 9, x: 10, xi: 11, xii: 12 };
const NUMBERED = /[\s\-–—:,(]*\bbatch\b[\s\-–—:.]*(?:no\b\.?\s*)?([ivx]+|\d+)\b[\s:.)]*$/i;
const ORDINAL = /[\s\-–—:,(]*\b(\d+)(?:st|nd|rd|th)\s+batch\b[\s:.)]*$/i;

/** "Training for Engineers - Batch-II" → the training, and 2. The number is null when the name has none. */
export function readBatch(name: string): { training: string; batch: number | null } {
  const m = NUMBERED.exec(name) ?? ORDINAL.exec(name);
  const n = m && (ROMAN[m[1]!.toLowerCase()] ?? Number(m[1]));
  return m && n ? { training: name.slice(0, m.index).trim() || name.trim(), batch: n } : { training: name.trim(), batch: null };
}

const byDate = (a: Project, b: Project) => (a.start_date ?? "9999").localeCompare(b.start_date ?? "9999") || (readBatch(a.name).batch ?? 0) - (readBatch(b.name).batch ?? 0) || a.name.localeCompare(b.name);
/** Projects whose names differ only by the batch. Only a suggestion: a person checks and confirms. */
export function batchGroups(projects: Project[]) {
  const groups = new Map<string, Project[]>();
  for (const p of projects) {
    const key = `${p.vertical_id} ${readBatch(p.name).training.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim()}`;
    groups.set(key, [...(groups.get(key) ?? []), p]);
  }
  return [...groups.values()].filter((g) => g.length > 1 && g.some((p) => readBatch(p.name).batch)).map((g) => ({ training: readBatch(g.find((p) => readBatch(p.name).batch)!.name).training, projects: g.sort(byDate) })).sort((a, b) => a.training.localeCompare(b.training));
}

export type Part = { project: Project; /** What its batch will be called. */ batch: string };
/** The projects in order, each with a batch name that no other has. */
export function partsOf(projects: Project[]): Part[] {
  const used = new Set<string>();
  const sorted = [...projects].sort(byDate);
  const read = sorted.map((p) => readBatch(p.name).batch);
  return sorted.map((project, i) => {
    let n = read[i] ?? i + 1;
    while (used.has(`Batch ${n}`) || (read[i] === null && read.includes(n))) n++;
    used.add(`Batch ${n}`);
    return { project, batch: `Batch ${n}` };
  });
}

const money = (n: number) => Math.round(n * 100) / 100;
const distinct = (list: (string | null)[]) => [...new Map(list.map((s) => s?.trim()).filter((s): s is string => !!s).map((s) => [s.toLowerCase().replace(/\s+/g, " "), s])).values()];
/** One text if all say the same, otherwise each under its batch. */
function texts(parts: Part[], pick: (p: Project) => string | null) {
  const said = parts.filter((x) => pick(x.project)?.trim());
  if (distinct(said.map((x) => pick(x.project))).length <= 1) return said[0] ? pick(said[0].project)!.trim() : null;
  return said.map((x) => `${x.batch}: ${pick(x.project)!.trim()}`).join("\n");
}
/** People are listed once; lines that say more than names are kept whole. */
function people(list: (string | null)[]) {
  const lines = distinct(list);
  if (lines.some((l) => /[()_\n\d]/.test(l))) return lines.join("\n") || null;
  return joinNames(distinct(lines.flatMap(splitNames))) || null;
}
const sumBy = <T,>(rows: T[], key: (r: T) => string, add: (a: T, b: T) => T) => {
  const m = new Map<string, T>();
  for (const r of rows) { const k = key(r).trim().toLowerCase(); const was = m.get(k); m.set(k, was ? add(was, r) : { ...r }); }
  return [...m.values()];
};
const plus = (a: number | null, b: number | null) => (a === null && b === null ? null : money(Number(a ?? 0) + Number(b ?? 0)));

export type Combined = Omit<Project, "id" | "created_at" | "updated_at" | "updated_by" | "updated_by_name">;
/** Everything of the parts in one project: money, hours and participants added up, nothing dropped. */
export function combine(name: string, parts: Part[]): Combined {
  const all = parts.map((x) => x.project);
  const sum = (pick: (p: Project) => number) => money(all.reduce((a, p) => a + Number(pick(p)), 0));
  const dates = (pick: (p: Project) => string | null) => all.map(pick).filter((d): d is string => !!d).sort();
  const batches: Batch[] = parts.flatMap(({ project: p, batch }) => (p.batches.length ? p.batches.map((b) => ({ ...b, name: p.batches.length > 1 ? `${batch}, ${b.name}` : batch })) : [{ name: batch, from: p.start_date, to: p.end_date, venue: null, participants: p.participants }]));
  const measured = all.filter((p) => !p.physical_progress_not_applicable);
  const clients = distinct(all.map((p) => p.client_name));
  const done = all.every((p) => p.status === "Completed");
  const row: Combined = {
    vertical_id: all[0]!.vertical_id,
    name: name.trim(),
    project_head: people(all.map((p) => p.project_head)),
    team_members: people(all.map((p) => p.team_members)),
    start_date: dates((p) => p.start_date)[0] ?? null,
    end_date: dates((p) => p.end_date).at(-1) ?? null,
    status: done ? "Completed" : "Ongoing",
    progress_notes: texts(parts, (p) => p.progress_notes),
    physical_progress: measured.length ? Math.round(measured.reduce((a, p) => a + Number(p.physical_progress), 0) / measured.length) : 0,
    physical_progress_not_applicable: !measured.length,
    milestones_completed: texts(parts, (p) => p.milestones_completed),
    milestones_pending: texts(parts, (p) => p.milestones_pending),
    total_cost: sum((p) => p.total_cost),
    amount_received: sum((p) => p.amount_received),
    expenditure: 0,
    amount_receivable: sum((p) => p.amount_receivable),
    expected_completion: done ? null : (dates((p) => p.expected_completion).at(-1) ?? null),
    issues: texts(parts, (p) => p.issues),
    other_info: [texts(parts, (p) => p.other_info), clients.length > 1 ? `Clients of the batches: ${clients.join("; ")}` : null].filter(Boolean).join("\n") || null,
    participants: batches.some((b) => b.participants !== null) ? batchParticipants(batches) : null,
    batches,
    client_name: clients[0] ?? null,
    partner_vendors: sumBy(all.flatMap((p) => p.partner_vendors), (v) => `${v.name}|${v.scope ?? ""}`, (a, b) => ({ ...a, amount: plus(a.amount, b.amount) })),
    man_hours: sumBy(all.flatMap((p) => p.man_hours), (m) => m.role, (a, b) => ({ ...a, hours: money(Number(a.hours) + Number(b.hours)), amount: plus(a.amount, b.amount) })),
    travel_expenses: sum((p) => p.travel_expenses),
    equipment_expenses: sum((p) => p.equipment_expenses),
    other_expenses: sumBy(all.flatMap((p) => p.other_expenses), (x) => x.name, (a, b) => ({ ...a, amount: money(Number(a.amount) + Number(b.amount)) })),
  };
  return { ...row, expenditure: totalExpenditure(row) };
}
