import type { Metadata } from "next";
import Link from "next/link";
import { TopNav } from "@/components/marketing/TopNav";
import { SiteFooter } from "@/components/marketing/Sections";
import { SITE, SUPPORT_MAILTO } from "@/lib/site";
import { STAGE_TITLES, STUDIO_STAGES } from "@/lib/valuation/studio/stages";

export const metadata: Metadata = {
  title: "Help & FAQ",
  description:
    "Friendly answers on finding a home, reading a listing, staying safe when buying in Greater Accra, and using the UrbanRise valuation studio.",
};

type Faq = { q: string; a: React.ReactNode };

const STAGE_HELP: Record<(typeof STUDIO_STAGES)[number], string> = {
  comparables:
    "Browse listings and reported sales laid out beside the home you are valuing, ranked by how closely they match. Add the strongest to your shortlist.",
  shortlist:
    "Confirm the comparables you will rely on. You need at least three that carry a usable price.",
  analysis:
    "See how each comparable is adjusted for differences in location, size, tenure, condition and facilities. Change any adjustment you disagree with and note why.",
  rationale:
    "Put your reasoning into words. Start from the draft we prepare from your analysis, then make it your own.",
  valuation:
    "Settle on your opinion of market value, choose how to round it and, if you need one, add a forced-sale figure.",
  submit:
    "Confirm your review and download a PDF report with your evidence, adjustments, reasoning and photographs.",
};

