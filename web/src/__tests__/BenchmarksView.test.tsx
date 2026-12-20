import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BenchmarksView } from '@/components/BenchmarksView';
import { FALLBACK_MANIFEST } from '@/lib/fallbackData';
import type { SignedManifestResponse } from '@/lib/types';

const LIVE_MANIFEST: SignedManifestResponse = {
  ...FALLBACK_MANIFEST,
  signature: 'bW9jay1lZDI1NTE5LXNpZ25hdHVyZQ==',
};

vi.mock('next/dynamic', () => ({
  default: () => {
    return function MockTelemetryCharts({ buckets }: { buckets: Array<{ model_id: string }> }) {
      return <div data-testid="telemetry-charts">Charts rendered: {buckets.length}</div>;
    };
  },
}));

describe('BenchmarksView', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('shows distinct loading badge before resolving to live signed catalog', async () => {
    let resolveManifest!: (value: Response) => void;
    const manifestPromise = new Promise<Response>((resolve) => {
      resolveManifest = resolve;
    });

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/v1/models/manifest')) {
        return manifestPromise;
      }
      return new Response(
        JSON.stringify({
          schema_version: '1',
          generated_at: '2026-12-19T00:00:00Z',
          min_bucket_samples: 5,
          persistence: 'ephemeral-memory',
          total_samples: 0,
          buckets: [],
        }),
        { status: 200 },
      );
    });

    render(<BenchmarksView />);

    expect(screen.getByText(/Checking signed catalog/i)).toBeInTheDocument();
    expect(screen.getByTestId('kpi-total-samples')).toHaveTextContent('—');
    expect(screen.getByTestId('kpi-published-buckets')).toHaveTextContent('—');
    expect(screen.queryByText(/Offline verified snapshot/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/ephemeral-memory/i)).not.toBeInTheDocument();
    expect(screen.getByText(/In-memory \(resets on server restart\)/i)).toBeInTheDocument();

    resolveManifest(new Response(JSON.stringify(LIVE_MANIFEST), { status: 200 }));

    await waitFor(() => {
      expect(screen.getByText('Live signed catalog')).toBeInTheDocument();
    });
    expect(screen.getByTestId('catalog-sources-status')).toHaveTextContent('Live manifest sources');
  });

  it('shows unverified static snapshot badge, distinct offline state, KPI dashes, and retry button on API failure', async () => {
    let attempts = 0;
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/v1/models/manifest')) {
        return new Response(JSON.stringify(attempts === 0 ? FALLBACK_MANIFEST : LIVE_MANIFEST), {
          status: 200,
        });
      }
      attempts += 1;
      if (attempts === 1) {
        throw new Error('offline');
      }
      return new Response(
        JSON.stringify({
          schema_version: '1',
          generated_at: '2026-12-19T00:00:00Z',
          min_bucket_samples: 5,
          persistence: 'ephemeral-memory',
          total_samples: 2,
          buckets: [],
        }),
        { status: 200 },
      );
    });

    render(<BenchmarksView />);

    await waitFor(() => {
      expect(screen.getByText('Unverified static snapshot (API offline)')).toBeInTheDocument();
    });
    expect(screen.queryByText(/Offline verified snapshot/i)).not.toBeInTheDocument();
    expect(screen.getByTestId('telemetry-offline-state')).toBeInTheDocument();
    expect(screen.queryByText(/Not enough anonymous samples yet/i)).not.toBeInTheDocument();
    expect(screen.getByTestId('kpi-total-samples')).toHaveTextContent('—');
    expect(screen.getByTestId('kpi-published-buckets')).toHaveTextContent('—');
    expect(screen.getByText(/unverified offline/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Retry connection/i }));

    await waitFor(() => {
      expect(screen.getByTestId('telemetry-empty-state')).toBeInTheDocument();
    });
    expect(screen.getByTestId('kpi-total-samples')).toHaveTextContent('2');
  });

  it('renders verified model specs and empty state when sample count < 5', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/v1/models/manifest')) {
        return new Response(JSON.stringify(LIVE_MANIFEST), { status: 200 });
      }
      return new Response(
        JSON.stringify({
          schema_version: '1',
          generated_at: '2026-12-19T00:00:00Z',
          min_bucket_samples: 5,
          persistence: 'ephemeral-memory',
          total_samples: 3,
          buckets: [],
        }),
        { status: 200 },
      );
    });

    render(<BenchmarksView />);

    const table = within(screen.getByRole('table'));
    expect(table.getByText('Llama 3.2 1B Instruct')).toBeInTheDocument();
    expect(table.getByText('Phi-3.5 Mini Instruct')).toBeInTheDocument();
    expect(table.getAllByText('v1.0.0').length).toBeGreaterThanOrEqual(1);
    const firstSha = LIVE_MANIFEST.payload.models[0]!.sha256;
    const firstShaPrefix = `${firstSha.slice(0, 12)}…`;
    expect(table.getAllByText(firstShaPrefix).length).toBeGreaterThanOrEqual(1);
    expect(table.getByTitle(firstSha)).toBeInTheDocument();
    expect(screen.getByText(/Expires/i)).toBeInTheDocument();
    expect(screen.getByText(LIVE_MANIFEST.payload.expires_at.slice(0, 10))).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByTestId('telemetry-empty-state')).toBeInTheDocument();
    });
    expect(screen.getByText(/Current sample count: 3/i)).toBeInTheDocument();
  });

  it('surfaces manifest fetch errors with a retry button even when telemetry is live', async () => {
    let manifestAttempts = 0;
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/v1/models/manifest')) {
        manifestAttempts += 1;
        if (manifestAttempts === 1) {
          throw new Error('manifest timeout');
        }
        return new Response(JSON.stringify(LIVE_MANIFEST), { status: 200 });
      }
      return new Response(
        JSON.stringify({
          schema_version: '1',
          generated_at: '2026-12-19T00:00:00Z',
          min_bucket_samples: 5,
          persistence: 'ephemeral-memory',
          total_samples: 0,
          buckets: [],
        }),
        { status: 200 },
      );
    });

    render(<BenchmarksView />);

    await waitFor(() => {
      expect(screen.getByTestId('manifest-offline-banner')).toBeInTheDocument();
    });
    expect(screen.getByTestId('manifest-offline-banner')).toHaveTextContent('manifest timeout');
    expect(screen.getByTestId('catalog-sources-fallback')).toHaveTextContent('manifest timeout');

    fireEvent.click(screen.getByRole('button', { name: /Retry manifest/i }));

    await waitFor(() => {
      expect(screen.getByText('Live signed catalog')).toBeInTheDocument();
    });
    expect(screen.queryByTestId('manifest-offline-banner')).not.toBeInTheDocument();
    expect(screen.queryByTestId('catalog-sources-fallback')).not.toBeInTheDocument();
  });

  it('renders charts and table when eligible buckets exist and refetches on filter change', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/v1/models/manifest')) {
        return new Response(JSON.stringify(LIVE_MANIFEST), { status: 200 });
      }
      return new Response(
        JSON.stringify({
          schema_version: '1',
          generated_at: '2026-12-19T00:00:00Z',
          min_bucket_samples: 5,
          persistence: 'ephemeral-memory',
          total_samples: 8,
          buckets: [
            {
              model_id: 'qwen2.5-1.5b-instruct-q4_k_m',
              quant: 'Q4_K_M',
              platform: 'android',
              ram_bucket: '6-8GB',
              sample_count: 8,
              median_tokens_per_sec: 14.2,
              p25_tokens_per_sec: 12.9,
              p75_tokens_per_sec: 15.6,
              median_ttft_ms: 610,
              p75_ttft_ms: 680,
              median_peak_ram_mb: 1850,
              p95_peak_ram_mb: 2010,
              oom_rate: 0,
              failure_rate: 0,
            },
          ],
        }),
        { status: 200 },
      );
    });

    render(<BenchmarksView />);

    await waitFor(() => {
      expect(screen.getByTestId('telemetry-charts')).toHaveTextContent('Charts rendered: 1');
    });
    expect(screen.getByText(/610 ms/)).toBeInTheDocument();
    expect(screen.getByText(/1850 MiB/)).toBeInTheDocument();
    expect(document.getElementById('telemetry-summary-table')).not.toBeNull();

    fireEvent.change(screen.getByLabelText('Filter telemetry by platform'), {
      target: { value: 'ios' },
    });

    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(([url]) =>
          String(url).includes('/v1/telemetry/summary?platform=ios'),
        ),
      ).toBe(true);
    });
  });
});
