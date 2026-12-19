import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RamChecker } from '@/components/RamChecker';
import { FALLBACK_MANIFEST } from '@/lib/fallbackData';
import { computeManifestFilter } from '@/lib/ramGuard';
import type { SignedManifestResponse } from '@/lib/types';

const LIVE_MANIFEST: SignedManifestResponse = {
  ...FALLBACK_MANIFEST,
  signature: 'bW9jay1lZDI1NTE5LXNpZ25hdHVyZQ==',
};

describe('RamChecker', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('loads manifest for default 6 GB and marks 3B/3.5-mini as warn (50-60%)', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
      return new Response(
        JSON.stringify({
          ...LIVE_MANIFEST,
          filter: computeManifestFilter(LIVE_MANIFEST.payload.models, 6144),
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    });

    render(<RamChecker />);

    await waitFor(() => {
      expect(screen.getByText(/Live manifest v2026\.12\.1/i)).toBeInTheDocument();
    });

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/v1/models/manifest?ram_mb=6144'),
      expect.any(Object),
    );
    expect(screen.getByTestId('model-card-llama-3.2-1b-instruct-q4_k_m')).toHaveAttribute(
      'data-status',
      'ok',
    );
    expect(screen.getByTestId('model-card-qwen2.5-3b-instruct-q4_k_m')).toHaveAttribute(
      'data-status',
      'warn',
    );
    expect(screen.getByTestId('model-card-phi-3.5-mini-instruct-q4_k_m')).toHaveAttribute(
      'data-status',
      'warn',
    );
  });

  it('updates eligibility to block when switching to 3 GB preset and survives offline API', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'));

    render(<RamChecker />);

    await waitFor(() => {
      expect(screen.getByText(/Offline catalog snapshot/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: '3 GB' }));

    await waitFor(() => {
      expect(screen.getByTestId('selected-ram')).toHaveTextContent('3 GB (3072 MB)');
    });

    expect(screen.getByTestId('model-card-llama-3.2-1b-instruct-q4_k_m')).toHaveAttribute(
      'data-status',
      'ok',
    );
    expect(screen.getByTestId('model-card-qwen2.5-1.5b-instruct-q4_k_m')).toHaveAttribute(
      'data-status',
      'block',
    );
  });

  it('passes selected platform query param to manifest endpoint', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
      return new Response(JSON.stringify(LIVE_MANIFEST), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    render(<RamChecker />);
    fireEvent.click(screen.getByRole('button', { name: 'iOS' }));

    await waitFor(() => {
      expect(fetchMock.mock.calls.some(([url]) => String(url).includes('platform=ios'))).toBe(true);
    });
  });
});
