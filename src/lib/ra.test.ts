// The document's "Checks before going live", plus the edges of each rule.
import { describe, expect, it } from "vitest";
import { unzipSync, strFromU8 } from "fflate";
import {
  availableDays, DEFAULT_SCORES, fridayOf, monthTarget, openWeeks, publicationScore, quarterTarget, reminders, selfMarks, stateFor, workState, yearTarget, MARK_KEYS, MARKS,
  type RaLeave, type RaOutput, type RaTask,
} from "./ra";
import { cleanOutput, outputProblems, similarityAfter, type OutputDraft } from "./ra-output";
import { readDate, readPeople } from "./ra-import";
import { xlsx } from "./xlsx";

const person = { id: "p", joining_date: "2024-07-01", left_on: null };
const task = (over: Partial<RaTask> = {}) => ({ own_research: false, date_given: "2027-02-01", done_on: null, planned: {}, ...over }) as RaTask;
const output = (over: Partial<RaOutput> = {}) => ({ type: "research", status: "Submitted", date_submitted: "2027-03-10", data: {}, marks: {}, corrections: [], high_similarity: false, published_at: null, ...over }) as RaOutput;
const journal = { place: "journal", peer_reviewed: "Yes", scopus: "Yes", has_impact: "Yes", impact_factor: "3.2", impact_year: "2026" };

describe("idle time", () => {
  it("says no work given when all planned days are own research", () => {
    expect(workState(20, [task({ own_research: true, planned: { "2027-02": 15 } })], "2027-02")).toBe("none");
  });
  it("draws the line at 60% of available days", () => {
    expect(workState(20, [task({ planned: { "2027-02": 11 } })], "2027-02")).toBe("free");
    expect(workState(20, [task({ planned: { "2027-02": 12 } })], "2027-02")).toBe("busy");
    expect(workState(20, [task({ planned: { "2027-02": 4 } }), task({ own_research: true, planned: { "2027-02": 8 } })], "2027-02")).toBe("busy");
  });
  it("is on leave with no available days, whatever the tasks", () => expect(workState(0, [task()], "2027-02")).toBe("leave"));
  it("drops a task finished before the month", () => expect(workState(20, [task({ done_on: "2027-02-26" })], "2027-03")).toBe("none"));
  it("counts weekdays less holidays and own leave, once each", () => {
    const leave: RaLeave[] = [
      { id: "1", person_id: null, from_date: "2027-01-26", to_date: "2027-01-26", note: null },
      { id: "2", person_id: "p", from_date: "2027-01-25", to_date: "2027-01-27", note: null },
      { id: "3", person_id: "someone else", from_date: "2027-01-01", to_date: "2027-01-31", note: null },
    ];
    expect(availableDays(person, "2027-01-01", "2027-01-31", [])).toBe(21);
    expect(availableDays(person, "2027-01-01", "2027-01-31", leave)).toBe(18);
    expect(availableDays({ ...person, joining_date: "2027-01-28" }, "2027-01-01", "2027-01-31", [])).toBe(2);
  });
  it("has no state before the tracker, before the month or before joining", () => {
    expect(stateFor(person, [], [], "2026-12", "2026-12-29")).toBeNull();
    expect(stateFor(person, [], [], "2027-01", "2026-12-29")).toBeNull();
    expect(stateFor({ ...person, joining_date: "2027-03-01" }, [], [], "2027-02", "2027-03-05")).toBeNull();
  });
});

