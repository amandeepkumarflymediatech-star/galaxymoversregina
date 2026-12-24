import fs from 'fs';
import path from 'path';
import type { RowDataPacket } from 'mysql2/promise';
import type { Metadata } from 'next';
import type { MetadataRoute } from 'next';
import { getPool, isMySqlConfigured } from '@/lib/db';
import { getOrLoadCached, invalidateCacheKey, invalidateCachePrefix } from '@/lib/server-cache';
import seoManifest from '../../seo/seo-manifest.json';
import siteGlobalsData from '../../content/site-globals.json';

export interface RouteEntry {
  route: string;
  slug: string;
  pageType: string;
  runtimeFile: string;
}

export interface RuntimePage {
  route: string;
  slug: string;
  pageType: string;
  stylesheets: string[];
  inlineStyles: string[];
  metadata: {
    title?: string;
    description?: string;
    alternates?: { canonical?: string };
    robots?: string;
    openGraph?: {
      title?: string;
      description?: string;
      url?: string;
      siteName?: string;
      type?: string;
      images?: Array<{ url: string; width?: number; height?: number }>;
    };
    twitter?: {
      card?: string;
      title?: string;
      description?: string;
      images?: string[];
    };
  };
  jsonLd: Record<string, unknown>[];
  contentHtml: string;
}

interface SitePageRow extends RowDataPacket {
  route: string;
  slug: string;
  page_type: string;
  metadata_json: RuntimePage['metadata'] | string;
  json_ld_json: Record<string, unknown>[] | string;
  stylesheets_json: string[] | string;
  inline_styles_json: string[] | string;
  content_html: string;
  canonical: string | null;
  robots: string | null;
  sitemap_lastmod: string | null;
  sitemap_changefreq: string | null;
  sitemap_priority: string | number | null;
}

const RUNTIME_DIR = path.join(process.cwd(), 'content', 'runtime');

declare global {
  var __gmRuntimeVersion: number | undefined;
}

export function invalidateRuntimeCache(route?: string) {
  globalThis.__gmRuntimeVersion = (globalThis.__gmRuntimeVersion || 0) + 1;
  invalidateCacheKey('routes:all');
  if (route) {
    invalidateCacheKey(`page:${normalizeRoutePath(route)}`);
  } else {
    invalidateCachePrefix('page:');
  }
}

function parseJsonColumn<T>(val: T | string): T {
  if (typeof val === 'string') {
    return JSON.parse(val) as T;
  }
  return val;
}

export function getSiteGlobals() {
  return siteGlobalsData;
}

export function normalizeRoutePath(input: string): string {
  if (!input || input === '/') return '/';
  const [pathname, search] = input.split('?');
  let cleanPath = pathname.startsWith('/') ? pathname : `/${pathname}`;
  if (cleanPath !== '/' && cleanPath.endsWith('/')) {
    cleanPath = cleanPath.slice(0, -1);
  }
  return search ? `${cleanPath}?${search}` : cleanPath;
}

export async function getAllRoutes(): Promise<RouteEntry[]> {
  return getOrLoadCached('routes:all', async () => {
    if (isMySqlConfigured()) {
      try {
        const pool = getPool();
        const [rows] = await pool.query<SitePageRow[]>(
          'SELECT route, slug, page_type FROM site_pages ORDER BY route ASC'
        );
        if (rows.length > 0) {
          return rows.map((r) => ({
            route: r.route,
            slug: r.slug,
            pageType: r.page_type,
            runtimeFile: `${r.slug}.json`,
          }));
        }
      } catch (err) {
        console.warn('[MySQL] Falling back to local routes.json:', err instanceof Error ? err.message : err);
      }
    }

    const raw = fs.readFileSync(path.join(RUNTIME_DIR, 'routes.json'), 'utf8');
    return JSON.parse(raw) as RouteEntry[];
  });
}

export async function getRuntimePageByRoute(rawRoute: string): Promise<RuntimePage | null> {
  const norm = normalizeRoutePath(rawRoute);
  const page = await getOrLoadCached<RuntimePage | null>(`page:${norm}`, async () => {
    if (isMySqlConfigured()) {
      try {
        const pool = getPool();
        const [rows] = await pool.execute<SitePageRow[]>(
          `SELECT route, slug, page_type, metadata_json, json_ld_json,
                  stylesheets_json, inline_styles_json, content_html
           FROM site_pages
           WHERE route = ?
           LIMIT 1`,
          [norm]
        );
        if (rows.length > 0) {
          const row = rows[0];
          return {
            route: row.route,
            slug: row.slug,
            pageType: row.page_type,
            stylesheets: parseJsonColumn(row.stylesheets_json),
            inlineStyles: parseJsonColumn(row.inline_styles_json),
            metadata: parseJsonColumn(row.metadata_json),
            jsonLd: parseJsonColumn(row.json_ld_json),
            contentHtml: row.content_html,
          };
        }
      } catch (err) {
        console.warn(`[MySQL] Falling back to local JSON for ${norm}:`, err instanceof Error ? err.message : err);
      }
    }

    const routes = await getAllRoutes();
    const match = routes.find((r) => r.route === norm);
    if (!match) return null;

    const filePath = path.join(RUNTIME_DIR, match.runtimeFile);
    if (!fs.existsSync(filePath)) return null;
    return JSON.parse(fs.readFileSync(filePath, 'utf8')) as RuntimePage;
  });

  if (!page) return null;
  return {
    ...page,
    stylesheets: [...page.stylesheets],
    inlineStyles: [...page.inlineStyles],
    metadata: { ...page.metadata },
    jsonLd: [...page.jsonLd],
  };
}

