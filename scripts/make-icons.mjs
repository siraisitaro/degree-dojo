// アイコン画像を作り直すときだけ使う（要 playwright）: node scripts/make-icons.mjs
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright')

const steps = [[0, '#235FA4'], [4, '#235FA4'], [5, '#F0A73A'], [7, '#C72F57']]
const bars = steps
  .map(([semi, color], i) => {
    const h = 90 + semi * 26
    return `<rect x="${112 + i * 74}" y="${392 - h}" width="64" height="${h}" rx="10" fill="${color}"/>`
  })
  .join('')
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="#E8ECF1"/>${bars}</svg>`

const browser = await chromium.launch()
for (const size of [192, 512]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } })
  await page.setContent(`<style>body{margin:0}svg{display:block;width:${size}px}</style>${svg}`)
  await page.screenshot({ path: `public/icons/icon-${size}.png` })
}
await browser.close()
