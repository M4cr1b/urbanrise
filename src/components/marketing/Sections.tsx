import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Bath,
  BedDouble,
  Compass,
  ImageIcon,
  Leaf,
  LineChart,
  Ruler,
  Scale,
  ShieldCheck,
  Sun,
  Users,
  Wind,
} from "lucide-react";
import { EcoBadge } from "@/components/ui/Badges";
import { MODULES, SITE, SUPPORT_MAILTO } from "@/lib/site";
import { formatCedi, formatCediCompact, formatSqm } from "@/lib/format";
import type { Property, NationalStats } from "@/lib/types";

/* ---------------------------------------------------------------------------
   Hero copy — the left column of the landing stage.
   ------------------------------------------------------------------------ */

export function HeroCopy({ children }: { children?: React.ReactNode }) {
  return (
    <div>
      <p className="section-kicker">Find your place in Ghana</p>
      <h1 className="hero-title mb-4 font-headline text-primary md:mb-5">
        <span className="hero-phrase">Live well.</span>{" "}
        <span className="hero-phrase hero-accent">Build green.</span>{" "}
        <span className="hero-phrase">Buy smart.</span>
      </h1>
      <p className="hero-description mb-5 text-on-surface-variant md:mb-6">
        Homes for sale across Greater Accra, the prices behind every
        neighbourhood, and the people who can help you close, gathered in
        one calm, honest place.
      </p>
      <div className="hero-trust mb-6 flex items-center gap-2 text-on-surface-variant">
        <ShieldCheck className="size-4 shrink-0 text-secondary" aria-hidden />
        Asking prices are clearly labelled and never dressed up as sales.
      </div>
      {children}
    </div>
  );
}

/* ---------------------------------------------------------------------------
   The panel that grows out of the portal.

   It sits on the same surface colour the document continues in, so when the
   runway ends and the stage unsticks the join is invisible.
   ------------------------------------------------------------------------ */

// Four cards, not five: the panel is pinned inside a 100vh stage and has to fit
// a phone without scrolling. The Green Building Hub has its own section below.
const PILLARS = [
  {
    icon: Compass,
    title: "Homes for sale",
    body: "Houses, apartments, villas and compound houses from Adenta to Cantonments, with every agent's asking price, tenure and contact laid out plainly.",
    href: MODULES.search.href,
  },
  {
    icon: LineChart,
    title: "Neighbourhood prices",
    body: "Typical asking prices, price ranges and cedi per square metre for each neighbourhood, so you know what fair looks like before you negotiate.",
    href: MODULES.market.href,
  },
  {
    icon: Scale,
    title: "Valuation studio",
    body: "Set a home beside comparable listings and reported sales, weigh every difference, and download an indicative valuation report.",
    href: MODULES.valuation.href,
  },
  {
    icon: Users,
    title: "Estate professionals",
    body: "Valuers, agents, lawyers, architects, engineers and mortgage consultants. Everyone the deal needs, from viewing to title, in one directory.",
    href: MODULES.professionals.href,
  },
];

/**
 * Sizing note: this panel is pinned inside a 100vh stage during the reveal, so
 * it has to fit a phone viewport without scrolling — hence the two-column
 * pillar grid and tighter type below `md`, rather than the single column the
 * cards would otherwise fall into.
 */
