import { defineConfig } from 'vite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { copyFileSync, writeFileSync } from 'node:fs';
import { pages, SITE } from './scripts/render-mvp-pages.mjs';
const root = path.dirname(fileURLToPath(import.meta.url));
const localRelease = (outDir) => ({
  name: 'dachametr-local-release-artifact',
  transformIndexHtml(html, ctx) {
    if (ctx.path === '/404.html' || ctx.filename.endsWith('/404.html')) return html;
    return html.replace('content="noindex, nofollow"','content="index, follow"');
  },
  closeBundle() {
    // Creates local candidate files only. It never deploys, performs network
    // actions, changes DNS or submits a site to a search engine.
    copyFileSync(path.join(root,'public/favicon.svg'),path.join(outDir,'favicon.svg'));
    writeFileSync(path.join(outDir,'robots.txt'),`User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
    const routes=Object.keys(pages).filter(p=>p!=='404.html').map(p=>p==='index.html'?'/':'/'+p.replace(/index\.html$/,''));
    writeFileSync(path.join(outDir,'sitemap.xml'),`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${routes.map(route=>`  <url><loc>${SITE}${route}</loc></url>`).join('\n')}\n</urlset>\n`);
  },
});
export default defineConfig(({ mode }) => {
  const release = mode === 'mvp-release';
  const output = release ? 'dist-release' : 'dist';
  const entryFiles = [...Object.keys(pages), ...(release?[]:['proekt/index.html'])];
  return {
    // The rich historical Atlas assets are retained only in local preview.
    publicDir: release ? false : 'public',
    plugins: release ? [localRelease(path.join(root,output))] : [],
    build: {
      target: 'es2022', outDir: output,
      rolldownOptions: {
        input: Object.fromEntries(entryFiles.map(file => [file.replace(/\/index\.html$|\.html$/g, ''), path.resolve(root, file)])),
      },
    },
  };
});
