import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { card, fileMap, Labelled, Proof, ProofField, selectCls, type FileMap } from "@/components/ra/common";
import { ownPage } from "@/components/ra/own";
import { PageHeader } from "@/components/projects";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { addMonths, COUNTING_FROM, monthOf, monthPeriod, monthsBetween, PAST_KINDS, type RaPastWork } from "@/lib/ra";
import { deletePastWork, raChoicesQuery, raQuery, savePastWork } from "@/lib/ra.functions";

export const Route = createFileRoute("/app/research/past")({
  head: () => ({ meta: [{ title: "Past work · Program Monitoring Center" }] }),
  ...ownPage,
  component: Past,
});

function Past() {
  const { me } = Route.useRouteContext();
  const { data } = useSuspenseQuery(raQuery(me.raId!));
  const [form, setForm] = useState<{ month: string; entry: RaPastWork | null } | null>(null);
  const qc = useQueryClient();
  const files = fileMap(data.files);
  const last = [addMonths(monthOf(COUNTING_FROM), -1), monthOf(data.today)].sort()[0]!;
  const first = monthOf(data.person.joining_date);
  const months = first <= last ? monthsBetween(first, last).reverse() : [];
  const empty = months.filter((m) => !data.past.some((p) => p.month === m)).length;

  async function remove(p: RaPastWork) {
    if (!confirm(`Delete “${p.title}”?`)) return;
    try {
      await deletePastWork({ data: { id: p.id } });
      await qc.invalidateQueries({ queryKey: ["ra"] });
    } catch (e) { toast.error((e as Error).message); }
  }

  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Research Associate" title="Past work" description="Work done from your joining month to December 2026. Past publications go under Publications & outputs." />
      {months.length > 0 && <p className="text-sm text-muted-foreground">{empty ? `${empty} of ${months.length} months have no entry. Please fill them in within three weeks.` : "Every month has an entry."}</p>}
      <div className={`${card} divide-y`}>
        {!months.length && <p className="px-5 py-8 text-center text-sm text-muted-foreground">You joined after the tracker began, so there is no past work to add.</p>}
        {months.map((m) => {
          const rows = data.past.filter((p) => p.month === m);
          return (
            <section key={m} className={`grid gap-3 px-5 py-4 sm:grid-cols-[10rem_1fr] ${rows.length ? "" : "bg-muted/30"}`}>
              <div className="flex items-start justify-between gap-2 sm:block"><h2 className="font-serif font-semibold">{monthPeriod(m).label}</h2><Button variant="ghost" size="sm" className="sm:-ml-3" onClick={() => setForm({ month: m, entry: null })}><Plus className="h-4 w-4" />Add work</Button></div>
              <div className="space-y-3 text-sm">
                {!rows.length && <p className="text-muted-foreground">No entry</p>}
                {rows.map((p) => (
                  <div key={p.id} className="flex flex-wrap items-start gap-3">
                    <div className="min-w-0 flex-1 basis-60"><div className="font-medium">{p.title}</div><div className="whitespace-pre-wrap text-muted-foreground">{p.description}</div><div className="text-xs text-muted-foreground">{p.kind}, given by {p.given_by_name}</div></div>
                    <div className="max-w-xs"><Proof file={p.proof_file} link={p.proof_link} files={files} /></div>
                    <div className="flex"><Button variant="ghost" size="icon" aria-label={`Edit ${p.title}`} onClick={() => setForm({ month: m, entry: p })}><Pencil className="h-4 w-4" /></Button><Button variant="ghost" size="icon" aria-label={`Delete ${p.title}`} onClick={() => remove(p)}><Trash2 className="h-4 w-4" /></Button></div>
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>
      <Dialog open={!!form} onOpenChange={(o) => !o && setForm(null)}><DialogContent className="max-h-[92dvh] overflow-y-auto">{form && <PastForm {...form} months={months} files={files} onDone={() => setForm(null)} />}</DialogContent></Dialog>
    </div>
  );
}

function PastForm({ month, entry, months, files, onDone }: { month: string; entry: RaPastWork | null; months: string[]; files: FileMap; onDone: () => void }) {
  const { data: choices } = useQuery(raChoicesQuery);
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState({ month: entry?.month ?? month, kind: entry?.kind ?? "Project", title: entry?.title ?? "", description: entry?.description ?? "", given_by_name: entry?.given_by_name ?? "", proof_link: entry?.proof_link ?? "", proof_file: entry?.proof_file ?? null });
  const set = (patch: Partial<typeof f>) => setF((x) => ({ ...x, ...patch }));
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await savePastWork({ data: { id: entry?.id ?? null, ...f, proof_link: f.proof_link || null } });
      toast.success("Saved");
      await qc.invalidateQueries({ queryKey: ["ra"] });
      onDone();
    } catch (err) { toast.error((err as Error).message); setBusy(false); }
  }
  return (
    <form onSubmit={save} className="space-y-4">
      <div><DialogTitle className="font-serif text-xl">{entry ? "Change past work" : "Add past work"}</DialogTitle><DialogDescription className="mt-1">Without proof, the entry is labelled “Self-declared”.</DialogDescription></div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Labelled label="Month" required><select className={selectCls} value={f.month} onChange={(e) => set({ month: e.target.value })}>{months.map((m) => <option key={m} value={m}>{monthPeriod(m).label}</option>)}</select></Labelled>
        <Labelled label="Kind of work" required><select className={selectCls} value={f.kind} onChange={(e) => set({ kind: e.target.value as RaPastWork["kind"] })}>{PAST_KINDS.map((k) => <option key={k}>{k}</option>)}</select></Labelled>
      </div>
      <Labelled label="Title" required><Input required maxLength={300} value={f.title} onChange={(e) => set({ title: e.target.value })} /></Labelled>
      <Labelled label="Description" required><Textarea required rows={3} maxLength={5000} value={f.description} onChange={(e) => set({ description: e.target.value })} /></Labelled>
      <Labelled label="Given by" required hint="Choose an officer, or type the name of one who has left"><Input required maxLength={200} list="ra-officers" value={f.given_by_name} onChange={(e) => set({ given_by_name: e.target.value })} /></Labelled>
      <datalist id="ra-officers">{choices?.officers.map((o) => <option key={o.id} value={o.name} />)}</datalist>
      <Labelled label="Proof" group><ProofField file={f.proof_file} link={f.proof_link} files={files} onChange={(v) => set({ proof_file: v.file, proof_link: v.link })} /></Labelled>
      <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={onDone}>Close</Button><Button disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Save</Button></div>
    </form>
  );
}
