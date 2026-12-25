import { onRequest } from './functions/api/[[path]]';

interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(colName?: string): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  run(): Promise<{ success: boolean; meta?: { changes?: number } }>;
}

interface D1Database {
  prepare(query: string): D1PreparedStatement;
}

interface AssetsFetcher {
  fetch(input: Request | URL | string): Promise<Response>;
}

interface WorkerEnv {
  DB: D1Database;
  ASSETS: AssetsFetcher;
  ADMIN_PASSCODE?: string;
  SESSION_SECRET?: string;
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
      const subPath = url.pathname.replace(/^\/api\/?/, '').replace(/\/+$/, '');
      const pathSegments = subPath ? subPath.split('/') : [];

      return onRequest({
        request,
        env,
        params: { path: pathSegments },
      });
    }

    return env.ASSETS.fetch(request);
  },
};
