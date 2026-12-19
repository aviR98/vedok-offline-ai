import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import PrivacyPage, { dynamic, metadata } from '@/app/privacy/page';

describe('PrivacyPage', () => {
  it('exports static SSG directive and store metadata', () => {
    expect(dynamic).toBe('force-static');
    expect(metadata.title).toBe('Privacy Policy');
  });

  it('includes required store-compliance disclosures', () => {
    render(<PrivacyPage />);

    expect(
      screen.getByRole('heading', { name: /Vedok Offline AI Privacy Policy/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Zero Login Required/i)).toBeInTheDocument();
    expect(screen.getByText(/100% Local Chats/i)).toBeInTheDocument();
    expect(screen.getByText(/OS Backup Excluded/i)).toBeInTheDocument();
    expect(screen.getByText(/android:allowBackup="false"/i)).toBeInTheDocument();
    expect(screen.getByText(/NSURLIsExcludedFromBackupKey/i)).toBeInTheDocument();
    expect(screen.getByText(/Opt-In Anonymous Diagnostics/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Google Play Data Safety/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Apple App Store Privacy/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/device_ram_mb/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Diagnostics → Performance Data/i).length).toBeGreaterThanOrEqual(1);
    expect(
      screen.getAllByText(/App info and performance → Diagnostics/i).length,
    ).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Retention TTL:/i)).toBeInTheDocument();
    expect(screen.getByText(/Data controller:/i)).toBeInTheDocument();
    expect(screen.getByText(/COPPA/i)).toBeInTheDocument();
    expect(screen.getByText(/GDPR \/ CCPA/i)).toBeInTheDocument();
    expect(screen.getAllByText(/TLS 1\.2\+/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/first-party cross-origin Vedok API host/i)).toBeInTheDocument();
    expect(screen.queryByText(/memory roll-over/i)).not.toBeInTheDocument();
  });
});
