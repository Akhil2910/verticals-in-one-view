import { describe, expect, it } from "vitest";
import { batchGroups, combine, partsOf, readBatch } from "./combine";
import type { Project } from "./types";

const p = (id: string, name: string, o: Partial<Project> = {}): Project => ({
  id, vertical_id: "t", name, project_head: null, team_members: null, start_date: null, end_date: null, status: "Completed", progress_notes: null, physical_progress: 100, physical_progress_not_applicable: false,
  milestones_completed: null, milestones_pending: null, total_cost: 0, amount_received: 0, expenditure: 0, amount_receivable: 0, expected_completion: null, issues: null, other_info: null, participants: null, batches: [],
  client_name: null, partner_vendors: [], man_hours: [], travel_expenses: 0, equipment_expenses: 0, other_expenses: [], updated_by: null, updated_by_name: null, created_at: "", updated_at: "", ...o,
});

describe("batches entered as separate projects", () => {
  it("reads the batch from every way it was written", () => {
    expect(["Accounts Officers, O/o CDMA - Batch-II", "Contractors - Batch -3", "Ward Officers – 1st Batch", "15 officials from Nepal- Batch I:", "Councilors (Batch 12)"].map((n) => Object.values(readBatch(n)))).toEqual([
      ["Accounts Officers, O/o CDMA", 2], ["Contractors", 3], ["Ward Officers", 1], ["15 officials from Nepal", 1], ["Councilors", 12],
    ]);
    expect(readBatch("Batch processing of files").batch).toBeNull();
    expect(readBatch("2 day training").batch).toBeNull();
  });
  it("groups them, with the first one that has no batch in its name", () => {
    const g = batchGroups([p("3", "Officers, CDMA - Batch-III", { start_date: "2025-08-29" }), p("1", "Officers, CDMA", { start_date: "2025-07-23" }), p("2", "Officers, CDMA – 2nd Batch", { start_date: "2025-08-13" }), p("4", "Another"), p("5", "Another"), p("6", "Officers, CDMA - Batch 4", { vertical_id: "x" })]);
    expect(g.map((x) => [x.training, x.projects.map((y) => y.id)])).toEqual([["Officers, CDMA", ["1", "2", "3"]]]);
    expect(partsOf(g[0]!.projects).map((x) => x.batch)).toEqual(["Batch 1", "Batch 2", "Batch 3"]);
    expect(partsOf([p("a", "X", { start_date: "2025-01-01" }), p("b", "X - Batch 1", { start_date: "2025-02-01" })]).map((x) => x.batch)).toEqual(["Batch 2", "Batch 1"]);
  });
  it("adds everything up and drops nothing", () => {
    const made = combine("Officers", partsOf([
      p("1", "O - Batch 1", { start_date: "2025-07-23", end_date: "2025-07-24", participants: 51, total_cost: 100.1, amount_received: 50, travel_expenses: 10, client_name: "CDMA", team_members: "Asha, Ravi", issues: "Hall was small", man_hours: [{ role: "Trainer", hours: 4, amount: 20 }], other_expenses: [{ name: "Venue hire", amount: 5 }] }),
      p("2", "O - Batch 2", { start_date: "2025-08-13", end_date: "2025-08-14", participants: 45, total_cost: 200.2, status: "Ongoing", physical_progress: 50, client_name: "NIUA", team_members: "ravi and Kiran", issues: "Late start", man_hours: [{ role: "trainer", hours: 6, amount: null }], other_expenses: [{ name: "Venue hire", amount: 7 }, { name: "Food", amount: 1 }] }),
    ]));
    expect(made).toMatchObject({
      participants: 96, total_cost: 300.3, amount_received: 50, expenditure: 43, status: "Ongoing", physical_progress: 75, start_date: "2025-07-23", end_date: "2025-08-14", client_name: "CDMA",
      issues: "Batch 1: Hall was small\nBatch 2: Late start", other_info: "Clients of the batches: CDMA; NIUA",
      man_hours: [{ role: "Trainer", hours: 10, amount: 20 }], other_expenses: [{ name: "Venue hire", amount: 12 }, { name: "Food", amount: 1 }],
      batches: [{ name: "Batch 1", from: "2025-07-23", to: "2025-07-24", venue: null, participants: 51 }, { name: "Batch 2", from: "2025-08-13", to: "2025-08-14", venue: null, participants: 45 }],
    });
    expect(made.team_members?.toLowerCase()).toBe("asha, ravi, kiran");
  });
});
