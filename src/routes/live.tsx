import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, Maximize, Minimize } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { AGREEMENT_PHOTOS, EVENT_PHOTOS, type Picture } from "@/lib/live-photos";
import { getLive, type Live, type LivePicture } from "@/lib/live.functions";
import { CLIENTS, CLIENTS_PICTURE, PARTNERS, type Partner } from "@/lib/partners";
import { verticalStyle } from "@/lib/vertical-style";

// The public showcase: high-level figures only, refreshed on its own while it is on a screen.
const REFRESH_MS = 15_000;
const liveQuery = queryOptions({ queryKey: ["live"], queryFn: () => getLive(), refetchInterval: REFRESH_MS, refetchIntervalInBackground: true });

const DESCRIPTION = "The work of the National Institute of Urban Management, live: projects, training, verticals, MoUs and partners.";

export const Route = createFileRoute("/live")({
  head: () => ({
    meta: [
      { title: "NIUM Live · Our work at a glance" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "NIUM Live · Our work at a glance" },
      { property: "og:description", content: DESCRIPTION },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(liveQuery),
  component: LivePage,
});

const n = (x: number) => x.toLocaleString("en-IN");
const wrap = "mx-auto w-full max-w-[1500px] px-5 sm:px-10";

function LivePage() {
  const { data, dataUpdatedAt, isError } = useSuspenseQuery(liveQuery);
  const logos = (list: LivePicture[]): Partner[] => list.map((p) => ({ name: p.title, logo: `/api/records/${p.id}` }));
  // A logo uploaded under the name of a listed partner takes that partner's place.
  const added = logos(data.partners);
  const same = (a: Partner, b: Partner) => a.name.trim().toLowerCase() === b.name.trim().toLowerCase();
  const partners = [...PARTNERS.map((p) => added.find((a) => same(a, p)) ?? p), ...added.filter((a) => !PARTNERS.some((p) => same(a, p)))];
  const active = data.verticals.filter((v) => v.projects > 0);
  const figures: { value: number; label: string; search?: { status: string } }[] = [
    { value: data.projects, label: "Projects & programmes" },
    { value: data.completed, label: "Completed", search: { status: "Completed" } },
    { value: data.ongoing, label: "Under way now", search: { status: "Ongoing" } },
    { value: data.participants, label: "People trained" },
    { value: data.clients, label: "Client organisations" },
    { value: partners.length, label: "Partners" },
  ];

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-gradient-to-br from-sidebar via-primary to-brand text-white">
        <div className={`${wrap} flex items-center justify-between gap-4 pt-5`}>
          <div className="rounded-lg bg-card px-3 py-1.5"><img src="/nium-logo.png" alt="National Institute of Urban Management" width={433} height={116} className="h-auto w-36 sm:w-44" /></div>
          <div className="flex items-center gap-3">
            <LiveBadge at={dataUpdatedAt} stale={isError} />
            <FullScreen />
          </div>
        </div>
        <div className={`${wrap} pb-7 pt-6 sm:pt-7`}>
          <h1 className="max-w-4xl text-balance font-serif text-3xl font-bold leading-tight tracking-tight sm:text-4xl">NIUM at work</h1>
          <p className="mt-1 max-w-2xl text-white/80">The work of the National Institute of Urban Management, updated as it happens.</p>
          <dl className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-xl bg-white/20 sm:grid-cols-3 lg:grid-cols-6">
            {figures.map((f) => (
              <Link key={f.label} to="/app/dashboard" search={f.search ?? {}} className="group flex flex-col-reverse justify-end bg-primary px-5 py-4 outline-none transition hover:bg-sidebar-accent focus-visible:bg-sidebar-accent">
                <dt className="mt-1 flex items-center gap-1 text-sm text-white/75 group-hover:text-white">{f.label}<ArrowRight className="h-3.5 w-3.5 opacity-0 transition group-hover:opacity-100" /></dt>
                <dd className="font-serif text-3xl font-bold tabular-nums sm:text-4xl">{n(f.value)}</dd>
              </Link>
            ))}
          </dl>
        </div>
      </header>

      <main className="space-y-9 py-8">
        {active.length > 0 && (
          <Section title="Our verticals">
            <ul className="grid gap-3 sm:grid-cols-[repeat(auto-fit,minmax(15rem,1fr))]">
              {active.map((v) => <VerticalCard key={v.id} v={v} all={data.verticals} />)}
            </ul>
          </Section>
        )}

        <Section title="Our clients">
          <ul className={logoGrid}>
            {CLIENTS.map((c) => <ClientCard key={c.name} c={c} />)}
            {logos(data.clientLogos).map((p) => <PartnerCard key={p.logo} p={p} />)}
          </ul>
        </Section>

        <Section title="Our partners">
          <ul className={logoGrid}>{partners.map((p) => <PartnerCard key={p.logo ?? p.name} p={p} />)}</ul>
        </Section>

        <Section title="MoUs and agreements">
          <Gallery pictures={[...uploaded(data.mous), ...AGREEMENT_PHOTOS]} label="MoU photos" />
        </Section>

        <Section title="In pictures">
          <Gallery pictures={[...uploaded(data.photos), ...EVENT_PHOTOS]} label="Event photos" />
        </Section>
      </main>

      <footer className="border-t bg-card">
        <div className={`${wrap} flex flex-wrap items-center justify-between gap-3 py-4 text-sm text-muted-foreground`}>
          <span>National Institute of Urban Management</span>
          <Link to="/app/dashboard" className="inline-flex items-center gap-1 font-medium text-primary hover:underline">Open the portal<ArrowRight className="h-4 w-4" /></Link>
        </div>
      </footer>
    </div>
  );
}

/** As many small tiles per row as fit, so all the logos take one or two rows. */
const logoGrid = "grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-2.5";
const logoTile = "flex flex-col items-center rounded-lg border bg-white px-2 py-2.5 text-center shadow-sm";
const logoName = "my-auto pt-1.5 text-xs font-medium leading-tight";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className={wrap}>
      <h2 className="mb-3 font-serif text-xl font-bold tracking-tight text-primary">{title}</h2>
      {children}
    </section>
  );
}

