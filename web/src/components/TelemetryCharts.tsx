'use client';

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { TelemetryBucketSummary } from '@/lib/types';

interface TelemetryChartsProps {
  buckets: TelemetryBucketSummary[];
  tableId?: string;
}

interface ChartDatum {
  axisLabel: string;
  fullLabel: string;
  tps: number | null;
  p25: number | null;
  p75: number | null;
  ttft: number | null;
  peakRam: number | null;
  samples: number;
}

interface TooltipPayloadEntry {
  payload?: ChartDatum;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: TooltipPayloadEntry[];
  metric: 'tps' | 'ttft' | 'peakRam';
}

function shortModelId(modelId: string): string {
  return modelId.replace(/-instruct-q4_k_m$/i, '').replace(/-it-q4_k_m$/i, '');
}

function truncateAxisLabel(value: string, maxLen = 18): string {
  return value.length > maxLen ? `${value.slice(0, maxLen - 1)}…` : value;
}

export function ChartTooltip({ active, payload, metric }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0 || !payload[0]?.payload) {
    return null;
  }
  const datum = payload[0].payload;

  return (
    <div className="rounded-lg border border-border bg-surface px-3 py-2 text-xs shadow-md">
      <p className="font-semibold text-ink">{datum.fullLabel}</p>
      {metric === 'tps' && datum.tps !== null && (
        <>
          <p className="mt-1 font-mono text-primary">Median: {datum.tps} tok/s</p>
          {datum.p25 !== null && datum.p75 !== null && (
            <p className="font-mono text-ink-muted">
              P25–P75: {datum.p25}–{datum.p75} tok/s
            </p>
          )}
        </>
      )}
      {metric === 'ttft' && datum.ttft !== null && (
        <p className="mt-1 font-mono text-accent">Median TTFT: {datum.ttft} ms</p>
      )}
      {metric === 'peakRam' && datum.peakRam !== null && (
        <p className="mt-1 font-mono text-ink">Median Peak RAM: {datum.peakRam} MiB</p>
      )}
      <p className="mt-1 font-mono text-ink-muted">Samples: {datum.samples}</p>
    </div>
  );
}

export function TelemetryCharts({
  buckets,
  tableId = 'telemetry-summary-table',
}: TelemetryChartsProps) {
  const data: ChartDatum[] = buckets.map((bucket) => {
    const short = shortModelId(bucket.model_id);
    const fullLabel = `${short} (${bucket.platform} · ${bucket.ram_bucket})`;
    return {
      axisLabel: truncateAxisLabel(`${short} ${bucket.ram_bucket}`),
      fullLabel,
      tps: bucket.median_tokens_per_sec,
      p25: bucket.p25_tokens_per_sec,
      p75: bucket.p75_tokens_per_sec,
      ttft: bucket.median_ttft_ms,
      peakRam: bucket.median_peak_ram_mb,
      samples: bucket.sample_count,
    };
  });

  const tpsData = data.filter((item): item is ChartDatum & { tps: number } => item.tps !== null);
  const ttftData = data.filter((item): item is ChartDatum & { ttft: number } => item.ttft !== null);
  const ramData = data.filter(
    (item): item is ChartDatum & { peakRam: number } => item.peakRam !== null,
  );

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {tpsData.length > 0 && (
        <div className="rounded-xl border border-border bg-surface p-4">
          <h3 className="text-sm font-bold text-ink">Median Throughput (Tokens / sec)</h3>
          <p className="mt-0.5 text-xs text-ink-muted">
            Higher is faster. Hover or tap bars for P25–P75 range and sample count.
          </p>
          <div
            className="mt-4 h-72 w-full"
            role="img"
            aria-label="Bar chart of median tokens per second"
            aria-describedby={tableId}
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={tpsData} margin={{ top: 8, right: 12, left: 12, bottom: 32 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                <XAxis
                  dataKey="axisLabel"
                  tick={{ fontSize: 10, fill: 'var(--color-ink-muted)' }}
                  interval={0}
                  angle={-15}
                  textAnchor="end"
                  height={56}
                  tickFormatter={(val: string) => truncateAxisLabel(val, 18)}
                />
                <YAxis
                  width={52}
                  tick={{ fontSize: 11, fill: 'var(--color-ink-muted)' }}
                  label={{
                    value: 'tok/s',
                    angle: -90,
                    position: 'insideLeft',
                    style: { fontSize: 11, fill: 'var(--color-ink-muted)' },
                  }}
                />
                <Tooltip content={<ChartTooltip metric="tps" />} />
                <Bar
                  dataKey="tps"
                  name="Median tok/s"
                  fill="var(--color-primary)"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {ttftData.length > 0 && (
        <div className="rounded-xl border border-border bg-surface p-4">
          <h3 className="text-sm font-bold text-ink">Median Time to First Token (ms)</h3>
          <p className="mt-0.5 text-xs text-ink-muted">
            Lower means faster initial response. Hover or tap bars for sample count.
          </p>
          <div
            className="mt-4 h-72 w-full"
            role="img"
            aria-label="Bar chart of median time to first token"
            aria-describedby={tableId}
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={ttftData} margin={{ top: 8, right: 12, left: 12, bottom: 32 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                <XAxis
                  dataKey="axisLabel"
                  tick={{ fontSize: 10, fill: 'var(--color-ink-muted)' }}
                  interval={0}
                  angle={-15}
                  textAnchor="end"
                  height={56}
                  tickFormatter={(val: string) => truncateAxisLabel(val, 18)}
                />
                <YAxis
                  width={54}
                  tick={{ fontSize: 11, fill: 'var(--color-ink-muted)' }}
                  label={{
                    value: 'ms',
                    angle: -90,
                    position: 'insideLeft',
                    style: { fontSize: 11, fill: 'var(--color-ink-muted)' },
                  }}
                />
                <Tooltip content={<ChartTooltip metric="ttft" />} />
                <Bar
                  dataKey="ttft"
                  name="Median TTFT (ms)"
                  fill="var(--color-accent)"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {ramData.length > 0 && (
        <div className="rounded-xl border border-border bg-surface p-4 lg:col-span-2">
          <h3 className="text-sm font-bold text-ink">Median Peak RAM (MiB)</h3>
          <p className="mt-0.5 text-xs text-ink-muted">
            Observed process peak memory during on-device generation. Hover or tap bars for sample
            count.
          </p>
          <div
            className="mt-4 h-72 w-full"
            role="img"
            aria-label="Bar chart of median peak RAM in MiB"
            aria-describedby={tableId}
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={ramData} margin={{ top: 8, right: 12, left: 16, bottom: 32 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                <XAxis
                  dataKey="axisLabel"
                  tick={{ fontSize: 10, fill: 'var(--color-ink-muted)' }}
                  interval={0}
                  angle={-15}
                  textAnchor="end"
                  height={56}
                  tickFormatter={(val: string) => truncateAxisLabel(val, 22)}
                />
                <YAxis
                  width={56}
                  tick={{ fontSize: 11, fill: 'var(--color-ink-muted)' }}
                  label={{
                    value: 'MiB',
                    angle: -90,
                    position: 'insideLeft',
                    style: { fontSize: 11, fill: 'var(--color-ink-muted)' },
                  }}
                />
                <Tooltip content={<ChartTooltip metric="peakRam" />} />
                <Bar
                  dataKey="peakRam"
                  name="Median Peak RAM (MiB)"
                  fill="var(--color-dark-surface)"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
}
