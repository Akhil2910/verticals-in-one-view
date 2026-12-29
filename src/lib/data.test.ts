import { describe, it, expect } from "vitest";
import { byNewest, inCrores, inrCompact, inrExact, yetToReceive, progressNotApplicable } from "./data";

describe("amount yet to be received", () => {
  it("is sanctioned minus received", () => {
    expect(yetToReceive({ total_cost: 1000000, amount_received: 250000 })).toBe(750000);
  });
  it("never goes below zero", () => {
    expect(yetToReceive({ total_cost: 100, amount_received: 150 })).toBe(0);
  });
});

describe("physical progress applicability", () => {
  it("allows Not applicable for Training & Capacity Building", () => {
    expect(progressNotApplicable({ physical_progress_not_applicable: true }, "Training & Capacity Building")).toBe(true);
    expect(progressNotApplicable({ physical_progress_not_applicable: false }, "Training & Capacity Building")).toBe(false);
  });
  it("retains percentage progress for other verticals", () => {
    expect(progressNotApplicable({ physical_progress_not_applicable: true }, "Research & Development")).toBe(false);
  });
});

import { inDateRange as idr } from "./data";
describe("inDateRange", () => {
  const p = { start_date: "2026-01-10", end_date: "2026-03-31" };
  it("no filter shows all", () => expect(idr({ start_date: null, end_date: null }, "", "")).toBe(true));
  it("overlapping period included", () => expect(idr(p, "2026-03-01", "2026-04-30")).toBe(true));
  it("period after range excluded", () => expect(idr(p, "2025-01-01", "2025-12-31")).toBe(false));
  it("undated project excluded when filtering", () => expect(idr({ start_date: null, end_date: null }, "2026-01-01", "")).toBe(false));
});

describe("money in crores", () => {
  it("uses crores for every size", () => {
    expect(inrCompact(203345678)).toBe("₹20.33 Crores");
    expect(inrCompact(8425000)).toBe("₹0.8425 Crores");
    expect(inrCompact(173000)).toBe("₹0.0173 Crores");
    expect(inrCompact(10000000)).toBe("₹1 Crore");
  });
  it("leaves zero and tiny amounts in rupees", () => {
    expect(inrCompact(0)).toBe("₹0");
    expect(inrCompact(null)).toBe("₹0");
    expect(inrCompact(450)).toBe("₹450");
  });
  it("keeps every rupee on a project's own record", () => {
    expect(inrExact(19543217)).toBe("₹1.9543217 Crores");
    expect(inrExact(8425000)).toBe("₹0.8425 Crores");
    expect(inrExact(0)).toBe("₹0");
  });
});

describe("amounts under a ₹ Crores header", () => {
  it("are bare numbers, always in crores", () => {
    expect([203345678, 8425000, 0, null, 450].map((n) => inCrores(n))).toEqual(["20.33", "0.8425", "0", "0", "0.000045"]);
    expect(inCrores(19543217, true)).toBe("1.9543217");
  });
});

describe("byNewest", () => {
  it("puts the latest start date first and projects without one last", () => {
    const p = (name: string, start_date: string | null) => ({ name, start_date });
    const list = [p("none", null), p("old", "2024-05-01"), p("b", "2026-11-02"), p("a", "2026-11-02"), p("mid", "2025-12-31")];
    expect(list.sort(byNewest).map((x) => x.name)).toEqual(["a", "b", "mid", "old", "none"]);
  });
});