type ChangeFreq = 'always' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'never';

function isNoIndexRobots(robotsVal: string | null | undefined): boolean {
  return (robotsVal || '').toLowerCase().includes('noindex');
}

export async function getSitemapEntries(): Promise<MetadataRoute.Sitemap> {
  if (isMySqlConfigured()) {
    try {
      const pool = getPool();
      const [rows] = await pool.query<SitePageRow[]>(
        `SELECT route, canonical, robots, metadata_json, page_type, sitemap_lastmod, sitemap_changefreq, sitemap_priority
         FROM site_pages
         WHERE page_type != 'blog-category'
         ORDER BY route ASC`
      );
      if (rows.length > 0) {
        return rows
          .filter((r) => {
            let metaRobots = r.robots || '';
            if (!metaRobots && r.metadata_json) {
              try {
                const parsed = parseJsonColumn<RuntimePage['metadata']>(r.metadata_json);
                metaRobots = parsed?.robots || '';
              } catch {}
            }
            return !isNoIndexRobots(metaRobots);
          })
          .map((r) => {
            const fallbackUrl =
              r.route === '/' ? 'https://galaxymoversregina.ca/' : `https://galaxymoversregina.ca${r.route}/`;
            const priority = r.sitemap_priority !== null ? Number(r.sitemap_priority) : 0.7;
            return {
              url: r.canonical || fallbackUrl,
              lastModified: r.sitemap_lastmod || undefined,
              changeFrequency: (r.sitemap_changefreq || 'weekly') as ChangeFreq,
              priority: Number.isFinite(priority) ? priority : 0.7,
            };
          });
      }
    } catch (err) {
      console.warn('[MySQL] Falling back to local seo-manifest.json for sitemap:', err instanceof Error ? err.message : err);
    }
  }

  const manifestByRoute = new Map(
    seoManifest.pages
      .filter((p) => p.pageType !== 'blog-category')
      .map((p) => [p.route, p])
  );

  const routes = await getAllRoutes();
  const entries: MetadataRoute.Sitemap = [];
  const seen = new Set<string>();

  for (const r of routes) {
    if (r.pageType === 'blog-category') continue;
    const page = await getRuntimePageByRoute(r.route);
    if (page && isNoIndexRobots(page.metadata?.robots)) {
      seen.add(r.route);
      continue;
    }

    const m = manifestByRoute.get(r.route);
    if (m) {
      seen.add(r.route);
      const priority = m.sitemap?.priority ? Number(m.sitemap.priority) : 0.7;
      entries.push({
        url: m.canonical || m.url,
        lastModified: m.sitemap?.lastmod || undefined,
        changeFrequency: (m.sitemap?.changefreq || 'weekly') as ChangeFreq,
        priority: Number.isFinite(priority) ? priority : 0.7,
      });
    } else if (page) {
      seen.add(r.route);
      const fallbackUrl =
        page.route === '/' ? 'https://galaxymoversregina.ca/' : `https://galaxymoversregina.ca${page.route}/`;
      entries.push({
        url: page.metadata?.alternates?.canonical || fallbackUrl,
        changeFrequency: 'weekly',
        priority: page.pageType === 'blog-post' ? 0.7 : 0.8,
      });
    }
  }

  for (const [route, m] of manifestByRoute.entries()) {
    if (seen.has(route)) continue;
    const priority = m.sitemap?.priority ? Number(m.sitemap.priority) : 0.7;
    entries.push({
      url: m.canonical || m.url,
      lastModified: m.sitemap?.lastmod || undefined,
      changeFrequency: (m.sitemap?.changefreq || 'weekly') as ChangeFreq,
      priority: Number.isFinite(priority) ? priority : 0.7,
    });
  }

  return entries;
}

export function buildNextMetadata(page: RuntimePage): Metadata {
  const m = page.metadata || {};
  const title = m.title || 'Galaxy Movers Regina';
  const description = m.description || '';
  const canonical = m.alternates?.canonical;

  return {
    title,
    description,
    alternates: canonical ? { canonical } : undefined,
    robots: m.robots || 'index, follow',
    openGraph: {
      title: m.openGraph?.title || title,
      description: m.openGraph?.description || description,
      url: m.openGraph?.url || canonical,
      siteName: m.openGraph?.siteName || 'Galaxy Movers Regina',
      type: m.openGraph?.type === 'article' ? 'article' : 'website',
      images: m.openGraph?.images?.length ? m.openGraph.images : undefined,
    },
    twitter: {
      card: 'summary_large_image',
      title: m.twitter?.title || title,
      description: m.twitter?.description || description,
      images: m.twitter?.images?.length ? m.twitter.images : undefined,
    },
  };
}
