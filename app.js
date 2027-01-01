/* ============================================================
   app.js — bootstrap, layout rendering, tabs, shortcuts
   ============================================================ */
(function () {
  'use strict';
  const NV = window.NV, D = document;
  const $ = id => D.getElementById(id);
  const S = NV.state;

  NV.renderNovelSelect = () => {
    const sel = $('novelSelect');
    sel.replaceChildren(...NV.state.data.novels.map((n, i) => NV.el('option', { value: i, text: n.title || 'Untitled Novel', selected: i === NV.state.data.cur })));
  };

  NV.addChapter = () => {
    const n = NV.state.novel;
    const ch = NV.newChapter(n.chapters.length + 1);
    n.chapters.push(ch);
    NV.openTab('c' + ch.id); NV.renderSidebar();
    setTimeout(() => D.querySelector('.chapter-title-input')?.focus(), 20);
  };
  NV.addCharacter = () => {
    const c = NV.newChar(NV.state.novel.chars.length + 1);
    NV.state.novel.chars.push(c);
    NV.proof.rebuild();
    NV.openTab('p' + c.id); NV.renderSidebar();
    setTimeout(() => D.querySelector('.char-form input')?.focus(), 20);
  };
  NV.backup = () => {
    const n = NV.state.novel;
    const safe = (n.title || 'novel').replace(/[\\/:*?"<>|]/g, '_');
    NV.download(safe + '.novelist.json', JSON.stringify(NV.state.data, null, 1), 'application/json');
    NV.toast('Full backup exported');
  };

  NV.renderSidebar = () => {
    const n = NV.state.novel, q = S.searchQuery.trim().toLowerCase();
    const card = $('novelCard');
    const today = NV.todayWords(n), total = NV.novelWords(n), goal = Math.max(1, Number(n.goal) || 1000);
    card.replaceChildren(
      NV.el('h2', { text: n.title || 'Untitled Novel' }),
      NV.el('div', { class: 'author', text: n.author || 'No author set' }),
      NV.el('div', { class: 'stats' },
        NV.el('span', {}, NV.el('b', { text: NV.fmt(total) }), ' words'),
        NV.el('span', {}, NV.el('b', { text: NV.fmt(today) }), ' / ' + NV.fmt(goal) + ' today')),
      NV.el('div', { class: 'goal-bar' }, NV.el('i', { style: { width: Math.min(100, today / goal * 100) + '%' } }))
    );
    $('navChapterCount').textContent = n.chapters.length;
    $('navCharCount').textContent = n.chars.length;
    $('dictCount').textContent = n.words.length;

    const list = $('sidebarList');
    if (q) {
      const cHits = [], pHits = [];
      for (const ch of n.chapters) {
        const text = NV.textFromHtml(ch.html);
        const idx = text.toLowerCase().indexOf(q), titleHit = (ch.title || '').toLowerCase().includes(q);
        if (titleHit || idx >= 0) cHits.push({ ch, snippet: idx >= 0 ? text.slice(Math.max(0, idx - 26), idx + q.length + 46).trim() : (ch.summary || '') });
      }
      for (const c of n.chars) {
        if ((c.name + ' ' + c.aliases + ' ' + c.role).toLowerCase().includes(q)) pHits.push(c);
      }
      const result = (label, key, item, sub) => NV.el('div', { class: 'search-result', onclick: () => NV.openTab(key + item.id) },
        NV.el('b', { text: label }), sub ? NV.el('small', { text: sub }) : null);
      list.replaceChildren(
        NV.el('div', { class: 'side-head', text: `Results (${cHits.length + pHits.length})` }),
        ...cHits.map(r => result(r.ch.title || 'Untitled', 'c', r.ch, r.snippet ? '…' + r.snippet + '…' : `${NV.chapterWords(r.ch)} words`)),
        ...pHits.map(c => result(c.name, 'p', c, c.role)),
        (!cHits.length && !pHits.length) ? NV.el('div', { class: 'side-empty', text: 'Nothing found.' }) : null
      );
      return;
    }

    const sideView = S.sideView || 'chapters';
    const k = n.active || '';
    const activeView = k[0] === 'c' ? 'chapters' : k[0] === 'p' ? 'characters' : (NV.SPECIAL[k] ? k : sideView);
    D.querySelectorAll('.nav-item').forEach(b => b.classList.toggle('active', b.dataset.view === activeView));

    if (sideView === 'characters') {
      const item = c => {
        const k = 'p' + c.id;
        return NV.el('div', { class: 'side-item' + (n.active === k ? ' active' : ''), dataset: { ch: c.id } },
          NV.el('span', { class: 'grip', text: '⋮⋮' }),
          NV.el('button', { class: 'main-btn', onclick: () => NV.openTab(k) },
            c.img ? NV.el('img', { class: 'avatar', src: c.img }) : NV.el('span', { class: 'avatar empty', text: (c.name || '?')[0].toUpperCase() }),
            NV.el('span', { class: 'label', text: c.name || 'Unnamed' })),
          NV.el('div', { class: 'row-actions' },
            NV.el('button', { text: '↑', title: 'Move up', onclick: () => { const i = n.chars.indexOf(c); if (n.chars[i - 1]) { [n.chars[i - 1], n.chars[i]] = [n.chars[i], n.chars[i - 1]]; NV.save(); NV.renderSidebar(); } } }),
            NV.el('button', { text: '↓', title: 'Move down', onclick: () => { const i = n.chars.indexOf(c); if (n.chars[i + 1]) { [n.chars[i + 1], n.chars[i]] = [n.chars[i], n.chars[i + 1]]; NV.save(); NV.renderSidebar(); } } }),
            NV.el('button', { class: 'del', text: '✕', title: 'Delete character', onclick: () => removeChar(c) }))
        );
      };
      const removeChar = async c => {
        if (!await NV.dialog({ title: 'Delete character?', message: `Delete “${c.name}” and its portrait? Relationships mentioning them will also be removed.`, ok: 'Delete', danger: true })) return;
        n.chars.splice(n.chars.indexOf(c), 1);
        n.links = n.links.filter(l => l.a !== c.id && l.b !== c.id);
        NV.closeTab('p' + c.id); NV.proof.rebuild(); NV.save(); NV.renderSidebar(); NV.chapter.refresh();
      };
      list.replaceChildren(...[
        NV.el('div', { class: 'side-head' }, 'Characters', NV.el('button', { text: '+', title: 'Add character', onclick: NV.addCharacter })),
        ...n.chars.map(item),
        n.chars.length ? null : NV.el('div', { class: 'side-empty', text: 'No characters yet. Create one to start designing.' }),
        NV.el('button', { class: 'side-add', text: '+ New character', onclick: NV.addCharacter })
      ].filter(Boolean));
    } else {
      const item = (ch, i) => {
        const k = 'c' + ch.id;
        return NV.el('div', {
          class: 'side-item' + (n.active === k ? ' active' : ''),
          draggable: 'true', dataset: { ch: ch.id },
          ondragstart: e => { e.dataTransfer.setData('text/plain', ch.id); e.dataTransfer.effectAllowed = 'move'; },
          ondragover: e => { e.preventDefault(); e.currentTarget.classList.add('drag-over'); },
          ondragleave: e => e.currentTarget.classList.remove('drag-over'),
          ondrop: e => {
            e.preventDefault(); e.currentTarget.classList.remove('drag-over');
            const from = e.dataTransfer.getData('text/plain');
            const fi = n.chapters.findIndex(x => x.id === from), ti = n.chapters.findIndex(x => x.id === ch.id);
            if (fi < 0 || fi === ti) return;
            const [moved] = n.chapters.splice(fi, 1);
            n.chapters.splice(ti, 0, moved);
            NV.save(); NV.renderSidebar();
          }
        },
          NV.el('span', { class: 'grip', text: '⋮⋮' }),
          NV.el('button', { class: 'main-btn', onclick: () => NV.openTab(k) },
            NV.el('span', { class: 'status-dot ' + (ch.status || 'Draft') }),
            NV.el('span', { class: 'label', text: ch.title || 'Untitled' }),
            NV.el('span', { class: 'sub', text: NV.fmt(NV.chapterWords(ch)) })),
          NV.el('div', { class: 'row-actions' },
            NV.el('button', { text: '↑', title: 'Move up', onclick: () => { if (n.chapters[i - 1]) { [n.chapters[i - 1], n.chapters[i]] = [n.chapters[i], n.chapters[i - 1]]; NV.save(); NV.renderSidebar(); } } }),
            NV.el('button', { text: '↓', title: 'Move down', onclick: () => { if (n.chapters[i + 1]) { [n.chapters[i + 1], n.chapters[i]] = [n.chapters[i], n.chapters[i + 1]]; NV.save(); NV.renderSidebar(); } } }),
            NV.el('button', { class: 'del', text: '✕', title: 'Delete chapter', onclick: () => removeChapter(ch) }))
        );
      };
      const removeChapter = async ch => {
        if (!await NV.dialog({ title: 'Delete chapter?', message: `Permanently delete “${ch.title}” (${NV.chapterWords(ch)} words)?`, ok: 'Delete', danger: true })) return;
        n.chapters.splice(n.chapters.indexOf(ch), 1);
        NV.closeTab('c' + ch.id); NV.save(); NV.renderSidebar();
      };
      let lastVol = null;
      const kids = [NV.el('div', { class: 'side-head' }, 'Chapters', NV.el('button', { text: '+', title: 'Add chapter', onclick: NV.addChapter }))];
      n.chapters.forEach((ch, i) => {
        if (ch.vol && ch.vol !== lastVol) kids.push(NV.el('div', { class: 'side-volume', text: ch.vol }));
        if (ch.vol) lastVol = ch.vol;
        kids.push(item(ch, i));
      });
      if (!n.chapters.length) kids.push(NV.el('div', { class: 'side-empty', text: 'Your story starts here.' }));
      kids.push(NV.el('button', { class: 'side-add', text: '+ New chapter', onclick: NV.addChapter }));
      list.replaceChildren(...kids);
    }
  };

  NV.renderTabs = () => {
    const n = NV.state.novel;
    const bar = $('tabbar');
    bar.replaceChildren(...n.tabs.map(t => NV.el('div', { class: 'tab' + (n.active === t.k ? ' active' : '') + (t.pin ? ' pinned' : '') },
      NV.el('button', { class: 'tab-label', text: NV.tabLabel(t.k), onclick: () => NV.openTab(t.k), ondblclick: () => NV.pinTab(t.k), title: 'Double-click to pin' }),
      NV.el('button', { class: 'tab-close', text: '×', title: 'Close tab', onclick: () => NV.closeTab(t.k) }))));
  };

  const welcome = () => NV.el('div', { class: 'pane' }, NV.el('div', { class: 'chapter-wrap', style: { textAlign: 'center', paddingTop: '11vh' } },
    NV.el('div', { style: { fontSize: '46px', color: 'var(--accent)', opacity: '.7' }, text: '✦' }),
    NV.el('h1', { class: 'pane-title', style: { marginTop: '12px' }, text: 'The page is yours.' }),
    NV.el('p', { class: 'pane-sub', style: { marginBottom: '26px' }, text: 'Open a chapter from the sidebar, or begin something new.' }),
    NV.el('div', { class: 'row', style: { justifyContent: 'center' } },
      NV.el('button', { class: 'btn primary', text: 'Write a chapter', onclick: NV.addChapter }),
      NV.el('button', { class: 'btn', text: 'Design a character', onclick: NV.addCharacter }),
      NV.el('button', { class: 'btn', text: 'Relationship map', onclick: () => NV.openTab('map') }),
      NV.el('button', { class: 'btn', text: 'Timeline', onclick: () => NV.openTab('timeline') }))));

  NV.renderStage = () => {
    const n = NV.state.novel, stage = $('stage');
    NV.proof.hidePopover();
    const k = n.active;
    if (!k) { stage.replaceChildren(welcome()); NV.chapter.current = null; NV.renderInspector(); return; }
    const target = NV.findTab(k);
    if (!target) { n.active = ''; stage.replaceChildren(welcome()); NV.renderInspector(); return; }
    let pane;
    if (k[0] === 'c') { pane = NV.chapter.pane(target); S.sideView = 'chapters'; }
    else if (k[0] === 'p') { pane = NV.char.pane(target); S.sideView = 'characters'; }
    else pane = NV.views.pane(k);
    stage.replaceChildren(pane);
    stage.scrollTop = 0;
    NV.renderSidebar();
    NV.renderInspector();
  };

  NV.updateMeta = () => {
    const n = NV.state.novel;
    if (!n) return;
    const cur = n.active && n.active[0] === 'c' ? NV.findTab(n.active) : null;
    $('statusChapter').textContent = cur ? (cur.title || 'Untitled chapter') : (NV.tabLabel(n.active) || 'No chapter open');
    const total = NV.novelWords(n), today = NV.todayWords(n), goal = Math.max(1, Number(n.goal) || 1000);
    $('statusNovel').textContent = NV.fmt(total) + ' words';
    $('statusGoal').textContent = NV.fmt(today) + ' / ' + NV.fmt(goal) + ' today';
    $('goalMiniBar').style.width = Math.min(100, today / goal * 100) + '%';
    const card = $('novelCard');
    if (card.querySelector('.stats')) {
      card.querySelector('.stats').innerHTML = `<span><b>${NV.fmt(total)}</b> words</span><span><b>${NV.fmt(today)}</b> / ${NV.fmt(goal)} today</span>`;
      const bar = card.querySelector('.goal-bar > i'); if (bar) bar.style.width = Math.min(100, today / goal * 100) + '%';
    }
    if (NV.chapter.current && NV.chapter.current.chapter === cur) NV.chapter.current.updateStats();
  };

  NV.renderInspector = () => {
    const ed = NV.chapter.current && NV.chapter.current.editor;
    NV.proof.inspector(ed && ed.isConnected ? ed : null);
  };
  NV.renderAll = () => {
    NV.renderNovelSelect(); NV.renderSidebar(); NV.renderTabs(); NV.renderStage(); NV.updateMeta(); NV.look();
  };

  NV.look = () => {
    const d = NV.state.data;
    D.body.classList.toggle('light', !!d.light);
    D.documentElement.style.setProperty('--editor-size', (Math.min(28, Math.max(14, d.size || 19))) + 'px');
    NV.save();
  };
  NV.focusMode = () => { D.body.classList.toggle('focus'); };

  const shortcutsDialog = () => {
    const rows = [
      ['Focus / typewriter mode', 'F9'], ['Search the novel', 'Ctrl / ⌘ + K'], ['Save now', 'Ctrl / ⌘ + S'],
      ['New chapter', 'Alt + N'], ['Close tab', 'Alt + W'], ['Previous / next tab', 'Alt + [ / ]'],
      ['Pin a tab', 'Double-click tab'], ['Reorder chapters', 'Drag in sidebar'],
      ['Fix / suggest a word', 'Click underlined word'], ['Shortcuts', '?'], ['Close dialog / exit focus', 'Esc']
    ];
    NV.modal(NV.el('div', {},
      NV.el('div', { class: 'modal-head' }, NV.el('h3', { text: 'Keyboard & craft' }),
        NV.el('button', { class: 'btn ghost icon sm', text: '✕', onclick: NV.closeModal })),
      NV.el('p', { text: 'Novelist works completely offline. Autocorrection uses a bundled English dictionary plus your character names and custom words.', style: { color: 'var(--muted)', marginBottom: '16px' } }),
      NV.el('div', { class: 'shortcut-list' }, ...rows.map(([label, key]) =>
        NV.el('div', { class: 'shortcut-row' }, NV.el('span', { text: label }), NV.el('kbd', { text: key }))))));
  };

  function wire() {
    $('novelSelect').onchange = e => NV.setNovel(Number(e.target.value));
    $('btnNewNovel').onclick = async () => {
      if (!await NV.dialog({ title: 'New novel', message: 'Create a separate workspace for another story?', ok: 'Create novel' })) return;
      const d = NV.state.data;
      const n = NV.newNovel('Untitled Novel ' + (d.novels.length + 1));
      d.novels.push(n); NV.setNovel(d.novels.length - 1);
      NV.openTab('settings');
    };
    $('btnBackup').onclick = NV.backup;
    $('btnOpenFolder').hidden = !NV.isDesktop;
    if (NV.isDesktop) $('btnOpenFolder').onclick = () => NV.storage.openFolder();
    $('btnTheme').onclick = () => { NV.state.data.light = !NV.state.data.light; NV.look(); };
    $('btnFontDown').onclick = () => { NV.state.data.size = Math.max(14, (NV.state.data.size || 19) - 1); NV.look(); };
    $('btnFontUp').onclick = () => { NV.state.data.size = Math.min(28, (NV.state.data.size || 19) + 1); NV.look(); };
    $('btnFocus').onclick = NV.focusMode;
    $('btnHelp').onclick = shortcutsDialog;
    $('btnSearchAll').onclick = () => { D.body.classList.remove('focus'); $('sidebarSearch').focus(); };
    $('btnDictionary').onclick = () => NV.openTab('dict');
    $('btnSettings').onclick = () => NV.openTab('settings');
    $('btnToggleInspector').onclick = () => { S.inspectorOpen = !S.inspectorOpen; $('inspector').hidden = !S.inspectorOpen; if (S.inspectorOpen) NV.renderInspector(); };
    $('btnCloseInspector').onclick = () => { S.inspectorOpen = false; $('inspector').hidden = true; };
    $('sidebarSearch').oninput = e => { S.searchQuery = e.target.value; NV.renderSidebar(); };

    D.querySelectorAll('.nav-item').forEach(b => b.onclick = () => {
      const v = b.dataset.view;
      if (v === 'map' || v === 'timeline') NV.openTab(v);
      else { S.sideView = v; NV.renderSidebar(); }
    });
    $('modalBackdrop').onclick = e => { if (e.target === $('modalBackdrop')) NV.closeModal(); };
    D.addEventListener('click', e => { if (!e.target.closest('.suggest-popover') && !e.target.closest('.editor')) NV.proof.hidePopover(); });
    D.addEventListener('scroll', () => NV.proof.hidePopover(), true);

    D.onkeydown = e => {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(D.activeElement?.tagName) || D.activeElement?.isContentEditable;
      const k = e.code, mod = e.ctrlKey || e.metaKey;
      if (e.key === 'Escape') { NV.closeModal(); NV.proof.hidePopover(); if (D.body.classList.contains('focus')) NV.focusMode(); return; }
      if (mod && k === 'KeyK') { e.preventDefault(); D.body.classList.remove('focus'); $('sidebarSearch').focus(); $('sidebarSearch').select(); return; }
      if (mod && k === 'KeyS') { e.preventDefault(); NV.flush().then(() => NV.toast('Saved')); return; }
      if (e.altKey && k === 'KeyN') { e.preventDefault(); NV.addChapter(); return; }
      if (e.altKey && k === 'KeyW') { e.preventDefault(); NV.closeTab(NV.state.novel.active); return; }
      if (e.altKey && (k === 'BracketLeft' || k === 'BracketRight')) {
        e.preventDefault();
        const tabs = NV.state.novel.tabs;
        if (tabs.length) {
          const i = tabs.findIndex(t => t.k === NV.state.novel.active);
          NV.openTab(tabs[(i + (k === 'BracketRight' ? 1 : -1) + tabs.length) % tabs.length].k);
        }
        return;
      }
      if (k === 'F9') { e.preventDefault(); NV.focusMode(); return; }
      if (!typing && e.key === '?') { e.preventDefault(); shortcutsDialog(); }
    };
    D.onbeforeunload = e => {
      if (S.dirty) { NV.flush(); if (!NV.isDesktop) e.preventDefault(); }
    };
    $('statusMode').textContent = NV.isDesktop ? 'Desktop · Local files' : 'Offline · Local';
  }

  async function start() {
    wire();
    try { NV.setData(await NV.storage.load()); }
    catch (err) {
      D.body.innerHTML = '<div style="padding:40px;font-family:Georgia,serif;max-width:600px">' +
        '<h1>Could not read your saved work</h1><p>Nothing was overwritten. Please check your browser settings or export your data from the previous version.</p>' +
        '<pre style="white-space:pre-wrap;color:#df8076">' + NV.esc(String(err)) + '</pre></div>';
      return;
    }
    if (!NV.state.data.size) NV.state.data.size = 19;
    NV.proof.rebuild();
    const n = NV.state.novel;
    if (!n.tabs.length && n.chapters.length) n.tabs.push({ k: 'c' + n.chapters[0].id, pin: false });
    if (!n.active) n.active = n.tabs.length ? n.tabs[0].k : '';
    NV.renderAll();
    NV.setStatus('Saved');
    if (NV.storageMode() === 'memory') NV.toast('This browser blocks local storage — export a backup regularly', true);
  }
  start();
})();
