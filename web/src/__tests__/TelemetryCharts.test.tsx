import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ChartTooltip, TelemetryCharts } from '@/components/TelemetryCharts';
import type { TelemetryBucketSummary } from '@/lib/types';

const SAMPLE_BUCKETS: TelemetryBucketSummary[] = [
  {
    model_id: 'qwen2.5-1.5b-instruct-q4_k_m',
    quant: 'Q4_K_M',
    platform: 'android',
    ram_bucket: '6-8GB',
    sample_count: 12,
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
];

describe('TelemetryCharts', () => {
  it('links chart image regions to the summary table via aria-describedby', () => {
    render(<TelemetryCharts buckets={SAMPLE_BUCKETS} tableId="custom-summary-table" />);

    const imgs = screen.getAllByRole('img');
    expect(imgs).toHaveLength(3);
    for (const img of imgs) {
      expect(img).toHaveAttribute('aria-describedby', 'custom-summary-table');
    }
  });

  it('renders custom tooltip with P25-P75 range and sample count', () => {
    render(
      <ChartTooltip
        active
        metric="tps"
        payload={[
          {
            payload: {
              axisLabel: 'qwen2.5-1.5b 6-8GB',
              fullLabel: 'qwen2.5-1.5b (android · 6-8GB)',
              tps: 14.2,
              p25: 12.9,
              p75: 15.6,
              ttft: 610,
              peakRam: 1850,
              samples: 12,
            },
          },
        ]}
      />,
    );

    expect(screen.getByText('qwen2.5-1.5b (android · 6-8GB)')).toBeInTheDocument();
    expect(screen.getByText('Median: 14.2 tok/s')).toBeInTheDocument();
    expect(screen.getByText('P25–P75: 12.9–15.6 tok/s')).toBeInTheDocument();
    expect(screen.getByText('Samples: 12')).toBeInTheDocument();
  });
});
