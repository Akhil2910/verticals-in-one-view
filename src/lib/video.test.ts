import { describe, expect, it } from "vitest";
import { allowedType, looksLikeVideo, VIDEO_TYPES } from "./files.functions";
import { previewKind } from "./preview";

describe("project videos", () => {
  it("accepts phone and camera formats only", () => {
    expect(allowedType("video/quicktime", "IMG_1.MOV", VIDEO_TYPES)).toBe("video/quicktime");
    expect(allowedType("", "site.mp4", VIDEO_TYPES)).toBe("video/mp4");
    expect(allowedType("video/x-msvideo", "old.avi", VIDEO_TYPES)).toBeNull();
    expect(previewKind({ file_name: "IMG_1.MOV", mime_type: "" })).toBe("video");
  });
  it("checks the first bytes", () => {
    expect(looksLikeVideo(new TextEncoder().encode("\0\0\0 ftypisom"))).toBe(true);
    expect(looksLikeVideo(Uint8Array.of(0x1a, 0x45, 0xdf, 0xa3))).toBe(true);
    expect(looksLikeVideo(new TextEncoder().encode("<html>not a video"))).toBe(false);
  });
});
