import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mysql from 'mysql2/promise';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = val;
    }
  }
}

async function getConnection() {
  loadEnvFile(path.join(ROOT, '.env.local'));
  loadEnvFile(path.join(ROOT, '.env'));

  if (process.env.DATABASE_URL) {
    const u = new URL(process.env.DATABASE_URL);
    const dbName = u.pathname.replace(/^\/+/, '') || 'galaxymoversregina';
    const baseUri = `${u.protocol}//${u.username}:${u.password}@${u.host}/`;
    const conn = await mysql.createConnection({
      uri: baseUri,
      allowPublicKeyRetrieval: true,
      multipleStatements: true,
    });
    await conn.query(`CREATE DATABASE IF NOT EXISTS \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    await conn.changeUser({ database: dbName });
    return conn;
  }

  const host = process.env.MYSQL_HOST || '127.0.0.1';
  const port = Number(process.env.MYSQL_PORT || 3306);
  const user = process.env.MYSQL_USER || 'root';
  const password = process.env.MYSQL_PASSWORD || '';
  const database = process.env.MYSQL_DATABASE || 'galaxymoversregina';

  const conn = await mysql.createConnection({
    host,
    port,
    user,
    password,
    allowPublicKeyRetrieval: true,
    multipleStatements: true,
  });

  await conn.query(`CREATE DATABASE IF NOT EXISTS \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  await conn.changeUser({ database });
  return conn;
}

async function main() {
  const conn = await getConnection();
  try {
    const schemaSql = fs.readFileSync(path.join(ROOT, 'db', 'schema.sql'), 'utf8');
    await conn.query(schemaSql);
    console.log('Applied db/schema.sql');

    const routes = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'runtime', 'routes.json'), 'utf8'));
    const seoManifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'seo', 'seo-manifest.json'), 'utf8'));
    const seoByRoute = new Map(seoManifest.pages.map((p) => [p.route, p]));

    let pageCount = 0;
    for (const r of routes) {
      const runtime = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'runtime', r.runtimeFile), 'utf8'));
      const mdPath = path.join(ROOT, 'content', 'markdown', `${runtime.slug}.md`);
      const markdown = fs.existsSync(mdPath) ? fs.readFileSync(mdPath, 'utf8') : null;
      const seo = seoByRoute.get(runtime.route);

      await conn.execute(
        `INSERT INTO site_pages (
          route, slug, page_type, title, meta_description, canonical, robots,
          metadata_json, json_ld_json, stylesheets_json, inline_styles_json,
          content_html, markdown, sitemap_lastmod, sitemap_changefreq, sitemap_priority
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
          sitemap_lastmod = VALUES(sitemap_lastmod),
          sitemap_changefreq = VALUES(sitemap_changefreq),
          sitemap_priority = VALUES(sitemap_priority)`,
        [
          runtime.route,
          runtime.slug,
          runtime.pageType,
          runtime.metadata?.title || null,
          runtime.metadata?.description || null,
          runtime.metadata?.alternates?.canonical || null,
          runtime.metadata?.robots || null,
          JSON.stringify(runtime.metadata || {}),
          JSON.stringify(runtime.jsonLd || []),
          JSON.stringify(runtime.stylesheets || []),
          JSON.stringify(runtime.inlineStyles || []),
          runtime.contentHtml || '',
          markdown,
          seo?.sitemap?.lastmod || null,
          seo?.sitemap?.changefreq || null,
          seo?.sitemap?.priority ? Number(seo.sitemap.priority) : null,
        ]
      );
      pageCount++;
    }

    const siteGlobals = fs.readFileSync(path.join(ROOT, 'content', 'site-globals.json'), 'utf8');
    await conn.execute(
      `INSERT INTO site_globals (config_key, config_json)
       VALUES ('default', ?)
       ON DUPLICATE KEY UPDATE config_json = VALUES(config_json)`,
      [siteGlobals]
    );

    const redirects = JSON.parse(fs.readFileSync(path.join(ROOT, 'seo', 'redirects.json'), 'utf8'));
    for (const redir of redirects) {
      await conn.execute(
        `INSERT INTO site_redirects (source_path, destination_path, permanent)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE destination_path = VALUES(destination_path), permanent = VALUES(permanent)`,
        [redir.source, redir.destination, redir.permanent ? 1 : 0]
      );
    }

    console.log(`Seeded ${pageCount} pages, site_globals, and ${redirects.length} redirects into MySQL.`);
  } finally {
    await conn.end();
  }
}

main().catch((err) => {
  console.error('MySQL seed failed:', err);
  process.exit(1);
});
