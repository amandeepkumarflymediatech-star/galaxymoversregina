import type { NextConfig } from 'next';
import redirectsData from './seo/redirects.json';

const nextConfig: NextConfig = {
  trailingSlash: true,
  images: {
    unoptimized: true,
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
