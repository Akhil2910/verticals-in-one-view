// Uploading several files in one go. Each is sent on its own, so the size limit is per file
// and one failure does not affect the rest: whatever fails stays in the list to be tried again.
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Eye, Loader2, UploadCloud, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { addFiles, captionAll, type Waiting } from "@/lib/file-batch";
import { DOCUMENT_TYPES, PHOTO_TYPES, VIDEO_TYPES } from "@/lib/files.functions";
import { previewKind } from "@/lib/preview";
import { docIcon, fileSize, FileViewer } from "./file-viewer";
import { FilesDrop } from "./file-drop";

const PICTURES = { allowed: PHOTO_TYPES, formats: "JPG, PNG, WebP or GIF" };
const KINDS = {
  document: { allowed: DOCUMENT_TYPES, formats: "PDF, Word, Excel, PowerPoint, CSV, text, ZIP or an image" },
  photo: PICTURES,
  logo: PICTURES,
  video: { allowed: VIDEO_TYPES, formats: "MP4, MOV or WebM" },
};

export function FileBatch({ what, maxMb, namePlaceholder, upload, onDone, onBusy, children }: {
  what: keyof typeof KINDS;
  maxMb: number;
  namePlaceholder: string;
  /** Sends one file; throws if it could not be saved. */
  upload: (file: File, title: string) => Promise<unknown>;
  /** Called after a round in which at least one was saved; `all` when none are left to retry. */
  onDone: (all: boolean) => void;
  onBusy: (busy: boolean) => void;
  /** Further fields that go with every file. */
  children?: React.ReactNode;
}) {
  const [files, setFiles] = useState<Waiting[]>([]);
  const [caption, setCaption] = useState("");
  const [at, setAt] = useState<number | null>(null);
  const [total, setTotal] = useState(0);
  const [viewing, setViewing] = useState<File | null>(null);
  const busy = at !== null;
  const pictures = KINDS[what] === PICTURES;
  // Only photos share a caption: documents, videos and logos each need their own name.
  const oneCaption = what === "photo";
  const count = (n: number) => `${n} ${what}${n === 1 ? "" : "s"}`;
  const patch = (id: string, p: Partial<Waiting>) => setFiles((list) => list.map((x) => (x.id === id ? { ...x, ...p } : x)));

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (busy || !files.length) return;
    onBusy(true);
    setTotal(files.length);
    let failed = 0;
    for (const [i, p] of files.entries()) {
      setAt(i);
      try {
        await upload(p.file, p.title.trim());
        setFiles((list) => list.filter((x) => x.id !== p.id));
      } catch (err) {
        failed++;
        patch(p.id, { problem: (err as Error).message });
      }
    }
    const saved = files.length - failed;
    setAt(null);
    onBusy(false);
    if (!failed) setCaption("");
    if (failed) toast.error(`${count(failed)} could not be uploaded`, { description: `${saved ? `${count(saved)} uploaded. ` : ""}The rest are still in the list, so you can try again.` });
    else toast.success(`Uploaded ${count(saved)}`);
    if (saved) onDone(!failed);
  }

  return (
    <form onSubmit={send} className="space-y-3">
      <FilesDrop {...KINDS[what]} what={what} maxMb={maxMb} more={files.length > 0} disabled={busy} onAdd={(added) => setFiles((list) => addFiles(list, added, oneCaption ? caption : ""))} />
      {files.length > 0 && (
        <>
          {oneCaption && files.length > 1 && (
            <Input maxLength={200} value={caption} disabled={busy} onChange={(e) => { setCaption(e.target.value); setFiles((list) => captionAll(list, e.target.value)); }} placeholder="One caption for all (optional)" aria-label="One caption for all the photos" />
          )}
          <ul className={pictures ? "grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4" : "space-y-2"}>
            {files.map((p) => {
              const info = { file_name: p.file.name, mime_type: p.file.type };
              const { Icon, cls } = docIcon(info);
              const remove = !busy && <button type="button" onClick={() => setFiles((list) => list.filter((x) => x.id !== p.id))} title="Remove" aria-label={`Remove ${p.file.name}`} className={`rounded-full border bg-card p-1 text-muted-foreground transition hover:text-destructive ${pictures ? "absolute right-1.5 top-1.5 shadow" : ""}`}><X className="h-3.5 w-3.5" /></button>;
              const name = (
                <div className={`min-w-0 space-y-1 ${pictures ? "p-2" : "flex-1 basis-48"}`}>
                  <Input required pattern=".*\S.*" title="Give it a name" maxLength={200} value={p.title} disabled={busy} onChange={(e) => patch(p.id, { title: e.target.value, own: true })} placeholder={namePlaceholder} aria-label={`Name of ${p.file.name}`} className={pictures ? "h-8 text-xs" : "h-9"} />
                  <p className="truncate text-[0.6875rem] text-muted-foreground" title={p.file.name}>{fileSize(p.file.size)} · {p.file.name}</p>
                  {p.problem && <p className="text-xs text-destructive">{p.problem}</p>}
                </div>
              );
              return pictures ? (
                <li key={p.id} className={`relative overflow-hidden rounded-lg border bg-card ${p.problem ? "border-destructive" : ""}`}>
                  <button type="button" onClick={() => setViewing(p.file)} className="block aspect-[4/3] w-full bg-muted" aria-label={`View ${p.file.name}`}><Picture file={p.file} /></button>
                  {remove}
                  {name}
                </li>
              ) : (
                <li key={p.id} className={`flex items-center gap-3 rounded-lg border bg-card p-2.5 ${p.problem ? "border-destructive" : ""}`}>
                  <span className={`hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg sm:flex ${cls}`}><Icon className="h-4.5 w-4.5" /></span>
                  {name}
                  {previewKind(info) && <Button type="button" variant="outline" size="sm" onClick={() => setViewing(p.file)} aria-label={`View ${p.file.name}`}><Eye className="h-4 w-4" /><span className="hidden sm:inline">View</span></Button>}
                  {remove}
                </li>
              );
            })}
          </ul>
          <div className="flex flex-wrap items-center justify-end gap-2">
            {children}
            {!busy && files.length > 1 && <Button type="button" variant="ghost" onClick={() => { setFiles([]); setCaption(""); }}>Remove all</Button>}
            <Button disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <UploadCloud className="h-4 w-4" />}{busy ? `Uploading ${at + 1} of ${total}…` : `Upload ${count(files.length)}`}</Button>
          </div>
        </>
      )}
      <FileViewer file={viewing && { file_name: viewing.name, mime_type: viewing.type, title: viewing.name, note: `${fileSize(viewing.size)} · not uploaded yet`, src: viewing }} onClose={() => setViewing(null)} />
    </form>
  );
}

function Picture({ file }: { file: File }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  return url ? <img src={url} alt="" className="h-full w-full object-cover" /> : null;
}
