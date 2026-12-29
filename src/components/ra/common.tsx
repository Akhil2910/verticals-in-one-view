// Small parts shared by the Research Associate pages.
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Eye, Link2, Loader2, Paperclip, RefreshCw } from "lucide-react";
import { FileDrop } from "@/components/file-drop";
import { docIcon, fileSize, FileViewer } from "@/components/file-viewer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fmtDate } from "@/lib/data";
import { DOCUMENT_TYPES, MAX_FILE_MB, PHOTO_TYPES } from "@/lib/files.functions";
import { STATES, type RaFile, type TargetState, type WorkState } from "@/lib/ra";
import { uploadRaFile } from "@/lib/ra.functions";

export const selectCls = "h-9 w-full rounded-md border border-input bg-card px-2 text-sm shadow-sm";
export const card = "overflow-hidden rounded-xl border bg-card shadow-sm";

/** A labelled control with its hint and problem below. */
export function Labelled({ label, required, hint, problem, children, wide, group }: { label: React.ReactNode; required?: boolean; hint?: string | undefined; problem?: string | undefined; children: React.ReactNode; wide?: boolean; /** Holds more than one control, so it can't be a <label>. */ group?: boolean }) {
  const Tag = group ? "div" : "label";
  return (
    <Tag className={`block space-y-1 text-sm ${wide ? "sm:col-span-2" : ""}`} data-problem={problem ? "" : undefined}>
      <span className="font-medium">{label}{required && <span className="text-destructive"> *</span>}</span>
      {children}
      {problem ? <span className="block text-xs text-destructive">{problem}</span> : hint ? <span className="block text-xs text-muted-foreground">{hint}</span> : null}
    </Tag>
  );
}

const pick = (keys: string[]) => Object.fromEntries(Object.entries(DOCUMENT_TYPES).filter(([, ext]) => keys.includes(ext)));
const ACCEPT = {
  file: { allowed: DOCUMENT_TYPES, formats: "PDF, Office file or picture" },
  pdf: { allowed: pick(["pdf"]), formats: "PDF" },
  word_pdf: { allowed: pick(["pdf", "doc", "docx"]), formats: "PDF or Word" },
};
export type FileMap = Record<string, RaFile>;
export const fileMap = (files: RaFile[]): FileMap => Object.fromEntries(files.map((f) => [f.id, f]));

/** Uploads as soon as a file is chosen and hands back its id, so a long form never loses it. */
export function FileField({ id, files, kind = "file", what, onChange }: { id: string | null | undefined; files: FileMap; kind?: keyof typeof ACCEPT; what: string; onChange: (id: string | null) => void }) {
  const [fresh, setFresh] = useState<RaFile | null>(null);
  const [replacing, setReplacing] = useState(false);
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();
  const saved = id ? (fresh?.id === id ? fresh : files[id]) : undefined;

  async function upload(file: File | null) {
    if (!file) return;
    setBusy(true);
    try {
      const body = new FormData();
      body.set("file", file);
      const made = await uploadRaFile({ data: body });
      setFresh(made);
      setReplacing(false);
      onChange(made.id);
      void qc.invalidateQueries({ queryKey: ["ra"], refetchType: "none" });
    } catch (e) { toast.error((e as Error).message); }
    setBusy(false);
  }

  if (busy) return <div className="flex items-center gap-2 rounded-xl border-2 border-dashed p-4 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin text-brand" />Uploading…</div>;
  if (id && !replacing)
    return (
      <div className="flex flex-wrap items-center gap-2 rounded-xl border-2 border-dashed border-completed/50 bg-completed/5 p-3">
        <div className="min-w-0 flex-1 basis-40">{saved ? <FileLink file={saved} /> : "File uploaded"}</div>
        <Button type="button" variant="outline" size="sm" onClick={() => setReplacing(true)}><RefreshCw className="h-4 w-4" />Replace</Button>
      </div>
    );
  return (
    <div>
      <FileDrop file={null} onChange={upload} {...ACCEPT[kind]} maxMb={MAX_FILE_MB} what={what} />
      {replacing && <button type="button" className="mt-1 text-xs text-muted-foreground hover:text-foreground" onClick={() => setReplacing(false)}>Keep the current file</button>}
    </div>
  );
}

