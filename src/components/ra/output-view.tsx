// One output as others read it, with the Reporting Officer's corrections beside the RA's values.
import { Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Check, Pencil } from "lucide-react";
import { PageHeader } from "@/components/projects";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { fmtDate } from "@/lib/data";
import { MARK_KEYS, MARKS, OUTPUT_TYPES, ownValue, placeOf, type RaOutput } from "@/lib/ra";
import { choiceLabel, isFileField, outputSections, ROLES, type Field } from "@/lib/ra-output";
import { correctOutput, markChecked, saveMyPart, type RaRecord } from "@/lib/ra.functions";
import { card, FileLink, fileMap, Labelled, OutLink, Proof, selectCls, Tag } from "./common";
import { ChangeLog } from "./log";
import { isSelfDeclared, marksText, scoreText } from "./record";

type Fix = { field: string; label: string; value: string; hint: string; choices?: string[] };
const CORRECTABLE = ["scopus", "conf_scopus", "impact_factor", "impact_year"];

export function OutputView({ o, record }: { o: RaOutput; record: RaRecord }) {
  const [fix, setFix] = useState<Fix | null>(null);
  const qc = useQueryClient();
  const files = fileMap(record.files);
  const owner = record.own && o.person_id === record.person.id;
  const partner = record.own && o.co_person_id === record.person.id;
  // Joint outputs are corrected by the Reporting Officer of the RA who entered them.
  const canCorrect = record.corrects && o.person_id === record.person.id;
  const correction = (field: string) => o.corrections.find((c) => c.field === field);

  async function check(checked: boolean) {
    try {
      await markChecked({ data: { id: o.id, checked } });
      await qc.invalidateQueries({ queryKey: ["ra"] });
    } catch (e) { toast.error((e as Error).message); }
  }

  const value = (x: Field) => {
    if (x.kind === "file_or_link") return <Proof file={o.data[`${x.key}_file`]} link={o.data[`${x.key}_link`]} files={files} />;
    const v = o.data[x.key];
    if (CORRECTABLE.includes(x.key)) {
      const field = (x.key === "conf_scopus" ? "scopus" : x.key) as "scopus" | "impact_factor" | "impact_year";
      return <Corrected own={v ?? ""} c={correction(field)} {...(canCorrect ? { onFix: () => setFix(fixFor(o, field)) } : {})} />;
    }
    if (!v) return "—";
    if (isFileField(x.kind)) return files[v] ? <FileLink file={files[v]} /> : "File";
    if (x.kind === "date") return fmtDate(v);
    if (x.kind === "project") return o.data["project_name"] ?? "—";
    if (x.kind === "link" || /^https?:\/\//.test(v)) return <OutLink href={v} />;
    if (x.kind === "tick") return "Declared";
    return choiceLabel(x.key, v);
  };

  return (
    <div className="space-y-5">
      <PageHeader eyebrow={OUTPUT_TYPES[o.type].label} title={o.title} description={<>{o.person_name}{o.co_name && ` and ${o.co_name}`} · <Link to="/app/research/$id" params={{ id: record.person.id }} className="text-brand hover:underline">Back to {record.own ? "my page" : record.person.name}</Link></>}>
        {canCorrect && (o.checked_at ? <Button variant="outline" onClick={() => check(false)}>Remove “Checked”</Button> : <Button onClick={() => check(true)}><Check className="h-4 w-4" />Checked</Button>)}
        {owner && <Button asChild><Link to="/app/research/outputs/$id" params={{ id: o.id }} search={{ edit: true }}><Pencil className="h-4 w-4" />Edit</Link></Button>}
      </PageHeader>

      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label={o.type === "policy" ? "How far accepted" : "Publication score"} value={scoreText(o, record.scores)} />
        <Stat label="Self-marks" value={marksText(o)} />
        <div className="rounded-xl border bg-card px-5 py-4 text-sm shadow-sm">
          <div className="text-xs text-muted-foreground">Standing</div>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            <Tag tone="blue">{o.status}</Tag>
            {o.high_similarity && <Tag tone="red">High similarity</Tag>}
            {isSelfDeclared(o) ? <Tag tone="plain">Self-declared</Tag> : o.checked_at ? <Tag tone="green">Checked by {o.checked_by_name}, {fmtDate(o.checked_at)}</Tag> : <Tag tone="green">Corrected</Tag>}
          </div>
        </div>
      </div>

      {partner && <MyPart o={o} />}

      <article className={card}>
        {outputSections(o).map((s) => (
          <section key={s.title} className="border-b last:border-b-0">
            <h3 className="bg-muted/20 px-5 pt-3 text-[0.6875rem] font-semibold uppercase tracking-[0.15em] text-brand">{s.title === "Your part" ? `Part played by ${o.person_name}` : s.title}</h3>
            <dl className="divide-y px-5">
              {s.fields.map((x) => <Row key={x.key} k={x.kind === "tick" ? "Declaration" : x.label.replace(/^Your (.)/, (_, c: string) => c.toUpperCase())}>{value(x)}</Row>)}
              {s.title === "Your part" && <Row k="Other authors">{o.authors.length ? o.authors.map((a) => `${a.name}, ${a.organisation}`).join("\n") : "None"}</Row>}
              {s.title === "Your part" && o.co_name && <Row k={`Part played by ${o.co_name}`}>{o.co_role ? `${o.co_role}\n${o.co_contribution}` : "Not entered yet"}</Row>}
              {/* An officer can add an impact factor the RA said the journal doesn't have. */}
              {s.title === "Journal" && o.data["has_impact"] !== "Yes" && (canCorrect || correction("impact_factor")) && (["impact_factor", "impact_year"] as const).map((f) => <Row key={f} k={f === "impact_factor" ? "Impact factor" : "Year of that impact factor"}><Corrected own="" c={correction(f)} {...(canCorrect ? { onFix: () => setFix(fixFor(o, f)) } : {})} /></Row>)}
            </dl>
          </section>
        ))}
        {OUTPUT_TYPES[o.type].marked && (
          <section>
            <h3 className="bg-muted/20 px-5 pt-3 text-[0.6875rem] font-semibold uppercase tracking-[0.15em] text-brand">Self-marks</h3>
            <dl className="divide-y px-5">
              {MARK_KEYS.map((k) => (
                <Row key={k} k={`${MARKS[k].label} (${MARKS[k].max})`}>
                  <Corrected own={o.marks[k]?.mark != null ? String(o.marks[k]!.mark) : ""} c={correction(k)} {...(canCorrect ? { onFix: () => setFix({ field: k, label: MARKS[k].label, value: correction(k)?.value ?? String(o.marks[k]?.mark ?? ""), hint: `Whole number from 0 to ${MARKS[k].max}` }) } : {})} />
                  <div className="text-muted-foreground">{o.marks[k]?.reason}</div>
                </Row>
              ))}
            </dl>
          </section>
        )}
      </article>
      <ChangeLog log={record.log.filter((l) => l.record_id === o.id)} files={files} />
      <Dialog open={!!fix} onOpenChange={(open) => !open && setFix(null)}><DialogContent>{fix && <FixForm fix={fix} id={o.id} onDone={() => setFix(null)} />}</DialogContent></Dialog>
    </div>
  );
}

function fixFor(o: RaOutput, field: "scopus" | "impact_factor" | "impact_year"): Fix {
  const value = o.corrections.find((c) => c.field === field)?.value ?? ownValue(o, field);
  if (field === "scopus") return { field, value, label: placeOf(o) === "conference" ? "Proceedings Scopus-indexed" : "Scopus-indexed", hint: "", choices: ["Yes", "No"] };
  return { field, value, label: field === "impact_factor" ? "Impact factor" : "Year of the impact factor", hint: "Leave empty if the journal has none" };
}

const Row = ({ k, children }: { k: string; children: React.ReactNode }) => (
  <div className="grid gap-1 py-2.5 text-sm sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] sm:gap-4"><dt className="text-muted-foreground">{k}</dt><dd className="min-w-0 whitespace-pre-wrap break-words">{children}</dd></div>
);
const Stat = ({ label, value }: { label: string; value: string }) => <div className="rounded-xl border bg-card px-5 py-4 shadow-sm"><div className="text-xs text-muted-foreground">{label}</div><div className="mt-1 font-serif text-xl font-semibold">{value}</div></div>;

/** The RA's value and, when corrected, the officer's with name, date and reason. */
function Corrected({ own, c, onFix }: { own: string; c: RaOutput["corrections"][number] | undefined; onFix?: () => void }) {
  return (
    <div className="flex flex-wrap items-start gap-x-3 gap-y-1">
      <div className="min-w-0 flex-1">
        {c ? <><span className="font-semibold">RA {own || "none"}, corrected to {c.value || "none"}</span><div className="text-xs text-muted-foreground">{c.by_name}, {fmtDate(c.at)}: {c.reason}</div></> : <span className="font-medium">{own || "—"}</span>}
      </div>
      {onFix && <button type="button" onClick={onFix} className="no-print text-xs font-medium text-brand hover:underline">Correct</button>}
    </div>
  );
}

function FixForm({ fix, id, onDone }: { fix: Fix; id: string; onDone: () => void }) {
  const [value, setValue] = useState(fix.value);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await correctOutput({ data: { id, field: fix.field, value, reason } });
      await qc.invalidateQueries({ queryKey: ["ra"] });
      toast.success("Corrected");
      onDone();
    } catch (err) { toast.error((err as Error).message); setBusy(false); }
  }
  return (
    <form onSubmit={save} className="space-y-4">
      <div><DialogTitle className="font-serif text-xl">Correct: {fix.label}</DialogTitle><DialogDescription className="mt-1">Both values stay on the page, with your name and today's date.</DialogDescription></div>
      <Labelled label="Correct value" hint={fix.hint}>
        {fix.choices ? <select className={selectCls} value={value} onChange={(e) => setValue(e.target.value)}>{fix.choices.map((c) => <option key={c}>{c}</option>)}</select> : <Input inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} />}
      </Labelled>
      <Labelled label="Reason" required><Textarea required rows={3} maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} /></Labelled>
      <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={onDone}>Close</Button><Button disabled={busy}>Save correction</Button></div>
    </form>
  );
}

