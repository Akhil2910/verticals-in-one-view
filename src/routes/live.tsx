import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ArrowRight, Maximize, Minimize } from "lucide-react";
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
  const partners = [...PARTNERS, ...logos(data.partners)];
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
        <div className={`${wrap} flex items-center justify-between gap-4 pt-6`}>
          <div className="rounded-lg bg-card px-4 py-2"><img src="/nium-logo.png" alt="National Institute of Urban Management" width={433} height={116} className="h-auto w-44 sm:w-56" /></div>
          <div className="flex items-center gap-3">
            <LiveBadge at={dataUpdatedAt} stale={isError} />
            <FullScreen />
          </div>
        </div>
        <div className={`${wrap} pb-12 pt-12 sm:pb-16 sm:pt-16`}>
          <h1 className="max-w-4xl text-balance font-serif text-4xl font-bold leading-tight tracking-tight sm:text-6xl">NIUM at work</h1>
          <p className="mt-4 max-w-2xl text-lg text-white/80">The work of the National Institute of Urban Management, updated as it happens.</p>
          <dl className="mt-12 grid grid-cols-2 gap-px overflow-hidden rounded-xl bg-white/20 md:grid-cols-3 xl:grid-cols-6">
            {figures.map((f) => (
              <Link key={f.label} to="/app/dashboard" search={f.search ?? {}} className="group flex flex-col-reverse justify-end bg-primary p-5 outline-none transition hover:bg-sidebar-accent focus-visible:bg-sidebar-accent sm:p-6">
                <dt className="mt-2 flex items-center gap-1 text-sm text-white/75 group-hover:text-white">{f.label}<ArrowRight className="h-3.5 w-3.5 opacity-0 transition group-hover:opacity-100" /></dt>
                <dd className="font-serif text-4xl font-bold tabular-nums sm:text-5xl">{n(f.value)}</dd>
              </Link>
            ))}
          </dl>
        </div>
      </header>

      <main className="space-y-16 py-14 sm:space-y-20">
        {active.length > 0 && (
          <Section title="Our verticals" text="Projects in each of our verticals.">
            <ul className={`grid gap-4 sm:grid-cols-2 ${active.length % 4 && active.length % 3 === 0 ? "lg:grid-cols-3" : "xl:grid-cols-4"}`}>
              {active.map((v) => <VerticalCard key={v.id} v={v} all={data.verticals} />)}
            </ul>
          </Section>
        )}

        <Section title="MoUs and agreements" text="Signing ceremonies and exchanges.">
          <Gallery pictures={[...uploaded(data.mous), ...AGREEMENT_PHOTOS]} />
        </Section>

        <Section title="In pictures" text="Workshops, trainings, meetings and visits.">
          <Gallery pictures={[...uploaded(data.photos), ...EVENT_PHOTOS]} flowing />
        </Section>

        <Section title="Our partners" text="Institutions we work with.">
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
            {partners.map((p) => <PartnerCard key={p.logo} p={p} />)}
          </ul>
        </Section>

        <Section title="Our clients" text="Organisations we have worked for.">
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-5">
            {CLIENTS.map((c) => <ClientCard key={c.name} c={c} />)}
            {logos(data.clientLogos).map((p) => <PartnerCard key={p.logo} p={p} />)}
          </ul>
        </Section>
      </main>

      <footer className="border-t bg-card">
        <div className={`${wrap} flex flex-wrap items-center justify-between gap-3 py-6 text-sm text-muted-foreground`}>
          <span>National Institute of Urban Management</span>
          <Link to="/app/dashboard" className="inline-flex items-center gap-1 font-medium text-primary hover:underline">Open the portal<ArrowRight className="h-4 w-4" /></Link>
        </div>
      </footer>
    </div>
  );
}

