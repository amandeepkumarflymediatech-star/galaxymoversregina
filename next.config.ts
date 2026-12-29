import type { NextConfig } from 'next';
import redirectsData from './seo/redirects.json';

const CSP_HEADER = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://www.googletagmanager.com https://www.google-analytics.com https://challenges.cloudflare.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data: https://fonts.gstatic.com",
  "connect-src 'self' https://www.google-analytics.com https://region1.google-analytics.com https://analytics.google.com https://challenges.cloudflare.com",
  "worker-src 'self' blob: https://challenges.cloudflare.com",
  "child-src 'self' blob: https://challenges.cloudflare.com https://www.google.com https://maps.google.com",
  "frame-src 'self' https://challenges.cloudflare.com https://www.google.com https://maps.google.com",
].join('; ');

const nextConfig: NextConfig = {
  poweredByHeader: false,
  trailingSlash: true,
  serverExternalPackages: ['mysql2', 'nodemailer'],
  images: {
    unoptimized: true,
  },
  async headers() {
    return [
      {
        source: '/assets/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
      {
        source: '/:path*',
        headers: [
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=31536000; includeSubDomains',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'X-Frame-Options',
            value: 'SAMEORIGIN',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
          {
            key: 'Content-Security-Policy',
            value: CSP_HEADER,
          },
        ],
      },
    ];
  },
  async redirects() {
    return redirectsData.map((r) => ({
      source: r.source.endsWith('/') ? r.source : `${r.source}/`,
      destination: r.destination.endsWith('/') ? r.destination : `${r.destination}/`,
      permanent: Boolean(r.permanent),
    }));
  },
  async rewrites() {
    return [
      {
        source: '/api/quote-form.php',
        destination: '/api/quote/',
      },
      {
        source: '/api/quote-form.php/',
        destination: '/api/quote/',
      },
      {
        source: '/api/contact-form.php',
        destination: '/api/contact/',
      },
      {
        source: '/api/contact-form.php/',
        destination: '/api/contact/',
      },
    ];
  },
};

export default nextConfig;
