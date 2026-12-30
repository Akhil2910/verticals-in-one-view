// The list of pictures waiting to be uploaded together.
export type Photo = { id: string; file: File; title: string; /** The person typed this one's name, so a shared caption leaves it alone. */ own?: boolean; /** Why the last try failed. */ problem?: string };

/** A readable name suggested from a file's name. */
export const nameFrom = (f: File) => f.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim().slice(0, 200);

const idOf = (f: File) => `${f.name}|${f.size}|${f.lastModified}`;

/** Adds pictures to the list, leaving out any that are in it already. */
export function addPhotos(list: Photo[], files: File[], caption: string): Photo[] {
  const out = [...list];
  for (const file of files) {
    const id = idOf(file);
    if (!out.some((p) => p.id === id)) out.push({ id, file, title: caption.trim() || nameFrom(file) });
  }
  return out;
}

/** Gives every picture the shared caption, or its suggested name again once that is cleared. */
export const captionAll = (list: Photo[], caption: string): Photo[] => list.map((p) => (p.own ? p : { ...p, title: caption.trim() || nameFrom(p.file) }));
