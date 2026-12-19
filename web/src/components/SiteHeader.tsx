import Link from 'next/link';

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-bg/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-md"
        >
          <span
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-white"
            aria-hidden="true"
          >
            <svg
              viewBox="0 0 24 24"
              className="h-5 w-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
            >
              <path d="M12 3L4 7v5c0 5 3.4 8.7 8 10 4.6-1.3 8-5 8-10V7l-8-4z" />
              <path d="M8.5 11.5L12 15l3.5-5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <span>Vedok</span>
        </Link>

        <nav aria-label="Primary navigation" className="flex items-center gap-1 sm:gap-2">
          <Link
            href="/"
            className="rounded-lg px-3 py-2 text-sm font-medium text-ink-muted transition-colors hover:bg-surface-alt hover:text-ink"
          >
            Overview
          </Link>
          <Link
            href="/benchmarks"
            className="rounded-lg px-3 py-2 text-sm font-medium text-ink-muted transition-colors hover:bg-surface-alt hover:text-ink"
          >
            Benchmarks
          </Link>
          <Link
            href="/privacy"
            className="rounded-lg px-3 py-2 text-sm font-medium text-ink-muted transition-colors hover:bg-surface-alt hover:text-ink"
          >
            Privacy
          </Link>
        </nav>
      </div>
    </header>
  );
}
