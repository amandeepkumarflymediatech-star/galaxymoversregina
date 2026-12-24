/**
 * Shared request URL validator for server.mjs and Next.js middleware.
 * Redirects repeated slashes, empty trailing ?, and disallowed special characters
 * in the URL to the 404 page across all routes.
 */

const ALLOWED_ROOT_FILES = new Set([
  '/sitemap.xml',
  '/robots.txt',
  '/llms.txt',
  '/llms.text',
  '/favicon.ico',
]);

const SYSTEM_PREFIXES = ['/_next/', '/assets/', '/api/'];

// Allowed page pathname characters: alphanumeric, hyphens, underscores, single dots (extensions), single slashes.
const VALID_PAGE_PATH_RE = /^\/[a-zA-Z0-9\-_./]*$/;

// Control characters, backslashes, or dangerous special characters in query strings.
const BAD_QUERY_CHARS_RE = /[\\<>{}|^`\x00-\x1f]/;

/**
 * Returns true when a raw request URL (path + optional query string) contains
 * repeated slashes, backslashes, dangling empty `?`, or disallowed special characters
 * and should redirect to `/404/`.
 *
 * @param {string} rawUrl
 * @returns {boolean}
 */
export function shouldRedirectTo404(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return false;

  // Reject backslashes, encoded backslashes, null bytes, or ASCII control chars.
  if (/(\\|%5c|%00|[\x00-\x1f])/i.test(rawUrl)) {
    return true;
  }

  const qIndex = rawUrl.indexOf('?');
  const hasQuestionMark = qIndex !== -1;
  const rawPathname = hasQuestionMark ? rawUrl.slice(0, qIndex) : rawUrl;
  const rawQuery = hasQuestionMark ? rawUrl.slice(qIndex + 1) : '';

  // Allow Next.js internals, static assets, and API routes unless they contain repeated slashes.
  if (SYSTEM_PREFIXES.some((prefix) => rawPathname.startsWith(prefix))) {
    return /\/\/+/.test(rawPathname);
  }

  // Never trigger a redirect loop on /404 or /404/ itself (unless followed by garbage).
  if (rawPathname === '/404' || rawPathname === '/404/') {
    return hasQuestionMark && rawQuery.trim() === '';
  }

  // Reject repeated slashes anywhere in the pathname (////, //////////?, /house-removal////).
  if (/\/\/+/.test(rawPathname)) {
    return true;
  }

  // Reject dangling empty question marks (e.g. /?, /about-us/?, //////////?).
  if (hasQuestionMark && rawQuery.trim() === '') {
    return true;
  }

  // Exact SEO/root files are valid only without special queries.
  if (ALLOWED_ROOT_FILES.has(rawPathname)) {
    return hasQuestionMark;
  }

  // Decode percent-encoding cleanly; malformed percent escapes should 404.
  let decodedPathname = rawPathname;
  try {
    decodedPathname = decodeURIComponent(rawPathname);
  } catch {
    return true;
  }

  // Reject encoded repeated slashes (/%2f%2f), dot-segments (..), or special characters outside [a-zA-Z0-9-_./].
  // Clean unknown .php / .xml paths pass through so Next.js returns HTTP 404 directly.
  if (/\/\/+/.test(decodedPathname) || decodedPathname.includes('..') || !VALID_PAGE_PATH_RE.test(decodedPathname)) {
    return true;
  }

  // Validate non-empty query strings while keeping legitimate UTM, blog category, and quote params.
  if (hasQuestionMark) {
    if (BAD_QUERY_CHARS_RE.test(rawQuery) || /^[/?!@$*;]/.test(rawQuery) || /\/\/+/.test(rawQuery)) {
      return true;
    }
    if (!rawQuery.includes('=') && !/^[a-zA-Z0-9_-]+$/.test(rawQuery)) {
      return true;
    }
  }

  return false;
}
