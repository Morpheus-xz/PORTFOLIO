import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite'
import { loadDotEnv } from './scripts/fetch-stats.mjs';
import { refreshStats } from './server/stats-service.mjs';

const liveStats = () => ({
  name: 'portfolio-live-stats',
  configureServer(server) {
    server.middlewares.use('/api/stats', async (req, res) => {
      res.setHeader('Cache-Control', 'no-store, max-age=0');
      res.setHeader('Content-Type', 'application/json');
      if (req.method !== 'GET') { res.statusCode = 405; res.setHeader('Allow', 'GET'); res.end(); return; }
      try {
        await loadDotEnv();
        res.end(JSON.stringify(await refreshStats()));
      } catch {
        res.statusCode = 503;
        res.end(JSON.stringify({ error: 'Stats refresh unavailable' }));
      }
    });
  },
});

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, '.', '');
    return {
      server: {
        port: 3000,
        host: '0.0.0.0',
      },
      plugins: [react(), tailwindcss(), liveStats()],
      assetsInclude: ['**/*.glb'],
      define: {
        'process.env.API_KEY': JSON.stringify(env.GEMINI_API_KEY),
        'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY)
      },
      resolve: {
        alias: {
          '@': path.resolve(__dirname, '.'),
        }
      }
    };
});
