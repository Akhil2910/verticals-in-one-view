import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Camera, Check, CircleAlert, Download, Eye, FileText, Loader2, Paperclip, Pencil, Trash2, UploadCloud, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FileDrop, nameFor } from "@/components/file-drop";
import { docIcon, fileSize, FileViewer } from "@/components/file-viewer";
import { PhotoBatch } from "@/components/photo-batch";
import { deleteProjectFile, DOCUMENT_TYPES, listProjectFiles, MAX_FILE_MB, renameProjectFile, uploadProjectFile } from "@/lib/files.functions";
import { fmtDate, missingFiles } from "@/lib/data";
import { previewKind } from "@/lib/preview";
import type { ProjectFile } from "@/lib/types";

const fileUrl = (f: ProjectFile, download = false) => `/api/files/${f.id}${download ? "?download" : ""}`;
const details = (f: ProjectFile) => `${f.file_name} · ${fileSize(f.size_bytes)} · ${f.uploaded_by_name ?? "—"} · ${fmtDate(f.created_at)}`;

/** Documents and photos of one project. Uploading, renaming and deleting appear only when `canEdit`. */
export function ProjectAttachments({ projectId, canEdit }: { projectId: string; canEdit: boolean }) {
  const key = ["project-files", projectId];
  const files = useQuery({ queryKey: key, queryFn: () => listProjectFiles({ data: { projectId } }) });
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: key });
  const photos = files.data?.filter((f) => f.kind === "photo") ?? [];
  const docs = files.data?.filter((f) => f.kind === "document") ?? [];
  // Images saved under Documents (scanned letters, certificates) are shown as pictures too.
  const scans = docs.filter((f) => f.mime_type.startsWith("image/"));
  const others = docs.filter((f) => !f.mime_type.startsWith("image/"));
  const missing = files.data ? missingFiles(docs.length, photos.length) : null;
  const [viewing, setViewing] = useState<ProjectFile | null>(null);

  return (
    <section id="files" className="scroll-mt-20 overflow-hidden rounded-xl border bg-card shadow-sm">
      <header className="flex flex-wrap items-center gap-3 border-b bg-muted/40 px-5 py-3">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary"><Paperclip className="h-4 w-4" /></span>
        <div className="flex-1">
          <h2 className="font-serif text-base font-semibold">Documents &amp; photos</h2>
          <p className="text-xs text-muted-foreground">
            {files.isLoading ? "Loading…" : `${docs.length} document${docs.length === 1 ? "" : "s"} · ${photos.length} photo${photos.length === 1 ? "" : "s"}`}
          </p>
        </div>
      </header>

      {canEdit && missing && (
        <p className="flex items-center gap-2 border-b bg-accent px-5 py-2.5 text-sm text-accent-foreground">
          <CircleAlert className="h-4 w-4 shrink-0" />Required: upload {missing}. Changes to this project can be saved only after that.
        </p>
      )}
      {canEdit && <UploadBox projectId={projectId} onDone={refresh} />}

      <div className="space-y-6 p-5">
        <div>
          <h3 className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.15em] text-brand"><Camera className="h-3.5 w-3.5" />Photos</h3>
          {photos.length === 0 ? (
            <Empty text={canEdit ? "No photos yet. Add site, event or inauguration photos above." : "No photos uploaded."} />
          ) : (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {photos.map((f) => <ImageCard key={f.id} f={f} canEdit={canEdit} onChange={refresh} onView={() => setViewing(f)} />)}
            </ul>
          )}
        </div>

        <div>
          <h3 className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.15em] text-brand"><FileText className="h-3.5 w-3.5" />Documents</h3>
          {docs.length === 0 ? (
            <Empty text={canEdit ? "No documents yet. Add work orders, sanction letters, reports or certificates above." : "No documents uploaded."} />
          ) : (
            <div className="space-y-3">
            {scans.length > 0 && (
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {scans.map((f) => <ImageCard key={f.id} f={f} canEdit={canEdit} onChange={refresh} onView={() => setViewing(f)} />)}
              </ul>
            )}
            {others.length > 0 && <ul className="divide-y rounded-lg border">
              {others.map((f) => {
                const view = previewKind(f) ? () => setViewing(f) : undefined;
                const { Icon, cls } = docIcon(f);
                return (
                  <li key={f.id} className="flex items-center gap-3 px-3 py-2.5 transition-colors hover:bg-accent">
                    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${cls}`}><Icon className="h-4.5 w-4.5" /></span>
                    <div className="min-w-0 flex-1"><FileMeta f={f} canEdit={canEdit} onChange={refresh} onView={view} /></div>
                  </li>
                );
              })}
            </ul>}
            </div>
          )}
        </div>
      </div>

      <FileViewer file={viewing && { ...viewing, note: details(viewing), src: fileUrl(viewing) }} onClose={() => setViewing(null)} />
    </section>
  );
}

/** An uploaded image shown as a picture; clicking it opens the full view. */
function ImageCard({ f, canEdit, onChange, onView }: { f: ProjectFile; canEdit: boolean; onChange: () => void; onView: () => void }) {
  return (
    <li className="lift group overflow-hidden rounded-lg border bg-card">
      <button type="button" onClick={onView} className="block aspect-[4/3] w-full overflow-hidden bg-muted" aria-label={`View ${f.title}`}>
        <img src={fileUrl(f)} alt={f.title} loading="lazy" className="h-full w-full object-cover transition duration-300 group-hover:scale-105" />
      </button>
      <FileMeta f={f} canEdit={canEdit} onChange={onChange} onView={onView} compact />
    </li>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="rounded-lg border border-dashed px-4 py-5 text-center text-sm text-muted-foreground">{text}</p>;
}

/** Name (editable in place), file details and actions for one uploaded file. */
function FileMeta({ f, canEdit, onChange, onView, compact }: { f: ProjectFile; canEdit: boolean; onChange: () => void; /** Left out where the file can only be downloaded. */ onView: (() => void) | undefined; compact?: boolean }) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(f.title);

  async function save() {
    try {
      await renameProjectFile({ data: { id: f.id, title } });
      setEditing(false);
      onChange();
    } catch (e) { toast.error((e as Error).message); }
  }
  async function remove() {
    if (!confirm(`Delete "${f.title}"?`)) return;
    try {
      await deleteProjectFile({ data: { id: f.id } });
      toast.success("Deleted");
      onChange();
    } catch (e) { toast.error((e as Error).message); }
  }

  const actions = (
    <div className="flex shrink-0 items-center">
      {onView && (compact
        ? <button type="button" onClick={onView} title="View" aria-label={`View ${f.title}`} className="rounded p-1.5 text-brand transition hover:bg-accent"><Eye className="h-3.5 w-3.5" /></button>
        : <Button type="button" variant="outline" size="sm" onClick={onView} aria-label={`View ${f.title}`} className="mr-1 h-8"><Eye className="h-4 w-4" />View</Button>)}
      <a href={fileUrl(f, true)} title="Download" aria-label={`Download ${f.title}`} className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"><Download className="h-3.5 w-3.5" /></a>
      {canEdit && !editing && <button type="button" onClick={() => setEditing(true)} title="Rename" aria-label={`Rename ${f.title}`} className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"><Pencil className="h-3.5 w-3.5" /></button>}
      {canEdit && <button type="button" onClick={remove} title="Delete" aria-label={`Delete ${f.title}`} className="rounded p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"><Trash2 className="h-3.5 w-3.5" /></button>}
    </div>
  );

  return (
    <div className={`flex gap-x-2 ${compact ? "flex-col px-2.5 py-2" : "flex-wrap items-center"}`}>
      <div className={compact ? "min-w-0" : "min-w-0 flex-1 basis-40"}>
        {editing ? (
          <form onSubmit={(e) => { e.preventDefault(); save(); }} className="flex items-center gap-1">
            <Input autoFocus required maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} className="h-7 text-sm" />
            <button className="rounded p-1 text-success hover:bg-muted" aria-label="Save name"><Check className="h-4 w-4" /></button>
            <button type="button" onClick={() => { setTitle(f.title); setEditing(false); }} className="rounded p-1 text-muted-foreground hover:bg-muted" aria-label="Cancel"><X className="h-4 w-4" /></button>
          </form>
        ) : (
          <div className={`font-medium ${compact ? "line-clamp-2 text-xs" : "truncate text-sm"}`} title={f.title}>{onView && !compact ? <button type="button" onClick={onView} className="max-w-full truncate text-left hover:text-brand hover:underline">{f.title}</button> : f.title}</div>
        )}
        <div className="truncate text-[11px] text-muted-foreground">
          {compact ? `${fmtDate(f.created_at)}` : details(f)}
        </div>
      </div>
      {actions}
    </div>
  );
}

function UploadBox({ projectId, onDone }: { projectId: string; onDone: () => void }) {
  const [kind, setKind] = useState<"document" | "photo">("document");
  const [title, setTitle] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  const send = (f: File, name: string) => {
    const fd = new FormData();
    fd.append("projectId", projectId);
    fd.append("kind", kind);
    fd.append("title", name);
    fd.append("file", f);
    return uploadProjectFile({ data: fd });
  };

  async function upload(e: React.FormEvent) {
    e.preventDefault();
    if (!file) { toast.error("Choose a file first."); return; }
    setBusy(true);
    try {
      await send(file, title.trim());
      toast.success(`Uploaded “${title.trim()}”`);
      setTitle("");
      setFile(null);
      onDone();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3 border-b bg-muted/10 p-5">
      <div className="inline-flex rounded-lg border bg-card p-0.5 text-sm shadow-sm" role="radiogroup" aria-label="What are you uploading?">
        {(["document", "photo"] as const).map((k) => (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={kind === k}
            disabled={busy}
            onClick={() => { setKind(k); setFile(null); }}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition ${kind === k ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
          >
            {k === "document" ? <FileText className="h-4 w-4" /> : <Camera className="h-4 w-4" />}
            {k === "document" ? "Document" : "Photos"}
          </button>
        ))}
      </div>
      {kind === "photo" ? (
        <PhotoBatch what="photo" maxMb={MAX_FILE_MB} namePlaceholder="Caption, e.g. Batch-II group photo" oneCaption upload={send} onDone={onDone} onBusy={setBusy} />
      ) : (
        <form onSubmit={upload} className="space-y-3">
          <FileDrop
            file={file}
            onChange={(f) => { if (f) setTitle(nameFor(title, file, f)); setFile(f); }}
            what="document"
            allowed={DOCUMENT_TYPES}
            formats="PDF, Word, Excel, PowerPoint, CSV, text, ZIP or an image"
            maxMb={MAX_FILE_MB}
          />
          <div className="flex flex-wrap items-center gap-2">
            <Input
              required
              maxLength={200}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Name, e.g. Work order, Completion certificate"
              className="min-w-56 flex-1"
              aria-label="Name of the file"
            />
            <Button disabled={busy || !file}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <UploadCloud className="h-4 w-4" />}{busy ? "Uploading…" : "Upload"}</Button>
          </div>
        </form>
      )}
    </div>
  );
}
