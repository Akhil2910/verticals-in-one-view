import { describe, expect, it } from "vitest";
import { canWrite, closedFor, dayState, draftProblem, editsTeam, optionalOn, seesTeam, type DayDraft, type Holiday } from "./work";

const holidays: Holiday[] = [
  { id: "1", day: "2027-01-14", name: "Bhogi", optional: false },
  { id: "2", day: "2027-01-06", name: "Shab-e-Meraj", optional: true },
];

describe("working days", () => {
  it("closes on Sundays, second Saturdays and general holidays only", () => {
    expect(closedFor("2027-01-10", holidays)).toBe("Sunday");
    // The second Saturdays printed in the 2027 calendar.
    for (const d of ["2027-01-09", "2027-02-13", "2027-03-13", "2027-05-08", "2027-08-14", "2027-10-09", "2027-12-11"]) expect(closedFor(d, holidays)).toBe("Second Saturday");
    for (const d of ["2027-01-02", "2027-01-16", "2027-05-01", "2027-05-15"]) expect(closedFor(d, holidays)).toBeNull();
    expect(closedFor("2027-01-14", holidays)).toBe("Bhogi");
    expect(closedFor("2027-01-06", holidays)).toBeNull();
    expect(optionalOn("2027-01-06", holidays)).toBe("Shab-e-Meraj");
  });
  it("counts a day as missing only once it is over, from the day of joining", () => {
    const state = (d: string, since: string | null) => dayState(d, "2027-01-20", since, undefined, holidays);
    expect(state("2027-01-19", "2027-01-05")).toBe("missing");
    expect(state("2027-01-20", "2027-01-05")).toBe("due");
    expect(state("2027-01-14", "2027-01-05")).toBe("closed");
    expect(state("2027-01-04", "2027-01-05")).toBe("none");
    expect(state("2027-01-19", null)).toBe("none");
    expect(dayState("2027-01-19", "2027-01-20", "2027-01-05", { kind: "Leave" }, holidays)).toBe("leave");
  });
  it("lets a report be written for a week", () => {
    expect(canWrite("2027-01-13", "2027-01-20")).toBe(true);
    expect(canWrite("2027-01-12", "2027-01-20")).toBe(false);
    expect(canWrite("2027-01-21", "2027-01-20")).toBe(false);
  });
});

describe("a daily report", () => {
  const draft = (p: Partial<DayDraft>): DayDraft => ({ day: "2027-01-20", kind: "Office", problem: null, entries: [{ project_id: null, work: "Files", hours: 7.5, done: true }], ...p });
  const line = (hours: number, work = "x") => ({ project_id: null, work, hours, done: false });
  it("needs work and hours, except on leave", () => {
    expect(draftProblem(draft({}), "2027-01-20")).toBeNull();
    expect(draftProblem(draft({ kind: "Leave", entries: [] }), "2027-01-20")).toBeNull();
    expect(draftProblem(draft({ entries: [] }), "2027-01-20")).toMatch(/at least one/);
    expect(draftProblem(draft({ entries: [line(2, " ")] }), "2027-01-20")).toMatch(/what was done/);
    expect(draftProblem(draft({ entries: [line(NaN)] }), "2027-01-20")).toMatch(/hours/);
    expect(draftProblem(draft({ entries: [line(0.1)] }), "2027-01-20")).toMatch(/quarters/);
    expect(draftProblem(draft({ entries: [line(9), line(8)] }), "2027-01-20")).toMatch(/more than 16/);
  });
});

describe("who sees a team", () => {
  const team = { lead_id: "lead", vertical_id: "v1" };
  it("is its lead, its vertical's head, officials and admins", () => {
    expect(seesTeam({ id: "lead", role: "staff", vertical_id: null }, team)).toBe(true);
    expect(seesTeam({ id: "x", role: "staff", vertical_id: null }, team)).toBe(false);
    expect(seesTeam({ id: "x", role: "vertical_head", vertical_id: "v1" }, team)).toBe(true);
    expect(seesTeam({ id: "x", role: "vertical_head", vertical_id: "v2" }, team)).toBe(false);
    expect(seesTeam({ id: "x", role: "vertical_head", vertical_id: null }, { lead_id: "lead", vertical_id: null })).toBe(false);
    expect(seesTeam({ id: "x", role: "official", vertical_id: null }, team)).toBe(true);
    expect(editsTeam({ id: "x", role: "official", vertical_id: null }, team)).toBe(false);
  });
});
