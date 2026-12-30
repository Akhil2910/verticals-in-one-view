// The places to choose files: drop them anywhere on the box, or use the Browse button.
// FileDrop takes one file; PhotoDrop takes any number of pictures.
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Eye, FolderOpen, UploadCloud, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { allowedType, PHOTO_TYPES } from "@/lib/files.functions";
import { nameFrom } from "@/lib/photo-batch";
import { previewKind } from "@/lib/preview";
import { docIcon, fileSize, FileViewer } from "./file-viewer";

/** The name to keep when a file is picked: what the person typed, else one suggested from the file. */
export const nameFor = (typed: string, before: File | null, picked: File) => (!typed.trim() || (before && typed === nameFrom(before)) ? nameFrom(picked) : typed);

/** Why a file cannot be used, or null if it can. */
export function fileProblem(f: File, allowed: Record<string, string>, formats: string, maxMb: number) {
  if (!allowedType(f.type, f.name, allowed)) return `“${f.name}” cannot be used here. Choose ${formats}.`;
  if (f.size > maxMb * 1024 * 1024) return `“${f.name}” is ${fileSize(f.size)}. Files here can be at most ${maxMb} MB.`;
  return null;
}

const acceptOf = (allowed: Record<string, string>) => [...Object.keys(allowed), ...Object.values(allowed).map((e) => `.${e}`)].join(",");

export function FileDrop({ file, onChange, allowed, formats, maxMb, what }: {
  file: File | null;
  onChange: (f: File | null) => void;
  /** Accepted types, as in files.functions. */
  allowed: Record<string, string>;
  /** The same types in words. */
  formats: string;
  maxMb: number;
  /** What is being chosen: "document", "photo"… */
  what: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const [viewing, setViewing] = useState(false);
  const browse = () => input.current?.click();

  const pick = (f: File | undefined) => {
    if (!f) return;
    const problem = fileProblem(f, allowed, formats, maxMb);
    if (problem) toast.error(problem);
    else onChange(f);
  };

  const info = file && { file_name: file.name, mime_type: file.type };
  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDrag(false); }}
      onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files[0]); }}
      className={`rounded-xl border-2 border-dashed transition duration-200 ${drag ? "border-brand bg-accent" : file ? "border-completed/50 bg-completed/5" : "border-input bg-card hover:border-brand/60 hover:bg-accent/40"}`}
    >
      {/* Emptied on every click, so choosing the same file again still counts as a choice. */}
      <input ref={input} type="file" hidden accept={acceptOf(allowed)} onClick={(e) => { e.currentTarget.value = ""; }} onChange={(e) => pick(e.target.files?.[0])} />
      {file && info ? (
        <div className="flex flex-wrap items-center gap-3 p-4">
          <Thumb file={file} />
          <div className="min-w-0 flex-1 basis-40">
            <p className="truncate text-sm font-semibold" title={file.name}>{file.name}</p>
            <p className="text-xs text-muted-foreground">{fileSize(file.size)} · ready to upload</p>
          </div>
          <div className="flex items-center gap-2">
            {previewKind(info) && <Button type="button" variant="outline" size="sm" onClick={() => setViewing(true)}><Eye className="h-4 w-4" />View</Button>}
            <Button type="button" variant="outline" size="sm" onClick={browse}><FolderOpen className="h-4 w-4" />Change</Button>
            <button type="button" onClick={() => onChange(null)} title="Remove" aria-label="Remove the chosen file" className="rounded-md p-1.5 text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive"><X className="h-4 w-4" /></button>
          </div>
        </div>
      ) : (
        <div onClick={browse} className="group flex cursor-pointer flex-col items-center gap-3 px-4 py-7 text-center">
          <span className={`flex h-12 w-12 items-center justify-center rounded-full bg-brand/10 text-brand transition duration-200 group-hover:-translate-y-0.5 ${drag ? "scale-110" : ""}`}><UploadCloud className="h-6 w-6" /></span>
          <p className="text-sm font-medium">{drag ? "Let go to add the file" : `Drag a ${what} here, or choose it from your computer`}</p>
          <Button type="button" onClick={(e) => { e.stopPropagation(); browse(); }}><FolderOpen className="h-4 w-4" />Browse files</Button>
          <p className="max-w-lg text-xs text-muted-foreground">{formats}, up to {maxMb} MB</p>
        </div>
      )}
      <FileViewer file={viewing && file && info ? { ...info, title: file.name, note: `${fileSize(file.size)} · not uploaded yet`, src: file } : null} onClose={() => setViewing(false)} />
    </div>
  );
}

