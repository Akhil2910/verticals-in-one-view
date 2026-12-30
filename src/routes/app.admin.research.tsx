import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Download, KeyRound, Loader2, Pencil, Plus, Trash2, Upload } from "lucide-react";
import { card, Empty, Labelled, selectCls } from "@/components/ra/common";
import { FileDrop } from "@/components/file-drop";
import { PageHeader } from "@/components/projects";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { fmtDate, verticalsQuery, type Vertical } from "@/lib/data";
import { DEFAULT_SCORES, SCORE_LABELS, type RaPerson, type ScoreSettings } from "@/lib/ra";
import { addLeave, createRaLogin, deleteLeave, importPeople, raAdminQuery, savePerson, saveScores } from "@/lib/ra-admin.functions";
import { IMPORT_HEADER, readPeople, type ImportRow } from "@/lib/ra-import";
import { downloadXlsx } from "@/lib/xlsx";

export const Route = createFileRoute("/app/admin/research")({
  head: () => ({ meta: [{ title: "RA tracker settings · Program Monitoring Center" }] }),
  beforeLoad: ({ context }) => {
    if (context.me.role !== "admin") throw redirect({ to: "/app/dashboard" });
  },
  loader: ({ context }) => Promise.all([context.queryClient.ensureQueryData(raAdminQuery), context.queryClient.ensureQueryData(verticalsQuery)]),
  component: Settings,
});

type Login = { name: string; email: string; password: string };
type Officer = { id: string; name: string; email: string };

