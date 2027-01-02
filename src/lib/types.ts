// Row shapes returned by the server functions (see db/migrations/001_init.sql).

export type Role = "admin" | "official" | "vertical_head" | "reporting_officer" | "research_associate" | "staff" | "hr";
/** Everyone else (Reporting Officers, Research Associates, staff) sees no projects beyond the names of their teams' own. */
export const PROJECT_ROLES: Role[] = ["admin", "official", "vertical_head"];
export const readsProjects = (r: Role | null) => !!r && PROJECT_ROLES.includes(r);

export type Vertical = {
  id: string;
  name: string;
  created_at: string;
};

export type Project = {
  id: string;
  vertical_id: string;
  name: string;
  project_head: string | null;
  team_members: string | null;
  start_date: string | null;
  end_date: string | null;
  status: string;
  progress_notes: string | null;
  physical_progress: number;
  physical_progress_not_applicable: boolean;
  milestones_completed: string | null;
  milestones_pending: string | null;
  total_cost: number;
  amount_received: number;
  /** Always the sum of the expense lines; the server works it out. */
  expenditure: number;
  amount_receivable: number;
  expected_completion: string | null;
  issues: string | null;
  other_info: string | null;
  /** With batches, always their sum; the server works it out. */
  participants: number | null;
  batches: Batch[];
  /** Department or organisation the work is done for, e.g. "O/o CDMA". */
  client_name: string | null;
  partner_vendors: PartnerVendor[];
  man_hours: ManHours[];
  travel_expenses: number;
  equipment_expenses: number;
  other_expenses: OtherExpense[];
  updated_by: string | null;
  updated_by_name: string | null;
  created_at: string;
  updated_at: string;
};

/** A document, photo or video attached to a project (file bytes are fetched from /api/files/:id). */
export type ProjectFile = {
  id: string;
  project_id: string;
  kind: "document" | "photo" | "video";
  title: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  uploaded_by_name: string | null;
  created_at: string;
};

/** One run of a training. Participants stay empty until they are known. */
export type Batch = { name: string; from: string | null; to: string | null; venue: string | null; participants: number | null };

/** An outside firm on the project: who, for what, and the value of its work order (if known). */
export type PartnerVendor = { name: string; scope: string | null; amount: number | null };

/** Time one role spent on the project, and what it cost (if known). */
export type ManHours = { role: string; hours: number; amount: number | null };

/** An expense the project names itself, e.g. "Venue hire". */
export type OtherExpense = { name: string; amount: number };

export type RecordCategory = "audit" | "report" | "mou_photo" | "event_photo" | "partner_logo" | "client_logo" | "other";
/** Pictures anyone can see, because they appear on the public /live page. */
export const isPublicRecord = (c: string | undefined) => c === "mou_photo" || c === "event_photo" || c === "partner_logo" || c === "client_logo";

/** An institute-wide file: audit, report or MoU photo (bytes come from /api/records/:id). */
export type LibraryRecord = {
  id: string;
  category: RecordCategory;
  title: string;
  record_date: string | null;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  uploaded_by_name: string | null;
  created_at: string;
};

export type ProjectInput = Omit<Project, "id" | "created_at" | "updated_at" | "updated_by" | "updated_by_name">;
