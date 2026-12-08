import fs from 'fs';
import path from 'path';
import type { RowDataPacket } from 'mysql2/promise';
import { getPool, isMySqlConfigured } from '@/lib/db';
import type { RuntimePage } from '@/lib/runtime-pages';

const VIEWS_FILE = path.join(process.cwd(), 'content', 'blog-views.json');

declare global {
  var __blogViewsTableReady: boolean | undefined;
}

interface BlogViewRow extends RowDataPacket {
  slug: string;
  view_count: number;
}

async function ensureBlogViewsTable(): Promise<void> {
  if (globalThis.__blogViewsTableReady || !isMySqlConfigured()) return;
  const pool = getPool();
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS blog_views (
      slug VARCHAR(255) NOT NULL,
      view_count BIGINT UNSIGNED NOT NULL DEFAULT 0,
      last_viewed_at TIMESTAMP NULL DEFAULT NULL,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (slug)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  globalThis.__blogViewsTableReady = true;
}

function readLocalViews(): Record<string, number> {
  if (!fs.existsSync(VIEWS_FILE)) return {};
  try {
    return JSON.parse(fs.readFileSync(VIEWS_FILE, 'utf8')) as Record<string, number>;
  } catch {
    return {};
  }
}

function writeLocalViews(map: Record<string, number>): void {
  fs.mkdirSync(path.dirname(VIEWS_FILE), { recursive: true });
  fs.writeFileSync(VIEWS_FILE, JSON.stringify(map, null, 2), 'utf8');
}

export async function getBlogViewCounts(): Promise<Record<string, number>> {
  if (isMySqlConfigured()) {
    try {
      await ensureBlogViewsTable();
      const pool = getPool();
      const [rows] = await pool.query<BlogViewRow[]>(
        'SELECT slug, view_count FROM blog_views'
      );
      const out: Record<string, number> = {};
      for (const r of rows) {
        out[r.slug] = Number(r.view_count) || 0;
      }
      return out;
    } catch (err) {
      console.warn('[MySQL] Falling back to local blog-views.json:', err instanceof Error ? err.message : err);
    }
  }
  return readLocalViews();
}

export async function getSingleBlogViewCount(slug: string): Promise<number> {
  const clean = slug.replace(/^\/+|\/+$/g, '');
  if (!clean) return 0;

  if (isMySqlConfigured()) {
    try {
      await ensureBlogViewsTable();
      const pool = getPool();
      const [rows] = await pool.execute<BlogViewRow[]>(
        'SELECT view_count FROM blog_views WHERE slug = ? LIMIT 1',
        [clean]
      );
      if (rows.length > 0) return Number(rows[0].view_count) || 0;
      return 0;
    } catch (err) {
      console.warn('[MySQL] Falling back to local blog-views.json:', err instanceof Error ? err.message : err);
    }
  }
  const map = readLocalViews();
  return Number(map[clean]) || 0;
}

export async function recordBlogView(slug: string): Promise<number> {
  const clean = slug.replace(/^\/+|\/+$/g, '');
  if (!clean) return 0;

  if (isMySqlConfigured()) {
    try {
      await ensureBlogViewsTable();
      const pool = getPool();
      await pool.execute(
        `INSERT INTO blog_views (slug, view_count, last_viewed_at)
         VALUES (?, 1, CURRENT_TIMESTAMP)
         ON DUPLICATE KEY UPDATE
           view_count = view_count + 1,
           last_viewed_at = CURRENT_TIMESTAMP`,
        [clean]
      );
      const [rows] = await pool.execute<BlogViewRow[]>(
        'SELECT view_count FROM blog_views WHERE slug = ? LIMIT 1',
        [clean]
      );
      return rows.length > 0 ? Number(rows[0].view_count) || 1 : 1;
    } catch (err) {
      console.warn('[MySQL] Falling back to local blog-views.json:', err instanceof Error ? err.message : err);
    }
  }

  const map = readLocalViews();
  const next = (Number(map[clean]) || 0) + 1;
  map[clean] = next;
  writeLocalViews(map);
  return next;
}

export async function applyDynamicBlogViews(page: RuntimePage): Promise<RuntimePage> {
  if (page.pageType !== 'blog-post') return page;

  const views = await getSingleBlogViewCount(page.slug);
  if (page.contentHtml.includes('data-blog-views-slug')) {
    return page;
  }

  const badgeHtml = `<div class="blog-meta-item" data-blog-views-slug="${page.slug}">
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
  <span><span data-blog-views-count>${views}</span> ${views === 1 ? 'view' : 'views'}</span>
</div>`;

  // Inject right inside .blog-meta-details before its closing </div>
  const metaIdx = page.contentHtml.indexOf('<div class="blog-meta-details">');
  if (metaIdx === -1) return page;

  const afterMeta = page.contentHtml.slice(metaIdx);
  // Find closing </div> of .blog-meta-details (2 levels of child .blog-meta-item divs)
  const closingHeaderIdx = afterMeta.indexOf('</header>');
  const metaBarCloseIdx = afterMeta.indexOf('</div>\n        </div>\n    </header>');
  let insertAt = -1;
  if (metaBarCloseIdx !== -1) {
    insertAt = metaIdx + metaBarCloseIdx;
  } else if (closingHeaderIdx !== -1) {
    const beforeHeader = afterMeta.slice(0, closingHeaderIdx);
    const lastDiv = beforeHeader.lastIndexOf('</div>');
    const secondLastDiv = lastDiv !== -1 ? beforeHeader.lastIndexOf('</div>', lastDiv - 1) : -1;
    const thirdLastDiv = secondLastDiv !== -1 ? beforeHeader.lastIndexOf('</div>', secondLastDiv - 1) : -1;
    if (thirdLastDiv !== -1) {
      insertAt = metaIdx + thirdLastDiv;
    }
  }

  if (insertAt === -1) return page;

  return {
    ...page,
    contentHtml:
      page.contentHtml.slice(0, insertAt) +
      `\n${badgeHtml}\n` +
      page.contentHtml.slice(insertAt),
  };
}
