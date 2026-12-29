// The publication and output form. Its fields come from outputSections in lib/ra-output.
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { fmtDate } from "@/lib/data";
import { MARK_KEYS, MARKS, MAX_SIMILARITY, OUTPUT_TYPES, type MarkKey, type OutputType, type RaOutput } from "@/lib/ra";
import { choiceLabel, cleanOutput, DECLARATION, outputProblems, outputSections, words, type Field, type OutputDraft } from "@/lib/ra-output";
import { deleteDraft, raChoicesQuery, saveOutput } from "@/lib/ra.functions";
import { indiaNow } from "@/lib/room";
import { card, FileField, Labelled, ProofField, selectCls, type FileMap } from "./common";

const START: OutputDraft = { type: "research", data: { status: "Drafting" }, authors: [], marks: {} };

export function OutputForm({ output, files, raId }: { output: RaOutput | null; files: FileMap; raId: string }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data: choices } = useQuery(raChoicesQuery);
  const [d, setD] = useState<OutputDraft>(output ? { type: output.type, data: { ...output.data }, authors: output.authors, marks: output.marks } : START);
  const [started, setStarted] = useState(!!output);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const submitted = !!output && output.status !== "Drafting";
  const status = d.data["status"] ?? "Drafting";
  const problems = useMemo(() => outputProblems(cleanOutput(d), indiaNow().date), [d]);
  const left = Object.keys(problems).length;
  const shown = (key: string) => (tried ? problems[key] : undefined);
  const set = (key: string, v: string) => setD((x) => ({ ...x, data: { ...x.data, [key]: v } }));

  async function save() {
    setTried(true);
    if (left) {
      // No toast: it would cover the button, and the bar beside it already gives the number.
      setTimeout(() => document.querySelector("[data-problem]")?.scrollIntoView({ behavior: "smooth", block: "center" }), 50);
      return;
    }
    setBusy(true);
    try {
      const { id } = await saveOutput({ data: { id: output?.id ?? null, ...cleanOutput(d) } });
      toast.success(status === "Drafting" ? "Draft saved" : submitted ? "Changes saved" : "Submitted");
      await qc.invalidateQueries({ queryKey: ["ra"] });
      if (status === "Drafting") navigate({ to: "/app/research/outputs" });
      else navigate({ to: "/app/research/outputs/$id", params: { id }, search: { ra: raId } });
    } catch (e) { toast.error((e as Error).message); }
    setBusy(false);
  }
  async function remove() {
    if (!output || !confirm(`Delete the draft “${output.title}”?`)) return;
    try {
      await deleteDraft({ data: { id: output.id } });
      await qc.invalidateQueries({ queryKey: ["ra"] });
      navigate({ to: "/app/research/outputs" });
    } catch (e) { toast.error((e as Error).message); }
  }

  if (!started)
    return (
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {(Object.keys(OUTPUT_TYPES) as OutputType[]).map((t) => (
          <button key={t} type="button" onClick={() => { setD({ ...START, type: t }); setStarted(true); }} className="lift rounded-xl border bg-card p-5 text-left shadow-sm">
            <span className="font-serif text-base font-semibold">{OUTPUT_TYPES[t].label}</span>
            <span className="mt-1 block text-sm text-muted-foreground">Counts for the month{OUTPUT_TYPES[t].quarterly ? " and the quarter" : " only"}.</span>
            {t === "technical" && <span className="mt-2 block text-xs">If this is going to a journal or conference, choose Research paper.</span>}
          </button>
        ))}
      </div>
    );

  const control = (x: Field) => {
    const v = d.data[x.key] ?? "";
    const common = { value: v, "aria-invalid": !!shown(x.key), onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => set(x.key, e.target.value) };
    switch (x.kind) {
      case "long": return <><Textarea rows={x.key === "summary" ? 7 : 3} maxLength={20000} {...common} />{x.key === "summary" && <span className="block text-right text-xs tabular-nums text-muted-foreground">{words(v)} words</span>}</>;
      case "date": return <Input type="date" {...common} />;
      case "number": return <Input inputMode="decimal" {...common} />;
      case "link": return <Input type="url" placeholder="https://…" {...common} />;
      case "choice": return (
        <select className={selectCls} {...common}>
          {x.key !== "status" && <option value="">Choose</option>}
          {x.options!.map((o) => <option key={o} value={o} disabled={x.key === "status" && submitted && o === "Drafting"}>{choiceLabel(x.key, o)}</option>)}
        </select>
      );
      case "project": return (
        <select className={selectCls} {...common}>
          <option value="">Choose</option>
          <option value="none">None</option>
          {choices?.projects.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.unit})</option>)}
        </select>
      );
      case "file_or_link": return <ProofField file={d.data[`${x.key}_file`] || null} link={d.data[`${x.key}_link`] ?? ""} files={files} onChange={(p) => setD((s) => ({ ...s, data: { ...s.data, [`${x.key}_file`]: p.file ?? "", [`${x.key}_link`]: p.link } }))} />;
      case "tick": return null;
      case "text": return <Input maxLength={1000} {...common} />;
      default: return <FileField id={v} files={files} kind={x.kind} what="file" onChange={(id) => set(x.key, id ?? "")} />;
    }
  };

  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); void save(); }} className="space-y-5">
      <div className="flex flex-wrap items-center gap-3 rounded-lg border bg-card px-5 py-3 text-sm">
        <span className="font-medium">{OUTPUT_TYPES[d.type].label}</span>
        {!submitted && <button type="button" className="text-brand hover:underline" onClick={() => setStarted(false)}>Change type</button>}
        <span className="text-muted-foreground">{status === "Drafting" ? "A draft needs only a title. Choose another status when you submit, and every field marked * is checked." : "Every field marked * is compulsory."}</span>
      </div>
      {d.type === "technical" && <p className="rounded-lg border border-alert/50 bg-alert/10 px-4 py-2.5 text-sm">If this is going to a journal or conference, choose Research paper.</p>}
      {output?.high_similarity && <p className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-2.5 text-sm"><b>High similarity.</b> This does not count yet. To clear it, replace both the final file and the similarity report, and enter the new figure of {MAX_SIMILARITY}% or less.</p>}

      {outputSections(d).map((s) => (
        <section key={s.title} className={card}>
          <h2 className="border-b bg-muted/40 px-5 py-3 font-serif text-base font-semibold">{s.title}</h2>
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            {s.fields.map((x) =>
              x.kind === "tick" ? (
                <div key={x.key} className="text-sm sm:col-span-2" data-problem={shown(x.key) ? "" : undefined}>
                  <label className="flex items-start gap-3"><input type="checkbox" className="mt-0.5 h-4 w-4" checked={d.data[x.key] === "Yes"} onChange={(e) => set(x.key, e.target.checked ? "Yes" : "")} /><span>{DECLARATION}<span className="text-destructive"> *</span></span></label>
                  {shown(x.key) && <span className="mt-1 block text-xs text-destructive">{shown(x.key)}</span>}
                </div>
              ) : (
                <Labelled key={x.key} label={x.label} required={x.required} hint={x.hint} problem={shown(x.key)} group={["file", "pdf", "word_pdf", "file_or_link"].includes(x.kind)} wide={["title", "project"].includes(x.key) || x.kind === "long"}>{control(x)}</Labelled>
              ),
            )}
            {s.title === "Your part" && d.data["role"] !== "Only author" && <Authors d={d} setD={setD} raId={raId} problem={shown("authors")} />}
            {s.title === "Originality check" && Number(d.data["similarity"]) > MAX_SIMILARITY && <p className="rounded-md bg-alert/10 px-3 py-2 text-sm sm:col-span-2">Above {MAX_SIMILARITY}%, the entry is saved but flagged “High similarity”. It won't count until you upload a corrected file and a new report at {MAX_SIMILARITY}% or less.</p>}
          </div>
        </section>
      ))}
      {OUTPUT_TYPES[d.type].marked && <MarksForm d={d} setD={setD} problem={(k) => shown(`mark_${k}`)} />}

      <div className="sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center justify-end gap-3 border-t bg-card/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-xl sm:border">
        <span role="status" className={`mr-auto text-sm ${tried && left ? "font-medium text-destructive" : "text-muted-foreground"}`}>{status === "Drafting" ? "Saving as a draft" : left ? `${left} ${left === 1 ? "field needs" : "fields need"} attention` : "Ready to submit"}</span>
        {output && !submitted && <Button type="button" variant="ghost" onClick={remove}><Trash2 className="h-4 w-4" />Delete draft</Button>}
        <Button disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}{status === "Drafting" ? "Save draft" : submitted ? "Save changes" : "Submit"}</Button>
      </div>
      {output && <p className="text-xs text-muted-foreground">Last saved {fmtDate(output.updated_at)}.{submitted && " Changes after submission are recorded in the log."}</p>}
    </form>
  );
}

