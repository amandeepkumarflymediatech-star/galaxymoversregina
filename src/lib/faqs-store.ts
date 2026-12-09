import fs from 'fs';
import path from 'path';
import type { RowDataPacket } from 'mysql2/promise';
import { getPool, isMySqlConfigured } from '@/lib/db';
import { getRuntimePageByRoute, type RuntimePage } from '@/lib/runtime-pages';

export interface FaqItemRecord {
  id: string;
  route: string;
  question: string;
  answer: string;
  sortOrder: number;
  isActive: boolean;
}

export interface FaqsStoreData {
  items: FaqItemRecord[];
  seededRoutes?: string[];
  updatedAt?: string;
}

interface SiteGlobalRow extends RowDataPacket {
  config_json: FaqsStoreData | string;
}

const FAQS_PATH = path.join(process.cwd(), 'content', 'faqs.json');
const RUNTIME_DIR = path.join(process.cwd(), 'content', 'runtime');

export function normalizeFaqRoute(rawRoute: string | undefined): string {
  let route = (rawRoute || '/faqs').trim();
  if (!route) return '/faqs';
  if (!route.startsWith('/')) route = `/${route}`;
  if (route.length > 1) route = route.replace(/\/+$/, '');
  return route;
}

function stripTags(html: string): string {
  return (html || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#039;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeHtml(str: string): string {
  return (str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

type FaqContainerKind = 'data-faq-list' | 'svc-faq-accordion' | 'provided-faq-list' | 'blog-faq-accordion';

interface ExtractedContainer {
  kind: FaqContainerKind;
  start: number;
  end: number;
  openTag: string;
  innerHtml: string;
}

function extractBalancedDivContainer(
  html: string,
  kind: FaqContainerKind,
  openPattern: RegExp
): ExtractedContainer | null {
  const openMatch = openPattern.exec(html);
  if (!openMatch) return null;

  const start = openMatch.index;
  const openTag = openMatch[0];
  const cursor = start + openTag.length;
  let depth = 1;

  const tagRegex = /<\/?div\b[^>]*>/gi;
  tagRegex.lastIndex = cursor;
  let m: RegExpExecArray | null;
  while ((m = tagRegex.exec(html)) !== null) {
    if (m[0].startsWith('</')) {
      depth -= 1;
      if (depth === 0) {
        const end = m.index + m[0].length;
        return {
          kind,
          start,
          end,
          openTag,
          innerHtml: html.slice(cursor, m.index),
        };
      }
    } else if (!m[0].endsWith('/>')) {
      depth += 1;
    }
  }
  return null;
}

function detectFaqContainer(html: string): ExtractedContainer | null {
  return (
    extractBalancedDivContainer(html, 'data-faq-list', /<div\b[^>]*data-faq-list[^>]*>/i) ||
    extractBalancedDivContainer(
      html,
      'svc-faq-accordion',
      /<div\b[^>]*class="[^"]*\bsvc-faq-accordion\b[^"]*"[^>]*>/i
    ) ||
    extractBalancedDivContainer(
      html,
      'provided-faq-list',
      /<div\b[^>]*class="[^"]*\bprovided-faq-list\b[^"]*"[^>]*>/i
    ) ||
    extractBalancedDivContainer(
      html,
      'blog-faq-accordion',
      /<div\b[^>]*class="[^"]*\bblog-faq-accordion\b[^"]*"[^>]*>/i
    )
  );
}

export function extractFaqsFromHtml(route: string, html: string): FaqItemRecord[] {
  const normRoute = normalizeFaqRoute(route);
  const container = detectFaqContainer(html);
  if (!container) return [];

  const slugId =
    normRoute === '/'
      ? 'home'
      : normRoute.replace(/^\/+/, '').replace(/[^a-z0-9-]+/gi, '-');
  const results: FaqItemRecord[] = [];
  let order = 1;

  if (container.kind === 'data-faq-list') {
    const regex =
      /<(?:article|div)\b[^>]*class="[^"]*(?:faq-page-item|faq-item)[^"]*"[^>]*>[\s\S]*?<button[^>]*>([\s\S]*?)<\/button>[\s\S]*?<div\b[^>]*class="[^"]*(?:faq-page-item__answer|faq-item__answer)[^"]*"[^>]*>([\s\S]*?)<\/div>/gi;
    let m: RegExpExecArray | null;
    while ((m = regex.exec(container.innerHtml)) !== null) {
      const qClean = m[1]
        .replace(/<span[^>]*class="[^"]*faq-page-item__number[^"]*"[^>]*>[\s\S]*?<\/span>/gi, '')
        .replace(/<span[^>]*class="[^"]*(?:faq-page-item__icon|faq-item__icon)[^"]*"[^>]*>[\s\S]*?<\/span>/gi, '');
      const question = stripTags(qClean);
      const answer = stripTags(m[2]);
      if (question && answer) {
        results.push({
          id: `${slugId}-${order}`,
          route: normRoute,
          question,
          answer,
          sortOrder: order,
          isActive: true,
        });
        order += 1;
      }
    }
  } else if (container.kind === 'svc-faq-accordion') {
    const regex =
      /<div\b[^>]*class="[^"]*\bsvc-faq-card\b[^"]*"[^>]*>[\s\S]*?<button[^>]*>([\s\S]*?)<\/button>[\s\S]*?<div\b[^>]*class="[^"]*\bsvc-faq-answer\b[^"]*"[^>]*>([\s\S]*?)<\/div>/gi;
    let m: RegExpExecArray | null;
    while ((m = regex.exec(container.innerHtml)) !== null) {
      const qClean = m[1].replace(
        /<span[^>]*class="[^"]*\bsvc-faq-icon\b[^"]*"[^>]*>[\s\S]*?<\/span>/gi,
        ''
      );
      const question = stripTags(qClean);
      const answer = stripTags(m[2]);
      if (question && answer) {
        results.push({
          id: `${slugId}-${order}`,
          route: normRoute,
          question,
          answer,
          sortOrder: order,
          isActive: true,
        });
        order += 1;
      }
    }
  } else if (container.kind === 'provided-faq-list') {
    const regex =
      /<details\b[^>]*class="[^"]*\bprovided-faq-item\b[^"]*"[^>]*>[\s\S]*?<summary[^>]*>([\s\S]*?)<\/summary>[\s\S]*?<div\b[^>]*class="[^"]*\bprovided-faq-answer\b[^"]*"[^>]*>([\s\S]*?)<\/div>/gi;
    let m: RegExpExecArray | null;
    while ((m = regex.exec(container.innerHtml)) !== null) {
      const question = stripTags(m[1]);
      const answer = stripTags(m[2]);
      if (question && answer) {
        results.push({
          id: `${slugId}-${order}`,
          route: normRoute,
          question,
          answer,
          sortOrder: order,
          isActive: true,
        });
        order += 1;
      }
    }
  } else if (container.kind === 'blog-faq-accordion') {
    const regex =
      /<div\b[^>]*class="[^"]*\bblog-faq-item\b[^"]*"[^>]*>[\s\S]*?<button[^>]*>([\s\S]*?)<\/button>[\s\S]*?<div\b[^>]*class="[^"]*\bblog-faq-answer\b[^"]*"[^>]*>([\s\S]*?)<\/div>/gi;
    let m: RegExpExecArray | null;
    while ((m = regex.exec(container.innerHtml)) !== null) {
      const qClean = m[1].replace(
        /<span[^>]*class="[^"]*\bblog-faq-icon\b[^"]*"[^>]*>[\s\S]*?<\/span>/gi,
        ''
      );
      const question = stripTags(qClean);
      const answer = stripTags(m[2]);
      if (question && answer) {
        results.push({
          id: `${slugId}-${order}`,
          route: normRoute,
          question,
          answer,
          sortOrder: order,
          isActive: true,
        });
        order += 1;
      }
    }
  }

  return results;
}

function seedMissingRoutesFromRuntime(existing: FaqsStoreData): FaqsStoreData {
  if (!fs.existsSync(RUNTIME_DIR)) return existing;

  const seededSet = new Set<string>(
    (existing.seededRoutes || existing.items.map((i) => normalizeFaqRoute(i.route))).map(
      normalizeFaqRoute
    )
  );
  const nextItems = [...existing.items];
  let changed = !existing.seededRoutes;

  for (const file of fs.readdirSync(RUNTIME_DIR)) {
    if (!file.endsWith('.json')) continue;
    try {
      const page = JSON.parse(fs.readFileSync(path.join(RUNTIME_DIR, file), 'utf8')) as RuntimePage;
      const route = normalizeFaqRoute(page.route);
      if (seededSet.has(route)) continue;

      const extracted = extractFaqsFromHtml(route, page.contentHtml || '');
      if (extracted.length > 0) {
        nextItems.push(...extracted);
        seededSet.add(route);
        changed = true;
      }
    } catch {
      // Ignore individual malformed file
    }
  }

  if (!changed) return existing;
  return {
    items: nextItems,
    seededRoutes: Array.from(seededSet).sort(),
    updatedAt: existing.updatedAt || new Date().toISOString(),
  };
}

async function readRawFaqsStore(): Promise<FaqsStoreData | null> {
  if (isMySqlConfigured()) {
    try {
      const pool = getPool();
      const [rows] = await pool.execute<SiteGlobalRow[]>(
        `SELECT config_json FROM site_globals WHERE config_key = 'faqs_data' LIMIT 1`
      );
      if (rows.length > 0) {
        const raw = rows[0].config_json;
        const parsed = typeof raw === 'string' ? (JSON.parse(raw) as FaqsStoreData) : raw;
        if (Array.isArray(parsed.items)) return parsed;
      }
    } catch (err) {
      console.warn('[MySQL] Falling back to local faqs.json:', err instanceof Error ? err.message : err);
    }
  }

  if (fs.existsSync(FAQS_PATH)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(FAQS_PATH, 'utf8')) as FaqsStoreData;
      if (Array.isArray(parsed.items)) return parsed;
    } catch {}
  }

  return null;
}

export async function getFaqsStore(): Promise<FaqsStoreData> {
  const raw = (await readRawFaqsStore()) || { items: [], seededRoutes: [] };
  return seedMissingRoutesFromRuntime(raw);
}

export async function saveFaqsStore(
  items: FaqItemRecord[],
  extraSeededRoutes: string[] = []
): Promise<FaqsStoreData> {
  const existing = await readRawFaqsStore();
  const seededSet = new Set<string>(
    [
      ...(existing?.seededRoutes || []),
      ...items.map((i) => normalizeFaqRoute(i.route)),
      ...extraSeededRoutes.map(normalizeFaqRoute),
    ].filter(Boolean)
  );

  const normalized: FaqsStoreData = {
    items: items.map((item, idx) => ({
      id: item.id || `faq-${Date.now()}-${idx}`,
      route: normalizeFaqRoute(item.route),
      question: item.question.trim(),
      answer: item.answer.trim(),
      sortOrder: Number.isFinite(Number(item.sortOrder)) ? Number(item.sortOrder) : idx + 1,
      isActive: item.isActive !== false,
    })),
    seededRoutes: Array.from(seededSet).sort(),
    updatedAt: new Date().toISOString(),
  };

  if (isMySqlConfigured()) {
    const pool = getPool();
    await pool.execute(
      `INSERT INTO site_globals (config_key, config_json)
       VALUES ('faqs_data', ?)
       ON DUPLICATE KEY UPDATE config_json = VALUES(config_json)`,
      [JSON.stringify(normalized)]
    );
  }

  fs.mkdirSync(path.dirname(FAQS_PATH), { recursive: true });
  fs.writeFileSync(FAQS_PATH, JSON.stringify(normalized, null, 2), 'utf8');
  return normalized;
}

function renderFaqInnerHtml(
  kind: FaqContainerKind,
  route: string,
  items: FaqItemRecord[]
): string {
  if (items.length === 0) return '';

  if (kind === 'data-faq-list') {
    if (route === '/faqs') {
      return items
        .map((item, idx) => {
          const num = String(idx + 1).padStart(2, '0');
          const isFirst = idx === 0;
          const ansId = `faq-page-answer-${idx}`;
          return `<article class="faq-page-item${isFirst ? ' is-open' : ''}">
  <h3>
    <button type="button" aria-expanded="${isFirst ? 'true' : 'false'}" aria-controls="${ansId}" data-faq-toggle="">
      <span class="faq-page-item__number">${num}</span>
      <span class="faq-page-item__question">${escapeHtml(item.question)}</span>
      <span class="faq-page-item__icon" aria-hidden="true">+</span>
    </button>
  </h3>
  <div class="faq-page-item__answer" id="${ansId}"${isFirst ? '' : ' hidden=""'}>
    <p>${escapeHtml(item.answer)}</p>
  </div>
</article>`;
        })
        .join('\n');
    }

    const prefix =
      route === '/'
        ? 'faq-answer'
        : route === '/about-us'
        ? 'about-faq-answer'
        : 'faq-quote-answer';
    const showPlusIcon = route === '/about-us';
    const openFirst = route === '/' || route === '/about-us';

    return items
      .map((item, idx) => {
        const isFirst = openFirst && idx === 0;
        const ansId = `${prefix}-${idx}`;
        return `<div class="faq-item${isFirst ? ' is-open' : ''}">
  <h3>
    <button type="button" aria-expanded="${isFirst ? 'true' : 'false'}" aria-controls="${ansId}" data-faq-toggle="">
      <span>${escapeHtml(item.question)}</span>
      <span class="faq-item__icon" aria-hidden="true">${showPlusIcon ? '+' : ''}</span>
    </button>
  </h3>
  <div class="faq-item__answer" id="${ansId}"${isFirst ? '' : ' hidden=""'}>
    <p>${escapeHtml(item.answer)}</p>
  </div>
</div>`;
      })
      .join('\n');
  }

  if (kind === 'svc-faq-accordion') {
    return items
      .map((item, idx) => {
        const isFirst = idx === 0;
        const ansId = `svc-faq-ans-${idx}`;
        return `<div class="svc-faq-card${isFirst ? ' is-active' : ''}">
  <h3>
    <button type="button" class="svc-faq-btn" aria-expanded="${isFirst ? 'true' : 'false'}" aria-controls="${ansId}" data-svc-faq-toggle="">
      <span class="svc-faq-q-text">${escapeHtml(item.question)}</span>
      <span class="svc-faq-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
      </span>
    </button>
  </h3>
  <div class="svc-faq-answer" id="${ansId}"${isFirst ? '' : ' hidden=""'}>
    <p>${escapeHtml(item.answer)}</p>
  </div>
</div>`;
      })
      .join('\n');
  }

  if (kind === 'provided-faq-list') {
    return items
      .map(
        (item) => `<details class="provided-faq-item">
  <summary>${escapeHtml(item.question)}</summary>
  <div class="provided-faq-answer"><p>${escapeHtml(item.answer)}</p></div>
</details>`
      )
      .join('\n');
  }

  // blog-faq-accordion
  return items
    .map((item, idx) => {
      const isFirst = idx === 0;
      return `<div class="blog-faq-item${isFirst ? ' is-open' : ''}">
  <button type="button" class="blog-faq-question" aria-expanded="${isFirst ? 'true' : 'false'}">
    <span>${escapeHtml(item.question)}</span>
    <span class="blog-faq-icon">+</span>
  </button>
  <div class="blog-faq-answer"${isFirst ? '' : ' style="display: none;"'}>
    <p>${escapeHtml(item.answer)}</p>
  </div>
</div>`;
    })
    .join('\n');
}

function buildStandaloneFaqSection(page: RuntimePage, items: FaqItemRecord[]): string {
  if (page.pageType === 'blog-post') {
    const inner = renderFaqInnerHtml('blog-faq-accordion', page.route, items);
    return `\n<section class="blog-faq-section" id="faq-section">
  <h2 class="blog-faq-section__title">Frequently Asked Questions</h2>
  <div class="blog-faq-accordion">
${inner}
  </div>
</section>\n`;
  }

  const faqItemsHtml = items
    .map((item, idx) => {
      const isFirst = idx === 0;
      const ansId = `dyn-faq-ans-${idx}`;
      return `<div class="faq-item${isFirst ? ' is-open' : ''}" style="border:1px solid #e2e8f0;border-radius:12px;background:#fff;margin-bottom:12px;overflow:hidden;">
  <h3 style="margin:0;">
    <button type="button" aria-expanded="${isFirst ? 'true' : 'false'}" aria-controls="${ansId}" data-faq-toggle="" style="width:100%;display:flex;align-items:center;justify-content:space-between;gap:14px;padding:18px 20px;border:0;background:transparent;text-align:left;font-size:17px;font-weight:700;color:#0f172a;cursor:pointer;">
      <span>${escapeHtml(item.question)}</span>
      <span class="faq-item__icon" aria-hidden="true" style="font-size:20px;line-height:1;color:#c93632;">+</span>
    </button>
  </h3>
  <div class="faq-item__answer" id="${ansId}"${isFirst ? '' : ' hidden=""'} style="padding:0 20px 18px;color:#475569;line-height:1.65;">
    <p style="margin:0;">${escapeHtml(item.answer)}</p>
  </div>
</div>`;
    })
    .join('\n');

  return `\n<section class="gm-dynamic-faq-section" id="faq-section" style="padding:64px 0;background:#f8fafc;">
  <div class="site-container" style="max-width:960px;margin:0 auto;padding:0 20px;">
    <div style="text-align:center;margin-bottom:32px;">
      <p style="margin:0 0 8px;text-transform:uppercase;letter-spacing:0.08em;font-size:12px;font-weight:700;color:#c93632;">Helpful Answers</p>
      <h2 style="margin:0;font-size:clamp(24px,3vw,34px);color:#0a1128;">Frequently Asked Questions</h2>
    </div>
    <div class="faq-list" data-faq-list="">
${faqItemsHtml}
    </div>
  </div>
</section>\n`;
}

export function mergeFaqJsonLd(
  existingSchemas: Record<string, unknown>[],
  routeFaqs: FaqItemRecord[]
): Record<string, unknown>[] {
  const nextJsonLd = existingSchemas || [];
  const hadFaqSchema = nextJsonLd.some(
    (s) => (s as Record<string, unknown>)?.['@type'] === 'FAQPage'
  );
  if (routeFaqs.length === 0 && !hadFaqSchema) {
    return nextJsonLd;
  }

  const filteredSchemas = nextJsonLd.filter(
    (s) => (s as Record<string, unknown>)?.['@type'] !== 'FAQPage'
  );
  if (routeFaqs.length === 0) {
    return filteredSchemas;
  }

  const faqSchema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: routeFaqs.map((f) => ({
      '@type': 'Question',
      name: f.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: f.answer,
      },
    })),
  };
  return [...filteredSchemas, faqSchema];
}

