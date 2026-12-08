import type { MetadataRoute } from 'next';
import { getSitemapEntries } from '@/lib/runtime-pages';
import { getSeoFilesConfig } from '@/lib/seo-files';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [entries, config] = await Promise.all([getSitemapEntries(), getSeoFilesConfig()]);
  const excluded = new Set(config.sitemapExcludedRoutes || []);
  const baseUrl = (config.sitemapBaseUrl || 'https://galaxymoversregina.ca').replace(/\/+$/, '');

  return entries
    .filter((entry) => {
      try {
        const u = new URL(entry.url);
        let route = u.pathname;
        if (route !== '/' && route.endsWith('/')) route = route.slice(0, -1);
        return !excluded.has(route);
      } catch {
        return true;
      }
    })
    .map((entry) => {
      if (baseUrl === 'https://galaxymoversregina.ca') return entry;
      return {
        ...entry,
        url: entry.url.replace(/^https:\/\/galaxymoversregina\.ca/, baseUrl),
      };
    });
}
