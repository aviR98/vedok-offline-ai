import Link from 'next/link';

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-surface">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 text-sm text-ink-muted sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <div>
          <p className="font-semibold text-ink">Vedok Offline AI</p>
          <p className="mt-0.5">Zero trackers. Zero cookies. Zero server-side chat storage.</p>
        </div>
        <div className="flex flex-wrap items-center gap-5">
          <Link href="/" className="hover:text-ink hover:underline">
            Overview
          </Link>
          <Link href="/#ram-checker" className="hover:text-ink hover:underline">
            RAM Checker
          </Link>
          <Link href="/benchmarks" className="hover:text-ink hover:underline">
            Benchmarks
          </Link>
          <Link href="/privacy" className="hover:text-ink hover:underline">
            Privacy Policy
          </Link>
        </div>
      </div>
    </footer>
  );
}
