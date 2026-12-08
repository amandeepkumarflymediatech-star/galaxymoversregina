import fs from 'fs';
import path from 'path';
import type { RowDataPacket } from 'mysql2/promise';
import { listBlogPosts } from '@/lib/admin-repository';
import { getPool, isMySqlConfigured } from '@/lib/db';
import { getSiteGlobalsAsync } from '@/lib/global-settings';
import { getAllRoutes, getRuntimePageByRoute } from '@/lib/runtime-pages';

export interface SeoFilesConfig {
  robotsTxt: string;
  llmsMode: 'auto' | 'custom';
  llmsCustomTxt: string;
  llmsTagline: string;
  llmsOperatingHours: string;
  sitemapBaseUrl: string;
  sitemapExcludedRoutes: string[];
  updatedAt?: string;
}

interface SiteGlobalRow extends RowDataPacket {
  config_json: SeoFilesConfig | string;
}

const SEO_FILES_PATH = path.join(process.cwd(), 'content', 'seo-files.json');

export const DEFAULT_ROBOTS_TXT = `User-agent: *
Allow: /

# Private and Administrative Endpoints
Disallow: /admin/
Disallow: /api/
Disallow: /ajax/
Disallow: /config/
Disallow: /includes/

# Public Content
Allow: /blog/
Allow: /sitemap.xml
Allow: /robots.txt
Allow: /llms.txt

Sitemap: https://galaxymoversregina.ca/sitemap.xml`;

export const DEFAULT_SEO_FILES_CONFIG: SeoFilesConfig = {
  robotsTxt: DEFAULT_ROBOTS_TXT,
  llmsMode: 'auto',
  llmsCustomTxt: '',
  llmsTagline:
    'Professional Residential, Commercial, and Long-Distance Moving Services in Regina, Saskatchewan and surrounding areas.',
  llmsOperatingHours: 'Mon - Sun: 7:00 AM - 9:00 PM',
  sitemapBaseUrl: 'https://galaxymoversregina.ca',
  sitemapExcludedRoutes: [],
};

export async function getSeoFilesConfig(): Promise<SeoFilesConfig> {
  if (isMySqlConfigured()) {
    try {
      const pool = getPool();
      const [rows] = await pool.execute<SiteGlobalRow[]>(
        `SELECT config_json FROM site_globals WHERE config_key = 'seo_files' LIMIT 1`
      );
      if (rows.length > 0) {
        const raw = rows[0].config_json;
        const parsed = typeof raw === 'string' ? (JSON.parse(raw) as Partial<SeoFilesConfig>) : raw;
        return {
          ...DEFAULT_SEO_FILES_CONFIG,
          ...parsed,
          sitemapExcludedRoutes: Array.isArray(parsed.sitemapExcludedRoutes)
            ? parsed.sitemapExcludedRoutes
            : [],
        };
      }
    } catch (err) {
      console.warn('[MySQL] Falling back to local seo-files.json:', err instanceof Error ? err.message : err);
    }
  }

  if (fs.existsSync(SEO_FILES_PATH)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(SEO_FILES_PATH, 'utf8')) as Partial<SeoFilesConfig>;
      return {
        ...DEFAULT_SEO_FILES_CONFIG,
        ...parsed,
        sitemapExcludedRoutes: Array.isArray(parsed.sitemapExcludedRoutes)
          ? parsed.sitemapExcludedRoutes
          : [],
      };
    } catch {
      return DEFAULT_SEO_FILES_CONFIG;
    }
  }

  return DEFAULT_SEO_FILES_CONFIG;
}

