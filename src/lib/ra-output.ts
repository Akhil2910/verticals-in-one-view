// The publication and output form: which fields each type shows, and which are compulsory.
// The page draws the form from this and the server checks every save against it, so the two
// can't disagree. Values are kept as text, by key, in ra_outputs.data.
import { COUNTING_FROM, isPublished, isSubmitted, MARK_KEYS, MARKS, OUTPUT_TYPES, placeOf, type Author, type Marks, type OutputType } from "./ra";

export type FieldKind = "text" | "long" | "date" | "number" | "choice" | "link" | "project" | "tick" | "file" | "pdf" | "word_pdf" | "file_or_link";
export type Field = { key: string; label: string; kind: FieldKind; required: boolean; options?: readonly string[]; hint?: string };
export type Section = { title: string; fields: Field[] };
export type OutputDraft = { type: OutputType; data: Record<string, string>; authors: Author[]; marks: Marks };

export const STATUS_LIST: Record<OutputType, readonly string[]> = {
  research: ["Drafting", "Submitted", "Under review", "Accepted", "Published", "Rejected"],
  article: ["Drafting", "Submitted", "Under review", "Accepted", "Published", "Rejected"],
  policy: ["Drafting", "Submitted"],
  technical: ["Drafting", "Submitted", "In use"],
  proposal: ["Drafting", "Submitted", "Approved", "Funded", "Not approved"],
  internal: ["Drafting", "Published in the knowledge bank"],
};
export const PLACES = {
  journal: "Journal",
  conference: "Conference",
  newspaper: "Newspaper",
  magazine: "Magazine or website",
  nium_magazine: "NIUM internal magazine",
  kb: "NIUM knowledge bank",
} as const;
export const ROLES = ["Only author", "First author", "Corresponding author", "Co-author"] as const;
const AREAS = ["Governance", "Heritage", "Circularity", "Urban planning", "Municipal finance", "Infrastructure", "Other"];
const ACCEPTANCE = ["No reply yet", "Under consideration", "Accepted in part", "Accepted in full", "Issued as a G.O., circular or guideline", "Not accepted"];
const KB_KINDS = ["Guideline", "Case study", "Data note", "Procedure", "Training material", "Other"];
const YES_NO = ["Yes", "No"];
export const DECLARATION = "This is my own work. All sources are cited. The figures I have entered are correct.";

const f = (key: string, label: string, kind: FieldKind = "text", required = true, extra: Partial<Field> = {}): Field => ({ key, label, kind, required, ...extra });
const yesNo = (key: string, label: string, hint?: string) => f(key, label, "choice", true, { options: YES_NO, ...(hint ? { hint } : {}) });

/** Newspaper, magazine and NIUM pieces need only the declaration; so do entries from before the tracker. */
const lightCheck = (d: Pick<OutputDraft, "type" | "data">) =>
  ["newspaper", "magazine", "nium_magazine", "kb"].includes(placeOf(d) ?? "") || (!!d.data["date_submitted"] && d.data["date_submitted"] < COUNTING_FROM);

