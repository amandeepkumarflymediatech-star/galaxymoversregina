import http from 'node:http';
import next from 'next';
import { shouldRedirectTo404 } from './src/lib/url-guard.mjs';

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

    handle(req, res);
  });

  server.listen(port, hostname, () => {
    const displayHost = hostname === '0.0.0.0' ? 'localhost' : hostname;
    console.log(`> Ready on http://${displayHost}:${port} (${dev ? 'dev' : 'production'})`);
  });
});
