import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BenchmarksView } from '@/components/BenchmarksView';
import { FALLBACK_MANIFEST } from '@/lib/fallbackData';

vi.mock('next/dynamic', () => ({
  default: () => {
    return function MockTelemetryCharts({
      buckets,
    }: {
      buckets: Array<{ model_id: string }>;
    }) {
      return <div data-testid="telemetry-charts">Charts rendered: {buckets.length}</div>;
    };
  },
}));

describe('BenchmarksView', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders verified model specs and empty state when sample count < 5', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/v1/models/manifest')) {
        return new Response(JSON.stringify(FALLBACK_MANIFEST), { status: 200 });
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

    await waitFor(() => {
      expect(screen.getByTestId('telemetry-empty-state')).toBeInTheDocument();
    });
    expect(screen.getByText(/Current sample count: 3/i)).toBeInTheDocument();
  });

  it('renders charts and table when eligible buckets exist and refetches on filter change', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/v1/models/manifest')) {
        return new Response(JSON.stringify(FALLBACK_MANIFEST), { status: 200 });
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
              median_peak_ram_mb: 1850,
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
    expect(screen.getByText(/1850 MB/)).toBeInTheDocument();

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
