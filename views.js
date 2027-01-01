/* ============================================================
   views.js — relationship map, timeline, dictionary, settings
   ============================================================ */
(function () {
  'use strict';
  const NV = window.NV, D = document;
  const V = NV.views = {};

  /* ---------------- Relationship map ---------------- */
  V.mapPane = () => {
    const n = NV.state.novel;
    const v = n.view || (n.view = { x: 0, y: 0, z: 1 });
    const shell = NV.el('div', { class: 'map-shell' });
    const world = NV.el('div', { class: 'map-world' });
    const svg = D.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'map-svg');
    world.append(svg);
    shell.append(world);

    const place = () => { world.style.transform = `translate(${v.x}px,${v.y}px) scale(${v.z})`; };
    const svgEl = (tag, attrs) => {
      const e = D.createElementNS(svg.namespaceURI, tag);
      for (const [k, val] of Object.entries(attrs)) e.setAttribute(k, val);
      svg.append(e); return e;
    };
    const drawLines = () => {
      svg.replaceChildren();
      for (const l of n.links) {
        const a = n.chars.find(c => c.id === l.a), b = n.chars.find(c => c.id === l.b);
        if (!a || !b) continue;
        const x1 = a.x + 73, y1 = a.y + 80, x2 = b.x + 73, y2 = b.y + 80;
        const mx = (x1 + x2) / 2, my = (y1 + y2) / 2 - 22;
        const color = NV.relTypes[l.type] || 'var(--accent)';
        svgEl('path', { d: `M${x1} ${y1} Q${mx} ${my} ${x2} ${y2}`, fill: 'none', stroke: color, 'stroke-width': 2, 'stroke-opacity': .8 });
        const tw = Math.max(44, (l.type || '').length * 7 + 16);
        svgEl('rect', { x: mx - tw / 2, y: my - 10, width: tw, height: 19, rx: 9, fill: 'var(--surface)', stroke: color, 'stroke-width': 1 });
        const t = svgEl('text', { x: mx, y: my + 3, class: 'rel-label', fill: color });
        t.textContent = l.type || 'linked';
      }
    };
    const renderCards = () => {
      world.querySelectorAll('.map-card').forEach(e => e.remove());
      for (const c of n.chars) {
        const card = NV.el('div', { class: 'map-card', style: { left: c.x + 'px', top: c.y + 'px' }, dataset: { id: c.id } },
          c.img ? NV.el('img', { src: c.img }) : NV.el('div', { class: 'empty-portrait', text: (c.name || '?')[0].toUpperCase() }),
          NV.el('b', { text: c.name || 'Unnamed' }),
          NV.el('small', { text: c.role || '' }),
          NV.el('div', { class: 'link-handle', title: 'Drag to another character to connect', text: '+' }));
        card.onpointerdown = e => {
          e.stopPropagation();
          if (e.target.classList.contains('link-handle')) { startConnect(e, c); return; }
          let sx = e.clientX, sy = e.clientY, moved = 0;
          card.setPointerCapture(e.pointerId);
          card.onpointermove = m => {
            const dx = m.clientX - sx, dy = m.clientY - sy;
            moved += Math.abs(dx) + Math.abs(dy);
            c.x += dx / v.z; c.y += dy / v.z;
            card.style.left = c.x + 'px'; card.style.top = c.y + 'px';
            sx = m.clientX; sy = m.clientY; drawLines();
          };
          card.onpointerup = () => {
            card.onpointermove = null;
            if (moved < 4) NV.openTab('p' + c.id); else NV.save();
          };
        };
        world.append(card);
      }
      drawLines();
    };

    let tempLine = null;
    const startConnect = (e, from) => {
      e.stopPropagation(); e.preventDefault();
      tempLine = svgEl('path', { d: '', fill: 'none', stroke: 'var(--accent)', 'stroke-width': 2, 'stroke-dasharray': '5 4' });
      const onMove = m => {
        const rect = shell.getBoundingClientRect();
        const x = (m.clientX - rect.left - v.x) / v.z, y = (m.clientY - rect.top - v.y) / v.z;
        tempLine.setAttribute('d', `M${from.x + 73} ${from.y + 80} L${x} ${y}`);
      };
      const onUp = m => {
        D.removeEventListener('pointermove', onMove);
        D.removeEventListener('pointerup', onUp);
        tempLine.remove(); tempLine = null;
        const target = D.elementFromPoint(m.clientX, m.clientY)?.closest('.map-card');
        if (!target || target.dataset.id === from.id) { renderCards(); return; }
        const to = n.chars.find(c => c.id === target.dataset.id);
        if (to) linkDialog(from, to);
      };
      D.addEventListener('pointermove', onMove);
      D.addEventListener('pointerup', onUp);
    };

    const linkDialog = (from, to) => {
      if (n.links.some(l => (l.a === from.id && l.b === to.id) || (l.a === to.id && l.b === from.id))) {
        NV.toast('These characters are already connected'); return;
      }
      const typeInput = NV.el('input', { type: 'text', value: 'ally', placeholder: 'Relationship label' });
      const noteInput = NV.el('textarea', { rows: 2, placeholder: 'Optional note about this relationship…' });
      NV.modal(NV.el('div', {},
        NV.el('div', { class: 'modal-head' }, NV.el('h3', { text: 'Connect characters' }),
          NV.el('button', { class: 'btn ghost icon sm', text: '✕', onclick: NV.closeModal })),
        NV.el('p', { text: `${from.name} ↔ ${to.name}`, style: { fontFamily: 'var(--serif)', fontSize: '16px', margin: '0 0 14px' } }),
        NV.el('div', { class: 'preset-row', style: { marginBottom: '14px' } },
          ...Object.keys(NV.relTypes).map(t => NV.el('button', {
            class: 'preset-chip', text: t, onclick: () => { typeInput.value = t; }
          }))),
        NV.el('label', { class: 'field', style: { marginBottom: '10px' } }, NV.el('span', { text: 'Label' }), typeInput),
        NV.el('label', { class: 'field', style: { marginBottom: '16px' } }, NV.el('span', { text: 'Note' }), noteInput),
        NV.el('div', { class: 'row', style: { justifyContent: 'flex-end' } },
          NV.el('button', { class: 'btn', text: 'Cancel', onclick: NV.closeModal }),
          NV.el('button', { class: 'btn primary', text: 'Connect', onclick: () => {
            n.links.push({ id: NV.uid(), a: from.id, b: to.id, type: typeInput.value.trim() || 'ally', note: noteInput.value.trim() });
            NV.save(); NV.closeModal(); renderCards(); renderLinks(); NV.toast('Relationship added');
          } }))
      ));
    };

    shell.onpointerdown = e => {
      if (e.target.closest('.map-card') || e.target.closest('.map-toolbar')) return;
      let sx = e.clientX, sy = e.clientY;
      shell.setPointerCapture(e.pointerId);
      shell.onpointermove = m => {
        v.x += m.clientX - sx; v.y += m.clientY - sy;
        sx = m.clientX; sy = m.clientY; place();
      };
      shell.onpointerup = () => { shell.onpointermove = null; NV.save(); };
    };
    shell.onwheel = e => {
      e.preventDefault();
      const rect = shell.getBoundingClientRect(), px = e.clientX - rect.left, py = e.clientY - rect.top;
      const nz = Math.min(2.2, Math.max(.35, v.z * (e.deltaY < 0 ? 1.1 : .9)));
      v.x = px - (px - v.x) * (nz / v.z); v.y = py - (py - v.y) * (nz / v.z);
      v.z = nz; place(); NV.save();
    };

    const zoom = factor => { v.z = Math.min(2.2, Math.max(.35, v.z * factor)); place(); NV.save(); };
    const fit = () => {
      if (!n.chars.length) return;
      const minX = Math.min(...n.chars.map(c => c.x)), maxX = Math.max(...n.chars.map(c => c.x + 146));
      const minY = Math.min(...n.chars.map(c => c.y)), maxY = Math.max(...n.chars.map(c => c.y + 190));
      const rect = shell.getBoundingClientRect();
      v.z = Math.min(1.3, Math.max(.35, Math.min((rect.width - 60) / (maxX - minX), (rect.height - 60) / (maxY - minY))));
      v.x = (rect.width - (maxX - minX) * v.z) / 2 - minX * v.z;
      v.y = (rect.height - (maxY - minY) * v.z) / 2 - minY * v.z;
      place(); NV.save();
    };
    const toolbar = NV.el('div', { class: 'map-toolbar' },
      NV.el('button', { class: 'btn ghost sm', text: '−', title: 'Zoom out', onclick: () => zoom(.85) }),
      NV.el('button', { class: 'btn ghost sm', text: '+', title: 'Zoom in', onclick: () => zoom(1.18) }),
      NV.el('button', { class: 'btn ghost sm', text: 'Fit', title: 'Fit all characters', onclick: fit }));
    shell.append(toolbar);

    const linkList = NV.el('div', { class: 'card map-link-panel' });
    const renderLinks = () => {
      linkList.replaceChildren(...[
        NV.el('span', { class: 'eyebrow accent', text: 'Relationships (' + n.links.length + ')' }),
        n.links.length ? null : NV.el('p', { text: 'Drag the + handle on a character card onto another character to connect them.', style: { color: 'var(--muted)', fontSize: '12px' } }),
        ...n.links.map(l => {
          const a = n.chars.find(c => c.id === l.a), b = n.chars.find(c => c.id === l.b);
          const label = NV.el('input', { type: 'text', value: l.type, oninput: e => { l.type = e.target.value; NV.save(); drawLines(); } });
          const note = NV.el('input', { type: 'text', value: l.note || '', placeholder: 'Note…', oninput: e => { l.note = e.target.value; NV.save(); } });
          return NV.el('div', { class: 'custom-row' },
            NV.el('span', { style: { minWidth: '150px', fontSize: '12px', color: 'var(--text-soft)' }, text: `${a ? a.name : '?'} ↔ ${b ? b.name : '?'}` }),
            label, note,
            NV.el('button', { class: 'btn ghost icon sm', text: '✕', title: 'Remove link', onclick: () => { n.links.splice(n.links.indexOf(l), 1); NV.save(); drawLines(); renderLinks(); } }));
        })
      ].filter(Boolean));
    };

    place(); renderCards(); renderLinks();
    return NV.el('div', { class: 'pane' },
      NV.el('div', { class: 'pane-head' },
        NV.el('div', {}, NV.el('h1', { class: 'pane-title', text: 'Relationship Map' }),
          NV.el('p', { class: 'pane-sub', text: 'Drag cards to arrange · drag + to connect · click a card to open its sheet · scroll to zoom' })),
        NV.el('div', { class: 'row' },
          NV.el('button', { class: 'btn primary sm', text: '+ Add character', onclick: () => NV.addCharacter() }))),
      shell, linkList);
  };

  /* ---------------- Timeline ---------------- */
  V.timelinePane = () => {
    const n = NV.state.novel;
    const fc = NV.el('select', { style: { width: '160px' } }), fp = NV.el('select', { style: { width: '160px' } });
    const opts = (arr, all) => [NV.el('option', { value: '', text: all }), ...arr.map(x => NV.el('option', { value: x.id, text: x.title || x.name || 'Untitled' }))];
    const list = NV.el('div', { class: 'timeline-list' });
    const visible = () => n.events.filter(e => (!fc.value || e.ch === fc.value) && (!fp.value || e.who === fp.value));
    const draw = () => {
      fc.replaceChildren(...opts(n.chapters, 'All chapters'));
      fp.replaceChildren(...opts(n.chars, 'All characters'));
      const evs = visible();
      list.replaceChildren(...evs.map(e => {
        const i = n.events.indexOf(e);
        const ch = NV.el('select', {}, ...opts(n.chapters, 'No chapter'));
        const who = NV.el('select', {}, ...opts(n.chars, 'No character'));
        ch.value = e.ch || ''; who.value = e.who || '';
        ch.onchange = () => { e.ch = ch.value; NV.save(); };
        who.onchange = () => { e.who = who.value; NV.save(); };
        return NV.el('div', { class: 'timeline-event' }, NV.el('div', { class: 'card' },
          NV.el('div', { class: 'ev-head' },
            NV.el('input', { type: 'text', class: 'ev-date', style: { width: '120px' }, value: e.date || '', placeholder: 'Date / era', oninput: ev => { e.date = ev.target.value; NV.save(); } }),
            NV.el('input', { type: 'text', class: 'ev-title', value: e.title || '', placeholder: 'Event title', oninput: ev => { e.title = ev.target.value; NV.save(); } }),
            NV.el('button', { class: 'btn ghost icon sm', title: 'Move up', text: '↑', onclick: () => { if (n.events[i - 1]) { [n.events[i - 1], n.events[i]] = [n.events[i], n.events[i - 1]]; NV.save(); draw(); } } }),
            NV.el('button', { class: 'btn ghost icon sm', title: 'Move down', text: '↓', onclick: () => { if (n.events[i + 1]) { [n.events[i + 1], n.events[i]] = [n.events[i], n.events[i + 1]]; NV.save(); draw(); } } }),
            NV.el('button', { class: 'btn ghost icon sm', title: 'Delete event', text: '✕', onclick: async () => {
              if (await NV.dialog({ title: 'Delete event?', message: `Remove “${e.title || 'Untitled event'}” from the timeline?`, ok: 'Delete', danger: true })) {
                n.events.splice(i, 1); NV.save(); draw();
              }
            } })),
          (() => { const t = NV.el('textarea', { rows: 2, placeholder: 'What happens…', oninput: ev => { e.desc = ev.target.value; NV.save(); } }); t.value = e.desc || ''; return t; })(),
          NV.el('div', { class: 'row', style: { marginTop: '8px' } }, ch, who)));
      }));
    };
    fc.onchange = fp.onchange = draw;
    draw();
    return NV.el('div', { class: 'pane' }, NV.el('div', { class: 'timeline-wrap' },
      NV.el('div', { class: 'pane-head' },
        NV.el('div', {}, NV.el('h1', { class: 'pane-title', text: 'Story Timeline' }),
          NV.el('p', { class: 'pane-sub', text: 'Keep events, chapters, and characters in chronological order' })),
        NV.el('div', { class: 'row' }, fc, fp,
          NV.el('button', { class: 'btn primary sm', text: '+ Add event', onclick: () => {
            n.events.push({ id: NV.uid(), title: '', date: '', desc: '', ch: fc.value, who: fp.value });
            NV.save(); draw();
          } }))),
      list));
  };

  /* ---------------- Dictionary ---------------- */
  V.dictPane = () => {
    const n = NV.state.novel;
    const input = NV.el('input', { type: 'text', placeholder: 'Add a name, place, or invented word…' });
    const chips = NV.el('div', { class: 'word-chips' });
    const draw = () => {
      chips.replaceChildren(...n.words.map(w => NV.el('span', { class: 'word-chip', text: w },
        NV.el('button', { text: '✕', title: 'Remove', onclick: () => { n.words.splice(n.words.indexOf(w), 1); NV.proof.rebuild(); NV.save(); draw(); NV.chapter.refresh(); } }))));
      D.getElementById('dictCount').textContent = n.words.length;
    };
    const add = () => {
      const w = input.value.trim();
      if (!w) return;
      NV.proof.addWord(null, w);
      input.value = ''; draw(); NV.chapter.refresh();
    };
    input.onkeydown = e => { if (e.key === 'Enter') add(); };
    draw();
    return NV.el('div', { class: 'pane' }, NV.el('div', { style: { maxWidth: '760px' } },
      NV.el('div', { class: 'pane-head' }, NV.el('div', {},
        NV.el('h1', { class: 'pane-title', text: 'Custom Dictionary' }),
        NV.el('p', { class: 'pane-sub', text: 'Names, places, and invented terms are never flagged as misspellings' }))),
      NV.el('div', { class: 'card stack' },
        NV.el('div', { class: 'row' }, input, NV.el('button', { class: 'btn primary', text: 'Add word', onclick: add })),
        NV.el('span', { class: 'eyebrow accent', text: 'Your words' }),
        chips,
        chips.childNodes.length ? null : NV.el('p', { text: 'No custom words yet. Add one above or click “Add to dictionary” in the proofreader.', style: { color: 'var(--muted)' } }),
        NV.el('div', { class: 'divider' }),
        NV.el('span', { class: 'eyebrow', text: 'Always protected automatically' }),
        NV.el('p', { text: 'Character names and aliases from your character sheets, plus 69,000+ bundled English words. Everything is checked offline.', style: { margin: 0, color: 'var(--muted)', fontSize: '12px' } }))));
  };

  /* ---------------- Settings ---------------- */
  V.settingsPane = () => {
    const n = NV.state.novel;
    const f = (label, key, opts = {}) => {
      const e = NV.el(opts.tag || 'input', opts.attrs || {});
      e.value = n[key] ?? '';
      e.oninput = () => { n[key] = opts.num ? Number(e.value) || 0 : e.value; NV.save(); if (key === 'title') { NV.renderNovelSelect(); NV.renderSidebar(); } };
      return NV.el('label', { class: 'field' }, NV.el('span', { text: label }), e);
    };
    const restoreInput = NV.el('input', { type: 'file', accept: '.json', style: { display: 'none' }, onchange: async e => {
      const file = e.target.files[0]; e.target.value = '';
      if (!file) return;
      try {
        const obj = JSON.parse(await file.text());
        if (!Array.isArray(obj.chapters) || !Array.isArray(obj.chars)) throw new Error('bad');
        obj.id = NV.uid();
        const d = NV.state.data;
        d.novels.push(Object.assign(NV.newNovel(), obj));
        NV.setNovel(d.novels.length - 1);
        NV.toast('Backup restored as a new novel');
      } catch (_) { NV.toast('That file is not a Novelist backup', true); }
    }});

    return NV.el('div', { class: 'pane' }, NV.el('div', { class: 'settings-grid' },
      NV.el('div', { class: 'pane-head' }, NV.el('div', {},
        NV.el('h1', { class: 'pane-title', text: 'Novel Settings' }),
        NV.el('p', { class: 'pane-sub', text: 'Everything is stored locally on this computer — no cloud, no account' }))),
      NV.el('div', { class: 'card stack' },
        NV.el('span', { class: 'eyebrow accent', text: 'Manuscript' }),
        f('Title', 'title'),
        NV.el('div', { class: 'grid-2' }, f('Author', 'author'), f('Daily word goal', 'goal', { num: true, attrs: { type: 'number', min: 1 } })),
        f('Genre / notes', 'notes', { tag: 'textarea' })),
      NV.el('div', { class: 'card stack' },
        NV.el('span', { class: 'eyebrow accent', text: 'Export & backup' }),
        NV.el('div', { class: 'row' },
          NV.el('button', { class: 'btn primary', text: 'Export full backup (.json)', onclick: () => NV.backup() }),
          NV.el('button', { class: 'btn', text: 'Restore backup', onclick: () => restoreInput.click() }),
          restoreInput),
        NV.el('div', { class: 'row' },
          NV.el('button', { class: 'btn', text: 'Export Markdown', onclick: () => NV.chapter.exportNovel('md') }),
          NV.el('button', { class: 'btn', text: 'Export plain text', onclick: () => NV.chapter.exportNovel('txt') }),
          NV.el('button', { class: 'btn', text: 'Print novel', onclick: () => NV.chapter.printNovel() })),
        NV.el('p', { text: `Storage: ${NV.isDesktop ? 'local files on your computer' : (NV.storageMode() === 'indexeddb' ? 'browser IndexedDB (local)' : 'browser local storage (local)')} · 100% offline`, style: { margin: 0, color: 'var(--faint)', fontSize: '11px' } })),
      NV.isDesktop ? NV.el('div', { class: 'card stack' },
        NV.el('span', { class: 'eyebrow accent', text: 'Storage location — any drive (C:, D:, …)' }),
        NV.el('div', { class: 'row' },
          NV.el('code', { style: { flex: 1, fontSize: '11.5px', color: 'var(--text-soft)', wordBreak: 'break-all' }, text: NV.storage.getFolder() }),
          NV.el('button', { class: 'btn sm', text: 'Open folder', onclick: () => NV.storage.openFolder() }),
          NV.el('button', { class: 'btn accent sm', text: 'Change drive / folder', onclick: async () => {
            const next = NV.storage.chooseFolder();
            if (next) {
              NV.state.dirty = true;
              await NV.flush();
              NV.renderStage();
              NV.toast('Novels folder changed to ' + next);
            }
          } }))) : null,
      NV.el('div', { class: 'card stack' },
        NV.el('span', { class: 'eyebrow', text: 'Danger zone' }),
        NV.el('button', { class: 'btn danger', style: { justifySelf: 'start' }, text: 'Delete this novel', onclick: async () => {
          if (await NV.dialog({ title: 'Delete novel?', message: `This permanently deletes “${n.title}” and all its chapters, characters, and drawings. Export a backup first.`, ok: 'Delete novel', danger: true })) {
            const d = NV.state.data;
            d.novels.splice(d.cur, 1);
            if (!d.novels.length) d.novels.push(NV.newNovel());
            NV.setNovel(Math.min(d.cur, d.novels.length - 1));
          }
        } }))));
  };

  V.pane = key => ({ map: V.mapPane, timeline: V.timelinePane, dict: V.dictPane, settings: V.settingsPane }[key]());
})();
