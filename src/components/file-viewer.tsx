// Opens an uploaded file inside the app. Files are read in the browser only; nothing goes to another service.
import { useEffect, useRef, useState } from "react";
import { Download, ExternalLink, File as FileIcon, FileArchive, FileImage, FileSpreadsheet, FileText, FileVideo, Loader2, Presentation } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { cellText, decodeText, parseCsv, previewKind } from "@/lib/preview";

export const fileSize = (n: number) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

/** Icon and tint for a document, by file type. */
export function docIcon(f: { file_name: string; mime_type: string }) {
  const e = f.file_name.split(".").pop()?.toLowerCase() ?? "";
  if (e === "pdf") return { Icon: FileText, cls: "bg-destructive/10 text-destructive" };
  if (["xls", "xlsx", "csv"].includes(e)) return { Icon: FileSpreadsheet, cls: "bg-received/10 text-received" };
  if (["ppt", "pptx"].includes(e)) return { Icon: Presentation, cls: "bg-alert/10 text-[#b5481c]" };
  if (["doc", "docx", "txt"].includes(e)) return { Icon: FileText, cls: "bg-ongoing/10 text-brand" };
  if (e === "zip") return { Icon: FileArchive, cls: "bg-muted text-muted-foreground" };
  if (previewKind(f) === "video") return { Icon: FileVideo, cls: "bg-brand/10 text-brand" };
  if (f.mime_type.startsWith("image/")) return { Icon: FileImage, cls: "bg-primary/10 text-primary" };
  return { Icon: FileIcon, cls: "bg-muted text-muted-foreground" };
}

export type Viewable = {
  title: string;
  file_name: string;
  mime_type: string;
  /** Size, person and date, shown under the title. */
  note: string;
  /** Address of a saved file, or a file picked on this computer and not uploaded yet. */
  src: string | Blob;
};

type Sheet = { name: string; rows: string[][] };
type Content = { url: string } | { html: string } | { sheets: Sheet[] } | { text: string };

