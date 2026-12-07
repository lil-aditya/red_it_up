import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));

// Local-only preview: real game logic on an in-memory store, mocked Devvit client.
const mockApi = (): Plugin => ({
  name: 'wick-mock-api',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      if (!req.url?.startsWith('/api/')) return next();
      server
        .ssrLoadModule(here('./mock-api.ts'))
        .then((mod) => mod.handle(req, res))
        .catch((err) => {
          console.error(err);
          res.statusCode = 500;
          res.end(String(err));
        });
    });
  },
});

export default defineConfig({
  root: here('../../src/client'),
  publicDir: false,
  plugins: [react(), tailwind(), mockApi()],
  resolve: { alias: { '@devvit/web/client': here('./devvit-client.ts') } },
  server: { port: 5200, strictPort: true, fs: { allow: [here('../..')] } },
});
