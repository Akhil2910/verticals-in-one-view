// Small SVG charts shared by the dashboards: a progress ring, an interactive donut and a counting number.
import { useEffect, useRef, useState } from "react";
import { pct } from "@/lib/data";

/** A figure that counts up when it appears or changes. The final value is what gets rendered on the server. */
export function CountUp({ value, format = (n) => Math.round(n).toLocaleString("en-IN") }: { value: number; format?: (n: number) => string }) {
  const [shown, setShown] = useState(value);
  const from = useRef(0);
  useEffect(() => {
    const start = from.current;
    from.current = value;
    if (start === value || document.hidden || matchMedia("(prefers-reduced-motion: reduce)").matches) { setShown(value); return; }
    const t0 = performance.now();
    let frame = requestAnimationFrame(function step(t) {
      const x = Math.min(1, Math.max(0, (t - t0) / 900));
      setShown(x === 1 ? value : start + (value - start) * (1 - (1 - x) ** 3));
      if (x < 1) frame = requestAnimationFrame(step);
    });
    // Frames stop in a hidden tab; the true figure must show regardless.
    const done = setTimeout(() => { cancelAnimationFrame(frame); setShown(value); }, 1200);
    return () => { cancelAnimationFrame(frame); clearTimeout(done); };
  }, [value]);
  return <span className="tabular-nums">{format(shown)}</span>;
}

/** A percentage as a ring, with the figure (or any content) in the middle. */
export function Ring({ value, color, size = 64, width = 9, track = "var(--muted)", children }: { value: number; color: string; size?: number; width?: number; track?: string; children?: React.ReactNode }) {
  const r = 50 - width / 2;
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx={50} cy={50} r={r} fill="none" stroke={track} strokeWidth={width} />
        {value > 0 && <circle cx={50} cy={50} r={r} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" pathLength={100} strokeDasharray={`${Math.min(100, value)} 100`} className="draw-ring" />}
      </svg>
      <span className="relative text-xs font-semibold tabular-nums">{children ?? `${value}%`}</span>
    </span>
  );
}

export type Slice = { key: string; label: string; value: number; color: string };

/** A donut whose middle shows the slice under the pointer. A slice and its legend row do the same thing. */
export function Donut({ slices, center, centerLabel, format = (n) => n.toLocaleString("en-IN"), onSelect, size = 208, counts = false }: {
  slices: Slice[];
  center: string;
  centerLabel: string;
  format?: (n: number) => string;
  onSelect: (key: string) => void;
  size?: number;
  /** Write amounts in the legend instead of shares. */
  counts?: boolean;
}) {
  const [on, setOn] = useState<string | null>(null);
  const shown = slices.filter((s) => s.value > 0);
  const total = shown.reduce((a, s) => a + s.value, 0);
  if (!total) return <p className="flex h-44 items-center justify-center text-sm text-muted-foreground">Nothing in this view.</p>;
  const active = shown.find((s) => s.key === on);
  const share = (v: number) => (pct(v, total) === 0 ? "<1%" : `${pct(v, total)}%`);
  let at = 0;
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-8 gap-y-5" onMouseLeave={() => setOn(null)}>
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90" aria-hidden>
          {shown.map((s) => {
            const len = (s.value / total) * 100;
            const start = at;
            at += len;
            const gap = shown.length > 1 ? 0.7 : 0;
            return (
              <circle
                key={s.key} cx={60} cy={60} r={48} fill="none" stroke={s.color} pathLength={100}
                strokeDasharray={`${Math.max(0.5, len - gap)} 100`} strokeDashoffset={-start}
                strokeWidth={on === s.key ? 18 : 14} opacity={on && on !== s.key ? 0.3 : 1}
                className="cursor-pointer transition-all duration-200" onMouseEnter={() => setOn(s.key)} onClick={() => onSelect(s.key)}
              />
            );
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-12 text-center">
          <span className="font-serif text-2xl font-semibold leading-none tabular-nums">{active ? format(active.value) : center}</span>
          <span className="mt-1 line-clamp-2 text-[11px] leading-tight text-muted-foreground">{active ? `${share(active.value)} · ${active.label}` : centerLabel}</span>
        </div>
      </div>
      <ul className="min-w-48 flex-1 space-y-1 text-[13px]">
        {shown.map((s) => (
          <li key={s.key}>
            <button type="button" onClick={() => onSelect(s.key)} onMouseEnter={() => setOn(s.key)} onFocus={() => setOn(s.key)} onBlur={() => setOn(null)} className={`flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition duration-200 active:scale-[0.98] ${on === s.key ? "bg-accent" : ""} ${on && on !== s.key ? "opacity-50" : ""}`}>
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: s.color }} />
              <span className="min-w-0 flex-1 leading-tight">{s.label}</span>
              <span className="font-semibold tabular-nums">{counts ? format(s.value) : share(s.value)}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
