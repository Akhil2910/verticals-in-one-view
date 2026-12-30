// Choosing a project for a line of the daily report. It opens on the few likely ones; the rest are
// found by typing or by vertical, so nobody scrolls through every project.
import { useState } from "react";
import { ArrowLeft, Check, ChevronRight, ChevronsUpDown } from "lucide-react";
import { Command, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { findProjects, OTHER_WORK, type ProjectChoice } from "@/lib/work";

/** The value for work that belongs to no project. */
export const OTHER = "other";
const SHOWN = 15;

export function ProjectPicker({ label, value, onChange, projects, invalid }: { label: string; value: string; onChange: (v: string) => void; projects: ProjectChoice[]; invalid: boolean }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [vertical, setVertical] = useState<string | null>(null);
  const chosen = projects.find((p) => p.id === value);
  const searching = !!q.trim() || !!vertical;
  const found = searching ? findProjects(projects, q, vertical) : [];
  // Within a vertical the person is browsing, so all of it is listed.
  const shown = vertical ? found : found.slice(0, SHOWN);
  const recent = projects.filter((p) => p.recent !== null).sort((a, b) => a.recent! - b.recent!);
  const team = projects.filter((p) => p.own && p.recent === null);
  const verticals = [...new Set(projects.map((p) => p.vertical))];
  const toggle = (o: boolean) => { setOpen(o); if (o) { setQ(""); setVertical(null); } };
  const pick = (v: string) => { onChange(v); setOpen(false); };
  const row = (p: ProjectChoice, withVertical: boolean) => (
    <CommandItem key={p.id} value={p.id} onSelect={() => pick(p.id)} className="items-start gap-2 py-2">
      <Check className={`mt-0.5 h-4 w-4 shrink-0 ${p.id === value ? "" : "invisible"}`} />
      <span className="min-w-0"><span className="block">{p.name}</span>{withVertical && <span className="block text-xs text-muted-foreground">{p.vertical}</span>}</span>
    </CommandItem>
  );
  return (
    <Popover open={open} onOpenChange={toggle}>
      <PopoverTrigger asChild>
        <button type="button" role="combobox" aria-expanded={open} aria-label={label} aria-invalid={invalid} className={`flex min-h-9 min-w-0 flex-1 items-center gap-2 rounded-md border bg-card px-3 py-1.5 text-left text-sm shadow-sm transition hover:bg-accent ${invalid ? "border-destructive" : "border-input"}`}>
          <span className={`min-w-0 flex-1 ${value ? "" : "text-muted-foreground"}`}>{value === OTHER ? OTHER_WORK : (chosen?.name ?? "Choose the project")}</span>
          <ChevronsUpDown className="h-4 w-4 shrink-0 opacity-50" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" collisionPadding={12} className="w-[max(var(--radix-popover-trigger-width),18rem)] max-w-[calc(100vw-1.5rem)] p-0">
        <Command shouldFilter={false}>
          <CommandInput autoFocus value={q} onValueChange={setQ} placeholder={vertical ? `Search in ${vertical}` : "Type any part of the project name"} />
          {/* A fixed height, so the box does not jump above or below the field while typing. */}
          <CommandList className="h-[min(17rem,40dvh)] max-h-none">
            {vertical && <CommandItem value="back" onSelect={() => { setVertical(null); setQ(""); }} className="m-1 gap-2 text-brand"><ArrowLeft className="h-4 w-4" />Back</CommandItem>}
            {searching ? (
              <CommandGroup heading={vertical ?? (found.length ? `${found.length} found` : undefined)}>
                {shown.map((p) => row(p, !vertical))}
                {!found.length && <p className="px-3 py-4 text-center text-sm text-muted-foreground">No project matches. Try fewer letters.</p>}
                {found.length > shown.length && <p className="px-3 py-2 text-xs text-muted-foreground">{found.length - shown.length} more. Type another word to narrow it down.</p>}
              </CommandGroup>
            ) : (
              <>
                <CommandGroup><CommandItem value={OTHER} onSelect={() => pick(OTHER)} className="gap-2 py-2"><Check className={`h-4 w-4 shrink-0 ${value === OTHER ? "" : "invisible"}`} />{OTHER_WORK} (no project)</CommandItem></CommandGroup>
                {recent.length > 0 && <CommandGroup heading="Used recently">{recent.map((p) => row(p, false))}</CommandGroup>}
                {team.length > 0 && <CommandGroup heading="My team's projects">{team.map((p) => row(p, false))}</CommandGroup>}
                <CommandGroup heading="Other projects, by vertical">
                  {verticals.map((v) => <CommandItem key={v} value={`v:${v}`} onSelect={() => { setVertical(v); setQ(""); }} className="gap-2 py-2"><span className="ml-6 flex-1">{v}</span><span className="text-xs tabular-nums text-muted-foreground">{projects.filter((p) => p.vertical === v).length}</span><ChevronRight className="h-4 w-4 opacity-50" /></CommandItem>)}
                </CommandGroup>
              </>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
