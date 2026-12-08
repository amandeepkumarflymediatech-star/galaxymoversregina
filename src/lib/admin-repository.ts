import fs from 'fs';
import path from 'path';
import type { RowDataPacket } from 'mysql2/promise';
import {
  buildBlogPostHtml,
  DEFAULT_BLOG_STYLESHEETS,
  extractBlogFieldsFromHtml,
  slugifyBlogTitle,
  type BlogPostFields,
} from '@/lib/blog-builder';
import { getBlogViewCounts } from '@/lib/blog-views';
import { getPool, isMySqlConfigured } from '@/lib/db';
import {
  getAllRoutes,
  getRuntimePageByRoute,
  invalidateRuntimeCache,
  type RouteEntry,
  type RuntimePage,
} from '@/lib/runtime-pages';

const RUNTIME_DIR = path.join(process.cwd(), 'content', 'runtime');
const ROUTES_PATH = path.join(RUNTIME_DIR, 'routes.json');

export interface AdminPageSummary {
  route: string;
  slug: string;
  pageType: string;
  title: string;
  metaDescription: string;
  canonical: string;
  robots: string;
  ogImage: string;
  jsonLdCount: number;
}

export interface AdminBlogListItem extends BlogPostFields {
  route: string;
  metaTitle: string;
  metaDescription: string;
  canonical: string;
  ogImage: string;
  robots: string;
  jsonLd: Record<string, unknown>[];
  views: number;
}

export interface LeadSubmissionRow extends RowDataPacket {
  id: number;
  form_type: 'quote' | 'contact';
  full_name: string;
  email: string | null;
  phone: string | null;
  subject: string | null;
  service_name: string | null;
  move_type: string | null;
  pickup_address: string | null;
  dropoff_address: string | null;
  moving_date: string | null;
  comments: string | null;
  email_sent: number;
  email_status: string | null;
  status: 'new' | 'contacted' | 'booked' | 'archived';
  created_at: string;
}

function updateLocalRoutesManifest(updater: (routes: RouteEntry[]) => RouteEntry[]) {
  if (!fs.existsSync(ROUTES_PATH)) return;
  const current = JSON.parse(fs.readFileSync(ROUTES_PATH, 'utf8')) as RouteEntry[];
  const next = updater(current);
  fs.writeFileSync(ROUTES_PATH, JSON.stringify(next, null, 2), 'utf8');
}

function writeLocalRuntimeFile(page: RuntimePage) {
  fs.mkdirSync(RUNTIME_DIR, { recursive: true });
  fs.writeFileSync(path.join(RUNTIME_DIR, `${page.slug}.json`), JSON.stringify(page, null, 2), 'utf8');
  updateLocalRoutesManifest((routes) => {
    const idx = routes.findIndex((r) => r.route === page.route);
    const entry: RouteEntry = {
      route: page.route,
      slug: page.slug,
      pageType: page.pageType,
      runtimeFile: `${page.slug}.json`,
    };
    if (idx === -1) return [...routes, entry];
    const copy = [...routes];
    copy[idx] = entry;
    return copy;
  });
}

export async function listAllPagesSummary(): Promise<AdminPageSummary[]> {
  if (isMySqlConfigured()) {
    try {
      const pool = getPool();
      const [rows] = await pool.query<RowDataPacket[]>(
        `SELECT route, slug, page_type, metadata_json, json_ld_json
         FROM site_pages
         WHERE page_type != 'blog-category'
         ORDER BY route ASC`
      );
      if (rows.length > 0) {
        return rows.map((row) => {
          const meta =
            typeof row.metadata_json === 'string'
              ? (JSON.parse(row.metadata_json) as RuntimePage['metadata'])
              : (row.metadata_json as RuntimePage['metadata']);
          const jsonLd =
            typeof row.json_ld_json === 'string'
              ? (JSON.parse(row.json_ld_json) as unknown[])
              : (row.json_ld_json as unknown[]);
          return {
            route: row.route as string,
            slug: row.slug as string,
            pageType: row.page_type as string,
            title: meta?.title || '',
            metaDescription: meta?.description || '',
            canonical: meta?.alternates?.canonical || '',
            robots: meta?.robots || 'index, follow',
            ogImage: meta?.openGraph?.images?.[0]?.url || '',
            jsonLdCount: Array.isArray(jsonLd) ? jsonLd.length : 0,
          };
        });
      }
    } catch (err) {
      console.warn('[MySQL] Falling back to JSON listAllPagesSummary:', err instanceof Error ? err.message : err);
    }
  }

  const routes = await getAllRoutes();
  const nonCategoryRoutes = routes.filter((r) => r.pageType !== 'blog-category');
  const results: AdminPageSummary[] = [];

  for (const r of nonCategoryRoutes) {
    const page = await getRuntimePageByRoute(r.route);
    if (!page) continue;
    results.push({
      route: page.route,
      slug: page.slug,
      pageType: page.pageType,
      title: page.metadata?.title || '',
      metaDescription: page.metadata?.description || '',
      canonical: page.metadata?.alternates?.canonical || '',
      robots: page.metadata?.robots || 'index, follow',
      ogImage: page.metadata?.openGraph?.images?.[0]?.url || '',
      jsonLdCount: Array.isArray(page.jsonLd) ? page.jsonLd.length : 0,
    });
  }

  return results;
}

