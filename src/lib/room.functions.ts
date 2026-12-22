// Conference room bookings. Anyone signed in can see and book; people change or cancel their
// own bookings, admins any. The database refuses overlaps (room_bookings_no_overlap).
import { queryOptions } from "@tanstack/react-query";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { addDays, blockedText, isPast, MAX_WEEKS, slotProblem, type Booking } from "./room";

const server = async () => ({ ...(await import("@/server/db.server")), ...(await import("@/server/auth.server")) });
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const listBookings = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ from: date, to: date }).parse(d))
  .handler(async ({ data }) => {
    const { db, requireUser } = await server();
    const me = await requireUser();
    return db()<Booking[]>`
      select b.id, b.booking_date, b.start_min, b.end_min, b.purpose, b.attendees, b.notes, b.series_id, b.booked_by_name,
        v.name as vertical_name, b.booked_by is not distinct from ${me.id}::uuid as mine
      from room_bookings b left join users u on u.id = b.booked_by left join verticals v on v.id = u.vertical_id
      where b.booking_date between ${data.from} and ${data.to} order by b.booking_date, b.start_min`;
  });

/** Bookings from one date to another, refreshed so a slot someone else takes soon shows as blocked. */
export const bookingsQuery = (from: string, to = from) =>
  queryOptions({ queryKey: ["room", from, to], queryFn: () => listBookings({ data: { from, to } }), refetchInterval: 20_000 });

export const saveBooking = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        id: z.string().uuid().nullable(),
        date,
        start: z.number().int(),
        end: z.number().int(),
        purpose: z.string().trim().min(1, "Enter the purpose of the booking.").max(200),
        attendees: z.number().int().min(1).max(1000).nullable(),
        notes: z.string().trim().max(1000).nullable().transform((s) => s || null),
        /** How many weeks running, for a new booking. */
        weeks: z.number().int().min(1).max(MAX_WEEKS),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { db, requireUser } = await server();
    const me = await requireUser();
    const problem = slotProblem(data);
    if (problem) throw new Error(problem);
    const sql = db();
    const dates = Array.from({ length: data.id ? 1 : data.weeks }, (_, i) => addDays(data.date, i * 7));

    try {
      await sql.begin(async (tx) => {
        if (data.id) await ownBooking(tx, data.id, me);
        const [taken] = await tx<Booking[]>`
          select booking_date, start_min, end_min, purpose, booked_by_name from room_bookings
          where booking_date in ${tx(dates)} and start_min < ${data.end} and end_min > ${data.start} and id is distinct from ${data.id}::uuid
          order by booking_date, start_min limit 1`;
        if (taken) throw new Error(blockedText(taken));
        if (data.id) {
          await tx`
            update room_bookings set booking_date = ${data.date}, start_min = ${data.start}, end_min = ${data.end},
              purpose = ${data.purpose}, attendees = ${data.attendees}, notes = ${data.notes} where id = ${data.id}`;
          return;
        }
        const series = dates.length > 1 ? crypto.randomUUID() : null;
        for (const d of dates)
          await tx`
            insert into room_bookings (booking_date, start_min, end_min, purpose, attendees, notes, series_id, booked_by, booked_by_name)
            values (${d}, ${data.start}, ${data.end}, ${data.purpose}, ${data.attendees}, ${data.notes}, ${series}, ${me.id}, ${me.full_name ?? me.email})`;
      });
    } catch (e) {
      // Someone saved an overlapping booking between the check above and this one.
      if ((e as { code?: string }).code === "23P01") throw new Error("Someone has just booked that time. Please choose another slot.");
      throw e;
    }
    return { ok: true };
  });

export const cancelBooking = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid(), following: z.boolean() }).parse(d))
  .handler(async ({ data }) => {
    const { db, requireUser } = await server();
    const me = await requireUser();
    await db().begin(async (tx) => {
      const b = await ownBooking(tx, data.id, me);
      if (data.following && b.series_id) await tx`delete from room_bookings where series_id = ${b.series_id} and booking_date >= ${b.booking_date}`;
      else await tx`delete from room_bookings where id = ${data.id}`;
    });
    return { ok: true };
  });

type Tx = Parameters<Parameters<ReturnType<typeof import("@/server/db.server").db>["begin"]>[1]>[0];

/** The booking, if this person may change it and it isn't over. */
async function ownBooking(tx: Tx, id: string, me: { id: string; role: string }) {
  const [b] = await tx<{ booking_date: string; end_min: number; series_id: string | null; booked_by: string | null }[]>`
    select booking_date, end_min, series_id, booked_by from room_bookings where id = ${id} for update`;
  if (!b) throw new Error("That booking no longer exists.");
  if (me.role !== "admin" && b.booked_by !== me.id) throw new Error("Only the person who booked, or an admin, can change this.");
  if (isPast(b.booking_date, b.end_min)) throw new Error("That event is already over.");
  return b;
}