function placeSection({ type, data }: Pick<OutputDraft, "type" | "data">): Section | null {
  const published = isPublished({ status: data["status"] ?? "" });
  // "All required once published", and optional until then.
  const p = (key: string, label: string, kind: FieldKind = "text", extra: Partial<Field> = {}) => f(key, label, kind, published, extra);
  const kb: Field[] = [
    p("kb_kind", "Kind of document", "choice", { options: KB_KINDS }),
    ...(data["kb_kind"] === "Other" ? [p("kb_kind_other", "Which kind?")] : []),
    p("kb_users", "Who will use it"),
    p("kb_link", "Link to where it is kept", "link"),
  ];
  switch (placeOf({ type, data })) {
    case "journal":
      return {
        title: "Journal",
        fields: [
          f("journal", "Journal name"),
          f("publisher", "Publisher"),
          f("issn", "ISSN", "text", true, { hint: "Written as 1234-567X" }),
          f("journal_site", "Journal website", "link"),
          yesNo("peer_reviewed", "Peer-reviewed?"),
          yesNo("scopus", "Scopus-indexed?"),
          ...(data["scopus"] === "Yes" ? [f("scopus_proof", "Proof of Scopus indexing", "file_or_link", true, { hint: "Screenshot or link" })] : []),
          yesNo("has_impact", "Does it have an impact factor?", "Enter the impact factor, not the CiteScore."),
          ...(data["has_impact"] === "Yes" ? [f("impact_factor", "Impact factor", "number", true, { hint: "Up to 3 decimals" }), f("impact_year", "Year of that impact factor", "number")] : []),
          f("quartile", "Quartile", "choice", true, { options: ["Q1", "Q2", "Q3", "Q4", "Not known"] }),
          yesNo("has_fee", "Does it charge a fee?"),
          ...(data["has_fee"] === "Yes" ? [f("fee", "Fee (₹)", "number")] : []),
          f("manuscript_no", "Manuscript number", "text", false, { hint: "If the journal gave one" }),
          p("publication_date", "Publication date", "date"),
          p("volume", "Volume", "text", { hint: "Write NA if the journal has none" }),
          p("issue", "Issue", "text", { hint: "Write NA if the journal has none" }),
          p("pages", "Pages", "text", { hint: "Page numbers or article number" }),
          p("doi", "DOI or link to the paper"),
          f("citations", "Citations", "number", false),
          f("citations_date", "Citations checked on", "date", !!data["citations"]),
        ],
      };
    case "conference":
      return {
        title: "Conference",
        fields: [
          p("conf_name", "Conference name"),
          p("conf_organiser", "Organiser"),
          p("conf_place", "Place"),
          p("conf_from", "First day", "date"),
          p("conf_to", "Last day", "date"),
          p("conf_scopus", "Are the proceedings Scopus-indexed?", "choice", { options: YES_NO }),
          p("conf_proof", "Certificate or proceedings page", "file"),
        ],
      };
    case "newspaper":
      return {
        title: "Newspaper",
        fields: [
          p("paper_name", "Newspaper name"),
          p("edition", "Edition"),
          p("language", "Language"),
          p("publication_date", "Date", "date"),
          p("page_or_link", "Page number or link"),
          p("clipping", "Clipping", "file"),
        ],
      };
    case "magazine":
      return {
        title: "Magazine or website",
        fields: [
          p("magazine_name", "Name"),
          p("magazine_publisher", "Publisher"),
          p("issue_or_link", "Issue or web address"),
          p("publication_date", "Date", "date"),
          p("article_copy", "Copy of the article", "file"),
        ],
      };
    case "nium_magazine":
      return { title: "NIUM internal magazine", fields: [p("issue", "Issue"), p("publication_date", "Date", "date"), p("pages", "Page number")] };
    case "kb":
      return { title: "NIUM knowledge bank", fields: kb };
    default:
      return null;
  }
}

function typeSection({ type, data }: Pick<OutputDraft, "type" | "data">): Section | null {
  if (type === "policy") {
    const how = data["acceptance"] ?? "";
    const accepted = /^(Accepted|Issued)/.test(how);
    return {
      title: "Policy paper",
      fields: [
        f("submitted_to", "Submitted to", "text", true, { hint: "Department or office" }),
        f("acceptance", "How far accepted", "choice", true, { options: ACCEPTANCE }),
        ...(how && how !== "No reply yet" ? [f("acceptance_note", "Comment on acceptance", "long", true, { hint: "What was accepted, what was not, and by whom" })] : []),
        ...(accepted ? [f("acceptance_proof", "Proof of acceptance", "file", true, { hint: "Letter, minutes, G.O. or circular" }), f("acceptance_date", "Date of acceptance", "date")] : []),
      ],
    };
  }
  if (type === "proposal")
    return {
      title: "Project proposal",
      fields: [
        f("submitted_to", "Submitted to", "text", true, { hint: "Department, funder or agency" }),
        f("cost_lakh", "Estimated cost (₹ lakh)", "number"),
        f("funding_source", "Funding source", "text", true, { hint: "Write “Not decided” if it is not known" }),
        ...(["Approved", "Funded"].includes(data["status"] ?? "") ? [f("approval_date", "Approval date", "date"), f("approval_proof", "Proof of approval", "file")] : []),
      ],
    };
  if (type === "technical")
    return {
      title: "Technical paper",
      fields: [
        f("purpose", "Purpose", "long", true, { hint: "What problem it solves" }),
        f("submitted_to", "Submitted to", "text", true, { hint: "Office or project team" }),
        ...(data["status"] === "In use" ? [f("used_where", "Where it is used")] : []),
      ],
    };
  return null;
}