type Part = { d: OutputDraft; setD: React.Dispatch<React.SetStateAction<OutputDraft>> };

function Authors({ d, setD, raId, problem }: Part & { raId: string; problem: string | undefined }) {
  const { data: choices } = useQuery(raChoicesQuery);
  const put = (i: number, patch: Partial<OutputDraft["authors"][number]>) => setD((x) => ({ ...x, authors: x.authors.map((a, j) => (j === i ? { ...a, ...patch } : a)) }));
  const add = (a: OutputDraft["authors"][number]) => setD((x) => ({ ...x, authors: [...x.authors, a] }));
  const hasRa = d.authors.some((a) => a.person_id);
  return (
    <div className="space-y-2 text-sm sm:col-span-2" data-problem={problem ? "" : undefined}>
      <div className="font-medium">Other authors<span className="text-destructive"> *</span></div>
      {d.authors.map((a, i) => (
        <div key={i} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
          <Input aria-label="Author's name" placeholder="Name" value={a.name} disabled={!!a.person_id} onChange={(e) => put(i, { name: e.target.value })} />
          <Input aria-label="Author's organisation" placeholder="Organisation" value={a.organisation} disabled={!!a.person_id} onChange={(e) => put(i, { organisation: e.target.value })} />
          <Button type="button" variant="ghost" size="icon" aria-label="Remove author" onClick={() => setD((x) => ({ ...x, authors: x.authors.filter((_, j) => j !== i) }))}><Trash2 className="h-4 w-4" /></Button>
        </div>
      ))}
      <div className="flex flex-wrap gap-2">
        <select className={`${selectCls} sm:w-72`} aria-label="Add a NIUM author" value="" onChange={(e) => {
          const ra = choices?.associates.find((p) => p.id === e.target.value);
          const officer = choices?.officers.find((o) => o.id === e.target.value);
          if (ra) add({ name: ra.name, organisation: "NIUM", person_id: ra.id });
          else if (officer) add({ name: officer.name, organisation: "NIUM", person_id: null });
        }}>
          <option value="">Add from NIUM staff</option>
          <optgroup label="Research Associates">{choices?.associates.filter((p) => p.id !== raId).map((p) => <option key={p.id} value={p.id} disabled={hasRa}>{p.name} ({p.unit})</option>)}</optgroup>
          <optgroup label="Officers">{choices?.officers.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</optgroup>
        </select>
        <Button type="button" variant="outline" onClick={() => add({ name: "", organisation: "", person_id: null })}><Plus className="h-4 w-4" />Add someone else</Button>
      </div>
      {problem ? <p className="text-xs text-destructive">{problem}</p> : <p className="text-xs text-muted-foreground">If there are none, choose “Only author” as your role. One other RA can share an output: it then counts for both, and they add their own contribution.</p>}
    </div>
  );
}

function MarksForm({ d, setD, problem }: Part & { problem: (k: MarkKey) => string | undefined }) {
  const total = MARK_KEYS.reduce((a, k) => a + (d.marks[k]?.mark ?? 0), 0);
  const put = (k: MarkKey, patch: Partial<{ mark: number | null; reason: string }>) => setD((x) => ({ ...x, marks: { ...x.marks, [k]: { mark: null, reason: "", ...x.marks[k], ...patch } } }));
  return (
    <section className={card}>
      <header className="flex items-baseline justify-between border-b bg-muted/40 px-5 py-3"><h2 className="font-serif text-base font-semibold">Self-marks</h2><span className="text-sm font-semibold tabular-nums">{total} of 100</span></header>
      <div className="divide-y">
        {MARK_KEYS.map((k) => (
          <div key={k} className="grid gap-2 px-5 py-3 text-sm sm:grid-cols-[1fr_6rem_2fr] sm:items-center" data-problem={problem(k) ? "" : undefined}>
            <span className="font-medium">{MARKS[k].label}<span className="text-destructive"> *</span><span className="block text-xs font-normal text-muted-foreground">Out of {MARKS[k].max}</span></span>
            <Input type="number" min={0} max={MARKS[k].max} step={1} aria-label={`${MARKS[k].label}: marks`} value={d.marks[k]?.mark ?? ""} onChange={(e) => put(k, { mark: e.target.value === "" ? null : Number(e.target.value) })} />
            <Input maxLength={500} aria-label={`${MARKS[k].label}: reason`} placeholder="Reason, in one line" value={d.marks[k]?.reason ?? ""} onChange={(e) => put(k, { reason: e.target.value })} />
            {problem(k) && <p className="text-xs text-destructive sm:col-span-3">{problem(k)}</p>}
          </div>
        ))}
      </div>
    </section>
  );
}
