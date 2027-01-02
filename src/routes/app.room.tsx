import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { ChevronLeft, ChevronRight, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/projects";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { addDays, blockedText, CLOSES, fmtDay, fmtLength, fmtMin, fmtSlot, indiaNow, isPast, MAX_WEEKS, OPENS, overlaps, slotProblem, STEP, weekOf, type Booking } from "@/lib/room";
import { bookingsQuery, cancelBooking, saveBooking } from "@/lib/room.functions";

export const Route = createFileRoute("/app/room")({
  head: () => ({ meta: [{ title: "Conference room · Program Monitoring Center" }] }),
  component: Room,
});

const SLOT_PX = 30;
const STARTS = Array.from({ length: (CLOSES - OPENS) / STEP }, (_, i) => OPENS + i * STEP);
const field = "h-9 w-full rounded-md border border-input bg-card px-2 text-sm shadow-sm";
const tone = (b: Booking) => (b.mine ? "bg-brand text-white" : "bg-primary text-primary-foreground");

type Draft = { id: string | null; date: string; start: number; length: number; purpose: string; attendees: string; notes: string; weeks: number };

function Room() {
  const { me } = Route.useRouteContext();
  const now = indiaNow();
  const [day, setDay] = useState(() => weekOf(now.date).find((d) => d >= now.date) ?? now.date);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [viewing, setViewing] = useState<Booking | null>(null);
  const week = weekOf(day);
  const { data: bookings = [], isPending, error } = useQuery(bookingsQuery(week[0]!, week[5]!));
  const thisWeek = week.includes(weekOf(now.date)[0]!);

  const book = (date: string, start: number) => setDraft({ id: null, date, start, length: 60, purpose: "", attendees: "", notes: "", weeks: 1 });
  /** The next free half-hour of the day on show, for the main button. */
  const bookNext = () => {
    const free = STARTS.find((s) => !slotProblem({ date: day, start: s, end: s + STEP }, now) && !bookings.some((b) => overlaps(b, { date: day, start: s, end: s + STEP })));
    book(day, free ?? OPENS);
  };

  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Bookings" title="Conference room" description="Click a free slot to book it. Booked times are blocked for everyone.">
        <Button onClick={bookNext}><Plus className="h-4 w-4" />Book the room</Button>
      </PageHeader>

      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="icon" aria-label="Previous week" onClick={() => setDay(addDays(day, -7))}><ChevronLeft className="h-4 w-4" /></Button>
        <Button variant="outline" size="icon" aria-label="Next week" onClick={() => setDay(addDays(day, 7))}><ChevronRight className="h-4 w-4" /></Button>
        {!thisWeek && <Button variant="outline" onClick={() => setDay(weekOf(now.date).find((d) => d >= now.date) ?? now.date)}>This week</Button>}
        <h2 className="ml-1 font-serif text-lg font-semibold">{fmtDay(week[0]!, { day: "numeric", month: "short" })} – {fmtDay(week[5]!, { day: "numeric", month: "short", year: "numeric" })}</h2>
        <div className="ml-auto flex items-center gap-4 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-sm bg-brand" />Your bookings</span>
          <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-sm bg-primary" />Booked by others</span>
        </div>
      </div>

      {error && <p className="rounded-lg border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm">{(error as Error).message}</p>}

      {/* On a phone one day shows at a time, picked here. */}
      <div className="grid grid-cols-6 gap-1 md:hidden">
        {week.map((d) => (
          <button key={d} type="button" aria-pressed={d === day} onClick={() => setDay(d)} className={`rounded-md border py-1.5 text-center text-xs ${d === day ? "border-primary bg-primary text-primary-foreground" : "bg-card"}`}>
            {fmtDay(d, { weekday: "short" })}<span className="block text-base font-semibold">{fmtDay(d, { day: "numeric" })}</span>
          </button>
        ))}
      </div>

      <div className={`flex overflow-hidden rounded-xl border bg-card shadow-sm ${isPending ? "opacity-60" : ""}`}>
        <div className="w-[4.5rem] shrink-0 border-r bg-muted/30">
          <div className="hidden h-12 border-b md:block" />
          <div className="relative" style={{ height: STARTS.length * SLOT_PX }}>
            {STARTS.filter((s) => s % 60 === 0).map((s) => <span key={s} className="absolute right-2 pt-0.5 text-[0.6875rem] tabular-nums text-muted-foreground" style={{ top: ((s - OPENS) / STEP) * SLOT_PX }}>{fmtMin(s)}</span>)}
          </div>
        </div>
        {week.map((d) => {
          const events = bookings.filter((b) => b.booking_date === d);
          return (
            <div key={d} className={`min-w-0 flex-1 border-r last:border-r-0 md:block ${d === day ? "" : "hidden"}`}>
              <div className={`hidden h-12 flex-col items-center justify-center border-b text-xs md:flex ${d === now.date ? "bg-brand/10 font-semibold text-brand" : "bg-muted/30 text-muted-foreground"}`}>
                {d === now.date ? "Today" : fmtDay(d, { weekday: "short" })}<span className="text-sm font-semibold text-foreground">{fmtDay(d, { day: "numeric", month: "short" })}</span>
              </div>
              <div className="relative" style={{ height: STARTS.length * SLOT_PX }}>
                {STARTS.map((s) => {
                  const past = isPast(d, s + STEP, now);
                  return (
                    <button
                      key={s}
                      type="button"
                      disabled={past || events.some((b) => overlaps(b, { date: d, start: s, end: s + STEP }))}
                      onClick={() => book(d, s)}
                      aria-label={`Book ${fmtDay(d)} at ${fmtMin(s)}`}
                      style={{ height: SLOT_PX }}
                      className={`group block w-full text-left text-xs ${s % 60 ? "border-b" : "border-b border-dashed"} ${past ? "bg-muted/50" : "enabled:hover:bg-brand/10 enabled:focus-visible:bg-brand/10"}`}
                    >
                      <span className="px-2 font-medium text-brand opacity-0 group-enabled:group-hover:opacity-100 group-enabled:group-focus-visible:opacity-100">+ {fmtMin(s)}</span>
                    </button>
                  );
                })}
                {events.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setViewing(b)}
                    title={`${b.purpose} · ${fmtSlot(b.start_min, b.end_min)} · ${b.booked_by_name}`}
                    style={{ top: ((b.start_min - OPENS) / STEP) * SLOT_PX + 1, height: ((b.end_min - b.start_min) / STEP) * SLOT_PX - 3 }}
                    className={`absolute inset-x-1 flex flex-col overflow-hidden rounded-md px-2 py-1 text-left text-xs leading-tight shadow-sm transition duration-150 hover:z-10 hover:scale-[1.02] hover:shadow-md hover:brightness-110 active:scale-[0.99] ${tone(b)} ${isPast(d, b.end_min, now) ? "opacity-55" : ""}`}
                  >
                    <span className={`block font-semibold ${b.end_min - b.start_min > 60 ? "line-clamp-2" : "truncate"}`}>{b.purpose}</span>
                    {b.end_min - b.start_min > STEP && <span className="block truncate opacity-85">{fmtSlot(b.start_min, b.end_min)}</span>}
                    {b.end_min - b.start_min > 60 && <span className="block truncate opacity-85">{b.booked_by_name}</span>}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <Dialog open={!!viewing} onOpenChange={(o) => !o && setViewing(null)}>
        <DialogContent>{viewing && <Details b={viewing} canChange={(viewing.mine || me.role === "admin") && !isPast(viewing.booking_date, viewing.end_min, now)} onDone={() => setViewing(null)} onEdit={() => {
          const b = viewing;
          setViewing(null);
          setDraft({ id: b.id, date: b.booking_date, start: b.start_min, length: b.end_min - b.start_min, purpose: b.purpose, attendees: b.attendees ? String(b.attendees) : "", notes: b.notes ?? "", weeks: 1 });
        }} />}</DialogContent>
      </Dialog>
      <Dialog open={!!draft} onOpenChange={(o) => !o && setDraft(null)}>
        <DialogContent>{draft && <BookingForm key={draft.id ?? `${draft.date}-${draft.start}`} initial={draft} onDone={(date) => { setDraft(null); if (date) setDay(date); }} />}</DialogContent>
      </Dialog>
    </div>
  );
}

function Details({ b, canChange, onEdit, onDone }: { b: Booking; canChange: boolean; onEdit: () => void; onDone: () => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  async function cancel(following: boolean) {
    if (!confirm(following ? `Cancel “${b.purpose}” on ${fmtDay(b.booking_date)} and every later week?` : `Cancel “${b.purpose}” on ${fmtDay(b.booking_date)}?`)) return;
    setBusy(true);
    try {
      await cancelBooking({ data: { id: b.id, following } });
      toast.success("Booking cancelled. The slot is free again.");
      onDone();
    } catch (e) { toast.error((e as Error).message); }
    setBusy(false);
    qc.invalidateQueries({ queryKey: ["room"] });
  }
  const rows: [string, React.ReactNode][] = [
    ["Booked by", [b.booked_by_name, b.vertical_name].filter(Boolean).join(" · ")],
    ["People", b.attendees],
    ["Notes", b.notes],
    ["Repeats", b.series_id && "Every week"],
  ];
  return (
    <>
      <div>
        <DialogTitle className="pr-6 font-serif text-xl">{b.purpose}</DialogTitle>
        <DialogDescription className="mt-1">{fmtDay(b.booking_date, { weekday: "long", day: "numeric", month: "long" })}, {fmtSlot(b.start_min, b.end_min)}</DialogDescription>
      </div>
      <dl className="space-y-2 text-sm">
        {rows.filter(([, v]) => v).map(([k, v]) => <div key={k} className="grid grid-cols-[6rem_1fr]"><dt className="text-muted-foreground">{k}</dt><dd className="whitespace-pre-wrap break-words">{v}</dd></div>)}
      </dl>
      {canChange && (
        <div className="flex flex-wrap gap-2 border-t pt-4">
          <Button onClick={onEdit} disabled={busy}><Pencil className="h-4 w-4" />Change</Button>
          <Button variant="outline" onClick={() => cancel(false)} disabled={busy}><Trash2 className="h-4 w-4" />Cancel booking</Button>
          {b.series_id && <Button variant="outline" onClick={() => cancel(true)} disabled={busy}>Cancel this and later weeks</Button>}
        </div>
      )}
    </>
  );
}

function BookingForm({ initial, onDone }: { initial: Draft; onDone: (date?: string) => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState(initial);
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<Draft>) => setF((x) => ({ ...x, ...patch }));
  // A later start leaves less of the day, so the length is cut to what still fits.
  const longest = CLOSES - f.start;
  const length = Math.min(f.length, longest);
  const slot = { date: f.date, start: f.start, end: f.start + length };
  const { data: sameDay = [] } = useQuery({ ...bookingsQuery(f.date), enabled: !!f.date });
  const clash = sameDay.find((b) => b.id !== f.id && overlaps(b, slot));
  const problem = f.date ? (slotProblem(slot) ?? (clash ? blockedText(clash) : null)) : "Choose a date.";

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await saveBooking({ data: { id: f.id, ...slot, purpose: f.purpose, attendees: f.attendees ? Number(f.attendees) : null, notes: f.notes, weeks: f.weeks } });
      toast.success(f.id ? "Booking changed" : `Booked: ${fmtDay(f.date)}, ${fmtSlot(slot.start, slot.end)}`);
      onDone(f.date);
    } catch (err) { toast.error((err as Error).message); }
    setBusy(false);
    qc.invalidateQueries({ queryKey: ["room"] });
  }

  return (
    <form onSubmit={save} className="space-y-4">
      <div>
        <DialogTitle className="font-serif text-xl">{f.id ? "Change booking" : "Book the conference room"}</DialogTitle>
        <DialogDescription className="mt-1">The purpose and your name are shown to everyone who opens the calendar.</DialogDescription>
      </div>
      <Label text="Purpose of the event *"><Input required maxLength={200} autoFocus value={f.purpose} onChange={(e) => set({ purpose: e.target.value })} placeholder="e.g. Review meeting on UCF projects" /></Label>
      <div className="grid gap-3 sm:grid-cols-3">
        <Label text="Date *"><Input type="date" required min={indiaNow().date} value={f.date} onChange={(e) => set({ date: e.target.value })} /></Label>
        <Label text="Starts *">
          <select className={field} value={f.start} onChange={(e) => set({ start: Number(e.target.value) })}>
            {STARTS.map((s) => {
              const by = sameDay.some((b) => b.id !== f.id && overlaps(b, { date: f.date, start: s, end: s + STEP }));
              return <option key={s} value={s} disabled={by}>{fmtMin(s)}{by ? " (booked)" : ""}</option>;
            })}
          </select>
        </Label>
        <Label text="How long *">
          <select className={field} value={length} onChange={(e) => set({ length: Number(e.target.value) })}>
            {Array.from({ length: longest / STEP }, (_, i) => (i + 1) * STEP).map((m) => <option key={m} value={m}>{fmtLength(m)}</option>)}
          </select>
        </Label>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Label text="Number of people"><Input type="number" min={1} max={1000} value={f.attendees} onChange={(e) => set({ attendees: e.target.value })} /></Label>
        {!f.id && (
          <Label text="Repeat">
            <select className={field} value={f.weeks} onChange={(e) => set({ weeks: Number(e.target.value) })}>
              <option value={1}>Does not repeat</option>
              {Array.from({ length: MAX_WEEKS - 1 }, (_, i) => i + 2).map((w) => <option key={w} value={w}>Every week, {w} weeks</option>)}
            </select>
          </Label>
        )}
      </div>
      <Label text="Notes"><Textarea rows={2} maxLength={1000} value={f.notes} onChange={(e) => set({ notes: e.target.value })} placeholder="e.g. Projector needed, tea for 20" /></Label>
      <p role="status" className={`rounded-md px-3 py-2 text-sm ${problem ? "bg-alert/10" : "bg-completed/10"}`}>{problem ?? `Free: ${fmtDay(f.date)}, ${fmtSlot(slot.start, slot.end)}`}</p>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={() => onDone()}>Close</Button>
        <Button disabled={busy || !!problem}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}{f.id ? "Save changes" : "Book"}</Button>
      </div>
    </form>
  );
}

const Label = ({ text, children }: { text: string; children: React.ReactNode }) => <label className="block space-y-1 text-sm"><span className="font-medium">{text}</span>{children}</label>;
