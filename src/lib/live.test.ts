import { describe, expect, it } from "vitest";
import { expenditureHeads, missingFiles, totalHours } from "./data";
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
    const p = { man_hours: [{ role: "Engineer", hours: 40, amount: 20000 }, { role: "Trainer", hours: 7.5, amount: null }], travel_expenses: 500, equipment_expenses: 300, misc_expenses: 200 };
    expect(expenditureHeads(p)).toBe(21000);
    expect(totalHours(p)).toBe(47.5);
  });
});
