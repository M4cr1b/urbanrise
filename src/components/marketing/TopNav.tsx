"use client";

import Link from "next/link";
import { Leaf, Menu, ArrowUpRight } from "lucide-react";
import { useRef, useState } from "react";
import { MobileSheet } from "@/components/ui/MobileSheet";
import { ThemeSelect } from "@/components/ui/ThemeSelect";
import { LIST_PROPERTY_MAILTO, MODULES } from "@/lib/site";

// Every listing on the platform is currently for sale, so the nav no longer
// offers "Rent" or "New Developments" links that would show the same homes.
const LINKS = [
  { href: MODULES.search.href, label: "Homes for sale", shortLabel: "Homes for sale" },
  { href: MODULES.valuation.href, label: MODULES.valuation.name, shortLabel: MODULES.valuation.shortName },
  { href: MODULES.market.href, label: MODULES.market.name, shortLabel: MODULES.market.shortName },
  { href: MODULES.professionals.href, label: MODULES.professionals.name, shortLabel: MODULES.professionals.shortName },
  { href: MODULES.greenHub.href, label: MODULES.greenHub.name, shortLabel: MODULES.greenHub.shortName },
];

const MORE_LINKS = [
  { href: "/about", label: "About UrbanRise" },
  { href: "/help", label: "Help & FAQ" },
  { href: "/legal", label: "Terms & privacy" },
];

/**
 * Marketing nav.
 *
 * Ink and backdrop read from CSS variables that `PortalReveal` drives during
 * the landing cinematic (the bar has to survive a full-bleed dark image passing
 * underneath it). Both fall back to the static light treatment, so every other
 * page gets the design-system default without opting in.
 */
export function TopNav() {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  return (
    <>
    <header
      className="marketing-header fixed inset-x-0 top-0 z-50 pt-[env(safe-area-inset-top)] backdrop-blur-md transition-colors"
      style={{
        backgroundColor: "var(--ur-nav-bg, color-mix(in srgb, var(--color-surface) 80%, transparent))",
        color: "var(--ur-nav-ink, var(--color-primary))",
      }}
    >
      <nav aria-label="Main navigation" className="mx-auto flex min-h-16 max-w-container-max items-center justify-between gap-3 px-4 py-2 md:px-margin-desktop md:py-4">
        <Link
          href="/"
          className="brand-wordmark flex min-h-11 shrink-0 items-center gap-2 font-headline text-headline-md"
        >
          <Leaf className="size-6" aria-hidden />
          UrbanRise
        </Link>

        <ul className="nav-capsule hidden items-center xl:flex">
          {LINKS.map((link) => (
            <li key={link.label}>
              <Link
                href={link.href}
                className="nav-link"
              >
                {link.shortLabel}
              </Link>
            </li>
          ))}
        </ul>

        <div className="flex shrink-0 items-center gap-3">
          <ThemeSelect />
          <Link
            href="/help"
            className="nav-utility hidden 2xl:inline-flex"
          >
            Help
          </Link>
          <a
            href={LIST_PROPERTY_MAILTO}
            className="action-primary hidden min-h-11 items-center px-5 py-2 sm:inline-flex"
          >
            List a property
          </a>
          <button ref={menuButtonRef} type="button" aria-label="Open navigation menu" aria-haspopup="dialog" aria-expanded={menuOpen} onClick={() => setMenuOpen(true)} className="flex size-11 items-center justify-center rounded-full border border-current/20 xl:hidden">
            <Menu className="size-6" aria-hidden />
          </button>
        </div>
      </nav>
    </header>
    <MobileSheet open={menuOpen} onClose={() => setMenuOpen(false)} title="Where to next?" returnFocusRef={menuButtonRef}>
      <nav aria-label="Mobile navigation" className="space-y-1">
        {[...LINKS, ...MORE_LINKS].map(link => <Link key={link.label} href={link.href} onClick={() => setMenuOpen(false)} className="flex min-h-12 items-center justify-between gap-3 rounded-lg px-3 py-3 text-base font-medium text-primary hover:bg-surface-container">
          {link.label}<ArrowUpRight className="size-4 shrink-0" aria-hidden />
        </Link>)}
      </nav>
    </MobileSheet>
    </>
  );
}
