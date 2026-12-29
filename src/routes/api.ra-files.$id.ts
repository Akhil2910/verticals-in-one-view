import { createFileRoute } from "@tanstack/react-router";

// GET /api/ra-files/:id — a file from the Research Associate tracker, for people who may see that
// person's page, and for the other RA of a joint output that uses it.
export const Route = createFileRoute("/api/ra-files/$id")({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        const { db } = await import("@/server/db.server");
        const { currentUser } = await import("@/server/auth.server");
        const me = await currentUser();
        if (!me) return new Response("Sign in to view this file.", { status: 401 });
        if (!/^[0-9a-f-]{36}$/i.test(params.id)) return new Response("Not found", { status: 404 });

        const { canSee } = await import("@/server/ra.server");
        type Owner = { user_id: string | null; vertical_id: string; reporting_officer_id: string | null };
        const [f] = await db()<{ file_name: string; mime_type: string; data: Buffer; person_id: string }[]>`
          select file_name, mime_type, data, person_id from ra_files where id = ${params.id}`;
        const viewers = f
          ? await db()<Owner[]>`
              select user_id, vertical_id, reporting_officer_id from ra_people where id = ${f.person_id} or id in (
                select co_person_id from ra_outputs where person_id = ${f.person_id} and position(${params.id} in data::text) > 0)`
          : [];
        if (!f || !viewers.some((p) => canSee(me, p))) return new Response("Not found", { status: 404 });

        const inline = f.mime_type.startsWith("image/") && new URL(request.url).searchParams.get("download") === null;
        const name = encodeURIComponent(f.file_name);
        return new Response(new Uint8Array(f.data), {
          headers: {
            "Content-Type": f.mime_type,
            "Content-Length": String(f.data.length),
            "Content-Disposition": `${inline ? "inline" : "attachment"}; filename*=UTF-8''${name}`,
            "X-Content-Type-Options": "nosniff",
            "Content-Security-Policy": "default-src 'none'; img-src 'self'; sandbox",
            // Not cached: on a shared office PC the next person to sign in must not see these from cache.
            "Cache-Control": "private, no-store",
          },
        });
      },
    },
  },
});
