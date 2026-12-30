// The list of files waiting to be uploaded together.
export type Waiting = { id: string; file: File; title: string; /** The person typed this one's name, so a shared caption leaves it alone. */ own?: boolean; /** Why the last try failed. */ problem?: string };

/** A readable name suggested from a file's name. */
export const nameFrom = (f: File) => f.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim().slice(0, 200);

const idOf = (f: File) => `${f.name}|${f.size}|${f.lastModified}`;

/** Adds files to the list, leaving out any that are in it already. */
export function addFiles(list: Waiting[], files: File[], caption: string): Waiting[] {
  const out = [...list];
  for (const file of files) {
    const id = idOf(file);
    if (!out.some((p) => p.id === id)) out.push({ id, file, title: caption.trim() || nameFrom(file) });
  }
  return out;
}

/** Gives every one the shared caption, or its suggested name again once that is cleared. */
export const captionAll = (list: Waiting[], caption: string): Waiting[] => list.map((p) => (p.own ? p : { ...p, title: caption.trim() || nameFrom(p.file) }));
