import fs from 'fs';
import path from 'path';
import type { RowDataPacket } from 'mysql2/promise';
import { getPool, isMySqlConfigured } from '@/lib/db';
import type { RuntimePage } from '@/lib/runtime-pages';

export interface PopularRouteGroup {
  id: string;
  title: string;
  subtitle: string;
}

export interface PopularRouteItem {
  id: string;
  groupId: string;
  fromCity: string;
  toCity: string;
  href: string;
  openInNewTab: boolean;
  sortOrder: number;
  isActive: boolean;
}

export interface PopularRoutesConfig {
  headingTag: string;
  headingTitle: string;
  headingSubtitle: string;
  groups: PopularRouteGroup[];
  routes: PopularRouteItem[];
  ctaTitle: string;
  ctaSubtitle: string;
  ctaPrimaryText: string;
  ctaPrimaryHref: string;
  ctaPhoneText: string;
  ctaPhoneHref: string;
  updatedAt?: string;
}

interface SiteGlobalRow extends RowDataPacket {
  config_json: PopularRoutesConfig | string;
}

const POPULAR_ROUTES_PATH = path.join(process.cwd(), 'content', 'popular-routes.json');

function escapeHtml(str: string): string {
  return (str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildQuoteHref(fromCity: string, toCity: string): string {
  const params = new URLSearchParams({
    from: fromCity,
    to: toCity,
    moveType: 'Long Distance Moving',
  });
  return `/get-a-quote/?${params.toString()}`;
}

export const DEFAULT_POPULAR_ROUTES_CONFIG: PopularRoutesConfig = {
  headingTag: 'DIRECT MOVING ROUTES',
  headingTitle: 'Popular Routes We Frequently Cover from Regina',
  headingSubtitle:
    'Whether you are moving across Saskatchewan or relocating to another province, our long-haul moving crews operate regularly along these popular corridors.',
  groups: [
    {
      id: 'sk-regional',
      title: 'Within Saskatchewan & Regional Towns',
      subtitle: 'Intercity, town-to-town & rural relocations',
    },
    {
      id: 'interprovincial',
      title: 'Interprovincial & Across Canada',
      subtitle: 'Dedicated long-haul & direct coast-to-coast',
    },
  ],
  routes: [
    // Within Saskatchewan & Regional Towns
    { id: 'r-saskatoon', groupId: 'sk-regional', fromCity: 'Regina', toCity: 'Saskatoon', href: buildQuoteHref('Regina, SK', 'Saskatoon, SK'), openInNewTab: false, sortOrder: 1, isActive: true },
    { id: 'r-weyburn', groupId: 'sk-regional', fromCity: 'Regina', toCity: 'Weyburn', href: '/movers-in-weyburn/', openInNewTab: false, sortOrder: 2, isActive: true },
    { id: 'r-estevan', groupId: 'sk-regional', fromCity: 'Regina', toCity: 'Estevan', href: buildQuoteHref('Regina, SK', 'Estevan, SK'), openInNewTab: false, sortOrder: 3, isActive: true },
    { id: 'r-yorkton', groupId: 'sk-regional', fromCity: 'Regina', toCity: 'Yorkton', href: '/movers-in-yorkton/', openInNewTab: false, sortOrder: 4, isActive: true },
    { id: 'r-indian-head', groupId: 'sk-regional', fromCity: 'Regina', toCity: 'Indian Head', href: buildQuoteHref('Regina, SK', 'Indian Head, SK'), openInNewTab: false, sortOrder: 5, isActive: true },
    { id: 'r-carlyle', groupId: 'sk-regional', fromCity: 'Regina', toCity: 'Carlyle', href: buildQuoteHref('Regina, SK', 'Carlyle, SK'), openInNewTab: false, sortOrder: 6, isActive: true },
    { id: 'r-rouleau', groupId: 'sk-regional', fromCity: 'Regina', toCity: 'Rouleau', href: buildQuoteHref('Regina, SK', 'Rouleau, SK'), openInNewTab: false, sortOrder: 7, isActive: true },
    { id: 'r-wilcox', groupId: 'sk-regional', fromCity: 'Regina', toCity: 'Wilcox', href: buildQuoteHref('Regina, SK', 'Wilcox, SK'), openInNewTab: false, sortOrder: 8, isActive: true },
    { id: 'r-katepwa', groupId: 'sk-regional', fromCity: 'Regina', toCity: 'Katepwa Beach', href: buildQuoteHref('Regina, SK', 'Katepwa Beach, SK'), openInNewTab: false, sortOrder: 9, isActive: true },
    // Interprovincial & Across Canada
    { id: 'r-calgary', groupId: 'interprovincial', fromCity: 'Regina', toCity: 'Calgary, AB', href: '/how-to-prepare-for-the-long-distance-move-from-regina-to-calgary/', openInNewTab: false, sortOrder: 10, isActive: true },
    { id: 'r-edmonton', groupId: 'interprovincial', fromCity: 'Regina', toCity: 'Edmonton, AB', href: buildQuoteHref('Regina, SK', 'Edmonton, AB'), openInNewTab: false, sortOrder: 11, isActive: true },
    { id: 'r-alberta', groupId: 'interprovincial', fromCity: 'Regina', toCity: 'All Alberta', href: buildQuoteHref('Regina, SK', 'Alberta'), openInNewTab: false, sortOrder: 12, isActive: true },
    { id: 'r-winnipeg', groupId: 'interprovincial', fromCity: 'Regina', toCity: 'Winnipeg, MB', href: '/moving-from-regina-to-winnipeg-what-changes-in-the-plan/', openInNewTab: false, sortOrder: 13, isActive: true },
    { id: 'r-vancouver', groupId: 'interprovincial', fromCity: 'Regina', toCity: 'Vancouver, BC', href: buildQuoteHref('Regina, SK', 'Vancouver, BC'), openInNewTab: false, sortOrder: 14, isActive: true },
    { id: 'r-victoria', groupId: 'interprovincial', fromCity: 'Regina', toCity: 'Victoria, BC', href: buildQuoteHref('Regina, SK', 'Victoria, BC'), openInNewTab: false, sortOrder: 15, isActive: true },
    { id: 'r-kelowna', groupId: 'interprovincial', fromCity: 'Regina', toCity: 'Kelowna, BC', href: buildQuoteHref('Regina, SK', 'Kelowna, BC'), openInNewTab: false, sortOrder: 16, isActive: true },
    { id: 'r-surrey', groupId: 'interprovincial', fromCity: 'Regina', toCity: 'Surrey, BC', href: buildQuoteHref('Regina, SK', 'Surrey, BC'), openInNewTab: false, sortOrder: 17, isActive: true },
    { id: 'r-toronto', groupId: 'interprovincial', fromCity: 'Regina', toCity: 'Toronto, ON', href: buildQuoteHref('Regina, SK', 'Toronto, ON'), openInNewTab: false, sortOrder: 18, isActive: true },
    { id: 'r-brampton', groupId: 'interprovincial', fromCity: 'Regina', toCity: 'Brampton, ON', href: buildQuoteHref('Regina, SK', 'Brampton, ON'), openInNewTab: false, sortOrder: 19, isActive: true },
    { id: 'r-ottawa', groupId: 'interprovincial', fromCity: 'Regina', toCity: 'Ottawa, ON', href: buildQuoteHref('Regina, SK', 'Ottawa, ON'), openInNewTab: false, sortOrder: 20, isActive: true },
    { id: 'r-ontario', groupId: 'interprovincial', fromCity: 'Regina', toCity: 'All Ontario', href: buildQuoteHref('Regina, SK', 'Ontario'), openInNewTab: false, sortOrder: 21, isActive: true },
  ],
  ctaTitle: 'Moving to another city or province not listed above?',
  ctaSubtitle: 'We customize direct, safe long-distance moves for any location across Canada.',
  ctaPrimaryText: 'Calculate Route Price',
  ctaPrimaryHref: '/get-a-quote/',
  ctaPhoneText: 'Call 306 450 0708',
  ctaPhoneHref: 'tel:3064500708',
};

function sanitizeHref(raw: string): string {
  const val = (raw || '').trim();
  if (!val) return '';
  if (val.startsWith('/') || val.startsWith('#') || val.startsWith('tel:') || val.startsWith('mailto:')) {
    return val;
  }
  if (/^https?:\/\//i.test(val)) {
    return val;
  }
  return `/${val.replace(/^\/+/, '')}`;
}

export async function getPopularRoutesConfig(): Promise<PopularRoutesConfig> {
  if (isMySqlConfigured()) {
    try {
      const pool = getPool();
      const [rows] = await pool.execute<SiteGlobalRow[]>(
        `SELECT config_json FROM site_globals WHERE config_key = 'popular_routes_data' LIMIT 1`
      );
      if (rows.length > 0) {
        const raw = rows[0].config_json;
        const parsed = typeof raw === 'string' ? (JSON.parse(raw) as PopularRoutesConfig) : raw;
        if (parsed && Array.isArray(parsed.routes) && Array.isArray(parsed.groups)) {
          return parsed;
        }
      }
    } catch (err) {
      console.warn(
        '[MySQL] Falling back to local popular-routes.json:',
        err instanceof Error ? err.message : err
      );
    }
  }

  if (fs.existsSync(POPULAR_ROUTES_PATH)) {
    try {
      const parsed = JSON.parse(
        fs.readFileSync(POPULAR_ROUTES_PATH, 'utf8')
      ) as PopularRoutesConfig;
      if (parsed && Array.isArray(parsed.routes) && Array.isArray(parsed.groups)) {
        return parsed;
      }
    } catch {}
  }

  return DEFAULT_POPULAR_ROUTES_CONFIG;
}

export async function savePopularRoutesConfig(
  input: Partial<PopularRoutesConfig>
): Promise<PopularRoutesConfig> {
  const groups: PopularRouteGroup[] =
    Array.isArray(input.groups) && input.groups.length > 0
      ? input.groups.map((g, idx) => ({
          id: (g.id || `group-${idx + 1}`).trim(),
          title: (g.title || '').trim() || `Route Group ${idx + 1}`,
          subtitle: (g.subtitle || '').trim(),
        }))
      : DEFAULT_POPULAR_ROUTES_CONFIG.groups;

  const validGroupIds = new Set(groups.map((g) => g.id));
  const fallbackGroupId = groups[0]?.id || 'sk-regional';

  const routes: PopularRouteItem[] = (Array.isArray(input.routes) ? input.routes : [])
    .filter((r) => (r.fromCity || '').trim() && (r.toCity || '').trim())
    .map((r, idx) => ({
      id: (r.id || `route-${Date.now()}-${idx}`).trim(),
      groupId: validGroupIds.has(r.groupId) ? r.groupId : fallbackGroupId,
      fromCity: (r.fromCity || 'Regina').trim(),
      toCity: (r.toCity || '').trim(),
      href: sanitizeHref(r.href || ''),
      openInNewTab: Boolean(r.openInNewTab),
      sortOrder: Number.isFinite(Number(r.sortOrder)) ? Number(r.sortOrder) : idx + 1,
      isActive: r.isActive !== false,
    }))
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const normalized: PopularRoutesConfig = {
    headingTag: (input.headingTag || DEFAULT_POPULAR_ROUTES_CONFIG.headingTag).trim(),
    headingTitle: (input.headingTitle || DEFAULT_POPULAR_ROUTES_CONFIG.headingTitle).trim(),
    headingSubtitle: (input.headingSubtitle || DEFAULT_POPULAR_ROUTES_CONFIG.headingSubtitle).trim(),
    groups,
    routes,
    ctaTitle: (input.ctaTitle || DEFAULT_POPULAR_ROUTES_CONFIG.ctaTitle).trim(),
    ctaSubtitle: (input.ctaSubtitle || DEFAULT_POPULAR_ROUTES_CONFIG.ctaSubtitle).trim(),
    ctaPrimaryText: (input.ctaPrimaryText || DEFAULT_POPULAR_ROUTES_CONFIG.ctaPrimaryText).trim(),
    ctaPrimaryHref: sanitizeHref(input.ctaPrimaryHref || DEFAULT_POPULAR_ROUTES_CONFIG.ctaPrimaryHref) || '/get-a-quote/',
    ctaPhoneText: (input.ctaPhoneText || DEFAULT_POPULAR_ROUTES_CONFIG.ctaPhoneText).trim(),
    ctaPhoneHref: sanitizeHref(input.ctaPhoneHref || DEFAULT_POPULAR_ROUTES_CONFIG.ctaPhoneHref) || 'tel:3064500708',
    updatedAt: new Date().toISOString(),
  };

  if (isMySqlConfigured()) {
    const pool = getPool();
    await pool.execute(
      `INSERT INTO site_globals (config_key, config_json)
       VALUES ('popular_routes_data', ?)
       ON DUPLICATE KEY UPDATE config_json = VALUES(config_json)`,
      [JSON.stringify(normalized)]
    );
  }

  fs.mkdirSync(path.dirname(POPULAR_ROUTES_PATH), { recursive: true });
  fs.writeFileSync(POPULAR_ROUTES_PATH, JSON.stringify(normalized, null, 2), 'utf8');
  return normalized;
}

function renderGroupIconSvg(index: number): string {
  if (index === 0) {
    return `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#B92B27" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z"></path><circle cx="12" cy="9" r="2.5"></circle></svg>`;
  }
  return `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#B92B27" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="1" y="3" width="15" height="13"></rect><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"></polygon><circle cx="5.5" cy="18.5" r="2.5"></circle><circle cx="18.5" cy="18.5" r="2.5"></circle></svg>`;
}

function renderRouteChipHtml(item: PopularRouteItem): string {
  const inner = `<span class="regina-route-from">${escapeHtml(item.fromCity)}</span>
<svg class="regina-route-arrow" viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="2" y1="8" x2="14" y2="8"></line><polyline points="9 3 14 8 9 13"></polyline></svg>
<strong class="regina-route-to">${escapeHtml(item.toCity)}</strong>`;

  const href = sanitizeHref(item.href);
  if (!href) {
    return `<div class="regina-route-chip">${inner}</div>`;
  }

  const targetAttrs = item.openInNewTab ? ' target="_blank" rel="noopener noreferrer"' : '';
  return `<a class="regina-route-chip" href="${escapeHtml(href)}" style="text-decoration:none;cursor:pointer;"${targetAttrs}>${inner}</a>`;
}

export function renderPopularRoutesSectionHtml(config: PopularRoutesConfig): string {
  const activeRoutes = [...config.routes]
    .filter((r) => r.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const groupsHtml = config.groups
    .map((group, idx) => {
      const groupItems = activeRoutes.filter((r) => r.groupId === group.id);
      if (groupItems.length === 0) return '';
      return `<div class="regina-routes__group">
  <div class="regina-routes__group-header">
    <span class="regina-routes__group-icon" aria-hidden="true">${renderGroupIconSvg(idx)}</span>
    <div>
      <h3>${escapeHtml(group.title)}</h3>
      <small>${escapeHtml(group.subtitle)}</small>
    </div>
  </div>
  <div class="regina-routes__grid">
    ${groupItems.map(renderRouteChipHtml).join('\n    ')}
  </div>
</div>`;
    })
    .filter(Boolean)
    .join('\n');

  return `<section class="regina-routes-section">
  <div class="site-container">
    <div class="regina-routes__header">
      <span class="regina-routes__tag">${escapeHtml(config.headingTag)}</span>
      <h2>${escapeHtml(config.headingTitle)}</h2>
      <p>${escapeHtml(config.headingSubtitle)}</p>
    </div>
    <div class="regina-routes__layout">
      ${groupsHtml}
    </div>
    <div class="regina-routes__cta-strip">
      <div class="regina-routes__cta-text">
        <strong>${escapeHtml(config.ctaTitle)}</strong>
        <span>${escapeHtml(config.ctaSubtitle)}</span>
      </div>
      <div class="regina-routes__cta-actions">
        <a href="${escapeHtml(config.ctaPrimaryHref || '/get-a-quote/')}" class="regina-routes__btn-primary">${escapeHtml(config.ctaPrimaryText)} <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="margin-left:4px;"><line x1="4" y1="12" x2="12" y2="4"></line><polyline points="5 4 12 4 12 11"></polyline></svg></a>
        <a href="${escapeHtml(config.ctaPhoneHref || 'tel:3064500708')}" class="regina-routes__btn-outline">${escapeHtml(config.ctaPhoneText)}</a>
      </div>
    </div>
  </div>
</section>`;
}

export async function applyDynamicPopularRoutesToPage(page: RuntimePage): Promise<RuntimePage> {
  if (!page.contentHtml || !page.contentHtml.includes('regina-routes-section')) {
    return page;
  }

  const sectionMatch = /<section\b[^>]*class="[^"]*\bregina-routes-section\b[^"]*"[^>]*>[\s\S]*?<\/section>/i.exec(
    page.contentHtml
  );
  if (!sectionMatch) return page;

  const config = await getPopularRoutesConfig();
  const nextSection = renderPopularRoutesSectionHtml(config);
  const start = sectionMatch.index;
  const end = start + sectionMatch[0].length;

  return {
    ...page,
    contentHtml:
      page.contentHtml.slice(0, start) + nextSection + page.contentHtml.slice(end),
  };
}
