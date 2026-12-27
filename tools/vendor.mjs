#!/usr/bin/env node
// Packs Excalidraw, React, its fonts and styles into vendor/excalidraw.txt: base64 of a gzipped JSON { js, css }.
// Run it after `npm install`, only to change the Excalidraw version; the result is committed.
//
// Left out, to stay under offidia's 2 MB for a plugin and to keep documents small:
//   - Mermaid import (several MB)
//   - the font subsetter (1.8 MB of WebAssembly): an SVG gets the whole font files it uses
//   - the Chinese handwriting font (12 MB): Chinese text uses a system font
//   - languages offidia does not have
import { build } from 'esbuild'
import { gzipSync } from 'node:zlib'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), DIST = join(ROOT, 'node_modules/@excalidraw/excalidraw/dist/prod')
const LANGS = /[\\/]locales[\\/](en|ko-KR|ja-JP|zh-CN|es-ES|fr-FR|de-DE|pt-BR|ar-SA|he-IL|percentages)-?/
/** Replaces text that has to be there exactly `n` times, so that a new Excalidraw version cannot change it unnoticed */
const swap = (s, re, to, what, n = 1) => { const hits = s.match(new RegExp(re, 'g'))?.length ?? 0; if (n ? hits !== n : !hits) throw new Error(`${what}: found ${hits} times`); return s.replace(new RegExp(re, 'g'), to) }

let fonts = 0
const trim = {
  name: 'trim',
  setup(b) {
    b.onResolve({ filter: /^(@excalidraw\/mermaid-to-excalidraw|canvas-roundrect-polyfill)$/ }, (a) => ({ path: a.path, namespace: 'none' }))
    b.onResolve({ filter: /subset-(worker|shared)\.chunk\.js$/ }, (a) => ({ path: a.path, namespace: 'subset' }))
    b.onLoad({ filter: /.*/, namespace: 'none' }, () => ({ contents: 'export const parseMermaidToExcalidraw = async () => { throw new Error("Mermaid is not included in this plugin") }' }))
    b.onLoad({ filter: /.*/, namespace: 'subset' }, () => ({ contents: `
      export const Commands = { Subset: 'SUBSET' }
      export const toBase64 = async (buf) => { let s = ''; for (const c of new Uint8Array(buf)) s += String.fromCharCode(c); return 'data:font/woff2;base64,' + btoa(s) }
      export const subsetToBase64 = (buf) => toBase64(buf)
      export const WorkerUrl = undefined` }))
    b.onLoad({ filter: /[\\/]locales[\\/][^\\/]+\.js$/ }, (a) => (LANGS.test(a.path) ? null : { contents: 'export default {}' }))
    b.onLoad({ filter: /dist[\\/]prod[\\/]chunk-[^\\/]+\.js$/ }, (a) => {
      let s = readFileSync(a.path, 'utf8')
      if (!s.includes('ASSETS_FALLBACK_URL')) return null
      s = swap(s, String.raw`=typeof Worker<"u"`, '=!1', 'the subset worker')
      s = swap(s, String.raw`\{uri:[\w$]+,descriptors:\{unicodeRange:"[^"]*"\}\}`, (m) => m, 'font entries', 0)
      // Fonts are data: addresses here, and the frame's security policy does not let fetch() read those
      s = swap(s, String.raw`fetchFont\(t\)\{`, (m) => m + 'if(typeof t=="string"&&t.startsWith("data:"))return Promise.resolve(Uint8Array.from(atob(t.split(",")[1]),c=>c.charCodeAt(0)).buffer);', 'fetchFont')
      // The Chinese font: its list of files becomes empty
      const cjk = new Set([...s.matchAll(/([\w$]+)="\.\/fonts\/Xiaolai\/[^"]+"/g)].map((m) => m[1]))
      if (cjk.size < 100) throw new Error('Xiaolai: found ' + cjk.size)
      s = s.replace(/\{uri:([\w$]+),descriptors:\{unicodeRange:"[^"]*"\}\},?/g, (m, v) => (cjk.has(v) ? '' : m))
      // Fonts as data: addresses. Liberation Sans is for exports on a server
      s = s.replace(/"\.\/fonts\/([^"]+\.woff2)"/g, (m, f) => { if (/^(Xiaolai|Liberation)\//.test(f)) return '"data:,"'; fonts++; return JSON.stringify('data:font/woff2;base64,' + readFileSync(join(DIST, 'fonts', f), 'base64')) })
      return { contents: s, loader: 'js' }
    })
    // The interface uses the app's font instead of Assistant
    b.onLoad({ filter: /index\.css$/ }, (a) => ({ contents: readFileSync(a.path, 'utf8').replace(/@font-face\s*\{[^}]*Assistant[^}]*\}/g, ''), loader: 'css' }))
  },
}
const out = { entryPoints: [join(ROOT, 'tools/excalidraw-entry.mjs')], bundle: true, minify: true, format: 'iife', target: 'es2022', outdir: join(ROOT, 'vendor'), write: false, charset: 'utf8', legalComments: 'none',
  conditions: ['production'], define: { 'process.env.NODE_ENV': '"production"', 'import.meta.url': '"https://localhost/"', 'import.meta.env': '{}' }, plugins: [trim], logLevel: 'warning' }
const js = (await build(out)).outputFiles.find((f) => f.path.endsWith('.js')).text
const css = (await build({ ...out, entryPoints: [join(DIST, 'index.css')] })).outputFiles[0].text
const outside = [...css.matchAll(/url\(\s*["']?([^"')]{0,60})/g)].map((m) => m[1]).filter((u) => !/^(data:|#)/.test(u))
if (outside.length) throw new Error('the styles load something: ' + outside.join(', '))

mkdirSync(join(ROOT, 'vendor'), { recursive: true })
const text = gzipSync(JSON.stringify({ js, css }), { level: 9 }).toString('base64')
writeFileSync(join(ROOT, 'vendor/excalidraw.txt'), text + '\n')
const v = (p) => JSON.parse(readFileSync(join(ROOT, 'node_modules', p, 'package.json'), 'utf8')).version
console.log(`✓ vendor/excalidraw.txt ${(text.length / 1024).toFixed(0)} KB (js ${(js.length / 1024).toFixed(0)} KB, css ${(css.length / 1024).toFixed(0)} KB, ${fonts} font files) · Excalidraw ${v('@excalidraw/excalidraw')}, React ${v('react')}`)
