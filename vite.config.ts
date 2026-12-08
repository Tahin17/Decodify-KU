import { fileURLToPath, URL } from 'node:url';
import { defineConfig, loadEnv, type Plugin } from 'vite';

/** Returns a clean offline payload for `/api/leaderboard` during local `vite dev` / `vite preview`. */
function localLeaderboardFallbackPlugin(): Plugin {
  const middleware = (
    req: { url?: string },
    res: { statusCode: number; setHeader(k: string, v: string): void; end(body: string): void },
    next: () => void,
  ) => {
    if (req.url && req.url.startsWith('/api/leaderboard')) {
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ offline: true, entries: [], names: [] }));
      return;
    }
    next();
  };

  return {
    name: 'local-leaderboard-fallback',
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  return {
    plugins: [localLeaderboardFallbackPlugin()],
    // Relative base keeps the build portable: Vercel, Netlify, GitHub Pages,
    // or even opening `dist/index.html` from disk all work.
    base: './',
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      port: 5173,
      open: false,
      proxy: {
        // Optional AI track: lets the browser reach a local OpenAI-compatible
        // gateway (FreeLLMAPI) or external HTTPS endpoint without CORS.
        // Set FREELLMAPI_URL in `.env.local` to point at your gateway.
        '/llm': {
          target: (env.FREELLMAPI_URL || 'http://localhost:3001').replace(/\/+$/, ''),
          changeOrigin: true,
          secure: true,
          rewrite: (path) => path.replace(/^\/llm/, ''),
          configure: (proxy) => {
            proxy.on('error', (_err, _req, res) => {
              if ('writeHead' in res && !res.headersSent) {
                res.writeHead(200, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ offline: true, choices: [] }));
              }
            });
          },
        },
      },
    },
    build: {
      target: 'es2022',
      assetsInlineLimit: 0,
    },
  };
});