describe("targets", () => {
  const month = (o: RaOutput[], m: string, today: string, leave: RaLeave[] = []) => monthTarget(person, o, leave, m, today).state;
  it("shows not yet until the day after the period ends", () => {
    expect(month([], "2027-01", "2027-01-31")).toBe("not_yet");
    expect(monthTarget(person, [], [], "2027-01", "2027-02-01")).toMatchObject({ state: "flagged", note: "No output in January 2027" });
    expect(quarterTarget(person, [], "2027-Q1", "2027-03-31").state).toBe("not_yet");
    expect(quarterTarget(person, [], "2027-Q1", "2027-04-01").state).toBe("flagged");
  });
  it("counts a proposal for the quarter and an article for the month only", () => {
    expect(quarterTarget(person, [output({ type: "proposal" })], "2027-Q1", "2027-04-01").state).toBe("met");
    const article = output({ type: "article", data: { place: "newspaper" } });
    expect(month([article], "2027-03", "2027-04-01")).toBe("met");
    expect(quarterTarget(person, [article], "2027-Q1", "2027-04-01").state).toBe("flagged");
  });
  it("counts a paper once, in the month it was submitted", () => {
    const o = output({ status: "Published", data: { ...journal, publication_date: "2027-07-02" } });
    expect(month([o], "2027-03", "2027-08-01")).toBe("met");
    expect(month([o], "2027-07", "2027-08-01")).toBe("flagged");
  });
  it("counts a rejected paper, but not a draft or one flagged for similarity", () => {
    expect(month([output({ status: "Rejected" })], "2027-03", "2027-04-01")).toBe("met");
    expect(month([output({ status: "Drafting" })], "2027-03", "2027-04-01")).toBe("flagged");
    expect(month([output({ high_similarity: true })], "2027-03", "2027-04-01")).toBe("flagged");
  });
  it("starts from the first full period after joining, and skips a month fully on leave", () => {
    const p = { ...person, joining_date: "2027-01-04" };
    expect(monthTarget(p, [], [], "2027-01", "2027-06-01").state).toBe("na");
    expect(monthTarget(p, [], [], "2027-02", "2027-06-01").state).toBe("flagged");
    expect(quarterTarget(p, [], "2027-Q1", "2027-06-01").state).toBe("na");
    expect(yearTarget(p, [], "2027", "2028-01-01").state).toBe("na");
    expect(month([], "2027-02", "2027-03-01", [{ id: "1", person_id: "p", from_date: "2027-02-01", to_date: "2027-02-28", note: null }])).toBe("na");
    expect(month([], "2026-12", "2027-01-05")).toBe("na");
  });
  it("needs publication in a peer-reviewed Scopus journal within the year", () => {
    const sent = output({ data: journal });
    expect(yearTarget(person, [sent], "2027", "2028-01-01")).toMatchObject({ state: "flagged", note: "Not published in any Scopus-indexed journal in 2027. 1 sent, not yet published" });
    expect(yearTarget(person, [], "2027", "2028-01-01").note).toContain("No paper sent");
    const out = (date: string, over = {}) => output({ status: "Published", data: { ...journal, publication_date: date, ...over } });
    expect(yearTarget(person, [out("2027-12-31")], "2027", "2028-01-01").state).toBe("met");
    expect(yearTarget(person, [out("2028-01-02")], "2027", "2028-02-01").state).toBe("flagged");
    expect(yearTarget(person, [out("2027-08-01", { peer_reviewed: "No" })], "2027", "2028-01-01").state).toBe("flagged");
  });
});

describe("scores", () => {
  const published = (data: Record<string, string>, over: Partial<RaOutput> = {}) => output({ status: "Published", published_at: "2027-07-02T05:00:00.000Z", data, ...over });
  const score = (data: Record<string, string>) => publicationScore(published(data), []);
  it("follows the table", () => {
    expect(score(journal)).toBe(90);
    expect(["5", "4.999", "3", "2.999", "1", "0.999"].map((impact_factor) => score({ ...journal, impact_factor }))).toEqual([100, 90, 90, 80, 80, 70]);
    expect(score({ ...journal, has_impact: "No" })).toBe(70);
    expect(score({ ...journal, scopus: "No" })).toBe(50);
    expect(score({ ...journal, scopus: "No", peer_reviewed: "No" })).toBe(20);
    expect(score({ place: "conference", conf_scopus: "Yes" })).toBe(60);
    expect(score({ place: "conference", conf_scopus: "No" })).toBe(40);
    expect(["newspaper", "magazine", "nium_magazine", "kb"].map((place) => score({ place }))).toEqual([30, 30, 20, 10]);
    expect(publicationScore(published({}, { type: "internal", status: "Published in the knowledge bank" }), [])).toBe(10);
  });
  it("gives none before publication, and none at all to proposals, policy and technical papers", () => {
    expect(publicationScore(output({ data: journal }), [])).toBe("pending");
    for (const type of ["proposal", "policy", "technical"] as const) expect(publicationScore(output({ type }), [])).toBeNull();
  });
  it("applies a settings change only to entries published after it", () => {
    const versions = [{ applies_from: "2027-08-01T00:00:00.000Z", by_name: "Admin", scores: { ...DEFAULT_SCORES, kb: 15 } }];
    expect(publicationScore(published({ place: "kb" }), versions)).toBe(10);
    expect(publicationScore(published({ place: "kb" }, { published_at: "2027-08-02T00:00:00.000Z" }), versions)).toBe(15);
  });
  it("uses the officer's Scopus tick for the score and the yearly flag", () => {
    const o = published({ ...journal, publication_date: "2027-07-01" });
    const fixed = { ...o, corrections: [{ field: "scopus", value: "No", reason: "Delisted", by_name: "Officer", at: "2027-08-01" }] };
    expect([publicationScore(o, []), publicationScore(fixed, [])]).toEqual([90, 50]);
    expect([o, fixed].map((x) => yearTarget(person, [x], "2027", "2028-01-01").state)).toEqual(["met", "flagged"]);
    expect(fixed.data["scopus"]).toBe("Yes");
  });
  it("shows both totals once a mark is corrected", () => {
    const marks = Object.fromEntries(MARK_KEYS.map((k) => [k, { mark: MARKS[k].max, reason: "x" }]));
    expect(selfMarks(output({ marks }))).toMatchObject({ own: 100, corrected: null });
    expect(selfMarks(output({ marks, corrections: [{ field: "evidence", value: "12", reason: "r", by_name: "O", at: "2027" }] }))).toMatchObject({ own: 100, corrected: 87 });
  });
});

