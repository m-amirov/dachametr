import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { pages, calculators, SITE } from '../scripts/render-mvp-pages.mjs';
const stage = 'dist', release = 'dist-release';
const read=(dir,file)=>readFileSync(path.join(dir,file),'utf8');
const files=Object.keys(pages);
const title = html => html.match(/<title>([^<]+)<\/title>/)?.[1];
const route=file=>file==='index.html'?'/':('/'+file.replace(/index\.html$/,''));
const hrefs=html=>[...html.matchAll(/(?:href|src)="(\/[^"#?]+)"/g)].map(m=>m[1]);
function validateLinks(dir,html){for(const href of hrefs(html)){const target=path.join(dir,href.replace(/^\//,'')+(href.endsWith('/')?'index.html':''));assert.ok(existsSync(target),`Broken ${href} in ${dir}`);}}
test('all seven preview pages have independent HTML, canonical, noindex and accessible content',()=>{
 const titles=new Set();for(const file of files){const h=read(stage,file);assert.ok(title(h));titles.add(title(h));assert.match(h,/<h1[^>]*>[^<]+/);assert.match(h,/<meta name="description" content="[^"<>]+"/);assert.ok(h.includes(`href="${SITE}${route(file)}"`));assert.match(h,/<meta name="robots" content="noindex, nofollow"/);validateLinks(stage,h);}
 assert.equal(titles.size,files.length);assert.equal(read(stage,'robots.txt').trim(),'User-agent: *\nDisallow: /');assert.ok(existsSync(path.join(stage,'proekt/index.html')));
});
test('release artifact contains only MVP static pages, correct canonicals and index policy',()=>{
 const titles=new Set();for(const file of files){const h=read(release,file);assert.ok(title(h));titles.add(title(h));assert.match(h,/<h1[^>]*>[^<]+/);assert.ok(h.includes(`href="${SITE}${route(file)}"`));assert.ok(h.includes(file==='404.html'?'content="noindex, nofollow"':'content="index, follow"'));validateLinks(release,h);}
 assert.equal(titles.size,files.length);assert.equal(existsSync(path.join(release,'proekt')),false);assert.equal(existsSync(path.join(release,'atlas')),false);assert.equal(existsSync(path.join(release,'favicon.svg')),true);
 assert.match(read(release,'robots.txt'),/Sitemap: https:\/\/dachametr\.ru\/sitemap\.xml/);assert.doesNotMatch(read(release,'robots.txt'),/Disallow: \/\s/);
 const sitemap=read(release,'sitemap.xml');assert.equal((sitemap.match(/<url>/g)??[]).length,files.length-1);for(const file of files.filter(x=>x!=='404.html'))assert.ok(sitemap.includes(`<loc>${SITE}${route(file)}</loc>`));const locations=[...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]);assert.deepEqual(locations.sort(),files.filter(x=>x!=='404.html').map(x=>SITE+route(x)).sort());
});
test('each calculator ships working form and unique useful explanation in HTML before JS',()=>{
 for(const c of calculators){const h=read(release,`${c.slug}/index.html`);assert.match(h,/<form id="quick-form"/);assert.match(h,/<input[^>]+name="length"/);assert.ok(h.includes(c.method));assert.ok(h.includes(c.example));assert.ok(h.includes(c.limit));assert.match(h,/<noscript>/);assert.doesNotMatch(h,/https?:\/\/mc\.yandex|metrika\/tag|yandex\.ru\/ads|googletagmanager|data-layer/);}
});
