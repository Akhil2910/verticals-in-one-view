// Choosing a project's team members from the staff logins. Names already on the project stay, and
// someone without a login can still be added by typing the full name.
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Check, Plus, UserPlus, X } from "lucide-react";
import { Command, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { staffNamesQuery } from "@/lib/api.functions";
import { hasName, joinNames, splitNames } from "@/lib/people";

export function PeoplePicker({ value, onChange }: { value: string | null; onChange: (v: string) => void }) {
  const { data: staff, error } = useQuery(staffNamesQuery);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const names = splitNames(value);
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = (staff ?? []).filter((p) => words.every((w) => `${p.name} ${p.note ?? ""}`.toLowerCase().includes(w)));
  // One name at a time: a comma would make it two.
  const typed = splitNames(q).length === 1 ? q.trim() : "";
  const remove = (name: string) => onChange(joinNames(names.filter((n) => !hasName([n], name))));
  const toggle = (name: string) => { if (hasName(names, name)) remove(name); else onChange(joinNames([...names, name])); setQ(""); };
  return (
    <div className="flex min-h-11 flex-wrap items-center gap-2 rounded-md border border-input bg-background p-2">
      {names.map((n, i) => (
        <span key={`${n}-${i}`} className="inline-flex max-w-full items-center gap-1 rounded-full bg-brand/10 py-1 pl-3 pr-1 text-sm">
          <span className="min-w-0 break-words">{n}</span>
          <button type="button" aria-label={`Remove ${n}`} onClick={() => onChange(joinNames(names.filter((_, j) => j !== i)))} className="rounded-full p-1 text-muted-foreground hover:bg-background hover:text-foreground"><X className="h-3.5 w-3.5" /></button>
        </span>
      ))}
      <Popover open={open} onOpenChange={(o) => { setOpen(o); setQ(""); }}>
        <PopoverTrigger asChild>
          <button type="button" className="inline-flex items-center gap-1.5 rounded-full border border-dashed px-3 py-1 text-sm font-medium text-brand hover:bg-accent"><Plus className="h-4 w-4" />Add team member</button>
        </PopoverTrigger>
        <PopoverContent align="start" collisionPadding={12} className="w-80 max-w-[calc(100vw-1.5rem)] p-0">
          <Command shouldFilter={false}>
            <CommandInput autoFocus value={q} onValueChange={setQ} placeholder="Type a name" maxLength={120} />
            {/* A fixed height, so the box does not jump above or below the button while typing. */}
            <CommandList className="h-[min(16rem,40dvh)] max-h-none">
              {error && <p className="px-3 py-3 text-sm text-destructive">{error.message}</p>}
              {shown.length > 0 && (
                <CommandGroup heading="Staff">
                  {shown.map((p) => (
                    <CommandItem key={p.id} value={p.id} onSelect={() => toggle(p.name)} className="items-start gap-2 py-2">
                      <Check className={`mt-0.5 h-4 w-4 shrink-0 ${hasName(names, p.name) ? "" : "invisible"}`} />
                      <span className="min-w-0"><span className="block">{p.name}</span>{p.note && <span className="block text-xs text-muted-foreground">{p.note}</span>}</span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              )}
              {!shown.length && staff && !typed && <p className="px-3 py-4 text-center text-sm text-muted-foreground">No staff logins yet. Type a name to add it.</p>}
              {typed && !hasName(names, typed) && !hasName(shown.map((p) => p.name), typed) && (
                <CommandGroup heading="Without a login"><CommandItem value="typed" onSelect={() => toggle(typed)} className="gap-2 py-2"><UserPlus className="h-4 w-4 shrink-0" /><span className="min-w-0 break-words">Add “{typed}”</span></CommandItem></CommandGroup>
              )}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  );
}
