// ---- draw.io ---------------------------------------------------------------------------------------------
// The official draw.io editor is too large for a plugin (12 MB), so it is downloaded when a diagram is edited, never to look at one.
// It comes from one fixed commit of github.com/jgraph/drawio, and a script runs only if its sha256 is in
// the list DRAWIO at the end of main.js (vendor/drawio.json, written by tools/drawio.mjs).
// It runs in a frame of its own inside this one: no origin, the same Content Security Policy, so no network but the address below,
// and it can only talk to this frame, with draw.io's embed protocol (https://www.drawio.com/doc/faq/embed-mode).
const DRAWIO_LANGS = { pt: 'pt-br' }

/** Runs inside the draw.io frame, as text: nothing from this file can be used here. Does what draw.io's index.html and bootstrap.js do */
function drawioBoot({ base, scripts, params }) {
  const W = window, tell = (m) => W.parent.postMessage(JSON.stringify(m), '*')
  // A frame with no origin has no storage, and draw.io expects one. Settings last as long as the editor is open
  const memory = new Map(), storage = { getItem: (k) => memory.get(k) ?? null, setItem: (k, v) => { memory.set(k, String(v)) }, removeItem: (k) => { memory.delete(k) }, clear: () => memory.clear(), key: () => null, length: 0 }
  for (const k of ['localStorage', 'sessionStorage']) Object.defineProperty(W, k, { value: storage })
  // Nor may it look for service workers: Firefox refuses even the question
  Object.defineProperty(W.navigator, 'serviceWorker', { value: { controller: null, addEventListener() {}, getRegistration: async () => undefined, getRegistrations: async () => [], register: async () => { throw new Error('No service worker here') } } })
  // Relative addresses: this page is about:srcdoc, which cannot be a base
  const NativeURL = W.URL
  W.URL = class extends NativeURL { constructor(url, from) { super(url, from !== undefined && /^about:/.test(from) ? base : from) } }
  const at = (path) => base + path
  Object.assign(W, {
    urlParams: params, isLocalStorage: false, mxLoadedHash: '', mxIsElectron: false, mxM365Redirect: false, mxFusionThemeBuild: 'none', t0: new Date(),
    DRAWIO_PUBLIC_BUILD: true, DRAWIO_CONFIG: { compressXml: false }, EXPORT_URL: null, DRAWIO_SERVER_URL: base, DRAWIO_BASE_URL: base.slice(0, -1), DRAWIO_VIEWER_URL: null, DRAWIO_LIGHTBOX_URL: null,
    RESOURCES_PATH: at('resources'), RESOURCE_BASE: at('resources/dia'), STENCIL_PATH: at('stencils'), IMAGE_PATH: at('images'), GRAPH_IMAGE_PATH: at('img'), STYLE_PATH: at('styles'), CSS_PATH: at('styles'),
    SHAPES_PATH: at('shapes'), TEMPLATE_PATH: at('templates'), DRAW_MATH_URL: at('math4/es5'), mxBasePath: at('mxgraph'), mxImageBasePath: at('mxgraph/images'), mxLoadStylesheets: false,
    mxmeta() {}, mxinclude() {},
  })
  const get = async (path, integrity) => { const r = await fetch(at(path), integrity ? { integrity } : {}); if (!r.ok) throw new Error(path + ': ' + r.status); return r.text() }
  const run = (code, path) => { const s = document.createElement('script'); s.textContent = code + '\n//# sourceURL=' + at(path); document.head.append(s) }
  const load = async (path) => {
    if (!Object.hasOwn(scripts, path)) throw new Error('Not included: ' + path)
    run(await get(path, scripts[path]), path)
  }
  const style = async (path) => {
    const s = document.createElement('style')
    s.textContent = (await get(path)).replace(/url\((['"]?)(?!data:|https?:|#)([^'")]+)\1\)/g, (m, q, u) => 'url("' + new NativeURL(u, at(path)).href + '")')
    document.head.append(s)
  }
  W.mxscript = (src, done, id, key, sync, fail) => { load(src.startsWith(base) ? src.slice(base.length) : src).then(() => done && done(), (e) => { console.warn(e.message); if (fail) fail(e.message, e) }) }
  ;(async () => {
    const app = 'js/app.min.js', code = get(app, scripts[app])
    await Promise.all([style('styles/grapheditor.css'), style('mxgraph/css/common.css'), code])
    run(await code, app)
    W.ICONSEARCH_PATH = null; W.ICON_SERVICE_PATH = null
    W.App.main()
  })().catch((e) => tell({ event: 'fail', message: String(e.message || e) }))
}

/** start: { svg } or { source } (.drawio), or {} for a new diagram. Returns { flush, load, theme, close } */
function openDrawio(box, start, onSave) {
  const params = { embed: '1', proto: 'json', spin: '1', libraries: '1', noSaveBtn: '1', noExitBtn: '1', saveAndExit: '0', stealth: '1', plugins: '0', gapi: '0', db: '0', od: '0', tr: '0', gh: '0', gl: '0',
    lang: DRAWIO_LANGS[offidia.lang] || offidia.lang, dark: offidia.theme.mode === 'dark' ? '1' : '0' }
  const args = JSON.stringify({ base: DRAWIO.base, scripts: DRAWIO.scripts, params }).replace(/</g, '\\u003c')
  const frame = h('iframe', { title: 'draw.io', srcdoc: `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body class="geEditor geClassic"><script>(${drawioBoot})(${args})</script></body></html>` })
  const send = (m) => frame.contentWindow?.postMessage(JSON.stringify(m), '*')
  const xmlOf = (o) => (o.svg ? drawioXml(o.svg) : o.source || '')
  let answer = null, xml = ''
  const picture = () => new Promise((resolve, reject) => {
    const timer = setTimeout(() => { answer = null; reject(new Error('draw.io did not answer')) }, 20000)
    answer = (data) => { clearTimeout(timer); answer = null; resolve(data) }
    send({ action: 'export', format: 'xmlsvg' })
  })
  const save = saver(async () => {
    const data = await picture(), bytes = Uint8Array.from(atob(data.slice(data.indexOf(',') + 1)), (c) => c.charCodeAt(0))
    const svg = new TextDecoder().decode(bytes)
    onSave(svg, await drawioWords(drawioXml(svg) || xml))
  })
  return new Promise((resolve, reject) => {
    const editor = {
      flush: save.now, theme() {},
      load(next) { save.drop(); send({ action: 'load', autosave: 1, xml: xmlOf(next) }) },
      close() { save.drop(); window.removeEventListener('message', hear); frame.remove() },
    }
    const timer = setTimeout(() => fail('timeout'), 90000)
    const fail = (why) => { clearTimeout(timer); editor.close(); reject(new Error(why)) }
    let ready = false
    function hear(e) {
      if (e.source !== frame.contentWindow || typeof e.data !== 'string') return
      let m; try { m = JSON.parse(e.data) } catch { return }
      if (m.event === 'fail') { if (!ready) fail(m.message) }
      else if (m.event === 'init') editor.load(start)
      else if (m.event === 'load' && !ready) { ready = true; clearTimeout(timer); if (start.source) save.later(); resolve(editor) }
      else if (m.event === 'autosave') { xml = m.xml || ''; save.later() }
      else if (m.event === 'save') { xml = m.xml || ''; save.later(); void save.now() } // Ctrl+S
      else if (m.event === 'export') answer?.(m.data)
    }
    window.addEventListener('message', hear)
    box.append(frame)
  })
}
