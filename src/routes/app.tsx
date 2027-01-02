import { createFileRoute, Link, Outlet, redirect, useLocation, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Archive, CalendarClock, CalendarDays, CalendarX2, ChartColumn, ClipboardList, FileDown, FileStack, NotebookPen, UsersRound, ExternalLink, LayoutDashboard, FolderKanban, MonitorPlay, GraduationCap, Layers, List, ListTodo, CalendarCheck, FilePlus2, FileWarning, History, Settings2, Users, FileText, KeyRound, LogOut, Menu, Plus, X } from "lucide-react";
import { signOut as endSession } from "@/lib/api.functions";
import { TextSize, useTextSize } from "@/components/text-size";
import { fetchMe, homeFor, projectsQuery, verticalsQuery } from "@/lib/data";
import { readsProjects } from "@/lib/types";
import { verticalStyle } from "@/lib/vertical-style";
const logo = "/nium-logo.png";

export const Route = createFileRoute("/app")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    const me = await fetchMe();
    if (!me || !me.role) throw redirect({ to: "/", search: { next: location.href } });
    // Accounts with a temporary password must pick their own before doing anything else.
    if (me.mustChangePassword && location.pathname !== "/app/account") throw redirect({ to: "/app/account" });
    // Reporting Officers, Research Associates and staff have only the pages named here.
    const pages = me.role === "staff" || me.role === "hr" ? /^\/app\/(hr-reports|day|work-report|team-reports|team-analysis|teams|room|account)(\/|$)/ : /^\/app\/(research|day|work-report|team-reports|team-analysis|teams|room|account)(\/|$)/;
    if (!readsProjects(me.role) && !pages.test(location.pathname)) throw redirect({ to: homeFor(me.role) });
    return { me };
  },
  component: AppLayout,
});

const linkCls =
  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-sidebar-foreground/75 transition duration-150 active:scale-[0.98] [&>svg:first-child]:transition-transform hover:[&>svg:first-child]:scale-115 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground";
// Current page: lifted background, white text and a thin light-blue marker on the left.
const activeCls = { className: "!bg-white/10 !text-white shadow-[inset_3px_0_0_var(--sidebar-primary)]" };

function NavGroup({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section aria-label={title}>
      <h2 className="flex justify-between px-3 pb-1.5 font-sans text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-sidebar-foreground/55">
        {title}{note && <span className="font-normal normal-case tracking-normal">{note}</span>}
      </h2>
      <div className="flex flex-col gap-0.5">{children}</div>
    </section>
  );
}

