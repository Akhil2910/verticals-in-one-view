import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Loader2, UserPlus } from "lucide-react";
import { card, selectCls } from "@/components/ra/common";
import { PageHeader } from "@/components/projects";
import { TemporaryPasswords, type Login } from "@/components/temporary-passwords";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { projectsQuery, verticalsQuery } from "@/lib/data";
import { nameKey, type TeamPerson } from "@/lib/people";
import { createTeamLogins, joinNamesInProjects, teamPeopleQuery } from "@/lib/people.functions";

export const Route = createFileRoute("/app/admin/team-logins")({
  head: () => ({ meta: [{ title: "Logins from project teams · Program Monitoring Center" }] }),
  beforeLoad: ({ context }) => {
    if (context.me.role !== "admin") throw redirect({ to: "/app/dashboard" });
  },
  loader: ({ context }) => Promise.all([context.queryClient.ensureQueryData(teamPeopleQuery), context.queryClient.ensureQueryData(verticalsQuery), context.queryClient.ensureQueryData(projectsQuery)]),
  component: TeamLogins,
});

type Draft = { name: string; email: string; designation: string };
const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function TeamLogins() {
  const { data } = useSuspenseQuery(teamPeopleQuery);
  const { data: verticals } = useSuspenseQuery(verticalsQuery);
  const { data: projects } = useSuspenseQuery(projectsQuery);
  const qc = useQueryClient();
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [logins, setLogins] = useState<Login[]>([]);
  const [busy, setBusy] = useState(false);
  const draft = (p: TeamPerson): Draft => drafts[p.key] ?? { name: p.name, email: "", designation: p.job ?? "" };
  const vname = (id: string) => verticals.find((v) => v.id === id)?.name ?? "";
  const ready = data.people.filter((p) => draft(p).email.trim());
  const refresh = () => Promise.all([["team-people"], ["users"], ["staff-names"], ["projects"]].map((queryKey) => qc.invalidateQueries({ queryKey })));

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const made = await createTeamLogins({ data: { people: ready.map((p) => ({ written: p.name, section: vname(p.verticals[0]!), ...draft(p) })) } });
      setLogins(made);
      setDrafts((d) => Object.fromEntries(Object.entries(d).filter(([k]) => !ready.some((p) => p.key === k))));
      await refresh();
    } catch (err) { toast.error((err as Error).message); }
    setBusy(false);
  }
  async function join(p: TeamPerson, to: string) {
    if (!confirm(`Are “${p.name}” and “${to}” the same person?\n\n“${p.name}” will be written as “${to}” in ${count(p.projects.length, "project")}.`)) return;
    setBusy(true);
    try {
      const r = await joinNamesInProjects({ data: { from: p.name, to } });
      await refresh();
      toast.success(`${to} is now written in ${count(r.projects, "project")}`);
    } catch (err) { toast.error((err as Error).message); }
    setBusy(false);
  }

  // Each person is listed once, under the vertical with most of their projects.
  const groups = verticals.map((v) => ({
    v,
    people: data.people.filter((p) => p.verticals[0] === v.id),
    done: data.withLogin.filter((p) => p.verticals[0] === v.id),
    projects: projects.filter((p) => p.vertical_id === v.id),
  }));
  const blank = (g: (typeof groups)[number]) => g.projects.filter((p) => !p.team_members?.trim()).length;
  const names = [...new Map([...data.logins, ...data.people.map((p) => p.name)].map((n) => [nameKey(n), n])).values()].sort((a, b) => a.localeCompare(b));

  return (
    <form onSubmit={create} className="space-y-6">
      <PageHeader title="Logins from project teams" description="Everyone named as a project head or team member who has no login yet. Fill in an email to make a staff login; rows without one are left alone." />
      {groups.filter((g) => g.people.length || g.done.length).map((g) => (
        <section key={g.v.id} className={card}>
          <header className="border-b bg-muted/50 px-4 py-3">
            <h2 className="font-serif text-lg font-semibold">{g.v.name}</h2>
            <p className="text-sm text-muted-foreground">{count(g.people.length, "person", "people")} without a login{g.done.length > 0 && ` · ${g.done.length} with one: ${g.done.map((d) => d.name).join(", ")}`}{blank(g) > 0 && ` · ${blank(g)} of ${count(g.projects.length, "project")} have no team members`}</p>
          </header>
          <ul className="divide-y">
            {g.people.map((p) => {
              const d = draft(p);
              const set = (x: Partial<Draft>) => setDrafts((all) => ({ ...all, [p.key]: { ...d, ...x } }));
              return (
                <li key={p.key} className="space-y-2 px-4 py-3">
                  <div className="grid gap-2 md:grid-cols-3">
                    <Input aria-label={`Full name of ${p.name}`} placeholder="Full name" required maxLength={60} value={d.name} onChange={(e) => set({ name: e.target.value })} />
                    <Input aria-label={`Email of ${p.name}`} placeholder="Email" autoComplete="off" maxLength={255} value={d.email} onChange={(e) => set({ email: e.target.value })} />
                    <Input aria-label={`Designation of ${p.name}`} placeholder="Designation (can be added later)" maxLength={120} value={d.designation} onChange={(e) => set({ designation: e.target.value })} />
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-muted-foreground">
                    <span title={p.projects.map((x) => x.name).join("\n")}>{count(p.projects.length, "project")}{p.verticals.length > 1 && `, also in ${p.verticals.slice(1).map(vname).join(", ")}`}</span>
                    {p.job === "Research Associate" && <span>Research Associates usually get their login in <Link to="/app/admin/research" className="text-brand hover:underline">RA tracker settings</Link> instead.</span>}
                    {p.like && <Button type="button" size="sm" variant="outline" className="h-7 text-xs" disabled={busy} onClick={() => join(p, p.like!)}>Same person as {p.like}?</Button>}
                    <select aria-label={`${p.name} is the same person as`} className={`${selectCls} ml-auto !h-7 !w-auto max-w-56 !text-xs`} disabled={busy} value="" onChange={(e) => join(p, e.target.value)}>
                      <option value="">Same person as…</option>
                      {names.filter((n) => nameKey(n) !== p.key).map((n) => <option key={n}>{n}</option>)}
                    </select>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      {groups.some((g) => !g.people.length && !g.done.length) && (
        <section className={`${card} p-4`}>
          <h2 className="font-serif text-lg font-semibold">Verticals with no names yet</h2>
          <p className="text-sm text-muted-foreground">Names appear here once team members are written on their projects.</p>
          <ul className="mt-3 space-y-1 text-sm">
            {groups.filter((g) => !g.people.length && !g.done.length).map((g) => <li key={g.v.id}><Link to="/app/verticals/$id" params={{ id: g.v.id }} className="text-brand hover:underline">{g.v.name}</Link> <span className="text-muted-foreground">· {g.projects.length ? `${count(g.projects.length, "project")}, none with names` : "no projects"}</span></li>)}
          </ul>
        </section>
      )}
      {data.remarks.length > 0 && (
        <section className={`${card} p-4 text-sm`}>
          <h2 className="font-serif text-lg font-semibold">Lines with no names</h2>
          <ul className="mt-2 space-y-1">{data.remarks.map((r, i) => <li key={i}>“{r.text}” <span className="text-muted-foreground">· {r.project}</span></li>)}</ul>
        </section>
      )}
      {data.people.length > 0 && (
        <div className="sticky bottom-0 flex flex-wrap items-center justify-end gap-3 border-t bg-background py-3">
          <span className="text-sm text-muted-foreground">{ready.length ? "If you changed a name, the projects are updated to match." : "Fill in at least one email."}</span>
          <Button disabled={busy || !ready.length}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}Create {count(ready.length, "login")}</Button>
        </div>
      )}
      <TemporaryPasswords logins={logins} file="Staff logins.xlsx" onClose={() => setLogins([])} />
    </form>
  );
}
