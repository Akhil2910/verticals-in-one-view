import { createFileRoute, redirect } from "@tanstack/react-router";
import { queryOptions, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Download, Eye, Loader2, MonitorPlay, Trash2, UploadCloud } from "lucide-react";
import { FileDrop, nameFor } from "@/components/file-drop";
import { docIcon, fileSize, FileViewer } from "@/components/file-viewer";
import { PhotoBatch } from "@/components/photo-batch";
import { PageHeader } from "@/components/projects";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fmtDate } from "@/lib/data";
import { DOCUMENT_TYPES, MAX_FILE_MB } from "@/lib/files.functions";
import { previewKind } from "@/lib/preview";
import { deleteRecord, listRecords, MAX_LIVE_PHOTO_MB, uploadRecord } from "@/lib/records.functions";
import { isPublicRecord, type LibraryRecord, type RecordCategory } from "@/lib/types";

const recordsQuery = queryOptions({ queryKey: ["records"], queryFn: () => listRecords() });

const CATEGORIES: { key: RecordCategory; label: string; one: string; hint: string }[] = [
  { key: "audit", label: "Audits", one: "Audit", hint: "Audit reports, replies and compliance notes." },
  { key: "report", label: "Reports", one: "Report", hint: "Annual, quarterly and other institute reports." },
  { key: "mou_photo", label: "MoU photos", one: "MoU photo", hint: "Shown to everyone on the live presentation." },
  { key: "event_photo", label: "Event photos", one: "Event photo", hint: "Workshops, trainings and visits. Shown to everyone on the live presentation." },
  { key: "partner_logo", label: "Partner logos", one: "Partner logo", hint: "Added to “Our partners” on the live presentation." },
  { key: "client_logo", label: "Client logos", one: "Client logo", hint: "Added to “Our clients” on the live presentation." },
  { key: "other", label: "Other documents", one: "Other", hint: "MoU agreements, circulars, orders and anything else." },
];

const details = (r: LibraryRecord) => `${fmtDate(r.record_date ?? r.created_at)} · ${r.file_name} · ${fileSize(r.size_bytes)} · ${r.uploaded_by_name ?? "—"}`;