export interface SeoUpdateInput {
  title: string;
  metaDescription: string;
  canonical: string;
  robots: string;
  ogTitle?: string;
  ogDescription?: string;
  ogImage?: string;
  ogType?: string;
  twitterCard?: string;
  twitterTitle?: string;
  twitterDescription?: string;
  twitterImage?: string;
  jsonLd?: Record<string, unknown>[];
}

export async function updatePageSeo(route: string, seo: SeoUpdateInput): Promise<RuntimePage | null> {
  const existing = await getRuntimePageByRoute(route);
  if (!existing) return null;

  const updatedMetadata: RuntimePage['metadata'] = {
    ...existing.metadata,
    title: seo.title,
    description: seo.metaDescription,
    alternates: { canonical: seo.canonical || existing.metadata?.alternates?.canonical },
    robots: seo.robots || 'index, follow',
    openGraph: {
      ...existing.metadata?.openGraph,
      title: seo.ogTitle || seo.title,
      description: seo.ogDescription || seo.metaDescription,
      url: seo.canonical || existing.metadata?.openGraph?.url,
      siteName: existing.metadata?.openGraph?.siteName || 'Galaxy Movers Regina',
      type: seo.ogType || existing.metadata?.openGraph?.type || 'website',
      images: seo.ogImage
        ? [{ url: seo.ogImage, width: 1200, height: 630 }]
        : existing.metadata?.openGraph?.images || [],
    },
    twitter: {
      ...existing.metadata?.twitter,
      card: seo.twitterCard || existing.metadata?.twitter?.card || 'summary_large_image',
      title: seo.twitterTitle || seo.title,
      description: seo.twitterDescription || seo.metaDescription,
      images: seo.twitterImage
        ? [seo.twitterImage]
        : seo.ogImage
        ? [seo.ogImage]
        : existing.metadata?.twitter?.images || [],
    },
  };

  const updatedJsonLd = Array.isArray(seo.jsonLd) ? seo.jsonLd : existing.jsonLd;

  const updatedPage: RuntimePage = {
    ...existing,
    metadata: updatedMetadata,
    jsonLd: updatedJsonLd,
  };

  if (isMySqlConfigured()) {
    const pool = getPool();
    await pool.execute(
      `UPDATE site_pages
       SET title = ?, meta_description = ?, canonical = ?, robots = ?,
           metadata_json = ?, json_ld_json = ?
       WHERE route = ?`,
      [
        updatedMetadata.title || null,
        updatedMetadata.description || null,
        updatedMetadata.alternates?.canonical || null,
        updatedMetadata.robots || null,
        JSON.stringify(updatedMetadata),
        JSON.stringify(updatedJsonLd),
        existing.route,
      ]
    );
  }

  writeLocalRuntimeFile(updatedPage);
  invalidateRuntimeCache(existing.route);
  return updatedPage;
}

