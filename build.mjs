// Builds the static site into dist/: pre-rendered HTML, one small JS file, inline CSS, fonts and media.
import { build, transform } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, cpSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { h } from 'preact';
import { renderToString } from 'preact-render-to-string';

const SITE = 'https://baptistebarloy.com';
const TITLE = 'Baptiste Barloy – Digital Marketing Lead in Barcelona';
const DESC = 'Digital marketing lead in Barcelona driving digital transformation, demand generation and AI-powered growth: websites, SEO / GEO, paid ads, data & CRM and analytics.';

rmSync('dist', { recursive: true, force: true });
mkdirSync('dist', { recursive: true });
cpSync('public', 'dist', { recursive: true });

// client bundle
const client = await build({ entryPoints: ['build/app.jsx'], bundle: true, minify: true, format: 'iife', target: ['es2020'], write: false, legalComments: 'none' });
// every /media file gets ?v=<content hash>, so a replaced file is never served from an old cache
const mediaHash = {};
const ver = (txt) => txt.replace(/\/media\/([\w.-]+\.(?:webp|mp4|svg|pdf|png|jpg))(?!\?v=)/g, (m, f) => {
  try { mediaHash[f] ??= createHash('sha256').update(readFileSync(`public/media/${f}`)).digest('hex').slice(0, 8); } catch { return m; }
  return `/media/${f}?v=${mediaHash[f]}`;
});
const js = ver(client.outputFiles[0].text);
const jsName = `app.${createHash('sha256').update(js).digest('hex').slice(0, 10)}.js`;
writeFileSync(`dist/${jsName}`, js);

// server render
await build({ entryPoints: ['build/app.jsx'], bundle: true, format: 'esm', platform: 'node', outfile: 'build/app.node.mjs', external: ['preact'], logLevel: 'error' });
globalThis.__SSR = true;
const { App } = await import(`./build/app.node.mjs?${Date.now()}`);
const markup = renderToString(h(App, {}));

const fonts = [
  ['Host Grotesk', 'host-grotesk', [400, 500, 600]],
  ['Instrument Sans', 'instrument-sans', [400, 500, 600]],
  ['Nanum Pen Script', 'nanum-pen-script', [400]],
].flatMap(([fam, file, ws]) => ws.map(w => `@font-face{font-family:'${fam}';font-style:normal;font-weight:${w};font-display:swap;src:url(/fonts/${file}-latin-${w}-normal.woff2) format('woff2')}`)).join('');
const css = (await transform(fonts + readFileSync('build/site.css', 'utf8'), { loader: 'css', minify: true })).code;

const ld = { '@context': 'https://schema.org', '@type': 'Person', name: 'Baptiste Barloy', jobTitle: 'Digital Marketing Lead', url: SITE + '/', address: { '@type': 'PostalAddress', addressLocality: 'Barcelona', addressCountry: 'ES' }, sameAs: ['https://www.linkedin.com/in/baptiste-barloy-991621129/'], knowsLanguage: ['fr', 'en', 'es'], knowsAbout: ['Digital transformation', 'Demand generation', 'AI & automation', 'Websites', 'SEO', 'GEO', 'Paid advertising', 'CRM', 'Analytics'] };

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${TITLE}</title>
<meta name="description" content="${DESC}">
<link rel="canonical" href="${SITE}/">
<meta name="theme-color" content="#fdfcf9">
<meta property="og:type" content="profile">
<meta property="og:url" content="${SITE}/">
<meta property="og:title" content="${TITLE}">
<meta property="og:description" content="${DESC}">
<meta property="og:image" content="${SITE}/og.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preload" href="/fonts/host-grotesk-latin-600-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/fonts/instrument-sans-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/media/hero-2.webp" as="image">
<script>if('scrollRestoration' in history&&!location.hash)history.scrollRestoration='manual';</script>
<script>(function(){var d=document.documentElement;function f(){var w=innerWidth,h=innerHeight;if(w<=820){['--zp','--zh','--zc','--hh'].forEach(function(k){d.style.removeProperty(k)});return}var zp=Math.min(1,w/1240),s=Math.max(.5,Math.min(1,w/1240,h/940));d.style.setProperty('--zp',zp);d.style.setProperty('--zh',s/zp);d.style.setProperty('--zc',Math.max(1,.94/s));d.style.setProperty('--hh',Math.max(940,Math.round(h/s))+'px')}f();addEventListener('resize',f)})()</script>
<style>${css}</style>
<script type="application/ld+json">${JSON.stringify(ld)}</script>
</head>
<body>
<div id="app">${markup}</div>
<script src="/${jsName}" defer></script>
<script>window.va=window.va||function(){(window.vaq=window.vaq||[]).push(arguments)};</script>
<script defer src="/_vercel/insights/script.js"></script>
</body>
</html>
`;
writeFileSync('dist/index.html', ver(html));
writeFileSync('dist/robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
writeFileSync('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${SITE}/</loc></url></urlset>\n`);
console.log('html', html.length, 'js', js.length, jsName, 'css', css.length);
