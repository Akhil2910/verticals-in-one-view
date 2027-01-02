// A, A+ and A++: makes everything in the app larger. Kept per browser.
import { useLayoutEffect, useState } from "react";

const KEY = "nium-text-size";
const SIZES = [
  { id: "1", label: "A", name: "Normal text", cls: "text-xs" },
  { id: "2", label: "A+", name: "Larger text", cls: "text-sm" },
  { id: "3", label: "A++", name: "Largest text", cls: "text-base" },
];

// Storage can be blocked by the browser; the buttons still work, they just aren't remembered.
function saved() {
  try { const v = localStorage.getItem(KEY); return SIZES.some((s) => s.id === v) ? v! : "1"; } catch { return "1"; }
}

/** The size in use, set on <html> while the app is open. styles.css gives each size its base font. */
export function useTextSize() {
  const [size, setSize] = useState(saved);
  useLayoutEffect(() => {
    document.documentElement.dataset["text"] = size;
    try { localStorage.setItem(KEY, size); } catch { /* not remembered */ }
    return () => { delete document.documentElement.dataset["text"]; };
  }, [size]);
  return [size, setSize] as const;
}

/** For the app's dark banner and menu. */
export function TextSize({ size, onChange, className = "" }: { size: string; onChange: (s: string) => void; className?: string }) {
  return (
    <div role="group" aria-label="Text size" className={`flex items-stretch overflow-hidden rounded-lg border border-white/30 ${className}`}>
      {SIZES.map((s) => (
        <button key={s.id} type="button" aria-label={s.name} title={s.name} aria-pressed={size === s.id} onClick={() => onChange(s.id)}
          className={`min-w-10 shrink-0 grow whitespace-nowrap border-l border-white/30 px-2.5 py-1 font-semibold leading-6 transition first:border-l-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white ${s.cls} ${size === s.id ? "bg-white text-primary" : "text-white hover:bg-white/15"}`}>
          {s.label}
        </button>
      ))}
    </div>
  );
}
