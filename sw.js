// Uygulamayı telefona kaydeder: ilk açılıştan sonra internetsiz çalışır.
// İnternet varsa güncel sürüm açılır, yoksa telefondaki kopya.
const DEPO = 'tuktuk-2';
const DOSYALAR = ['./', 'index.html', 'dersler.js', 'manifest.webmanifest', 'simge-180.png', 'simge-512.png'];
const YAZI = 'https://fonts.googleapis.com/css2?family=Baloo+2:wght@500;600;700;800&display=swap';

self.addEventListener('install', e => e.waitUntil((async () => {
  const d = await caches.open(DEPO);
  await d.addAll(DOSYALAR.map(u => new Request(u, { cache: 'reload' })));
  try { // yazı tipi inmezse uygulama telefonun kendi yazı tipiyle açılır
    const css = await fetch(YAZI, { signal: AbortSignal.timeout(8000) }), metin = await css.clone().text();
    await d.put(YAZI, css);
    await d.addAll([...new Set([...metin.matchAll(/url\((https:[^)]+)\)/g)].map(m => m[1]))]);
  } catch {}
  self.skipWaiting();
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('tuktuk-') && k !== DEPO) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const bizim = new URL(e.request.url).origin === location.origin;
  e.respondWith((async () => {
    const d = await caches.open(DEPO), eski = await d.match(e.request, { ignoreSearch: bizim });
    if (!bizim) return eski || fetch(e.request);
    const yeni = fetch(e.request, { cache: 'no-cache' }).then(async r => { if (r.ok) await d.put(e.request, r.clone()); return r; });
    if (!eski) return yeni;
    e.waitUntil(yeni.catch(() => {}));
    // önce internetteki güncel dosya; yoksa ya da 2,5 saniyede gelmezse telefondaki
    return Promise.race([yeni.then(r => r.ok ? r : eski, () => eski), new Promise(r => setTimeout(r, 2500, eski))]);
  })());
});
