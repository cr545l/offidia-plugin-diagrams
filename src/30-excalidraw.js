// ---- Excalidraw ------------------------------------------------------------------------------------------
// The editor is inside the plugin (EXCALIDRAW_PACK, see tools/vendor.mjs), so it works offline. It is unpacked on the first edit in a frame.
const EXCALIDRAW_LANGS = { en: 'en', ko: 'ko-KR', ja: 'ja-JP', zh: 'zh-CN', es: 'es-ES', fr: 'fr-FR', de: 'de-DE', pt: 'pt-BR', ar: 'ar-SA', he: 'he-IL' }
let kitReady = null
function excalidrawKit() {
  kitReady ??= (async () => {
    const { js, css } = JSON.parse(await inflate(EXCALIDRAW_PACK, 'gzip'))
    // The file pickers of the browser do not open in a sandboxed frame. Without them Excalidraw uses <input type="file">, which does
    for (const k of ['showOpenFilePicker', 'showSaveFilePicker']) { delete window[k]; delete Window.prototype[k] }
    document.head.append(h('style', {}, css))
    ;(0, eval)(js)
    return globalThis.ExcalidrawKit
  })()
  kitReady.catch(() => { kitReady = null })
  return kitReady
}

/** start: { svg } or { source } (.excalidraw), or {} for a new drawing. Returns { flush, load, theme, close } */
async function openExcalidraw(box, start, onSave) {
  const kit = await excalidrawKit()
  const read = async ({ svg, source }) => (svg || source ? kit.loadFromBlob(new Blob([svg || source], { type: svg ? SVG_TYPE : 'application/json' }), null, null) : { elements: [], files: {}, appState: {} })
  const first = await read(start)
  const paper = (state) => state.viewBackgroundColor || '#ffffff'
  const stamp = (els, state) => kit.hashElementsVersion(els) + '|' + els.length + '|' + paper(state)
  let api = null, saved = null
  const save = saver(async () => {
    const elements = api.getSceneElements(), state = api.getAppState(), now = stamp(api.getSceneElementsIncludingDeleted(), state)
    if (!elements.length) onSave('', '')
    else {
      const color = paper(state)
      const draw = async (skipInliningFonts) => (await kit.exportToSvg({ elements, files: api.getFiles(), exportPadding: 12, skipInliningFonts,
        appState: { viewBackgroundColor: color, exportBackground: !/^(#fff(fff)?|transparent)$/i.test(color), exportEmbedScene: true, exportWithDarkMode: false } })).outerHTML
      let svg = await draw(false)
      if (!fits(svg)) svg = await draw(true) // the fonts are the part a picture can do without
      onSave(svg, excalidrawWords(elements))
    }
    saved = now
  })
  const root = kit.createRoot(box)
  const props = {
    initialData: { elements: first.elements, files: first.files, appState: { viewBackgroundColor: paper(first.appState) }, scrollToContent: true },
    langCode: EXCALIDRAW_LANGS[offidia.lang] || 'en', aiEnabled: false, autoFocus: true, validateEmbeddable: false,
    // Saving and exporting files does not work in a sandboxed frame; the picture has its own Copy button
    UIOptions: { canvasActions: { export: false, saveToActiveFile: false, saveAsImage: false, toggleTheme: false } },
    excalidrawAPI: (a) => { api = a },
    onChange(els, state) {
      if (!api || state.isLoading) return
      const now = stamp(els, state)
      if (saved === null) { saved = now; if (start.source) save.later(); return }
      if (now !== saved) save.later()
    },
  }
  const paint = () => root.render(kit.createElement(kit.Excalidraw, { ...props, theme: offidia.theme.mode }))
  paint()
  return {
    flush: save.now, theme: paint,
    async load(next) {
      const scene = await read(next)
      save.drop()
      api.addFiles(Object.values(scene.files || {}))
      saved = stamp(scene.elements, scene.appState)
      api.updateScene({ elements: scene.elements, appState: { viewBackgroundColor: paper(scene.appState) } })
      api.history.clear()
    },
    close() { save.drop(); root.unmount() },
  }
}
