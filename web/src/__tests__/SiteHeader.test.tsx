import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteHeader } from '@/components/SiteHeader';

let mockPathname = '/';

vi.mock('next/navigation', () => ({
  usePathname: () => mockPathname,
}));

describe('SiteHeader and SiteFooter accessibility', () => {
  beforeEach(() => {
    mockPathname = '/';
  });

  it('marks the active header nav link with aria-current="page", whitespace-nowrap, and focus ring', () => {
    mockPathname = '/benchmarks';
    render(<SiteHeader />);

    const benchmarksLink = screen.getByRole('link', { name: 'Benchmarks' });
    const overviewLink = screen.getByRole('link', { name: 'Overview' });
    const privacyLink = screen.getByRole('link', { name: 'Privacy' });

    expect(benchmarksLink).toHaveAttribute('aria-current', 'page');
    expect(overviewLink).not.toHaveAttribute('aria-current');
    expect(privacyLink).not.toHaveAttribute('aria-current');

    for (const link of [benchmarksLink, overviewLink, privacyLink]) {
      expect(link.className).toContain('whitespace-nowrap');
      expect(link.className).toContain('focus-visible:ring-2');
    }
  });

  it('includes focus-visible ring and whitespace-nowrap classes on all footer links', () => {
    render(<SiteFooter />);

    const links = screen.getAllByRole('link');
    expect(links).toHaveLength(4);
    for (const link of links) {
      expect(link.className).toContain('whitespace-nowrap');
      expect(link.className).toContain('focus-visible:ring-2');
    }
  });
});