export const Route = createFileRoute("/app/records")({
  head: () => ({ meta: [{ title: "Audits & reports · Program Monitoring Center" }] }),
  beforeLoad: ({ context }) => {
    if (context.me.role === "vertical_head") throw redirect({ to: "/app/vertical" });
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(recordsQuery),
  component: Records,
});

function Records() {
  const { me } = Route.useRouteContext();
  const { data: records } = useSuspenseQuery(recordsQuery);
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: ["records"] });
  const canEdit = me.role === "admin";
  const [viewing, setViewing] = useState<LibraryRecord | null>(null);

  async function remove(r: LibraryRecord) {
    if (!confirm(`Delete "${r.title}" permanently?`)) return;
    try {
      await deleteRecord({ data: { id: r.id } });
      toast.success("Deleted");
      refresh();
    } catch (e) { toast.error((e as Error).message); }
  }

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Institute" title="Audits & reports" description="Institute-wide files that do not belong to a single project.">
        <Button asChild variant="outline" className="h-9"><a href="/live" target="_blank" rel="noreferrer"><MonitorPlay className="h-4 w-4" />Live presentation</a></Button>
      </PageHeader>
      {canEdit && <Upload onDone={refresh} />}
      {CATEGORIES.map((c) => {
        const list = records.filter((r) => r.category === c.key);
        const pictures = list.filter((r) => r.mime_type.startsWith("image/"));
        const files = list.filter((r) => !r.mime_type.startsWith("image/"));
        return (
          <section key={c.key} className="overflow-hidden rounded-xl border bg-card shadow-sm">
            <header className="flex flex-wrap items-baseline gap-x-3 border-b bg-muted/40 px-5 py-3">
              <h2 className="font-serif text-base font-semibold">{c.label} <span className="font-sans text-sm font-normal text-muted-foreground">({list.length})</span></h2>
              <p className="text-xs text-muted-foreground">{c.hint}</p>
            </header>
            <div className="space-y-3 p-5">
              {list.length === 0 && <p className="text-sm text-muted-foreground">Nothing uploaded yet.</p>}
              {pictures.length > 0 && (
                <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
                  {pictures.map((r) => (
                    <li key={r.id} className="lift group overflow-hidden rounded-lg border bg-card">
                      <button type="button" onClick={() => setViewing(r)} className="block aspect-[4/3] w-full overflow-hidden bg-muted" aria-label={`View ${r.title}`}>
                        <img src={`/api/records/${r.id}`} alt={r.title} loading="lazy" className="h-full w-full object-cover transition duration-300 group-hover:scale-105" />
                      </button>
                      <Row r={r} canEdit={canEdit} onDelete={() => remove(r)} onView={() => setViewing(r)} compact />
                    </li>
                  ))}
                </ul>
              )}
              {files.length > 0 && (
                <ul className="divide-y rounded-lg border">
                  {files.map((r) => {
                    const { Icon, cls } = docIcon(r);
                    return (
                      <li key={r.id} className="flex items-center gap-3 px-3 transition-colors hover:bg-accent">
                        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${cls}`}><Icon className="h-4.5 w-4.5" /></span>
                        <Row r={r} canEdit={canEdit} onDelete={() => remove(r)} onView={previewKind(r) ? () => setViewing(r) : undefined} />
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </section>
        );
      })}

      <FileViewer file={viewing && { ...viewing, note: details(viewing), src: `/api/records/${viewing.id}` }} onClose={() => setViewing(null)} />
    </div>
  );
}

function Row({ r, canEdit, onDelete, onView, compact }: { r: LibraryRecord; canEdit: boolean; onDelete: () => void; /** Left out where the file can only be downloaded. */ onView: (() => void) | undefined; compact?: boolean }) {
  return (
    <div className={`flex min-w-0 flex-1 gap-x-2 py-2 ${compact ? "flex-col px-2.5" : "flex-wrap items-center"}`}>
      <div className={compact ? "min-w-0" : "min-w-0 flex-1 basis-40"}>
        <div className={`font-medium ${compact ? "line-clamp-2 text-xs" : "truncate text-sm"}`} title={r.title}>{onView && !compact ? <button type="button" onClick={onView} className="max-w-full truncate text-left hover:text-brand hover:underline">{r.title}</button> : r.title}</div>
        <div className="truncate text-[11px] text-muted-foreground">
          {compact ? fmtDate(r.record_date ?? r.created_at) : details(r)}
        </div>
      </div>
      <div className="flex shrink-0 items-center">
      {onView && (compact
        ? <button type="button" onClick={onView} title="View" aria-label={`View ${r.title}`} className="rounded p-1.5 text-brand transition hover:bg-accent"><Eye className="h-3.5 w-3.5" /></button>
        : <Button type="button" variant="outline" size="sm" onClick={onView} aria-label={`View ${r.title}`} className="mr-1 h-8"><Eye className="h-4 w-4" />View</Button>)}
      <a href={`/api/records/${r.id}?download`} title="Download" aria-label={`Download ${r.title}`} className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"><Download className="h-3.5 w-3.5" /></a>
      {canEdit && <button type="button" onClick={onDelete} title="Delete" aria-label={`Delete ${r.title}`} className="rounded p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"><Trash2 className="h-3.5 w-3.5" /></button>}
      </div>
    </div>
  );
}

const PLACEHOLDER: Partial<Record<RecordCategory, string>> = {
  mou_photo: "e.g. MoU signing with UN-Habitat",
  event_photo: "e.g. Training for Ward Officers, Batch 5",
  partner_logo: "Partner's name, as it should appear",
  client_logo: "Client's name, as it should appear",
};

function Upload({ onDone }: { onDone: () => void }) {
  const [category, setCategory] = useState<RecordCategory>("audit");
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const photo = isPublicRecord(category);
  const logo = category === "partner_logo" || category === "client_logo";
  const dateLabel = category === "mou_photo" ? "Date signed" : category === "event_photo" ? "Date of the event" : "Date of the document";

  const send = (f: File, name: string) => {
    const fd = new FormData();
    fd.append("category", category);
    fd.append("title", name);
    if (!logo) fd.append("record_date", date);
    fd.append("file", f);
    return uploadRecord({ data: fd });
  };

  async function upload(e: React.FormEvent) {
    e.preventDefault();
    if (!file) { toast.error("Choose a file first."); return; }
    setBusy(true);
    try {
      await send(file, title.trim());
      toast.success(`Uploaded “${title.trim()}”`);
      setTitle("");
      setDate("");
      setFile(null);
      onDone();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4 rounded-xl border bg-card p-5 shadow-sm">
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="What are you uploading?">
        {CATEGORIES.map((c) => (
          <label key={c.key} className={`cursor-pointer rounded-md border px-3 py-1.5 text-sm font-medium transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring ${category === c.key ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:text-foreground"}`}>
            <input type="radio" name="category" value={c.key} checked={category === c.key} disabled={busy} onChange={() => { setCategory(c.key); if (isPublicRecord(c.key) !== photo) setFile(null); }} className="sr-only" />{isPublicRecord(c.key) ? c.label : c.one}
          </label>
        ))}
      </div>
      {photo ? (
        <PhotoBatch key={logo ? "logo" : "photo"} what={logo ? "logo" : "photo"} maxMb={MAX_LIVE_PHOTO_MB} namePlaceholder={PLACEHOLDER[category]!} oneCaption={!logo} upload={send} onDone={(all) => { if (all) setDate(""); onDone(); }} onBusy={setBusy}>
          {!logo && <label className="mr-auto flex items-center gap-2 text-sm">{dateLabel}<Input type="date" value={date} disabled={busy} onChange={(e) => setDate(e.target.value)} className="w-40" /></label>}
        </PhotoBatch>
      ) : (
        <form onSubmit={upload} className="space-y-4">
          <FileDrop
            file={file}
            onChange={(f) => { if (f) setTitle(nameFor(title, file, f)); setFile(f); }}
            what="document"
            allowed={DOCUMENT_TYPES}
            formats="PDF, Word, Excel, PowerPoint, CSV, text, ZIP or an image"
            maxMb={MAX_FILE_MB}
          />
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_10rem_auto]">
            <Input required maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Name, e.g. Internal audit 2025-26" aria-label="Name of the file" />
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-label={dateLabel} title={dateLabel} />
            <Button disabled={busy || !file}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <UploadCloud className="h-4 w-4" />}{busy ? "Uploading…" : "Upload"}</Button>
          </div>
        </form>
      )}
      <p className="text-xs text-muted-foreground">
        {photo
          ? `${logo ? "The logos and the organisations' names" : "The photos, their names and date"} will be visible to everyone on the live presentation.`
          : "Visible to admins and officials only."}
      </p>
    </div>
  );
}
