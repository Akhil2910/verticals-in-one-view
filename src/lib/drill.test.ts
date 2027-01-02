import { describe, expect, it } from "vitest";
import { applyView, parseView, SIZE_BANDS, viewLabels } from "./drill";
import type { Project, Vertical } from "./types";

let n = 0;
const p = (o: Partial<Project>) =>
  ({ id: String(++n), vertical_id: "a", name: `P${n}`, status: "Ongoing", start_date: null, end_date: null, expected_completion: null, total_cost: 0, amount_received: 0, expenditure: 0, participants: null, batches: [], client_name: null, partner_vendors: [], physical_progress: 0, physical_progress_not_applicable: false, ...o }) as Project;
const verticals = [{ id: "a", name: "Alpha", created_at: "" }, { id: "b", name: "Beta", created_at: "" }] as Vertical[];

describe("project views", () => {
  const list = [
    p({ total_cost: 3e7, amount_received: 1e7, start_date: "2026-04-10", client_name: "CDMA", partner_vendors: [{ name: "Acme  Ltd", scope: null, amount: null }] }),
    p({ total_cost: 1e7, vertical_id: "b", status: "Completed", start_date: "2026-03-31" }),
    p({ total_cost: 1e6, participants: 20 }),
    p({}),
  ];
  const names = (s: Record<string, unknown>) => applyView(list, parseView(s), verticals).map((x) => x.id);
  const id = (i: number) => list[i]!.id;

  it("opens exactly the projects behind a figure", () => {
    expect(names({})).toHaveLength(4);
    expect(names({ show: "received" })).toEqual([id(0)]);
    expect(names({ show: "due", status: "Completed" })).toEqual([id(1)]);
    expect(names({ show: "unpaid" })).toEqual([id(1), id(2)]);
    expect(names({ show: "trained" })).toEqual([id(2)]);
    expect(names({ sy: "2026-27" })).toEqual([id(0)]);
    expect(names({ sm: "2026-03" })).toEqual([id(1)]);
    expect(names({ vendor: "acme ltd" })).toEqual([id(0)]);
  });
  it("puts every project in exactly one cost band", () => {
    expect(SIZE_BANDS.map((b) => names({ show: b.key }).length)).toEqual([2, 0, 1, 0, 1]);
  });
  it("ignores unknown values and names what is shown", () => {
    expect(viewLabels(parseView({ show: "nonsense", sy: "x" }), verticals)).toEqual([]);
    expect(viewLabels(parseView({ show: "due", v: "b", sy: "2026-27" }), verticals)).toEqual(["Money yet to be received", "Beta", "Began in FY 2026-27"]);
  });
  it("puts every costed project in exactly one payment group", () => {
    const ps = [p({ total_cost: 100, amount_received: 100 }), p({ total_cost: 100, amount_received: 40 }), p({ total_cost: 100 }), p({ total_cost: 0 })];
    expect(["paid-full", "paid-part", "unpaid"].map((show) => applyView(ps, { show }, verticals).length)).toEqual([1, 1, 1]);
  });
});
