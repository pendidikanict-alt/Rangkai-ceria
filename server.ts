import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { createServer as createViteServer } from 'vite';
import 'dotenv/config';
import { onRequest } from './functions/api/[[path]].ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dataDir = path.resolve(__dirname, '.data');
fs.mkdirSync(dataDir, { recursive: true });
const dbPath = path.resolve(dataDir, 'rangkai-ayat.db');
const sqlite = new DatabaseSync(dbPath);
sqlite.exec('PRAGMA foreign_keys = ON;');

const schemaSql = fs.readFileSync(path.resolve(__dirname, 'cloudflare/schema.sql'), 'utf-8');
sqlite.exec(schemaSql);

// Thin D1-compatible adapter over Node's built-in node:sqlite DatabaseSync
// so local preview runs the exact same API code as Cloudflare Pages Functions.
function createD1Adapter(db: DatabaseSync) {
  return {
    prepare(query: string) {
      let boundValues: unknown[] = [];
      const stmtObj = {
        bind(...values: unknown[]) {
          boundValues = values;
          return stmtObj;
        },
        async first<T = Record<string, unknown>>(colName?: string): Promise<T | null> {
          const stmt = db.prepare(query);
          const row = stmt.get(...(boundValues as never[])) as Record<string, unknown> | undefined;
          if (!row) return null;
          if (colName) return (row[colName] as T) ?? null;
          return row as T;
        },
        async all<T = Record<string, unknown>>(): Promise<{ results: T[] }> {
          const stmt = db.prepare(query);
          const rows = stmt.all(...(boundValues as never[])) as T[];
          return { results: rows };
        },
        async run(): Promise<{ success: boolean; meta?: { changes?: number } }> {
          const stmt = db.prepare(query);
          const info = stmt.run(...(boundValues as never[]));
          return { success: true, meta: { changes: Number(info.changes ?? 0) } };
        },
      };
      return stmtObj;
    },
  };
}

const d1Adapter = createD1Adapter(sqlite);

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  // Route all /api/* requests directly to the Cloudflare Pages Function handler
  app.all('/api/*', async (req, res) => {
    try {
      const protocol = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'https';
      const host = (req.headers['x-forwarded-host'] as string) || req.headers.host || 'localhost:3000';
      const fullUrl = `${protocol}://${host}${req.originalUrl}`;

      const headers = new Headers();
      for (const [k, v] of Object.entries(req.headers)) {
        if (typeof v === 'string') headers.set(k, v);
        else if (Array.isArray(v)) headers.set(k, v.join(', '));
      }

      const method = req.method.toUpperCase();
      let bodyBuf: Buffer | undefined;
      if (method !== 'GET' && method !== 'HEAD') {
        const chunks: Buffer[] = [];
        for await (const chunk of req) {
          chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        }
        if (chunks.length > 0) {
          bodyBuf = Buffer.concat(chunks);
        }
      }

      const webRequest = new Request(fullUrl, {
        method,
        headers,
        body: bodyBuf
          ? bodyBuf.buffer.slice(bodyBuf.byteOffset, bodyBuf.byteOffset + bodyBuf.byteLength) as ArrayBuffer
          : undefined,
      });

      const webResponse = await onRequest({
        request: webRequest,
        env: {
          DB: d1Adapter,
          ADMIN_PASSCODE: process.env.ADMIN_PASSCODE,
          SESSION_SECRET: process.env.SESSION_SECRET,
        },
        params: {},
      });

      res.status(webResponse.status);
      webResponse.headers.forEach((value, key) => {
        if (key.toLowerCase() === 'set-cookie') {
          res.append('Set-Cookie', value);
        } else {
          res.setHeader(key, value);
        }
      });
      const buf = Buffer.from(await webResponse.arrayBuffer());
      res.send(buf);
    } catch (err) {
      console.error('Server API bridge error:', err);
      res.status(500).json({ error: 'Terjadi kesalahan pada server.' });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (isProd) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  } else {
    const hmrEnabled = process.env.ENABLE_HMR === 'true' && process.env.DISABLE_HMR !== 'true';
    if (!hmrEnabled) {
      // Vite 8 still injects /@vite/client and attempts a ws://...:24678 connection
      // in middlewareMode even with hmr: false / ws: false. Serve a tiny WebSocket-free
      // shim that preserves CSS injection and no-op import.meta.hot stubs.
      app.get('/@vite/client', (_req, res) => {
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== '.' && url[0] !== '/') return url;
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return \`\${pathname}?\${queryToInject}\${search ? '&' + search.slice(1) : ''}\${hash || ''}\`;
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    decline() {},
    on() {},
    off() {},
    send() {},
  };
}
export class ErrorOverlay {}
`);
      });
    }
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: hmrEnabled,
        ws: hmrEnabled ? undefined : false,
        watch: hmrEnabled ? {} : null,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`Rangkai Ayat Ceria server ready on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
