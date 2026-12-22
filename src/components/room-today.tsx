import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CalendarClock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { fmtSlot, indiaNow, isClosedDay } from "@/lib/room";
import { bookingsQuery } from "@/lib/room.functions";

/** One strip for the dashboards: what the conference room is booked for today. */
export function RoomToday({ quiet = false }: { /** Show nothing when no event is left today. */ quiet?: boolean }) {
  const now = indiaNow();
  const { data } = useQuery(bookingsQuery(now.date));
  if (!data) return null;
  const left = data.filter((b) => b.end_min > now.min);
  if (quiet && left.length === 0) return null;
  return (
    <section className="no-print flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border bg-card px-4 py-2 shadow-sm">
      <h2 className="flex items-center gap-2 font-serif font-semibold"><CalendarClock className="h-4 w-4 text-brand" />Conference room today</h2>
      {left.length === 0 ? (
        <p className="text-sm text-muted-foreground">{isClosedDay(now.date) ? "Closed on Sundays." : data.length ? "No more events today." : "No events booked."}</p>
      ) : (
        <ul className="flex min-w-0 flex-wrap gap-2">
          {left.map((b) => {
            const on = b.start_min <= now.min;
            return (
              <li key={b.id} className={`max-w-full truncate rounded-md border px-2.5 py-1 text-sm ${on ? "border-brand/40 bg-brand/10" : ""}`} title={`${b.purpose} · ${b.booked_by_name}`}>
                <span className="tabular-nums text-muted-foreground">{fmtSlot(b.start_min, b.end_min)}</span> <span className="font-medium">{b.purpose}</span>{on && <span className="ml-1.5 text-xs font-semibold text-brand">Now</span>}
              </li>
            );
          })}
        </ul>
      )}
      <Button asChild variant="outline" size="sm" className="ml-auto"><Link to="/app/room">Open calendar</Link></Button>
    </section>
  );
}
