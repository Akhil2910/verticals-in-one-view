// Uploading several pictures in one go. Each is sent on its own, so the size limit is per picture
// and one failure does not affect the rest: whatever fails stays in the list to be tried again.
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Loader2, UploadCloud, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { addPhotos, captionAll, type Photo } from "@/lib/photo-batch";
import { fileSize, FileViewer } from "./file-viewer";
import { PhotoDrop } from "./file-drop";

export function PhotoBatch({ what, maxMb, namePlaceholder, oneCaption, upload, onDone, onBusy, children }: {
  what: "photo" | "logo";
  maxMb: number;
  namePlaceholder: string;
  /** Offer one caption for all of them. Logos each need their own name. */
  oneCaption: boolean;
  /** Sends one picture; throws if it could not be saved. */
  upload: (file: File, title: string) => Promise<unknown>;
  /** Called after a round in which at least one was saved; `all` when none are left to retry. */
  onDone: (all: boolean) => void;
  onBusy: (busy: boolean) => void;
  /** Further fields that go with every picture. */
  children?: React.ReactNode;
}) {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [caption, setCaption] = useState("");
  const [at, setAt] = useState<number | null>(null);
  const [total, setTotal] = useState(0);
  const [viewing, setViewing] = useState<File | null>(null);
  const busy = at !== null;
  const count = (n: number) => `${n} ${what}${n === 1 ? "" : "s"}`;
  const patch = (id: string, p: Partial<Photo>) => setPhotos((list) => list.map((x) => (x.id === id ? { ...x, ...p } : x)));

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (busy || !photos.length) return;
    onBusy(true);
    setTotal(photos.length);
    let failed = 0;
    for (const [i, p] of photos.entries()) {
      setAt(i);
      try {
        await upload(p.file, p.title.trim());
        setPhotos((list) => list.filter((x) => x.id !== p.id));
      } catch (err) {
        failed++;
        patch(p.id, { problem: (err as Error).message });
      }
    }
    const saved = photos.length - failed;
    setAt(null);
    onBusy(false);
    if (!failed) setCaption("");
    if (failed) toast.error(`${count(failed)} could not be uploaded`, { description: `${saved ? `${count(saved)} uploaded. ` : ""}The rest are still in the list, so you can try again.` });
    else toast.success(`Uploaded ${count(saved)}`);
    if (saved) onDone(!failed);
  }

  return (
    <form onSubmit={send} className="space-y-3">
      <PhotoDrop what={what} maxMb={maxMb} more={photos.length > 0} disabled={busy} onAdd={(files) => setPhotos((list) => addPhotos(list, files, oneCaption ? caption : ""))} />
      {photos.length > 0 && (
        <>
          {oneCaption && photos.length > 1 && (
            <Input maxLength={200} value={caption} disabled={busy} onChange={(e) => { setCaption(e.target.value); setPhotos((list) => captionAll(list, e.target.value)); }} placeholder="One caption for all (optional)" aria-label="One caption for all the photos" />
          )}
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {photos.map((p) => (
              <li key={p.id} className={`relative overflow-hidden rounded-lg border bg-card ${p.problem ? "border-destructive" : ""}`}>
                <button type="button" onClick={() => setViewing(p.file)} className="block aspect-[4/3] w-full bg-muted" aria-label={`View ${p.file.name}`}><Picture file={p.file} /></button>
                {!busy && <button type="button" onClick={() => setPhotos((list) => list.filter((x) => x.id !== p.id))} title="Remove" aria-label={`Remove ${p.file.name}`} className="absolute right-1.5 top-1.5 rounded-full border bg-card p-1 text-muted-foreground shadow transition hover:text-destructive"><X className="h-3.5 w-3.5" /></button>}
                <div className="space-y-1 p-2">
                  <Input required pattern=".*\S.*" title="Give it a name" maxLength={200} value={p.title} disabled={busy} onChange={(e) => patch(p.id, { title: e.target.value, own: true })} placeholder={namePlaceholder} aria-label={`Name of ${p.file.name}`} className="h-8 text-xs" />
                  <p className="truncate text-[11px] text-muted-foreground" title={p.file.name}>{fileSize(p.file.size)} · {p.file.name}</p>
                  {p.problem && <p className="text-xs text-destructive">{p.problem}</p>}
                </div>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center justify-end gap-2">
            {children}
            {!busy && photos.length > 1 && <Button type="button" variant="ghost" onClick={() => { setPhotos([]); setCaption(""); }}>Remove all</Button>}
            <Button disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <UploadCloud className="h-4 w-4" />}{busy ? `Uploading ${at + 1} of ${total}…` : `Upload ${count(photos.length)}`}</Button>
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
