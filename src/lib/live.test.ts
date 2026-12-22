import { describe, expect, it } from "vitest";
import { lastYears } from "./live.functions";
import { expenditureHeads, missingFiles, totalHours } from "./data";

describe("live page years", () => {
  const row = (y: number, projects: number) => ({ y, projects, participants: 0 });
  it("keeps the latest five years and fills quiet ones", () => {
    expect(lastYears([row(2020, 1), row(2024, 2), row(2026, 45)]).map((r) => [r.fy, r.projects])).toEqual([["2024-25", 2], ["2025-26", 0], ["2026-27", 45]]);
  });
  it("copes with no dated projects", () => expect(lastYears([])).toEqual([]));
});

describe("files required before an update", () => {
  it("asks for whatever is missing", () => {
    expect(missingFiles(0, 0)).toBe("at least one document and at least one photo");
    expect(missingFiles(2, 0)).toBe("at least one photo");
    expect(missingFiles(1, 1)).toBeNull();
  });
});

describe("expenditure heads", () => {
  it("adds man-hour cost, travel, equipment and miscellaneous", () => {
    const p = { man_hours: [{ role: "Engineer", hours: 40, amount: 20000 }, { role: "Trainer", hours: 7.5, amount: null }], travel_expenses: 500, equipment_expenses: 300, misc_expenses: 200 };
    expect(expenditureHeads(p)).toBe(21000);
    expect(totalHours(p)).toBe(47.5);
  });
});
