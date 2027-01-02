import { useState } from "react";
import type { ProjectView } from "@/lib/drill";
import { Drill } from "./drill";

export type Column = {
  key: string;
  label: string;
  /** Second line under the label. */
  sub?: string | undefined;
  view: ProjectView;
  value: number;
  /** The value as written above the bar. */
  display: string;
  color: string;
  /** Lower part of the bar in its own colour, as an amount out of `value`. */
  part?: { value: number; color: string } | undefined;
  /** Full details, shown under the chart while the pointer is on the column. */
  title: string;
};

/** Upright bars on one scale. Each column is a link to the projects behind it. */
export function Columns({ items, height = "h-48", label, note }: { items: Column[]; height?: string; label: string; /** Shown under the chart while no column is pointed at. */ note?: React.ReactNode }) {
  const [on, setOn] = useState<string | null>(null);
  const max = Math.max(...items.map((i) => i.value), 0) || 1;
  const active = items.find((i) => i.key === on);
  return (
    <div onMouseLeave={() => setOn(null)}>
      <div className="relative overflow-x-auto">
        <ul className="flex" aria-label={label}>
          {items.map((i) => (
            <li key={i.key} className={`min-w-9 flex-1 transition-opacity duration-200 ${on && on !== i.key ? "opacity-40" : ""}`} onMouseEnter={() => setOn(i.key)} onFocus={() => setOn(i.key)} onBlur={() => setOn(null)}>
              <Drill view={i.view} on={i.value > 0} tip={false} label={i.title} className="h-full pt-1 active:scale-[0.98]">
                <div className={`flex ${height} flex-col items-center justify-end border-b px-1`}>
                  <span className="whitespace-nowrap pb-0.5 text-xs font-semibold leading-4 tabular-nums">{i.display}</span>
                  {/* Room is kept free for the figure above the tallest bar. */}
                  {i.value > 0 && (
                    <div className="grow-y flex w-full max-w-14 flex-col justify-end overflow-hidden rounded-t-md" style={{ background: i.color, height: `calc((100% - 1.25rem) * ${i.value / max})`, minHeight: 3 }}>
                      {i.part && i.part.value > 0 && <div style={{ background: i.part.color, height: `${Math.min(100, (i.part.value / i.value) * 100)}%` }} />}
                    </div>
                  )}
                </div>
                <div className="px-0.5 pt-1.5 text-center text-xs font-medium leading-tight">{i.label}</div>
                {i.sub && <div className="px-0.5 text-center text-[0.6875rem] leading-tight text-muted-foreground">{i.sub}</div>}
              </Drill>
            </li>
          ))}
        </ul>
      </div>
      <div className="mt-3 flex min-h-8 items-center justify-center text-center text-xs text-muted-foreground">{active ? <span className="rounded-md bg-accent px-2.5 py-1 font-medium text-foreground">{active.title}</span> : note}</div>
    </div>
  );
}
