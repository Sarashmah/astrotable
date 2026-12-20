import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Dual-mode Astrotable plugin:
 * - In `vite dev`: serves `src/app.html` cleanly at `/` with full React Fast Refresh HMR.
 * - In `vite build`: packages the IIFE JS bundle + CSS inline into a 100% self-contained,
 *   zero-CORS standalone `index.html` (written to both `dist/index.html` and root `index.html`)
 *   so users can double-click `index.html` directly via `file://` without a local server.
 */
function standaloneIndexHtmlPlugin(): Plugin {
  return {
    name: 'astrotable-standalone-html',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const rawUrl = (req as { url?: string }).url;
        const url = rawUrl?.split('?')[0];
        if (url === '/' || url === '/index.html') {
          const templatePath = path.resolve(__dirname, 'src/app.html');
          const rawHtml = fs.readFileSync(templatePath, 'utf-8');
          server
            .transformIndexHtml(rawUrl || '/', rawHtml)
            .then((transformed) => {
              res.statusCode = 200;
              res.setHeader('Content-Type', 'text/html; charset=utf-8');
              res.end(transformed);
            })
            .catch(next);
          return;
        }
        next();
      });
    },
    closeBundle() {
      const distDir = path.resolve(__dirname, 'dist');
      const assetsDir = path.join(distDir, 'assets');
      if (!fs.existsSync(assetsDir)) return;

      const files = fs.readdirSync(assetsDir);
      const jsFile = files.find((f) => f.endsWith('.js'));
      const cssFile = files.find((f) => f.endsWith('.css'));
      if (!jsFile) return;

      const jsCode = fs
        .readFileSync(path.join(assetsDir, jsFile), 'utf-8')
        .replace(/<\/script/gi, '<\\/script')
        .replace(/<!--/g, '<\\!--');
      const cssCode = cssFile
        ? fs.readFileSync(path.join(assetsDir, cssFile), 'utf-8').replace(/<\/style/gi, '<\\/style')
        : '';

      const templatePath = path.resolve(__dirname, 'src/app.html');
      const templateHtml = fs.readFileSync(templatePath, 'utf-8');

      // Remove dev module script & inline CSS + classic non-module IIFE JS (zero file:// CORS issues).
      // Use replacer functions (() => ...) so '$' sequences inside minified JS/CSS are NEVER interpreted!
      let standalone = templateHtml.replace(
        /<script\s+type="module"\s+src="\/src\/main\.tsx"><\/script>/i,
        ''
      );
      if (cssCode) {
        standalone = standalone.replace('</head>', () => `    <style>\n${cssCode}\n    </style>\n  </head>`);
      }
      standalone = standalone.replace(
        '</body>',
        () => `    <script>\n${jsCode}\n    </script>\n  </body>`
      );

      fs.writeFileSync(path.join(distDir, 'index.html'), standalone, 'utf-8');
      fs.writeFileSync(path.resolve(__dirname, 'index.html'), standalone, 'utf-8');
    },
  };
}

export default defineConfig(({ command }) => ({
  base: './',
  plugins: [react(), tailwindcss(), standaloneIndexHtmlPlugin()],
  define:
    command === 'build'
      ? { 'process.env.NODE_ENV': JSON.stringify('production') }
      : undefined,
  build: {
    cssCodeSplit: false,
    assetsInlineLimit: 100000000,
    rollupOptions: {
      input: path.resolve(__dirname, 'src/main.tsx'),
      output: {
        format: 'iife',
        name: 'AstrotableApp',
        inlineDynamicImports: true,
        entryFileNames: 'assets/astrotable.js',
        assetFileNames: 'assets/astrotable.[ext]',
      },
    },
  },
  server: {
    port: 5173,
    host: true,
  },
}));
