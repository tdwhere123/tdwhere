/**
 * Headless smoke against the Vite preview/dev server.
 * Usage: node scripts/e2e-smoke.mjs [baseUrl]
 * Default: http://localhost:4173/tdwhere/
 */
import fs from 'node:fs'
import puppeteer from 'puppeteer-core'

const BASE = process.argv[2] || 'http://localhost:4173/tdwhere/'
const ROUTES = ['', 'painting', 'projects', 'film', 'alaya', 'exodus', 'do-it', 'sentinel', 'blog', 'blog/day-1-myth', 'former', 'about', 'playground', 'no-such-route']
const FORMER_ERAS = ['former/cube', 'former/field', 'former/atelier', 'former/pond', 'former/pool', 'former/lake']
const HERO = new Set(['painting', 'alaya', 'do-it', 'about', 'playground', 'no-such-route'])
const WEBGL_NOISE = /WebGL|WEBGL|createWebGLContext|getContext/i

function findChrome() {
  const env = process.env.CHROME_PATH
  if (env && fs.existsSync(env)) return env
  const candidates = [
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ]
  const hit = candidates.find((p) => fs.existsSync(p))
  if (!hit) throw new Error('Chrome not found. Set CHROME_PATH.')
  return hit
}

function resolveUrl(route) {
  const base = BASE.endsWith('/') ? BASE : `${BASE}/`
  return new URL(route, base).href
}

function wait(ms) {
  return new Promise((r) => setTimeout(r, ms))
}

const results = []
function ok(name, detail = '') {
  results.push({ name, pass: true, detail })
  console.log(`PASS  ${name}${detail ? ' — ' + detail : ''}`)
}
function fail(name, detail = '') {
  results.push({ name, pass: false, detail })
  console.error(`FAIL  ${name}${detail ? ' — ' + detail : ''}`)
}

async function clickLang(page, label) {
  return page.evaluate((lab) => {
    const btn = [...document.querySelectorAll('.a-language button')].find(
      (b) => (b.textContent || '').trim() === lab,
    )
    if (!btn) return false
    btn.click()
    return true
  }, label)
}

