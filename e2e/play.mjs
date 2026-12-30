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
// ROOT=https://... を渡すと公開版をテストする
const root = process.env.ROOT ?? `http://localhost:${server.address().port}${BASE}`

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
      // 打楽器(sine)とメロディ(triangle)は、コードの判定に使わない
      if (this.type === 'custom') window.__log.push({ f: this.frequency.value, t })
      return start.call(this, t)
    }
  }, storage && JSON.stringify(storage))
  await page.goto(root + path)
  return { page, context, errors }
}
const shot = (page, name) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}.png` })
const settings = (o) => ({ attempts: [], settings: { tempo: 'fast', keyMode: 'every', autoNext: false, ...o } })

const DEG = { 0: 1, 2: 2, 4: 3, 5: 4, 7: 5, 9: 6, 11: 7 }
const mod = (n) => ((n % 12) + 12) % 12

/** 鳴った音 → 答え */
function listen(log, mode, cue = 4, knownKey) {
  const groups = []
  for (const { f, t } of log) {
    const midi = Math.round(69 + 12 * Math.log2(f / 440))
    const g = groups.find((x) => Math.abs(x.t - t) < 0.01)
    if (g) g.notes.push(midi)
    else groups.push({ t, notes: [midi] })
  }
  groups.sort((a, b) => a.t - b.t)
  const key = knownKey ?? Math.min(...groups[0].notes)
  const answers = groups.slice(cue).map(({ notes }) => {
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
    if (mode !== 'prog') {
      const pad = await page.getByRole('button', { name: /^1(△7)?(（.*）)?$/ }).boundingBox()
      assert.ok(pad.y + pad.height <= box.y, '段がボタンに隠れている')
    }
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

/** おまかせ → 正解で自動的に進む → 同じキーでは短い基準 → 間違えたら止まって聴き比べ */
async function flow() {
  // 単音 Lv.1 を卒業済みにして、おまかせがコード Lv.1 を選ぶようにする
  const attempts = Array.from({ length: 20 }, () => ({ t: 0, mode: 'note', level: 0, a: '1', g: '1' }))
  const { page, context, errors } = await open('/', { storage: { ...settings({ keyMode: 'session', autoNext: true }), attempts } })
  const log = () => page.evaluate(() => window.__log.splice(0))
  await page.getByRole('link', { name: /おまかせで練習 コード Lv.1/ }).click()
  await page.waitForFunction(() => window.__log.length >= 20)
  const first = listen(await log(), 'chord')
  await page.getByRole('button', { name: first.answers[0], exact: true }).click()

  // 触らなくても2問目へ。基準は1のコードだけ
  await page.getByLabel('10問中 2問目').waitFor()
  await page.waitForFunction(() => window.__log.length >= 8)
  const second = listen(await log(), 'chord', 1)
  assert.equal(second.key, first.key)
  assert.equal(second.answers.length, 1)
  const [a] = second.answers

  // 低音だけ = 答えの根音とそのオクターブ上
  await page.getByRole('button', { name: '低音だけ' }).click()
  await page.waitForFunction(() => window.__log.length >= 2)
  const bass = (await log()).map(({ f }) => mod(Math.round(69 + 12 * Math.log2(f / 440)) - first.key))
  assert.deepEqual(bass.map((s) => `${DEG[s]}`), [a[0], a[0]])

  // 間違えたら自動では進まない
  const wrong = a === '1' ? '4' : '1'
  await page.getByRole('button', { name: wrong, exact: true }).click()
  await page.waitForTimeout(1800)
  assert.ok(await page.getByLabel('10問中 2問目').isVisible(), '間違えたのに進んだ')
  await log()
  await page.getByRole('button', { name: '聴き比べる' }).click()
  await page.getByText(`♪ 自分の答え ${wrong}`).waitFor()
  await shot(page, 'flow-compare')
  await page.getByText(`♪ 正解 ${a}`).waitFor()
  assert.deepEqual(listen(await log(), 'chord', 0, first.key).answers, [wrong, a])
  await page.getByText('番号を押すと').waitFor()
  await page.getByRole('button', { name: '5', exact: true }).or(page.getByRole('button', { name: /^5（/ })).click()
  await page.waitForFunction(() => window.__log.length >= 4)
  assert.deepEqual(listen(await log(), 'chord', 0, first.key).answers, ['5'])

  // 正解しても、聴き直したら自動では進まない
  await page.getByRole('button', { name: '次の問題' }).click()
  await page.waitForFunction(() => window.__log.length >= 8)
  const third = listen(await log(), 'chord', 1)
  await page.getByRole('button', { name: third.answers[0], exact: true }).click()
  await page.getByRole('button', { name: 'もう一度' }).click()
  await page.waitForTimeout(1800)
  assert.ok(await page.getByLabel('10問中 3問目').isVisible(), '聴き直したのに進んだ')

  // 自動で進む前に抜けても、裏で鳴り出さない
  await page.getByRole('button', { name: '次の問題' }).click()
  await page.waitForFunction(() => window.__log.length >= 12)
  const fourth = listen((await log()).slice(4), 'chord', 1)
  await page.getByRole('button', { name: fourth.answers[0], exact: true }).click()
  await page.getByRole('button', { name: '終える' }).click()
  await page.getByRole('button', { name: 'もう10問' }).waitFor()
  await page.waitForTimeout(1600)
  assert.equal((await log()).length, 0, '抜けたのに鳴った')
  assert.deepEqual(errors, [])
  await context.close()
  return 'おまかせ・自動送り・短い基準・低音だけ・聴き比べ'
}

/** 出題の設定: ずっと + 選んだキーだけ + 選んだ番号だけ。10問でキーが変わり、途中で終えても結果が出る */
async function custom({ mode, items, extra, questions, ...opts }) {
  const { page, context, errors } = await open('/', { ...opts, storage: settings({ keyMode: 'session', lastMode: mode }) })
  const tap = (name) => page.getByRole('button', { name, exact: true }).click()
  await page.getByText('10問、キー全部、速い').click()
  await tap('ずっと')
  await tap('自分で選ぶ')
  await tap('D')
  await tap('G')
  await tap('C')
  await page.getByText('ずっと、キーD・G、速い').waitFor()
  await shot(page, `settings-${opts.width ?? 360}`)
  const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  assert.ok(over <= 0, `設定が横に ${over}px はみ出す`)

  const range = page.getByRole('group', { name: '出る番号' })
  for (const b of await range.getByRole('button', { pressed: true }).all().then((x) => x.reverse())) await b.click()
  await page.getByText('つ以上選ぶと始められます').waitFor()
  for (const i of items) await range.getByRole('button', { name: i, exact: true }).click()
  if (extra) await page.getByText('7thの響きにする').click()
  await page.reload() // 選んだものは残る
  await page.getByText('ずっと、キーD・G、速い').waitFor()
  const start = page.getByRole('link', { name: `この${items.length}つで練習` })
  await start.scrollIntoViewIfNeeded()
  await shot(page, `custom-${mode}`)
  await start.click()

  const size = mode === 'prog' ? 4 : 1
  const keys = []
  const heard = new Set()
  for (let n = 1; n <= questions; n++) {
    await page.getByLabel(`${n}問目`, { exact: true }).waitFor()
    const cue = n % 10 === 1 ? 4 : 1 // キーが変わった問題だけ 1→4→5→1 が鳴る
    const voices = extra ? 5 : 4
    await page.waitForFunction((k) => window.__log.length >= k, cue * 4 + size * voices)
    const { key, answers } = listen(await page.evaluate(() => window.__log.splice(0)), mode, cue)
    keys.push(key)
    assert.equal(answers.length, size)
    for (const a of answers) {
      heard.add(a.replace(/△7$|\(7\)$/, '').replace(/m7$/, 'm'))
      await page.getByRole('button', { name: a, exact: true }).click()
    }
    if (size === 4) await tap('答え合わせ')
    assert.match(await page.locator('section p').first().textContent(), /○/)
    await page.evaluate(() => (window.__log.length = 0))
    if (n === questions) await tap('終える')
    else await tap('次の問題')
  }
  assert.ok([...heard].every((h) => items.includes(h)), `選んでいない番号が出た: ${[...heard]}`)
  assert.ok(keys.every((k) => k === 2 || k === 7), `選んでいないキーが出た: ${keys}`)
  assert.ok(keys.every((k, i) => i === 0 || (k !== keys[i - 1]) === (i % 10 === 0)), `キーの変わり目が違う: ${keys}`)
  await page.getByText(`/${questions}`, { exact: true }).waitFor()
  assert.equal(await page.getByText('卒業です').count(), 0)
  await shot(page, `custom-result-${mode}`)
  await tap('もう一度')
  await page.getByLabel('1問目', { exact: true }).waitFor()
  await page.getByRole('link', { name: 'やめる' }).click()
  await page.getByText('ずっと、キーD・G、速い').waitFor()
  assert.deepEqual(errors, [])
  await context.close()
  return `自分で選ぶ ${mode}: ${questions}問、選んだ番号(${[...heard].join(' ')})とキーだけ・終える・もう一度`
}

const midiOf = (f) => Math.round(69 + 12 * Math.log2(f / 440))

/** 流し: 演奏に合わせて、光った小節の番号をその場で押す */
async function flowRound(level, bpm, questions, opts = {}) {
  const { page, context, errors } = await open('/', { ...opts, storage: settings({ lastMode: 'flow', count: 5 }) })
  await page.locator(`a[href*="mode=flow&level=${level}"]`).click()
  const bar = 240 / (bpm / 0.72)
  for (let n = 1; n <= questions; n++) {
    await page.getByLabel(`5問中 ${n}問目`).waitFor()
    await page.waitForFunction(() => window.__log.length > 60)
    const log = (await page.evaluate(() => window.__log.splice(0))).map(({ f, t }) => ({ m: midiOf(f), t }))
    const cadence = log.slice(0, 16)
    const body = log.slice(16)
    const key = Math.min(...cadence.slice(0, 4).map((x) => x.m))
    const t0 = Math.min(...body.map((x) => x.t))
    const answers = Array.from({ length: 8 }, (_, i) => {
      const ms = body.filter((x) => x.t >= t0 + i * bar - 0.01 && x.t < t0 + (i + 1) * bar - 0.01).map((x) => x.m)
      const bass = Math.min(...ms)
      const has = (k) => ms.some((x) => mod(x - bass) === k)
      const minor = has(3) ? 'm' : ''
      return DEG[mod(bass - key)] + minor + (has(11) ? '△7' : has(10) ? (minor ? '7' : '(7)') : '')
    })
    assert.deepEqual(answers.slice(0, 4), answers.slice(4), '2周目が違う')
    for (let i = 0; i < 4; i++) {
      await page.locator(`section ol li:nth-child(${i + 1}) button.ring-4`).waitFor()
      await page.getByRole('button', { name: answers[i], exact: true }).click()
      if (n === 1 && i === 1) await shot(page, `flow-live-${level}`)
    }
    await page.getByRole('button', { name: '答え合わせ' }).click()
    assert.match(await page.locator('section p').first().textContent(), /○/, `流し Lv${level + 1}: ${answers}`)
    await page.getByRole('button', { name: n === 5 ? '結果を見る' : '次の問題' }).click()
  }
  if (questions === 5) {
    await page.getByText('このレベルは卒業です').waitFor()
    await shot(page, 'flow-result')
  }
  assert.deepEqual(errors, [])
  await context.close()
  return `流し Lv.${level + 1}: ${questions}問、演奏中に押した番号がすべて正解`
}

/** 1探し: 鳴った音の集まりから1を割り出し、同じ高さの候補を選ぶ */
async function keyRound(level, opts = {}) {
  const { page, context, errors } = await open('/', { ...opts, storage: settings({ lastMode: 'key' }) })
  await page.locator(`a[href*="mode=key&level=${level}"]`).click()
  for (let n = 1; n <= 10; n++) {
    await page.getByLabel(`10問中 ${n}問目`).waitFor()
    await page.waitForFunction(() => window.__log.length >= 32)
    const pcs = (await page.evaluate(() => window.__log.splice(0))).map((x) => mod(midiOf(x.f)))
    const keys = Array.from({ length: 12 }, (_, k) => k).filter((k) => pcs.every((p) => mod(p - k) in DEG))
    assert.equal(keys.length, 1, '1が一つに決まらない')
    const candidates = page.getByRole('button', { name: /^候補/ })
    const count = await candidates.count()
    assert.equal(count, level ? 5 : 3)
    let hit = -1
    let miss = -1
    for (let i = 0; i < count; i++) {
      await candidates.nth(i).click()
      await page.waitForFunction(() => window.__log.length >= 2)
      const [{ f }] = await page.evaluate(() => window.__log.splice(0))
      if (mod(midiOf(f)) === keys[0]) hit = i
      else miss = i
    }
    const wrong = n === 2
    await candidates.nth(wrong ? miss : hit).click()
    if (n === 1) await shot(page, `key-ask-${level}`)
    await page.getByRole('button', { name: 'これが1' }).click()
    assert.match(await page.locator('section p').first().textContent(), wrong ? /×/ : /○/)
    if (n === 2) await shot(page, `key-wrong-${level}`)
    const over = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)
    assert.ok(over <= 0, `縦に ${over}px はみ出す`)
    await page.evaluate(() => (window.__log.length = 0))
    await page.getByRole('button', { name: n === 10 ? '結果を見る' : '次の問題' }).click()
  }
  await page.getByText('1と間違えた音').waitFor()
  assert.deepEqual(errors, [])
  await context.close()
  return `1探し Lv.${level + 1}: 10問、鳴った音から割り出した1と一致`
}

/** 進行をつくる: 替えた音がその場で鳴り、前後を正しい順に聴き比べられる */
async function make(opts) {
  const { page, context, errors } = await open('/learn/', opts)
  await page.getByRole('link', { name: /進行をつくる/ }).click()
  await page.getByRole('heading', { name: '進行をつくる' }).waitFor()
  const heard = async (chords, key = 7) => {
    await page.waitForFunction((n) => window.__log.length >= n, chords * 4)
    return listen(await page.evaluate(() => window.__log.splice(0)), 'chord', 0, key).answers
  }
  const pad = (name) => page.getByRole('button', { name, exact: true })
  await page.locator('select').first().selectOption({ label: 'G' })

  await pad('聴く').click()
  assert.deepEqual(await heard(4), ['4', '5', '3m', '6m'])
  await pad('止める').click()
  assert.ok(await pad('聴き比べる').isDisabled())

  await pad('3番目 3m').click()
  assert.deepEqual(await heard(1), ['3m'])
  await pad('3').click()
  assert.deepEqual(await heard(4), ['4', '5', '3', '6m'])
  await page.getByText('土台の音は同じで、明るくなった。').waitFor()
  await page.getByRole('list', { name: 'いまの進行' }).getByText('B', { exact: true }).waitFor()
  await shot(page, `make-${opts.width}`)
  await pad('聴き比べる').click()
  assert.deepEqual(await heard(8), ['4', '5', '3m', '6m', '4', '5', '3', '6m'])
  await page.getByText('♪ 替える前').waitFor()
  await pad('前に戻す').click()
  await pad('3番目 3m').waitFor()
  await page.getByText('これは王道進行です。').waitFor()

  await page.getByRole('button', { name: /はぐらかす/ }).click()
  assert.deepEqual(await heard(8), ['1', '4', '5', '1', '1', '4', '5', '6m'])
  await pad('4番目 6m').waitFor()
  await page.getByLabel('定番の進行から始める').selectOption('丸サ進行')
  await pad('2番目 3(7)').waitFor()
  await pad('聴く').click()
  await page.waitForFunction(() => window.__log.length >= 20)
  assert.deepEqual(listen(await page.evaluate(() => window.__log.splice(0)), 'chord', 0, 7).answers, ['4△7', '3(7)', '6m7', '5m7'])

  await page.getByRole('button', { name: 'ドラムとベースつき' }).click()
  await pad('聴く').click()
  await page.waitForFunction(() => window.__log.length > 60)
  await page.getByRole('link', { name: '学ぶに戻る' }).click()
  await page.getByRole('heading', { name: '学ぶ' }).waitFor()
  assert.deepEqual(errors, [])
  await context.close()
  return `進行をつくる ${opts.width}px: 入れ替え・聴き比べ・戻す・実験・7th・伴奏`
}

/** 前の版の保存データ（新しい種類の記録がない）でも開ける */
async function oldData() {
  const old = { attempts: [{ t: Date.now(), mode: 'chord', level: 0, a: '1', g: '4' }], settings: { keyMode: 'fixed', tempo: 'normal', autoNext: true, lastMode: 'prog', lastLevel: { note: 1, chord: 2, prog: 1 } } }
  const { page, context, errors } = await open('/', { storage: old })
  await page.getByText('今日 1問').waitFor()
  await page.getByText('10問、キーC、ふつう').waitFor() // 前の版の「いつもC」
  await page.getByRole('button', { name: '流し' }).click()
  await page.getByText('4つで、ゆっくり').waitFor()
  await page.getByRole('link', { name: '成績', exact: true }).click()
  await page.getByText('この2週間で 1日').waitFor()
  assert.deepEqual(errors, [])
  await context.close()
  return '前の版の記録を引き継げる'
}

async function pages() {
  const now = Date.now()
  const attempts = Array.from({ length: 120 }, (_, i) => ({
    t: now - (i % 9) * 86400000, ms: i < 60 ? 3100 : 1400, mode: 'chord', level: 2, a: ['1', '4', '2m', '6m', '5', '3m'][i % 6], g: ['1', i % 4 ? '4' : '2m', i % 3 ? '4' : '2m', '6m', '5', i % 5 ? '3m' : '1'][i % 6],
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
      await page.getByRole('link', { name: /進行をつくる/ }).click()
      await page.getByRole('heading', { name: '進行をつくる' }).waitFor()
      assert.ok((await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, `進行をつくる ${width}px で横にはみ出す`)
      if (SHOTS && width === 360) await page.screenshot({ path: `${SHOTS}/make-full-${scheme}.png`, fullPage: true })
      await page.getByRole('link', { name: '学ぶに戻る' }).click()
      await page.getByRole('button', { name: '4m', exact: true }).click()
      await page.getByText('Fm', { exact: true }).first().waitFor()
      assert.deepEqual(errors, [])
      await context.close()
    }
  }
  return '各画面: 320/360px、明暗で表示崩れ・エラーなし'
}

/** Playwright の内部処理は操作とみなされ、押す前に自動で始まることがある。どちらでも1問目が出ればよい */
const begin = (page) =>
  Promise.all([
    page.getByRole('button', { name: '音を出して始める' }).click({ timeout: 3000 }).catch(() => {}),
    page.getByLabel('10問中 1問目').waitFor(),
  ])

async function directAndOffline() {
  const { page, context, errors } = await open('/play/?mode=note&level=3')
  await begin(page)
  await page.waitForFunction(() => window.__log.length >= 17)
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.waitForFunction(() => navigator.serviceWorker.controller)
  assert.deepEqual(errors, [])
  await context.setOffline(true)
  for (const p of ['/', '/learn/', '/make/', '/stats/', '/play/?mode=chord&level=1']) {
    await page.goto(root + p)
    await page.locator('h1').waitFor()
  }
  await begin(page)
  await context.close()
  return '直接開いても始められる / オフラインで全画面が動く'
}

const jobs = [
  () => round('note', 2, { wrongFirst: true }),
  () => round('note', 3),
  () => round('chord', 4),
  () => round('chord', 5, { wrongFirst: true, height: 620 }),
  () => round('prog', 3, { wrongFirst: true, height: 620 }),
  () => flowRound(1, 92, 5),
  () => flowRound(2, 100, 2, { height: 620 }),
  () => flowRound(3, 100, 2),
  () => keyRound(0, { height: 620 }),
  () => keyRound(1, { width: 320 }),
  () => make({ width: 360 }),
  () => make({ width: 320, scheme: 'dark' }),
  () => custom({ mode: 'chord', items: ['1', '6m', '4m'], questions: 12 }),
  () => custom({ mode: 'prog', items: ['1', '3m', '6m'], extra: true, questions: 3, width: 320, scheme: 'dark' }),
  oldData,
  flow,
  pages,
  directAndOffline,
]
const done = await Promise.allSettled(jobs.map((j) => j()))
for (const d of done) console.log(d.status === 'fulfilled' ? `ok  ${d.value}` : `NG  ${d.reason.message}`)
await browser.close()
server.close()
process.exit(done.every((d) => d.status === 'fulfilled') ? 0 : 1)