const GROUPS: { title: string; faqs: Faq[] }[] = [
  {
    title: "Finding a home",
    faqs: [
      {
        q: "What can I search for?",
        a: (
          <>
            Type a neighbourhood, street or district, such as Adenta, Labone or
            East Legon Hills, and matching homes appear as you type. Then refine
            by property type, style, storey, tenure, eco rating, status,
            bedrooms and price. Every home on UrbanRise is currently listed
            for sale.
          </>
        ),
      },
      {
        q: "What are featured homes?",
        a: (
          <>
            When you click into the search bar, a handful of homes appear
            before you type. These are hand-picked listings with complete
            details and good photographs. They are a great place to start, not a
            paid placement or a seal of approval.
          </>
        ),
      },
      {
        q: "How do I see every home at once?",
        a: (
          <>
            Choose &quot;View all&quot; in the search dropdown, or press
            &quot;All homes&quot; on the search page, to clear your
            filters and see the full list. Search again or pick a filter
            whenever you want to narrow it back down.
          </>
        ),
      },
    ],
  },
  {
    title: "Reading a listing",
    faqs: [
      {
        q: "Is the price what the home will sell for?",
        a: (
          <>
            No. Every listing price is the agent&apos;s <strong>asking
            price</strong>. Homes in Greater Accra often sell for less after
            negotiation. To see what is typical for an area, look at
            Neighbourhood prices; to reason about value properly, use the
            valuation studio.
          </>
        ),
      },
      {
        q: "Why are prices in cedis?",
        a: (
          <>
            Property in Ghana should be priced and paid for in Ghana cedis
            (GH₵), and UrbanRise always shows cedi figures. You may still
            meet sellers or landlords who quote in US dollars, so ask for the
            cedi price and make sure your contract states it.
          </>
        ),
      },
      {
        q: "What do leasehold, freehold and customary mean?",
        a: (
          <>
            Most land in Greater Accra is held on a lease, commonly 99 years
            for Ghanaian citizens. Under the Constitution, a non-citizen can
            hold a lease of no more than 50 years. Customary land is held by
            a stool, skin or family, and the right to it must be traced back
            to that owner. Always check how many years remain on a lease, because it
            affects value.
          </>
        ),
      },
      {
        q: "What does the title status tell me?",
        a: (
          <>
            It shows the registration position the listing advertises:
            Registered, Pending, Unregistered or Unknown. UrbanRise does not
            confirm title. Before paying anything, ask a lawyer to conduct an
            official search at the Lands Commission.
          </>
        ),
      },
      {
        q: "What do the A–G eco ratings mean?",
        a: (
          <>
            They are an indicative guide to how efficient and climate-ready a
            home is likely to be, from A (best) to G. We assign them from the
            features a listing describes, such as solar panels, water storage,
            insulation, ventilation and similar. They are not an on-site
            energy assessment or a certificate, so treat them as a prompt for
            questions at your viewing.
          </>
        ),
      },
    ],
  },
  {
    title: "Buying safely in Greater Accra",
    faqs: [
      {
        q: "How do I protect myself before I pay?",
        a: (
          <ul className="list-inside list-disc space-y-1">
            <li>Never pay a fee simply to view a property.</li>
            <li>
              Take a friend or someone you trust to every viewing, and inspect
              the home and its surroundings in person.
            </li>
            <li>
              Ask a property lawyer to run an official search at the Lands
              Commission, and only pay once the seller&apos;s title checks out.
            </li>
            <li>
              Confirm the agent is licensed by the Real Estate Agency Council
              under the Real Estate Agency Act, 2020 (Act 1047).
            </li>
            <li>
              Before transferring money, make sure the account belongs to the
              verified owner or their lawful representative, and get a receipt.
            </li>
          </ul>
        ),
      },
      {
        q: "What about rent advances?",
        a: (
          <>
            All listings on UrbanRise today are for sale, but if you rent: the
            Rent Act, 1963 (Act 220) limits rent advance to six months, even
            though one to two years upfront is still commonly requested. The
            Rent Control Department can advise on disputes.
          </>
        ),
      },
    ],
  },
  {
    title: "Valuation studio",
    faqs: [
      {
        q: "What is the valuation studio?",
        a: (
          <>
            A workspace for valuing a home in Greater Accra from local
            evidence. You describe the home and add photographs, compare it
            with current listings and reported sales, review the adjustments,
            explain your reasoning and download a report.
          </>
        ),
      },
      {
        q: "What are the six steps?",
        a: (
          <ol className="list-inside list-decimal space-y-1">
            {STUDIO_STAGES.map((stage) => (
              <li key={stage}>
                <strong>{STAGE_TITLES[stage]}:</strong> {STAGE_HELP[stage]}
              </li>
            ))}
          </ol>
        ),
      },
      {
        q: "What evidence does it use?",
        a: (
          <>
            Two kinds, always labelled. <strong>Asking prices</strong> from
            current listings are brought down towards what homes typically
            achieve, because sellers usually ask for more than they accept.{" "}
            <strong>Reported sales</strong> come from professional valuation
            material and are shown as not independently verified. Where a
            listing does not state a fact, it stays unrecorded. The studio
            never guesses.
          </>
        ),
      },
      {
        q: "Is this a professional valuation?",
        a: (
          <>
            No. The studio produces an <strong>indicative estimate</strong>
            to support your judgement. It is not a valuation prepared by a
            registered valuer under GhIS or International Valuation
            Standards, and it should not be used for mortgage lending, court
            or other formal purposes. For those, instruct a qualified valuer
            and you can find one in our{" "}
            <Link href="/professionals" className="text-primary hover:underline">
              Estate professionals
            </Link>{" "}
            directory.
          </>
        ),
      },
      {
        q: "Where are my valuations and photographs kept?",
        a: (
          <>
            In your own browser, on this device. We do not store your
            valuations or photographs on our servers. They are only sent to
            us briefly to build your PDF. To keep a valuation safe or move it
            to another device, choose &quot;Save a copy to this device&quot;
            and open it later with &quot;Open a saved valuation&quot;. Clearing
            your browser data will remove anything you have not saved.
          </>
        ),
      },
    ],
  },
  {
    title: "Neighbourhood prices",
    faqs: [
      {
        q: "How are the neighbourhood figures worked out?",
        a: (
          <>
            From the homes currently listed on UrbanRise. The typical price is
            the median asking price: half the homes ask more, half ask less.
            We also show the price range and, where floor areas are given,
            cedi per square metre.
          </>
        ),
      },
      {
        q: "Why do some areas show a wide range?",
        a: (
          <>
            Because only a few homes are listed there. A small sample can be
            swung by one large villa or one small flat, so read those figures
            as a starting point, not a verdict.
          </>
        ),
      },
    ],
  },
  {
    title: "Professionals and green building",
    faqs: [
      {
        q: "What does “Registered” mean on a professional?",
        a: (
          <>
            It means the record supplied to us states membership of the
            relevant professional body, for example the Ghana Institution of
            Surveyors for valuers, the General Legal Council for lawyers or
            the Real Estate Agency Council for agents. Where a status has not
            been independently checked, we say so. Always confirm
            registration directly with the body before you engage anyone.
          </>
        ),
      },
      {
        q: "How do I use the Green Building Hub?",
        a: (
          <>
            Browse materials by category: structure, roofing, insulation,
            energy, water and finishes. Each card shows roughly how much
            carbon it saves compared with the usual choice, its price per
            unit and the Greater Accra suppliers you can call, message or
            visit. Prices change, so confirm with the supplier before you buy.
          </>
        ),
      },
    ],
  },
];

