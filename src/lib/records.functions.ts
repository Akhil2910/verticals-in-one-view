// Institute-wide files that belong to no project: audits, reports and pictures for /live.
// Admins add and remove them; officials can read them. The pictures are public.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { allowedType, DOCUMENT_TYPES, looksLikeImage, MAX_FILE_BYTES, MAX_FILE_MB, PHOTO_TYPES } from "./files.functions";
import { isPublicRecord, type LibraryRecord } from "./types";

const server = async () => ({ ...(await import("@/server/db.server")), ...(await import("@/server/auth.server")) });

/** Pictures for the public page are kept smaller than other uploads. */
export const MAX_LIVE_PHOTO_MB = 10;

export const listRecords = createServerFn({ method: "GET" }).handler(async () => {
  const { db, requireUser } = await server();
  await requireUser(["admin", "official"]);
  return db()<LibraryRecord[]>`
    select id, category, title, record_date, file_name, mime_type, size_bytes, uploaded_by_name, created_at
    from records order by coalesce(record_date, created_at::date) desc, created_at desc`;
});

export const uploadRecord = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => {
    if (!(d instanceof FormData)) throw new Error("Expected a file upload.");
    const file = d.get("file");
    const fields = z
      .object({
        category: z.enum(["audit", "report", "mou_photo", "event_photo", "partner_logo", "client_logo", "other"]),
        title: z.string().trim().min(1, "Give the file a name.").max(200),
        record_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
      })
      .parse({ category: d.get("category"), title: d.get("title"), record_date: d.get("record_date") || null });
    if (!(file instanceof File) || file.size === 0) throw new Error("Choose a file to upload.");
    return { ...fields, file };
  })
  .handler(async ({ data }) => {
    const { db, requireUser } = await server();
    const me = await requireUser(["admin"]);
    const photo = isPublicRecord(data.category);
    const type = allowedType(data.file.type, data.file.name, photo ? PHOTO_TYPES : DOCUMENT_TYPES);
    if (!type) throw new Error(photo ? "Pictures for the live page must be JPG, PNG, WebP or GIF." : "That file type isn't allowed. Use PDF, Word, Excel, PowerPoint, CSV, text, ZIP or an image.");
    if (photo && data.file.size > MAX_LIVE_PHOTO_MB * 1024 * 1024) throw new Error(`Pictures for the live page can be at most ${MAX_LIVE_PHOTO_MB} MB.`);
    if (data.file.size > MAX_FILE_BYTES) throw new Error(`Files can be at most ${MAX_FILE_MB} MB.`);
    const bytes = Buffer.from(await data.file.arrayBuffer());
    if (PHOTO_TYPES[type] && !looksLikeImage(bytes)) throw new Error("That file isn't a valid image.");
    await db()`
      insert into records (category, title, record_date, file_name, mime_type, size_bytes, data, uploaded_by, uploaded_by_name)
      values (${data.category}, ${data.title}, ${data.record_date}, ${data.file.name.slice(0, 255)}, ${type}, ${bytes.length}, ${bytes}, ${me.id}, ${me.full_name ?? me.email})`;
    return { ok: true };
  });

export const deleteRecord = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const { db, requireUser } = await server();
    await requireUser(["admin"]);
    await db()`delete from records where id = ${data.id}`;
    return { ok: true };
  });
