import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LifePacksSection } from '@/components/LifePacksSection';
import { FALLBACK_PACKS } from '@/lib/fallbackData';
import type { SignedPacksResponse } from '@/lib/types';

const LIVE_PACKS: SignedPacksResponse = {
  ...FALLBACK_PACKS,
  signature: 'bW9jay1lZDI1NTE5LXBhY2tzLXNpZw==',
};

describe('LifePacksSection', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('shows live badge when signed packs endpoint succeeds', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify(LIVE_PACKS), { status: 200 }),
    );

    render(<LifePacksSection />);

    await waitFor(() => {
      expect(screen.getByText(/Live packs v2026\.12\.1/i)).toBeInTheDocument();
    });
    expect(screen.getByTestId('pack-card-first-aid-emergency')).toBeInTheDocument();
  });

  it('shows unverified offline snapshot badge when packs endpoint fails', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new Error('offline'));

    render(<LifePacksSection />);

    await waitFor(() => {
      expect(screen.getByText(/Static snapshot \(unverified offline\)/i)).toBeInTheDocument();
    });
    expect(screen.getByTestId('pack-card-student-formulas')).toBeInTheDocument();
  });
});