export async function listBlogPosts(): Promise<AdminBlogListItem[]> {
  const [routes, viewCounts] = await Promise.all([getAllRoutes(), getBlogViewCounts()]);
  const blogRoutes = routes.filter((r) => r.pageType === 'blog-post');
  const posts: AdminBlogListItem[] = [];

  for (const r of blogRoutes) {
    const page = await getRuntimePageByRoute(r.route);
    if (!page) continue;
    const fields = extractBlogFieldsFromHtml(
      page.slug,
      page.contentHtml,
      page.metadata?.title || '',
      page.metadata?.description || ''
    );
    posts.push({
      ...fields,
      route: page.route,
      metaTitle: page.metadata?.title || fields.title,
      metaDescription: page.metadata?.description || fields.excerpt,
      canonical: page.metadata?.alternates?.canonical || `https://galaxymoversregina.ca/${page.slug}/`,
      ogImage: page.metadata?.openGraph?.images?.[0]?.url || '',
      robots: page.metadata?.robots || 'index, follow',
      jsonLd: page.jsonLd || [],
      views: viewCounts[page.slug] || 0,
    });
  }

  return posts.sort((a, b) => {
    const da = Date.parse(a.publishedDate) || 0;
    const db = Date.parse(b.publishedDate) || 0;
    return db - da;
  });
}

export async function getBlogPostBySlug(slug: string): Promise<AdminBlogListItem | null> {
  const route = slug.startsWith('/') ? slug : `/${slug}`;
  const [page, viewCounts] = await Promise.all([getRuntimePageByRoute(route), getBlogViewCounts()]);
  if (!page || page.pageType !== 'blog-post') return null;

  const fields = extractBlogFieldsFromHtml(
    page.slug,
    page.contentHtml,
    page.metadata?.title || '',
    page.metadata?.description || ''
  );

  return {
    ...fields,
    route: page.route,
    metaTitle: page.metadata?.title || fields.title,
    metaDescription: page.metadata?.description || fields.excerpt,
    canonical: page.metadata?.alternates?.canonical || `https://galaxymoversregina.ca/${page.slug}/`,
    ogImage: page.metadata?.openGraph?.images?.[0]?.url || '',
    robots: page.metadata?.robots || 'index, follow',
    jsonLd: page.jsonLd || [],
    views: viewCounts[page.slug] || 0,
  };
}

export interface UpsertBlogInput {
  slug?: string;
  originalSlug?: string;
  title: string;
  category: string;
  author: string;
  publishedDate: string;
  readTime: string;
  featuredImage: string;
  excerpt: string;
  bodyHtml: string;
  metaTitle?: string;
  metaDescription?: string;
  canonical?: string;
  ogImage?: string;
  robots?: string;
  jsonLd?: Record<string, unknown>[];
}

