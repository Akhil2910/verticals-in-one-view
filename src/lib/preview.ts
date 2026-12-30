// Which uploaded files can be shown inside the app, and turning their contents into rows or text.

export type PreviewKind = "image" | "video" | "pdf" | "word" | "excel" | "csv" | "text";

/** How a file can be shown, or null where it can only be downloaded (old Office formats, PowerPoint, ZIP). */
export function previewKind(f: { file_name: string; mime_type: string }): PreviewKind | null {
  if (f.mime_type.startsWith("image/")) return "image";
  if (f.mime_type.startsWith("video/")) return "video";
  const byExt: Record<string, PreviewKind> = { mp4: "video", mov: "video", webm: "video", pdf: "pdf", docx: "word", xlsx: "excel", csv: "csv", txt: "text" };
  return byExt[f.file_name.split(".").pop()?.toLowerCase() ?? ""] ?? (f.mime_type === "application/pdf" ? "pdf" : null);
}

/** Text of a file: UTF-8, or the older Windows encoding Excel and Notepad still save in. */
export function decodeText(bytes: ArrayBuffer) {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

/** Rows of a CSV file. Quoted cells may hold commas, line breaks and doubled quotes. */
export function parseCsv(text: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const endRow = () => { row.push(cell); rows.push(row); row = []; cell = ""; };
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (c === '"' && cell === "") quoted = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n") endRow();
    else if (c !== "\r") cell += c;
  }
  if (cell || row.length) endRow();
  return rows;
}

/** A spreadsheet cell as text. Spreadsheet dates carry no time zone, so they are read as UTC. */
export function cellText(v: unknown) {
  if (v === null || v === undefined) return "";
  if (v instanceof Date) return v.toLocaleDateString("en-GB", { timeZone: "UTC" });
  if (typeof v === "number") return String(Number(v.toFixed(6)));
  if (typeof v === "boolean") return v ? "TRUE" : "FALSE";
  return String(v);
}