/** Proof given as a file, a link, or both. */
export function ProofField({ file, link, files, onChange }: { file: string | null; link: string; files: FileMap; onChange: (v: { file: string | null; link: string }) => void }) {
  return (
    <div className="space-y-2">
      <Input type="url" aria-label="Link" placeholder="Paste a link, https://…" value={link} onChange={(e) => onChange({ file, link: e.target.value })} />
      <FileField id={file} files={files} what="file" onChange={(id) => onChange({ file: id, link })} />
    </div>
  );
}

/** Opens a saved file in the app's viewer. */
export function FileLink({ file }: { file: RaFile }) {
  const [open, setOpen] = useState(false);
  const { Icon } = docIcon(file);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="inline-flex max-w-full items-center gap-1.5 text-left font-medium text-brand hover:underline">
        {PHOTO_TYPES[file.mime_type] ? <Eye className="h-4 w-4 shrink-0" /> : <Icon className="h-4 w-4 shrink-0" />}<span className="truncate">{file.file_name}</span>
      </button>
      <FileViewer file={open ? { title: file.file_name, file_name: file.file_name, mime_type: file.mime_type, note: `${fileSize(file.size_bytes)} · ${fmtDate(file.created_at)}`, src: `/api/ra-files/${file.id}` } : null} onClose={() => setOpen(false)} />
    </>
  );
}

export const OutLink = ({ href }: { href: string }) => <a href={href} target="_blank" rel="noreferrer" className="inline-flex max-w-full items-center gap-1.5 text-brand hover:underline"><Link2 className="h-4 w-4 shrink-0" /><span className="truncate">{href}</span></a>;

export function Proof({ file, link, files }: { file: string | null | undefined; link: string | null | undefined; files: FileMap }) {
  const f = file ? files[file] : undefined;
  if (!f && !link) return <Tag tone="plain">Self-declared</Tag>;
  return <span className="flex min-w-0 flex-col items-start gap-1">{f ? <FileLink file={f} /> : file ? <span className="inline-flex items-center gap-1.5"><Paperclip className="h-4 w-4" />File</span> : null}{link && <OutLink href={link} />}</span>;
}

const TONES = {
  red: "bg-destructive/10 text-destructive ring-destructive/30",
  amber: "bg-amber-100 text-amber-900 ring-amber-400",
  green: "bg-completed/10 text-foreground ring-completed/35",
  blue: "bg-ongoing/10 text-foreground ring-ongoing/30",
  plain: "bg-muted text-muted-foreground ring-border",
};
export type Tone = keyof typeof TONES;
export const Tag = ({ tone, children }: { tone: Tone; children: React.ReactNode }) => <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${TONES[tone]}`}>{children}</span>;

const STATE_TONE: Record<WorkState, Tone> = { none: "red", free: "amber", busy: "green", leave: "plain" };
export const StateTag = ({ state }: { state: WorkState | null }) => (state ? <Tag tone={STATE_TONE[state]}>{STATES[state]}</Tag> : <Tag tone="plain">Not counted</Tag>);

const TARGET: Record<TargetState, [string, Tone]> = { met: ["Met", "green"], not_yet: ["Not yet", "blue"], flagged: ["Not met", "red"], na: ["Not counted", "plain"] };
export const TargetTag = ({ state }: { state: TargetState }) => <Tag tone={TARGET[state][1]}>{TARGET[state][0]}</Tag>;
export const targetWord = (state: TargetState) => TARGET[state][0];

export const Empty = ({ children }: { children: React.ReactNode }) => <p className="px-5 py-6 text-center text-sm text-muted-foreground">{children}</p>;
export const NoRecord = () => <p className="rounded-xl border bg-card px-5 py-8 text-center text-sm">Your login is not linked to a Research Associate record yet. Contact the IT admin.</p>;
