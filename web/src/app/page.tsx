import Link from 'next/link';
import {
  ArrowRight,
  Database,
  HeartHandshake,
  Lock,
  MessageSquare,
  ShieldCheck,
  Smartphone,
  WifiOff,
} from 'lucide-react';
import { LifePacksSection } from '@/components/LifePacksSection';
import { RamChecker } from '@/components/RamChecker';

const FAMILY_PROFILES = [
  {
    id: 'standard',
    title: 'Standard',
    badge: 'Everyday',
    description:
      'Balanced offline assistant for notes, quick answers, summaries, and step-by-step checklists with zero cloud sync.',
    highlights: [
      'Summarize pasted text in bullets',
      'Practical task checklists',
      'Balanced typography',
    ],
    icon: MessageSquare,
  },
  {
    id: 'elder',
    title: 'Elder Mode',
    badge: '1.35× Text · High Contrast',
    description:
      'Calm, plain-language assistant engineered for readability and safety with an offline SMS & WhatsApp scam checker.',
    highlights: [
      'Larger 1.35× scale + forced high contrast',
      'Plain-language SMS / WhatsApp scam check',
      'Never shares OTPs or suggests clicking unknown links',
    ],
    icon: HeartHandshake,
  },
  {
    id: 'kid',
    title: 'Kid Mode',
    badge: 'PIN-Locked Tutor',
    description:
      'Safe Socratic learning guide that coaches students with hints and guiding questions instead of handing over homework answers.',
    highlights: [
      'PIN-locked exit via device Secure Store',
      'Guided hints & beginner quizzes',
      'Age-appropriate, offline-only responses',
    ],
    icon: Lock,
  },
] as const;

const TRUST_PILLARS = [
  { label: '0 Accounts', detail: 'No sign-up, email, or password', icon: Smartphone },
  { label: 'On This Phone', detail: 'Prompts never leave your device', icon: WifiOff },
  { label: 'Ed25519 Signed', detail: 'RFC 8785 verified catalogs', icon: ShieldCheck },
  { label: 'Read-Only Packs', detail: 'SQLite PRAGMA query_only = ON', icon: Database },
] as const;

export default function HomePage() {
  return (
    <div>
      <section className="border-b border-border bg-bg">
        <div className="mx-auto max-w-6xl px-5 py-16 sm:px-6 sm:py-20 lg:px-8">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1 text-xs font-semibold text-primary">
              <WifiOff className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              On this phone &middot; iOS &amp; Android
            </span>
            <h1 className="mt-5 text-3xl font-semibold tracking-tight text-ink sm:text-5xl">
              No login. No internet needed. Private AI for your whole family.
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-ink-muted sm:text-lg">
              Vedok runs quantized open-weight models directly on your phone with dedicated modes
              for adults, elders, and kids, signed model catalogs, and offline Life Packs that work
              in airplane mode.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <a
                href="#ram-checker"
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
              >
                Can My Phone Run Vedok?
                <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </a>
              <Link
                href="/benchmarks"
                className="inline-flex items-center gap-2 rounded-xl border border-border-strong bg-surface px-5 py-3 text-sm font-semibold text-ink transition-colors hover:bg-sunken focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
              >
                Benchmarks &amp; Sources
              </Link>
            </div>
          </div>

          <div className="mt-12 grid gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
            {TRUST_PILLARS.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <div key={pillar.label} className="bg-surface p-4">
                  <Icon className="h-5 w-5 text-primary" strokeWidth={1.75} aria-hidden="true" />
                  <p className="mt-2 font-semibold text-ink">{pillar.label}</p>
                  <p className="mt-0.5 text-xs text-ink-muted">{pillar.detail}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section
        className="mx-auto max-w-6xl px-5 py-16 sm:px-6 lg:px-8"
        aria-labelledby="profiles-heading"
      >
        <div className="max-w-2xl">
          <p className="text-sm font-semibold text-primary">Built for shared households</p>
          <h2
            id="profiles-heading"
            className="mt-1 text-2xl font-semibold tracking-tight text-ink sm:text-3xl"
          >
            Three Family Profiles, One Private App
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted sm:text-base">
            Switch profiles locally without creating accounts. Preferences stay in device storage,
            and Kid Mode exits require your local device PIN.
          </p>
        </div>

        <div className="mt-8 grid gap-px overflow-hidden rounded-xl border border-border bg-border md:grid-cols-3">
          {FAMILY_PROFILES.map((profile) => {
            const Icon = profile.icon;
            return (
              <article key={profile.id} className="flex flex-col bg-surface p-6">
                <div className="flex items-center justify-between gap-2">
                  <Icon className="h-5 w-5 text-primary" strokeWidth={1.75} aria-hidden="true" />
                  <span className="rounded-lg bg-sunken px-2.5 py-1 text-xs font-normal text-ink-muted">
                    {profile.badge}
                  </span>
                </div>
                <h3 className="mt-4 text-lg font-semibold text-ink">{profile.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-muted">{profile.description}</p>
                <ul className="mt-4 space-y-2 border-t border-border pt-4 text-xs text-ink">
                  {profile.highlights.map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <span
                        className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </article>
            );
          })}
        </div>
      </section>

      <section className="border-y border-border bg-sunken/50" aria-labelledby="packs-heading">
        <LifePacksSection />
      </section>

      <section
        id="ram-checker"
        className="mx-auto max-w-6xl scroll-mt-20 px-5 py-16 sm:px-6 lg:px-8"
      >
        <RamChecker />
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-16 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-5 rounded-xl border border-border bg-surface p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
          <div className="max-w-2xl">
            <h2 className="text-xl font-semibold text-ink">
              Verifiable Privacy &amp; Open Architecture
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
              Inspect verified model registry specs, read-only catalog sources, k-anonymous
              telemetry rules, OS backup exclusion details, and our store-ready privacy policy.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/benchmarks"
              className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              View Benchmarks
            </Link>
            <Link
              href="/privacy"
              className="rounded-xl border border-border-strong bg-surface px-4 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-sunken focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              Read Privacy Policy
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
