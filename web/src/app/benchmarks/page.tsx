import type { Metadata } from 'next';
import { Cpu, LockKeyhole, ShieldCheck } from 'lucide-react';
import { BenchmarksView } from '@/components/BenchmarksView';

export const metadata: Metadata = {
  title: 'Benchmarks & Architecture',
  description:
    'Verified on-device model registry specifications, read-only catalog sources, and k-anonymous opt-in telemetry metrics for Vedok Offline AI.',
};

const ARCHITECTURE_NOTES = [
  {
    title: 'Signed Catalog Boundary',
    detail:
      'Model manifests and Life Pack catalogs carry detached Ed25519 signatures over RFC 8785 canonical JSON bytes. Mobile clients verify signatures and streaming SHA-256 digests before moving files out of .tmp.',
    icon: ShieldCheck,
  },
  {
    title: 'Deterministic RAM Guardrails',
    detail:
      'Both FastAPI filter projections and mobile deviceGuard enforce identical ratios: <50% OK, 50–60% warn, >=60% hard block — protecting phones from OS out-of-memory kills.',
    icon: Cpu,
  },
  {
    title: 'Zero-PII K-Anonymous Telemetry',
    detail:
      'Telemetry is strictly opt-in, coarse-bucketed (<4GB to 12GB+), rate-limited using daily-salted HMAC keys (zero raw IPs), and suppressed below 5 samples per bucket.',
    icon: LockKeyhole,
  },
] as const;

export default function BenchmarksPage() {
  return (
    <div className="mx-auto max-w-6xl px-5 py-12 sm:px-6 lg:px-8">
      <header className="max-w-3xl">
        <p className="text-sm font-semibold text-primary">Performance &amp; architecture</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
          Model Registry &amp; Device Benchmarks
        </h1>
        <p className="mt-3 text-base leading-relaxed text-ink-muted">
          Track verified quantized model budgets, inspect read-only catalog sources, and review
          aggregated opt-in device performance metrics (TTFT, throughput, and median peak RAM).
        </p>
      </header>

      <div className="mt-8 grid gap-px overflow-hidden rounded-xl border border-border bg-border md:grid-cols-3">
        {ARCHITECTURE_NOTES.map((note) => {
          const Icon = note.icon;
          return (
            <div key={note.title} className="bg-surface p-5">
              <Icon className="h-5 w-5 text-primary" strokeWidth={1.75} aria-hidden="true" />
              <h2 className="mt-3 text-sm font-semibold text-ink">{note.title}</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">{note.detail}</p>
            </div>
          );
        })}
      </div>

      <div className="mt-12">
        <BenchmarksView />
      </div>
    </div>
  );
}