/** The form for what has been entered so far, section by section. */
export function outputSections(d: Pick<OutputDraft, "type" | "data">): Section[] {
  const { type, data } = d;
  const kb = placeOf(d) === "kb";
  const light = lightCheck(d);
  const extra = [
    ...(type === "research" || type === "article" ? [{ title: "Where is it going?", fields: [f("place", "Where", "choice", true, { options: Object.keys(PLACES) })] }] : []),
    placeSection(d),
    typeSection(d),
  ].filter((s): s is Section => !!s);
  return [
    {
      title: "About the work",
      fields: [
        f("title", "Title"),
        f("summary", "Summary", "long", true, { hint: "100 to 200 words" }),
        f("area", "NIUM area", "choice", true, { options: AREAS }),
        ...(data["area"] === "Other" ? [f("area_other", "Which area?")] : []),
        f("project", "Related NIUM project", "project"),
        f("data_source", "Data source", "long", true, { hint: "What data was used and where it came from" }),
      ],
    },
    {
      title: "Your part",
      fields: [f("role", "Your role", "choice", true, { options: ROLES }), f("contribution", "Your contribution", "long", true, { hint: "What you did yourself" })],
    },
    ...extra,
    {
      title: "Status, dates and files",
      fields: [
        f("status", "Status", "choice", true, { options: STATUS_LIST[type] }),
        f("date_started", "Date started", "date"),
        f("date_submitted", kb ? "Date placed in the knowledge bank" : "Date first submitted", "date"),
        f("final_file", "Final file", "word_pdf", true, { hint: "PDF or Word" }),
        ...(kb ? [] : [f("submission_proof", "Proof of submission", "file", true, { hint: "Email, acknowledgement or screenshot" })]),
        f("eoffice_no", "e-Office number", "text", false),
        f("remarks", "Remarks", "long", false),
      ],
    },
    {
      title: "Originality check",
      fields: [
        f("software", "Plagiarism software used", "text", !light),
        f("similarity", "Similarity %", "number", !light, { hint: "0 to 100, leaving out references" }),
        f("report_date", "Date of report", "date", !light),
        f("report_file", "Similarity report", "pdf", !light, { hint: "PDF" }),
        f("declaration", DECLARATION, "tick"),
      ],
    },
  ];
}

const FILE_KINDS: FieldKind[] = ["file", "pdf", "word_pdf"];
export const isFileField = (k: FieldKind) => FILE_KINDS.includes(k);
/** The keys a field stores its value under. "File or link" keeps the two apart. */
export const keysOf = (x: Field) => (x.kind === "file_or_link" ? [`${x.key}_file`, `${x.key}_link`] : [x.key]);
/** Keys that hold the id of an uploaded file. */
export const fileKeys = (d: Pick<OutputDraft, "type" | "data">) =>
  outputSections(d).flatMap((s) => s.fields.flatMap((x) => (x.kind === "file_or_link" ? [`${x.key}_file`] : isFileField(x.kind) ? [x.key] : [])));

export const isLink = (s: string) => /^https?:\/\/[^\s]+\.[^\s]+$/i.test(s);
export const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;
export const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));

/** Dates of things still to come; every other date has to have happened. */
const MAY_BE_AHEAD = new Set(["conf_from", "conf_to"]);

function fieldProblem(x: Field, v: string, today: string): string | null {
  if (x.kind === "date") return !isDate(v) ? "Enter a date." : v > today && !MAY_BE_AHEAD.has(x.key) ? "This date is in the future." : null;
  if (x.kind === "link") return isLink(v) ? null : "Enter a link starting with https://";
  if (x.kind === "choice") return x.options!.includes(v) ? null : "Choose one of the options.";
  if (x.kind === "number") {
    if (!/^\d+(\.\d+)?$/.test(v)) return "Enter a number.";
    const n = Number(v);
    if (x.key === "similarity" && n > 100) return "Enter a number from 0 to 100.";
    if (x.key === "impact_factor" && !/^\d{1,3}(\.\d{1,3})?$/.test(v)) return "Enter the impact factor with up to 3 decimals.";
    if (x.key === "impact_year" && (!/^\d{4}$/.test(v) || n < 1990 || n > Number(today.slice(0, 4)))) return "Enter a year, such as 2025.";
    if (x.key === "citations" && !Number.isInteger(n)) return "Enter a whole number.";
  }
  if (x.key === "issn" && !/^\d{4}-\d{3}[\dX]$/.test(v)) return "Write the ISSN as 1234-567X.";
  if (x.key === "summary" && (words(v) < 100 || words(v) > 200)) return `Write 100 to 200 words. This has ${words(v)}.`;
  return null;
}

