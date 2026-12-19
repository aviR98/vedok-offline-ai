import { ImageResponse } from 'next/og';

export const dynamic = 'force-static';
export const alt = 'Vedok — Private Offline Family AI';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        width: '100%',
        height: '100%',
        backgroundColor: '#0e1311',
        color: '#f2f5f2',
        padding: '72px',
        fontFamily: 'system-ui, sans-serif',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '18px' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: '56px',
            height: '56px',
            borderRadius: '14px',
            backgroundColor: '#0f6a4f',
            color: '#ffffff',
            fontSize: '30px',
            fontWeight: 700,
          }}
        >
          V
        </div>
        <span style={{ fontSize: '34px', fontWeight: 700, letterSpacing: '-0.02em' }}>
          Vedok Offline AI
        </span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
        <div
          style={{
            fontSize: '64px',
            fontWeight: 800,
            lineHeight: 1.08,
            letterSpacing: '-0.03em',
            maxWidth: '960px',
          }}
        >
          No login. No internet needed. Private AI for your family.
        </div>
        <div style={{ fontSize: '28px', color: '#42c298', fontWeight: 600 }}>
          On-Device LLMs · Read-Only Life Packs · Ed25519-Signed Catalogs
        </div>
      </div>

      <div style={{ display: 'flex', fontSize: '22px', color: '#aebcb2' }}>
        Zero trackers · Zero cookies · 100% local storage
      </div>
    </div>,
    size,
  );
}
