// Every change made after submission: who, when, what it was and what it became.
import { useState } from "react";
import { History } from "lucide-react";
import { fieldLabel } from "@/lib/ra-output";
import type { RaLog } from "@/lib/ra";
import { card, type FileMap } from "./common";

const when = (at: string) => new Date(at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" });

export function ChangeLog({ log, files }: { log: RaLog[]; files: FileMap }) {
  const [open, setOpen] = useState(false);
  if (!log.length) return null;
  const show = (v: string | null) => (v === null ? "Empty" : (files[v]?.file_name ?? (v.length > 160 ? `${v.slice(0, 160)}…` : v)));
  return (
    <section className={card}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex w-full items-center gap-2 px-5 py-3 text-left text-sm font-medium hover:bg-accent/40">
        <History className="h-4 w-4 text-brand" />Change log<span className="ml-auto text-xs font-normal text-muted-foreground">{log.length} {log.length === 1 ? "change" : "changes"}, {open ? "hide" : "show"}</span>
      </button>
      {open && (
        <ul className="divide-y border-t text-sm">
          {log.map((l) => (
            <li key={l.id} className="grid gap-1 px-5 py-2.5 sm:grid-cols-[12rem_1fr] sm:gap-4">
              <div className="text-xs text-muted-foreground">{when(l.at)}<br />{l.by_name}</div>
              <div className="min-w-0 break-words"><span className="text-xs text-muted-foreground">{l.record}: {l.record_name}</span><br /><span className="font-medium">{fieldLabel(l.field)}</span>: <span className="text-muted-foreground line-through">{show(l.old_value)}</span> → {show(l.new_value)}</div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
