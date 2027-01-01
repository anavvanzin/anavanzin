import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import worker from '../scripts/mentoria-ppg/worker.mjs';

const canonical = 'https://mentoria.anavanzin.com';
const pages = 'https://anavanzin.com';
const request = (path, init) => new Request(canonical + path, init);
const html = readFileSync(new URL('../mentoria/index.html', import.meta.url), 'utf8');

test('Mentoria uses a standalone Worker entry with no static copy of the page', () => {
  const require = createRequire(import.meta.url);
  const {unstable_readConfig} = require('wrangler');
  const dir = new URL('../scripts/mentoria-ppg/', import.meta.url);
  const config = unstable_readConfig({config: fileURLToPath(new URL('wrangler.jsonc', dir))}, {hideWarnings: true});
  assert.equal(config.name, 'mentoria-ppg');
  assert.equal(config.main, fileURLToPath(new URL('worker.mjs', dir)));
  assert.equal(config.assets, undefined);
  assert.equal(config.pages_build_output_dir, undefined);
});

test('Mentoria serves Pages HTML unchanged and keeps the query and public cache headers', async t => {
  const upstream = t.mock.method(globalThis, 'fetch', async () => new Response(html, {
    headers: {'Content-Type': 'text/html', ETag: '"v2"', 'Cache-Control': 'must-revalidate', 'Set-Cookie': 'ignored=1'},
  }));
  for (const path of ['/', '/index.html']) {
    const response = await worker.fetch(request(path + '?utm_source=guia', {headers: {
      Cookie: 'ignored=1', Authorization: 'ignored', 'If-None-Match': '"v1"',
    }}));
    const [url, init] = upstream.mock.calls.at(-1).arguments;
    assert.equal(url, pages + '/mentoria/?utm_source=guia');
    assert.equal(init.method, 'GET');
    assert.equal(init.redirect, 'manual');
    assert.deepEqual([...init.headers], [['if-none-match', '"v1"']]);
    assert.equal(await response.text(), html);
    assert.equal(response.headers.get('etag'), '"v2"');
    assert.equal(response.headers.get('cache-control'), 'must-revalidate');
    assert.equal(response.headers.has('set-cookie'), false);
  }
});

test('Mentoria resolves all current local resources and the five historic PNG paths', async t => {
  const upstream = t.mock.method(globalThis, 'fetch', async () => new Response(null));
  const resources = new Set(Array.from(html.matchAll(/(?:src|href)="(\/[^"]+)"/g), m => m[1]));
  // Before #197 lands, the two relative Studio links are handled by the redirect test.
  resources.delete('/studio');
  const css = readFileSync(new URL('../fonts/fonts.css', import.meta.url), 'utf8');
  for (const [, name] of css.matchAll(/url\(\.\/([\w.-]+\.woff2)\)/g)) resources.add('/fonts/' + name);
  const illustrations = [...resources].filter(path => path.startsWith('/assets/mentoria/'));
  assert.equal(illustrations.length, 5);
  for (const path of [...resources, ...illustrations.map(p => p.replace('/mentoria/', '/'))]) {
    const response = await worker.fetch(request(path + '?v=1', {method: 'HEAD'}));
    const [url, init] = upstream.mock.calls.at(-1).arguments;
    assert.equal(response.status, 200, path);
    const expected = resources.has(path) ? path : path.replace('/assets/', '/assets/mentoria/');
    assert.equal(url, pages + expected + '?v=1');
    assert.equal(init.method, 'HEAD');
    assert.equal(response.body, null);
  }
});

test('Mentoria keeps both Studio shortcuts on the main domain', async t => {
  const upstream = t.mock.method(globalThis, 'fetch', async () => new Response(null));
  for (const path of ['/studio', '/studio/']) {
    const response = await worker.fetch(request(path + '?ref=mentoria'));
    assert.equal(response.status, 301);
    assert.equal(response.headers.get('location'), pages + '/studio/?ref=mentoria');
  }
  assert.equal(upstream.mock.callCount(), 0);
});

test('Mentoria rejects unrelated hosts, paths and writes without contacting Pages', async t => {
  const upstream = t.mock.method(globalThis, 'fetch', async () => new Response(null));
  for (const path of ['/_state', '/assets/other.png', '/assets/mentoria/index.html', '/fonts/index.html', '//example.org/']) {
    assert.equal((await worker.fetch(request(path))).status, 404);
  }
  assert.equal((await worker.fetch(new Request('https://example.org/'))).status, 404);
  for (const method of ['POST', 'PUT', 'DELETE']) {
    const response = await worker.fetch(request('/', {method}));
    assert.equal(response.status, 405);
    assert.equal(response.headers.get('allow'), 'GET, HEAD');
  }
  assert.equal(upstream.mock.callCount(), 0);
});

test('Mentoria preview requires an exact opt-in and still uses the published origin', async t => {
  const upstream = t.mock.method(globalThis, 'fetch', async () => new Response(html));
  const review = new Request('https://review.example.org/');
  assert.equal((await worker.fetch(review)).status, 404);
  const response = await worker.fetch(review, {PREVIEW_HOST: 'review.example.org'});
  assert.equal(response.headers.get('x-robots-tag'), 'noindex');
  assert.equal(upstream.mock.calls[0].arguments[0], pages + '/mentoria/');
});

test('Mentoria passes 304 and missing assets through, without following origin redirects', async t => {
  const upstream = t.mock.method(globalThis, 'fetch', async () => new Response(null, {status: 304}));
  assert.equal((await worker.fetch(request('/'))).status, 304);
  upstream.mock.mockImplementation(async () => new Response('missing', {status: 404}));
  assert.equal((await worker.fetch(request('/assets/mentoria/missing.png'))).status, 404);
  upstream.mock.mockImplementation(async () => Response.redirect(canonical, 302));
  const redirect = await worker.fetch(request('/'));
  assert.equal(redirect.status, 502);
  assert.equal(redirect.headers.has('location'), false);
  upstream.mock.mockImplementation(async () => { throw new Error('offline'); });
  const offline = await worker.fetch(request('/'));
  assert.equal(offline.status, 502);
  assert.equal(offline.headers.get('cache-control'), 'no-store');
});

test('Mentoria preserves the three historic fragments in the page and its identical mirror', () => {
  const mirror = readFileSync(new URL('../av-os-staging/mentoria/index.html', import.meta.url), 'utf8');
  assert.equal(mirror, html);
  for (const [section, alias] of [['formatos', 'mentoria'], ['acervos', 'guia'], ['pratica', 'casos']]) {
    const id = 'id="' + alias + '"';
    assert.equal(html.split(id).length, 2);
    const start = html.indexOf('id="' + section + '"');
    assert.ok(start >= 0 && html.slice(start, html.indexOf('</section>', start)).includes(id), alias);
  }
});