export default function HelpPage() {
  return (
    <>
      <TopNav />
      <main className="editorial-page flex-1 pt-[calc(5rem+env(safe-area-inset-top))]">
        {/* Hero section */}
        <div className="border-b border-outline-variant bg-surface-container-lowest px-4 py-12 md:px-8 md:py-20">
          <div className="mx-auto max-w-2xl">
            <p className="section-kicker">Help &amp; FAQ</p>
            <h1 className="mb-4 font-headline text-headline-lg text-primary">
              How can we help?
            </h1>
            <p className="text-body-md text-on-surface-variant">
              Straight answers on finding a home, reading a listing, staying
              safe when you buy in Greater Accra, and getting the most from the
              valuation studio.
            </p>
          </div>
        </div>

        {/* Content sections */}
        <div className="mx-auto max-w-3xl px-4 py-8 md:px-8 md:py-12">
          {GROUPS.map((group) => (
            <section key={group.title} className="mb-10 border-b border-outline-variant/30 pb-10">
              <h2 className="mb-4 font-headline text-headline-md text-primary">
                {group.title}
              </h2>
              <div className="space-y-4 text-body-sm text-on-surface-variant">
                {group.faqs.map((faq) => (
                  <div key={faq.q}>
                    <h3 className="mb-2 font-semibold text-on-surface">{faq.q}</h3>
                    <div>{faq.a}</div>
                  </div>
                ))}
              </div>
            </section>
          ))}

          {/* Contact / Support */}
          <section>
            <h2 className="mb-4 font-headline text-headline-md text-primary">
              Still stuck?
            </h2>
            <div className="rounded-lg border border-outline-variant/30 bg-surface-container-lowest p-6">
              <p className="mb-4 text-body-sm text-on-surface-variant">
                Send us a note or give us a call. We&apos;re happy to help, and
                we especially want to hear about anything on a listing that
                looks wrong.
              </p>
              <div className="space-y-2 font-data text-data-sm">
                <div>
                  <strong className="text-on-surface">Email</strong>
                  <br />
                  <a href={SUPPORT_MAILTO} className="text-primary hover:underline">{SITE.email}</a>
                </div>
                <div>
                  <strong className="text-on-surface">Phone</strong>
                  <br />
                  <a href={`tel:${SITE.phone}`} className="text-primary hover:underline">{SITE.phoneDisplay}</a>
                </div>
              </div>
              <p className="mt-4 text-body-sm text-on-surface-variant">
                For questions about a specific home, contact the agent named on
                the listing. For professional advice, browse our{" "}
                <Link href="/professionals" className="text-primary hover:underline">
                  Estate professionals
                </Link>{" "}
                directory.
              </p>
            </div>
          </section>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
