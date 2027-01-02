import { describe, expect, it } from "vitest";
import { averageProgress, byFinancialYear, byTotalCost, duesOnCompleted, financialYears, furthestAlong, fyOf, fyRange, monthlyTrend } from "./insights";
import type { Project } from "./types";

const base: Project = {
  id: "x", vertical_id: "v", name: "P", project_head: null, team_members: null, start_date: null, end_date: null,
  status: "Ongoing", progress_notes: null, physical_progress: 0, physical_progress_not_applicable: false,
  milestones_completed: null, milestones_pending: null, total_cost: 0, amount_received: 0, expenditure: 0,
  amount_receivable: 0, expected_completion: null, issues: null, other_info: null, participants: null, batches: [], client_name: null, partner_vendors: [], man_hours: [], travel_expenses: 0, equipment_expenses: 0, other_expenses: [],
  updated_by: null, updated_by_name: null, created_at: "2026-10-01T00:00:00.000Z", updated_at: "2026-10-30T00:00:00.000Z",
};
const p = (o: Partial<Project>): Project => ({ ...base, id: Math.random().toString(36), ...o });
const today = new Date("2026-11-02T10:00:00Z");

describe("dues on completed work", () => {
  it("lists completed projects with money still to come, largest first", () => {
    const done = { status: "Completed" as const, total_cost: 100 };
    const list = [p({ ...done, amount_received: 40 }), p({ ...done, amount_received: 10 }), p({ ...done, amount_received: 100 }), p({ total_cost: 100 })];
    expect(duesOnCompleted(list)).toEqual([list[1], list[0]]);
  });
});

describe("average progress", () => {
  const verticals = [{ id: "v", name: "Training & Capacity Building" }];
  it("covers ongoing work where progress applies", () => {
    const ps = [p({ physical_progress: 20 }), p({ physical_progress: 50 }), p({ physical_progress: 100, status: "Completed" }), p({ physical_progress_not_applicable: true })];
    expect(averageProgress(ps, verticals)).toEqual({ percent: 35, projects: 2 });
  });
  it("is empty when nothing is ongoing", () => expect(averageProgress([], verticals).percent).toBeNull());
});

describe("financial years", () => {
  it("runs April to March", () => {
    expect(fyOf("2026-03-31")).toBe("2025-26");
    expect(fyOf("2026-04-01")).toBe("2026-27");
    expect(fyRange("2025-26")).toEqual({ from: "2025-04-01", to: "2026-03-31" });
  });
  it("lists every year with activity plus the current one, newest first", () => {
    expect(financialYears([p({ start_date: "2025-02-26" })], today)).toEqual(["2026-27", "2024-25"]);
  });
});

describe("monthly trend", () => {
  it("counts projects and participants by commencement month", () => {
    const t = monthlyTrend([p({ start_date: "2026-04-04", participants: 22 }), p({ start_date: "2026-04-16", participants: 29, status: "Completed" }), p({})]);
    expect(t).toEqual([{ month: "2026-04", started: 2, completed: 1, participants: 51 }]);
  });
  it("fills quiet months with zeros, across the year end", () => {
    const t = monthlyTrend([p({ start_date: "2025-11-10" }), p({ start_date: "2026-02-01" })]);
    expect(t.map((d) => [d.month, d.started])).toEqual([["2025-11", 1], ["2025-12", 0], ["2026-01", 0], ["2026-02", 1]]);
  });
});

describe("year on year", () => {
  it("sums projects and cost by the financial year they started in", () => {
    const rows = byFinancialYear([p({ start_date: "2026-03-31", total_cost: 10 }), p({ start_date: "2026-04-01", total_cost: 5 }), p({ start_date: "2026-11-01", total_cost: 7 }), p({})]);
    expect(rows).toEqual([
      { fy: "2025-26", projects: 1, cost: 10, received: 0, participants: 0 },
      { fy: "2026-27", projects: 2, cost: 12, received: 0, participants: 0 },
    ]);
  });
});

describe("cost order", () => {
  it("puts the costliest vertical first, then the one with more projects", () => {
    const list = [p({ vertical_id: "a" }), p({ vertical_id: "b", total_cost: 5 }), p({ vertical_id: "b", total_cost: 5 }), p({ vertical_id: "c", total_cost: 8 })];
    expect(byTotalCost([{ id: "none" }, { id: "a" }, { id: "c" }, { id: "b" }], list).map((v) => v.id)).toEqual(["b", "c", "a", "none"]);
  });
});

describe("furthest along", () => {
  it("ranks ongoing work by progress, then cost, leaving out work not begun or not measured", () => {
    const list = [p({ physical_progress: 40 }), p({ physical_progress: 70 }), p({ physical_progress: 40, total_cost: 5 }), p({}), p({ physical_progress: 90, physical_progress_not_applicable: true }), p({ physical_progress: 100, status: "Completed" })];
    expect(furthestAlong(list, [{ id: "v", name: "Training & Capacity Building" }])).toEqual([list[1], list[2], list[0]]);
  });
});
