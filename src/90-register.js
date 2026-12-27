// ---- Registration ---------------------------------------------------------------------------------------
const svgOf = (data) => (data && typeof data.svg === 'string' ? data.svg : '')
if (offidia.context === 'block') {
  document.head.append(h('style', {}, CSS))
  // Leaving the frame: save what is waiting
  const flush = () => { void editor?.flush() }
  window.addEventListener('blur', () => { if (!document.activeElement || document.activeElement.tagName !== 'IFRAME') flush() })
  document.documentElement.addEventListener('pointerleave', flush)
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush() })
  offidia.on('theme', () => { if (editor) editor.theme(); else if (ctx && !opening) show() })
}

const define = (name) => ({
  data: dataOf(''),
  render(root, c) {
    const box = h('div'); root.append(box)
    kind = name; ctx = { ...c, root: box }
    svg = known = svgOf(c.data)
    new ResizeObserver(() => box.classList.toggle('dg-fixed', !!root.style.height)).observe(root)
    show()
  },
  update(root, c) {
    const wasEdit = ctx.edit
    ctx = { ...c, root: ctx.root }
    if (!c.edit && (editor || opening)) { // editing was turned off with the editor open. A change of the last moment is kept here until it is on again
      const last = editor; editor = null; opening = false; ui = null
      void Promise.resolve(last?.flush()).finally(() => { last?.close(); show() })
      return
    }
    const next = svgOf(c.data)
    if (next !== known) { // offidia's undo, a sync
      svg = known = next; words = ''; unsaved = false
      if (editor) { void editor.load({ svg }); return }
      if (!opening) show()
    } else if (wasEdit !== c.edit && !editor && !opening) { void store(); show() }
  },
})
for (const [name, icon, keywords] of [['excalidraw', 'pencil-ruler', 'excalidraw diagram sketch whiteboard drawing '], ['drawio', 'workflow', 'drawio draw.io diagrams.net flowchart uml architecture diagram ']]) {
  const def = define(name)
  offidia.blocks.define(name, { ...def, name: NAMES[name], icon })
  offidia.pages.define(name + '-page', { ...def, name: NAMES[name], icon })
  offidia.slash.add({ id: name, label: NAMES[name], hint: t('hint'), block: name, icon, keywords: keywords + t('kw'), data: def.data })
}
