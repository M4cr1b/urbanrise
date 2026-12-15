import type { Metadata } from "next";
import { TopNav } from "@/components/marketing/TopNav";
import { SiteFooter } from "@/components/marketing/Sections";
import { SITE, SUPPORT_MAILTO } from "@/lib/site";

export const metadata: Metadata = {
  title: "Terms & privacy",
  description:
    "The terms for using UrbanRise, what our listings, valuations and ratings can and cannot be relied on for, and how we handle your data under Ghana's Data Protection Act.",
};

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-4 font-headline text-headline-md text-primary">{title}</h2>
      {children}
    </section>
  );
}

export default function LegalPage() {
  return (
    <>
      <TopNav />
      <main className="editorial-page flex-1 pt-[calc(5rem+env(safe-area-inset-top))]">
        {/* Hero section */}
        <div className="border-b border-outline-variant bg-surface-container-lowest px-4 py-12 md:px-8 md:py-20">
          <div className="mx-auto max-w-2xl">
            <p className="section-kicker">Terms &amp; privacy</p>
            <h1 className="mb-4 font-headline text-headline-lg text-primary">
              The fine print, written plainly.
            </h1>
            <p className="text-body-md text-on-surface-variant">
              What you can rely on UrbanRise for, what you should always check
              for yourself, and how we treat your information.
            </p>
          </div>
        </div>

        {/* Content sections */}
        <div className="mx-auto max-w-3xl px-4 py-8 md:px-8 md:py-12 space-y-8 text-body-sm text-on-surface-variant">
          <Section title="1. About these terms">
            <p>
              These terms apply whenever you use UrbanRise, operated as{" "}
              {SITE.fullName}. By using the platform you agree to them. If you
              do not agree, please do not use UrbanRise.
            </p>
          </Section>

          <Section title="2. Listings are advertisements">
            <p className="mb-3">
              Homes on UrbanRise are advertised by independent estate agents
              and agencies. Prices, descriptions, photographs, tenure, title
              status and contact details are shown as the agent supplied them.
            </p>
            <ul className="mb-3 list-inside list-disc space-y-2">
              <li>Every listing price is an asking price, not a sale price or a valuation.</li>
              <li>
                UrbanRise is not an estate agent, is not a party to any
                transaction and never collects or holds deposits, fees or
                purchase money.
              </li>
              <li>
                Agents are responsible for the accuracy of their listings and
                for holding a valid licence under the Real Estate Agency Act,
                2020 (Act 1047).
              </li>
            </ul>
            <p>
              Always inspect a property in person and confirm every detail
              with the agent, the owner and your own advisers before you
              commit.
            </p>
          </Section>

          <Section title="3. Valuations are indicative">
            <p className="mb-3">
              The valuation studio produces <strong>indicative estimates</strong>{" "}
              from current asking prices and reported sales that have not been
              independently verified. An UrbanRise valuation is not:
            </p>
            <ul className="mb-3 list-inside list-disc space-y-2">
              <li>
                a valuation prepared by a registered valuer under Ghana
                Institution of Surveyors or International Valuation Standards;
              </li>
              <li>legal, financial, tax or investment advice;</li>
              <li>
                suitable for mortgage lending, loan security, court
                proceedings, insurance, stamp duty or any other formal purpose.
              </li>
            </ul>
            <p>
              A reviewer name entered in a report does not certify it. For any
              formal purpose, instruct a qualified, registered valuer.
            </p>
          </Section>

          <Section title="4. Title and tenure">
            <p className="mb-3">
              Title status is shown as the listing advertises it. UrbanRise has
              not searched or confirmed title for any property.
            </p>
            <ul className="mb-3 list-inside list-disc space-y-2">
              <li><strong>Registered:</strong> the listing states the title is registered with the Lands Commission.</li>
              <li><strong>Pending:</strong> the listing states a registration application is in progress.</li>
              <li><strong>Unregistered:</strong> the listing states there is no registered title, which usually carries more risk.</li>
              <li><strong>Unknown:</strong> the listing does not say.</li>
            </ul>
            <p>
              Before buying or leasing, ask a property lawyer to conduct an
              official search at the Lands Commission under the Land Act, 2020
              (Act 1036), confirm the seller&apos;s right to the land and check
              the unexpired lease term. Non-citizens may hold a lease of no
              more than 50 years.
            </p>
          </Section>

          <Section title="5. Eco ratings and market figures">
            <p className="mb-3">
              A–G eco ratings are indicative. They are assigned from the
              features a listing describes and are not an on-site energy
              assessment, an environmental certificate or a guarantee of
              running costs.
            </p>
            <p>
              Neighbourhood prices are calculated from the asking prices of
              homes currently listed on UrbanRise. Where only a few homes are
              listed, figures can move sharply and should be read as a guide.
            </p>
          </Section>

          <Section title="6. Professionals and suppliers">
            <p>
              The professionals and green building suppliers in our
              directories are listed with the information supplied to us.
              Their inclusion is not an endorsement or a recommendation.
              Registration and membership details are shown as supplied, so please
              confirm them with the relevant body, such as the Ghana
              Institution of Surveyors, the General Legal Council or the Real
              Estate Agency Council, before you engage anyone. Material prices
              and carbon savings are approximate; confirm them with the
              supplier.
            </p>
          </Section>

          <Section title="7. Your privacy and data">
            <p className="mb-3">
              We respect your privacy and handle personal data in line with
              the Data Protection Act, 2012 (Act 843).
            </p>
            <ul className="mb-3 list-inside list-disc space-y-2">
              <li>
                <strong>No accounts.</strong> You can use UrbanRise without
                registering or signing in.
              </li>
              <li>
                <strong>Valuations stay with you.</strong> Valuations, notes and
                photographs you add in the valuation studio are stored in your
                own browser. Photographs are sent to our server only to build
                the PDF you request and are not kept afterwards.
              </li>
              <li>
                <strong>Preferences.</strong> Your theme choice and working
                drafts are saved in your browser so the site remembers them.
              </li>
              <li>
                <strong>Messages.</strong> If you email or call us, we use what
                you share only to respond, and we do not sell it.
              </li>
              <li>
                <strong>Agent contacts.</strong> Phone numbers on listings are
                business contacts published by agents for enquiries about their
                properties. Please do not use them for anything else.
              </li>
            </ul>
            <p>
              To ask what we hold about you, or to have it corrected or
              deleted, email{" "}
              <a href={SUPPORT_MAILTO} className="text-primary hover:underline">{SITE.email}</a>.
            </p>
          </Section>

          <Section title="8. Photographs and watermarks">
            <p>
              Listing photographs belong to the agents or owners who supplied
              them. We keep any agent watermark and add a small, transparent
              &quot;Posted on Urban Rise&quot; caption. If you own a photograph
              and would like it credited differently or removed, contact us.
            </p>
          </Section>

          <Section title="9. Acceptable use">
            <p className="mb-3">You agree not to use UrbanRise to:</p>
            <ul className="mb-3 list-inside list-disc space-y-2">
              <li>break any law of Ghana or any other applicable law;</li>
              <li>scrape, bulk-download or republish our data without permission;</li>
              <li>post or promote false, misleading or fraudulent listings;</li>
              <li>harass, threaten or defraud agents, owners, buyers or anyone else;</li>
              <li>impersonate any person, agency or professional body;</li>
              <li>interfere with the platform or other people&apos;s use of it.</li>
            </ul>
            <p>We may suspend or block access for anyone who does.</p>
          </Section>

          <Section title="10. Our responsibility to you">
            <p>
              We work hard to keep UrbanRise accurate and available, but the
              platform and its information are provided &quot;as is&quot;, without
              any warranty of accuracy, completeness or fitness for a
              particular purpose. To the fullest extent the law allows,
              UrbanRise is not liable for any loss arising from your use of,
              or reliance on, the platform, its listings, its valuations or its
              directories. Nothing in these terms limits any right you have
              that cannot be excluded under the law of Ghana.
            </p>
          </Section>

          <Section title="11. Governing law">
            <p>
              These terms are governed by the laws of the Republic of Ghana,
              and the courts of Ghana have jurisdiction over any dispute.
            </p>
          </Section>

          <Section title="12. Changes to these terms">
            <p>
              We may update these terms as UrbanRise grows. The date below
              shows the latest version; continuing to use the platform after a
              change means you accept the updated terms.
            </p>
          </Section>

          {/* Contact */}
          <section className="border-t border-outline-variant/30 pt-8">
            <h2 className="mb-4 font-headline text-headline-md text-primary">
              Questions or concerns?
            </h2>
            <p>
              To report a suspicious listing, correct a detail or ask about
              these terms, email{" "}
              <a href={SUPPORT_MAILTO} className="text-primary hover:underline">{SITE.email}</a>{" "}
              or call{" "}
              <a href={`tel:${SITE.phone}`} className="text-primary hover:underline">{SITE.phoneDisplay}</a>.
            </p>
          </section>

          {/* Last updated */}
          <div className="rounded-lg bg-surface-container-lowest p-4 text-data-xs text-on-surface-variant">
            Last updated: {SITE.lastUpdated}
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