/** The second RA of a joint output writes only their own part. */
function MyPart({ o }: { o: RaOutput }) {
  const [role, setRole] = useState(o.co_role ?? "Co-author");
  const [contribution, setContribution] = useState(o.co_contribution ?? "");
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await saveMyPart({ data: { id: o.id, role: role as (typeof ROLES)[number], contribution } });
      await qc.invalidateQueries({ queryKey: ["ra"] });
      toast.success("Saved");
    } catch (err) { toast.error((err as Error).message); }
    setBusy(false);
  }
  return (
    <form onSubmit={save} className={`${card} space-y-4 p-5`}>
      <div><h2 className="font-serif text-base font-semibold">Your part in this work</h2><p className="text-sm text-muted-foreground">{o.person_name} entered this output and it counts for you both. Write what you did yourself.</p></div>
      <div className="sm:w-72"><Labelled label="Your role" required><select className={selectCls} value={role} onChange={(e) => setRole(e.target.value)}>{ROLES.filter((r) => r !== "Only author").map((r) => <option key={r}>{r}</option>)}</select></Labelled></div>
      <Labelled label="Your contribution" required><Textarea required rows={3} value={contribution} onChange={(e) => setContribution(e.target.value)} /></Labelled>
      <div className="flex justify-end"><Button disabled={busy}>Save my part</Button></div>
    </form>
  );
}
