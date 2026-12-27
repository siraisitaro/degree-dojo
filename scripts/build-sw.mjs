// ビルド結果の全ファイルを先読みする Service Worker を作る。初回表示のあとは圏外でも使える。
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

const OUT = 'out'
const base = process.env.NEXT_PUBLIC_BASE_PATH ?? ''

const files = readdirSync(OUT, { recursive: true, withFileTypes: true })
  .filter((d) => d.isFile() && d.name !== 'sw.js')
  .map((d) => join(d.parentPath, d.name))
  .sort()

const hash = createHash('sha256')
for (const f of files) hash.update(f).update(readFileSync(f))

const urls = files.map((f) => `${base}/${relative(OUT, f).split(sep).join('/').replace(/(^|\/)index\.html$/, '$1')}`)

writeFileSync(
  join(OUT, 'sw.js'),
  `const PREFIX = ${JSON.stringify(`degree-dojo${base}-`)}
const CACHE = PREFIX + ${JSON.stringify(hash.digest('hex').slice(0, 12))}
const FILES = ${JSON.stringify(urls)}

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
`,
)
console.log(`sw.js: ${urls.length} files`)
