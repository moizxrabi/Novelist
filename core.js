/* ============================================================
   core.js — data model, local storage adapters, utilities
   No backend. No network. Works from file://, localhost, or Electron.
   ============================================================ */
(function () {
  'use strict';
  const NV = window.NV = window.NV || {};
  const D = document;

  NV.uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  NV.esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  NV.el = function (tag, props, ...kids) {
    const e = D.createElement(tag);
    if (props) for (const [k, v] of Object.entries(props)) {
      if (v == null || v === false) continue;
      if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2).toLowerCase(), v);
      else if (k === 'class') e.className = v;
      else if (k === 'html') e.innerHTML = v;
      else if (k === 'text') e.textContent = v;
      else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
      else if (k === 'dataset') Object.assign(e.dataset, v);
      else if (k === 'value' && 'value' in e) e.value = v;
      else if (v === true) e.setAttribute(k, '');
      else e.setAttribute(k, v);
    }
    for (const kid of kids.flat(Infinity)) {
      if (kid == null || kid === false) continue;
      e.append(kid.nodeType ? kid : D.createTextNode(String(kid)));
    }
    return e;
  };
  NV.svg = function (path, size = 15) {
    const s = D.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', size); s.setAttribute('height', size);
    s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor');
    s.setAttribute('stroke-width', '1.7'); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round');
    s.innerHTML = path;
    return s;
  };
  NV.icon = {
    plus: '<path d="M12 5v14M5 12h14"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/>',
    up: '<path d="m6 15 6-6 6 6"/>',
    down: '<path d="m6 9 6 6 6-6"/>',
    pin: '<path d="m14 4 6 6-3 1-3 3-1 4-2-2-4 4 1-5-2-2 4-1 3-3Z"/>',
    close: '<path d="M6 6 18 18M18 6 6 18"/>',
    edit: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>',
    brush: '<path d="M18 3 9 12M7 14c-2 0-3 2-3 4 0 2 1 3 3 3 3 0 5-2 5-5 0-1-1-2-5-2Z"/>'
  };

  NV.newChapter = (num = 1) => ({
    id: NV.uid(), title: 'Chapter ' + num, vol: '', status: 'Draft',
    summary: '', html: '', updated: Date.now(), snapshots: []
  });
  NV.newChar = (n = 1) => ({
    id: NV.uid(), name: 'New Character ' + n, aliases: '', eye: '#5b3a1e', eyeName: 'Amber',
    hair: '#2b211a', hairName: 'Dark brown', hairstyle: 'Long straight', role: '', age: '',
    gender: '', skin: '', height: '', outfit: '', features: '', personality: '',
    backstory: '', notes: '', custom: [], img: '', x: 60 + ((n - 1) % 4) * 190, y: 60 + Math.floor((n - 1) / 4) * 190
  });
  NV.newNovel = (title = 'Untitled Novel') => ({
    id: NV.uid(), title, author: '', notes: '', goal: 1000, day: {},
    chapters: [], chars: [], links: [], events: [], words: [], ignored: [],
    tabs: [], active: '', view: { x: 0, y: 0, z: 1 }
  });

  NV.textFromHtml = html => {
    const div = D.createElement('div');
    div.innerHTML = String(html || '').replace(/<\/(p|div|h[1-6]|blockquote|li)>|<br\s*\/?>|<hr\s*\/?>/gi, '$&\n');
    return div.textContent || '';
  };
  NV.countWords = s => (String(s).match(/[\p{L}\p{N}’'-]+/gu) || []).length;
  NV.chapterWords = c => NV.countWords(NV.textFromHtml(c.html));
  NV.novelWords = n => n.chapters.reduce((a, c) => a + NV.chapterWords(c), 0);
  NV.todayWords = n => {
    const d = new Date().toDateString(), total = NV.novelWords(n);
    if (n.day.d !== d) n.day = { d, base: total };
    return Math.max(0, total - (n.day.base || 0));
  };
  NV.fmt = n => Number(n).toLocaleString();

  NV.download = (name, data, mime = 'application/octet-stream') => {
    const blob = data instanceof Blob ? data : new Blob([data], { type: mime });
    const a = NV.el('a', { href: URL.createObjectURL(blob), download: name });
    D.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };

  NV.toast = (msg, error) => {
    const box = D.getElementById('toasts');
    const t = NV.el('div', { class: 'toast' + (error ? ' error' : ''), text: msg });
    box.append(t);
    setTimeout(() => { t.style.opacity = '0'; t.style.transition = 'opacity .25s'; setTimeout(() => t.remove(), 260); }, 3200);
  };

  NV.closeModal = () => {
    const b = D.getElementById('modalBackdrop');
    b.hidden = true; D.getElementById('modal').replaceChildren();
  };
  NV.modal = node => {
    const b = D.getElementById('modalBackdrop'), m = D.getElementById('modal');
    m.replaceChildren(node); b.hidden = false;
  };
  NV.dialog = ({ title, message, ok = 'Continue', danger = false }) => new Promise(resolve => {
    const finish = v => { NV.closeModal(); resolve(v); };
    NV.modal(NV.el('div', {},
      NV.el('div', { class: 'modal-head' }, NV.el('h3', { text: title }),
        NV.el('button', { class: 'btn ghost icon sm', text: '✕', onclick: () => finish(false) })),
      NV.el('p', { text: message, style: { color: 'var(--text-soft)', lineHeight: '1.65', margin: '0 0 18px' } }),
      NV.el('div', { class: 'row', style: { justifyContent: 'flex-end' } },
        NV.el('button', { class: 'btn', text: 'Cancel', onclick: () => finish(false) }),
        NV.el('button', { class: 'btn ' + (danger ? 'danger' : 'primary'), text: ok, onclick: () => finish(true) }))
    ));
  });

  /* ---------- Storage adapters ---------- */
  function idbLoad() {
    return new Promise((res, rej) => {
      if (!window.indexedDB) return rej(new Error('IndexedDB unavailable'));
      let q;
      try { q = indexedDB.open('novelist_atelier', 1); } catch (e) { return rej(e); }
      q.onupgradeneeded = () => q.result.createObjectStore('data');
      q.onerror = () => rej(q.error || new Error('IndexedDB open failed'));
      q.onblocked = () => rej(new Error('IndexedDB blocked'));
      q.onsuccess = () => {
        try {
          const db = q.result, tx = db.transaction('data', 'readonly'), req = tx.objectStore('data').get('state');
          req.onsuccess = () => res(req.result || null);
          req.onerror = () => rej(req.error);
        } catch (e) { rej(e); }
      };
    });
  }
  function idbSave(data) {
    return new Promise((res, rej) => {
      try {
        const q = indexedDB.open('novelist_atelier', 1);
        q.onerror = () => rej(q.error);
        q.onsuccess = () => {
          const db = q.result, tx = db.transaction('data', 'readwrite');
          tx.objectStore('data').put(data, 'state');
          tx.oncomplete = () => { db.close(); res(true); };
          tx.onerror = () => rej(tx.error);
          tx.onabort = () => rej(tx.error);
        };
      } catch (e) { rej(e); }
    });
  }

  const desk = window.desk;
  NV.isDesktop = !!desk;
  let mode = desk ? 'desktop' : 'indexeddb';

  NV.storage = desk ? {
    load: () => Promise.resolve().then(() => desk.load()),
    save: d => Promise.resolve().then(() => !!desk.save(d)),
    openFolder: () => desk.openFolder(),
    getFolder: () => desk.getFolder(),
    chooseFolder: () => desk.chooseFolder()
  } : {
    load: async () => {
      try { return await idbLoad(); }
      catch (e) {
        mode = 'localstorage';
        try { const raw = localStorage.getItem('novelist_atelier'); return raw ? JSON.parse(raw) : null; }
        catch (e2) { mode = 'memory'; return null; }
      }
    },
    save: async d => {
      if (mode === 'indexeddb') {
        try { return await idbSave(d); }
        catch (e) { mode = 'localstorage'; NV.toast('Browser blocked IndexedDB — switched to local backup storage. Export a backup often.', true); }
      }
      if (mode === 'localstorage') {
        try { localStorage.setItem('novelist_atelier', JSON.stringify(d)); return true; }
        catch (e) { mode = 'memory'; NV.toast('Storage is full or blocked — export a backup now!', true); return false; }
      }
      return false;
    },
    openFolder: null
  };
  NV.storageMode = () => mode;

  /* ---------- State & autosave ---------- */
  NV.state = { data: null, novel: null, saveTimer: null, dirty: false, inspectorOpen: true, searchQuery: '' };
  NV.setData = d => {
    d = d && typeof d === 'object' ? d : {};
    NV.state.data = d;
    if (!Array.isArray(d.novels) || !d.novels.length) d.novels = [NV.newNovel()];
    d.cur = Math.min(Math.max(0, d.cur || 0), d.novels.length - 1);
    NV.state.novel = d.novels[d.cur];
  };
  NV.setNovel = i => {
    const d = NV.state.data;
    d.cur = i; NV.state.novel = d.novels[i]; NV.state.searchQuery = '';
    NV.save(); NV.renderAll();
  };
  NV.setStatus = (text, cls = '') => {
    const pill = D.getElementById('savePill');
    if (!pill) return;
    pill.className = 'save-pill ' + cls;
    pill.querySelector('span').textContent = text;
  };
  NV.flush = async () => {
    clearTimeout(NV.state.saveTimer);
    if (!NV.state.data || !NV.state.dirty) return;
    NV.setStatus('Saving…', 'saving');
    const ok = await NV.storage.save(NV.state.data);
    if (ok) { NV.state.dirty = false; NV.setStatus('Saved'); }
    else NV.setStatus('NOT SAVED — export backup', 'error');
  };
  NV.save = () => {
    NV.state.dirty = true;
    NV.setStatus('Saving…', 'saving');
    clearTimeout(NV.state.saveTimer);
    NV.state.saveTimer = setTimeout(NV.flush, 350);
    NV.updateMeta();
  };

  /* ---------- Tabs ---------- */
  const SPECIAL = { map: 'Relationship Map', timeline: 'Timeline', dict: 'Dictionary', settings: 'Novel Settings' };
  NV.SPECIAL = SPECIAL;
  NV.findTab = k => SPECIAL[k] ? { __special: k } :
    (k[0] === 'c' ? NV.state.novel.chapters : NV.state.novel.chars).find(x => k[0] + x.id === k);
  NV.tabLabel = k => SPECIAL[k] || (() => { const o = NV.findTab(k); return o ? (o.title || o.name || 'Untitled') : 'Untitled'; })();
  NV.openTab = k => {
    const n = NV.state.novel;
    if (!NV.findTab(k)) return;
    if (!n.tabs.some(t => t.k === k)) n.tabs.push({ k, pin: false });
    n.active = k;
    NV.save(); NV.renderTabs(); NV.renderStage(); NV.updateMeta();
  };
  NV.closeTab = k => {
    const n = NV.state.novel;
    n.tabs = n.tabs.filter(t => t.k !== k);
    if (n.active === k) n.active = n.tabs.length ? n.tabs[n.tabs.length - 1].k : '';
    NV.save(); NV.renderTabs(); NV.renderStage(); NV.updateMeta();
  };
  NV.pinTab = k => {
    const t = NV.state.novel.tabs.find(t => t.k === k);
    if (t) { t.pin = !t.pin; NV.save(); NV.renderTabs(); }
  };

  /* ---------- Relationship types ---------- */
  NV.relTypes = {
    'ally': '#88b9a5', 'enemy': '#df8076', 'family': '#d9a566',
    'romance': '#d98ca8', 'mentor': '#8fa9d9', 'rival': '#c79bd9'
  };
})();
