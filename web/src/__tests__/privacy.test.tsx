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
  });
});
