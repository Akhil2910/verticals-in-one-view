// Reads the admin's Excel list of Research Associates into rows, with the problems found in each.
import { isDate } from "./ra-output";

/** An email, or a username of at least three characters. */
export const LOGIN_NAME = /^([a-z0-9][a-z0-9._-]{2,}|[^\s@]+@[^\s@]+\.[^\s@]+)$/;
export const IMPORT_HEADER = ["Name", "Designation", "Unit", "Reporting Officer", "Joining date", "Email", "ORCID", "Expertise"];
export type ImportRow = {
  line: number;
  problems: string[];
  person: { name: string; designation: "RA" | "SRA"; vertical_id: string; reporting_officer_id: string | null; joining_date: string; left_on: null; orcid: string | null; expertise: string | null };
  email: string | null;
  /** No unit or joining date: only a login is made, and the person fills in the rest. */
  loginOnly: boolean;
};
type Lookups = { units: { id: string; name: string }[]; officers: { id: string; name: string; email: string }[] };

/** An Excel date, 2024-07-01, or day first: 01-07-2024, 1/7/2024, 01.07.2024. */
export function readDate(v: unknown) {
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  const s = String(v ?? "").trim();
  const m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  const iso = m ? `${m[3]}-${m[2]!.padStart(2, "0")}-${m[1]!.padStart(2, "0")}` : s;
  // The round trip refuses days a month doesn't have, such as 31 June.
  return isDate(iso) && new Date(`${iso}T00:00:00Z`).toISOString().slice(0, 10) === iso ? iso : null;
}

export function readPeople(sheet: unknown[][], { units, officers }: Lookups): ImportRow[] {
  const norm = (v: unknown) => String(v ?? "").trim().toLowerCase().replace(/\s+/g, " ");
  const head = (sheet[0] ?? []).map(norm);
  const missing = ["name", "designation", "email"].filter((h) => !head.includes(h));
  if (missing.length) throw new Error(`The first row needs these headings: ${missing.join(", ")}.`);
  return sheet
    .slice(1)
    .map((r, i) => ({ r, line: i + 2 }))
    .filter(({ r }) => r.some((c) => norm(c)))
    .map(({ r, line }) => {
      const at = (h: string) => r[head.indexOf(h)];
      const text = (h: string) => String(at(h) ?? "").trim();
      const problems: string[] = [];
      const loginOnly = !text("unit") && !text("joining date") && !text("reporting officer");
      const senior = /^(sra|senior research associate)$/.test(norm(at("designation")));
      if (!text("name")) problems.push("no name");
      if (!senior && !/^(ra|research associate)$/.test(norm(at("designation")))) problems.push("designation must be RA or SRA");
      const unit = units.find((u) => norm(u.name) === norm(at("unit")));
      if (!unit && !loginOnly) problems.push(`unit “${text("unit")}” is not a vertical in the tracker`);
      const wanted = norm(at("reporting officer"));
      const officer = wanted ? officers.filter((o) => norm(o.name) === wanted || norm(o.email) === wanted) : [];
      if (wanted && officer.length !== 1) problems.push(officer.length ? `more than one login is named “${text("reporting officer")}”, use the email` : `Reporting Officer “${text("reporting officer")}” has no login`);
      const joined = readDate(at("joining date"));
      if (!joined && !loginOnly) problems.push("joining date is missing or not a date");
      const email = text("email").toLowerCase();
      if (loginOnly && !email) problems.push("add the email or username they will sign in with");
      if (email && !LOGIN_NAME.test(email)) problems.push("email or username is not valid");
      return { line, problems, loginOnly, email: email || null, person: { name: text("name"), designation: senior ? "SRA" : "RA", vertical_id: unit?.id ?? "", reporting_officer_id: officer[0]?.id ?? null, joining_date: joined ?? "", left_on: null, orcid: text("orcid") || null, expertise: text("expertise") || null } };
    });
}
