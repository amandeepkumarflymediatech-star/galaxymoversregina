import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import next from 'next';
import { shouldRedirectTo404 } from './src/lib/url-guard.mjs';

const PUBLIC_ASSETS_DIR = path.resolve(process.cwd(), 'public', 'assets');

const MIME_TYPES = {
  '.avif': 'image/avif',
  '.css': 'text/css; charset=utf-8',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

function tryServeRuntimeAsset(req, res, rawUrl, method) {
  if (method !== 'GET' && method !== 'HEAD') return false;
  let pathname = '';
  try {
    pathname = decodeURIComponent(new URL(rawUrl, 'http://localhost').pathname);
  } catch {
    return false;
  }
  if (!pathname.startsWith('/assets/')) return false;

  const relPath = pathname.slice('/assets/'.length).replace(/\/+$/, '');
  if (!relPath || relPath.includes('\\') || relPath.includes('\0')) return false;

  const resolved = path.resolve(PUBLIC_ASSETS_DIR, relPath);
  if (resolved !== PUBLIC_ASSETS_DIR && !resolved.startsWith(`${PUBLIC_ASSETS_DIR}${path.sep}`)) {
    return false;
  }

  let stat;
  try {
    stat = fs.statSync(resolved);
  } catch {
    return false;
  }
  if (!stat.isFile()) return false;

  const ext = path.extname(resolved).toLowerCase();
  res.statusCode = 200;
  res.setHeader('Content-Type', MIME_TYPES[ext] || 'application/octet-stream');
  res.setHeader('Content-Length', stat.size);
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (method === 'HEAD') {
    res.end();
    return true;
  }

  const stream = fs.createReadStream(resolved);
  stream.on('error', () => {
    if (!res.headersSent) {
      res.statusCode = 500;
    }
    res.end();
  });
  stream.pipe(res);
  return true;
}

function parseCliArgs(argv) {
  let dev = false;
  let hostname = process.env.HOSTNAME || '0.0.0.0';
  let port = Number(process.env.PORT || 3000);

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--dev' || arg === '-d') {
      dev = true;
    } else if ((arg === '-p' || arg === '--port') && argv[i + 1]) {
      port = Number(argv[++i]) || port;
    } else if (arg.startsWith('--port=')) {
      port = Number(arg.slice('--port='.length)) || port;
    } else if ((arg === '-H' || arg === '--hostname') && argv[i + 1]) {
      hostname = argv[++i];
    } else if (arg.startsWith('--hostname=')) {
      hostname = arg.slice('--hostname='.length);
    }
  }

  return { dev, hostname, port };
}

const { dev, hostname, port } = parseCliArgs(process.argv.slice(2));
const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

app.prepare().then(() => {
  const server = http.createServer((req, res) => {
    const method = (req.method || 'GET').toUpperCase();
    const rawUrl = req.url || '/';

    if ((method === 'GET' || method === 'HEAD') && shouldRedirectTo404(rawUrl)) {
      res.statusCode = 302;
      res.setHeader('Location', '/404/');
      res.setHeader('Cache-Control', 'no-store');
      res.end();
      return;
    }

    if (tryServeRuntimeAsset(req, res, rawUrl, method)) {
      return;
    }

    handle(req, res);
  });

  server.listen(port, hostname, () => {
    const displayHost = hostname === '0.0.0.0' ? 'localhost' : hostname;
    console.log(`> Ready on http://${displayHost}:${port} (${dev ? 'dev' : 'production'})`);
  });
});
