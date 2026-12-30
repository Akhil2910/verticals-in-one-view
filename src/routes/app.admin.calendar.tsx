import { createFileRoute, redirect } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { ChevronLeft, ChevronRight, Pencil, Plus, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/projects";
import { card, Empty, Labelled, selectCls } from "@/components/ra/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { homeFor } from "@/lib/data";
import { fmtDay, indiaNow } from "@/lib/room";
import type { Holiday } from "@/lib/work";
import { deleteHoliday, holidaysQuery, saveHoliday } from "@/lib/work.functions";

export const Route = createFileRoute("/app/admin/calendar")({
  head: () => ({ meta: [{ title: "Holiday calendar · Program Monitoring Center" }] }),
  beforeLoad: ({ context }) => {
    if (context.me.role !== "admin") throw redirect({ to: homeFor(context.me.role) });
  },
  component: HolidayCalendar,
});

const blank = { id: null as string | null, day: "", name: "", optional: false };

function HolidayCalendar() {
  const qc = useQueryClient();
  // The 2027 calendar is the first one loaded.
  const [year, setYear] = useState(String(Math.max(2027, Number(indiaNow().date.slice(0, 4)))));
  const { data = [], error, isPending } = useQuery(holidaysQuery(year));
  const [f, setF] = useState(blank);
  const [busy, setBusy] = useState(false);
  const refresh = () => Promise.all([qc.invalidateQueries({ queryKey: ["work"] }), qc.invalidateQueries({ queryKey: ["ra"] })]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await saveHoliday({ data: f });
      toast.success(f.id ? "Holiday changed" : "Holiday added");
      setYear(f.day.slice(0, 4));
      setF(blank);
      await refresh();
    } catch (err) { toast.error((err as Error).message); }
    setBusy(false);
  }
  async function remove(h: Holiday) {
    if (!confirm(`Delete “${h.name}” on ${fmtDay(h.day)}?`)) return;
    try {
      await deleteHoliday({ data: { id: h.id } });
      if (f.id === h.id) setF(blank);
      await refresh();
    } catch (err) { toast.error((err as Error).message); }
  }

  const list = (title: string, hint: string, rows: Holiday[]) => (
    <section className={card}>
      <header className="border-b bg-muted/40 px-5 py-3"><h2 className="font-serif text-base font-semibold">{title} <span className="font-sans text-sm font-normal text-muted-foreground">({rows.length})</span></h2><p className="text-xs text-muted-foreground">{hint}</p></header>
      {!rows.length && !isPending && <Empty>None for {year} yet.</Empty>}
      <ul className="divide-y text-sm">
        {rows.map((h) => (
          <li key={h.id} className="row-hover flex items-center gap-3 px-5 py-1.5">
            <span className="w-28 shrink-0 tabular-nums text-muted-foreground">{fmtDay(h.day)}</span><span className="min-w-0 flex-1">{h.name}</span>
            <Button variant="ghost" size="icon" aria-label={`Edit ${h.name}`} onClick={() => { setF({ ...h }); window.scrollTo({ top: 0, behavior: "smooth" }); }}><Pencil className="h-4 w-4" /></Button>
            <Button variant="ghost" size="icon" aria-label={`Delete ${h.name}`} onClick={() => remove(h)}><Trash2 className="h-4 w-4" /></Button>
          </li>
        ))}
      </ul>
    </section>
  );

  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Administration" title="Holiday calendar" description="Daily reports are not expected on general holidays, Sundays and second Saturdays.">
        <div className="flex items-center gap-1"><Button variant="outline" size="icon" aria-label="Previous year" onClick={() => setYear(String(Number(year) - 1))}><ChevronLeft className="h-4 w-4" /></Button><span className="w-16 text-center font-serif text-lg font-semibold tabular-nums">{year}</span><Button variant="outline" size="icon" aria-label="Next year" onClick={() => setYear(String(Number(year) + 1))}><ChevronRight className="h-4 w-4" /></Button></div>
      </PageHeader>
      <form onSubmit={save} className={`${card} grid gap-4 p-5 sm:grid-cols-[10rem_minmax(0,1fr)_10rem_auto] sm:items-end`}>
        <Labelled label="Day" required><Input type="date" required value={f.day} onChange={(e) => setF({ ...f, day: e.target.value })} /></Labelled>
        <Labelled label="Name" required><Input required maxLength={120} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Labelled>
        <Labelled label="Kind"><select className={selectCls} value={f.optional ? "1" : ""} onChange={(e) => setF({ ...f, optional: !!e.target.value })}><option value="">General</option><option value="1">Optional</option></select></Labelled>
        <div className="flex gap-2"><Button disabled={busy}>{f.id ? "Save change" : <><Plus className="h-4 w-4" />Add</>}</Button>{f.id && <Button type="button" variant="ghost" onClick={() => setF(blank)}>Cancel</Button>}</div>
      </form>
      {error && <p className="rounded-lg border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm">{error.message}</p>}
      {year === "2027" && <p className="text-sm text-muted-foreground">Loaded from the Government of Telangana calendar, G.O.Rt.No.1743 dated 28-11-2026. Change a date here if the government moves a holiday that depends on the moon.</p>}
      <div className="grid items-start gap-5 lg:grid-cols-2">
        {list("General holidays", "The office is closed.", data.filter((h) => !h.optional))}
        {list("Optional holidays", "The office is open. Shown as a dot in the calendars.", data.filter((h) => h.optional))}
      </div>
    </div>
  );
}
