// Turns the design file (HiFi.dc.html) into a small Preact app:
// template -> h() calls at build time, component logic kept as is, CSS extracted.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { parseDocument } from 'htmlparser2';

const SRC = process.argv[2];
const raw = readFileSync(SRC, 'utf8');

const MEDIA = {
  '33938c2a323d5b61fa9151f3df5795ea': '/media/mantu.webp',
  '8c1a53733159899ba8ab46194941f512': '/media/littlebig.webp',
  '3b6512a14ca7bdc93295c5fe646ef1fe': '/media/tchek.webp',
  'e387c7979bcdb354fdb5517e9504b9fd': '/media/pernod.svg',
  '2248e67778b55900d5c5e2a5e6845087': '/media/lemlist.svg',
  '232fed0ec1cda4f1c33f1bb0517369dd': '/media/dust.svg',
  '74edb4f7e30c9ba9ce49e3f4ee327bce': '/media/attio.svg',
  'e2f7e9c0081c5c06f7954f886d962c6b': '/media/screamingfrog.webp',
  'ba28dd151ea2df49d46cc37e95feea75': '/media/alexia.webp',
  '872e576777f7eae160e82a4aced62eb5': '/media/sagrada.webp',
  '978ab1c116ea53c29ef229204efaa221': '/media/hero-2.webp',
  '40080fff1a391b96fb3545d1c293f84f': '/media/me.webp',
  '3a70ac17dee79a3ff5c04f746222e842': '/media/point.webp',
  '1acaf9cbc8786117b389186969147190': '/media/Baptiste-Barloy-CV.pdf',
  '394f135b53971a9b59222f4e0be2be9d': '/media/hero-idle-2.mp4',
  'b5036c2d243a8baa7827a5d00ed301e3': '/media/hero-wave-2.mp4',
  '0f0b4b918f5ec88de7f11e0040756259': '/media/point.mp4',
};
let src = raw.replace(/\/_blob\/([0-9a-f]{32})/g, (m, id) => {
  if (!MEDIA[id]) throw new Error('unmapped media ' + id);
  return MEDIA[id];
});

const between = (s, a, b) => { const i = s.indexOf(a); const j = s.indexOf(b, i + a.length); if (i < 0 || j < 0) throw new Error('missing ' + a); return s.slice(i + a.length, j); };
const helmet = between(src, '<helmet>', '</helmet>');
const css = between(helmet, '<style>', '</style>');
const template = between(src, '</helmet>', '</x-dc>');
const script = between(src, 'data-dc-script', '</script>').replace(/^[^>]*>/, '');

// ---- template -> code ----
const doc = parseDocument(template, { lowerCaseTags: false, lowerCaseAttributeNames: false, recognizeSelfClosing: true, decodeEntities: true });
const J = JSON.stringify;
function expr(path, scope) {
  const head = path.split('.')[0];
  return scope.includes(head) ? path : 'v.' + path;
}
function interp(text, scope) {
  const parts = []; let last = 0; const re = /\{\{\s*([\w.$]+)\s*\}\}/g; let m;
  while ((m = re.exec(text))) { if (m.index > last) parts.push(J(text.slice(last, m.index))); parts.push(expr(m[1], scope)); last = re.lastIndex; }
  if (last < text.length) parts.push(J(text.slice(last)));
  return parts;
}
function attrValue(val, scope) {
  const parts = interp(val, scope);
  if (parts.length === 0) return '""';
  if (parts.length === 1) return parts[0];
  return parts.map(p => p.startsWith('"') ? p : `(${p} ?? "")`).join('+');
}
const EVENT = { onFocus: 'onfocusin', onBlur: 'onfocusout' };
function node(n, scope) {
  if (n.type === 'text') {
    const parts = interp(n.data, scope);
    return parts.length ? parts : [];
  }
  if (n.type === 'comment') return [];
  if (n.type !== 'tag' && n.type !== 'script' && n.type !== 'style') return [];
  const tag = n.name;
  if (tag === 'sc-for') {
    const list = attrValue(n.attribs.list, scope); const as = n.attribs.as;
    const inner = kids(n, [...scope, as]);
    return [`(${list} || []).map((${as}) => [${inner.join(',')}])`];
  }
  if (tag === 'sc-if') {
    const cond = attrValue(n.attribs.value, scope);
    return [`(${cond}) ? [${kids(n, scope).join(',')}] : null`];
  }
  const props = [];
  if (tag === 'img' && !(n.attribs.ref || '').includes('setPic')) props.push('"loading": "lazy"', '"decoding": "async"');
  for (const [k, val] of Object.entries(n.attribs)) {
    if (k.startsWith('hint-')) continue;
    const name = EVENT[k] || k;
    props.push(`${J(name)}: ${val === '' ? 'true' : attrValue(val, scope)}`);
  }
  return [`h(${J(tag)}, {${props.join(',')}}${kids(n, scope).map(c => ',' + c).join('')})`];
}
function kids(n, scope) { return (n.children || []).flatMap(c => node(c, scope)); }
const body = kids(doc, []);
const tplCode = `function tpl(v) { return [${body.join(',\n')}]; }`;

// ---- footer video loads only when the footer gets near ----
let logic = script;
const ftFetch = "fetch('/media/point.mp4')";
if (!logic.includes(ftFetch)) throw new Error('footer fetch not found');
{
  const i = logic.indexOf(ftFetch); const end = logic.indexOf('.catch(() => {});', i) + '.catch(() => {});'.length;
  logic = logic.slice(0, i) + 'const ftLoad = () => ' + logic.slice(i, end) + ' const pre = new IntersectionObserver(es => { if (es[es.length - 1].isIntersecting) { pre.disconnect(); ftLoad(); } }, { rootMargin: "900px" }); pre.observe(c); this.ftPre = pre;' + logic.slice(end);
}
if (!logic.includes('this.ftPre = pre')) throw new Error('footer lazy hook not inserted');

const app = `import { h, Component as PreactComponent, hydrate } from 'preact';
class DCLogic extends PreactComponent { render() { return tpl(this.renderVals()); } }
${tplCode}
${logic}
export { Component as App };
if (typeof window !== 'undefined' && !globalThis.__SSR) hydrate(h(Component, {}), document.getElementById('app'));
`;
mkdirSync('build', { recursive: true });
writeFileSync('build/app.jsx', app);
writeFileSync('build/site.css', css);
console.log('template nodes', body.length, 'css', css.length, 'logic', logic.length);
