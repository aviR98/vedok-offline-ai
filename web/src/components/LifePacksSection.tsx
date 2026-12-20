'use client';

import { useEffect, useState } from 'react';
import { BookOpen, CloudOff, Cross, GraduationCap, ShieldCheck, Wrench } from 'lucide-react';
import { fetchPacks } from '@/lib/api';
import { FALLBACK_PACKS } from '@/lib/fallbackData';
import { formatBytes } from '@/lib/ramGuard';
import type { SignedPacksResponse } from '@/lib/types';

const PACK_ICONS: Record<string, typeof Cross> = {
  emergency: Cross,
  education: GraduationCap,
  productivity: Wrench,
};

export function LifePacksSection() {
  const [packsEnvelope, setPacksEnvelope] = useState<SignedPacksResponse>(FALLBACK_PACKS);
  const [source, setSource] = useState<'loading' | 'live' | 'fallback'>('loading');

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function load() {
      const result = await fetchPacks({ signal: controller.signal });
      if (!active) return;
      setPacksEnvelope(result.data);
      setSource(result.source);
    }

    load().catch(() => {
      // Ignore aborts on unmount.
    });

    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  return (
    <div className="mx-auto max-w-6xl px-5 py-16 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <div className="flex items-center gap-2 text-sm font-semibold text-primary">
            <BookOpen className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            <span>Offline knowledge modules</span>
          </div>
          <h2
            id="packs-heading"
            className="mt-1 text-2xl font-semibold tracking-tight text-ink sm:text-3xl"
          >
            Offline Life Packs
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted sm:text-base">
            Compact, Ed25519-verified SQLite databases opened strictly read-only via{' '}
            <code className="rounded-md bg-surface px-1.5 py-0.5 font-mono text-xs text-ink">
              PRAGMA query_only = ON
            </code>{' '}
            so reference knowledge stays intact even during outages.
          </p>
        </div>

        <span
          className="inline-flex items-center gap-1.5 self-start rounded-full border border-border bg-surface px-3 py-1 text-xs font-normal text-ink-muted"
          role="status"
          aria-live="polite"
        >
          {source === 'live' ? (
            <>
              <ShieldCheck className="h-4 w-4 text-ok" strokeWidth={1.75} aria-hidden="true" />
              Live packs v{packsEnvelope.payload.packs_version}
            </>
          ) : source === 'loading' ? (
            <>
              <span
                className="h-2 w-2 animate-pulse rounded-full bg-ink-muted"
                aria-hidden="true"
              />
              Checking packs&hellip;
            </>
          ) : (
            <>
              <CloudOff className="h-4 w-4 text-warn" strokeWidth={1.75} aria-hidden="true" />
              Static snapshot (unverified offline)
            </>
          )}
        </span>
      </div>

      <div className="mt-8 grid gap-px overflow-hidden rounded-xl border border-border bg-border md:grid-cols-3">
        {packsEnvelope.payload.packs.map((pack) => {
          const Icon = PACK_ICONS[pack.category] ?? BookOpen;
          return (
            <article
              key={pack.id}
              data-testid={`pack-card-${pack.id}`}
              className="flex flex-col justify-between bg-surface p-6"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <Icon className="h-5 w-5 text-primary" strokeWidth={1.75} aria-hidden="true" />
                  <span className="rounded-lg bg-sunken px-2.5 py-0.5 text-xs font-normal capitalize text-ink-muted">
                    {pack.category}
                  </span>
                </div>
                <h3 className="mt-4 text-lg font-semibold text-ink">{pack.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-muted">{pack.summary}</p>
              </div>
              <div className="mt-5 flex items-center justify-between border-t border-border pt-3 font-mono text-xs text-ink-muted">
                <span>{formatBytes(pack.size_bytes)}</span>
                <span>{pack.license}</span>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
