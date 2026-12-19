import type { NextConfig } from 'next';

const isProd = process.env.NODE_ENV === 'production';
const allowInsecureLocalApi = process.env.NEXT_PUBLIC_ALLOW_INSECURE_LOCAL_API === 'true';

function isLoopbackHost(hostname: string): boolean {
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]';
}

function resolveApiOrigin(rawUrl: string | undefined): string {
  const trimmed = (rawUrl || '').trim();

  if (isProd) {
    if (!trimmed) {
      throw new Error(
        'NEXT_PUBLIC_API_BASE_URL must be set to an https:// URL in production builds (set NEXT_PUBLIC_ALLOW_INSECURE_LOCAL_API=true only for local loopback E2E).',
      );
    }
    let parsed: URL;
    try {
      parsed = new URL(trimmed);
    } catch {
      throw new Error(`Invalid NEXT_PUBLIC_API_BASE_URL in production: "${trimmed}".`);
    }
    if (parsed.protocol === 'https:') {
      return parsed.origin;
    }
    if (parsed.protocol === 'http:' && allowInsecureLocalApi && isLoopbackHost(parsed.hostname)) {
      return parsed.origin;
    }
    throw new Error(
      `NEXT_PUBLIC_API_BASE_URL must use https:// in production builds (got "${parsed.protocol}//${parsed.host}").`,
    );
  }

  const candidate = trimmed || 'http://localhost:8000';
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.origin;
    }
  } catch {
    // Fall back to local API origin in non-production environments if env value is malformed.
  }
  return 'http://localhost:8000';
}

const apiOrigin = resolveApiOrigin(process.env.NEXT_PUBLIC_API_BASE_URL);
const isDev = !isProd;

// Static SSG pages require 'unsafe-inline' for Next.js RSC bootstrap unless nonce middleware is enabled.
const scriptSrc = isDev
  ? "script-src 'self' 'unsafe-inline' 'unsafe-eval'"
  : "script-src 'self' 'unsafe-inline'";

const cspDirectives = [
  "default-src 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "img-src 'self' data:",
  "font-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  scriptSrc,
  `connect-src 'self' ${apiOrigin}`,
];
if (isProd && !allowInsecureLocalApi) {
  cspDirectives.push('upgrade-insecure-requests');
}
const contentSecurityPolicy = cspDirectives.join('; ');

// Exact Permissions-Policy parity with backend/vercel.json (backend/app/middleware.py should match).
const PERMISSIONS_POLICY = 'camera=(), microphone=(), geolocation=(), browsing-topics=()';

const securityHeaders = [
  { key: 'Content-Security-Policy', value: contentSecurityPolicy },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'no-referrer' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  { key: 'X-Permitted-Cross-Domain-Policies', value: 'none' },
  { key: 'Permissions-Policy', value: PERMISSIONS_POLICY },
  ...(isProd && !allowInsecureLocalApi
    ? [
        {
          key: 'Strict-Transport-Security',
          value: 'max-age=63072000; includeSubDomains; preload',
        },
      ]
    : []),
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: '/:path*',
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