async function main() {
  const remote = process.env.CHROME_DEBUG_URL
  const browser = remote ? await puppeteer.connect({ browserURL: remote }) : await puppeteer.launch({
    executablePath: findChrome(),
    headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--window-size=1280,900'],
    defaultViewport: { width: 1280, height: 900 },
  })
  const context = await browser.createBrowserContext()
  const page = await context.newPage()
  await page.setViewport({ width: 1280, height: 900 })
  page.setDefaultTimeout(30000)

  await page.setRequestInterception(true)
  page.on('request', (req) => {
    const u = req.url()
    if (u.includes('fonts.googleapis.com') || u.includes('fonts.gstatic.com') || u.includes('cdn.jsdelivr.net')) req.abort()
    else req.continue()
  })

  try {
    for (const route of ROUTES) {
      const pageErrors = []
      const onError = (e) => pageErrors.push(String(e))
      page.on('pageerror', onError)

      const url = resolveUrl(route)
      const res = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 })
      const status = res?.status() ?? 0
      if (!res || status >= 400) throw new Error(`navigate ${url} status=${status}`)

      await page.waitForSelector('main#content', { timeout: 15000 })
      if (route === '') {
        const studio = await (await page.waitForSelector('main#content iframe')).contentFrame()
        await studio.waitForSelector('#stage')
        await studio.waitForSelector('body.ready, body.failed', { timeout: 90000 })
        const links = await studio.$$eval('nav a, footer a', nodes => nodes.map(a => a.href))
        const expected = ['alaya', 'exodus', 'sentinel', 'do-it', 'blog', 'about'].map(resolveUrl)
        if (JSON.stringify(links) !== JSON.stringify(expected)) throw Error('Incorrect studio destinations')
        ok('home · four rooms, notes and about')
      } else await page.waitForFunction(
        () => !document.querySelector('main#content > .a-loading') && (document.querySelector('main#content')?.innerText || '').trim().length > 0,
        { timeout: 15000 },
      )
      const label = route || 'home'
      ok(`${label} · main#content`)

      if (HERO.has(route)) {
        await page.waitForFunction(
          () => !!(document.querySelector('canvas.a-paint') || document.querySelector('img.a-art')),
          { timeout: 15000 },
        )
        ok(`${label} · hero art`)
      }

      if (route === 'exodus') {
        await page.waitForFunction(() =>
          document.querySelector('.x-print img')?.naturalWidth > 0 &&
          document.querySelector('.x-copy h1')?.textContent === 'Exodus' &&
          document.querySelectorAll('.x-links a[href^="https://github.com/tdwhere123/Exodus"]').length === 2
        )
        ok('exodus · night train and project links')
        // Exercise the published binary as served, including HTTP content encoding.
        const frame = await page.waitForSelector('[data-scene=proof] iframe[data-ready]', { timeout: 90000 })
        // The train scene keeps the workspace inert until the camera has
        // reached the printed page. Use the reader's skip action first.
        if (await page.$('.x-page[data-moving]')) {
          await page.$eval('.x-skip', button => button.click())
        }
        await page.waitForFunction(() => !document.querySelector('[data-scene=proof]').inert)
        const workspace = await frame.contentFrame()
        const nav = '[data-ex-navigation-toggle]'
        for (const expanded of [true, false]) {
          await workspace.waitForSelector(nav + '[aria-expanded="' + expanded + '"]', { timeout: 7000 })
          if (await workspace.$('[data-ex-navigation-drawer]')) throw Error('Unexpected desktop drawer')
          await workspace.click(nav)
        }
        await workspace.waitForSelector('[data-ex-nav-rail][data-expanded=true]', { timeout: 7000 })
        if (await workspace.$('[data-ex-navigation-drawer]')) throw Error('Unexpected desktop drawer')
        ok('exodus · inline navigation collapses and reopens')
        await workspace.waitForSelector('[data-slot=worker-stack]')
        await workspace.waitForSelector('[data-slot=fork-anchor]')
        await workspace.waitForSelector('[data-slot=matter-entry]')
        if (!await workspace.$eval('[data-slot=composer-input]', el => el.disabled || el.readOnly)) throw new Error('Exodus composer is writable')
        await page.$eval('[data-scene=approval]', el => el.scrollIntoView({ block: 'center' }))
        const approval = await page.waitForSelector('[data-scene=approval] iframe[data-ready]', { timeout: 90000 })
        const ren = await approval.contentFrame()
        await ren.waitForSelector('[data-request-status=pending]')
        await ren.click('[data-slot=timeline-runtime-request-actions] button:first-child')
        await ren.waitForSelector('[data-request-status=cancelled]', { timeout: 10000 })
        if (await ren.$('[aria-label="summary.md"], [data-slot=tool-trace-trigger]')) throw new Error('Declined request produced output')
        await page.$eval('[data-scene=review]', el => el.scrollIntoView({ block: 'center' }))
        const review = await page.waitForSelector('[data-scene=review] iframe[data-ready]', { timeout: 90000 })
        const room = await review.contentFrame()
        await room.waitForSelector('[data-slot=room-header]')
        const closed = '[data-ex-workbench-toggle][aria-pressed=false]'
        if (await room.$(closed)) await room.click(closed)
        await room.waitForSelector('[data-slot=file-explorer-markdown-wrap]')
        ok('exodus · conversations, decline and review')
      }
      // SENTINEL's illustration is the machine, not an Art field.
      if (route === 'sentinel') {
        await page.waitForSelector('.a-machine-stage canvas, .a-machine-stage[data-flat]')
        await page.waitForSelector('.a-machine-power')
        ok('sentinel · machine and power control')
      }
      if (route === 'projects') {
        await page.waitForSelector('.a-index-list a')
        const initial = await page.$$eval('.a-index-art .a-art', (els) => els.length)
        if (initial === 0) ok('projects · no unused background generation')
        else fail('projects · unused backgrounds', String(initial))
        await page.hover('.a-index-list a')
        await page.waitForSelector('.a-index-art img.a-still')
        ok('projects · background on demand')
      }
      if (route === 'blog') {
        await page.waitForSelector('.a-archive-grid .a-archive-entry')
        ok('blog · cotton manuscript sheets')
      }
      if (route === 'blog/day-1-myth') {
        await page.waitForSelector('.a-essay-stack .a-essay-sheet')
        await page.waitForSelector('.a-essay-end a.a-turn')
        ok('blog/day-1-myth · stacked sheet and burn turns')
      }
      if (route === 'former') {
        await page.waitForSelector('.a-former-stage canvas, .a-former-stage[data-flat]')
        await page.waitForSelector('.a-former-enter')
        ok('former · 3D archive stage and full-page entry links')
      }
      await wait(200)
      const realErrors = pageErrors.filter((e) => !WEBGL_NOISE.test(e))
      if (realErrors.length) fail(`${label} · page errors`, realErrors.slice(0, 3).join(' | '))
      else ok(`${label} · no page errors`)
      page.off('pageerror', onError)
    }

    for (const eraRoute of FORMER_ERAS) {
      const pageErrors = []
      const onError = (e) => pageErrors.push(String(e))
      page.on('pageerror', onError)

      const url = resolveUrl(eraRoute)
      const res = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 })
      const status = res?.status() ?? 0
      if (!res || status >= 400) throw new Error(`navigate ${url} status=${status}`)

      await page.waitForSelector('.a-former-viewer [data-former-bar]', { timeout: 15000 })
      await page.waitForFunction(
        () => !document.querySelector('.a-former-viewer-loading') && (document.querySelector('.a-former-viewer')?.innerText || '').trim().length > 20,
        { timeout: 15000 },
      )
      ok(`${eraRoute} · authentic full-page restore`)
      await wait(200)
      const realErrors = pageErrors.filter((e) => !WEBGL_NOISE.test(e))
      if (realErrors.length) fail(`${eraRoute} · page errors`, realErrors.slice(0, 3).join(' | '))
      else ok(`${eraRoute} · no page errors`)
      page.off('pageerror', onError)
    }

    await page.goto(resolveUrl('painting'), { waitUntil: 'domcontentloaded', timeout: 60000 })
    await page.waitForSelector('.a-language', { timeout: 15000 })
    if (!(await clickLang(page, 'EN'))) throw new Error('EN toggle missing')
    await wait(400)
    const enText = await page.evaluate(() => document.body.innerText)
    if (!(await clickLang(page, '中'))) throw new Error('中 toggle missing')
    await wait(400)
    const zhText = await page.evaluate(() => document.body.innerText)
    if (!enText.trim() || !zhText.trim() || enText === zhText) {
      fail('language toggle', 'document text did not change between EN and 中')
    } else ok('language toggle')
  } catch (e) {
    fail('suite crashed', String(e))
  } finally {
    await context.close()
    if (remote) await browser.disconnect()
    else await browser.close()
  }

  const failed = results.filter((r) => !r.pass)
  console.log('\n=== SUMMARY ===')
  console.log(JSON.stringify({ base: BASE, passed: results.filter((r) => r.pass).length, failed: failed.length, results }, null, 2))
  process.exit(failed.length ? 1 : 0)
}

main()
