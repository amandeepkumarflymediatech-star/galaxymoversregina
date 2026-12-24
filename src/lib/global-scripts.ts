import fs from 'fs';
import path from 'path';
import type { RowDataPacket } from 'mysql2/promise';
import { getPool, isMySqlConfigured } from '@/lib/db';
import { getOrLoadCached, invalidateCacheKey } from '@/lib/server-cache';

export interface GlobalScriptsConfig {
  headScripts: string;
  bodyTopScripts: string;
  footerScripts: string;
  updatedAt?: string;
}

interface SiteGlobalRow extends RowDataPacket {
  config_json: GlobalScriptsConfig | string;
}

const FALLBACK_PATH = path.join(process.cwd(), 'content', 'global-scripts.json');

const DEFAULT_SCRIPTS: GlobalScriptsConfig = {
  headScripts: '',
  bodyTopScripts: '',
  footerScripts: '',
};

export async function getGlobalScripts(): Promise<GlobalScriptsConfig> {
  return getOrLoadCached('globals:scripts', async () => {
    if (isMySqlConfigured()) {
      try {
        const pool = getPool();
        const [rows] = await pool.execute<SiteGlobalRow[]>(
          `SELECT config_json FROM site_globals WHERE config_key = 'global_scripts' LIMIT 1`
        );
        if (rows.length > 0) {
          const raw = rows[0].config_json;
          const parsed = typeof raw === 'string' ? (JSON.parse(raw) as GlobalScriptsConfig) : raw;
          return {
            headScripts: parsed.headScripts || '',
            bodyTopScripts: parsed.bodyTopScripts || '',
            footerScripts: parsed.footerScripts || '',
            updatedAt: parsed.updatedAt,
          };
        }
      } catch (err) {
        console.warn('[MySQL] Falling back to local global-scripts.json:', err instanceof Error ? err.message : err);
      }
    }

    if (fs.existsSync(FALLBACK_PATH)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(FALLBACK_PATH, 'utf8')) as GlobalScriptsConfig;
        return {
          headScripts: parsed.headScripts || '',
          bodyTopScripts: parsed.bodyTopScripts || '',
          footerScripts: parsed.footerScripts || '',
          updatedAt: parsed.updatedAt,
        };
      } catch {
        return DEFAULT_SCRIPTS;
      }
    }

    return DEFAULT_SCRIPTS;
  });
}

export async function saveGlobalScripts(input: Partial<GlobalScriptsConfig>): Promise<GlobalScriptsConfig> {
  const nextConfig: GlobalScriptsConfig = {
    headScripts: input.headScripts || '',
    bodyTopScripts: input.bodyTopScripts || '',
    footerScripts: input.footerScripts || '',
    updatedAt: new Date().toISOString(),
  };

  if (isMySqlConfigured()) {
    const pool = getPool();
    await pool.execute(
      `INSERT INTO site_globals (config_key, config_json)
       VALUES ('global_scripts', ?)
       ON DUPLICATE KEY UPDATE config_json = VALUES(config_json)`,
      [JSON.stringify(nextConfig)]
    );
  }

  fs.mkdirSync(path.dirname(FALLBACK_PATH), { recursive: true });
  fs.writeFileSync(FALLBACK_PATH, JSON.stringify(nextConfig, null, 2), 'utf8');
  invalidateCacheKey('globals:scripts');

  return nextConfig;
}

export interface ParsedHeadTag {
  tag: 'script' | 'meta' | 'link' | 'style' | 'noscript';
  attrs: Record<string, string | boolean>;
  content: string;
}

function parseAttributes(attrStr: string): Record<string, string | boolean> {
  const attrs: Record<string, string | boolean> = {};
  const regex = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(attrStr)) !== null) {
    const name = match[1];
    const value = match[2] ?? match[3] ?? match[4];
    attrs[name] = value !== undefined ? value : true;
  }
  return attrs;
}

export function parseHeadSnippet(html: string): ParsedHeadTag[] {
  if (!html || !html.trim()) return [];
  const tags: ParsedHeadTag[] = [];
  const cleaned = html.replace(/<!--[\s\S]*?-->/g, '');
  const tagRegex = /<(script|style|noscript|meta|link)\b([^>]*?)(?:\/>|>([\s\S]*?)<\/\1>|>)/gi;
  let match: RegExpExecArray | null;
  while ((match = tagRegex.exec(cleaned)) !== null) {
    const tag = match[1].toLowerCase() as ParsedHeadTag['tag'];
    const attrs = parseAttributes(match[2] || '');
    const content = (match[3] || '').trim();
    tags.push({ tag, attrs, content });
  }
  return tags;
}