export function PortalPanel() {
  return (
    <section className="topo-bg flex h-full items-center bg-surface md:overflow-hidden">
      <div className="mx-auto w-full max-w-container-max px-margin-mobile py-8 md:px-margin-desktop md:py-12">
        <p className="section-kicker">
          One platform, the whole journey
        </p>
        <h2 className="section-title mb-3 max-w-3xl font-headline text-headline-lg text-primary md:mb-4 md:text-headline-xl">
          Greater Accra&apos;s property market, finally in plain sight.
        </h2>
        <p className="mb-6 max-w-2xl text-body-md text-on-surface-variant md:mb-10 md:text-body-lg">
          No more chasing listings across agencies, portals and WhatsApp
          groups. Search, compare, value and find the right people, with
          every source clearly labelled.
        </p>

        <div className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2 md:gap-4 lg:grid-cols-4">
          {PILLARS.map(({ icon: Icon, title, body, href }) => (
            <Link
              key={title}
              href={href}
              className="surface-card group p-4 md:p-6"
            >
              <Icon
                className="pillar-icon mb-2 size-5 text-secondary md:mb-4 md:size-6"
                aria-hidden
              />
              <h3 className="mb-1.5 font-headline text-body-md font-semibold text-primary md:mb-2 md:text-headline-md">
                {title}
              </h3>
              <p className="text-sm leading-relaxed text-on-surface-variant">
                {body}
              </p>
              <span className="mt-4 hidden items-center gap-1 text-label-caps text-secondary opacity-0 transition-opacity group-hover:opacity-100 md:inline-flex">
                Explore <ArrowRight className="size-3.5" aria-hidden />
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------------------
   Stats band
   ------------------------------------------------------------------------ */

export function StatsBand({ stats }: { stats: NationalStats }) {
  return (
    <section className="stats-band border-y border-outline-variant/30 bg-surface-bright">
      <div className="mx-auto flex max-w-container-max flex-wrap items-center justify-between gap-4 px-margin-mobile font-data text-data-sm text-on-surface md:px-margin-desktop [&>div]:flex-wrap">
        <div className="flex items-center gap-2">
          <Compass className="size-4 text-primary" aria-hidden />
          {stats.listingCount.toLocaleString("en-GH")} homes listed
        </div>
        <div className="flex items-center gap-2">
          <span className="text-on-surface-variant">Typical asking price · Greater Accra</span>
          <span className="font-semibold">
            {formatCediCompact(stats.medianGreaterAccra)}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-on-surface-variant">{stats.areaCount} neighbourhoods tracked</span>
        </div>
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------------------
   Featured homes
   ------------------------------------------------------------------------ */

export function PropertyCard({
  property,
  priority = false,
}: {
  property: Property;
  priority?: boolean;
}) {
  return (
    <Link
      href={`/property/${property.id}`}
      className="surface-card group overflow-hidden"
    >
      <div className="relative aspect-4/3 overflow-hidden bg-surface">
        <Image
          src={property.images[0]}
          alt={`${property.type} at ${property.address}`}
          fill
          // On phones the search card moves below the reveal, which pulls the
          // first featured card up into the LCP slot.
          priority={priority}
          quality={90}
          sizes="(min-width: 1280px) 574px, (min-width: 768px) 50vw, 100vw"
          className="object-cover"
        />
        <EcoBadge rating={property.ecoRating} className="absolute left-4 top-4" />
        {property.images.length > 1 && (
          <span className="absolute bottom-4 right-4 flex items-center gap-1 rounded-sm bg-black/65 px-1.5 py-0.5 font-data text-[11px] text-white">
            <ImageIcon className="size-3" aria-hidden />
            {property.images.length}
          </span>
        )}
      </div>
      <div className="property-card-body relative">
        <div className="topo-bg pointer-events-none absolute bottom-0 right-0 size-24 opacity-30" />
        <div className="property-card-price mb-2 text-primary">
          {formatCedi(property.askingPrice)}
        </div>
        <div className="property-card-address mb-4 text-on-surface">
          {property.bedrooms}-Bed {property.style}, {property.address}
        </div>
        <div className="flex items-center gap-4 border-t border-outline-variant/30 pt-4 font-data text-data-sm text-on-surface-variant">
          <span className="flex items-center gap-1">
            <BedDouble className="size-4" aria-hidden /> {property.bedrooms}
          </span>
          <span className="flex items-center gap-1">
            <Bath className="size-4" aria-hidden /> {property.bathrooms}
          </span>
          <span className="flex items-center gap-1">
            <Ruler className="size-4" aria-hidden />{" "}
            {formatSqm(property.floorAreaSqm)}
          </span>
        </div>
      </div>
    </Link>
  );
}

export function FeaturedHomes({ properties }: { properties: Property[] }) {
  return (
    <section className="mx-auto max-w-container-max px-margin-mobile py-section-gap md:px-margin-desktop">
      <div className="section-heading mb-6 flex flex-wrap justify-between gap-3 md:mb-10">
        <div>
          <p className="section-kicker">On the market now</p>
          <h2 className="section-title font-headline text-headline-lg text-primary">
            Featured homes
          </h2>
        </div>
        <Link
          href="/search"
          className="section-link flex items-center text-secondary hover:underline"
        >
          View all <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
      <div className="grid gap-gutter md:grid-cols-2">
        {properties.map((p, i) => (
          <PropertyCard key={p.id} property={p} priority={i === 0} />
        ))}
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------------------
   Green Building Hub teaser
   ------------------------------------------------------------------------ */

export function GreenHubTeaser() {
  return (
    <section className="relative overflow-hidden bg-surface-container-low py-section-gap">
      <div className="topo-bg absolute inset-0 opacity-40" />
      <div className="relative mx-auto grid max-w-container-max items-center gap-gutter px-margin-mobile md:grid-cols-2 md:px-margin-desktop">
        <div>
          <p className="section-kicker">A lighter footprint</p>
          <h2 className="section-title mb-4 font-headline text-headline-lg text-primary">
            Green Building Hub
          </h2>
          <p className="mb-8 text-body-lg text-on-surface-variant">
            Building or renovating? Compare lower-carbon blocks, roofing,
            insulation, solar and water systems, see roughly how much carbon
            each one saves and what it costs, then call the Greater Accra
            suppliers who stock it.
          </p>
          <Link
            href="/green-hub"
            className="action-secondary flex min-h-12 w-fit items-center gap-2 border border-primary/40 px-6 py-3 text-primary hover:bg-primary/5"
          >
            Explore the Green Hub
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
        <div className="grid min-w-0 grid-cols-1 gap-4 min-[400px]:grid-cols-2">
          <div className="surface-panel min-w-0 p-5 md:p-6">
            <Wind className="mb-4 size-8 text-tertiary-container" aria-hidden />
            <h3 className="mb-2 font-headline text-headline-md text-primary">
              Cooler interiors
            </h3>
            <p className="font-data text-data-sm text-on-surface-variant">
              Insulation and roofing that keep the Accra heat outside.
            </p>
          </div>
          <div className="surface-panel min-w-0 p-5 min-[400px]:mt-8 md:p-6">
            <Sun className="mb-4 size-8 text-secondary" aria-hidden />
            <h3 className="mb-2 font-headline text-headline-md text-primary">
              Energy
            </h3>
            <p className="font-data text-data-sm text-on-surface-variant">
              Solar panels and battery backup for life beyond dumsor.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------------------
   Footer
   ------------------------------------------------------------------------ */

const FOOTER_COLUMNS = [
  {
    heading: "Explore",
    links: [
      { href: MODULES.search.href, label: "Homes for sale" },
      { href: MODULES.market.href, label: MODULES.market.name },
      { href: MODULES.valuation.href, label: MODULES.valuation.name },
    ],
  },
  {
    heading: "Connect",
    links: [
      { href: MODULES.professionals.href, label: MODULES.professionals.name },
      { href: MODULES.greenHub.href, label: MODULES.greenHub.name },
      { href: SUPPORT_MAILTO, label: "Email us" },
    ],
  },
  {
    heading: "UrbanRise",
    links: [
      { href: "/about", label: "About us" },
      { href: "/help", label: "Help & FAQ" },
      { href: "/legal", label: "Terms & privacy" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="site-footer border-t border-outline-variant/30 bg-surface-container-low">
      <div className="mx-auto grid max-w-container-max grid-cols-6 gap-gutter px-margin-mobile py-section-gap md:px-margin-desktop">
        <div className="col-span-6 flex flex-col gap-4 md:col-span-2">
          <div className="brand-wordmark flex items-center gap-2 font-headline text-headline-md text-primary">
            <Leaf className="size-6" aria-hidden />
            UrbanRise
          </div>
          <p className="mt-4 max-w-sm text-body-md text-on-surface-variant">
            Clearer property decisions for Greater Accra: honest prices,
            local evidence and greener ways to build.
          </p>
          <p className="max-w-sm font-data text-data-sm text-on-surface-variant">
            <a href={SUPPORT_MAILTO} className="hover:text-primary hover:underline">{SITE.email}</a>
            {" · "}
            <a href={`tel:${SITE.phone}`} className="hover:text-primary hover:underline">{SITE.phoneDisplay}</a>
          </p>
          <p className="mt-8 font-data text-data-sm text-on-surface-variant">
            © 2026 {SITE.fullName}. Listings are advertisements by their agents.
          </p>
        </div>

        {FOOTER_COLUMNS.map((col) => (
          <div key={col.heading} className="col-span-3 md:col-span-1">
            <h4 className="mb-4 font-data text-data-sm font-semibold uppercase tracking-wider text-primary">
              {col.heading}
            </h4>
            <ul className="flex flex-col gap-3">
              {col.links.map((l) => {
                const className = "inline-flex min-h-11 items-center text-body-md text-on-surface-variant transition-colors hover:text-primary hover:underline hover:decoration-secondary";
                return (
                  <li key={l.label}>
                    {l.href.startsWith("mailto:") ? (
                      <a href={l.href} className={className}>{l.label}</a>
                    ) : (
                      <Link href={l.href} className={className}>{l.label}</Link>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </footer>
  );
}