/** Time of the last successful refresh. Filled in after load, since the server's clock text would differ. */
function LiveBadge({ at, stale }: { at: number; stale: boolean }) {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  return (
    <span className="inline-flex items-center gap-2 text-sm text-white/85">
      <span className="relative flex h-2.5 w-2.5">
        {!stale && <span className="absolute inset-0 animate-ping rounded-full bg-completed opacity-75 motion-reduce:hidden" />}
        <span className={`relative h-2.5 w-2.5 rounded-full ${stale ? "bg-white/50" : "bg-completed"}`} />
      </span>
      <span>{stale ? "Reconnecting" : "Live"}{ready && <span className="hidden tabular-nums sm:inline"> · updated {new Date(at).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", second: "2-digit" })}</span>}</span>
    </span>
  );
}

function FullScreen() {
  const [full, setFull] = useState(false);
  useEffect(() => {
    const sync = () => setFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);
  const Icon = full ? Minimize : Maximize;
  return (
    <button type="button" onClick={() => (full ? document.exitFullscreen() : document.documentElement.requestFullscreen())} aria-label={full ? "Exit full screen" : "Full screen"} title={full ? "Exit full screen" : "Full screen"} className="hidden rounded-lg border border-white/30 p-2 transition hover:bg-white/10 sm:block">
      <Icon className="h-4 w-4" />
    </button>
  );
}

function VerticalCard({ v, all }: { v: Live["verticals"][number]; all: Live["verticals"] }) {
  const { color, Icon } = verticalStyle(v, all);
  return (
    <li>
      <Link to="/app/verticals/$id" params={{ id: v.id }} style={{ "--vc": color } as React.CSSProperties} className="group flex h-full items-center gap-3 rounded-xl border bg-card px-4 py-3 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[color-mix(in_oklch,var(--vc)_14%,transparent)] text-[var(--vc)]"><Icon className="h-5 w-5" /></span>
        <span className="min-w-0 flex-1">
          <h3 className="font-serif font-semibold leading-snug">{v.name}</h3>
          {v.completed > 0 && <p className="text-xs text-muted-foreground">{n(v.completed)} completed</p>}
        </span>
        <span className="font-serif text-3xl font-bold tabular-nums">{n(v.projects)}</span>
      </Link>
    </li>
  );
}

const uploaded = (list: LivePicture[]): Picture[] => list.map((p) => ({ src: `/api/records/${p.id}`, title: p.title, date: p.date }));

/** One row of pictures that slides sideways, each in its own shape at the same height. */
function Gallery({ pictures, label }: { pictures: Picture[]; label: string }) {
  const [open, setOpen] = useState<Picture | null>(null);
  const [failed, setFailed] = useState<string[]>([]);
  const row = useRef<HTMLUListElement>(null);
  const [more, setMore] = useState({ left: false, right: false });
  const measure = () => {
    const el = row.current;
    if (el) setMore({ left: el.scrollLeft > 4, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 });
  };
  useEffect(() => {
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);
  const slide = (by: 1 | -1) => row.current?.scrollBy({ left: by * row.current.clientWidth * 0.8, behavior: "smooth" });
  const arrow = "absolute top-20 z-10 hidden rounded-full border bg-card p-2 text-primary shadow-md transition hover:bg-muted sm:block";
  const date = (d?: string | null) => (d ? new Date(`${d}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" }) : null);
  return (
    <>
      <div className="relative">
        {more.left && <button type="button" onClick={() => slide(-1)} aria-label="Earlier pictures" className={`${arrow} -left-4`}><ChevronLeft className="h-5 w-5" /></button>}
        {more.right && <button type="button" onClick={() => slide(1)} aria-label="More pictures" className={`${arrow} -right-4`}><ChevronRight className="h-5 w-5" /></button>}
        <ul ref={row} onScroll={measure} aria-label={label} className="flex snap-x gap-3 overflow-x-auto pb-2 [scrollbar-width:thin]">
          {pictures.filter((p) => !failed.includes(p.src)).map((p) => (
            <li key={p.src} className="shrink-0 snap-start">
              <button type="button" onClick={() => setOpen(p)} title={p.title} className="group block overflow-hidden rounded-lg border bg-card text-left shadow-sm transition hover:shadow-md">
                <img src={p.src} alt="" loading="lazy" onLoad={measure} onError={() => setFailed((f) => [...f, p.src])} className="h-48 w-auto min-w-36 max-w-[80vw] bg-muted object-cover object-top transition group-hover:brightness-105" />
                {/* Zero width of its own, so the caption wraps to the picture's width. */}
                <span className="block w-0 min-w-full px-3 py-2">
                  <span className="line-clamp-2 min-h-[2lh] text-xs font-medium leading-snug">{p.title}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <Dialog open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent className="max-w-6xl">
          {open && (
            <>
              <DialogTitle className="pr-6 font-serif">{open.title}</DialogTitle>
              <img src={open.src} alt={open.title} className="max-h-[78vh] w-full rounded-md bg-muted object-contain" />
              {open.date && <p className="text-sm text-muted-foreground">{date(open.date)}</p>}
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

function ClientCard({ c }: { c: (typeof CLIENTS)[number] }) {
  const [failed, setFailed] = useState(false);
  const { x, y, bottom = 90 } = c;
  // Just inside the cell's outline, so its border stays out of the picture.
  const cell = [[-106, 0], [-54, -90], [54, -90], [106, 0], [106 - bottom * 0.578, bottom], [-106 + bottom * 0.578, bottom]];
  const id = `cell-${x}-${y}`;
  return (
    <li className={logoTile}>
      {!failed && (
        <svg viewBox={`${x - 106} ${y - 90} 212 180`} className="h-14 w-full" aria-hidden>
          <clipPath id={id}><polygon points={cell.map(([dx, dy]) => `${x + dx!},${y + dy!}`).join(" ")} /></clipPath>
          <image href={CLIENTS_PICTURE.src} width={CLIENTS_PICTURE.width} height={CLIENTS_PICTURE.height} clipPath={`url(#${id})`} onError={() => setFailed(true)} />
        </svg>
      )}
      <span className={logoName}>{c.name}</span>
    </li>
  );
}

function PartnerCard({ p }: { p: Partner }) {
  const [failed, setFailed] = useState(false);
  return (
    <li className={logoTile}>
      {!p.logo && <span aria-hidden className="flex h-14 w-full items-center justify-center font-serif text-lg font-bold leading-none text-primary">{p.name}</span>}
      {p.logo && !failed && <img src={p.logo} alt="" loading="lazy" onError={() => setFailed(true)} className={`h-14 w-full object-contain ${p.dark ? "rounded bg-primary p-1" : ""}`} />}
      <span className={logoName}>{p.name}</span>
    </li>
  );
}
