import { describe, expect, it } from "vitest";
import { hasName, joinNames, readNames, renameIn, splitNames, teamPeople } from "./people";

describe("team members of a project", () => {
  it("reads the ways names were typed before", () => {
    expect(splitNames("Ravi Kumar, Meera Iyer, Suresh,  Kiran and Asha")).toEqual(["Ravi Kumar", "Meera Iyer", "Suresh", "Kiran", "Asha"]);
    expect(splitNames("Meera Iyer, Suresh, and Asha ")).toEqual(["Meera Iyer", "Suresh", "Asha"]);
    expect(splitNames("Leela Priya Raman & Divya Sen ")).toEqual(["Leela Priya Raman", "Divya Sen"]);
    expect(splitNames("Anand Chandra")).toEqual(["Anand Chandra"]);
    expect(splitNames(null)).toEqual([]);
  });
  it("reads back what it writes", () => {
    expect(splitNames(joinNames(["Bala Kumar", "Lena"]))).toEqual(["Bala Kumar", "Lena"]);
    expect(hasName(["Bala Kumar"], "bala kumar ")).toBe(true);
  });
});

describe("names among other words", () => {
  const read = (s: string) => readNames(s).map((f) => [f.name, f.job]);
  it("takes the designation apart from the name", () => {
    expect(read("Ms.A.Leela Prog. Head EAP")).toEqual([["A.Leela", "Prog. Head EAP"]]);
    expect(read("Dr. Raghavan (Research Associate), Dr. M. Sekhar (Moderator & CB Expert), D. Kavya (ME&L Expert), SBM-SPIU.")).toEqual([["Raghavan", "Research Associate"], ["M. Sekhar", "Moderator"], ["D. Kavya", "ME&L Expert"]]);
    expect(read("Dr G Raghavan, Research Associate")).toEqual([["G Raghavan", "Research Associate"]]);
    expect(read("Mr.Omar, Ms.Sunita.")).toEqual([["Omar", null], ["Sunita", null]]);
  });
  it("gives a heading to every name after it, on its line only", () => {
    expect(read("Interns_Kiran, Asha \nResearch Associate- Divya")).toEqual([["Kiran", "Intern"], ["Asha", "Intern"], ["Divya", "Research Associate"]]);
    expect(read("Omar, Interns- Kiran, Asha")).toEqual([["Omar", null], ["Kiran", "Intern"], ["Asha", "Intern"]]);
  });
  it("finds no name where there is none", () => {
    for (const s of ["CITIIS, NIUM", "trainings and workshops", "Director, Capacity  Building & Communications", "1. Director - CB, 2. PDMU - Banking & Finance Expert", "There Were 25 People", "interns", ""]) expect(read(s)).toEqual([]);
  });
});

describe("logins from project teams", () => {
  const p = (id: string, vertical_id: string, project_head: string | null, team_members: string | null) => ({ id, name: `Project ${id}`, vertical_id, project_head, team_members });
  const projects = [
    p("1", "ui", "Ravi Kumar", "Meenal Iyer, Kiran and Asha"),
    p("2", "ui", " Ravi  Kumar", "Meenal Iyer, Meneal Iyer, Asha"),
    p("3", "hc", "Dr. Nandini Rao", "Meenal, Asha, V. Sekharan"),
    p("4", "hc", "Sekharan", "Prasanna, Prasannai"),
    p("5", "hc", null, "NIUM"),
  ];
  const r = teamPeople(projects, ["Kiran Reddy", "nandini rao"]);
  const find = (n: string) => r.people.find((x) => x.name === n);
  it("lists each person once, under their main vertical", () => {
    expect(find("Asha")).toMatchObject({ verticals: ["ui", "hc"], like: null });
    expect(find("Ravi Kumar")!.projects).toHaveLength(2);
    expect(r.withLogin.map((x) => x.name)).toEqual(["nandini rao"]);
    expect(r.remarks.map((x) => x.text)).toEqual(["NIUM"]);
  });
  it("suggests the fuller or more used spelling, never when two people fit", () => {
    expect(find("Meenal")!.like).toBe("Meenal Iyer");
    expect(find("Meneal Iyer")!.like).toBe("Meenal Iyer");
    expect(find("Meenal Iyer")!.like).toBeNull();
    expect(find("Kiran")!.like).toBe("Kiran Reddy");
    expect(find("Sekharan")!.like).toBe("V. Sekharan");
    expect(find("Prasanna")!.like).toBeNull();
    expect(teamPeople(projects, ["Asha Rao", "Asha Varma"]).people.find((x) => x.name === "Asha")!.like).toBeNull();
  });
  it("rewrites a name without listing the person twice", () => {
    expect(renameIn("Meenal Iyer, Meneal Iyer & Asha", "Meneal Iyer", "Meenal Iyer")).toBe("Meenal Iyer, Asha");
    expect(renameIn("Asha Rao", "Asha", "Asha Varma")).toBeNull();
    expect(renameIn(null, "Asha", "Asha Varma")).toBeNull();
  });
  it("leaves everything else on the line as it is", () => {
    expect(renameIn("Dr. Raghavan (Research Associate), D. Kavya (ME&L Expert)", "Raghavan", "G. Raghavan")).toBe("Dr. G. Raghavan (Research Associate), D. Kavya (ME&L Expert)");
    expect(renameIn("Compiled by Interns\nDesigned by Intern_Kiran", "Kiran", "Kiran Das")).toBe("Compiled by Interns\nDesigned by Intern_Kiran Das");
  });
});
