// 北笑南欢 Service Worker：版本化缓存 + 本站静态资源 stale-while-revalidate + API 一律直连
// 升级缓存内容时务必递增版本号，activate 会自动清理旧版本缓存
const CACHE_NAME = 'bxnh-v1';

// 预缓存清单（相对路径，基于 sw.js 所在目录，即子路径 /beixiaonanhuan/）
const PRECACHE = [
  'index.html',
  'manifest.webmanifest',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'icons/icon-192-maskable.png',
  'icons/icon-512.png',
  'icons/icon-512-maskable.png',
  'js/emotion-ball/rings.js',
  'js/emotion-ball/emotions.js',
  'js/emotion-ball/ball.js',
  'js/emotion-ball/engine.js'
];

// 永不缓存的 API 域名：Supabase 数据接口与 PushPlus 微信推送
function isApiRequest(url) {
  return url.hostname.endsWith('supabase.co')
    || url.hostname === 'pushplus.plus'
    || url.hostname.endsWith('.pushplus.plus');
}

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (isApiRequest(url)) return;                 // API 请求：network-only，绝不缓存
  if (e.request.method !== 'GET') return;        // 非 GET 不接管
  if (url.origin !== self.location.origin) return; // 跨域静态资源（CDN 字体/图片）走浏览器默认
  // 本站静态资源：stale-while-revalidate
  e.respondWith(
    caches.match(e.request).then(cached => {
      const fetchPromise = fetch(e.request).then(resp => {
        if (resp && resp.ok) {
          const clone = resp.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(e.request, clone));
        }
        return resp;
      }).catch(() => cached); // 断网时回退到缓存
      return cached || fetchPromise;
    })
  );
});
