import { describe, expect, it } from "vitest";
import { cellText, decodeText, parseCsv, previewKind } from "./preview";

describe("file preview", () => {
  it("knows which files can be shown", () => {
    const kind = (file_name: string, mime_type = "") => previewKind({ file_name, mime_type });
    expect(["a.PDF", "a.docx", "a.xlsx", "a.csv", "a.txt"].map((n) => kind(n))).toEqual(["pdf", "word", "excel", "csv", "text"]);
    expect(kind("scan", "image/png")).toBe("image");
    expect(["a.doc", "a.xls", "a.pptx", "a.zip"].map((n) => kind(n))).toEqual([null, null, null, null]);
  });
  it("reads CSV with quotes, commas and line breaks", () => {
    expect(parseCsv('a,"b, c"\r\n"say ""hi""","x\ny"\n,\n')).toEqual([["a", "b, c"], ['say "hi"', "x\ny"], ["", ""]]);
    expect(parseCsv("")).toEqual([]);
  });
  it("writes cells as people read them", () => {
    expect([new Date("2026-04-01T00:00:00Z"), 0.1 + 0.2, 2025, true, null].map(cellText)).toEqual(["01/04/2026", "0.3", "2025", "TRUE", ""]);
  });
  it("falls back to the Windows encoding", () => {
    expect(decodeText(new Uint8Array([0x93, 0x41, 0x94]).buffer)).toBe("“A”");
    expect(decodeText(new TextEncoder().encode("₹5").buffer as ArrayBuffer)).toBe("₹5");
  });
});