describe("output form", () => {
  const marks = Object.fromEntries(MARK_KEYS.map((k) => [k, { mark: 5, reason: "Because" }]));
  const full: OutputDraft = {
    type: "research", authors: [], marks,
    data: {
      title: "T", summary: "word ".repeat(120), area: "Heritage", project: "none", data_source: "Census", role: "Only author", contribution: "All", place: "journal", status: "Submitted",
      date_started: "2027-01-05", date_submitted: "2027-03-10", final_file: "a", submission_proof: "b", software: "S", similarity: "8", report_date: "2027-03-01", report_file: "c", declaration: "Yes",
      journal: "J", publisher: "P", issn: "1234-567X", journal_site: "https://j.org", peer_reviewed: "Yes", scopus: "Yes", scopus_proof_link: "https://scopus.com/x", has_impact: "Yes", impact_factor: "3.2", impact_year: "2026", quartile: "Q1", has_fee: "No",
    },
  };
  const bad = (data: Record<string, string>, over: Partial<OutputDraft> = {}) => Object.keys(outputProblems(cleanOutput({ ...full, ...over, data: { ...full.data, ...data } }), "2027-04-01"));
  it("accepts a complete entry, and a draft with only a title", () => {
    expect(bad({})).toEqual([]);
    expect(outputProblems(cleanOutput({ type: "research", data: { title: "T" }, authors: [], marks: {} }), "2027-04-01")).toEqual({});
  });
  it("refuses any required field left empty", () => {
    const optional = ["manuscript_no", "citations", "citations_date"];
    for (const k of Object.keys(full.data)) if (!optional.includes(k) && k !== "status") expect(bad({ [k]: "" }).length, k).toBeGreaterThan(0);
    expect(bad({}, { marks: {} })).toHaveLength(6);
  });
  it("wants proof of indexing only when Scopus is Yes", () => {
    expect(bad({ scopus_proof_link: "" })).toEqual(["scopus_proof"]);
    expect(bad({ scopus: "No", scopus_proof_link: "" })).toEqual([]);
  });
  it("wants the publication details once published", () => expect(bad({ status: "Published" })).toEqual(["publication_date", "volume", "issue", "pages", "doi"]));
  it("checks the summary length, ISSN, dates and authors", () => {
    expect(bad({ summary: "short", issn: "12345678", date_submitted: "2027-05-01", role: "Co-author" }).sort()).toEqual(["authors", "date_submitted", "issn", "summary"]);
  });
  it("asks newspaper pieces and knowledge bank documents only for the declaration", () => {
    const light = { similarity: "", software: "", report_date: "", report_file: "" };
    expect(bad(light)).toHaveLength(4);
    expect(bad({ ...light, place: "newspaper" }, { type: "article" })).toEqual([]);
    expect(bad({ ...light, date_submitted: "2026-05-01", date_started: "2026-01-01", report_date: "" })).toEqual([]);
  });
  it("clears high similarity only with a new file and a new report", () => {
    const first = similarityAfter({ similarity: "14", final_file: "a", report_file: "b" }, null, 10);
    expect(first.high).toBe(true);
    const after = (d: Record<string, string>) => similarityAfter(d, first.flagged, 10).high;
    expect(after({ similarity: "8", final_file: "a", report_file: "b" })).toBe(true);
    expect(after({ similarity: "8", final_file: "a2", report_file: "b" })).toBe(true);
    expect(after({ final_file: "a2", report_file: "b2" })).toBe(true);
    expect(after({ similarity: "10", final_file: "a2", report_file: "b2" })).toBe(false);
    expect(similarityAfter({ similarity: "10", final_file: "a", report_file: "b" }, null, 10).high).toBe(false);
  });
});

