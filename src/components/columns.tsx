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
  title: string;
};

/** Upright bars on one scale. Each column is a link to the projects behind it. */
export function Columns({ items, height = "h-32", label }: { items: Column[]; height?: string; label: string }) {
  const max = Math.max(...items.map((i) => i.value), 0) || 1;
  return (
    <div className="relative overflow-x-auto">
      <ul className="flex" aria-label={label}>
        {items.map((i) => (
          <li key={i.key} className="min-w-9 flex-1">
            <Drill view={i.view} on={i.value > 0} className="h-full pt-1" label={i.title}>
              <div className={`flex ${height} flex-col items-center justify-end border-b px-1`}>
                <span className="whitespace-nowrap text-[11px] font-semibold leading-4 tabular-nums">{i.display}</span>
                {/* 1rem is kept free for the figure above the tallest bar. */}
                {i.value > 0 && (
                  <div className="flex w-full max-w-11 flex-col justify-end overflow-hidden rounded-t" style={{ background: i.color, height: `calc((100% - 1rem) * ${i.value / max})`, minHeight: 2 }}>
                    {i.part && i.part.value > 0 && <div style={{ background: i.part.color, height: `${Math.min(100, (i.part.value / i.value) * 100)}%` }} />}
                  </div>
                )}
              </div>
              <div className="px-0.5 pt-1.5 text-center text-[11px] font-medium leading-tight">{i.label}</div>
              {i.sub && <div className="px-0.5 text-center text-[11px] leading-tight text-muted-foreground">{i.sub}</div>}
            </Drill>
          </li>
        ))}
      </ul>
    </div>
  );
}
