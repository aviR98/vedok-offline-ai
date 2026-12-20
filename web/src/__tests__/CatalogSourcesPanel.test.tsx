import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CatalogSourcesPanel } from '@/components/CatalogSourcesPanel';
import { FALLBACK_MANIFEST } from '@/lib/fallbackData';
import type { SignedManifestResponse } from '@/lib/types';

const LIVE_MANIFEST: SignedManifestResponse = {
  ...FALLBACK_MANIFEST,
  signature: 'bW9jay1lZDI1NTE5LXNpZ25hdHVyZQ==',
};

describe('CatalogSourcesPanel', () => {
  it('displays per-model upstream URL, sha256, size, and key_id in read-only mode', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');

    render(<CatalogSourcesPanel manifest={LIVE_MANIFEST} source="live" error={null} />);

    expect(screen.getByTestId('catalog-sources-status')).toHaveTextContent('Live manifest sources');
    expect(screen.queryByTestId('catalog-sources-fallback')).not.toBeInTheDocument();

    const list = screen.getByTestId('catalog-sources-list');
    const firstModel = LIVE_MANIFEST.payload.models[0]!;
    const firstItem = within(list).getByTestId(`catalog-source-${firstModel.id}`);

    expect(firstItem).toHaveTextContent(firstModel.download_url);
    expect(firstItem).toHaveTextContent(firstModel.sha256);
    expect(firstItem).toHaveTextContent(firstModel.size_bytes.toLocaleString());
    expect(firstItem).toHaveTextContent(LIVE_MANIFEST.key_id);

    // Strictly read-only: no inputs, selects, buttons, or additional network calls.
    const panel = screen.getByTestId('catalog-sources-panel');
    expect(within(panel).queryAllByRole('button')).toHaveLength(0);
    expect(within(panel).queryAllByRole('textbox')).toHaveLength(0);
    expect(within(panel).queryAllByRole('combobox')).toHaveLength(0);
    expect(fetchSpy).not.toHaveBeenCalled();

    fetchSpy.mockRestore();
  });

  it('shows graceful offline fallback state when backend is unreachable', () => {
    render(
      <CatalogSourcesPanel
        manifest={FALLBACK_MANIFEST}
        source="fallback"
        error="Connection refused"
      />,
    );

    expect(screen.getByTestId('catalog-sources-status')).toHaveTextContent(
      'Offline fallback sources',
    );
    expect(screen.getByTestId('catalog-sources-fallback')).toHaveTextContent('Connection refused');
    expect(screen.getByTestId('catalog-sources-list')).toHaveTextContent(
      FALLBACK_MANIFEST.payload.models[0]!.download_url,
    );
  });

  it('shows loading state while manifest request is in flight', () => {
    render(<CatalogSourcesPanel manifest={FALLBACK_MANIFEST} source="loading" error={null} />);

    expect(screen.getByTestId('catalog-sources-status')).toHaveTextContent(
      'Loading catalog sources',
    );
  });
});
