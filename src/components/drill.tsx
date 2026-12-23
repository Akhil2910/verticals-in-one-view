import { Link } from "@tanstack/react-router";
import type { ProjectView } from "@/lib/drill";

/** Wraps a figure so clicking it lists the projects behind it. Plain content when there are none. */
export function Drill({ view, on = true, className = "", hover = "hover:bg-accent", label, tip = true, children }: { view: ProjectView; on?: boolean; className?: string; hover?: string; label?: string | undefined; /** Off where the page shows the label itself. */ tip?: boolean; children: React.ReactNode }) {
  if (!on) return <div className={className}>{children}</div>;
  return <Link to="/app/projects" search={view} title={tip ? (label ?? "See the projects") : undefined} aria-label={tip ? undefined : label} className={`block rounded-lg transition duration-200 focus-visible:outline-2 focus-visible:outline-brand ${hover} ${className}`}>{children}</Link>;
}
