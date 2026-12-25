import { onRequest } from '../functions/api/[[path]].ts';

interface AssetsFetcher {
  fetch(request: Request): Promise<Response>;
}

interface WorkerEnv {
  DB: Parameters<typeof onRequest>[0]['env']['DB'];
  ASSETS: AssetsFetcher;
  ADMIN_PASSCODE?: string;
  SESSION_SECRET?: string;
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname.startsWith('/api/')) {
      return onRequest({
        request,
        env: {
          DB: env.DB,
          ADMIN_PASSCODE: env.ADMIN_PASSCODE,
          SESSION_SECRET: env.SESSION_SECRET,
        },
        params: {},
      });
    }

    return env.ASSETS.fetch(request);
  },
};
