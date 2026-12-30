import { describe, expect, it } from "vitest";
import { closedFor, dayAccess, dayState, draftProblem, editsTeam, exportProblem, findProjects, lastPeriod, mergeDetails, officePeriods, periodProblem, periodTotals, optionalOn, seesTeam, type DayDraft, type DayExport, type Holiday } from "./work";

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
});

describe("changing a report", () => {
  const today = "2026-12-23";
  const now = new Date("2026-12-23T06:00:00Z");
  const exp = (p: Partial<DayExport>): DayExport => ({ id: "e", from_day: "2026-11-22", to_day: "2026-12-21", exported_at: "2026-12-22T06:00:00Z", locks_at: "2026-12-24T06:00:00Z", reopened_at: null, reopened_by: null, details: null, changed: 0, ...p });
  it("is open for 30 days", () => {
    expect(dayAccess("2026-11-23", today, now, [])).toBe("open");
    expect(dayAccess("2026-11-22", today, now, [])).toBe("old");
    expect(dayAccess("2026-12-24", today, now, [])).toBe("future");
  });
  it("locks 2 days after an export, however often it is exported again", () => {
    expect(dayAccess("2026-12-10", today, now, [exp({})])).toBe("open");
    const later = new Date("2026-12-24T06:00:00Z");
    expect(dayAccess("2026-12-10", "2026-12-24", later, [exp({}), exp({ locks_at: "2026-12-26T00:00:00Z" })])).toBe("locked");
    expect(dayAccess("2026-12-22", "2026-12-24", later, [exp({})])).toBe("open");
  });
  it("opens even older days when an admin reopens the period", () => {
    const e = exp({ locks_at: "2027-02-03T00:00:00Z", reopened_at: "2027-02-01T00:00:00Z" });
    expect(dayAccess("2026-11-22", "2027-02-02", new Date("2027-02-02T00:00:00Z"), [e])).toBe("open");
    expect(dayAccess("2026-11-22", "2027-02-04", new Date("2027-02-04T00:00:00Z"), [e])).toBe("locked");
  });
});

describe("finding a project", () => {
  const p = (id: string, name: string, vertical: string, own = false, recent: number | null = null) => ({ id, name, vertical, own, recent });
  const all = [p("1", "Conservation of Ashurkhana - HMDA", "Heritage"), p("2", "Training for HMDA staff", "Training", true), p("3", "HMDA lake survey", "Informatics", false, 0)];
  it("matches every word in any order, likely ones first", () => {
    expect(findProjects(all, "hmda", null).map((x) => x.id)).toEqual(["3", "2", "1"]);
    expect(findProjects(all, "hmda  conserv", null).map((x) => x.id)).toEqual(["1"]);
    expect(findProjects(all, "", "Training").map((x) => x.id)).toEqual(["2"]);
    expect(findProjects(all, "metro", null)).toEqual([]);
  });
});

describe("a period", () => {
  it("runs from the 22nd to the 21st", () => {
    expect(lastPeriod("2026-12-30")).toEqual({ from: "2026-11-22", to: "2026-12-21" });
    expect(lastPeriod("2026-12-21")).toEqual({ from: "2026-11-22", to: "2026-12-21" });
    expect(lastPeriod("2027-01-20")).toEqual({ from: "2026-11-22", to: "2026-12-21" });
    expect(lastPeriod("2027-01-22")).toEqual({ from: "2026-12-22", to: "2027-01-21" });
  });
  it("lists every office month since the first report, newest first", () => {
    expect(officePeriods("2026-11-10", "2026-12-30")).toEqual([
      { from: "2026-12-22", to: "2026-12-30", running: true },
      { from: "2026-11-22", to: "2026-12-21", running: false },
      { from: "2026-10-22", to: "2026-11-21", running: false },
    ]);
    expect(officePeriods("2026-12-21", "2026-12-21")).toEqual([{ from: "2026-11-22", to: "2026-12-21", running: false }]);
    expect(officePeriods("2026-12-23", "2026-12-30")).toHaveLength(1);
  });
  it("keeps the details of the day it was exported", () => {
    const d = (designation: string | null, employee_id: string | null = null) => ({ designation, employee_id, section: null, reporting_to: null });
    expect(mergeDetails(d("IT Associate"), d("IT Manager", "7"))).toEqual(d("IT Associate", "7"));
    expect(mergeDetails(null, d("IT Manager"))).toEqual(d("IT Manager"));
  });
  it("must make sense and be over before it is exported", () => {
    expect(periodProblem("2026-12-21", "2026-11-22")).toMatch(/before/);
    expect(periodProblem("2026-01-01", "2026-12-31")).toBeNull();
    expect(periodProblem("2026-01-01", "2027-01-02")).toMatch(/366/);
    expect(exportProblem("2026-12-01", "2026-12-31", "2026-12-30")).toMatch(/isn't over/);
    expect(exportProblem("2026-12-01", "2026-12-30", "2026-12-30")).toBeNull();
  });
  it("adds up its days and projects", () => {
    const r = (day: string, kind: "Office" | "Leave", projects: (string | null)[]) => ({ id: day, user_id: "u", day, kind, problem: null, created_at: "", updated_at: "", entries: projects.map((project_name) => ({ project_id: null, project_name, work: "x" })) });
    const t = periodTotals("2027-01-11", "2027-01-17", "2027-01-20", "2027-01-01", [r("2027-01-11", "Office", ["A", "A", null]), r("2027-01-13", "Office", ["A"]), r("2027-01-12", "Leave", [])], holidays);
    expect(t).toMatchObject({ worked: 2, leave: 1, closed: 2, missing: 2, byProject: [["A", 2], ["Other office work", 1]] });
  });
});

describe("a daily report", () => {
  const draft = (p: Partial<DayDraft>): DayDraft => ({ day: "2027-01-20", kind: "Office", problem: null, entries: [{ project_id: null, work: "Files" }], ...p });
  it("needs work, except on leave", () => {
    expect(draftProblem(draft({}))).toBeNull();
    expect(draftProblem(draft({ kind: "Leave", entries: [] }))).toBeNull();
    expect(draftProblem(draft({ entries: [] }))).toMatch(/at least one/);
    expect(draftProblem(draft({ entries: [{ project_id: null, work: " " }] }))).toMatch(/what was done/);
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
