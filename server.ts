import dns from 'node:dns/promises';
import net from 'node:net';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { createServer as createViteServer } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const low = ip.toLowerCase();
    if (low === '::1' || low === '::') return true;
    if (low.startsWith('fc') || low.startsWith('fd') || low.startsWith('fe80')) return true;
    if (low.startsWith('::ffff:')) return isPrivateIp(low.slice(7));
    return false;
  }
  return true;
}

async function assertSafeUrl(rawUrl: string): Promise<URL> {
  const normalized = rawUrl.trim().replace(/^webcal:\/\//i, 'https://');
  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    throw new Error('Please enter a valid calendar URL.');
  }
  if (parsed.protocol !== 'https:') {
    throw new Error('Only HTTPS (or webcal://) calendar URLs are supported.');
  }
  if (parsed.hostname === 'localhost' || parsed.hostname.endsWith('.local') || parsed.hostname.endsWith('.internal')) {
    throw new Error('Private or local network URLs are not allowed.');
  }
  if (net.isIP(parsed.hostname) && isPrivateIp(parsed.hostname)) {
    throw new Error('Private IP addresses are not allowed.');
  }
  const records = await dns.lookup(parsed.hostname, { all: true });
  if (!records.length || records.some((r) => isPrivateIp(r.address))) {
    throw new Error('Calendar URL resolves to a restricted network address.');
  }
  return parsed;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.post('/api/fetch-ics', async (req, res) => {
    const urlInput = typeof req.body?.url === 'string' ? req.body.url : '';
    if (!urlInput || urlInput.length > 2048) {
      res.status(400).json({ error: 'A valid .ics subscription URL is required.' });
      return;
    }

    try {
      const targetUrl = await assertSafeUrl(urlInput);
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 7000);
      try {
        const upstream = await fetch(targetUrl.toString(), {
          method: 'GET',
          headers: {
            Accept: 'text/calendar, text/plain;q=0.9, */*;q=0.1',
            'User-Agent': 'DaymarkCalendarSync/1.0',
          },
          redirect: 'error',
          signal: controller.signal,
        });
        if (!upstream.ok) {
          res.status(502).json({ error: `Calendar server returned HTTP ${upstream.status}.` });
          return;
        }
        const text = await upstream.text();
        if (text.length > 2 * 1024 * 1024) {
          res.status(413).json({ error: 'Calendar feed is larger than the 2 MB limit.' });
          return;
        }
        if (!text.includes('BEGIN:VCALENDAR') || !text.includes('VEVENT')) {
          res.status(422).json({ error: 'The URL did not return a valid .ics calendar with events.' });
          return;
        }
        res.json({ ics: text });
      } finally {
        clearTimeout(timeout);
      }
    } catch (err) {
      const message =
        err instanceof Error && err.name === 'AbortError'
          ? 'Calendar feed request timed out.'
          : err instanceof Error
            ? err.message
            : 'Unable to fetch calendar feed.';
      res.status(400).json({ error: message });
    }
  });

  const httpServer = http.createServer(app);

  if (!IS_PROD) {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: null,
      },
      appType: 'spa',
    });
    // Vite 8 still calls transport.connect() in /@vite/client even when server.ws is false,
    // which causes "WebSocket closed without opened" against port 24678 in middleware mode.
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result) return next();
        const patched = result.code
          .replace(
            /transport\.connect\(createHMRHandler\(handleMessage\)\);?/,
            '/* HMR WebSocket disabled in middleware mode */'
          )
          .replace(
            /else throw new SendBeforeConnectError\("send was called before connect"\);/g,
            'else return;'
          )
          .replace(
            /else throw new SendBeforeConnectError\("invoke was called before connect"\);/g,
            'else return;'
          );
        res.setHeader('Content-Type', 'application/javascript');
        res.setHeader('Cache-Control', 'no-store');
        res.send(patched);
      } catch (err) {
        next(err);
      }
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

void startServer();
