import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  Database,
  HeartHandshake,
  Lock,
  ShieldCheck,
  Smartphone,
  Sparkles,
  WifiOff,
  Wrench,
  GraduationCap,
  Cross,
} from 'lucide-react';
import { RamChecker } from '@/components/RamChecker';
import { LIFE_PACKS } from '@/lib/fallbackData';
import { formatBytes } from '@/lib/ramGuard';

const FAMILY_PROFILES = [
  {
    id: 'standard',
    title: 'Standard',
    badge: 'Everyday',
    description:
      'Balanced offline assistant for notes, quick answers, summaries, and step-by-step checklists with zero cloud sync.',
    highlights: ['Summarize pasted text in bullets', 'Practical task checklists', 'Balanced typography'],
    icon: Sparkles,
    accent: 'bg-primary-soft text-primary',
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
    accent: 'bg-accent-soft text-accent',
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
    accent: 'bg-ok-soft text-ok',
  },
] as const;

const PACK_ICONS: Record<string, typeof Cross> = {
  emergency: Cross,
  education: GraduationCap,
  productivity: Wrench,
};

const TRUST_PILLARS = [
  { label: '0 Accounts', detail: 'No sign-up, email, or password', icon: Smartphone },
  { label: '100% On-Device', detail: 'Prompts never leave your phone', icon: WifiOff },
  { label: 'Ed25519 Signed', detail: 'RFC 8785 verified catalogs', icon: ShieldCheck },
  { label: 'Read-Only Packs', detail: 'SQLite PRAGMA query_only = ON', icon: Database },
] as const;

export default function HomePage() {
  return (
    <div>
      <section className="bg-dark text-white">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-dark-border bg-dark-surface px-3 py-1 text-xs font-semibold text-dark-accent">
              <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
              On-Device LLM &middot; iOS &amp; Android
            </span>
            <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-6xl">
              No login. No internet needed. Private AI for your whole family.
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-white/80 sm:text-lg">
              Vedok runs quantized open-weight models directly on your phone with dedicated modes
              for adults, elders, and kids, signed model catalogs, and offline Life Packs that work
              in airplane mode.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <a
                href="#ram-checker"
                className="inline-flex items-center gap-2 rounded-xl bg-dark-accent px-5 py-3 text-sm font-bold text-dark transition-opacity hover:opacity-90"
              >
                Can My Phone Run Vedok?
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </a>
              <Link
                href="/benchmarks"
                className="inline-flex items-center gap-2 rounded-xl border border-dark-border bg-dark-surface px-5 py-3 text-sm font-semibold text-white transition-colors hover:border-dark-accent/60"
              >
                FDE Benchmarks &amp; Architecture
              </Link>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3" aria-label="Store availability">
              <span className="inline-flex items-center gap-2 rounded-lg border border-dark-border bg-dark-surface/60 px-4 py-2 text-xs font-semibold text-white/75">
                <Smartphone className="h-3.5 w-3.5 text-dark-accent" aria-hidden="true" />
                Google Play &mdash; Coming Soon
              </span>
              <span className="inline-flex items-center gap-2 rounded-lg border border-dark-border bg-dark-surface/60 px-4 py-2 text-xs font-semibold text-white/75">
                <Smartphone className="h-3.5 w-3.5 text-dark-accent" aria-hidden="true" />
                App Store &mdash; Coming Soon
              </span>
            </div>
          </div>

          <div className="mt-14 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {TRUST_PILLARS.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <div
                  key={pillar.label}
                  className="rounded-xl border border-dark-border bg-dark-surface p-4"
                >
                  <Icon className="h-5 w-5 text-dark-accent" aria-hidden="true" />
                  <p className="mt-2 font-bold text-white">{pillar.label}</p>
                  <p className="mt-0.5 text-xs text-white/70">{pillar.detail}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8" aria-labelledby="profiles-heading">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold text-primary">Built for Shared Households</p>
          <h2 id="profiles-heading" className="mt-1 text-3xl font-bold tracking-tight text-ink">
            Three Family Profiles, One Private App
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted sm:text-base">
            Switch profiles locally without creating accounts. Preferences stay in device storage,
            and Kid Mode exits require your local device PIN.
          </p>
        </div>

        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {FAMILY_PROFILES.map((profile) => {
            const Icon = profile.icon;
            return (
              <article
                key={profile.id}
                className="flex flex-col rounded-2xl border border-border bg-surface p-6 shadow-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${profile.accent}`}>
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="rounded-full bg-surface-alt px-2.5 py-1 text-xs font-semibold text-ink-muted">
                    {profile.badge}
                  </span>
                </div>
                <h3 className="mt-4 text-xl font-bold text-ink">{profile.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-muted">{profile.description}</p>
                <ul className="mt-4 space-y-2 border-t border-border pt-4 text-xs text-ink">
                  {profile.highlights.map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </article>
            );
          })}
        </div>
      </section>

      <section className="border-y border-border bg-surface-alt/50" aria-labelledby="packs-heading">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <div className="flex items-center gap-2 text-sm font-semibold text-primary">
                <BookOpen className="h-4 w-4" aria-hidden="true" />
                <span>Offline Knowledge Modules</span>
              </div>
              <h2 id="packs-heading" className="mt-1 text-3xl font-bold tracking-tight text-ink">
                Offline Life Packs
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-muted sm:text-base">
                Compact, Ed25519-verified SQLite databases opened strictly read-only via{' '}
                <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-xs text-ink">
                  PRAGMA query_only = ON
                </code>{' '}
                so reference knowledge stays intact even during outages.
              </p>
            </div>
          </div>

          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {LIFE_PACKS.map((pack) => {
              const Icon = PACK_ICONS[pack.category] ?? BookOpen;
              return (
                <article
                  key={pack.id}
                  className="flex flex-col justify-between rounded-2xl border border-border bg-surface p-6"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-soft text-primary">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <span className="rounded-full border border-border px-2.5 py-0.5 text-xs font-semibold capitalize text-ink-muted">
                        {pack.category}
                      </span>
                    </div>
                    <h3 className="mt-4 text-lg font-bold text-ink">{pack.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-ink-muted">{pack.summary}</p>
                  </div>
                  <div className="mt-5 flex items-center justify-between border-t border-border pt-3 font-mono text-xs text-ink-muted">
                    <span>{formatBytes(pack.size_bytes)}</span>
                    <span>{pack.license}</span>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section id="ram-checker" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-16 sm:px-6 lg:px-8">
        <RamChecker />
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-5 rounded-2xl border border-border bg-surface p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
          <div className="max-w-2xl">
            <h2 className="text-xl font-bold text-ink">
              Verifiable Privacy &amp; Forward-Deployed Architecture
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
              Inspect verified model registry specs, k-anonymous telemetry rules, OS backup
              exclusion details, and our store-ready privacy policy.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/benchmarks"
              className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary-hover"
            >
              View Benchmarks
            </Link>
            <Link
              href="/privacy"
              className="rounded-xl border border-border bg-surface px-4 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-surface-alt"
            >
              Read Privacy Policy
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