function Settings() {
  const { data } = useSuspenseQuery(raAdminQuery);
  const { data: verticals } = useSuspenseQuery(verticalsQuery);
  const [editing, setEditing] = useState<RaPerson | null>(null);
  const [importing, setImporting] = useState(false);
  const [adding, setAdding] = useState(false);
  const [logins, setLogins] = useState<Login[]>([]);
  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Administration" title="RA tracker settings" description="Names, units, Reporting Officers, leave and publication scores." />
      <Tabs defaultValue="people">
        <TabsList><TabsTrigger value="people">People</TabsTrigger><TabsTrigger value="leave">Leave</TabsTrigger><TabsTrigger value="scores">Scores</TabsTrigger></TabsList>
        <TabsContent value="people" className="space-y-4 pt-3">
          <div className="flex flex-wrap gap-2"><Button onClick={() => setAdding(true)}><Plus className="h-4 w-4" />Add a person</Button><Button variant="outline" onClick={() => setImporting(true)}><Upload className="h-4 w-4" />Load from Excel</Button></div>
          <p className="text-sm text-muted-foreground">Reporting Officers need a login first. Make it under Manage users, with the role Reporting Officer, Vertical Head or Official.</p>
          {data.waiting.length > 0 && (
            <div className={card}>
              <h2 className="border-b bg-muted/40 px-5 py-3 text-sm font-medium">Login made, details not filled in yet</h2>
              <ul className="divide-y text-sm">{data.waiting.map((w) => <li key={w.id} className="flex flex-wrap justify-between gap-2 px-5 py-2.5"><span className="font-medium">{w.name}<span className="font-normal text-muted-foreground">{w.designation && `, ${w.designation}`}</span></span><span className="text-muted-foreground">{w.email}</span></li>)}</ul>
            </div>
          )}
          <div className={`${card} overflow-x-auto`}>
            <table className="w-full text-sm">
              <thead className="text-left text-[11px] uppercase tracking-wide text-muted-foreground"><tr className="border-b">{["Name", "Unit", "Reporting Officer", "Joined", "Login", ""].map((h) => <th key={h} className="px-4 py-2.5 font-semibold">{h}</th>)}</tr></thead>
              <tbody>
                {!data.people.length && <tr><td colSpan={6}><Empty>No Research Associates yet.</Empty></td></tr>}
                {data.people.map((p) => (
                  <tr key={p.id} className="row-hover border-b last:border-b-0">
                    <td className="px-4 py-3 font-medium">{p.name}<div className="text-xs font-normal text-muted-foreground">{p.designation}{p.left_on && `, left on ${fmtDate(p.left_on)}`}</div></td>
                    <td className="px-4 py-3">{p.unit}</td>
                    <td className="px-4 py-3">{p.reporting_officer ?? <span className="font-medium text-destructive">Not set</span>}</td>
                    <td className="whitespace-nowrap px-4 py-3">{fmtDate(p.joining_date)}</td>
                    <td className="px-4 py-3">{p.email ?? <span className="text-muted-foreground">No login</span>}</td>
                    <td className="px-4 py-3 text-right"><Button variant="ghost" size="sm" onClick={() => setEditing(p)}><Pencil className="h-4 w-4" />Edit</Button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </TabsContent>
        <TabsContent value="leave" className="pt-3"><Leave people={data.people} leave={data.leave.filter((l) => l.person_id)} /></TabsContent>
        <TabsContent value="scores" className="pt-3"><Scores key={data.scores[0]?.applies_from ?? "default"} current={data.scores[0]?.scores ?? DEFAULT_SCORES} since={data.scores[0]} /></TabsContent>
      </Tabs>
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}><DialogContent className="max-h-[92dvh] overflow-y-auto">{editing && <PersonForm p={editing} verticals={verticals} officers={data.officers} onDone={(l) => { setEditing(null); if (l) setLogins([l]); }} />}</DialogContent></Dialog>
      <Dialog open={adding} onOpenChange={setAdding}><DialogContent>{adding && <LoginForm officers={data.officers} onDone={(l) => { setAdding(false); setLogins([l]); }} />}</DialogContent></Dialog>
      <Dialog open={importing} onOpenChange={setImporting}><DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-2xl"><Import verticals={verticals} officers={data.officers} onDone={(l) => { setImporting(false); setLogins(l); }} /></DialogContent></Dialog>
      {/* Not closed by a stray click: the passwords are never shown again. */}
      <Dialog open={!!logins.length} onOpenChange={(o) => !o && setLogins([])}><DialogContent onInteractOutside={(e) => e.preventDefault()} className="max-h-[92dvh] overflow-y-auto sm:max-w-xl"><Logins logins={logins} /></DialogContent></Dialog>
    </div>
  );
}

function Logins({ logins }: { logins: Login[] }) {
  return (
    <div className="space-y-4">
      <div><DialogTitle className="flex items-center gap-2 font-serif text-xl"><KeyRound className="h-5 w-5 text-brand" />Temporary passwords</DialogTitle><DialogDescription className="mt-1">Save these now, as they are not shown again. Each person chooses their own password at first sign-in.</DialogDescription></div>
      <table className="w-full text-sm"><tbody>{logins.map((l) => <tr key={l.email} className="border-b"><td className="py-2 pr-3">{l.name}<div className="text-xs text-muted-foreground">{l.email}</div></td><td className="py-2 font-mono">{l.password}</td></tr>)}</tbody></table>
      <Button variant="outline" onClick={() => downloadXlsx("RA logins.xlsx", "Logins", ["Name", "Email", "Temporary password"], logins.map((l) => [l.name, l.email, l.password]))}><Download className="h-4 w-4" />Download Excel</Button>
    </div>
  );
}

/** Name, designation and email only: the person fills in the rest at first sign-in. */
function LoginForm({ officers, onDone }: { officers: Officer[]; onDone: (l: Login) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState({ name: "", designation: "RA", email: "", officer: "" });
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const login = await createRaLogin({ data: { name: f.name, email: f.email, designation: f.designation as "RA" | "SRA", reporting_officer_id: f.officer || null } });
      await qc.invalidateQueries({ queryKey: ["ra"] });
      qc.invalidateQueries({ queryKey: ["users"] });
      onDone(login);
    } catch (err) { toast.error((err as Error).message); setBusy(false); }
  }
  return (
    <form onSubmit={save} className="space-y-4">
      <div><DialogTitle className="font-serif text-xl">Add a Research Associate</DialogTitle><DialogDescription className="mt-1">At first sign-in they must choose their own password, then fill in their unit and joining date themselves.</DialogDescription></div>
      <Labelled label="Name" required><Input required maxLength={120} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Labelled>
      <Labelled label="Designation" required><select className={selectCls} value={f.designation} onChange={(e) => setF({ ...f, designation: e.target.value })}><option value="RA">Research Associate (RA)</option><option value="SRA">Senior Research Associate (SRA)</option></select></Labelled>
      <Labelled label="Username or email" required hint="They sign in with this, e.g. a.kumar"><Input required autoCapitalize="none" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Labelled>
      <Labelled label="Reporting Officer" hint="Can be set later"><select className={selectCls} value={f.officer} onChange={(e) => setF({ ...f, officer: e.target.value })}><option value="">Not set</option>{officers.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select></Labelled>
      <div className="flex justify-end"><Button disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Create login</Button></div>
    </form>
  );
}

function PersonForm({ p, verticals, officers, onDone }: { p: RaPerson; verticals: Vertical[]; officers: Officer[]; onDone: (l: Login | null) => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState({ name: p.name, designation: p.designation, vertical_id: p.vertical_id, reporting_officer_id: p.reporting_officer_id ?? "", joining_date: p.joining_date, left_on: p.left_on ?? "", orcid: p.orcid ?? "", expertise: p.expertise ?? "", email: "" });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const { email, ...rest } = f;
      const { login } = await savePerson({ data: { id: p.id, email: email || null, person: { ...rest, designation: rest.designation as "RA" | "SRA", reporting_officer_id: rest.reporting_officer_id || null, left_on: rest.left_on || null } } });
      toast.success("Saved");
      await qc.invalidateQueries({ queryKey: ["ra"] });
      qc.invalidateQueries({ queryKey: ["users"] });
      onDone(login);
    } catch (err) { toast.error((err as Error).message); setBusy(false); }
  }
  return (
    <form onSubmit={save} className="space-y-4">
      <div><DialogTitle className="font-serif text-xl">Edit {p.name}</DialogTitle><DialogDescription className="mt-1">Their page, tasks and outputs are filled in by the RA.</DialogDescription></div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Labelled label="Name" required><Input required maxLength={120} value={f.name} onChange={set("name")} /></Labelled>
        <Labelled label="Designation" required><select className={selectCls} value={f.designation} onChange={set("designation")}><option value="RA">Research Associate (RA)</option><option value="SRA">Senior Research Associate (SRA)</option></select></Labelled>
        <Labelled label="Unit" required><select required className={selectCls} value={f.vertical_id} onChange={set("vertical_id")}><option value="">Choose</option>{verticals.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}</select></Labelled>
        <Labelled label="Reporting Officer"><select className={selectCls} value={f.reporting_officer_id} onChange={set("reporting_officer_id")}><option value="">Not set</option>{officers.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select></Labelled>
        <Labelled label="Joining date" required><Input type="date" required value={f.joining_date} onChange={set("joining_date")} /></Labelled>
        <Labelled label="Last working day" hint="Only if the person has left"><Input type="date" min={f.joining_date} value={f.left_on} onChange={set("left_on")} /></Labelled>
        <Labelled label="ORCID number" hint="0000-0000-0000-0000"><Input maxLength={19} value={f.orcid} onChange={set("orcid")} /></Labelled>
        <Labelled label="Area of expertise"><Input maxLength={500} value={f.expertise} onChange={set("expertise")} /></Labelled>
        {p.email ? <p className="text-sm text-muted-foreground sm:col-span-2">Signs in as {p.email}. Reset the password under Manage users.</p> : <Labelled label="Username or email for their login" wide hint="Makes a login with a temporary password. Leave empty to add it later."><Input autoCapitalize="none" value={f.email} onChange={set("email")} /></Labelled>}
      </div>
      <div className="flex justify-end"><Button disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Save</Button></div>
    </form>
  );
}

const XLSX = { "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx" };

function Import({ verticals, officers, onDone }: { verticals: Vertical[]; officers: Officer[]; onDone: (l: Login[]) => void }) {
  const qc = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [busy, setBusy] = useState(false);
  const bad = rows.filter((r) => r.problems.length);
  async function choose(f: File | null) {
    setFile(f);
    setRows([]);
    if (!f) return;
    try {
      const { readSheet } = await import("read-excel-file/browser");
      const found = readPeople((await readSheet(f)) as unknown[][], { units: verticals, officers });
      if (!found.length) throw new Error("The sheet has no rows below the headings.");
      setRows(found);
    } catch (e) { toast.error((e as Error).message); setFile(null); }
  }
  async function load() {
    setBusy(true);
    try {
      const r = await importPeople({ data: { rows: rows.map((r) => (r.loginOnly ? { login: { name: r.person.name, designation: r.person.designation, email: r.email!, reporting_officer_id: r.person.reporting_officer_id } } : { person: r.person, email: r.email })) } });
      toast.success(`${r.added} added, ${r.updated} updated`);
      await qc.invalidateQueries({ queryKey: ["ra"] });
      onDone(r.logins);
    } catch (e) { toast.error((e as Error).message); setBusy(false); }
  }
  return (
    <div className="space-y-4">
      <div><DialogTitle className="font-serif text-xl">Load from Excel</DialogTitle><DialogDescription className="mt-1">Units must match the vertical names here, and Reporting Officers an existing login. A row with an email also makes a login. If Unit and Joining date are both empty, the person fills them in at first sign-in.</DialogDescription></div>
      <Button variant="outline" size="sm" onClick={() => downloadXlsx("RA list template.xlsx", "Research Associates", IMPORT_HEADER, [["Example Name", "RA", verticals[0]?.name ?? "", officers[0]?.name ?? "", "01-07-2024", "example@nium.in", null, "Municipal finance"]])}><Download className="h-4 w-4" />Download the template</Button>
      <FileDrop file={file} onChange={choose} allowed={XLSX} formats="Excel (.xlsx)" maxMb={5} what="list" />
      {bad.length > 0 && <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm"><p className="font-medium">Correct {bad.length === 1 ? "this row" : `these ${bad.length} rows`} in Excel and choose the file again:</p><ul className="mt-1 list-disc pl-5">{bad.slice(0, 20).map((r) => <li key={r.line}>Row {r.line}{r.person.name && ` (${r.person.name})`}: {r.problems.join("; ")}</li>)}</ul></div>}
      <div className="flex justify-end"><Button onClick={load} disabled={busy || !rows.length || !!bad.length}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Load {rows.length || ""} {rows.length === 1 ? "person" : "people"}</Button></div>
    </div>
  );
}

function Leave({ people, leave }: { people: RaPerson[]; leave: { id: string; person_id: string | null; from_date: string; to_date: string; note: string | null }[] }) {
  const qc = useQueryClient();
  const [f, setF] = useState({ person_id: "", from_date: "", to_date: "", note: "" });
  const refresh = () => qc.invalidateQueries({ queryKey: ["ra"] });
  async function add(e: React.FormEvent) {
    e.preventDefault();
    try {
      await addLeave({ data: { ...f, person_id: f.person_id, to_date: f.to_date || f.from_date } });
      setF({ ...f, from_date: "", to_date: "", note: "" });
      toast.success("Added");
      await refresh();
    } catch (err) { toast.error((err as Error).message); }
  }
  async function remove(id: string) {
    if (!confirm("Delete this entry?")) return;
    try { await deleteLeave({ data: { id } }); await refresh(); } catch (err) { toast.error((err as Error).message); }
  }
  return (
    <div className="space-y-4">
      <form onSubmit={add} className={`${card} grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.4fr_auto] lg:items-end`}>
        <Labelled label="Who" required><select required className={selectCls} value={f.person_id} onChange={(e) => setF({ ...f, person_id: e.target.value })}><option value="">Choose</option>{people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Labelled>
        <Labelled label="From" required><Input type="date" required value={f.from_date} onChange={(e) => setF({ ...f, from_date: e.target.value })} /></Labelled>
        <Labelled label="To"><Input type="date" min={f.from_date} value={f.to_date} onChange={(e) => setF({ ...f, to_date: e.target.value })} /></Labelled>
        <Labelled label="Note"><Input maxLength={200} placeholder="e.g. Earned leave" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></Labelled>
        <Button><Plus className="h-4 w-4" />Add</Button>
      </form>
      <p className="text-sm text-muted-foreground">Saturdays, Sundays and the holidays in the <Link to="/app/admin/calendar" className="font-medium text-brand hover:underline">holiday calendar</Link> are already left out of available days.</p>
      <ul className={`${card} divide-y text-sm`}>
        {!leave.length && <Empty>No leave yet.</Empty>}
        {leave.map((l) => (
          <li key={l.id} className="flex flex-wrap items-center gap-3 px-5 py-2.5">
            <span className="w-48 font-medium">{people.find((p) => p.id === l.person_id)?.name}</span>
            <span className="flex-1">{fmtDate(l.from_date)}{l.to_date !== l.from_date && ` to ${fmtDate(l.to_date)}`}{l.note && <span className="text-muted-foreground">, {l.note}</span>}</span>
            <Button variant="ghost" size="icon" aria-label="Delete" onClick={() => remove(l.id)}><Trash2 className="h-4 w-4" /></Button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Scores({ current, since }: { current: ScoreSettings; since: { applies_from: string; by_name: string } | undefined }) {
  const qc = useQueryClient();
  const [s, setS] = useState(current);
  const num = (v: string) => (v === "" ? NaN : Number(v));
  const show = (n: number) => (Number.isNaN(n) ? "" : n);
  const band = (i: number, patch: Partial<ScoreSettings["bands"][number]>) => setS({ ...s, bands: s.bands.map((b, j) => (j === i ? { ...b, ...patch } : b)) });
  async function save(e: React.FormEvent) {
    e.preventDefault();
    try {
      await saveScores({ data: s });
      toast.success("Scores saved");
      await qc.invalidateQueries({ queryKey: ["ra"] });
    } catch (err) { toast.error((err as Error).message); }
  }
  return (
    <form onSubmit={save} className={`${card} max-w-2xl`}>
      <p className="border-b bg-muted/40 px-5 py-3 text-sm">A change applies only to entries published after it. {since ? `Last changed on ${fmtDate(since.applies_from)} by ${since.by_name}.` : "These are the scores from the build document."}</p>
      <div className="divide-y text-sm">
        {s.bands.map((b, i) => (
          <div key={i} className="flex flex-wrap items-center gap-3 px-5 py-2.5">
            <span className="flex flex-1 basis-60 flex-wrap items-center gap-2">Scopus-indexed journal, impact factor {i === s.bands.length - 1 ? `below ${show(s.bands[i - 1]!.from)}, or none` : <><Input required type="number" step="0.001" min={0} aria-label="Lowest impact factor" className="w-20" value={show(b.from)} onChange={(e) => band(i, { from: num(e.target.value) })} />{i === 0 ? "or more" : `to below ${show(s.bands[i - 1]!.from)}`}</>}</span>
            <Input required type="number" min={0} max={100} aria-label="Score" className="w-20" value={show(b.score)} onChange={(e) => band(i, { score: num(e.target.value) })} />
          </div>
        ))}
        {(Object.keys(SCORE_LABELS) as (keyof typeof SCORE_LABELS)[]).map((k) => (
          <label key={k} className="flex items-center gap-3 px-5 py-2.5"><span className="flex-1">{SCORE_LABELS[k]}</span><Input required type="number" min={0} max={100} className="w-20" value={show(s[k])} onChange={(e) => setS({ ...s, [k]: num(e.target.value) })} /></label>
        ))}
      </div>
      <div className="flex justify-end border-t px-5 py-3"><Button>Save scores</Button></div>
    </form>
  );
}
