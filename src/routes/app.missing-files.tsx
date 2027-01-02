import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Download, Printer } from "lucide-react";
import { PageHeader, StatusBadge } from "@/components/projects";
import { Button } from "@/components/ui/button";
import { byNewest, fmtDate, homeFor, projectsQuery, verticalsQuery } from "@/lib/data";
import { countProjectFiles } from "@/lib/files.functions";
import { downloadXlsx } from "@/lib/xlsx";

export const Route = createFileRoute("/app/missing-files")({
  head: () => ({ meta: [{ title: "Missing files · Program Monitoring Center" }] }),
  beforeLoad: ({ context }) => {
    if (context.me.role !== "admin") throw redirect({ to: homeFor(context.me.role) });
  },
  loader: ({ context }) => Promise.all([context.queryClient.ensureQueryData(projectsQuery), context.queryClient.ensureQueryData(verticalsQuery)]),
  component: MissingFiles,
});

type Row = { documents: number; photos: number };
const KINDS = [
  { key: "any", label: "Missing either", test: (r: Row) => !r.documents || !r.photos },
  { key: "both", label: "No documents and no photos", test: (r: Row) => !r.documents && !r.photos },
  { key: "documents", label: "No documents", test: (r: Row) => !r.documents },
  { key: "photos", label: "No photos", test: (r: Row) => !r.photos },
] as const;
const missing = (r: Row) => (!r.documents && !r.photos ? "Documents and photos" : r.documents ? "Photos" : "Documents");

function MissingFiles() {
  const { data: projects } = useSuspenseQuery(projectsQuery);
  const { data: verticals } = useSuspenseQuery(verticalsQuery);
  // Always counted afresh, so a file uploaded a moment ago is taken into account.
  const counts = useQuery({ queryKey: ["missing-files"], queryFn: () => countProjectFiles(), refetchOnMount: "always" });
  const [kind, setKind] = useState<(typeof KINDS)[number]["key"]>("any");
  const byId = new Map(counts.data?.map((c) => [c.project_id, c]));
  const all = projects.flatMap((p) => { const c = byId.get(p.id); return c ? [{ p, documents: c.documents, photos: c.photos }] : []; }).sort((a, b) => byNewest(a.p, b.p));
  const chosen = KINDS.find((k) => k.key === kind)!;
  const rows = all.filter(chosen.test);
  const groups = verticals.map((v) => ({ v, total: all.filter((r) => r.p.vertical_id === v.id).length, rows: rows.filter((r) => r.p.vertical_id === v.id) })).filter((g) => g.total > 0);

  const download = () =>
    downloadXlsx("Projects with missing files.xlsx", "Missing files", ["Vertical", "Project / Programme", "Project head", "Start date", "Status", "Missing", "Documents", "Photos"],
      groups.flatMap((g) => g.rows.map(({ p, ...r }) => [g.v.name, p.name, p.project_head, p.start_date ? fmtDate(p.start_date) : null, p.status, missing(r), r.documents, r.photos])));

  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Administration" title="Missing files" description={counts.data ? `${chosen.label}: ${rows.length} of ${all.length} projects. Latest start date first.` : "Projects without documents or photos."}>
        <Button variant="outline" onClick={() => window.print()}><Printer className="h-4 w-4" />Print</Button>
        <Button variant="outline" onClick={download} disabled={!rows.length}><Download className="h-4 w-4" />Download Excel</Button>
      </PageHeader>
      <div className="no-print flex flex-wrap gap-2" role="group" aria-label="What is missing">
        {KINDS.map((k) => (
          <button key={k.key} type="button" aria-pressed={kind === k.key} onClick={() => setKind(k.key)} className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${kind === k.key ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-accent"}`}>
            {k.label}{counts.data && <span className="ml-1.5 tabular-nums opacity-75">{all.filter(k.test).length}</span>}
          </button>
        ))}
      </div>
      {counts.error && <p className="rounded-lg border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm">{counts.error.message}</p>}
      {counts.isPending && <p className="py-8 text-center text-sm text-muted-foreground">Loading…</p>}
      {counts.data && !all.length && <p className="rounded-xl border bg-card px-5 py-8 text-center text-sm">No projects yet.</p>}
      {groups.map(({ v, total, rows }) => (
        <section key={v.id} className="overflow-hidden rounded-xl border bg-card shadow-sm print:rounded-none print:shadow-none">
          <header className="flex flex-wrap items-baseline justify-between gap-2 break-after-avoid border-b bg-muted/40 px-5 py-3">
            <h2 className="font-serif text-base font-semibold">{v.name}</h2>
            <p className="text-xs text-muted-foreground">{rows.length} of {total} {total === 1 ? "project" : "projects"}</p>
          </header>
          {!rows.length ? <p className="px-5 py-4 text-sm text-muted-foreground">None.</p> : (
            <div className="overflow-x-auto print:overflow-visible">
              <table className="w-full text-sm">
                <thead className="text-left text-[0.6875rem] uppercase tracking-wide text-muted-foreground"><tr className="border-b">{["Project / Programme", "Started", "Status", "Missing"].map((h) => <th key={h} className="px-4 py-2 font-semibold">{h}</th>)}</tr></thead>
                <tbody>
                  {rows.map(({ p, ...r }) => (
                    <tr key={p.id} className="row-hover break-inside-avoid border-b last:border-b-0">
                      <td className="min-w-64 px-4 py-2.5"><Link to="/app/projects/$id" params={{ id: p.id }} hash="files" className="font-medium hover:text-primary hover:underline">{p.name}</Link>{p.project_head && <div className="text-xs text-muted-foreground">{p.project_head}</div>}</td>
                      <td className="w-28 whitespace-nowrap px-4 py-2.5 tabular-nums">{fmtDate(p.start_date)}</td>
                      <td className="w-32 px-4 py-2.5"><StatusBadge s={p.status} /></td>
                      <td className="w-48 px-4 py-2.5 font-medium text-destructive">{missing(r)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ))}
    </div>
  );
}
