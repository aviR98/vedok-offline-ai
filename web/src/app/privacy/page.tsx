import type { Metadata } from 'next';
import { HardDrive, Lock, ShieldCheck } from 'lucide-react';

export const dynamic = 'force-static';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description:
    'Store-compliant privacy policy for Vedok Offline AI covering zero login, 100% local chat storage, OS backup exclusion, and opt-in anonymous diagnostics.',
};

const DATA_SAFETY_ROWS = [
  {
    category: 'Account & Identity (name, email, phone, login)',
    collected: 'No',
    shared: 'No',
    storage: 'No accounts exist.',
  },
  {
    category: 'Prompts, Chats & Conversation History',
    collected: 'No',
    shared: 'No',
    storage: '100% on-device SQLite (excluded from OS backups).',
  },
  {
    category: 'Kid Mode PIN & Local Secrets',
    collected: 'No',
    shared: 'No',
    storage: 'Device Secure Store / Keychain (device-only).',
  },
  {
    category: 'Advertising ID, Analytics Cookies, Crash Tracking',
    collected: 'No',
    shared: 'No',
    storage: 'None included in mobile app or website.',
  },
  {
    category: 'Anonymous Performance Benchmarks (Optional)',
    collected: 'Opt-in only',
    shared: 'No',
    storage:
      'Apple: Data Not Linked to You → Diagnostics → Performance Data. Google Play: App info and performance → Diagnostics. Exact device_ram_mb is sent transiently for server-side bucketing into a coarse RAM bucket and discarded immediately; only coarse bucket, platform, model ID, quant, tok/s, TTFT, and optional peak RAM/context are retained.',
  },
] as const;