export async function saveSeoFilesConfig(input: Partial<SeoFilesConfig>): Promise<SeoFilesConfig> {
  const current = await getSeoFilesConfig();
  const nextConfig: SeoFilesConfig = {
    robotsTxt: input.robotsTxt !== undefined ? input.robotsTxt : current.robotsTxt,
    llmsMode: input.llmsMode === 'custom' ? 'custom' : 'auto',
    llmsCustomTxt: input.llmsCustomTxt !== undefined ? input.llmsCustomTxt : current.llmsCustomTxt,
    llmsTagline: input.llmsTagline !== undefined ? input.llmsTagline : current.llmsTagline,
    llmsOperatingHours:
      input.llmsOperatingHours !== undefined ? input.llmsOperatingHours : current.llmsOperatingHours,
    sitemapBaseUrl: (input.sitemapBaseUrl || current.sitemapBaseUrl || 'https://galaxymoversregina.ca').replace(
      /\/+$/,
      ''
    ),
    sitemapExcludedRoutes: Array.isArray(input.sitemapExcludedRoutes)
      ? input.sitemapExcludedRoutes
      : current.sitemapExcludedRoutes,
    updatedAt: new Date().toISOString(),
  };

  if (isMySqlConfigured()) {
    const pool = getPool();
    await pool.execute(
      `INSERT INTO site_globals (config_key, config_json)
       VALUES ('seo_files', ?)
       ON DUPLICATE KEY UPDATE config_json = VALUES(config_json)`,
      [JSON.stringify(nextConfig)]
    );
  }

  fs.mkdirSync(path.dirname(SEO_FILES_PATH), { recursive: true });
  fs.writeFileSync(SEO_FILES_PATH, JSON.stringify(nextConfig, null, 2), 'utf8');
  return nextConfig;
}

function cleanPageLabel(title: string, route: string): string {
  const raw = (title || '')
    .split('|')[0]
    .replace(/\s*-\s*Galaxy Movers.*$/i, '')
    .trim();
  if (raw) return raw;
  return route
    .replace(/^\/+|\/+$/g, '')
    .replace(/-/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export async function generateDynamicLlmsTxt(configOverride?: SeoFilesConfig): Promise<string> {
  const config = configOverride || (await getSeoFilesConfig());
  if (config.llmsMode === 'custom' && config.llmsCustomTxt.trim()) {
    return config.llmsCustomTxt;
  }

  const [globals, allRoutes, blogs] = await Promise.all([
    getSiteGlobalsAsync(),
    getAllRoutes(),
    listBlogPosts(),
  ]);

  const base = (config.sitemapBaseUrl || globals.origin || 'https://galaxymoversregina.ca').replace(
    /\/+$/,
    ''
  );
  const excluded = new Set(config.sitemapExcludedRoutes || []);

  const services: Array<{ label: string; url: string; desc: string }> = [];
  const locations: Array<{ label: string; url: string }> = [];
  const quickLinks: Array<{ label: string; url: string }> = [];

  for (const r of allRoutes) {
    if (excluded.has(r.route)) continue;
    if (r.pageType === 'blog-category' || r.pageType === 'blog-post') continue;

    const page = await getRuntimePageByRoute(r.route);
    if (!page) continue;
    if ((page.metadata?.robots || '').toLowerCase().includes('noindex')) continue;

    const url = r.route === '/' ? `${base}/` : `${base}${r.route}/`;
    const label = cleanPageLabel(page.metadata?.title || '', r.route);
    const desc = (page.metadata?.description || '').trim();

    if (r.pageType === 'service') {
      services.push({ label, url, desc });
    } else if (r.pageType === 'location') {
      locations.push({ label, url });
    } else {
      quickLinks.push({ label: r.route === '/' ? 'Home' : label, url });
    }
  }

  const lines: string[] = [
    `# ${globals.brandName}`,
    `> ${config.llmsTagline}`,
    '',
    '## Business Details',
    `- Company Name: ${globals.brandName}`,
    `- Primary Phone: ${globals.topbar.phone}`,
    `- Email: ${globals.topbar.email}`,
    `- Address: ${globals.topbar.address}`,
    `- Operating Hours: ${config.llmsOperatingHours}`,
    `- Website: ${base}/`,
    '',
    `## Core Moving Services (${services.length} Services)`,
    ...services.map((s) => `- [${s.label}](${s.url})${s.desc ? `: ${s.desc}` : ''}`),
    '',
    `## Location Coverage (${locations.length} Service Areas in Saskatchewan)`,
    ...locations.map((l) => `- [${l.label}](${l.url})`),
    '',
    `## Recent Guides & Articles (${blogs.length} Articles)`,
    ...blogs
      .filter((b) => !excluded.has(b.route) && !(b.robots || '').toLowerCase().includes('noindex'))
      .map((b) => `- [${b.title}](${base}/${b.slug}/)${b.excerpt ? `: ${b.excerpt}` : ''}`),
    '',
    '## Quick Links & Policies',
    ...quickLinks.map((q) => `- ${q.label}: ${q.url}`),
    `- XML Sitemap: ${base}/sitemap.xml`,
    `- Robots Policy: ${base}/robots.txt`,
    '',
  ];

  return lines.join('\n');
}
