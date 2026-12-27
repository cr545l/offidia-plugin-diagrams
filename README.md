# Diagrams for offidia

[Excalidraw](https://excalidraw.com) and [draw.io](https://www.drawio.com) diagrams in [offidia](https://github.com/cr545l/offidia), the note app that lives in a single HTML file. Made for [offidia#43](https://github.com/cr545l/offidia/issues/43).

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/diagrams-dark.png">
  <img src="docs/diagrams-light.png" alt="A page in offidia: a hand-drawn Excalidraw flow, and below it an architecture diagram open in the draw.io editor">
</picture>

- **Block**: `/Excalidraw` or `/draw.io` puts a diagram in any page.
- **Page**: a full page for one diagram, from the sidebar's **+** menu.

These are the real editors, not look-alikes. A diagram is saved inside the document as an **SVG with the editable diagram in it**, the same format the editors write as `.excalidraw.svg` and `.drawio.svg`.

## Install

In offidia, open **Settings (Ctrl+,) › Plugins › Install…**:

- **From URL…**: `https://github.com/cr545l/offidia-plugin-diagrams`
- **From file…**: [`dist/diagrams.json`](dist/diagrams.json)

It adds about 1 MB to the document, which is the Excalidraw editor.

## Use

- **Edit** (or double-click the picture) opens the editor in place. Changes are saved as you go; **Done** goes back to the picture.
- **Open file…** takes `.excalidraw`, `.drawio`, and SVG files with a diagram inside.
- **Copy SVG** copies the file as text. To save it as a file, right-click the picture.
- Click a picture to switch between fitting the width and its real size.
- Labels are found by offidia's search, and pictures follow light and dark mode.

## Network and permissions

| | Looking at a diagram | Editing |
| --- | --- | --- |
| Excalidraw | offline | offline |
| draw.io | offline | downloads the editor |

The one permission is `net:https://cdn.jsdelivr.net`. The draw.io editor is too large for a plugin (12 MB), so it is downloaded, about 7 MB, each time a draw.io editor opens. It comes from one fixed commit of draw.io's repository, and a script runs only if its sha256 matches the list in the plugin. The editor runs in a sandboxed frame of its own that can reach nothing but that address.

The plugin does not ask to read your notes.

## Limits

- One diagram holds about 250 KB, offidia's limit for a block. Photos fill that quickly. A diagram that does not fit stays open in the editor with a message, and is not saved until it fits.
- Exporting to PNG or PDF and other downloads from inside the editors do not work, because offidia's sandbox does not allow downloads.
- Excalidraw: no Mermaid import and no Chinese handwriting font (a system font is used). Its library lasts only while the editor is open.
- draw.io: no math typesetting, no cloud storage, and its settings last only while the editor is open.
- Where the plugin does not run, offidia shows the labels of the diagram as text instead of the picture.

## Development

```
src/*.js              the source, joined in name order
vendor/excalidraw.txt the packed Excalidraw (tools/vendor.mjs)
vendor/drawio.json    the pinned draw.io commit and hashes (tools/drawio.mjs)
main.js               generated: what offidia runs
dist/diagrams.json    generated: the one-file bundle
tools/build.mjs       writes both; --check fails when they are out of date
tests/                unit tests, and browser tests in a real offidia
```

```sh
node tools/build.mjs
node --test tests/unit.test.mjs
OFFIDIA_HTML=…/offidia.html OFFIDIA_PLAYWRIGHT=…/node_modules/playwright-core node tests/e2e.mjs
```

None of these needs `npm install`. Only a new Excalidraw version does: change it in `package.json`, then `npm install && npm run vendor && npm run build`. For a new draw.io version: `node tools/drawio.mjs v33.0.9 && npm run build`.

Licenses: [THIRD-PARTY.md](THIRD-PARTY.md).
