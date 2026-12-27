// Diagrams inside a real offidia, with the real Excalidraw and draw.io editors.
//   OFFIDIA_HTML=<built offidia.html> OFFIDIA_PLAYWRIGHT=<folder of playwright-core> node tests/e2e.mjs [name …]
// Scenarios are independent and run side by side, each in its own browser context. The draw.io ones need the internet.
// SHOTS=<folder> keeps screenshots. OFFIDIA_CHROMIUM=<chrome.exe> or OFFIDIA_FIREFOX=<firefox.exe>
// uses that browser instead of the installed Chrome. Firefox runs one scenario at a time, because its windows take the keyboard from each other.
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const { OFFIDIA_HTML, OFFIDIA_PLAYWRIGHT = 'playwright-core', OFFIDIA_CHROMIUM, OFFIDIA_FIREFOX, SHOTS } = process.env
if (!OFFIDIA_HTML) { console.error('Set OFFIDIA_HTML to a built offidia.html'); process.exit(3) }
const { chromium, firefox } = createRequire(import.meta.url)(OFFIDIA_PLAYWRIGHT)
const dir = mkdtempSync(join(tmpdir(), 'diagrams-e2e-'))

// An empty document, and a way to call offidia's own functions
let html = readFileSync(OFFIDIA_HTML, 'utf8')
{ const i = html.indexOf('id="offidia-doc">') + 17; html = html.slice(0, i) + '\n' + html.slice(html.indexOf('</script>', i)) }
{ const j = html.lastIndexOf('boot()\n})();'); if (j < 0) throw new Error('boot() not found'); html = html.slice(0, j) + 'window.__ev = (s) => eval(s)\n' + html.slice(j) }
const file = join(dir, 'offidia.html'); writeFileSync(file, html)
const bundleFile = join(dir, 'diagrams.json'); writeFileSync(bundleFile, readFileSync(new URL('../dist/diagrams.json', import.meta.url)))

const DRAWIO_XML = '<mxfile><diagram name="P1"><mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/><mxCell id="2" value="Gateway &lt;b&gt;API&lt;/b&gt;" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#dae8fc;strokeColor=#6c8ebf;" vertex="1" parent="1"><mxGeometry x="80" y="80" width="140" height="60" as="geometry"/></mxCell></root></mxGraphModel></diagram></mxfile>'
const el = (o) => ({ id: 'a1', type: 'rectangle', x: 0, y: 0, width: 200, height: 90, angle: 0, strokeColor: '#1e1e1e', backgroundColor: '#a5d8ff', fillStyle: 'solid', strokeWidth: 2, strokeStyle: 'solid', roughness: 1, opacity: 100, groupIds: [], frameId: null, roundness: { type: 3 }, seed: 7, version: 1, versionNonce: 1, isDeleted: false, boundElements: null, updated: 1, link: null, locked: false, ...o })
const EXCALIDRAW_FILE = (more = []) => JSON.stringify({ type: 'excalidraw', version: 2, source: 'test', elements: [el({}), el({ id: 't1', type: 'text', x: 30, y: 30, width: 100, height: 25, text: 'Hello team', originalText: 'Hello team', fontSize: 20, fontFamily: 5, textAlign: 'left', verticalAlign: 'top', containerId: null, autoResize: true, lineHeight: 1.25, backgroundColor: 'transparent', roundness: null }), ...more], appState: { viewBackgroundColor: '#ffffff' }, files: {} })