export default function PrivacyPage() {
  return (
    <article className="mx-auto max-w-4xl px-5 py-12 sm:px-6 lg:px-8">
      <header className="border-b border-border pb-8">
        <p className="text-sm font-semibold text-primary">
          Google Play Data Safety &amp; Apple App Store Privacy
        </p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
          Vedok Offline AI Privacy Policy
        </h1>
        <p className="mt-3 text-sm text-ink-muted">
          Effective date: <time dateTime="2026-12-19">December 19, 2026</time> &middot; Last
          updated: <time dateTime="2026-12-19">December 19, 2026</time>
        </p>
        <p className="mt-4 text-base leading-relaxed text-ink">
          Vedok is built so private family conversations never leave your device. There is zero
          login, zero cloud chat storage, zero advertising SDKs, and zero third-party analytics.
        </p>

        <div className="mt-6 grid gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-3">
          <div className="flex items-center gap-2.5 bg-surface p-3 text-xs font-semibold text-ink">
            <Lock className="h-4 w-4 shrink-0 text-primary" strokeWidth={1.75} aria-hidden="true" />
            <span>Zero Login Required</span>
          </div>
          <div className="flex items-center gap-2.5 bg-surface p-3 text-xs font-semibold text-ink">
            <HardDrive
              className="h-4 w-4 shrink-0 text-primary"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span>100% Local Chats</span>
          </div>
          <div className="flex items-center gap-2.5 bg-surface p-3 text-xs font-semibold text-ink">
            <ShieldCheck
              className="h-4 w-4 shrink-0 text-primary"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span>OS Backup Excluded</span>
          </div>
        </div>
      </header>

      <div className="mt-10 space-y-10 text-sm leading-relaxed text-ink">
        <section id="data-safety" aria-labelledby="data-safety-heading">
          <h2 id="data-safety-heading" className="text-xl font-semibold text-ink">
            1. Data Safety Summary
          </h2>
          <p className="mt-2 text-ink-muted">
            Designed to align with Google Play Data Safety declarations and Apple App Store Privacy
            Nutrition Labels (&ldquo;Data Not Linked to You&rdquo; / opt-in diagnostics only).
          </p>
          <div className="mt-4 overflow-x-auto rounded-xl border border-border bg-surface">
            <table className="min-w-full divide-y divide-border text-left text-xs sm:text-sm">
              <thead className="bg-sunken font-semibold text-ink">
                <tr>
                  <th scope="col" className="px-4 py-3">
                    Data Category
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Collected
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Shared
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Details
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {DATA_SAFETY_ROWS.map((row) => (
                  <tr key={row.category}>
                    <td className="px-4 py-3 font-semibold text-ink">{row.category}</td>
                    <td className="px-4 py-3 font-semibold text-primary">{row.collected}</td>
                    <td className="px-4 py-3 text-ink-muted">{row.shared}</td>
                    <td className="px-4 py-3 text-ink-muted">{row.storage}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section id="local-storage" aria-labelledby="local-storage-heading">
          <h2 id="local-storage-heading" className="text-xl font-semibold text-ink">
            2. Local On-Device Storage &amp; Inference
          </h2>
          <p className="mt-2 text-ink-muted">
            All AI inference runs locally on your phone using quantized open-weight models. Your
            prompts, completions, and chat threads are stored exclusively inside local SQLite on
            your device and are never transmitted to Vedok servers. Downloaded Life Packs are opened
            strictly read-only (
            <code className="rounded bg-sunken px-1.5 py-0.5 font-mono text-xs text-ink">
              PRAGMA query_only = ON
            </code>
            ). Non-sensitive UI preferences remain on device in local key-value storage.
          </p>
        </section>

        <section id="backups" aria-labelledby="backups-heading">
          <h2 id="backups-heading" className="text-xl font-semibold text-ink">
            3. OS Cloud Backup Exclusion
          </h2>
          <p className="mt-2 text-ink-muted">
            To prevent private family chats and large model files from syncing to cloud backups:
          </p>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-ink-muted">
            <li>
              <strong className="font-semibold text-ink">Android:</strong> Cloud backups and
              device-transfer extraction are disabled across root, file, database, shared
              preference, and external domains via{' '}
              <code className="rounded bg-sunken px-1.5 py-0.5 font-mono text-xs text-ink">
                android:allowBackup=&quot;false&quot;
              </code>
              , <code className="font-mono text-xs text-ink">data_extraction_rules.xml</code>, and{' '}
              <code className="font-mono text-xs text-ink">backup_rules.xml</code>. Cleartext HTTP
              traffic is disabled.
            </li>
            <li>
              <strong className="font-semibold text-ink">iOS:</strong> Downloaded models, Life
              Packs, and local databases are explicitly marked with{' '}
              <code className="rounded bg-sunken px-1.5 py-0.5 font-mono text-xs text-ink">
                NSURLIsExcludedFromBackupKey
              </code>
              , excluding them from iCloud and local unencrypted backups.
            </li>
          </ul>
        </section>

        <section id="telemetry" aria-labelledby="telemetry-heading">
          <h2 id="telemetry-heading" className="text-xl font-semibold text-ink">
            4. Opt-In Anonymous Diagnostics
          </h2>
          <p className="mt-2 text-ink-muted">
            Anonymous benchmark diagnostics are disabled by default. Only if you explicitly opt in
            does the app send strictly allowlisted performance numbers over HTTPS (TLS 1.2+):
          </p>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-ink-muted">
            <li>Model identifier, quantization format, platform, and optional OS major version</li>
            <li>
              Transient{' '}
              <code className="rounded bg-sunken px-1.5 py-0.5 font-mono text-xs text-ink">
                device_ram_mb
              </code>{' '}
              sent in the request solely so the server assigns a coarse RAM bucket (&lt;4GB, 4-6GB,
              6-8GB, 8-12GB, 12GB+); the raw value is immediately discarded on ingest and never
              stored or logged
            </li>
            <li>
              Throughput (tokens/sec), time to first token (ms), optional peak RAM and context
            </li>
          </ul>
          <p className="mt-3 text-ink-muted">
            No prompts, replies, user identifiers, device serial numbers, or raw IP addresses are
            stored or logged. Rate limiting uses a daily-salted HMAC digest that cannot be
            correlated across days. Public benchmark charts omit buckets with fewer than 5 reports
            (k-anonymity threshold).
          </p>
          <p className="mt-3 text-ink-muted">
            <strong className="font-semibold text-ink">Store label mapping:</strong> Apple App Store
            Privacy Nutrition label &mdash; <em>Data Not Linked to You</em> &rarr;{' '}
            <em>Diagnostics &rarr; Performance Data</em> (opt-in only). Google Play Data Safety
            &mdash; <em>App info and performance &rarr; Diagnostics</em> (optional, encrypted in
            transit via TLS, not shared with third parties).
          </p>
          <p className="mt-3 text-ink-muted">
            <strong className="font-semibold text-ink">Retention TTL:</strong> Aggregated benchmark
            buckets expire automatically on a rolling retention window (up to 90 days in persistent
            deployments, or sooner upon server reset in ephemeral deployments). Daily rate-limit
            salts rotate every 24 hours.
          </p>
        </section>

        <section id="network" aria-labelledby="network-heading">
          <h2 id="network-heading" className="text-xl font-semibold text-ink">
            5. Network Requests, TLS &amp; Catalog Integrity
          </h2>
          <p className="mt-2 text-ink-muted">
            When you check for models or Life Packs, the app fetches Ed25519-signed catalog
            manifests over HTTPS (TLS 1.2+ in transit with HSTS on production hosts; cleartext HTTP
            is disabled in Android production configs). Signatures (RFC 8785 canonical JSON) and
            streaming SHA-256 file digests are verified on-device before any downloaded artifact is
            activated. This website uses zero cookies, zero tracking pixels, and sends no
            third-party advertising or analytics requests; live catalog and benchmark data are
            fetched solely from the configured first-party cross-origin Vedok API host.
          </p>
        </section>

        <section id="children" aria-labelledby="children-heading">
          <h2 id="children-heading" className="text-xl font-semibold text-ink">
            6. Family &amp; Children&apos;s Privacy (Kid Mode)
          </h2>
          <p className="mt-2 text-ink-muted">
            Kid Mode operates 100% offline with a local PIN stored in device secure storage
            (non-extractable from OS backups). Because Vedok collects no personal information from
            children or adults and requires no account, it complies with COPPA (no personal data
            collected from children under 13) and carries no profiles, trackers, or ads directed at
            minors.
          </p>
        </section>

        <section id="deletion" aria-labelledby="deletion-heading">
          <h2 id="deletion-heading" className="text-xl font-semibold text-ink">
            7. Data Deletion, Jurisdiction &amp; User Control
          </h2>
          <p className="mt-2 text-ink-muted">
            Delete individual chat threads, downloaded models, or Life Packs inside the app at any
            time, or uninstall Vedok to permanently erase all local data. Because optional benchmark
            telemetry contains no user, account, or device identifier, it cannot be linked back to
            you or retrieved for individual deletion; aggregate buckets are purged automatically
            when their retention TTL expires.
          </p>
          <p className="mt-3 text-ink-muted">
            <strong className="font-semibold text-ink">GDPR / CCPA &amp; jurisdiction:</strong>{' '}
            Because Vedok processes zero personal data on its servers and stores chats exclusively
            on your device, there is no sale or sharing of personal information under CCPA/CPRA, and
            GDPR data-minimization principles are enforced by architecture across all jurisdictions.
          </p>
        </section>

        <section
          id="contact"
          aria-labelledby="contact-heading"
          className="rounded-xl border border-border bg-surface p-5"
        >
          <h2 id="contact-heading" className="text-lg font-semibold text-ink">
            8. Legal Controller, Contact &amp; Updates
          </h2>
          <p className="mt-2 text-ink-muted">
            <strong className="font-semibold text-ink">Data controller:</strong> Vedok Offline AI
            Project Maintainers (no personal data processed server-side). Questions about this
            policy, jurisdiction requests, or Vedok&apos;s security architecture can be submitted
            via the project repository issue tracker or{' '}
            <a
              href="mailto:privacy@vedok.app"
              className="font-semibold text-primary underline hover:text-primary-hover"
            >
              privacy@vedok.app
            </a>
            . Material updates will update the effective date above prior to store releases.
          </p>
        </section>
      </div>
    </article>
  );
}