function Section({ title, text, children }: { title: string; text: string; children: React.ReactNode }) {
  return (
    <section className={wrap}>
      <h2 className="font-serif text-3xl font-bold tracking-tight text-primary">{title}</h2>
      <p className="mb-6 mt-1 text-muted-foreground">{text}</p>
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
      <Link to="/app/verticals/$id" params={{ id: v.id }} style={{ "--vc": color } as React.CSSProperties} className="group flex h-full flex-col rounded-xl border bg-card p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
        <div className="flex items-start justify-between">
          <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-[color-mix(in_oklch,var(--vc)_14%,transparent)] text-[var(--vc)]"><Icon className="h-5 w-5" /></span>
          <ArrowRight className="h-4 w-4 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-[var(--vc)]" />
        </div>
        <div className="mt-5 font-serif text-4xl font-bold tabular-nums">{n(v.projects)}</div>
        <h3 className="mt-1 font-serif text-lg font-semibold leading-snug">{v.name}</h3>
        {v.completed > 0 && <p className="mt-1 text-sm text-muted-foreground">{n(v.completed)} completed</p>}
      </Link>
    </li>
  );
}

const uploaded = (list: LivePicture[]): Picture[] => list.map((p) => ({ src: `/api/records/${p.id}`, title: p.title, date: p.date }));

/** `flowing` keeps each picture's own shape, for sets that mix wide photos with tall sheets. */
function Gallery({ pictures, flowing }: { pictures: Picture[]; flowing?: boolean }) {
  const [open, setOpen] = useState<Picture | null>(null);
  const [failed, setFailed] = useState<string[]>([]);
  const date = (d?: string | null) => (d ? new Date(`${d}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" }) : null);
  return (
    <>
      <ul className={flowing ? "columns-1 gap-4 sm:columns-2 lg:columns-3 xl:columns-4" : "grid gap-4 sm:grid-cols-2 lg:grid-cols-3"}>
        {pictures.filter((p) => !failed.includes(p.src)).map((p) => (
          <li key={p.src} className={flowing ? "mb-4 break-inside-avoid" : ""}>
            <button type="button" onClick={() => setOpen(p)} className="group block h-full w-full overflow-hidden rounded-xl border bg-card text-left shadow-sm transition hover:shadow-md">
              <span className={`block overflow-hidden bg-muted ${flowing ? "" : "aspect-[3/2]"}`}>
                <img src={p.src} alt="" loading="lazy" onError={() => setFailed((f) => [...f, p.src])} className={`w-full transition duration-300 group-hover:scale-[1.03] ${flowing ? "min-h-24" : "h-full object-cover object-top"}`} />
              </span>
              <span className="block p-4">
                <span className="line-clamp-3 font-serif font-semibold">{p.title}</span>
                {p.date && <span className="mt-0.5 block text-sm text-muted-foreground">{date(p.date)}</span>}
              </span>
            </button>
          </li>
        ))}
      </ul>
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
    <li className="flex flex-col items-center rounded-xl border bg-white p-4 text-center shadow-sm">
      {!failed && (
        <svg viewBox={`${x - 106} ${y - 90} 212 180`} className="h-32 w-full" aria-hidden>
          <clipPath id={id}><polygon points={cell.map(([dx, dy]) => `${x + dx!},${y + dy!}`).join(" ")} /></clipPath>
          <image href={CLIENTS_PICTURE.src} width={CLIENTS_PICTURE.width} height={CLIENTS_PICTURE.height} clipPath={`url(#${id})`} onError={() => setFailed(true)} />
        </svg>
      )}
      <span className="my-auto pt-3 text-sm font-medium">{c.name}</span>
    </li>
  );
}

function PartnerCard({ p }: { p: Partner }) {
  const [failed, setFailed] = useState(false);
  return (
    <li className="flex flex-col items-center rounded-xl border bg-white p-4 text-center shadow-sm">
      {!failed && <img src={p.logo} alt="" loading="lazy" onError={() => setFailed(true)} className={`h-20 w-full object-contain ${p.dark ? "rounded-md bg-primary p-2" : ""}`} />}
      <span className="my-auto pt-3 text-sm font-medium">{p.name}</span>
    </li>
  );
}
