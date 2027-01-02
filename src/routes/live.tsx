import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Building2, ChevronLeft, ChevronRight, GraduationCap, Handshake, Layers, Maximize, Minimize, type LucideIcon } from "lucide-react";
import { CountUp } from "@/components/charts";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { AGREEMENT_PHOTOS, EVENT_PHOTOS, EVENT_POSTERS, type Picture } from "@/lib/live-photos";
import { getLive, type Live, type LivePicture } from "@/lib/live.functions";
import { CLIENTS, CLIENTS_PICTURE, MORE_CLIENTS, groupedPartners, withUploads, type Partner } from "@/lib/partners";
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
  const partnerGroups = groupedPartners(logos(data.partners));
  const active = data.verticals.filter((v) => v.projects > 0);
  const split = [
    { label: "completed", status: "Completed", value: data.completed, tone: "bg-completed" },
    { label: "under way now", status: "Ongoing", value: data.ongoing, tone: "bg-sidebar-primary" },
  ];
  const figures: { value: number; label: string; to: string; Icon: LucideIcon }[] = [
    { value: data.participants, label: "People trained", to: "#pictures", Icon: GraduationCap },
    { value: active.length, label: "Verticals at work", to: "#verticals", Icon: Layers },
    { value: data.clients, label: "Client organisations", to: "#clients", Icon: Building2 },
    { value: partnerGroups.reduce((sum, g) => sum + g.partners.length, 0), label: "Partners", to: "#partners", Icon: Handshake },
  ];

  return (
    <div className="min-h-screen bg-background">
      <header className="relative overflow-hidden bg-gradient-to-br from-sidebar via-primary to-brand text-white">
        <div aria-hidden className="absolute -right-40 -top-40 h-[34rem] w-[34rem] rounded-full bg-white/5" />
        <div aria-hidden className="absolute -bottom-56 -left-32 h-[28rem] w-[28rem] rounded-full bg-white/5" />
        <div className={`${wrap} relative flex items-center justify-between gap-4 pt-5`}>
          <div className="rounded-lg bg-card px-3 py-1.5"><img src="/nium-logo.png" alt="National Institute of Urban Management" width={433} height={116} className="h-auto w-36 sm:w-44" /></div>
          <div className="flex items-center gap-3">
            <LiveBadge at={dataUpdatedAt} stale={isError} />
            <FullScreen />
          </div>
        </div>
        <div className={`${wrap} relative grid items-center gap-8 pb-28 pt-8 lg:grid-cols-2 lg:gap-14 lg:pt-10`}>
          <div>
            <h1 className="text-balance font-serif text-4xl font-bold leading-tight tracking-tight sm:text-5xl">NIUM at work</h1>
            <p className="mt-3 max-w-xl text-lg text-white/80">The work of the National Institute of Urban Management, updated as it happens.</p>
            <div className="mt-8 max-w-xl">
              <p><span className="font-serif text-6xl font-bold leading-none"><CountUp value={data.projects} /></span><span className="ml-3 text-white/80">projects &amp; programmes</span></p>
              <div className="mt-5 flex h-3 gap-1 overflow-hidden rounded-full">
                {split.filter((s) => s.value > 0).map((s) => <div key={s.label} className={`grow-x ${s.tone}`} style={{ flexGrow: s.value, flexBasis: 0 }} />)}
              </div>
              <div className="mt-3 flex flex-wrap gap-3">
                {split.map((s) => (
                  <Link key={s.label} to="/app/dashboard" search={{ status: s.status }} className="group flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-1.5 text-sm transition duration-200 hover:-translate-y-0.5 hover:bg-white hover:text-primary active:scale-95">
                    <span className={`h-2.5 w-2.5 rounded-full ${s.tone}`} /><span className="font-semibold"><CountUp value={s.value} /></span>{s.label}
                  </Link>
                ))}
              </div>
            </div>
          </div>
          <Slideshow pictures={[...uploaded(data.photos), ...uploaded(data.mous), ...EVENT_PHOTOS, ...AGREEMENT_PHOTOS].slice(0, 8)} />
        </div>
      </header>

      <div className={`${wrap} relative -mt-16`}>
        <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {figures.map(({ value, label, to, Icon }) => (
            <li key={label}>
              <a href={to} className="lift group flex h-full flex-col gap-3 rounded-2xl border bg-card p-4 shadow-lg outline-none focus-visible:ring-2 focus-visible:ring-ring sm:flex-row sm:items-center sm:gap-4 sm:p-5">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand transition-colors duration-200 group-hover:bg-brand group-hover:text-white"><Icon className="h-6 w-6" /></span>
                <span><span className="block font-serif text-3xl font-bold leading-none text-primary sm:text-4xl"><CountUp value={value} /></span><span className="mt-1.5 block text-sm text-muted-foreground">{label}</span></span>
              </a>
            </li>
          ))}
        </ul>
      </div>

      <main className="space-y-12 py-12">
        {active.length > 0 && (
          <Section id="verticals" title="Our verticals">
            <ul className="grid gap-3 sm:grid-cols-[repeat(auto-fit,minmax(15rem,1fr))]">
              {active.map((v) => <VerticalCard key={v.id} v={v} all={data.verticals} />)}
            </ul>
          </Section>
        )}

        <Section id="clients" title="Our clients">
          <ul className={logoGrid}>
            {CLIENTS.map((c) => <ClientCard key={c.name} c={c} />)}
            {withUploads(MORE_CLIENTS, logos(data.clientLogos)).map((p) => <PartnerCard key={p.logo} p={p} />)}
          </ul>
        </Section>

        <Section id="partners" title="Our partners">
          {/* Groups sit side by side where they fit, so the headings add little height. */}
          <div className="flex flex-wrap gap-x-8 gap-y-6">
            {partnerGroups.map((g) => (
              <div key={g.title} className="flex w-full flex-col sm:w-auto">
                <h3 className="mb-2 text-sm font-semibold text-muted-foreground">{g.title}</h3>
                <ul className="grid flex-1 grid-cols-3 gap-3 sm:flex sm:flex-wrap sm:*:w-28">{g.partners.map((p) => <PartnerCard key={p.name} p={p} />)}</ul>
              </div>
            ))}
          </div>
        </Section>

        <Section title="MoUs and agreements">
          <Gallery pictures={[...uploaded(data.mous), ...AGREEMENT_PHOTOS]} label="MoU photos" />
        </Section>

        <Section id="pictures" title="Gallery of Events">
          <PhotoGrid pictures={[...uploaded(data.photos), ...EVENT_PHOTOS]} label="Event photos" />
        </Section>

        <Section title="Programmes and workshops">
          <Gallery pictures={EVENT_POSTERS} label="Event posters" />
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
const logoGrid = "grid grid-cols-[repeat(auto-fill,minmax(8rem,1fr))] gap-3 sm:gap-4";
const logoTile = "lift group flex flex-col items-center rounded-xl border bg-white px-3 py-4 text-center shadow-sm";
const logoName = "my-auto pt-3 text-xs font-medium leading-tight transition-colors group-hover:text-brand";

function Section({ id, title, children }: { id?: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className={`${wrap} scroll-mt-6`}>
      <h2 className="mb-4 font-serif text-2xl font-bold tracking-tight text-primary">{title}</h2>
      {children}
    </section>
  );
}

/** Pictures that change by themselves, holding still under the pointer. */
function Slideshow({ pictures }: { pictures: Picture[] }) {
  const [failed, setFailed] = useState<string[]>([]);
  const [i, setI] = useState(0);
  const [hold, setHold] = useState(false);
  const list = pictures.filter((p) => !failed.includes(p.src));
  const at = list.length ? i % list.length : 0;
  useEffect(() => {
    if (hold || list.length < 2 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setI((x) => x + 1), 5000);
    return () => clearInterval(t);
  }, [hold, list.length, i]);
  if (!list.length) return null;
  return (
    <figure onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)} className="group relative aspect-[16/10] overflow-hidden rounded-2xl bg-white/10 shadow-2xl ring-1 ring-white/20">
      {list.map((p, k) => (
        <img key={p.src} src={p.src} alt={k === at ? p.title : ""} aria-hidden={k !== at} onError={() => setFailed((f) => [...f, p.src])} className={`absolute inset-0 h-full w-full object-cover transition duration-1000 ${k === at ? "scale-100 opacity-100" : "scale-105 opacity-0"}`} />
      ))}
      <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent px-5 pb-4 pt-14">
        <span className="line-clamp-2 min-h-[2lh] content-end text-sm font-medium leading-snug">{list[at]!.title}</span>
        <span className="mt-2 flex gap-1.5">
          {list.map((p, k) => <button key={p.src} type="button" onClick={() => setI(k)} aria-label={`Picture ${k + 1}: ${p.title}`} aria-current={k === at} className={`h-1.5 rounded-full transition-all duration-300 hover:bg-white ${k === at ? "w-7 bg-white" : "w-3 bg-white/45"}`} />)}
        </span>
      </figcaption>
    </figure>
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
      <Link to="/app/verticals/$id" params={{ id: v.id }} style={{ "--vc": color } as React.CSSProperties} className="lift group flex h-full items-center gap-3 rounded-2xl border bg-card p-5 shadow-sm">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[color-mix(in_oklch,var(--vc)_14%,transparent)] text-[var(--vc)] transition-colors duration-200 group-hover:bg-[var(--vc)] group-hover:text-white"><Icon className="h-5 w-5" /></span>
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

const GRID_FIRST = 12;

/** Photos in even tiles: the first rows, then all of them on request. */
function PhotoGrid({ pictures, label }: { pictures: Picture[]; label: string }) {
  const [open, setOpen] = useState<Picture | null>(null);
  const [failed, setFailed] = useState<string[]>([]);
  const [all, setAll] = useState(false);
  const list = pictures.filter((p) => !failed.includes(p.src));
  return (
    <>
      <ul aria-label={label} className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
        {(all ? list : list.slice(0, GRID_FIRST)).map((p) => (
          <li key={p.src}>
            <button type="button" onClick={() => setOpen(p)} title={p.title} className="group lift flex h-full w-full flex-col overflow-hidden rounded-xl border bg-card text-left shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <span className="block aspect-[3/2] w-full overflow-hidden bg-muted">
                <img src={p.src} alt="" loading="lazy" onError={() => setFailed((f) => [...f, p.src])} className="h-full w-full object-cover object-[center_30%] transition duration-300 group-hover:scale-[1.04]" />
              </span>
              <Caption p={p} />
            </button>
          </li>
        ))}
      </ul>
      {list.length > GRID_FIRST && (
        <div className="mt-5 text-center">
          <button type="button" onClick={() => setAll(!all)} aria-expanded={all} className="rounded-full border bg-card px-5 py-2 text-sm font-medium text-primary shadow-sm transition hover:bg-muted">{all ? "Show fewer" : `Show all ${list.length} photos`}</button>
        </div>
      )}
      <Viewer pictures={list} open={open} setOpen={setOpen} />
    </>
  );
}

const day = (p: Picture) => p.when ?? (p.date ? new Date(`${p.date}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : null);

function Caption({ p }: { p: Picture }) {
  return (
    <span className="block px-3 py-2">
      <span className="line-clamp-2 min-h-[2lh] text-xs font-medium leading-snug">{p.title}</span>
      <span className="mt-0.5 block min-h-[1lh] text-xs text-muted-foreground">{day(p)}</span>
    </span>
  );
}

/** One picture enlarged, with buttons and arrow keys to step through the rest. */
function Viewer({ pictures, open, setOpen }: { pictures: Picture[]; open: Picture | null; setOpen: (p: Picture | null) => void }) {
  const step = (by: 1 | -1) => {
    const i = pictures.findIndex((p) => p.src === open?.src);
    if (i >= 0) setOpen(pictures[(i + by + pictures.length) % pictures.length]!);
  };
  const button = "rounded-full border bg-card p-2 text-primary transition hover:bg-muted";
  return (
    <Dialog open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
      <DialogContent aria-describedby={undefined} className="max-w-6xl" onKeyDown={(e) => { if (e.key === "ArrowRight") step(1); if (e.key === "ArrowLeft") step(-1); }}>
        {open && (
          <>
            <DialogTitle className="pr-6 font-serif">{open.title}</DialogTitle>
            <img key={open.src} src={open.src} alt={open.title} className="h-[45vh] w-full sm:h-[70vh] rounded-md bg-muted object-contain" />
            <div className="flex items-center justify-between gap-3 text-sm text-muted-foreground">
              <span>{day(open)}</span>
              {pictures.length > 1 && (
                <span className="flex items-center gap-2">
                  <span className="tabular-nums">{pictures.findIndex((p) => p.src === open.src) + 1} of {pictures.length}</span>
                  <button type="button" onClick={() => step(-1)} aria-label="Previous picture" className={button}><ChevronLeft className="h-4 w-4" /></button>
                  <button type="button" onClick={() => step(1)} aria-label="Next picture" className={button}><ChevronRight className="h-4 w-4" /></button>
                </span>
              )}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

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
  const list = pictures.filter((p) => !failed.includes(p.src));
  return (
    <>
      <div className="relative">
        {more.left && <button type="button" onClick={() => slide(-1)} aria-label="Earlier pictures" className={`${arrow} -left-4`}><ChevronLeft className="h-5 w-5" /></button>}
        {more.right && <button type="button" onClick={() => slide(1)} aria-label="More pictures" className={`${arrow} -right-4`}><ChevronRight className="h-5 w-5" /></button>}
        <ul ref={row} onScroll={measure} aria-label={label} className="flex snap-x gap-3 overflow-x-auto pb-6 pt-1 [scrollbar-width:thin]">
          {list.map((p) => (
            <li key={p.src} className="shrink-0 snap-start">
              <button type="button" onClick={() => setOpen(p)} title={p.title} className="group block overflow-hidden rounded-lg border bg-card text-left lift shadow-sm">
                <img src={p.src} alt="" loading="lazy" onLoad={measure} onError={() => setFailed((f) => [...f, p.src])} className="h-48 w-auto min-w-36 max-w-[80vw] bg-muted object-cover object-top transition duration-300 group-hover:scale-[1.04]" />
                {/* Zero width of its own, so the caption wraps to the picture's width. */}
                <span className="block w-0 min-w-full"><Caption p={p} /></span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <Viewer pictures={list} open={open} setOpen={setOpen} />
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
        <svg viewBox={`${x - 106} ${y - 90} 212 180`} className="h-16 w-full transition-transform duration-200 group-hover:scale-110" aria-hidden>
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
      {!failed && <img src={p.logo} alt="" loading="lazy" onError={() => setFailed(true)} className={`h-16 w-full object-contain transition-transform duration-200 group-hover:scale-110 ${p.dark ? "rounded bg-primary p-1" : ""}`} />}
      <span className={logoName}>{p.name}</span>
    </li>
  );
}