export function getFallbackHeadFaqs(store: FaqsStoreData): FaqItemRecord[] {
  const homeFaqs = store.items
    .filter((f) => normalizeFaqRoute(f.route) === '/' && f.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder);
  if (homeFaqs.length > 0) return homeFaqs;

  return store.items
    .filter((f) => normalizeFaqRoute(f.route) === '/faqs' && f.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .slice(0, 6);
}

export async function getHeadFaqDataForPath(pathname: string): Promise<{
  effectiveFaqs: FaqItemRecord[];
  source: 'page' | 'fallback';
  jsonLd: Record<string, unknown>[];
}> {
  const normRoute = normalizeFaqRoute(pathname);
  if (
    !normRoute ||
    normRoute.startsWith('/admin') ||
    normRoute.startsWith('/api') ||
    normRoute.startsWith('/_next') ||
    normRoute.startsWith('/assets')
  ) {
    return { effectiveFaqs: [], source: 'page', jsonLd: [] };
  }

  const [page, store] = await Promise.all([getRuntimePageByRoute(normRoute), getFaqsStore()]);
  const routeFaqs = store.items
    .filter((f) => normalizeFaqRoute(f.route) === normRoute && f.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const fallbackFaqs = routeFaqs.length > 0 ? [] : getFallbackHeadFaqs(store);
  const effectiveFaqs = routeFaqs.length > 0 ? routeFaqs : fallbackFaqs;

  return {
    effectiveFaqs,
    source: routeFaqs.length > 0 ? 'page' : 'fallback',
    jsonLd: mergeFaqJsonLd(page?.jsonLd || [], effectiveFaqs),
  };
}

export async function getHeadJsonLdForPath(
  pathname: string
): Promise<Record<string, unknown>[]> {
  const result = await getHeadFaqDataForPath(pathname);
  return result.jsonLd;
}

export async function applyDynamicFaqsToPage(page: RuntimePage): Promise<RuntimePage> {
  const normRoute = normalizeFaqRoute(page.route);
  const store = await getFaqsStore();
  const routeFaqs = store.items
    .filter((f) => normalizeFaqRoute(f.route) === normRoute && f.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const isSeeded = (store.seededRoutes || []).includes(normRoute);
  const container = detectFaqContainer(page.contentHtml);

  // If this route has neither stored FAQs nor a managed empty state, preserve static HTML
  if (routeFaqs.length === 0 && !isSeeded) {
    return page;
  }

  let nextHtml = page.contentHtml;

  if (container) {
    const nextInner = renderFaqInnerHtml(container.kind, normRoute, routeFaqs);
    nextHtml =
      page.contentHtml.slice(0, container.start) +
      `${container.openTag}\n${nextInner}\n</div>` +
      page.contentHtml.slice(container.end);
  } else if (routeFaqs.length > 0) {
    const sectionHtml = buildStandaloneFaqSection(page, routeFaqs);
    const blogFooterIdx = nextHtml.indexOf('<footer class="blog-article-footer">');
    const articleCloseIdx = nextHtml.lastIndexOf('</article>');
    const mainCloseIdx = nextHtml.lastIndexOf('</main>');

    if (page.pageType === 'blog-post' && blogFooterIdx !== -1) {
      nextHtml =
        nextHtml.slice(0, blogFooterIdx) + sectionHtml + nextHtml.slice(blogFooterIdx);
    } else if (page.pageType === 'blog-post' && articleCloseIdx !== -1) {
      nextHtml =
        nextHtml.slice(0, articleCloseIdx) + sectionHtml + nextHtml.slice(articleCloseIdx);
    } else if (mainCloseIdx !== -1) {
      nextHtml = nextHtml.slice(0, mainCloseIdx) + sectionHtml + nextHtml.slice(mainCloseIdx);
    } else {
      nextHtml = nextHtml + sectionHtml;
    }
  }

  // Keep FAQPage JSON-LD synced whenever this page has active dynamic FAQs or previously had an FAQPage schema
  const nextJsonLd = mergeFaqJsonLd(page.jsonLd || [], routeFaqs);

  return {
    ...page,
    contentHtml: nextHtml,
    jsonLd: nextJsonLd,
  };
}
