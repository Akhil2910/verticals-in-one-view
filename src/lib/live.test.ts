import { describe, expect, it } from "vitest";
import { expenditureProblem, missingFiles, totalExpenditure, totalHours } from "./data";
import { isPublicRecord } from "./types";

describe("files anyone can open", () => {
  it("covers only the pictures made for the live page", () => {
    expect(["audit", "report", "mou_photo", "event_photo", "partner_logo", "client_logo", "other", undefined].filter(isPublicRecord)).toEqual(["mou_photo", "event_photo", "partner_logo", "client_logo"]);
  });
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
    const p = { man_hours: [{ role: "Engineer", hours: 40, amount: 20000 }, { role: "Trainer", hours: 7.5, amount: null }], travel_expenses: 500, equipment_expenses: 300, other_expenses: [{ name: "Venue hire", amount: 200 }] };
    expect(totalExpenditure(p)).toBe(21000);
    expect(expenditureProblem({ ...p, total_cost: 21000 })).toBeNull();
    expect(expenditureProblem({ ...p, total_cost: 20000 })).toMatch(/₹1,000 more than the project cost/);
    expect(expenditureProblem({ ...p, total_cost: 0 })).toMatch(/Enter the total project cost first/);
    expect(totalHours(p)).toBe(47.5);
  });
});
