#!/usr/bin/env node
// Pins a draw.io release: writes vendor/drawio.json with the address of its commit and the sha256 of every script the editor may load.
//   node tools/drawio.mjs v33.0.9
// Each file is read from GitHub itself and from jsDelivr, which the plugin uses, and both must be the same.
import { createHash } from 'node:crypto'
import { writeFileSync } from 'node:fs'

const tag = process.argv[2]
if (!/^v\d+\.\d+\.\d+$/.test(tag ?? '')) { console.error('Usage: node tools/drawio.mjs v33.0.9'); process.exit(2) }
const SCRIPTS = ['js/app.min.js', 'js/shapes-14-6-5.min.js', 'js/stencils.min.js', 'js/extensions.min.js', 'js/orgchart.min.js', 'js/plantuml/drawio-plantuml.min.js']
const get = async (url) => { const r = await fetch(url, { headers: { 'User-Agent': 'offidia-plugin-build' } }); if (!r.ok) throw new Error(`${r.status} ${url}`); return r }
const { sha } = await (await get(`https://api.github.com/repos/jgraph/drawio/commits/${tag}`)).json()
const base = `https://cdn.jsdelivr.net/gh/jgraph/drawio@${sha}/src/main/webapp/`
const hash = async (url) => 'sha256-' + createHash('sha256').update(Buffer.from(await (await get(url)).arrayBuffer())).digest('base64')
const scripts = Object.fromEntries(await Promise.all(SCRIPTS.map(async (p) => {
  const [a, b] = await Promise.all([hash(base + p), hash(`https://raw.githubusercontent.com/jgraph/drawio/${sha}/src/main/webapp/${p}`)])
  if (a !== b) throw new Error(p + ': jsDelivr and GitHub differ')
  return [p, a]
})))
writeFileSync(new URL('../vendor/drawio.json', import.meta.url), JSON.stringify({ version: tag.slice(1), base, scripts }, null, 2) + '\n')
console.log(`✓ vendor/drawio.json: draw.io ${tag}, ${SCRIPTS.length} scripts`)