function AppLayout() {
  const { me } = Route.useRouteContext();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [textSize, setTextSize] = useTextSize();

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await endSession();
    navigate({ to: "/", replace: true });
  }

  // Officials and admins jump straight to any vertical from the sidebar.
  const showVerticals = me.role === "admin" || me.role === "official";
  const verticals = useQuery({ ...verticalsQuery, enabled: showVerticals });
  const projects = useQuery({ ...projectsQuery, enabled: showVerticals });
  const countFor = (id: string) => projects.data?.filter((p) => p.vertical_id === id).length ?? 0;

  const isRa = me.role === "research_associate";
  const roleLabel = me.role === "admin" ? "Administrator" : me.role === "official" ? "Official" : me.role === "reporting_officer" ? "Reporting Officer" : isRa ? "Research Associate" : me.role === "staff" ? "Staff" : me.role === "hr" ? "HR" : "Vertical Head";
  const isHr = me.role === "hr";
  const isStaff = me.role === "staff" || isHr;
  const seesTeams = me.leadsTeam || readsProjects(me.role);
  const initials = (me.name ?? "U").split(" ").map((s: string) => s[0]).join("").slice(0, 2).toUpperCase();

  const isHead = me.role === "vertical_head";
  const isAdmin = me.role === "admin";
  // The vertical being looked at, if any, is already chosen in the new project form.
  const at = useLocation();
  const loading = useRouterState({ select: (s) => s.isLoading });
  const inVertical = at.pathname.match(/^\/app\/verticals\/([^/]+)/)?.[1] ?? (at.pathname === "/app/dashboard" ? (at.search as { v?: string }).v : undefined);
  const canAdd = isAdmin || (isHead && !!me.verticalId);
  // The verticals list is the only one that grows, so it comes last and never pushes the menu out of reach.
  const nav = (
    <nav className="space-y-5" onClick={() => setOpen(false)}>
      {canAdd && <Link to="/app/projects/new" search={{ v: inVertical }} className="flex items-center justify-center gap-2 rounded-lg bg-white px-3 py-2.5 text-sm font-semibold text-primary shadow-sm transition duration-150 hover:-translate-y-0.5 hover:shadow-lg active:translate-y-0 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"><Plus className="h-4 w-4" />Add project</Link>}
      {readsProjects(me.role) && <NavGroup title="Projects">
        {isHead && <Link to="/app/vertical" className={linkCls} activeProps={activeCls}><FolderKanban className="h-4 w-4" />My projects</Link>}
        {!isHead && <Link to="/app/dashboard" className={linkCls} activeProps={activeCls}><LayoutDashboard className="h-4 w-4" />Dashboard</Link>}
        {!isHead && <Link to="/app/projects" activeOptions={{ exact: true, includeSearch: false }} className={linkCls} activeProps={activeCls}><List className="h-4 w-4" />All projects</Link>}
        <Link to="/app/report" className={linkCls} activeProps={activeCls}><FileText className="h-4 w-4" />Project reports</Link>
      </NavGroup>}
      {(isStaff || me.inTeam || seesTeams) && <NavGroup title="Daily work">
        {(isHr || isAdmin) && <Link to="/app/hr-reports" className={linkCls} activeProps={activeCls} activeOptions={{ includeSearch: false }}><FileStack className="h-4 w-4" />All employees' reports</Link>}
        {(isStaff || me.inTeam) && <Link to="/app/day" className={linkCls} activeProps={activeCls}><NotebookPen className="h-4 w-4" />My daily report</Link>}
        {(isStaff || me.inTeam) && <Link to="/app/work-report" className={linkCls} activeProps={activeCls} activeOptions={{ includeSearch: false }}><FileDown className="h-4 w-4" />Monthly report</Link>}
        {seesTeams && <Link to="/app/team-reports" className={linkCls} activeProps={activeCls}><ClipboardList className="h-4 w-4" />Team reports</Link>}
        {seesTeams && <Link to="/app/team-analysis" className={linkCls} activeProps={activeCls} activeOptions={{ includeSearch: false }}><ChartColumn className="h-4 w-4" />Work analysis</Link>}
        {seesTeams && <Link to="/app/teams" className={linkCls} activeProps={activeCls}><UsersRound className="h-4 w-4" />Teams</Link>}
      </NavGroup>}
      {!isStaff && <NavGroup title="Research Associates">
        {isRa ? (
          <>
            {me.raId ? (
              <>
                <Link to="/app/research/$id" params={{ id: me.raId }} className={linkCls} activeProps={activeCls}><GraduationCap className="h-4 w-4" />My page</Link>
                <Link to="/app/research/tasks" className={linkCls} activeProps={activeCls}><ListTodo className="h-4 w-4" />Tasks</Link>
                <Link to="/app/research/weekly" className={linkCls} activeProps={activeCls}><CalendarCheck className="h-4 w-4" />Weekly update</Link>
                <Link to="/app/research/outputs" className={linkCls} activeProps={activeCls}><FilePlus2 className="h-4 w-4" />Publications &amp; outputs</Link>
                <Link to="/app/research/past" className={linkCls} activeProps={activeCls}><History className="h-4 w-4" />Past work</Link>
              </>
            ) : (
              <Link to="/app/research" className={linkCls} activeProps={activeCls}><GraduationCap className="h-4 w-4" />Fill in my details</Link>
            )}
            <Link to="/app/account" className={linkCls} activeProps={activeCls}><KeyRound className="h-4 w-4" />Change password</Link>
          </>
        ) : (
          <Link to="/app/research" className={linkCls} activeProps={activeCls}><GraduationCap className="h-4 w-4" />{isHead ? "My unit's RAs" : me.role === "reporting_officer" ? "My team" : "RA tracker"}</Link>
        )}
      </NavGroup>}
      <NavGroup title="Institute">
        <Link to="/app/room" className={linkCls} activeProps={activeCls}><CalendarClock className="h-4 w-4" />Conference room</Link>
        {showVerticals && <Link to="/app/records" className={linkCls} activeProps={activeCls}><Archive className="h-4 w-4" />Audits &amp; reports</Link>}
        <a href="/live" target="_blank" rel="noreferrer" title="Opens in a new tab" className={linkCls}><MonitorPlay className="h-4 w-4" />Live presentation<ExternalLink className="ml-auto h-3.5 w-3.5 opacity-50" /></a>
      </NavGroup>
      {isAdmin && (
        <NavGroup title="Administration">
          <Link to="/app/admin/users" className={linkCls} activeProps={activeCls}><Users className="h-4 w-4" />Manage users</Link>
          <Link to="/app/admin/verticals" className={linkCls} activeProps={activeCls}><Layers className="h-4 w-4" />Manage verticals</Link>
          <Link to="/app/admin/calendar" className={linkCls} activeProps={activeCls}><CalendarDays className="h-4 w-4" />Holiday calendar</Link>
          <Link to="/app/admin/closing" className={linkCls} activeProps={activeCls}><CalendarX2 className="h-4 w-4" />Closing dates</Link>
          <Link to="/app/missing-files" className={linkCls} activeProps={activeCls}><FileWarning className="h-4 w-4" />Missing files</Link>
          <Link to="/app/admin/research" className={linkCls} activeProps={activeCls}><Settings2 className="h-4 w-4" />RA tracker settings</Link>
        </NavGroup>
      )}
      {showVerticals && verticals.data && (
        <NavGroup title="Verticals" note="Projects">
          {verticals.data.map((v) => (
            <Link
              key={v.id}
              to="/app/verticals/$id"
              params={{ id: v.id }}
              className="flex items-start gap-3 rounded-lg px-3 py-1.5 text-[0.8125rem] leading-snug text-sidebar-foreground/75 transition duration-150 hover:translate-x-0.5 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground active:scale-[0.98]"
              activeProps={activeCls}
            >
              <span className="mx-1 mt-[5px] h-2 w-2 shrink-0 rounded-full ring-1 ring-white/35" style={{ background: verticalStyle(v, verticals.data).color }} />
              <span className="min-w-0 flex-1">{v.name}</span>
              <span className={`tabular-nums text-xs leading-[1.125rem] ${countFor(v.id) ? "font-semibold text-sidebar-primary" : "text-sidebar-foreground/40"}`}>{countFor(v.id)}</span>
            </Link>
          ))}
        </NavGroup>
      )}
    </nav>
  );

  return (
    <div className="min-h-screen bg-background lg:pl-64 print:bg-white print:pl-0">
      <aside
        className={`no-print fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-sidebar text-sidebar-foreground transition-transform lg:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"}`}
      >
        <div className="border-b border-sidebar-border px-4 py-4">
          <div className="flex items-start gap-2">
            {/* The logo is a wide wordmark (433×116), so it gets a full-width white plate. */}
            <div className="flex-1 rounded-lg bg-card px-3 py-2"><img src={logo} alt="National Institute of Urban Management" width={433} height={116} className="h-auto w-full" /></div>
            <button className="p-1 lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu"><X className="h-5 w-5" /></button>
          </div>
          {/* On phones the banner is hidden, so the text size sits in the menu. */}
          <TextSize size={textSize} onChange={setTextSize} className="mt-3 lg:hidden" />
        </div>
        <div className="flex-1 overflow-y-auto px-3 py-4 [scrollbar-color:rgb(255_255_255/0.2)_transparent] [scrollbar-width:thin]">{nav}</div>
        <div className="border-t border-sidebar-border p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-sidebar-primary text-sm font-bold text-sidebar-primary-foreground">{initials}</div>
            <div className="min-w-0 flex-1 leading-tight">
              <div className="truncate text-sm font-medium">{me.name}</div>
              <div className="truncate text-xs text-sidebar-foreground/60">{roleLabel}</div>
            </div>
            <Link to="/app/account" onClick={() => setOpen(false)} aria-label="Change password" title="Change password" className="-mr-2 rounded-md p-2 text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground" activeProps={{ className: "!bg-white/10 !text-white" }}>
              <KeyRound className="h-4 w-4" />
            </Link>
            <button onClick={signOut} aria-label="Sign out" title="Sign out" className="rounded-md p-2 text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground">
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>
      {open && <div className="no-print fixed inset-0 z-30 bg-foreground/40 lg:hidden" onClick={() => setOpen(false)} />}

      <header className="no-print sticky top-0 z-20 flex h-14 items-center gap-3 border-b bg-card/80 px-4 backdrop-blur lg:hidden">
        <button onClick={() => setOpen(true)} aria-label="Open menu"><Menu className="h-5 w-5" /></button>
        <span className="min-w-0 truncate font-serif font-bold">Program Monitoring Center</span>
        {canAdd && <Link to="/app/projects/new" search={{ v: inVertical }} className="ml-auto inline-flex shrink-0 items-center gap-1 rounded-md bg-primary px-2.5 py-1.5 text-xs font-semibold text-primary-foreground"><Plus className="h-4 w-4" />Add project</Link>}
      </header>
      {/* App banner on every page (phones show the name in the header above instead). */}
      <div className="no-print hidden items-center justify-between gap-4 bg-gradient-to-r from-sidebar via-primary to-brand px-8 py-4 text-white lg:flex">
        <div>
          <div className="font-serif text-2xl font-bold leading-tight tracking-tight">Program Monitoring Center</div>
          <div className="mt-0.5 text-[0.6875rem] uppercase tracking-[0.2em] text-white/70">National Institute of Urban Management</div>
        </div>
        <div className="flex items-center gap-5">
          <div className="text-right text-xs text-white/70">{new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</div>
          <TextSize size={textSize} onChange={setTextSize} />
        </div>
      </div>

      {/* A thin moving line at the top while the next page loads. */}
      {loading && <div className="no-print fixed inset-x-0 top-0 z-50 h-0.5 overflow-hidden"><div className="h-full w-1/3 bg-sidebar-primary [animation:load-bar_900ms_linear_infinite]" /></div>}
      <main className="px-4 py-6 sm:px-8 print:p-0">
        <Outlet />
      </main>
    </div>
  );
}
