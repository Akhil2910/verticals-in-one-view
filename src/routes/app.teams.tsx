import { createFileRoute, redirect } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { FolderKanban, Loader2, Pencil, Plus, Trash2, Users } from "lucide-react";
import { PageHeader } from "@/components/projects";
import { card, Empty, Labelled, selectCls } from "@/components/ra/common";
import { PickMany } from "@/components/work";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { homeFor, verticalsQuery } from "@/lib/data";
import { readsProjects, type Role } from "@/lib/types";
import { makesTeams, type Team } from "@/lib/work";
import { deleteTeam, saveTeam, teamsQuery } from "@/lib/work.functions";

export const Route = createFileRoute("/app/teams")({
  head: () => ({ meta: [{ title: "Teams · Program Monitoring Center" }] }),
  beforeLoad: ({ context }) => {
    if (!context.me.leadsTeam && !readsProjects(context.me.role)) throw redirect({ to: homeFor(context.me.role) });
  },
  component: Teams,
});

const ROLE_WORDS: Record<Role, string> = { admin: "Admin", official: "Official", vertical_head: "Vertical Head", reporting_officer: "Reporting Officer", research_associate: "Research Associate", staff: "Staff", hr: "HR" };
type Options = { people: { id: string; name: string; role: string }[]; projects: { id: string; name: string; vertical_id: string }[] };

function Teams() {
  const { me } = Route.useRouteContext();
  const qc = useQueryClient();
  const { data, error, isPending } = useQuery(teamsQuery);
  const [editing, setEditing] = useState<Team | "new" | null>(null);
  const canMake = makesTeams(me.role);

  async function remove(t: Team) {
    if (!confirm(`Delete the team “${t.name}”? Reports already written are kept, but its lead can no longer read them here.`)) return;
    try {
      await deleteTeam({ data: { id: t.id } });
      await qc.invalidateQueries({ queryKey: ["work"] });
      toast.success("Team deleted");
    } catch (e) { toast.error((e as Error).message); }
  }

  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Daily work" title="Teams" description="Who works with whom, and on which projects. Members write a daily report from the day they are added.">
        {canMake && <Button onClick={() => setEditing("new")}><Plus className="h-4 w-4" />New team</Button>}
      </PageHeader>
      {error && <p className="rounded-lg border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm">{error.message}</p>}
      {isPending && <p className="py-8 text-center text-sm text-muted-foreground">Loading…</p>}
      {data && !data.teams.length && <div className={card}><Empty>{canMake ? "No teams yet. Make a login for each person under Manage users, then add them to a team here." : "No teams yet."}</Empty></div>}
      <ul className="grid gap-4 lg:grid-cols-2">
        {data?.teams.map((t) => (
          <li key={t.id} className={card}>
            <header className="flex items-start gap-3 border-b bg-muted/40 px-5 py-3">
              <div className="min-w-0 flex-1"><h2 className="font-serif text-base font-semibold">{t.name}</h2><p className="text-sm text-muted-foreground">Led by {t.lead ?? <span className="font-medium text-destructive">no one</span>}{t.vertical && ` · ${t.vertical}`}</p></div>
              {t.canEdit && <Button variant="ghost" size="sm" onClick={() => setEditing(t)} aria-label={`Edit ${t.name}`}><Pencil className="h-4 w-4" />Edit</Button>}
              {t.canEdit && canMake && <Button variant="ghost" size="icon" onClick={() => remove(t)} aria-label={`Delete ${t.name}`}><Trash2 className="h-4 w-4" /></Button>}
            </header>
            <div className="space-y-3 p-5 text-sm">
              <p className="flex gap-2.5"><Users className="mt-0.5 h-4 w-4 shrink-0 text-brand" /><span>{t.members.length ? t.members.map((m) => m.name).join(", ") : <span className="text-muted-foreground">No members yet</span>}</span></p>
              <div className="flex gap-2.5"><FolderKanban className="mt-0.5 h-4 w-4 shrink-0 text-brand" />{t.projects.length ? <ul className="space-y-1">{t.projects.map((p) => <li key={p.id}>{p.name}</li>)}</ul> : <span className="text-muted-foreground">No projects yet. Members can report other office work only.</span>}</div>
            </div>
          </li>
        ))}
      </ul>
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}><DialogContent className="max-h-[92dvh] max-w-3xl overflow-y-auto">{editing && data && <TeamForm key={editing === "new" ? "new" : editing.id} team={editing === "new" ? null : editing} options={data} onDone={() => setEditing(null)} />}</DialogContent></Dialog>
    </div>
  );
}

function TeamForm({ team, options, onDone }: { team: Team | null; options: Options; onDone: () => void }) {
  const { me } = Route.useRouteContext();
  const qc = useQueryClient();
  const isAdmin = me.role === "admin";
  const verticals = useQuery({ ...verticalsQuery, enabled: isAdmin });
  const [f, setF] = useState({ name: team?.name ?? "", lead_id: team?.lead_id ?? (isAdmin ? "" : me.userId), vertical_id: team?.vertical_id ?? "", members: team?.members.map((m) => m.id) ?? [], projects: team?.projects.map((p) => p.id) ?? [] });
  const [busy, setBusy] = useState(false);
  const verticalName = (id: string) => verticals.data?.find((v) => v.id === id)?.name;
  // The team's present projects stay on the list even where the caller could not add them afresh.
  const projects = [...options.projects.filter((p) => !f.vertical_id || p.vertical_id === f.vertical_id || f.projects.includes(p.id)).map((p) => { const note = verticalName(p.vertical_id); return { id: p.id, name: p.name, ...(note ? { note } : {}) }; }), ...(team?.projects ?? []).filter((p) => !options.projects.some((o) => o.id === p.id))];

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await saveTeam({ data: { id: team?.id ?? null, ...f, lead_id: f.lead_id || null, vertical_id: f.vertical_id || null } });
      await qc.invalidateQueries({ queryKey: ["work"] });
      toast.success(team ? "Team saved" : "Team made");
      onDone();
    } catch (err) { toast.error((err as Error).message); setBusy(false); }
  }

  return (
    <form onSubmit={save} className="space-y-4">
      <div><DialogTitle className="font-serif">{team ? "Edit team" : "New team"}</DialogTitle><DialogDescription>The lead can read the daily reports of everyone in the team from the day they are added.</DialogDescription></div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Labelled label="Team name" required wide={!isAdmin && !makesTeams(me.role)}><Input required maxLength={120} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Labelled>
        {makesTeams(me.role) && <Labelled label="Lead" required><select required className={selectCls} value={f.lead_id} onChange={(e) => setF({ ...f, lead_id: e.target.value })}><option value="">Choose</option>{options.people.map((p) => <option key={p.id} value={p.id}>{p.name} ({ROLE_WORDS[p.role as Role]})</option>)}</select></Labelled>}
        {isAdmin && <Labelled label="Vertical" hint="Its head can also see and change the team. Leave empty for a section such as Establishment."><select className={selectCls} value={f.vertical_id} onChange={(e) => setF({ ...f, vertical_id: e.target.value })}><option value="">None</option>{verticals.data?.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}</select></Labelled>}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <PickMany label="Members" options={options.people.map((p) => ({ id: p.id, name: p.name, note: ROLE_WORDS[p.role as Role] }))} value={f.members} onChange={(members) => setF({ ...f, members })} empty="No logins yet." />
        <PickMany label="Projects" options={projects} value={f.projects} onChange={(ids) => setF({ ...f, projects: ids })} empty="No projects to choose from." />
      </div>
      <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onDone}>Cancel</Button><Button disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Save team</Button></div>
    </form>
  );
}
