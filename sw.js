const CACHE = 'flow-app-v1';
const ASSETS = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];

self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(keys => Promise.all(keys.filter(k => (k.startsWith('flow-app-') || k.startsWith('muzakkir-app-')) && k !== CACHE).map(k => caches.delete(k))))
  .then(() => self.clients.claim())));

async function share(request) {
  const form = await request.formData();
  const cache = await caches.open('flow-share');
  const add = (body, name) => cache.put('./shared/' + crypto.randomUUID(), new Response(body, { headers: { 'x-name': encodeURIComponent(name), 'Content-Type': body.type || 'text/plain' } }));
  const files = form.getAll('files').filter(f => f.size);
  for (const f of files) await add(f, f.name || 'shared-file');
  const text = ['title', 'text', 'url'].map(k => form.get(k)).filter(Boolean).join('\n');
  if (text && !files.length) await add(new Blob([text], { type: 'text/plain' }), '');
  return Response.redirect('./', 303);
}

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  if (e.request.method === 'POST' && url.pathname.endsWith('/share')) return e.respondWith(share(e.request));
  if (e.request.method !== 'GET') return;
  // الشبكة أولاً ليصل أي تحديث، والنسخة المخزنة عند انقطاع الإنترنت
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return res;
  }).catch(async () => await caches.match(e.request, { ignoreSearch: true }) || caches.match('index.html')));
});
