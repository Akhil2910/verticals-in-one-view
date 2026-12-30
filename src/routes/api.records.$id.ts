import { createFileRoute } from "@tanstack/react-router";
import { isPublicRecord } from "@/lib/types";

// GET /api/records/:id — the bytes of an audit, report or picture. MoU photos, event photos and
// partner and client logos are public (shown on /live); every other category needs an admin or official.
export const Route = createFileRoute("/api/records/$id")({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        const { db } = await import("@/server/db.server");
        const { currentUser } = await import("@/server/auth.server");
        if (!/^[0-9a-f-]{36}$/i.test(params.id)) return new Response("Not found", { status: 404 });
        // Checked before the bytes are read, so a refused request stays cheap.
        const [head] = await db()<{ category: string }[]>`select category from records where id = ${params.id}`;
        const isPublic = isPublicRecord(head?.category);
        if (!isPublic) {
          const me = await currentUser();
          if (!me) return new Response("Sign in to view this file.", { status: 401 });
          if (!head || !(me.role === "admin" || me.role === "official")) return new Response("Not found", { status: 404 });
        }
        const [f] = await db()<{ file_name: string; mime_type: string; data: Buffer }[]>`select file_name, mime_type, data from records where id = ${params.id}`;
        if (!f) return new Response("Not found", { status: 404 });

        const inline = f.mime_type.startsWith("image/") && new URL(request.url).searchParams.get("download") === null;
        return new Response(new Uint8Array(f.data), {
          headers: {
            "Content-Type": f.mime_type,
            "Content-Length": String(f.data.length),
            "Content-Disposition": `${inline ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(f.file_name)}`,
            "X-Content-Type-Options": "nosniff",
            "Content-Security-Policy": "default-src 'none'; img-src 'self'; sandbox",
            "Cache-Control": isPublic ? "public, max-age=300" : "private, no-store",
          },
        });
      },
    },
  },
});
