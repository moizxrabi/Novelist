# Novelist — The Writer's Atelier

A local-first writing app for web novel authors. **No backend, no account, no cloud, no internet required.**

## What's inside

- **Chapters** — rich-text editor (headings, bold/italic, quotes, lists, scene breaks), volumes/acts, status, summaries, word count, reading time, focus/typewriter mode, version snapshots, Markdown/TXT/print export.
- **Multi-tab workspace** — open chapters, character sheets, relationship map, timeline, dictionary, and settings side by side. Pin tabs by double-clicking.
- **Offline autocorrection** — 69,000+ bundled English words, live wavy underlines, click a highlighted word for suggestions, custom dictionary, automatic protection of character names and aliases, repeated-word/punctuation/quote fixes, and character-name consistency checks.
- **Character designer** — name, aliases, role, age, pronouns, **eye color**, **hair color**, **hairstyle**, skin tone, height/build, outfit, features, personality, backstory, notes, custom fields; built-in sketch studio (brush, eraser, size, opacity, palette, undo/redo) plus drag-and-drop image upload; printable and PNG reference sheets.
- **Relationship map** — draggable portrait cards, drag the `+` handle to connect characters with labeled relationships and notes, pan/zoom/fit.
- **Timeline** — dated story events linked to chapters and characters, reorderable and filterable.
- **Data safety** — autosave with status indicator, full backup export/restore (including drawings).

## Run in your browser (no install)

Double-click `index.html` in Chrome or Edge. Everything works offline.

If your browser blocks local storage for `file://` pages, serve the folder locally instead:

```powershell
python -m http.server 8080
```

then open `http://localhost:8080`.

## Build the Windows `.exe`

1. Install [Node.js](https://nodejs.org) (includes npm).
2. Open this folder in a terminal and run:

```powershell
npm install
npm run dist
```

3. `npm run dist` builds a **portable** `Novelist 2.0.0.exe` in `dist/` — copy it to C:, D:, or any drive and run it directly.
   `npm run dist:installer` builds a **setup installer** with a Destination Location screen where you can choose any drive and folder before installing.

Building downloads Electron once; the finished app never needs internet. On first launch, the desktop app asks which drive and folder should hold your novels (you can change it later in **Novel settings → Storage location**, or set `NOVELIST_FOLDER` before launching). Inside that folder:

```
novelist.json          # state (without image blobs)
assets/                # character portraits as PNG/JPG/WebP files
chapters/              # readable Markdown copies of every chapter
```

## Shortcuts

| Action | Shortcut |
|---|---|
| Focus / typewriter mode | `F9` |
| Search the novel | `Ctrl+K` |
| Save now | `Ctrl+S` |
| New chapter | `Alt+N` |
| Close tab | `Alt+W` |
| Previous / next tab | `Alt+[` / `Alt+]` |
| Pin a tab | Double-click the tab |
| Reorder chapters | Drag in the sidebar |
| Fix / suggest a word | Click an underlined word |
| Keyboard shortcuts | `?` |

## Privacy

`index.html` sets a strict Content Security Policy (`default-src 'none'`). The app makes zero network requests; your manuscript, drawings, and dictionary stay on your computer.

## Word list attribution

`dict.js` is generated from SCOWL word lists (Copyright 2000–2016 Kevin Atkinson; permission to use, copy, modify, distribute and sell for any purpose provided the copyright and permission notice appear in supporting documentation) and frequency ordering from `most-common-words-by-language` (MIT). The full SCOWL copyright notice is included in `DICT-LICENSE.txt`.
