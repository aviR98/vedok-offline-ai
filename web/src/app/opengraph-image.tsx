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
        backgroundColor: '#F6F5F1',
        color: '#1C1B18',
        padding: '72px',
        fontFamily: 'system-ui, sans-serif',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: '52px',
            height: '52px',
            borderRadius: '12px',
            backgroundColor: '#1D6A4F',
            color: '#FFFFFF',
            fontSize: '28px',
            fontWeight: 600,
          }}
        >
          V
        </div>
        <span style={{ fontSize: '34px', fontWeight: 600, letterSpacing: '-0.02em' }}>
          Vedok Offline AI
        </span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
        <div
          style={{
            fontSize: '60px',
            fontWeight: 600,
            lineHeight: 1.1,
            letterSpacing: '-0.02em',
            maxWidth: '960px',
          }}
        >
          No login. No internet needed. Private AI for your family.
        </div>
        <div style={{ fontSize: '28px', color: '#1D6A4F', fontWeight: 600 }}>
          On-Device LLMs · Read-Only Life Packs · Ed25519-Signed Catalogs
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          paddingTop: '20px',
          borderTop: '1px solid #E4E1D9',
          fontSize: '22px',
          color: '#6B6860',
        }}
      >
        Zero trackers · Zero cookies · 100% local storage
      </div>
    </div>,
    size,
  );
}