describe("weeks and reminders", () => {
  const texts = (today: string, weeks: { week: string }[] = [], outputs: RaOutput[] = []) => reminders(person, weeks, outputs, [], today).map((r) => r.text);
  it("ends every week on a Friday", () => {
    expect(["2027-01-02", "2027-01-04", "2027-01-08"].map(fridayOf)).toEqual(["2027-01-08", "2027-01-08", "2027-01-08"]);
    expect(openWeeks(person, "2027-01-20")).toEqual(["2027-01-22", "2027-01-15", "2027-01-08"]);
  });
  it("reminds on Friday, and from Monday if it was missed", () => {
    expect(texts("2027-01-07")).toEqual([]);
    expect(texts("2027-01-08")).toEqual(["Fill in this week's update"]);
    expect(texts("2027-01-11")).toEqual(["Last week's update is missing"]);
    expect(texts("2027-01-11", [{ week: "2027-01-08" }])).toEqual([]);
  });
  it("reminds about targets on their dates", () => {
    const done = [{ week: "2027-02-19" }, { week: "2027-02-26" }, { week: "2027-09-24" }];
    expect(texts("2027-02-24", done)).toEqual([]);
    expect(texts("2027-02-25", done)).toEqual(["No output yet this month"]);
    expect(texts("2027-03-01", done)).toEqual(["Quarterly product still due"]);
    expect(texts("2027-10-01", [{ week: "2027-10-01" }])).toEqual(["No Scopus paper sent this year"]);
    expect(texts("2027-10-01", [{ week: "2027-10-01" }], [output({ data: journal })])).toEqual([]);
  });
});

describe("Excel", () => {
  it("reads the admin's list and names what is wrong", () => {
    const lookups = { units: [{ id: "u", name: "Urban Planning" }], officers: [{ id: "o", name: "S. Rao", email: "rao@nium.in" }] };
    const head = ["Name", "Designation", "Unit", "Reporting Officer", "Joining date", "Email"];
    const [ok, wrong] = readPeople([head, ["A. Kumar", "ra", " urban  planning", "RAO@nium.in", new Date("2024-07-01T00:00:00Z"), "A@NIUM.in"], ["B", "Clerk", "Finance", "Nobody", "31-06-2024", null], [null, null]], lookups);
    expect(ok).toMatchObject({ problems: [], email: "a@nium.in", person: { designation: "RA", vertical_id: "u", reporting_officer_id: "o", joining_date: "2024-07-01" } });
    expect(wrong!.problems).toHaveLength(4);
    // Only a name, designation and email: a login whose owner fills in the rest.
    const [bare, noEmail] = readPeople([head, ["D", "SRA", null, "S. Rao", null, "d@nium.in"], ["E", "RA", null, null, null, null]], lookups);
    expect(bare).toMatchObject({ loginOnly: true, problems: [], email: "d@nium.in" });
    expect(noEmail!.problems).toHaveLength(1);
    expect(readDate("1/7/2024")).toBe("2024-07-01");
  });
  it("writes text safely", () => {
    const sheet = strFromU8(unzipSync(xlsx("S", ["A"], [["=1+1 <b>&"], [3]]))["xl/worksheets/sheet1.xml"]!);
    expect(sheet).toContain("=1+1 &lt;b&gt;&amp;");
    expect(sheet).not.toContain("<f>");
    expect(sheet).toContain("<v>3</v>");
  });
});