/** Takes several pictures in one go; every usable one is passed on and the rest are named in a message. */
export function PhotoDrop({ onAdd, maxMb, what, more, disabled }: { onAdd: (files: File[]) => void; maxMb: number; /** One of them: "photo", "logo". */ what: string; /** Some are chosen already, so the box is small. */ more: boolean; disabled: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const browse = () => input.current?.click();
  const formats = "JPG, PNG, WebP or GIF";

  const pick = (files: File[]) => {
    if (disabled) return;
    const problems = files.map((f) => fileProblem(f, PHOTO_TYPES, formats, maxMb)).filter((p) => p !== null);
    if (problems.length === 1) toast.error(problems[0]);
    else if (problems.length) toast.error(`${problems.length} files were left out`, { description: problems.slice(0, 3).join(" ") + (problems.length > 3 ? ` And ${problems.length - 3} more.` : "") });
    const good = files.filter((f) => !fileProblem(f, PHOTO_TYPES, formats, maxMb));
    if (good.length) onAdd(good);
  };

  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDrag(false); }}
      onDrop={(e) => { e.preventDefault(); setDrag(false); pick([...e.dataTransfer.files]); }}
      onClick={() => !disabled && browse()}
      className={`group flex cursor-pointer items-center justify-center gap-3 rounded-xl border-2 border-dashed px-4 text-center transition duration-200 ${more ? "flex-wrap py-3" : "flex-col py-7"} ${drag ? "border-brand bg-accent" : "border-input bg-card hover:border-brand/60 hover:bg-accent/40"}`}
    >
      <input ref={input} type="file" multiple hidden accept={acceptOf(PHOTO_TYPES)} onClick={(e) => { e.stopPropagation(); e.currentTarget.value = ""; }} onChange={(e) => pick([...(e.target.files ?? [])])} />
      {!more && <span className={`flex h-12 w-12 items-center justify-center rounded-full bg-brand/10 text-brand transition duration-200 group-hover:-translate-y-0.5 ${drag ? "scale-110" : ""}`}><UploadCloud className="h-6 w-6" /></span>}
      <p className="text-sm font-medium">{drag ? `Let go to add the ${what}s` : more ? `Drag more ${what}s here` : `Drag one or more ${what}s here, or choose them from your computer`}</p>
      <Button type="button" variant={more ? "outline" : "default"} size={more ? "sm" : "default"} disabled={disabled} onClick={(e) => { e.stopPropagation(); browse(); }}><FolderOpen className="h-4 w-4" />{more ? "Add more" : `Browse ${what}s`}</Button>
      {!more && <p className="max-w-lg text-xs text-muted-foreground">{formats}, up to {maxMb} MB each. To choose several, hold Ctrl while clicking them, or press Ctrl + A for all.</p>}
    </div>
  );
}

function Thumb({ file }: { file: File }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    if (!file.type.startsWith("image/")) { setUrl(""); return; }
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  const { Icon, cls } = docIcon({ file_name: file.name, mime_type: file.type });
  if (url) return <img src={url} alt="" className="h-12 w-12 shrink-0 rounded-lg border bg-card object-cover" />;
  return <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-lg ${cls}`}><Icon className="h-6 w-6" /></span>;
}
