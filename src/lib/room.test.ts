import { describe, expect, it } from "vitest";
import { fmtLength, fmtMin, indiaNow, overlaps, slotProblem, weekOf } from "./room";

const now = { date: "2026-12-22", min: 11 * 60 + 10 }; // Tuesday, 11:10 am

describe("room slots", () => {
  it("accepts 30 minutes, 2 hours and the half-hour in progress", () => {
    expect(slotProblem({ date: "2026-12-22", start: 660, end: 690 }, now)).toBeNull();
    expect(slotProblem({ date: "2026-12-23", start: 960, end: 1080 }, now)).toBeNull();
  });
  it("refuses past times, Sundays, closed hours and odd times", () => {
    expect(slotProblem({ date: "2026-12-22", start: 630, end: 720 }, now)).toMatch(/passed/);
    expect(slotProblem({ date: "2026-12-27", start: 600, end: 660 }, now)).toMatch(/Sunday/);
    expect(slotProblem({ date: "2026-12-23", start: 1050, end: 1110 }, now)).toMatch(/open from/);
    expect(slotProblem({ date: "2026-12-23", start: 610, end: 640 }, now)).toMatch(/start time/);
  });
  it("finds overlaps but allows back-to-back events", () => {
    const b = { booking_date: "2026-12-23", start_min: 660, end_min: 780 };
    expect(overlaps(b, { date: "2026-12-23", start: 750, end: 810 })).toBe(true);
    expect(overlaps(b, { date: "2026-12-23", start: 780, end: 840 })).toBe(false);
    expect(overlaps(b, { date: "2026-12-24", start: 660, end: 780 })).toBe(false);
  });
});

describe("dates and labels", () => {
  it("runs weeks Monday to Saturday, a Sunday showing the week ahead", () => {
    expect(weekOf("2026-12-22")).toEqual(["2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24", "2026-12-25", "2026-12-26"]);
    expect(weekOf("2026-12-27")[0]).toBe("2026-12-28");
  });
  it("uses India time across midnight UTC", () => expect(indiaNow(new Date("2026-12-22T19:00:00Z"))).toEqual({ date: "2026-12-23", min: 30 }));
  it("writes times and lengths plainly", () => {
    expect([540, 720, 1050].map(fmtMin)).toEqual(["9:00 am", "12:00 pm", "5:30 pm"]);
    expect([30, 60, 150].map(fmtLength)).toEqual(["30 minutes", "1 hour", "2 hours 30 minutes"]);
  });
});
