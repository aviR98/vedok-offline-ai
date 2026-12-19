'use client';

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { TelemetryBucketSummary } from '@/lib/types';

interface TelemetryChartsProps {
  buckets: TelemetryBucketSummary[];
}

interface ChartDatum {
  label: string;
  tps: number;
  p25: number;
  p75: number;
  ttft: number;
  peakRam: number | null;
  samples: number;
}

function shortModelId(modelId: string): string {
  return modelId.replace(/-instruct-q4_k_m$/i, '').replace(/-it-q4_k_m$/i, '');
}

export function TelemetryCharts({ buckets }: TelemetryChartsProps) {
  const data: ChartDatum[] = buckets.map((bucket) => ({
    label: `${shortModelId(bucket.model_id)} (${bucket.platform} · ${bucket.ram_bucket})`,
    tps: bucket.median_tokens_per_sec,
    p25: bucket.p25_tokens_per_sec,
    p75: bucket.p75_tokens_per_sec,
    ttft: bucket.median_ttft_ms,
    peakRam: bucket.median_peak_ram_mb,
    samples: bucket.sample_count,
  }));

  const ramData = data.filter((item): item is ChartDatum & { peakRam: number } => item.peakRam !== null);

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="rounded-xl border border-border bg-surface p-4">
        <h3 className="text-sm font-bold text-ink">Median Throughput (Tokens / sec)</h3>
        <p className="mt-0.5 text-xs text-ink-muted">Higher is faster. Includes P25–P75 range.</p>
        <div className="mt-4 h-72 w-full" role="img" aria-label="Bar chart of median tokens per second">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 32 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: 'var(--color-ink-muted)' }}
                angle={-18}
                textAnchor="end"
                height={60}
              />
              <YAxis tick={{ fontSize: 11, fill: 'var(--color-ink-muted)' }} />
              <Tooltip />
              <Bar dataKey="tps" name="Median tok/s" fill="var(--color-primary)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-surface p-4">
        <h3 className="text-sm font-bold text-ink">Median Time to First Token (ms)</h3>
        <p className="mt-0.5 text-xs text-ink-muted">Lower means faster initial response.</p>
        <div className="mt-4 h-72 w-full" role="img" aria-label="Bar chart of median time to first token">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 32 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: 'var(--color-ink-muted)' }}
                angle={-18}
                textAnchor="end"
                height={60}
              />
              <YAxis tick={{ fontSize: 11, fill: 'var(--color-ink-muted)' }} />
              <Tooltip />
              <Bar dataKey="ttft" name="Median TTFT (ms)" fill="var(--color-accent)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {ramData.length > 0 && (
        <div className="rounded-xl border border-border bg-surface p-4 lg:col-span-2">
          <h3 className="text-sm font-bold text-ink">Median Peak RAM (MB)</h3>
          <p className="mt-0.5 text-xs text-ink-muted">
            Observed process peak memory during on-device generation.
          </p>
          <div className="mt-4 h-72 w-full" role="img" aria-label="Bar chart of median peak RAM in MB">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={ramData} margin={{ top: 8, right: 12, left: 0, bottom: 32 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: 'var(--color-ink-muted)' }}
                  angle={-18}
                  textAnchor="end"
                  height={60}
                />
                <YAxis tick={{ fontSize: 11, fill: 'var(--color-ink-muted)' }} />
                <Tooltip />
                <Bar dataKey="peakRam" name="Median Peak RAM (MB)" fill="var(--color-dark-surface)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
}
