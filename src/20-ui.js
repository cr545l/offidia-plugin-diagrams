// ---- The block: the picture, and the editor in its place --------------------------------------------------
// One frame shows one diagram, so the state is module-wide.
let ctx = null // offidia's block context (data, edit, page, update)
let kind = '' // 'excalidraw' | 'drawio'
let svg = '', words = '' // what is on screen
let editor = null, opening = false // the open editor
let unsaved = false // svg is not in the document yet
let known = '' // the picture offidia has
let big = false // real size instead of fitting the width
let ui = null, pictureUrl = ''

const toast = (s) => { offidia.ui.toast(s).catch(() => {}) }
function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag)
  for (const [k, v] of Object.entries(props)) { if (k in el && typeof v !== 'string') el[k] = v; else if (v != null) el.setAttribute(k, v) }
  el.append(...kids.filter((x) => x != null))
  return el
}
const button = (label, onclick, props = {}) => h('button', { type: 'button', onclick, ...props }, label)

const CSS = `
.dg{position:relative;box-sizing:border-box;font:14px/1.5 var(--font);color:var(--fg)}
.dg button{font:inherit;font-size:13px;color:var(--fg);background:var(--bg);border:1px solid var(--line);border-radius:6px;padding:3px 10px;cursor:pointer}
.dg button:hover{background:linear-gradient(var(--hover),var(--hover)),var(--bg)}
.dg button:focus-visible{outline:2px solid var(--accent);outline-offset:1px}
.dg button.main,.dg button.main:hover{background:var(--accent);border-color:var(--accent);color:#fff}
.dg-tools{position:absolute;top:8px;inset-inline-end:8px;display:flex;gap:6px;opacity:0;transition:opacity .12s}
.dg:hover .dg-tools,.dg-tools:focus-within{opacity:1}
@media (hover:none){.dg-tools{opacity:1}}
.dg-pic{display:flex;overflow:auto;min-height:44px}
.dg-pic img{display:block;margin:auto;max-width:100%;height:auto;cursor:zoom-in}
.dg-pic.big img{max-width:none;max-height:none!important;cursor:zoom-out}
.dg-page .dg-pic{height:100vh}
.dg-page .dg-pic img{max-height:100vh;object-fit:contain}
.dg-empty{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:10px;min-height:120px;padding:16px;box-sizing:border-box;border:1px dashed var(--line);border-radius:8px;color:var(--muted)}
.dg-empty b{color:var(--fg);font-weight:600}
.dg-page .dg-empty{height:100vh}
.dg-edit{outline:0;display:flex;flex-direction:column;height:620px;border:1px solid var(--line);border-radius:8px;overflow:hidden;background:var(--bg)}
.dg-page .dg-edit,.dg-fixed .dg-edit{height:100vh;box-sizing:border-box}
.dg-bar{display:flex;align-items:center;gap:8px;padding:5px 8px;border-bottom:1px solid var(--line)}
.dg-bar b{font-weight:600;font-size:13px}
.dg-bar span{flex:1;min-width:0;color:var(--muted);font-size:12.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dg-bar span.bad{color:var(--danger);white-space:normal}
.dg-box{position:relative;flex:1;min-height:0}
.dg-box iframe{display:block;width:100%;height:100%;border:0}
.dg-wait{position:absolute;inset:0;display:grid;place-content:center;justify-items:center;gap:10px;padding:20px;text-align:center;color:var(--muted);background:var(--bg);z-index:5}
.dg-note{padding:4px 8px;color:var(--warn);font-size:12.5px}
.dg [hidden]{display:none!important}`

/** Collects changes: work() runs after a pause, at the latest every few seconds, and never twice at the same time */
function saver(work) {
  const IDLE = 700, MAX = 4000
  let timer = 0, since = 0, busy = null
  async function now() {
    clearTimeout(timer)
    if (busy) await busy
    if (!since) return
    since = 0
    busy = work().catch((e) => { since ||= Date.now(); status(t('saveFail', { why: e.message }), true) }).finally(() => { busy = null })
    await busy
  }
  return {
    now,
    later() { since ||= Date.now(); clearTimeout(timer); timer = setTimeout(now, Math.max(0, Math.min(IDLE, since + MAX - Date.now()))) },
    drop() { clearTimeout(timer); since = 0 },
  }
}

// ---- Saving ----
function onSave(next, text) {
  if (next === svg && !unsaved) return
  svg = next; words = text; unsaved = true
  void store()
}
/** Writes the picture to the document. In view mode it waits until editing is on again */
async function store() {
  if (!unsaved || !ctx.edit) return
  if (!fits(svg)) { status(t('full'), true); return }
  const mine = svg, before = known
  known = mine; unsaved = false
  try {
    await ctx.update(dataOf(mine), { text: words || t('snap', { name: NAMES[kind] }) })
    if (!unsaved) status('')
  } catch (e) {
    if (known === mine) known = before
    if (svg === mine) unsaved = true
    status(t('saveFail', { why: e.message }), true)
  }
}
function status(text, bad = false) {
  if (!ui?.status) return
  ui.status.textContent = text; ui.status.className = bad ? 'bad' : ''
  ui.discard.hidden = !(bad && unsaved)
}