export async function upsertBlogPost(input: UpsertBlogInput): Promise<RuntimePage> {
  const cleanSlug = slugifyBlogTitle(input.slug || input.title);
  if (!cleanSlug) {
    throw new Error('A valid blog title or slug is required.');
  }

  const route = `/${cleanSlug}`;
  const canonical =
    (input.canonical || '').trim() || `https://galaxymoversregina.ca/${cleanSlug}/`;
  const metaTitle = (input.metaTitle || '').trim() || `${input.title} | Galaxy Movers Regina`;
  const metaDescription = (input.metaDescription || '').trim() || input.excerpt;
  const ogImage =
    (input.ogImage || '').trim() ||
    (input.featuredImage?.startsWith('http')
      ? input.featuredImage
      : input.featuredImage
      ? `https://galaxymoversregina.ca${input.featuredImage}`
      : 'https://galaxymoversregina.ca/assets/images/social-share.png');

  const contentHtml = buildBlogPostHtml({
    slug: cleanSlug,
    title: input.title,
    category: input.category || 'Moving Tips',
    author: input.author || 'Galaxy Movers Regina Team',
    publishedDate:
      input.publishedDate ||
      new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }),
    readTime: input.readTime || '4 min read',
    featuredImage: input.featuredImage || '/assets/images/social-share.png',
    excerpt: input.excerpt || '',
    bodyHtml: input.bodyHtml || '',
  });

  const parsedDate = Date.parse(input.publishedDate);
  const isoDate = Number.isNaN(parsedDate)
    ? new Date().toISOString().slice(0, 10)
    : new Date(parsedDate).toISOString().slice(0, 10);

  const defaultJsonLd: Record<string, unknown>[] = [
    {
      '@context': 'https://schema.org',
      '@type': 'BlogPosting',
      headline: input.title,
      description: metaDescription,
      image: ogImage,
      author: {
        '@type': 'Organization',
        name: input.author || 'Galaxy Movers Regina',
      },
      publisher: {
        '@type': 'Organization',
        name: 'Galaxy Movers Regina',
        logo: {
          '@type': 'ImageObject',
          url: 'https://galaxymoversregina.ca/assets/images/common/galaxy-movers-regina-logo.png',
        },
      },
      mainEntityOfPage: {
        '@type': 'WebPage',
        '@id': canonical,
      },
      datePublished: isoDate,
    },
  ];

  const jsonLd = Array.isArray(input.jsonLd) && input.jsonLd.length > 0 ? input.jsonLd : defaultJsonLd;

  const existing = await getRuntimePageByRoute(route);
  const page: RuntimePage = {
    route,
    slug: cleanSlug,
    pageType: 'blog-post',
    stylesheets: existing?.stylesheets?.length ? existing.stylesheets : DEFAULT_BLOG_STYLESHEETS,
    inlineStyles: existing?.inlineStyles || [],
    metadata: {
      title: metaTitle,
      description: metaDescription,
      alternates: { canonical },
      robots: input.robots || 'index, follow',
      openGraph: {
        title: metaTitle,
        description: metaDescription,
        url: canonical,
        siteName: 'Galaxy Movers Regina',
        type: 'article',
        images: ogImage ? [{ url: ogImage, width: 1200, height: 630 }] : [],
      },
      twitter: {
        card: 'summary_large_image',
        title: metaTitle,
        description: metaDescription,
        images: ogImage ? [ogImage] : [],
      },
    },
    jsonLd,
    contentHtml,
  };

  if (input.originalSlug && input.originalSlug !== cleanSlug) {
    await deleteBlogPost(input.originalSlug);
  }

  if (isMySqlConfigured()) {
    const pool = getPool();
    await pool.execute(
      `INSERT INTO site_pages (
        route, slug, page_type, title, meta_description, canonical, robots,
        metadata_json, json_ld_json, stylesheets_json, inline_styles_json,
        content_html, markdown, sitemap_lastmod, sitemap_changefreq, sitemap_priority
      ) VALUES (?, ?, 'blog-post', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'weekly', 0.70)
      ON DUPLICATE KEY UPDATE
        slug = VALUES(slug),
        page_type = VALUES(page_type),
        title = VALUES(title),
        meta_description = VALUES(meta_description),
        canonical = VALUES(canonical),
        robots = VALUES(robots),
        metadata_json = VALUES(metadata_json),
        json_ld_json = VALUES(json_ld_json),
        stylesheets_json = VALUES(stylesheets_json),
        inline_styles_json = VALUES(inline_styles_json),
        content_html = VALUES(content_html),
        markdown = VALUES(markdown),
        sitemap_lastmod = VALUES(sitemap_lastmod)`,
      [
        page.route,
        page.slug,
        metaTitle,
        metaDescription,
        canonical,
        page.metadata.robots || 'index, follow',
        JSON.stringify(page.metadata),
        JSON.stringify(page.jsonLd),
        JSON.stringify(page.stylesheets),
        JSON.stringify(page.inlineStyles),
        page.contentHtml,
        input.bodyHtml || '',
        isoDate,
      ]
    );
  }

  writeLocalRuntimeFile(page);
  invalidateRuntimeCache(page.route);
  return page;
}

export async function deleteBlogPost(slug: string): Promise<boolean> {
  const cleanSlug = slug.replace(/^\/+|\/+$/g, '');
  const route = `/${cleanSlug}`;

  if (isMySqlConfigured()) {
    const pool = getPool();
    await pool.execute(`DELETE FROM site_pages WHERE route = ? AND page_type = 'blog-post'`, [route]);
  }

  const filePath = path.join(RUNTIME_DIR, `${cleanSlug}.json`);
  if (fs.existsSync(filePath)) {
    fs.rmSync(filePath, { force: true });
  }
  updateLocalRoutesManifest((routes) => routes.filter((r) => r.route !== route));
  invalidateRuntimeCache(route);
  return true;
}

