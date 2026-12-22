// Conference room rules and date helpers, shared by the server and the pages.
// Dates are YYYY-MM-DD and times are minutes after midnight, always India time.
export const OPENS = 9 * 60;
export const CLOSES = 18 * 60;
export const STEP = 30;
export const MAX_WEEKS = 12;

export type Booking = {
  id: string;
  booking_date: string;
  start_min: number;
  end_min: number;
  purpose: string;
  attendees: number | null;
  notes: string | null;
  series_id: string | null;
  booked_by_name: string;
  vertical_name: string | null;
  /** Booked by the person asking. */
  mine: boolean;
};

export type Slot = { date: string; start: number; end: number };

const utc = (date: string) => new Date(`${date}T00:00:00Z`);
export const addDays = (date: string, n: number) => new Date(utc(date).getTime() + n * 86_400_000).toISOString().slice(0, 10);
const weekday = (date: string) => utc(date).getUTCDay(); // 0 = Sunday
export const isClosedDay = (date: string) => weekday(date) === 0;

/** Monday to Saturday of the week holding `date`. A Sunday belongs to the week ahead. */
export function weekOf(date: string) {
  const day = weekday(date);
  const monday = addDays(date, day === 0 ? 1 : 1 - day);
  return Array.from({ length: 6 }, (_, i) => addDays(monday, i));
}

/** Today's date and time of day in India, whatever the clock's own time zone. */
export function indiaNow(now = new Date()) {
  const t = new Date(now.getTime() + 330 * 60_000);
  return { date: t.toISOString().slice(0, 10), min: t.getUTCHours() * 60 + t.getUTCMinutes() };
}

/** 690 → "11:30 am" */
export const fmtMin = (m: number) => `${((Math.floor(m / 60) + 11) % 12) + 1}:${String(m % 60).padStart(2, "0")} ${m < 720 ? "am" : "pm"}`;
export const fmtSlot = (start: number, end: number) => `${fmtMin(start)} – ${fmtMin(end)}`;

/** 90 → "1 hour 30 minutes" */
export function fmtLength(m: number) {
  const h = Math.floor(m / 60);
  return [h && `${h} hour${h === 1 ? "" : "s"}`, m % 60 && `${m % 60} minutes`].filter(Boolean).join(" ");
}

export const fmtDay = (date: string, opts: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short" }) =>
  utc(date).toLocaleDateString("en-IN", { ...opts, timeZone: "UTC" });

/** A half-hour counts as past once it is over, so the one in progress can still be booked. */
export const isPast = (date: string, endOfSlot: number, now = indiaNow()) => date < now.date || (date === now.date && endOfSlot <= now.min);

/** Why a slot can't be booked at all, or null when it is allowed. Clashes are checked separately. */
export function slotProblem({ date, start, end }: Slot, now = indiaNow()) {
  if (start % STEP || end % STEP || end <= start) return "Choose a start time and how long the event is.";
  if (start < OPENS || end > CLOSES) return `The conference room is open from ${fmtMin(OPENS)} to ${fmtMin(CLOSES)}.`;
  if (isClosedDay(date)) return "The conference room is closed on Sundays.";
  if (isPast(date, start + STEP, now)) return "That time has already passed.";
  return null;
}

export const overlaps = (b: Pick<Booking, "booking_date" | "start_min" | "end_min">, s: Slot) => b.booking_date === s.date && b.start_min < s.end && b.end_min > s.start;

export const blockedText = (b: Pick<Booking, "booking_date" | "start_min" | "end_min" | "purpose" | "booked_by_name">) =>
  `${fmtDay(b.booking_date)}, ${fmtSlot(b.start_min, b.end_min)} is already booked for “${b.purpose}” by ${b.booked_by_name}.`;
