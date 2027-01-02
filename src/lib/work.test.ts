import { describe, expect, it } from "vitest";
import { analyse, changeUsual, closedFor, closingProblem, dayAccess, dayState, draftProblem, editsTeam, exportProblem, findProjects, lastPeriod, mergeDetails, monthState, officePeriods, periodFor, periodOn, periodProblem, periodTotals, optionalOn, seesTeam, type Closing, type DayDraft, type DayReport, type Holiday } from "./work";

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

const usual = (p: Partial<Closing> = {}): Closing => ({ usual: 21, months: {}, exported: [], ...p });

describe("closing a month", () => {
  it("lets people write until 2 days after the closing date", () => {
    expect(dayAccess("2026-11-22", "2026-12-23", usual())).toBe("open");
    expect(dayAccess("2026-12-21", "2026-12-24", usual())).toBe("closed");
    expect(dayAccess("2026-12-22", "2026-12-24", usual())).toBe("open");
    expect(dayAccess("2026-12-24", "2026-12-23", usual())).toBe("future");
  });
  it("lets HR export only after that", () => {
    const p = periodFor("2026-12", usual());
    expect(p).toEqual({ month: "2026-12", from: "2026-11-22", to: "2026-12-21", until: "2026-12-23" });
    expect(["2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24"].map((d) => monthState(p, d, usual()))).toEqual(["running", "grace", "grace", "ready"]);
    expect(monthState(p, "2026-12-24", usual({ exported: ["2026-12"] }))).toBe("exported");
  });
  it("moves with a date given to one month, and the next starts the day after", () => {
    const c = usual({ months: { "2026-12": "2026-12-25" } });
    expect(periodFor("2026-12", c)).toMatchObject({ from: "2026-11-22", to: "2026-12-25", until: "2026-12-27" });
    expect(periodFor("2027-01", c)).toMatchObject({ from: "2026-12-26", to: "2027-01-21" });
    expect(periodOn("2027-01-02", usual({ months: { "2026-12": "2027-01-03" } })).month).toBe("2026-12");
    expect(periodFor("2027-02", usual({ usual: 31 }))).toMatchObject({ from: "2027-02-01", to: "2027-02-28" });
  });
  it("refuses dates that are over, out of order, or of an exported month", () => {
    const say = (m: string, d: string, c = usual()) => closingProblem(m, d, "2026-12-30", c);
    expect(say("2026-12", "2026-12-30")).toBeNull();
    expect(say("2026-12", "2026-12-29")).toMatch(/today/);
    expect(say("2026-12", "2027-01-21")).toMatch(/before the next/);
    expect(say("2026-11", "2026-12-30")).toMatch(/before the next/);
    expect(say("2027-02", "2027-01-20")).toMatch(/after the month before/);
    expect(say("2026-12", "2026-12-30", usual({ exported: ["2026-12"] }))).toMatch(/HR/);
  });
  it("never moves months that are over when the usual day changes", () => {
    const r = changeUsual(25, "2026-10", "2026-12-30", usual());
    expect(r).toEqual({ fix: { "2026-10": "2026-10-21", "2026-11": "2026-11-21", "2026-12": "2026-12-21" } });
    // The new day has gone by in the running month, so that month keeps its date.
    expect(changeUsual(5, "2026-12", "2026-12-10", usual())).toEqual({ fix: { "2026-12": "2026-12-21" } });
    expect(changeUsual(31, "2026-12", "2026-12-30", usual({ months: { "2027-02": "2027-01-28" } }))).toHaveProperty("problem");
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
    expect(lastPeriod("2026-12-30", usual())).toMatchObject({ from: "2026-11-22", to: "2026-12-21" });
    expect(lastPeriod("2026-12-21", usual())).toMatchObject({ from: "2026-11-22", to: "2026-12-21" });
    expect(lastPeriod("2027-01-20", usual())).toMatchObject({ from: "2026-11-22", to: "2026-12-21" });
    expect(lastPeriod("2027-01-22", usual())).toMatchObject({ from: "2026-12-22", to: "2027-01-21" });
  });
  it("lists every office month since the first report, newest first", () => {
    expect(officePeriods("2026-11-10", "2026-12-30", usual())).toMatchObject([
      { from: "2026-12-22", to: "2026-12-30", running: true },
      { from: "2026-11-22", to: "2026-12-21", running: false },
      { from: "2026-10-22", to: "2026-11-21", running: false },
    ]);
    expect(officePeriods("2026-12-21", "2026-12-21", usual())).toMatchObject([{ from: "2026-11-22", to: "2026-12-21", running: false }]);
    expect(officePeriods("2026-12-23", "2026-12-30", usual())).toHaveLength(1);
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
    const r = (day: string, kind: "Office" | "Leave", projects: (string | null)[]) => ({ id: day, user_id: "u", day, kind, problem: null, created_at: "", updated_at: "", corrected: null, entries: projects.map((project_name) => ({ project_id: null, project_name, work: "x" })) });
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

describe("analysis of one person's reports", () => {
  const line = (project: string | null, work: string) => ({ project_id: project, project_name: project && `Project ${project}`, work });
  const rep = (day: string, entries: ReturnType<typeof line>[], o: Partial<DayReport> = {}): DayReport => ({ id: day, user_id: "u", day, kind: "Office", problem: null, created_at: `${day}T12:00:00Z`, updated_at: "", entries, corrected: null, ...o });
  // Mon 4 to Fri 15 Jan 2027; the 9th is a second Saturday, the 10th a Sunday, the 14th Bhogi.
  const reports = [
    rep("2027-01-04", [line("a", "Drafted the plan"), line("a", "Site photos"), line(null, "Filing")]),
    rep("2027-01-05", [line("a", "drafted  the plan")], { created_at: "2027-01-07T05:00:00Z" }),
    rep("2027-01-06", [line("b", "Survey")], { kind: "Field visit", problem: "Need a vehicle", created_at: "2027-01-07T05:00:00Z" }),
    rep("2027-01-07", [], { kind: "Leave" }),
  ];
  const a = analyse("2027-01-04", "2027-01-15", "2027-01-13", "2027-01-01", reports, holidays);
  it("counts days filed, missed and on leave", () => {
    // Missed: 8, 11 and 12. Today and later are not due yet.
    expect(a).toMatchObject({ worked: 3, leave: 1, missing: 3, due: 6 });
    expect(a.weeks).toEqual([{ from: "2027-01-04", filed: 3, due: 4 }, { from: "2027-01-10", filed: 0, due: 2 }]);
  });
  it("counts a project once a day, and finds repeated words and late reports", () => {
    expect(a.projects.map((p) => [p.name, p.days, p.lines.length])).toEqual([["Project a", 2, 3], ["Other office work", 1, 1], ["Project b", 1, 1]]);
    expect(a).toMatchObject({ lines: 5, repeated: 1, late: 1, help: [{ day: "2027-01-06", text: "Need a vehicle" }] });
    expect(a.kinds).toEqual([{ kind: "Office", days: 2 }, { kind: "Field visit", days: 1 }]);
  });
});
