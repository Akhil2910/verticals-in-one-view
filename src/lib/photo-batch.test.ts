import { describe, expect, it } from "vitest";
import { addPhotos, captionAll } from "./photo-batch";

const file = (name: string) => new File(["x"], name, { lastModified: 1 });

describe("several photos at once", () => {
  it("adds each picture once, named after its file or the shared caption", () => {
    const list = addPhotos([], [file("site_visit-1.jpg"), file("b.png"), file("b.png")], "");
    expect(list.map((p) => p.title)).toEqual(["site visit 1", "b"]);
    expect(addPhotos(list, [file("b.png"), file("c.png")], "Batch 5").map((p) => p.title)).toEqual(["site visit 1", "b", "Batch 5"]);
  });
  it("gives one caption to all except those named by hand", () => {
    const list = addPhotos([], [file("a.jpg"), file("b.jpg")], "").map((p, i) => (i ? { ...p, title: "Mine", own: true } : p));
    expect(captionAll(list, "Inauguration").map((p) => p.title)).toEqual(["Inauguration", "Mine"]);
    expect(captionAll(captionAll(list, "Inauguration"), "").map((p) => p.title)).toEqual(["a", "Mine"]);
  });
});
