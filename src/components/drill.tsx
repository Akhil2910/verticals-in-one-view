import { Link } from "@tanstack/react-router";
import type { ProjectView } from "@/lib/drill";

/** Wraps a figure so clicking it lists the projects behind it. Plain content when there are none. */
export function Drill({ view, on = true, className = "", hover = "hover:bg-muted/50", label, children }: { view: ProjectView; on?: boolean; className?: string; hover?: string; label?: string; children: React.ReactNode }) {
  if (!on) return <div className={className}>{children}</div>;
  return <Link to="/app/projects" search={view} title={label ?? "See the projects"} className={`block rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-brand ${hover} ${className}`}>{children}</Link>;
}
