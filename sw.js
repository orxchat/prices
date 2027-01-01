const VERSION = 'attar-sales-v4';
const LIB = 'https://cdnjs.cloudflare.com/ajax/libs/html5-qrcode/2.3.8/html5-qrcode.min.js';

// أول تثبيت: بيحفظ الصفحة والشعار والمكتبة على الموبايل
self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    const scope = self.registration.scope;
    const files = ['', 'index.html', 'manifest.json', 'logo.png'].map(p => new URL(p, scope).href);
    await Promise.all(files.map(u => cache.add(u).catch(() => {})));
    await cache.add(LIB).catch(() => {});
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  // المنتجات بتتسحب من التطبيق نفسه، مش من الكاش
  // المنتجات بتتسحب من التطبيق نفسه مباشرة، مش من الكاش
  if (url.hostname === 'api.github.com' || url.hostname === 'raw.githubusercontent.com') return;

  // فتح الصفحة: الشبكة الأول، ولو مفيش نت يفتح النسخة المحفوظة فورًا
  if (e.request.mode === 'navigate'){
    e.respondWith((async () => {
      const cache = await caches.open(VERSION);
      try{
        const res = await fetch(e.request);
        if (res.ok) cache.put(new URL('index.html', self.registration.scope).href, res.clone());
        return res;
      }catch(err){
        const cached = await cache.match(new URL('index.html', self.registration.scope).href);
        return cached || new Response('offline', {status: 503});
      }
    })());
    return;
  }

  // باقي الملفات (شعار، مكتبة الكاميرا): من الكاش أولًا، وبيتحدّث في الخلفية
  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const cached = await cache.match(e.request, {ignoreSearch: true});
    const network = fetch(e.request).then(res => {
      if (res.ok) cache.put(e.request, res.clone());
      return res;
    }).catch(() => null);
    if (cached){ network; return cached; }
    return (await network) || new Response('offline', {status: 503});
  })());
});
