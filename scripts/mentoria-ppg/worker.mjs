// Keep the canonical hostname in the browser. Only Pages owns the HTML.
const site = 'https://anavanzin.com';
const canonical = 'mentoria.anavanzin.com';
const legacyImages = new Set([
  'edelweiss-seal.png', 'edelweiss-flourish.png', 'edelweiss-flower.png',
  'engraving-hero.png', 'work-council.png',
]);

function pagesPath(path) {
  if (path === '/' || path === '/index.html') return '/mentoria/';
  if (path === '/assets/favicon-32.png' || path === '/fonts/fonts.css') return path;
  if (/^\/fonts\/[\w-]+\.woff2$/.test(path)) return path;
  if (/^\/assets\/mentoria\/[\w-]+\.png$/.test(path)) return path;
  const name = path.slice('/assets/'.length);
  if (path.startsWith('/assets/') && legacyImages.has(name)) return '/assets/mentoria/' + name;
  return null;
}

function error(status, headers = {}) {
  return new Response(null, {status, headers: {'Cache-Control': 'no-store', ...headers}});
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    // A separate, protected preview can opt into one exact host. No wildcard.
    const preview = url.host !== canonical;
    if (preview && url.host !== env?.PREVIEW_HOST) return error(404);
    const {method} = request;
    if (method !== 'GET' && method !== 'HEAD') return error(405, {Allow: 'GET, HEAD'});

    if (url.pathname === '/studio' || url.pathname === '/studio/') {
      return Response.redirect(site + '/studio/' + url.search, 301);
    }
    const path = pagesPath(url.pathname);
    if (!path) return error(404);

    // Construct a fresh request. Do not forward cookies, credentials or Host.
    const headers = new Headers();
    for (const name of ['If-None-Match', 'If-Modified-Since']) {
      const value = request.headers.get(name);
      if (value) headers.set(name, value);
    }
    let upstream;
    try {
      upstream = await fetch(site + path + url.search, {method, headers, redirect: 'manual'});
    } catch {
      return error(502);
    }
    // Refuse redirects (including a loop back to the canonical hostname).
    if (upstream.status !== 304 && !upstream.ok) {
      return error(upstream.status >= 400 ? upstream.status : 502);
    }
    const response = new Response(upstream.body, upstream);
    response.headers.delete('Set-Cookie');
    if (preview) response.headers.set('X-Robots-Tag', 'noindex');
    return response;
  },
};
