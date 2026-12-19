import Link from 'next/link';

const FOOTER_LINK_CLASS =
  'whitespace-nowrap rounded-md px-1 py-0.5 hover:text-ink hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface';

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-surface">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 text-sm text-ink-muted sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <div>
          <p className="font-semibold text-ink">Vedok Offline AI</p>
          <p className="mt-0.5">Zero trackers. Zero cookies. Zero server-side chat storage.</p>
        </div>
        <div className="flex flex-wrap items-center gap-5">
          <Link href="/" className={FOOTER_LINK_CLASS}>
            Overview
          </Link>
          <Link href="/#ram-checker" className={FOOTER_LINK_CLASS}>
            RAM Checker
          </Link>
          <Link href="/benchmarks" className={FOOTER_LINK_CLASS}>
            Benchmarks
          </Link>
          <Link href="/privacy" className={FOOTER_LINK_CLASS}>
            Privacy Policy
          </Link>
        </div>
      </div>
    </footer>
  );
}
