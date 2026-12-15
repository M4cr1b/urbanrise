import type { Metadata } from "next";
import Link from "next/link";
import { TopNav } from "@/components/marketing/TopNav";
import { SiteFooter } from "@/components/marketing/Sections";
import { MODULES, SITE, SUPPORT_MAILTO } from "@/lib/site";

export const metadata: Metadata = {
  title: "About UrbanRise",
  description:
    "Why UrbanRise exists, what each part of the platform does, and how we label the information you see. For anyone buying, valuing or building a home in Greater Accra.",
};

const MODULE_ORDER = ["search", "market", "valuation", "professionals", "greenHub"] as const;

const SOURCES = [
  {
    label: "Advertised listings",
    body: "Homes placed on the market by estate agents and agencies. We show the agent's asking price, details and contact exactly as advertised, keep the agent's own photo watermarks, and add a small “Posted on Urban Rise” caption. An asking price is what a seller hopes to get, not proof of what a home sold for.",
  },
  {
    label: "Reported sales",
    body: "Completed sales described in professional valuation material and reported by an agency. They are valuable because they show real outcomes, but we have not independently confirmed them, and we always say so.",
  },
  {
    label: "Directory entries",
    body: "Professionals and green building suppliers listed with the details they or their records supplied. Where a professional body registration is shown, it is shown as supplied, so always confirm it with the body itself.",
  },
];

export default function AboutPage() {
  return (
    <>
      <TopNav />
      <main className="editorial-page flex-1 pt-[calc(5rem+env(safe-area-inset-top))]">
        {/* Hero section */}
        <div className="border-b border-outline-variant bg-surface-container-lowest px-4 py-12 md:px-8 md:py-20">
          <div className="mx-auto max-w-2xl">
            <p className="section-kicker">About UrbanRise</p>
            <h1 className="mb-4 font-headline text-headline-lg text-primary">
              Greater Accra&apos;s property market, in plain sight.
            </h1>
            <p className="text-body-md text-on-surface-variant">
              UrbanRise brings homes for sale, neighbourhood prices, an
              indicative valuation studio, estate professionals and greener
              building materials into one place, so buying, valuing or
              building in Greater Accra starts with clarity instead of
              guesswork.
            </p>
          </div>
        </div>

        {/* Content sections */}
        <div className="mx-auto max-w-3xl px-4 py-8 md:px-8 md:py-12">
          {/* Problem */}
          <section className="mb-12">
            <h2 className="mb-4 font-headline text-headline-md text-primary">
              Why we exist
            </h2>
            <p className="mb-4 text-body-md text-on-surface-variant">
              Greater Accra is home to more than five million people, and
              nearly half of its households rent. Yet finding reliable
              property information still means scrolling through agency
              websites, listing portals, social media and WhatsApp groups,
              each telling a different part of the story.
            </p>
            <p className="mb-4 text-body-md text-on-surface-variant">
              The hardest part is knowing what a home is really worth. Most
              prices you see are <strong>asking prices</strong>, meaning what a
              seller hopes for, and they are easily mistaken for what homes
              actually sell for. Add the region&apos;s mix of leasehold,
              customary and state land, and a careful buyer can spend weeks
              just working out where to start.
            </p>
            <p className="text-body-md text-on-surface-variant">
              UrbanRise gathers that scattered information, labels where every
              figure comes from, and gives you tools to make sense of it. That way
              your next step, whether it is a viewing, a negotiation or a
              valuation, is a confident one.
            </p>
          </section>

          {/* Modules */}
          <section className="mb-12">
            <h2 className="mb-6 font-headline text-headline-md text-primary">
              What you can do here
            </h2>
            <div className="grid gap-6 sm:grid-cols-2">
              {MODULE_ORDER.map((key) => {
                const mod = MODULES[key];
                return (
                  <Link
                    key={key}
                    href={mod.href}
                    className="rounded-lg border border-outline-variant/30 bg-surface-container-lowest p-6 transition-colors hover:border-primary/40"
                  >
                    <div className="mb-3 text-headline-sm font-headline text-primary">
                      {mod.name}
                    </div>
                    <p className="text-body-sm text-on-surface-variant">
                      {mod.description}
                    </p>
                  </Link>
                );
              })}
            </div>
          </section>

          {/* Sources */}
          <section className="mb-12">
            <h2 className="mb-4 font-headline text-headline-md text-primary">
              Where our information comes from
            </h2>
            <p className="mb-6 text-body-md text-on-surface-variant">
              Every figure on UrbanRise carries its source, so you always know
              how much weight it can bear.
            </p>
            <dl className="space-y-5">
              {SOURCES.map((s) => (
                <div key={s.label}>
                  <dt className="mb-1 font-semibold text-on-surface">{s.label}</dt>
                  <dd className="text-body-sm text-on-surface-variant">{s.body}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-6 text-body-sm text-on-surface-variant">
              Eco ratings (A–G) are indicative: we assign them from the
              features a listing describes, such as solar power, water
              storage or insulation. They have not come from an on-site
              energy assessment.
            </p>
          </section>

          {/* What we are not */}
          <section className="mb-12">
            <h2 className="mb-4 font-headline text-headline-md text-primary">
              What UrbanRise is not
            </h2>
            <ul className="list-inside list-disc space-y-2 text-body-md text-on-surface-variant">
              <li>
                We are not an estate agency. We do not sell, let or hold
                deposits for any property. You deal directly with the agent
                named on each listing.
              </li>
              <li>
                We are not a valuer. The valuation studio produces indicative
                estimates; formal valuations for lending, court or sale must
                come from a qualified, registered valuer.
              </li>
              <li>
                We do not confirm title. Ownership and title should always be
                checked through a search at the Lands Commission and with a
                property lawyer before any money changes hands.
              </li>
            </ul>
          </section>

          {/* Coverage */}
          <section className="mb-12">
            <h2 className="mb-4 font-headline text-headline-md text-primary">
              Where we cover
            </h2>
            <p className="text-body-md text-on-surface-variant">
              UrbanRise focuses on {SITE.region}, from Adenta, Amrahia and
              Oyarifa in the north-east, through East Legon Hills, Achimota
              and Kwashieman, to Adabraka, Labone and Cantonments closer to
              the city centre. Prices are shown in Ghana cedis (GH₵), and new
              neighbourhoods join as listings arrive.
            </p>
          </section>

          {/* Contact */}
          <section className="rounded-lg border border-outline-variant/30 bg-surface-container-lowest p-6">
            <h2 className="mb-3 font-headline text-headline-md text-primary">
              Say hello
            </h2>
            <p className="mb-4 text-body-sm text-on-surface-variant">
              Want to list a home, correct a detail, or tell us what would
              make UrbanRise more useful? We&apos;d love to hear from you.
            </p>
            <div className="space-y-1 font-data text-data-sm">
              <div>
                <a href={SUPPORT_MAILTO} className="text-primary hover:underline">{SITE.email}</a>
              </div>
              <div>
                <a href={`tel:${SITE.phone}`} className="text-primary hover:underline">{SITE.phoneDisplay}</a>
              </div>
            </div>
          </section>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