/** What stops this entry being saved, by field key. A draft needs only its type and title. */
export function outputProblems(d: OutputDraft, today: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (!d.data["title"]?.trim()) out["title"] = "Enter the title.";
  if (!isSubmitted({ status: d.data["status"] ?? "Drafting" })) return out;

  for (const x of outputSections(d).flatMap((s) => s.fields)) {
    if (x.kind === "file_or_link") {
      const link = d.data[`${x.key}_link`]?.trim();
      if (!link && !d.data[`${x.key}_file`] && x.required) out[x.key] = "Add a file or a link.";
      else if (link && !isLink(link)) out[x.key] = "Enter a link starting with https://";
      continue;
    }
    const v = d.data[x.key]?.trim() ?? "";
    const problem = v ? fieldProblem(x, v, today) : x.required ? (isFileField(x.kind) ? "Upload this file." : x.kind === "tick" ? "Tick the declaration." : x.kind === "choice" ? "Choose one." : "Fill this in.") : null;
    if (problem) out[x.key] ??= problem;
  }
  const { date_started: started, date_submitted: sent, conf_from, conf_to } = d.data;
  if (started && sent && sent < started) out["date_submitted"] ??= "This is before the date started.";
  if (conf_from && conf_to && conf_to < conf_from) out["conf_to"] ??= "This is before the first day.";

  if (d.data["role"] && d.data["role"] !== "Only author") {
    if (!d.authors.length) out["authors"] = "Add the other authors, or choose “Only author” as your role.";
    else if (d.authors.some((a) => !a.name.trim() || !a.organisation.trim())) out["authors"] = "Every author needs a name and an organisation.";
  }
  if (d.authors.filter((a) => a.person_id).length > 1) out["authors"] = "An output can be shared by two RAs at most.";

  if (OUTPUT_TYPES[d.type].marked)
    for (const k of MARK_KEYS) {
      const m = d.marks[k];
      if (m?.mark == null || !Number.isInteger(m.mark) || m.mark < 0 || m.mark > MARKS[k].max) out[`mark_${k}`] = `Give a whole number from 0 to ${MARKS[k].max}.`;
      else if (!m.reason.trim()) out[`mark_${k}`] = "Write one line of reason.";
    }
  return out;
}

/** Only what the form shows for this type is kept, so nothing is left behind from another choice. */
export function cleanOutput(d: OutputDraft): OutputDraft {
  const keys = new Set(outputSections(d).flatMap((s) => s.fields.flatMap(keysOf)));
  const data = Object.fromEntries(Object.entries(d.data).filter(([k, v]) => keys.has(k) && v.trim()).map(([k, v]) => [k, v.trim()]));
  data["status"] ||= "Drafting";
  return {
    type: d.type,
    data,
    authors: data["role"] === "Only author" ? [] : d.authors.map((a) => ({ name: a.name.trim(), organisation: a.organisation.trim(), person_id: a.person_id })),
    marks: OUTPUT_TYPES[d.type].marked ? d.marks : {},
  };
}

/**
 * Whether the entry is flagged for similarity after this save. Once flagged, the number alone
 * can't clear it: the file and the report must both be new.
 */
export function similarityAfter(data: Record<string, string>, flagged: { final_file?: string; report_file?: string } | null, max: number) {
  const files = { final_file: data["final_file"] ?? "", report_file: data["report_file"] ?? "" };
  if (data["similarity"] && Number(data["similarity"]) > max) return { high: true, flagged: files };
  if (!flagged) return { high: false, flagged: null };
  const replaced = !!data["similarity"] && !!files.report_file && !!files.final_file && files.final_file !== flagged.final_file && files.report_file !== flagged.report_file;
  return replaced ? { high: false, flagged: null } : { high: true, flagged };
}

/** Field names for the change log. */
const ALL_LABELS = new Map<string, string>();
for (const type of Object.keys(OUTPUT_TYPES) as OutputType[])
  for (const place of Object.keys(PLACES))
    for (const status of STATUS_LIST[type]) {
      const data = { place, status, area: "Other", scopus: "Yes", has_impact: "Yes", has_fee: "Yes", kb_kind: "Other", acceptance: "Accepted in full" };
      for (const x of outputSections({ type, data }).flatMap((s) => s.fields)) for (const k of keysOf(x)) if (!ALL_LABELS.has(k)) ALL_LABELS.set(k, x.kind === "tick" ? "Declaration" : x.label);
    }
export const fieldLabel = (key: string) =>
  ALL_LABELS.get(key) ?? (key.startsWith("mark_") ? MARKS[key.slice(5) as keyof typeof MARKS]?.label : undefined) ?? key.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
/** The words for a stored choice: only `place` is stored as a short code. */
export const choiceLabel = (key: string, v: string) => (key === "place" ? (PLACES[v as keyof typeof PLACES] ?? v) : v);
