// node --test tests/unit.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { deflateRawSync, gunzipSync } from 'node:zlib'

const src = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8')
const F = new Function(src('src/10-svg.js') + '\nreturn { readFile, drawioXml, drawioWords, excalidrawWords, plainText, fits, dataOf, inflate, LIMIT }')()
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const model = '<mxGraphModel><root><mxCell id="0"/><mxCell id="2" value="Gateway &lt;b&gt;A &amp;amp; B&lt;/b&gt;&lt;br&gt;v2" vertex="1"/><object label="Store" id="3"><mxCell vertex="1"/></object></root></mxGraphModel>'
const file = `<mxfile host="x"><diagram name="P1">${model}</diagram></mxfile>`
const drawioSvg = `<?xml version="1.0"?>\n<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd">\n<svg xmlns="http://www.w3.org/2000/svg" style="a > b" width="10px" content="${esc(file)}"><g/></svg>`

test('draw.io: the diagram inside an SVG', () => {
  assert.equal(F.drawioXml(drawioSvg), file)
  assert.equal(F.drawioXml('<svg content="hello"></svg>'), '')
  assert.equal(F.drawioXml(`<svg width="1"><g content="${esc(file)}"/></svg>`), '')
})
test('files are recognized by what is in them', () => {
  assert.deepEqual(F.readFile('\ufeff' + drawioSvg), { kind: 'drawio', svg: drawioSvg })
  assert.deepEqual(F.readFile(file), { kind: 'drawio', source: file })
  assert.equal(F.readFile('<?xml version="1.0"?>\n<!-- x --><mxGraphModel/>').kind, 'drawio')
  assert.equal(F.readFile('{"type":"excalidraw","elements":[]}').kind, 'excalidraw')
  assert.equal(F.readFile('<svg><!-- payload-type:application/vnd.excalidraw+json --></svg>').kind, 'excalidraw')
  for (const bad of ['', '{', '{}', '{"type":"excalidraw"}', 'text', '<svg></svg>', '<html></html>']) assert.equal(F.readFile(bad), null, bad)
})
test('draw.io: labels for search, also from compressed pages', async () => {
  assert.equal(await F.drawioWords(file), 'Gateway A & B v2\nStore')
  const packed = deflateRawSync(encodeURIComponent(model)).toString('base64')
  assert.equal(await F.drawioWords(`<mxfile><diagram id="a">${packed}</diagram></mxfile>`), 'Gateway A & B v2\nStore')
  assert.equal(await F.drawioWords('<mxfile><diagram id="a">not base64!</diagram></mxfile>'), '')
})
test('Excalidraw: text for search', () => {
  assert.equal(F.excalidrawWords([{ type: 'text', text: 'a\nb', originalText: 'a b' }, { type: 'text', text: 'gone', isDeleted: true }, { type: 'frame', name: 'Box' }, { type: 'arrow' }]), 'a b\nBox')
})
test('the size limit counts JSON and stays under offidia’s', () => {
  assert.ok(F.LIMIT < 256e3)
  assert.ok(F.fits('x'.repeat(F.LIMIT - 40)))
  assert.ok(!F.fits('"'.repeat(F.LIMIT / 2)))
})
test('vendor: the Excalidraw pack and the draw.io list', () => {
  const { js, css } = JSON.parse(gunzipSync(Buffer.from(src('vendor/excalidraw.txt'), 'base64')))
  assert.ok(js.includes('ExcalidrawKit') && css.includes('.excalidraw'))
  new Function(js)
  const d = JSON.parse(src('vendor/drawio.json'))
  assert.match(d.base, /^https:\/\/cdn\.jsdelivr\.net\/gh\/jgraph\/drawio@[0-9a-f]{40}\/src\/main\/webapp\/$/)
  assert.ok(d.scripts['js/app.min.js'] && Object.values(d.scripts).every((h) => /^sha256-[A-Za-z0-9+/]{43}=$/.test(h)))
})
