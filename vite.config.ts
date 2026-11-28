import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'url';
import fs from 'fs';
import path from 'path';

function cleanUrlRoutingPlugin(): Plugin {
  return {
    name: 'zailo-clean-urls',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const urlPath = (req.url || '/').split('?')[0];
        if (urlPath.endsWith('.html') && urlPath !== '/index.html') {
          const clean = urlPath.replace(/\.html$/, '') || '/';
          res.statusCode = 301;
          res.setHeader('Location', clean);
          res.end();
          return;
        }
        next();
      });
    },
    configurePreviewServer(server) {
      const distDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'dist');
      server.middlewares.use((req, res, next) => {
        const rawUrl = req.url || '/';
        const [pathname, query] = rawUrl.split('?');
        // Redirect legacy *.html requests to clean extensionless URL with 301
        if (pathname.endsWith('.html')) {
          const target = pathname === '/index.html' ? '/' : pathname.replace(/\.html$/, '');
          res.statusCode = 301;
          res.setHeader('Location', query ? `${target}?${query}` : target);
          res.end();
          return;
        }
        // Serve static pre-rendered HTML for clean extensionless routes (/pdf-editor -> dist/pdf-editor.html)
        if (pathname !== '/' && !path.extname(pathname)) {
          const cleanSlug = pathname.replace(/^\/+|\/+$/g, '');
          const candidate = path.join(distDir, `${cleanSlug}.html`);
          if (fs.existsSync(candidate)) {
            res.statusCode = 200;
            res.setHeader('Content-Type', 'text/html; charset=utf-8');
            res.end(fs.readFileSync(candidate, 'utf-8'));
            return;
          }
        }
        next();
      });
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    cleanUrlRoutingPlugin(),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  worker: {
    format: 'es',
  },
  server: {
    port: 5001,
    host: true,
    watch: {
      usePolling: true,
      interval: 100,
    },
    headers: {
      'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
    },
  },
  preview: {
    port: 5001,
    host: true,
    headers: {
      'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
    },
  },
  build: {
    chunkSizeWarningLimit: 1500,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('react') || id.includes('react-dom')) {
              return 'react-core';
            }
            if (id.includes('lucide-react')) {
              return 'icons';
            }
            if (id.includes('heic2any')) {
              return 'heic2any';
            }
            if (id.includes('exifr')) {
              return 'exifr';
            }
            if (id.includes('jszip')) {
              return 'jszip';
            }
            return 'vendor';
          }
        },
      },
    },
  },
});
