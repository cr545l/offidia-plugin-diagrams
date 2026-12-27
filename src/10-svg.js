// ---- Files ----------------------------------------------------------------------------------------------
// A diagram is stored as one SVG picture with the editable diagram inside it, the same file that the editors
// themselves write as .excalidraw.svg and .drawio.svg: { v: 1, svg: '<svg …>' }. An empty svg is a new diagram.
const FORMAT = 1
const LIMIT = 250e3 // characters of JSON. offidia takes 256,000 for a block
const SVG_TYPE = 'image/svg+xml'
const dataOf = (svg) => ({ v: FORMAT, svg })
const fits = (svg) => JSON.stringify(dataOf(svg)).length <= LIMIT

const ENTITIES = { lt: '<', gt: '>', quot: '"', apos: "'", amp: '&', nbsp: ' ' }
const unescapeXml = (s) => s.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (m, hex, dec, name) => {
  if (name) return ENTITIES[name.toLowerCase()] ?? m
  const c = hex ? parseInt(hex, 16) : +dec
  return c > 0 && c <= 0x10ffff ? String.fromCodePoint(c) : ''
})
const attr = (tag, name) => { const m = new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`).exec(tag); return m ? unescapeXml(m[1] ?? m[2]) : '' }
const rootTag = (svg) => /<svg(?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))*/.exec(svg)?.[0] ?? ''

/** The draw.io XML inside an SVG, or '' */
function drawioXml(svg) {
  const xml = attr(rootTag(svg), 'content').trim()
  return /^(<\?xml[^>]*>\s*)?<(mxfile|mxGraphModel)\b/.test(xml) ? xml : ''
}
/** What a file holds: { kind: 'excalidraw' | 'drawio', svg } for a picture, { kind, source } for an editor's own format, or null */
function readFile(text) {
  const s = text.replace(/^\ufeff/, '').trim()
  if (s[0] === '{') {
    try { const o = JSON.parse(s); return o.type === 'excalidraw' && Array.isArray(o.elements) ? { kind: 'excalidraw', source: s } : null } catch { return null }
  }
  if (/^(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*<(mxfile|mxGraphModel)\b/.test(s)) return { kind: 'drawio', source: s }
  if (!rootTag(s)) return null
  if (drawioXml(s)) return { kind: 'drawio', svg: s }
  return s.includes('payload-type:application/vnd.excalidraw+json') ? { kind: 'excalidraw', svg: s } : null
}

// ---- Text for offidia's search and export ----
const plainText = (html) => unescapeXml(unescapeXml(html).replace(/<(br|\/p|\/div|\/li)\b[^>]*>/gi, ' ').replace(/<[^>]*>/g, '')).replace(/\s+/g, ' ').trim()
/** The labels in draw.io XML. Pages may be compressed: deflate of percent-encoded XML */
async function drawioWords(xml) {
  const out = []
  for (const [, tag, body] of xml.matchAll(/(<diagram\b[^>]*)>([^<]+)<\/diagram>/g)) {
    try { xml += decodeURIComponent(await inflate(body.trim(), 'deflate-raw')) } catch { /* no text to search in, that is all */ }
  }
  for (const [tag] of xml.matchAll(/<(?:mxCell|object|UserObject)\b(?:"[^"]*"|'[^']*'|[^>"'])*/g)) {
    const words = plainText(attr(tag, tag.startsWith('<mxCell') ? 'value' : 'label'))
    if (words) out.push(words)
  }
  return out.join('\n')
}
const excalidrawWords = (els) => els.filter((e) => !e.isDeleted).map((e) => (e.type === 'text' ? e.originalText || e.text : e.type === 'frame' ? e.name : '')).filter(Boolean).join('\n')

async function inflate(base64, format) {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))
  return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream(format))).text()
}