export async function listLeads(limit = 100): Promise<{ mysqlConfigured: boolean; leads: LeadSubmissionRow[] }> {
  if (!isMySqlConfigured()) {
    return { mysqlConfigured: false, leads: [] };
  }
  const pool = getPool();
  const safeLimit = Math.min(Math.max(1, Number(limit) || 100), 500);
  try {
    const [rows] = await pool.query<LeadSubmissionRow[]>(
      `SELECT id, form_type, full_name, email, phone, subject, service_name, move_type,
              pickup_address, dropoff_address, moving_date, comments, email_sent,
              email_status, status, created_at
       FROM lead_submissions
       ORDER BY created_at DESC
       LIMIT ${safeLimit}`
    );
    return { mysqlConfigured: true, leads: rows };
  } catch {
    return { mysqlConfigured: true, leads: [] };
  }
}

export async function updateLeadStatus(
  id: number,
  status: 'new' | 'contacted' | 'booked' | 'archived'
): Promise<void> {
  if (!isMySqlConfigured()) return;
  const pool = getPool();
  await pool.execute('UPDATE lead_submissions SET status = ? WHERE id = ?', [status, id]);
}

export interface UpsertDynamicPageInput {
  route: string;
  originalRoute?: string;
  pageType: string;
  title: string;
  metaDescription: string;
  canonical?: string;
  robots?: string;
  ogTitle?: string;
  ogDescription?: string;
  ogImage?: string;
  ogType?: string;
  twitterCard?: string;
  twitterTitle?: string;
  twitterDescription?: string;
  twitterImage?: string;
  stylesheets?: string[];
  inlineStyles?: string[];
  jsonLd?: Record<string, unknown>[];
  contentHtml: string;
}

const DEFAULT_PAGE_STYLESHEETS = [
  '/assets/css/style.css?v=2.5',
  '/assets/css/header.css?v=2.5',
  '/assets/css/footer.css?v=2.5',
  '/assets/css/home.css?v=2.5',
  '/assets/css/content-pages.css?v=2.5',
  '/assets/css/service-page.css?v=2.5',
  '/assets/css/responsive.css?v=2.5',
];

