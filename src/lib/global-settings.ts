import fs from 'fs';
import path from 'path';
import type { RowDataPacket } from 'mysql2/promise';
import { getPool, isMySqlConfigured } from '@/lib/db';
import { getOrLoadCached, invalidateCacheKey } from '@/lib/server-cache';
import defaultGlobals from '../../content/site-globals.json';

export type SiteGlobalsConfig = typeof defaultGlobals;

interface SiteGlobalRow extends RowDataPacket {
  config_json: SiteGlobalsConfig | string;
}

const GLOBALS_PATH = path.join(process.cwd(), 'content', 'site-globals.json');

export async function getSiteGlobalsAsync(): Promise<SiteGlobalsConfig> {
  return getOrLoadCached('globals:default', async () => {
    if (isMySqlConfigured()) {
      try {
        const pool = getPool();
        const [rows] = await pool.execute<SiteGlobalRow[]>(
          `SELECT config_json FROM site_globals WHERE config_key = 'default' LIMIT 1`
        );
        if (rows.length > 0) {
          const raw = rows[0].config_json;
          return typeof raw === 'string' ? (JSON.parse(raw) as SiteGlobalsConfig) : raw;
        }
      } catch (err) {
        console.warn('[MySQL] Falling back to local site-globals.json:', err instanceof Error ? err.message : err);
      }
    }

    if (fs.existsSync(GLOBALS_PATH)) {
      try {
        return JSON.parse(fs.readFileSync(GLOBALS_PATH, 'utf8')) as SiteGlobalsConfig;
      } catch {
        return defaultGlobals;
      }
    }

    return defaultGlobals;
  });
}

export async function saveSiteGlobals(nextGlobals: SiteGlobalsConfig): Promise<SiteGlobalsConfig> {
  if (isMySqlConfigured()) {
    const pool = getPool();
    await pool.execute(
      `INSERT INTO site_globals (config_key, config_json)
       VALUES ('default', ?)
       ON DUPLICATE KEY UPDATE config_json = VALUES(config_json)`,
      [JSON.stringify(nextGlobals)]
    );
  }

  fs.mkdirSync(path.dirname(GLOBALS_PATH), { recursive: true });
  fs.writeFileSync(GLOBALS_PATH, JSON.stringify(nextGlobals, null, 2), 'utf8');
  invalidateCacheKey('globals:default');
  return nextGlobals;
}
