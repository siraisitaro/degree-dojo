// 実際に鳴らした周波数だけから答えを割り出し、画面の正解と一致するかを確かめる。
// 先に NEXT_PUBLIC_BASE_PATH=/degree-dojo npm run build。要 playwright。
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, existsSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { extname, join } from 'node:path'
const { chromium } = createRequire(import.meta.url)('playwright')

const BASE = '/degree-dojo'
const SHOTS = process.env.SHOTS
if (SHOTS) mkdirSync(SHOTS, { recursive: true })
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2', '.txt': 'text/plain' }
const server = createServer((req, res) => {
  const { pathname } = new URL(req.url, 'http://x')
  let f = pathname.startsWith(`${BASE}/`) ? join('out', decodeURIComponent(pathname.slice(BASE.length))) : ''
  if (f && existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html')
  if (!f || !existsSync(f)) return res.writeHead(404).end()
  res.writeHead(200, { 'content-type': TYPES[extname(f)] ?? 'application/octet-stream' }).end(readFileSync(f))
})
await new Promise((r) => server.listen(0, r))
const root = `http://localhost:${server.address().port}${BASE}`

const browser = await chromium.launch({ args: ['--autoplay-policy=user-gesture-required'] })

async function open(path = '/', { scheme = 'light', width = 360, height = 740, storage } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, colorScheme: scheme, hasTouch: true, deviceScaleFactor: 2 })
  context.setDefaultTimeout(8000)
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  await page.addInitScript((s) => {
    if (s && !localStorage.getItem('degreeDojo_v1')) localStorage.setItem('degreeDojo_v1', s)
    window.__log = []
    const start = OscillatorNode.prototype.start
    OscillatorNode.prototype.start = function (t) {
      window.__log.push({ f: this.frequency.value, t })
      return start.call(this, t)
    }
  }, storage && JSON.stringify(storage))
  await page.goto(root + path)
  return { page, context, errors }
}
const shot = (page, name) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}.png` })
const settings = (o) => ({ attempts: [], settings: { tempo: 'fast', keyMode: 'every', ...o } })

const DEG = { 0: 1, 2: 2, 4: 3, 5: 4, 7: 5, 9: 6, 11: 7 }
const mod = (n) => ((n % 12) + 12) % 12

/** 鳴った音 → 答え */
function listen(log, mode) {
  const groups = []
  for (const { f, t } of log) {
    const midi = Math.round(69 + 12 * Math.log2(f / 440))
    const g = groups.find((x) => Math.abs(x.t - t) < 0.01)
    if (g) g.notes.push(midi)
    else groups.push({ t, notes: [midi] })
  }
  groups.sort((a, b) => a.t - b.t)
  const key = Math.min(...groups[0].notes)
  const answers = groups.slice(4).map(({ notes }) => {
    const bass = Math.min(...notes)
    const degree = DEG[mod(bass - key)]
    if (mode === 'note') return `${degree}`
    const has = (n) => notes.some((x) => mod(x - bass) === n)
    const minor = has(6) ? 'dim' : has(3) ? 'm' : ''
    return degree + minor + (has(11) ? '△7' : has(10) ? (minor ? '7' : '(7)') : '')
  })
  return { key: mod(key), answers }
}

async function round(mode, level, { wrongFirst = false, height } = {}) {
  const { page, context, errors } = await open('/', { height, storage: settings({ lastMode: mode }) })
  await page.locator(`a[href*="mode=${mode}&level=${level}"]`).click()
  const keys = new Set()
  for (let n = 1; n <= 10; n++) {
    await page.getByLabel(`10問中 ${n}問目`).waitFor()
    await page.waitForFunction((k) => window.__log.length >= k, mode === 'note' ? 17 : mode === 'chord' ? 20 : 32)
    const { key, answers } = listen(await page.evaluate(() => window.__log.splice(0)), mode)
    keys.add(key)
    assert.equal(answers.length, mode === 'prog' ? 4 : 1)
    if (n === 1) await shot(page, `${mode}-key`)
    const pads = page.locator('button[aria-label]:not([disabled])')
    await pads.first().waitFor()
    if (n === 1) await shot(page, `${mode}-ask`)
    const wrong = wrongFirst && n === 1
    for (const a of answers) {
      const label = wrong ? (a === '1' ? '4' : '1') : a // 間違いの例は7thなしのレベルだけで使う
      await page.getByRole('button', { name: label, exact: true }).click()
    }
    if (mode === 'prog') await page.getByRole('button', { name: '答え合わせ' }).click()
    const verdict = await page.locator('section p').first().textContent()
    if (wrong) assert.match(verdict, /×|4つ中/)
    else assert.match(verdict, /○/, `${mode} Lv${level + 1} 問${n}: ${answers} → ${verdict}`)
    const box = await page.getByRole('button', { name: n === 10 ? '結果を見る' : '次の問題' }).boundingBox()
    assert.ok(box.y + box.height <= page.viewportSize().height, '次へ進むボタンが画面の外')
    if (n <= 2) await shot(page, `${mode}-${wrong ? 'wrong' : 'right'}`)
    await page.evaluate(() => (window.__log.length = 0))
    await page.getByRole('button', { name: n === 10 ? '結果を見る' : '次の問題' }).click()
  }
  assert.ok(keys.size > 2, 'キーが変わっていない')
  await page.getByRole('button', { name: 'もう10問' }).waitFor()
  await shot(page, `${mode}-result`)
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('degreeDojo_v1')).attempts.length)
  assert.equal(saved, mode === 'prog' ? 40 : 10)
  // 戻るボタンで一覧に戻れる
  await page.goBack()
  await page.getByRole('heading', { name: 'ディグリー道場' }).waitFor()
  assert.deepEqual(errors, [])
  await context.close()
  return `${mode} Lv.${level + 1}: 10問、鳴った音と正解が一致`
}

async function pages() {
  const now = Date.now()
  const attempts = Array.from({ length: 120 }, (_, i) => ({
    t: now - (i % 9) * 86400000, mode: 'chord', level: 2, a: ['1', '4', '2m', '6m', '5', '3m'][i % 6], g: ['1', i % 4 ? '4' : '2m', i % 3 ? '4' : '2m', '6m', '5', i % 5 ? '3m' : '1'][i % 6],
  }))
  for (const scheme of ['light', 'dark']) {
    for (const width of [320, 360]) {
      const { page, context, errors } = await open('/', { scheme, width, storage: { attempts, settings: { lastMode: 'chord', lastLevel: { note: 0, chord: 2, prog: 0 } } } })
      for (const [name, tab] of [['home', '練習'], ['learn', '学ぶ'], ['stats', '成績']]) {
        await page.getByRole('link', { name: tab, exact: true }).click()
        await page.locator(`a[aria-current=page]:text-is("${tab}")`).waitFor()
        await page.locator('h1').waitFor()
        const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
        assert.ok(over <= 0, `${name} ${width}px で横にはみ出す: ${over}px`)
        if (width === 360) {
          await shot(page, `${name}-${scheme}`)
          if (SHOTS && scheme === 'light') await page.screenshot({ path: `${SHOTS}/${name}-full.png`, fullPage: true })
        }
      }
      await page.getByRole('link', { name: '学ぶ', exact: true }).click()
      await page.getByRole('button', { name: '4m', exact: true }).click()
      await page.getByText('Fm', { exact: true }).first().waitFor()
      assert.deepEqual(errors, [])
      await context.close()
    }
  }
  return '各画面: 320/360px、明暗で表示崩れ・エラーなし'
}

async function directAndOffline() {
  const { page, context, errors } = await open('/play/?mode=note&level=3')
  await page.getByRole('button', { name: '音を出して始める' }).click()
  await page.getByLabel('10問中 1問目').waitFor()
  await page.waitForFunction(() => window.__log.length >= 17)
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.waitForFunction(() => navigator.serviceWorker.controller)
  assert.deepEqual(errors, [])
  await context.setOffline(true)
  for (const p of ['/', '/learn/', '/stats/', '/play/?mode=chord&level=1']) {
    await page.goto(root + p)
    await page.locator('h1').waitFor()
  }
  await page.getByRole('button', { name: '音を出して始める' }).click()
  await page.getByLabel('10問中 1問目').waitFor()
  await context.close()
  return '直接開いても始められる / オフラインで全画面が動く'
}

const jobs = [
  () => round('note', 2, { wrongFirst: true }),
  () => round('note', 3),
  () => round('chord', 4),
  () => round('chord', 5, { wrongFirst: true, height: 620 }),
  () => round('prog', 3, { wrongFirst: true, height: 620 }),
  pages,
  directAndOffline,
]
const done = await Promise.allSettled(jobs.map((j) => j()))
for (const d of done) console.log(d.status === 'fulfilled' ? `ok  ${d.value}` : `NG  ${d.reason.message}`)
await browser.close()
server.close()
process.exit(done.every((d) => d.status === 'fulfilled') ? 0 : 1)