function routeToSafeSlug(route: string): string {
  if (route === '/') return 'index';
  return route
    .replace(/^\/+|\/+$/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9/-]+/g, '-')
    .replace(/\//g, '__')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

export async function getFullPageForEdit(route: string): Promise<RuntimePage | null> {
  return getRuntimePageByRoute(route);
}

export async function upsertDynamicPage(input: UpsertDynamicPageInput): Promise<RuntimePage> {
  const cleanRoute =
    input.route === '/'
      ? '/'
      : '/' +
        input.route
          .replace(/^\/+|\/+$/g, '')
          .toLowerCase()
          .replace(/[^a-z0-9/-]+/g, '-')
          .replace(/-+/g, '-');

  if (!cleanRoute || cleanRoute === '//') {
    throw new Error('A valid route path is required.');
  }

  const slug = routeToSafeSlug(cleanRoute);
  const existing = await getRuntimePageByRoute(cleanRoute);
  const canonical =
    (input.canonical || '').trim() ||
    (cleanRoute === '/' ? 'https://galaxymoversregina.ca/' : `https://galaxymoversregina.ca${cleanRoute}/`);
  const ogImage =
    (input.ogImage || '').trim() ||
    existing?.metadata?.openGraph?.images?.[0]?.url ||
    'https://galaxymoversregina.ca/assets/images/social-share.png';

  const page: RuntimePage = {
    route: cleanRoute,
    slug,
    pageType: input.pageType || existing?.pageType || 'service',
    stylesheets:
      Array.isArray(input.stylesheets) && input.stylesheets.length > 0
        ? input.stylesheets
        : existing?.stylesheets?.length
        ? existing.stylesheets
        : DEFAULT_PAGE_STYLESHEETS,
    inlineStyles:
      Array.isArray(input.inlineStyles) ? input.inlineStyles : existing?.inlineStyles || [],
    metadata: {
      title: input.title || existing?.metadata?.title || 'Galaxy Movers Regina',
      description: input.metaDescription ?? existing?.metadata?.description ?? '',
      alternates: { canonical },
      robots: input.robots || existing?.metadata?.robots || 'index, follow',
      openGraph: {
        title: input.ogTitle || input.title || existing?.metadata?.openGraph?.title || 'Galaxy Movers Regina',
        description:
          input.ogDescription ??
          input.metaDescription ??
          existing?.metadata?.openGraph?.description ??
          '',
        url: canonical,
        siteName: 'Galaxy Movers Regina',
        type: input.ogType || (input.pageType === 'blog-post' ? 'article' : 'website'),
        images: ogImage ? [{ url: ogImage, width: 1200, height: 630 }] : [],
      },
      twitter: {
        card: input.twitterCard || 'summary_large_image',
        title: input.twitterTitle || input.title || existing?.metadata?.twitter?.title || 'Galaxy Movers Regina',
        description:
          input.twitterDescription ??
          input.metaDescription ??
          existing?.metadata?.twitter?.description ??
          '',
        images: input.twitterImage ? [input.twitterImage] : ogImage ? [ogImage] : [],
      },
    },
    jsonLd: Array.isArray(input.jsonLd) ? input.jsonLd : existing?.jsonLd || [],
    contentHtml: input.contentHtml || '',
  };

  if (input.originalRoute && input.originalRoute !== cleanRoute && input.originalRoute !== '/') {
    await deleteDynamicPage(input.originalRoute);
  }

  if (isMySqlConfigured()) {
    const pool = getPool();
    await pool.execute(
      `INSERT INTO site_pages (
        route, slug, page_type, title, meta_description, canonical, robots,
        metadata_json, json_ld_json, stylesheets_json, inline_styles_json,
        content_html, sitemap_lastmod, sitemap_changefreq, sitemap_priority
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'weekly', 0.80)
      ON DUPLICATE KEY UPDATE
        slug = VALUES(slug),
        page_type = VALUES(page_type),
        title = VALUES(title),
        meta_description = VALUES(meta_description),
        canonical = VALUES(canonical),
        robots = VALUES(robots),
        metadata_json = VALUES(metadata_json),
        json_ld_json = VALUES(json_ld_json),
        stylesheets_json = VALUES(stylesheets_json),
        inline_styles_json = VALUES(inline_styles_json),
        content_html = VALUES(content_html),
        sitemap_lastmod = VALUES(sitemap_lastmod)`,
      [
        page.route,
        page.slug,
        page.pageType,
        page.metadata.title || null,
        page.metadata.description || null,
        canonical,
        page.metadata.robots || 'index, follow',
        JSON.stringify(page.metadata),
        JSON.stringify(page.jsonLd),
        JSON.stringify(page.stylesheets),
        JSON.stringify(page.inlineStyles),
        page.contentHtml,
        new Date().toISOString().slice(0, 10),
      ]
    );
  }

  writeLocalRuntimeFile(page);
  invalidateRuntimeCache(page.route);
  return page;
}

export async function deleteDynamicPage(route: string): Promise<boolean> {
  const cleanRoute = route === '/' ? '/' : '/' + route.replace(/^\/+|\/+$/g, '');
  if (cleanRoute === '/') {
    throw new Error('The homepage (/) cannot be deleted.');
  }

  const existing = await getRuntimePageByRoute(cleanRoute);
  if (isMySqlConfigured()) {
    const pool = getPool();
    await pool.execute('DELETE FROM site_pages WHERE route = ?', [cleanRoute]);
  }

  if (existing) {
    const filePath = path.join(RUNTIME_DIR, `${existing.slug}.json`);
    if (fs.existsSync(filePath)) fs.rmSync(filePath, { force: true });
  }
  updateLocalRoutesManifest((routes) => routes.filter((r) => r.route !== cleanRoute));
  invalidateRuntimeCache(cleanRoute);
  return true;
}

export interface MediaAssetItem {
  url: string;
  name: string;
  folder: string;
  sizeBytes: number;
}

export function listMediaAssets(): MediaAssetItem[] {
  const imagesRoot = path.join(process.cwd(), 'public', 'assets', 'images');
  if (!fs.existsSync(imagesRoot)) return [];

  const items: MediaAssetItem[] = [];
  const exts = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg', '.avif', '.ico']);

  function walk(dir: string) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase();
        if (!exts.has(ext)) continue;
        const stat = fs.statSync(full);
        const rel = path.relative(path.join(process.cwd(), 'public'), full).replace(/\\/g, '/');
        const folderRel = path.relative(imagesRoot, dir).replace(/\\/g, '/') || 'root';
        items.push({
          url: `/${rel}`,
          name: entry.name,
          folder: folderRel,
          sizeBytes: stat.size,
        });
      }
    }
  }

  walk(imagesRoot);
  return items.sort((a, b) => a.url.localeCompare(b.url));
}
