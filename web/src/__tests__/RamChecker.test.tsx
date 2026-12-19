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
    expect(screen.getAllByText(/Free storage required:/i).length).toBeGreaterThanOrEqual(1);
  });

  it('supports up to 24 GB RAM with accessible aria-valuetext', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify(LIVE_MANIFEST), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    render(<RamChecker />);

    const slider = screen.getByRole('slider', { name: /Device Memory/i });
    expect(slider).toHaveAttribute('max', '24');
    expect(slider).toHaveAttribute('aria-valuetext', '6 gigabytes');

    fireEvent.click(screen.getByRole('button', { name: '24 GB' }));

    await waitFor(() => {
      expect(screen.getByTestId('selected-ram')).toHaveTextContent('24 GB (24576 MB)');
    });
    expect(slider).toHaveAttribute('aria-valuetext', '24 gigabytes');
  });

  it('debounces rapid slider/preset changes by 200ms and checks platform on cached filter', async () => {
    vi.useFakeTimers();
    try {
      const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
        const url = String(input);
        const isAndroid = url.includes('platform=android');
        // Return a mismatched platform filter intentionally on iOS to prove platform guard recomputes locally.
        const filter = computeManifestFilter(
          LIVE_MANIFEST.payload.models.filter((m) =>
            isAndroid ? true : m.id !== 'phi-3.5-mini-instruct-q4_k_m',
          ),
          6144,
          isAndroid ? 'android' : 'ios',
        );
        return new Response(JSON.stringify({ ...LIVE_MANIFEST, filter }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      });

      render(<RamChecker />);
      fireEvent.click(screen.getByRole('button', { name: '4 GB' }));
      fireEvent.click(screen.getByRole('button', { name: '8 GB' }));
      fireEvent.click(screen.getByRole('button', { name: '12 GB' }));

      expect(fetchMock).toHaveBeenCalledTimes(0);

      await vi.advanceTimersByTimeAsync(220);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(String(fetchMock.mock.calls[0]?.[0])).toContain('ram_mb=12288');

      fireEvent.click(screen.getByRole('button', { name: 'Android' }));
      await vi.advanceTimersByTimeAsync(220);
      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(String(fetchMock.mock.calls[1]?.[0])).toContain('platform=android');

      // Switch immediately to iOS before network responds; cached filter has platform='android', must recompute.
      fireEvent.click(screen.getByRole('button', { name: 'iOS' }));
      expect(screen.getByTestId('ram-summary')).toBeInTheDocument();
      await vi.advanceTimersByTimeAsync(220);
      expect(fetchMock).toHaveBeenCalledTimes(3);
      expect(String(fetchMock.mock.calls[2]?.[0])).toContain('platform=ios');
    } finally {
      vi.useRealTimers();
    }
  });
});