export function FileViewer({ file: open, onClose }: { file: Viewable | null; onClose: () => void }) {
  // Kept while the window fades out, so it does not go blank first.
  const last = useRef(open);
  if (open) last.current = open;
  const file = last.current;
  return (
    <Dialog open={!!open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex h-[94dvh] w-[96vw] max-w-6xl flex-col gap-0 overflow-hidden rounded-xl p-0">
        {file && <View key={typeof file.src === "string" ? file.src : file.file_name} file={file} />}
      </DialogContent>
    </Dialog>
  );
}

async function read(file: Viewable): Promise<Content> {
  const kind = previewKind(file);
  let blob = file.src as Blob;
  if (typeof file.src === "string") {
    const res = await fetch(file.src);
    if (!res.ok) throw new Error(res.status === 401 ? "Your sign-in has ended. Sign in again to view this file." : "This file could not be loaded.");
    blob = await res.blob();
  }
  // The type is set here, never taken from the file, so only a picture, video or PDF reader ever opens it.
  if (kind === "image") return { url: URL.createObjectURL(blob) };
  // Browsers refuse the MOV label but play most MOV files, which are built like MP4.
  if (kind === "video") return { url: URL.createObjectURL(new Blob([blob], { type: /\.webm$/i.test(file.file_name) ? "video/webm" : "video/mp4" })) };
  if (kind === "pdf") return { url: URL.createObjectURL(new Blob([blob], { type: "application/pdf" })) };
  try {
    const bytes = await blob.arrayBuffer();
    if (kind === "text") return { text: decodeText(bytes) };
    if (kind === "csv") return { sheets: [{ name: "", rows: parseCsv(decodeText(bytes)) }] };
    if (kind === "word") return { html: (await (await import("mammoth")).default.convertToHtml({ arrayBuffer: bytes })).value };
    const { default: readExcel } = await import("read-excel-file/browser");
    return { sheets: (await readExcel(bytes)).map((s) => ({ name: s.sheet, rows: s.data.map((r) => r.map(cellText)) })) };
  } catch {
    throw new Error("This file could not be shown. It may be damaged or protected by a password. Download it to open it on your computer.");
  }
}

function View({ file }: { file: Viewable }) {
  const [content, setContent] = useState<Content | null>(null);
  const [error, setError] = useState("");
  const kind = previewKind(file);
  const { Icon, cls } = docIcon(file);

  useEffect(() => {
    let gone = false;
    let url: string | undefined;
    read(file).then(
      (c) => {
        if ("url" in c) url = c.url;
        if (gone) { if (url) URL.revokeObjectURL(url); } else setContent(c);
      },
      (e: Error) => { if (!gone) setError(e.message); },
    );
    return () => { gone = true; if (url) URL.revokeObjectURL(url); };
    // The viewer is remounted for each file.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b py-3 pl-4 pr-12 sm:pl-5">
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${cls}`}><Icon className="h-4.5 w-4.5" /></span>
        <div className="min-w-0 flex-1 basis-40">
          <DialogTitle className="truncate font-serif text-base leading-snug" title={file.title}>{file.title}</DialogTitle>
          <DialogDescription className="truncate text-xs">{file.note}</DialogDescription>
        </div>
        <div className="flex gap-2">
          {content && "url" in content && <Button asChild variant="outline" size="sm"><a href={content.url} target="_blank" rel="noreferrer"><ExternalLink className="h-4 w-4" />New tab</a></Button>}
          {typeof file.src === "string" && <Button asChild size="sm"><a href={`${file.src}?download`}><Download className="h-4 w-4" />Download</a></Button>}
        </div>
      </header>
      <div className="min-h-0 flex-1 bg-muted">
        {error ? (
          <Note>{error}</Note>
        ) : !content ? (
          <Note><Loader2 className="mx-auto mb-3 h-6 w-6 animate-spin text-brand" />Opening…</Note>
        ) : "url" in content ? (
          kind === "image" ? (
            <img src={content.url} alt={file.title} className="h-full w-full object-contain p-3" />
          ) : kind === "video" ? (
            <video src={content.url} controls autoPlay playsInline onError={() => setError("This browser cannot play this video. Download it to open it on your computer, or save it as MP4 (H.264) and upload it again.")} className="h-full w-full bg-black object-contain" />
          ) : navigator.pdfViewerEnabled === false ? (
            <Note>This browser cannot show a PDF inside the page.<br /><a href={content.url} target="_blank" rel="noreferrer" className="mt-3 inline-block font-medium text-brand hover:underline">Open the PDF</a></Note>
          ) : (
            <iframe src={content.url} title={file.title} className="h-full w-full border-0" />
          )
        ) : "html" in content ? (
          // The sandbox runs no scripts and the policy loads nothing from outside, whatever the document holds.
          <iframe sandbox="" srcDoc={wordPage(content.html)} title={file.title} className="h-full w-full border-0" />
        ) : "sheets" in content ? (
          <Sheets sheets={content.sheets} />
        ) : (
          <pre className="h-full overflow-auto whitespace-pre-wrap break-words bg-card p-5 font-mono text-sm">{content.text || "This file is empty."}</pre>
        )}
      </div>
    </>
  );
}

const Note = ({ children }: { children: React.ReactNode }) => <div className="flex h-full items-center justify-center p-8 text-center text-sm text-muted-foreground"><div className="max-w-md">{children}</div></div>;

const wordPage = (html: string) => `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'">
<style>
body{margin:0;background:#eef1f6;font:15px/1.6 Calibri,"Segoe UI",sans-serif;color:#1b2230}
main{box-sizing:border-box;max-width:820px;min-height:100vh;margin:0 auto;padding:clamp(20px,6vw,64px);background:#fff;box-shadow:0 0 12px #1b356122;overflow-wrap:anywhere}
img{max-width:100%;height:auto}table{border-collapse:collapse;width:100%;margin:12px 0}td,th{border:1px solid #c3cad5;padding:5px 8px;vertical-align:top}td p,th p{margin:0}
h1,h2,h3{line-height:1.3;color:#1b3561}a{color:#256abf}
</style><main>${html || "<p>This document is empty.</p>"}</main>`;

const MAX_ROWS = 1000;
const MAX_COLS = 60;

function Sheets({ sheets }: { sheets: Sheet[] }) {
  const [at, setAt] = useState(0);
  const rows = sheets[at]?.rows ?? [];
  const shown = rows.slice(0, MAX_ROWS);
  const width = shown.reduce((a, r) => Math.max(a, r.length), 0);
  const cols = Array.from({ length: Math.min(width, MAX_COLS) }, (_, i) => i);
  const cut = rows.length > MAX_ROWS || width > MAX_COLS;
  return (
    <div className="flex h-full flex-col bg-card">
      {sheets.length > 1 && (
        <div className="flex shrink-0 gap-1 overflow-x-auto border-b bg-muted/60 p-2" role="group" aria-label="Sheets">
          {sheets.map((s, i) => <button key={i} type="button" aria-pressed={i === at} onClick={() => setAt(i)} className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition active:scale-95 ${i === at ? "bg-primary text-primary-foreground" : "bg-card hover:bg-accent"}`}>{s.name}</button>)}
        </div>
      )}
      {cut && <p className="shrink-0 border-b bg-accent px-4 py-2 text-xs">Only the first {Math.min(rows.length, MAX_ROWS).toLocaleString("en-IN")} rows and {cols.length} columns are shown. Download the file for all of it.</p>}
      {rows.length === 0 ? <Note>This sheet is empty.</Note> : (
        <div key={at} className="min-h-0 flex-1 overflow-auto">
          <table className="border-separate border-spacing-0 text-[0.8125rem]">
            <tbody>
              {shown.map((r, i) => (
                <tr key={i} className="hover:bg-accent">
                  <th scope="row" className="sticky left-0 border-b border-r bg-muted px-2 py-1 text-right text-[0.6875rem] font-normal text-muted-foreground">{i + 1}</th>
                  {cols.map((c) => <td key={c} className="min-w-16 max-w-80 whitespace-pre-wrap break-words border-b border-r px-2 py-1 align-top">{r[c] ?? ""}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
