/* ============================================================
   editor.js — chapter writing pane, formatting, snapshots, export
   ============================================================ */
(function () {
  'use strict';
  const NV = window.NV, D = document;
  const E = NV.chapter = {};
  let proofTimer = null;

  const cmd = (c, v) => D.execCommand(c, false, v);
  const tool = (label, c, v, title) => NV.el('button', {
    class: 'tool-btn' + (title ? ' ' + title : ''), text: label, title: c,
    onmousedown: e => e.preventDefault(),
    onclick: () => { E.current.editor.focus(); cmd(c, v); E.onInput(); }
  });

  E.md = ch => {
    const body = NV.textFromHtml(ch.html.replace(/<hr[^>]*>/gi, '\n* * *\n'));
    return `## ${ch.title || 'Untitled'}\n\n${body.trim()}\n`;
  };
  E.txt = ch => `${ch.title || 'Untitled'}\n${'='.repeat((ch.title || 'Untitled').length)}\n\n${NV.textFromHtml(ch.html).trim()}\n`;
  E.exportNovel = (fmt = 'md') => {
    const n = NV.state.novel;
    const safe = (n.title || 'novel').replace(/[\\/:*?"<>|]/g, '_');
    if (fmt === 'md') NV.download(safe + '.md', '# ' + n.title + '\nBy ' + (n.author || 'Unknown') + '\n\n' + n.chapters.map(E.md).join('\n'), 'text/markdown');
    else NV.download(safe + '.txt', n.title + '\nBy ' + (n.author || 'Unknown') + '\n\n' + n.chapters.map(E.txt).join('\n'), 'text/plain');
    NV.toast('Novel exported');
  };
  E.printNovel = () => {
    const n = NV.state.novel, area = D.getElementById('printArea');
    area.replaceChildren(NV.el('h1', { text: n.title }),
      n.author ? NV.el('p', { text: 'By ' + n.author }) : null,
      ...n.chapters.map(ch => NV.el('section', {}, NV.el('h2', { text: ch.title }), NV.el('div', { html: ch.html }))));
    print();
  };

  E.snapshot = ch => {
    ch.snapshots = ch.snapshots || [];
    ch.snapshots.unshift({ at: Date.now(), html: ch.html, words: NV.chapterWords(ch) });
    ch.snapshots = ch.snapshots.slice(0, 15);
    NV.save(); NV.toast('Version saved');
  };
  E.snapshotsDialog = ch => {
    const snaps = ch.snapshots || [];
    const list = snaps.length ? NV.el('div', { class: 'stack' }, ...snaps.map((s, idx) => NV.el('div', { class: 'proof-item' },
      NV.el('div', { class: 'msg', text: new Date(s.at).toLocaleString() + ' · ' + NV.fmt(s.words) + ' words' }),
      NV.el('div', { class: 'ctx', text: NV.textFromHtml(s.html).slice(0, 120).trim() + '…' }),
      NV.el('div', { class: 'actions' },
        NV.el('button', { class: 'btn accent sm', text: 'Restore', onclick: () => {
          ch.html = s.html; NV.save(); NV.closeModal(); NV.renderStage(); NV.toast('Version restored');
        } }))))) : NV.el('p', { text: 'No saved versions yet. Click “Save version” to create one.', style: { color: 'var(--muted)' } });
    NV.modal(NV.el('div', {},
      NV.el('div', { class: 'modal-head' }, NV.el('h3', { text: 'Version history' }),
        NV.el('button', { class: 'btn ghost icon sm', text: '✕', onclick: NV.closeModal })),
      list));
  };

  E.onInput = () => {
    const ch = E.current.chapter, ed = E.current.editor;
    ch.html = ed.innerHTML; ch.updated = Date.now();
    NV.save(); NV.updateMeta();
    NV.proof.hidePopover();
    clearTimeout(proofTimer);
    proofTimer = setTimeout(() => NV.proof.recheck(ed), 260);
  };

  E.pane = ch => {
    const title = NV.el('input', { class: 'chapter-title-input', value: ch.title || '', placeholder: 'Chapter title', spellcheck: 'false' });
    title.oninput = () => { ch.title = title.value; NV.save(); NV.renderSidebar(); NV.renderTabs(); NV.updateMeta(); };

    const vol = NV.el('input', { type: 'text', value: ch.vol || '', placeholder: 'Volume / act' });
    vol.oninput = () => { ch.vol = vol.value; NV.save(); NV.renderSidebar(); };
    const status = NV.el('select', {}, ...['Draft', 'Revised', 'Done'].map(s => NV.el('option', { value: s, text: s, selected: s === (ch.status || 'Draft') })));
    status.onchange = () => { ch.status = status.value; NV.save(); NV.renderSidebar(); };
    const stats = NV.el('span', { class: 'chip' });
    const updateStats = () => {
      const w = NV.chapterWords(ch);
      stats.textContent = `${NV.fmt(w)} words · ~${Math.max(1, Math.round(w / 230))} min read`;
    };
    updateStats();

    const ed = NV.el('div', { class: 'editor', contenteditable: 'true', spellcheck: 'false', role: 'textbox', 'aria-multiline': 'true' });
    ed.innerHTML = ch.html || '';
    ed.oninput = E.onInput;
    ed.onblur = () => { ch.html = ed.innerHTML; NV.save(); };
    ed.onclick = ev => {
      const sel = window.getSelection();
      if (!sel.rangeCount) return;
      const r = sel.getRangeAt(0);
      const issue = NV.proof.issueAt(NV.proof.scan(ed), r.startContainer, r.startOffset);
      if (issue) {
        const rect = NV.proof.rangeOf(issue).getBoundingClientRect();
        NV.proof.showPopover(ed, issue, rect.left, rect.bottom + 6);
      } else NV.proof.hidePopover();
    };
    ed.oncontextmenu = ev => {
      const sel = window.getSelection();
      if (!sel.rangeCount) return;
      const r = sel.getRangeAt(0);
      const issue = NV.proof.issueAt(NV.proof.scan(ed), r.startContainer, r.startOffset);
      if (issue) {
        ev.preventDefault();
        const rect = NV.proof.rangeOf(issue).getBoundingClientRect();
        NV.proof.showPopover(ed, issue, rect.left, rect.bottom + 6);
      }
    };

    const toolbar = NV.el('div', { class: 'toolbar' },
      tool('H1', 'formatBlock', 'h1'), tool('H2', 'formatBlock', 'h2'), tool('H3', 'formatBlock', 'h3'),
      NV.el('span', { class: 'sep' }),
      tool('B', 'bold', null, 'bold'), tool('I', 'italic', null, 'italic'), tool('U', 'underline', null),
      NV.el('span', { class: 'sep' }),
      tool('❝', 'formatBlock', 'blockquote'), tool('•', 'insertUnorderedList'), tool('✦', 'insertHorizontalRule'),
      NV.el('span', { class: 'sep' }),
      tool('↶', 'undo'), tool('↷', 'redo'),
      NV.el('span', { class: 'spacer' }),
      NV.el('button', { class: 'tool-btn', text: 'Save version', title: 'Save a snapshot', onclick: () => E.snapshot(ch) }),
      NV.el('button', { class: 'tool-btn', text: 'Versions', title: 'Version history', onclick: () => E.snapshotsDialog(ch) }),
      NV.el('button', { class: 'tool-btn', text: '.md', title: 'Export chapter as Markdown', onclick: () => { NV.download((ch.title || 'chapter').replace(/[\\/:*?"<>|]/g, '_') + '.md', E.md(ch), 'text/markdown'); NV.toast('Chapter exported'); } })
    );

    const pane = NV.el('div', { class: 'pane' },
      NV.el('div', { class: 'chapter-wrap' },
        NV.el('div', { class: 'chapter-top' }, NV.el('div', { style: { flex: 1 } },
          NV.el('div', { class: 'chapter-kicker' }, NV.el('span', { class: 'eyebrow accent', text: 'CHAPTER' }), vol, status),
          title,
          NV.el('div', { class: 'chapter-meta-row' }, stats)
        )),
        toolbar, ed));

    E.current = { chapter: ch, editor: ed, stats, updateStats };
    setTimeout(() => { if (ed.isConnected) NV.proof.recheck(ed); }, 30);
    return pane;
  };

  E.refresh = () => {
    if (E.current && E.current.editor && E.current.editor.isConnected) NV.proof.recheck(E.current.editor);
    else NV.renderInspector();
  };
})();