// ---- Drawing ----
function show() {
  ui = null
  const box = ctx.root
  box.replaceChildren(); box.className = 'dg' + (ctx.page ? ' dg-page' : ''); box.dir = /^(ar|he)$/.test(offidia.lang) ? 'rtl' : 'ltr'
  URL.revokeObjectURL(pictureUrl); pictureUrl = ''
  if (!svg) {
    box.append(h('div', { class: 'dg-empty' }, h('b', {}, NAMES[kind]), ...(ctx.edit ? [button(t('create'), () => edit({}), { class: 'main' }), button(t('open'), pick)] : [h('span', {}, t('empty'))])))
    return
  }
  pictureUrl = URL.createObjectURL(new Blob([pictureOf(svg)], { type: SVG_TYPE }))
  const img = h('img', { src: pictureUrl, alt: words || NAMES[kind], title: words ? null : NAMES[kind] })
  const pic = h('div', { class: 'dg-pic' + (big ? ' big' : '') }, img)
  img.onclick = () => { big = !big; pic.classList.toggle('big', big) }
  if (ctx.edit) img.ondblclick = () => edit({ svg })
  if (kind === 'excalidraw' && offidia.theme.mode === 'dark') img.style.filter = 'invert(93%) hue-rotate(180deg)' // what Excalidraw does in its dark mode
  box.append(pic, h('div', { class: 'dg-tools' }, ctx.edit ? button(t('edit'), () => edit({ svg })) : null, ctx.edit ? button(t('open'), pick) : null, button(t('copy'), copy, { title: t('copyTip') })))
  if (unsaved) box.append(h('div', { class: 'dg-note' }, t('waiting')))
}
/** Photos keep their colors when a dark Excalidraw picture is inverted */
const pictureOf = (s) => (kind === 'excalidraw' && offidia.theme.mode === 'dark' ? s.replace(/<\/svg>\s*$/, '<style>image{filter:invert(100%) hue-rotate(180deg) saturate(1.25)}</style></svg>') : s)

// ---- Editing ----
async function edit(start) {
  if (opening || editor || !ctx.edit) return
  opening = true
  const box = ctx.root, wait = h('div', { class: 'dg-wait' }), area = h('div', { class: 'dg-box' }, wait)
  ui = { status: h('span', { role: 'status' }), discard: button(t('discard'), discard, { hidden: true }) }
  const shell = h('div', { class: 'dg-edit', tabindex: '-1' }, h('div', { class: 'dg-bar' }, h('b', {}, NAMES[kind]), ui.status, ui.discard, button(t('done'), done, { class: 'main' })), area)
  box.replaceChildren(shell)
  shell.focus({ preventScroll: true }) // the button that had the focus is gone; without this Firefox takes the keyboard away from the frame
  wait.append(t(kind === 'drawio' ? 'loadingDrawio' : 'loading'))
  const mine = ui
  try {
    const host = h('div', { style: 'position:absolute;inset:0' }); area.prepend(host)
    const opened = await (kind === 'drawio' ? openDrawio : openExcalidraw)(host, start, onSave)
    if (ui !== mine) { opened.close(); return } // closed while loading
    editor = opened; wait.remove()
  } catch (e) {
    if (ui !== mine) return
    wait.replaceChildren(h('div', {}, t(kind === 'drawio' ? 'failDrawio' : 'fail')), h('small', {}, String(e.message || e)), button(t('retry'), () => { ui = null; edit(start) }))
  } finally { if (ui === mine || !ui) opening = false }
}
function closeEditor() { editor?.close(); editor = null; opening = false; show() }
async function done() {
  await editor?.flush()
  if (unsaved && ctx.edit) { await store(); if (unsaved) return } // the reason is in the bar
  closeEditor()
}
function discard() { unsaved = false; svg = known; words = ''; closeEditor() }

// ---- Files and the clipboard ----
function pick() {
  const input = h('input', { type: 'file', accept: '.svg,' + (kind === 'drawio' ? '.drawio,.xml' : '.excalidraw,.json') })
  input.onchange = async () => { if (input.files[0]) take(await input.files[0].text()) }
  input.click()
}
function take(text) {
  const file = readFile(text)
  if (!file) { toast(t('badFile', { name: NAMES[kind] })); return }
  if (file.kind !== kind) { toast(t('otherKind', { name: NAMES[file.kind] })); return }
  if (file.source) { void edit({ source: file.source }); return } // the editor makes the picture
  if (!fits(file.svg)) { toast(t('full')); return }
  void (async () => { onSave(file.svg, kind === 'drawio' ? await drawioWords(drawioXml(file.svg)) : svgWords(file.svg)); show() })()
}
const svgWords = (s) => [...new DOMParser().parseFromString(s, SVG_TYPE).querySelectorAll('text')].map((e) => e.textContent.trim()).filter(Boolean).join('\n')
/** The frame may not write to the clipboard or download, so this goes through a copy event */
function copy() {
  const put = (e) => { e.preventDefault(); e.clipboardData.setData('text/plain', svg) }
  document.addEventListener('copy', put, { once: true })
  let ok = false
  try { ok = document.execCommand('copy') } finally { document.removeEventListener('copy', put) }
  toast(t(ok ? 'copied' : 'copyFail'))
}
