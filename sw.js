const PREFIX = "degree-dojo/degree-dojo-"
const CACHE = PREFIX + "d6a1bab7f4db"
const FILES = ["/degree-dojo/404.html","/degree-dojo/404/","/degree-dojo/_next/static/0GjYzxaQnHVOumg2eiAg8/_buildManifest.js","/degree-dojo/_next/static/0GjYzxaQnHVOumg2eiAg8/_ssgManifest.js","/degree-dojo/_next/static/chunks/176-347d4789887a66b2.js","/degree-dojo/_next/static/chunks/255-aeb6f52cf8a64ec9.js","/degree-dojo/_next/static/chunks/276-2b497a85e0d8535f.js","/degree-dojo/_next/static/chunks/4bd1b696-c023c6e3521b1417.js","/degree-dojo/_next/static/chunks/app/_not-found/page-8bf854eda23c53ab.js","/degree-dojo/_next/static/chunks/app/layout-4c4af6322f6866d8.js","/degree-dojo/_next/static/chunks/app/learn/page-5547f4da05b89c17.js","/degree-dojo/_next/static/chunks/app/make/page-416d6a7e1888befa.js","/degree-dojo/_next/static/chunks/app/page-67db9b934ea0ccdb.js","/degree-dojo/_next/static/chunks/app/play/page-cfc65fceab6f9c2a.js","/degree-dojo/_next/static/chunks/app/stats/page-c2b672a5d0fed957.js","/degree-dojo/_next/static/chunks/framework-28b60818f5cffd83.js","/degree-dojo/_next/static/chunks/main-a6d2cf6a5e3ee1e4.js","/degree-dojo/_next/static/chunks/main-app-ce4db0960ef00834.js","/degree-dojo/_next/static/chunks/pages/_app-7d307437aca18ad4.js","/degree-dojo/_next/static/chunks/pages/_error-cb2a52f75f2162e2.js","/degree-dojo/_next/static/chunks/polyfills-42372ed130431b0a.js","/degree-dojo/_next/static/chunks/webpack-e275d30f249c1375.js","/degree-dojo/_next/static/css/54c7042faea281ca.css","/degree-dojo/_next/static/media/237112afbd3190a4-s.woff2","/degree-dojo/_next/static/media/7126c0d1a3fbc117-s.p.woff2","/degree-dojo/_next/static/media/e33138f8064ef3ad-s.woff2","/degree-dojo/icons/icon-192.png","/degree-dojo/icons/icon-512.png","/degree-dojo/","/degree-dojo/index.txt","/degree-dojo/learn/","/degree-dojo/learn/index.txt","/degree-dojo/make/","/degree-dojo/make/index.txt","/degree-dojo/manifest.json","/degree-dojo/play/","/degree-dojo/play/index.txt","/degree-dojo/stats/","/degree-dojo/stats/index.txt"]

self.addEventListener('install', (e) => {
  self.skipWaiting()
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((u) => new Request(u, { cache: 'reload' })))))
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (e) => {
  const { request } = e
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return
  const cached = () => caches.match(request, { ignoreSearch: true })
  // ファイル名に内容のハッシュが付くものだけキャッシュ優先。ページは新しいものを優先する
  e.respondWith(
    request.url.includes('/_next/static/')
      ? cached().then((r) => r ?? fetch(request))
      : fetch(request).catch(async () => (await cached()) ?? Response.error()),
  )
})
