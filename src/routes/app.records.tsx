import { createFileRoute, redirect } from "@tanstack/react-router";
import { queryOptions, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Download, Loader2, MonitorPlay, Trash2, UploadCloud } from "lucide-react";
import { docIcon, fileSize } from "@/components/project-attachments";
import { PageHeader } from "@/components/projects";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { fmtDate } from "@/lib/data";
import { DOCUMENT_TYPES, MAX_FILE_MB, PHOTO_TYPES } from "@/lib/files.functions";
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
                      <Row r={r} canEdit={canEdit} onDelete={() => remove(r)} compact />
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
                        <Row r={r} canEdit={canEdit} onDelete={() => remove(r)} />
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </section>
        );
      })}

      <Dialog open={!!viewing} onOpenChange={(o) => !o && setViewing(null)}>
        <DialogContent className="max-w-4xl">
          {viewing && (
            <>
              <DialogTitle className="font-serif">{viewing.title}</DialogTitle>
              <img src={`/api/records/${viewing.id}`} alt={viewing.title} className="max-h-[70vh] w-full rounded-md bg-muted object-contain" />
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Row({ r, canEdit, onDelete, compact }: { r: LibraryRecord; canEdit: boolean; onDelete: () => void; compact?: boolean }) {
  return (
    <div className={`flex min-w-0 flex-1 items-start gap-1 py-2 ${compact ? "px-2.5" : ""}`}>
      <div className="min-w-0 flex-1">
        <div className={`font-medium ${compact ? "line-clamp-2 text-xs" : "truncate text-sm"}`} title={r.title}>{r.title}</div>
        <div className="truncate text-[11px] text-muted-foreground">
          {fmtDate(r.record_date ?? r.created_at)}{!compact && ` · ${r.file_name} · ${fileSize(r.size_bytes)} · ${r.uploaded_by_name ?? "—"}`}
        </div>
      </div>
      <a href={`/api/records/${r.id}?download`} title="Download" aria-label={`Download ${r.title}`} className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"><Download className="h-3.5 w-3.5" /></a>
      {canEdit && <button type="button" onClick={onDelete} title="Delete" aria-label={`Delete ${r.title}`} className="rounded p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"><Trash2 className="h-3.5 w-3.5" /></button>}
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
  const [busy, setBusy] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const photo = isPublicRecord(category);
  const logo = category === "partner_logo" || category === "client_logo";

  const dateLabel = category === "mou_photo" ? "Date signed" : category === "event_photo" ? "Date of the event" : "Date of the document";

  async function upload(e: React.FormEvent) {
    e.preventDefault();
    const fd = new FormData(form.current!);
    const file = fd.get("file") as File;
    const max = photo ? MAX_LIVE_PHOTO_MB : MAX_FILE_MB;
    if (file.size > max * 1024 * 1024) { toast.error(`${photo ? "Pictures for the live page" : "Files"} can be at most ${max} MB.`); return; }
    setBusy(true);
    try {
      await uploadRecord({ data: fd });
      toast.success(`Uploaded “${title.trim()}”`);
      setTitle("");
      form.current?.reset();
      onDone();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form ref={form} onSubmit={upload} className="space-y-4 rounded-xl border bg-card p-5 shadow-sm">
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="What are you uploading?">
        {CATEGORIES.map((c) => (
          <label key={c.key} className={`cursor-pointer rounded-md border px-3 py-1.5 text-sm font-medium transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring ${category === c.key ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:text-foreground"}`}>
            <input type="radio" name="category" value={c.key} checked={category === c.key} onChange={() => setCategory(c.key)} className="sr-only" />{c.one}
          </label>
        ))}
      </div>
      <div className="grid gap-3 md:grid-cols-[minmax(0,2fr)_10rem_minmax(0,2fr)_auto]">
        <Input name="title" required maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={PLACEHOLDER[category] ?? "Name, e.g. Internal audit 2025-26"} aria-label={logo ? "Name of the organisation" : "Name of the file"} />
        <Input name="record_date" type="date" disabled={logo} aria-label={dateLabel} title={dateLabel} />
        <Input
          key={photo ? "photo" : "file"}
          name="file"
          type="file"
          required
          accept={Object.keys(photo ? PHOTO_TYPES : { ...DOCUMENT_TYPES, ".zip": "" }).join(",")}
          aria-label="File"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f && !title.trim()) setTitle(f.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim());
          }}
        />
        <Button disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <UploadCloud className="h-4 w-4" />}Upload</Button>
      </div>
      <p className="text-xs text-muted-foreground">
        {photo
          ? `JPG, PNG, WebP or GIF, up to ${MAX_LIVE_PHOTO_MB} MB. ${logo ? "The logo and the organisation's name" : "The photo, its name and date"} will be visible to everyone on the live presentation.`
          : `PDF, Word, Excel, PowerPoint, CSV, text, ZIP or an image, up to ${MAX_FILE_MB} MB. Visible to admins and officials only.`}
      </p>
    </form>
  );
}