let passed = 0, failed = 0
async function open(browser, name, { kind = 'excalidraw', full = false, data = { v: 1, svg: '' }, lang = 'en-US', scheme = 'light', viewport = { width: 1300, height: 900 } } = {}) {
  const cx = await browser.newContext({ viewport, locale: lang, colorScheme: scheme, reducedMotion: 'reduce' })
  await cx.addInitScript(() => { try { delete window.showOpenFilePicker; delete Window.prototype.showOpenFilePicker } catch { /* fine */ } })
  const page = await cx.newPage(); page.setDefaultTimeout(10000)
  const T = { page, cx, errors: [], requests: [], log: [] }
  page.on('pageerror', (e) => T.errors.push(e.message + ' ' + String(e.stack).slice(0, 400)))
  page.on('console', (m) => { T.log.push(m.type() + ' ' + m.text().slice(0, 300)); if (['error', 'warning'].includes(m.type()) && /플러그인 오류|offidia-plugin/.test(m.text())) T.errors.push(m.text()) })
  cx.on('requestfailed', (r) => T.log.push('failed ' + r.url() + ' ' + r.failure()?.errorText)); cx.on('requestfinished', (r) => { if (/^https?:/.test(r.url())) T.log.push('done ' + r.url().slice(-40)) })
  cx.on('request', (r) => { if (/^https?:/.test(r.url())) T.requests.push(r.url()) })
  await page.goto(pathToFileURL(file).href); await page.waitForFunction(() => !!window.offidia)
  await page.evaluate(() => window.offidia.setMode('edit')); await page.waitForSelector('body.editing')
  await page.keyboard.press('Control+,'); await page.locator('.st-item[data-page="plugins"]').click()
  await page.locator('.st-sec-end button').last().click()
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.locator('.menu .item').first().click()])
  await chooser.setFiles(bundleFile)
  await page.locator('.plg-review').waitFor(); await page.locator('.modal .acts button').last().click()
  await page.waitForFunction(() => window.__ev('PLR.hosts.get("diagrams")?.ready === true'))
  await page.keyboard.press('Escape'); await page.locator('.st-item').first().waitFor({ state: 'hidden' })
  T.ok = (cond, what, got) => { if (cond) passed++; else failed++; console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}: ${what}${cond || got === undefined ? '' : ' :: ' + JSON.stringify(got)?.slice(0, 700)}`) }
  T.block = () => page.evaluate(() => window.__ev(`(() => { for (const p of S.doc.pages) for (const b of p.blocks || []) if (b.type === 'plugin') return JSON.parse(JSON.stringify(b)); return null })()`))
  T.svg = async () => (await T.block())?.data?.svg ?? ''
  T.wait = async (f, what, ms = 8000) => { let v; const end = Date.now() + ms; do { v = await T.svg(); if (f(v)) break; await page.waitForTimeout(60) } while (Date.now() < end); T.ok(f(v), what, v.slice(0, 300)); return v }
  T.shot = (n) => (SHOTS ? page.screenshot({ path: join(SHOTS, `${name}-${n}.png`) }) : null)
  await page.evaluate(([k, f, d]) => window.__ev(`commit(() => { curPage().blocks = [newBlock('plugin', { plugin: 'diagrams', kind: ${JSON.stringify(k)}, ${f ? 'full: true,' : ''} data: ${JSON.stringify(d)} })${f ? '' : ", newBlock('p', { html: 'after' })"}] })`), [kind + (full ? '-page' : ''), full, data])
  T.f = page.frameLocator('.plg-frame[data-ctx="block"]')
  await T.f.locator('.dg > *').first().waitFor()
  T.button = (text) => T.f.getByRole('button', { name: text, exact: true })
  T.pick = async (text, body, fileName) => { const [c] = await Promise.all([page.waitForEvent('filechooser'), T.button(text).click({ force: true })]); await c.setFiles({ name: fileName, mimeType: 'text/plain', buffer: Buffer.from(body) }) }
  T.mode = (m) => page.evaluate((x) => window.offidia.setMode(x), m)
  T.picture = async () => { const img = T.f.locator('.dg-pic img'); await img.waitFor(); await page.waitForTimeout(150); return img.evaluate((i) => ({ w: i.naturalWidth, h: i.naturalHeight, shown: i.getBoundingClientRect().width, ok: i.complete })) }
  T.canvas = async () => { const c = T.f.locator('canvas.interactive'); await c.waitFor(); await page.waitForTimeout(250); return c.boundingBox() }
  T.drag = async (x1, y1, x2, y2) => { await page.mouse.move(x1, y1); await page.mouse.down(); await page.mouse.move((x1 + x2) / 2, (y1 + y2) / 2, { steps: 4 }); await page.mouse.move(x2, y2, { steps: 4 }); await page.mouse.up() }
  T.d = T.f.frameLocator('.dg-box iframe')
  T.drawioReady = async () => { try { await T.d.locator('.geDiagramContainer svg').first().waitFor({ timeout: 15000 }) } catch (e) { await T.shot('not-ready'); console.log(T.log.slice(-8).join('\n')); throw e } await T.f.locator('.dg-wait').waitFor({ state: 'detached', timeout: 15000 }) }
  return T
}

const scenarios = {
  async excalidraw(b) {
    const T = await open(b, 'excalidraw')
    await T.shot('empty')
    await T.button('New diagram').click()
    const box = await T.canvas()
    T.ok(box.height > 450, 'the editor has room', box)
    T.ok(await T.f.locator('.excalidraw').evaluate((e) => e.contains(document.activeElement) && document.hasFocus()), 'and the keyboard', await T.f.locator('body').evaluate(() => document.activeElement?.outerHTML.slice(0, 200) + document.hasFocus()))
    await T.page.keyboard.press('r'); await T.drag(box.x + 300, box.y + 200, box.x + 460, box.y + 290)
    const one = await T.wait((s) => s.includes('payload-type:application/vnd.excalidraw+json'), 'a drawing is saved as an SVG with the scene inside')
    await T.page.keyboard.press('t'); await T.page.mouse.click(box.x + 340, box.y + 380); await T.page.keyboard.type('Login flow'); await T.page.keyboard.press('Escape')
    const two = await T.wait((s) => s !== one && s.includes('Login flow'), 'text is saved')
    T.ok(/@font-face/.test(two) && two.length < 120000, 'with the font it uses, and small', two.length)
    T.ok((await T.block()).snap?.text === 'Login flow', 'offidia can search the text', (await T.block()).snap)
    await T.shot('editor')
    await T.button('Done').click()
    const pic = await T.picture(); T.ok(pic.w > 100 && pic.h > 50, 'the picture is shown after Done', pic)
    await T.shot('picture')
    await T.f.locator('.dg').hover(); await T.button('Edit').click(); await T.canvas(); await T.page.waitForTimeout(1200)
    T.ok((await T.svg()) === two, 'opening the editor changes nothing')
    await T.page.evaluate(() => window.__ev('undo()')); await T.wait((s) => s !== two, 'offidia’s own undo changes the diagram')
    await T.page.waitForTimeout(1200)
    const undone = await T.svg(); T.ok(undone !== two, 'and the open editor does not write the old one back')
    await T.button('Done').click(); await T.f.locator('.dg-edit').waitFor({ state: 'detached' })
    await T.mode('view'); await T.page.waitForTimeout(200)
    T.ok(!(await T.button('Edit').count()), 'no editing in view mode')
    T.ok(T.requests.length === 0, 'Excalidraw never uses the network', T.requests)
    T.ok(!T.log.some((l) => /Content Security Policy|Failed to fetch font/.test(l)), 'and does not even try', T.log.filter((l) => /Content Security Policy|Failed to fetch font/.test(l)).slice(0, 2))
    return T
  },
  async excalidrawFiles(b) {
    const T = await open(b, 'excalidrawFiles')
    await T.pick('Open file…', '{"a":1}', 'x.excalidraw'); await T.page.waitForTimeout(200)
    T.ok((await T.svg()) === '', 'a foreign file is refused')
    await T.pick('Open file…', DRAWIO_XML, 'x.svg'); await T.page.waitForTimeout(200)
    T.ok((await T.svg()) === '' && !(await T.f.locator('.dg-edit').count()), 'a draw.io file is not opened in an Excalidraw block')
    await T.pick('Open file…', EXCALIDRAW_FILE(), 'x.excalidraw')
    const svg = await T.wait((s) => s.includes('Hello team'), 'an .excalidraw file opens and becomes an SVG')
    await T.button('Done').click(); await T.picture()
    await T.pick('Open file…', svg.replace('Hello team', 'Hello again'), 'x.excalidraw.svg')
    await T.wait((s) => s.includes('Hello again'), 'an .excalidraw.svg is taken as it is')
    // The clipboard: read it back with a paste into a page of the same browser
    await T.f.locator('.dg').hover(); await T.button('Copy SVG').click(); await T.page.waitForTimeout(200)
    const p2 = await T.cx.newPage(); await p2.setContent('<textarea></textarea>'); await p2.locator('textarea').focus(); await p2.keyboard.press('Control+v')
    const pasted = await p2.locator('textarea').inputValue(); await p2.close()
    T.ok(pasted.replace(/\r/g, '') === (await T.svg()).replace(/\r/g, ''), 'Copy SVG gives the whole file', pasted.slice(0, 100))
    return T
  },
  async excalidrawLimits(b) {
    const T = await open(b, 'excalidrawLimits')
    await T.pick('Open file…', EXCALIDRAW_FILE(), 'x.excalidraw'); const before = await T.wait((s) => s.includes('Hello team'), 'a small file is saved')
    await T.button('Done').click()
    const noise = Array.from({ length: 1500 }, (_, i) => el({ id: 'n' + i, type: 'freedraw', x: i, y: i % 90, points: Array.from({ length: 30 }, (_, k) => [k * 3 + Math.sin(i * k) * 9, Math.cos(i + k * 7) * 40]), pressures: [], simulatePressure: true, lastCommittedPoint: null, roundness: null }))
    await T.pick('Open file…', EXCALIDRAW_FILE(noise), 'big.excalidraw')
    await T.f.locator('.dg-bar .bad').waitFor({ timeout: 25000 })
    T.ok((await T.svg()) === before, 'a diagram that is too large is not saved, and the reason is shown', await T.f.locator('.dg-bar .bad').textContent())
    await T.shot('full')
    await T.button('Done').click(); T.ok(await T.f.locator('.dg-edit').count(), 'Done does not throw it away')
    await T.button('Close without saving').click(); await T.picture()
    T.ok((await T.svg()) === before, 'Close without saving goes back to the saved diagram')
    return T
  },
  async modeSwitch(b) {
    const T = await open(b, 'modeSwitch')
    await T.button('New diagram').click(); const box = await T.canvas()
    await T.page.keyboard.press('r'); await T.drag(box.x + 300, box.y + 200, box.x + 460, box.y + 290)
    await T.mode('view')
    await T.f.locator('.dg-pic img').waitFor(); T.ok(!(await T.f.locator('.dg-edit').count()), 'turning editing off closes the editor')
    await T.mode('edit')
    await T.wait((s) => s.includes('<svg'), 'a change of the last moment is saved when editing is on again')
    return T
  },
  async dark(b) {
    const T = await open(b, 'dark', { full: true, scheme: 'dark', lang: 'ko-KR' })
    await T.pick('파일 열기…', EXCALIDRAW_FILE(), 'x.excalidraw'); await T.wait((s) => s.includes('Hello team'), 'works on a full page, in Korean')
    const box = await T.canvas(); T.ok(box.width > 950 && box.height > 480, 'a page uses the window', box)
    T.ok(await T.f.locator('.excalidraw.theme--dark').count(), 'the editor is dark')
    await T.shot('editor'); await T.button('완료').click(); await T.picture(); await T.shot('picture')
    return T
  },
  async menus(b) {
    const T = await open(b, 'menus')
    const p = T.page.locator('.blk[data-type="p"] [contenteditable]').last(); await p.click(); await T.page.keyboard.press('End'); await T.page.keyboard.press('Enter')
    await T.page.keyboard.type('/draw.io'); await T.page.getByText('draw.io page').waitFor(); await T.shot('slash'); await T.page.keyboard.press('Enter')
    await T.page.waitForFunction(() => window.__ev('curPage().blocks.filter((b) => b.type === "plugin").length') > 1).catch(() => {})
    const kinds = await T.page.evaluate(() => window.__ev('S.doc.pages.flatMap((p) => (p.blocks || []).filter((b) => b.type === "plugin").map((b) => b.kind))'))
    T.ok(kinds.join() === 'excalidraw,drawio', '/draw.io adds a block', kinds)
    const pages = await T.page.evaluate(() => window.__ev('Object.entries(PLR.hosts.get("diagrams").blocks).filter(([, d]) => d.page).map(([k, d]) => k + ":" + d.name)'))
    T.ok(pages.join() === 'excalidraw-page:Excalidraw,drawio-page:draw.io', 'both are page types', pages)
    return T
  },
  async drawio(b) {
    const T = await open(b, 'drawio', { kind: 'drawio' })
    T.ok(T.requests.length === 0, 'nothing is downloaded before editing', T.requests)
    const t0 = Date.now(); await T.button('New diagram').click(); await T.drawioReady(); console.log(`     drawio: editor ready in ${((Date.now() - t0) / 1000).toFixed(1)} s`)
    const area = await T.f.locator('.dg-box').boundingBox(), inner = await T.f.locator('.dg-box iframe').boundingBox()
    T.ok(Math.abs(area.width - inner.width) < 2 && inner.height > 450, 'draw.io fills the block', inner)
    await T.shot('editor')
    const c = await T.d.locator('.geDiagramContainer').boundingBox()
    await T.page.mouse.dblclick(c.x + c.width / 2, c.y + c.height / 2); await T.page.waitForTimeout(500); await T.shot('dblclick')
    T.ok(T.requests.every((u) => u.startsWith('https://cdn.jsdelivr.net/gh/jgraph/drawio@')), 'only the pinned files are requested', T.requests.filter((u) => !u.startsWith('https://cdn.jsdelivr.net/gh/jgraph/drawio@')))
    return T
  },
  async drawioFiles(b) {
    const T = await open(b, 'drawioFiles', { kind: 'drawio' })
    await T.pick('Open file…', DRAWIO_XML, 'x.drawio'); await T.drawioReady()
    const svg = await T.wait((s) => /^<(\?xml|!DOCTYPE|svg)/.test(s) && s.includes('&lt;mxfile') , 'a .drawio file is saved as an SVG with the diagram inside', 15000)
    T.ok((await T.block()).snap?.text === 'Gateway API', 'offidia can search the labels', (await T.block()).snap)
    // Move the shape
    const shape = await T.d.locator('.geDiagramContainer rect[fill="#dae8fc"], .geDiagramContainer rect[fill*="dae8fc"]').first().boundingBox()
    await T.drag(shape.x + 12, shape.y + 12, shape.x + 12, shape.y + 92)
    const moved = await T.wait((s) => s !== svg && s.includes('mxfile'), 'moving a shape is saved by itself', 12000)
    await T.page.evaluate(() => window.__ev('undo()')); await T.page.waitForTimeout(2000)
    T.ok((await T.svg()) === svg, 'offidia’s own undo takes it back, and the open editor agrees')
    await T.page.evaluate(() => window.__ev('redo()')); await T.page.waitForTimeout(1000); T.ok((await T.svg()) === moved, 'and redo')
    await T.shot('editor')
    await T.button('Done').click(); const pic = await T.picture(); T.ok(pic.w > 100, 'the picture is shown after Done', pic); await T.shot('picture')
    await T.f.locator('.dg').hover(); await T.button('Edit').click(); await T.drawioReady(); await T.page.waitForTimeout(1500)
    T.ok((await T.svg()) === moved, 'the saved SVG opens again, unchanged')
    T.ok(await T.d.getByText('Gateway').count(), 'with its shapes')
    return T
  },
  async drawioDarkPage(b) {
    const T = await open(b, 'drawioDarkPage', { kind: 'drawio', full: true, scheme: 'dark', lang: 'ko-KR' })
    await T.pick('파일 열기…', DRAWIO_XML, 'x.drawio'); await T.drawioReady(); await T.wait((s) => s.includes('mxfile'), 'draw.io on a full page', 15000)
    T.ok(await T.d.getByText('파일', { exact: true }).count(), 'in the app’s language'); await T.shot('editor')
    await T.button('완료').click(); await T.picture(); await T.shot('picture')
    return T
  },
  async drawioOffline(b) {
    const T = await open(b, 'drawioOffline', { kind: 'drawio' })
    await T.cx.setOffline(true); await T.button('New diagram').click()
    await T.button('Try again').waitFor(); T.ok(true, 'offline: the reason and Try again'); await T.shot('offline')
    await T.cx.setOffline(false)
    // A file that was changed on the way does not run
    await T.cx.route('**/js/app.min.js', async (r) => r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, body: 'parent.postMessage(JSON.stringify({event:"init"}),"*")' }))
    await T.button('Try again').click(); await T.f.locator('.dg-wait small').waitFor()
    await T.button('Try again').waitFor(); T.ok(!(await T.d.locator('.geDiagramContainer').count()), 'a changed editor file is refused', await T.f.locator('.dg-wait small').textContent())
    await T.button('Done').click(); T.ok(await T.button('New diagram').count(), 'Done closes a failed editor')
    return T
  },
}

const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(scenarios)
const browser = OFFIDIA_FIREFOX ? await firefox.launch({ executablePath: OFFIDIA_FIREFOX }) : await chromium.launch(OFFIDIA_CHROMIUM ? { executablePath: OFFIDIA_CHROMIUM } : { channel: 'chrome' })
const queue = [...names]
await Promise.all(Array.from({ length: OFFIDIA_FIREFOX ? 1 : 4 }, async () => {
  for (let n; (n = queue.shift());) {
    const t0 = Date.now()
    let T
    try {
      T = await scenarios[n](browser)
      T.ok(!T.errors.length, 'no errors', T.errors)
    } catch (e) { failed++; console.log(`FAIL ${n}: ${e.stack.split('\n').slice(0, 3).join(' | ').slice(0, 500)} | ${e.stack.match(/e2e\.mjs:\d+/g)?.join(' ')}`) }
    if (process.env.LOGS && T) console.log(T.log.join('\n'))
    await T?.cx.close()
    console.log(`     ${n}: ${((Date.now() - t0) / 1000).toFixed(1)} s`)
  }
}))
await browser.close(); rmSync(dir, { recursive: true, force: true })
console.log(`${passed} passed, ${failed} failed`); process.exit(failed ? 1 : 0)
