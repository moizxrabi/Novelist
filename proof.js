/* ============================================================
   proof.js — offline autocorrection engine
   Bundled English dictionary + custom words + character names,
   live wavy underlines (CSS Custom Highlight API), suggestions,
   consistency checks, and proofreading inspector.
   ============================================================ */
(function () {
  'use strict';
  const NV = window.NV, D = document;
  const P = NV.proof = {};
  const ALPHA = "abcdefghijklmnopqrstuvwxyz'";
  const CONTRACTIONS = new Set([
    "don't", "doesn't", "didn't", "won't", "wouldn't", "can't", "cannot", "couldn't",
    "shouldn't", "isn't", "aren't", "wasn't", "weren't", "haven't", "hasn't", "hadn't",
    "i'm", "i've", "i'll", "i'd", "you're", "you've", "you'll", "you'd", "we're",
    "we've", "we'll", "we'd", "they're", "they've", "they'll", "they'd", "he's",
    "she's", "it's", "that's", "there's", "here's", "what's", "who's", "let's", "y'all"
  ]);

  const base = new Set(String(window.NOVELIST_DICT || '').split(' ').filter(Boolean));
  const common = String(window.NOVELIST_TOP || window.NOVELIST_COMMON || '').split(' ').filter(Boolean);
  const rank = new Map();
  common.forEach((w, i) => { if (!rank.has(w)) rank.set(w, i); });
  let deletesIndex = null;
  let extraWords = new Set();

  const edits1 = word => {
    const out = new Set();
    for (let i = 0; i <= word.length; i++) {
      out.add(word.slice(0, i) + word.slice(i + 1));                    // delete
      if (i < word.length) out.add(word.slice(0, i) + word[i + 1] + word[i] + word.slice(i + 2)); // transpose
      for (const c of ALPHA) {
        if (i < word.length) out.add(word.slice(0, i) + c + word.slice(i + 1)); // replace
        out.add(word.slice(0, i) + c + word.slice(i));                  // insert
      }
    }
    out.delete(word);
    return out;
  };

  function buildDeletes() {
    if (deletesIndex) return;
    deletesIndex = new Map();
    for (const w of base) {
      if (w.length < 3 || w.length > 22 || w.includes("'")) continue;
      for (const d of deletes1(w)) {
        let arr = deletesIndex.get(d);
        if (!arr) deletesIndex.set(d, arr = []);
        arr.push(w);
      }
    }
  }
  function deletes1(w) {
    const out = [];
    for (let i = 0; i < w.length; i++) out.push(w.slice(0, i) + w.slice(i + 1));
    return out;
  }

  P.lev = (a, b, max = 99) => {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i];
      let rowMin = i;
      for (let j = 1; j <= b.length; j++) {
        const v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        cur.push(v); if (v < rowMin) rowMin = v;
      }
      if (rowMin > max) return max + 1;
      prev = cur;
    }
    return prev[b.length];
  };
  // Optimal string alignment: counts adjacent transpositions as one edit ("teh" -> "the")
  P.dam = (a, b, max = 4) => {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    const d = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
    for (let i = 0; i <= a.length; i++) d[i][0] = i;
    for (let j = 0; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) {
      for (let j = 1; j <= b.length; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
    return d[a.length][b.length];
  };

  P.rebuild = () => {
    const n = NV.state.novel;
    if (!n) return;
    extraWords = new Set();
    const add = s => {
      for (const w of String(s || '').toLowerCase().split(/[\s,;]+/)) {
        const t = w.replace(/[’']/g, "'").replace(/^-+|-+$/g, '');
        if (t.length > 1) extraWords.add(t);
      }
    };
    n.words.forEach(add);
    n.chars.forEach(c => { add(c.name); add(c.aliases); });
    deletesIndex = null;
  };

  P.nameMap = () => {
    const n = NV.state.novel, map = new Map();
    n.chars.forEach(c => {
      String(c.name || '').split(/\s+/).filter(w => w.length > 1).forEach(w => map.set(w.toLowerCase(), w));
      String(c.aliases || '').split(/[,;]+/).map(s => s.trim()).filter(w => w.length > 1).forEach(w => map.set(w.toLowerCase(), w));
    });
    return map;
  };

  P.knownWord = (word, extra) => {
    const low = word.toLowerCase().replace(/’/g, "'");
    if (extra.has(low) || base.has(low) || CONTRACTIONS.has(low)) return true;
    if (word === word.toUpperCase() && word.length <= 6 && /^[A-Z]+$/.test(word)) return true;
    if (low.endsWith("'s") && (extra.has(low.slice(-2)) || base.has(low.slice(-2)) || extra.has(low.slice(0, -2)) || base.has(low.slice(0, -2)))) return true;
    if (low.endsWith("s'") && (extra.has(low.slice(0, -1)) || base.has(low.slice(0, -1)))) return true;
    for (const suf of ["n't", "'re", "'ve", "'ll", "'d", "'m"]) {
      if (low.endsWith(suf)) {
        const stem = low.slice(0, -suf.length);
        if (base.has(stem) || extra.has(stem)) return true;
      }
    }
    return false;
  };

  P.suggestions = (word, limit = 5) => {
    buildDeletes();
    const low = word.toLowerCase().replace(/’/g, "'");
    const extra = extraWords;
    if (low.length < 2 || low.length > 24) return [];
    const e1 = edits1(low);
    const counts = new Map();
    const tally = w => {
      if (w === low) return;
      if (!base.has(w) && !extra.has(w) && !CONTRACTIONS.has(w)) return;
      counts.set(w, (counts.get(w) || 0) + 1);
    };
    for (const c of e1) tally(c);
    for (const c of e1) {
      const arr = deletesIndex.get(c);
      if (arr) for (const w of arr) tally(w);
    }
    let cands = [...counts.keys()];
    // Distance-2 fallback for close proper nouns or unusual misspellings
    if (!cands.length && low.length >= 4) {
      cands = [...base].filter(w => Math.abs(w.length - low.length) <= 2 && w[0] === low[0]).slice(0, 6000);
    }
    const scored = cands.slice(0, 8000).map(w => {
      let d = P.dam(low, w, 2);
      if (d > 2) d = 3;
      const r = rank.has(w) ? rank.get(w) : 99999;
      return [w, d, r, counts.get(w) || 0];
    }).filter(x => x[1] <= 2)
      .sort((a, b) => a[1] - b[1] || a[2] - b[2] || b[3] - a[3] || a[0].length - b[0].length)
      .slice(0, limit).map(x => x[0]);
    const cap = word[0] === word[0].toUpperCase();
    const all = word.length > 1 && word === word.toUpperCase();
    return scored.map(w => all ? w.toUpperCase() : (cap ? w[0].toUpperCase() + w.slice(1) : w));
  };

  const WORD_RE = /\p{L}+(?:['’]\p{L}+)*/gu;
  const REPEAT_RE = /(?<![\p{L}’'])(\p{L}+)\s+\1(?![\p{L}’'])/giu;

  P.scan = root => {
    if (!root || !NV.state.novel) return [];
    const n = NV.state.novel, extra = extraWords, names = P.nameMap();
    const nameList = [...names.keys()].filter(w => w.length > 3);
    const ignored = new Set(n.ignored || []);
    const out = [];
    const walker = D.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const s = node.data;
      if (!s || !s.trim()) continue;
      const add = (i, l, kind, msg, fix, safe) => {
        const key = kind + '|' + msg + '|' + s.slice(Math.max(0, i - 10), i + l + 10).toLowerCase();
        if (ignored.has(key)) return;
        out.push({ node, i, l, kind, msg, fix, safe: !!safe, key, word: s.slice(i, i + l) });
      };
      // Mechanical checks
      for (const m of s.matchAll(REPEAT_RE)) add(m.index, m[0].length, 'repeat', `Repeated word “${m[1]}”`, m[1], true);
      for (const m of s.matchAll(/(?<=\S)[ \u00a0]{2,}/g)) add(m.index, m[0].length, 'punct', 'Double space', ' ', true);
      for (const m of s.matchAll(/[ \u00a0]+(?=[,;!?]|\.(?!\.))/g)) add(m.index, m[0].length, 'punct', 'Space before punctuation', '', true);
      for (const m of s.matchAll(/,{2,}|;{2,}/g)) add(m.index, m[0].length, 'punct', 'Doubled punctuation', m[0][0], true);
      for (const m of s.matchAll(/["']/g)) {
        const opening = !m.index || /[\s([—–-]/.test(s[m.index - 1]);
        const fix = m[0] === '"' ? (opening ? '“' : '”') : (opening ? '‘' : '’');
        add(m.index, 1, 'punct', 'Straight quotation mark', fix, true);
      }
      // Word-level checks
      for (const m of s.matchAll(WORD_RE)) {
        const w = m[0], low = w.toLowerCase().replace(/’/g, "'"), i = m.index;
        if (w.length < 2 || /^\d+$/.test(w)) continue;
        const canon = names.get(low);
        if (canon && canon !== w) {
          add(i, w.length, 'consistency', `Character name — use “${canon}”?`, canon, false);
          continue;
        }
        if (P.knownWord(w, extra)) continue;
        // Near-miss spelling of a character name
        if (w.length > 3 && w[0] === w[0].toUpperCase()) {
          const near = nameList.find(k => Math.abs(k.length - low.length) <= 2 && P.lev(k, low, k.length > 5 ? 2 : 1) <= (k.length > 5 ? 2 : 1));
          if (near) {
            const real = names.get(near) || near;
            add(i, w.length, 'consistency', `Did you mean the character “${real}”?`, real, false);
            continue;
          }
        }
        add(i, w.length, 'spelling', `Possible misspelling: “${w}”`, '', false);
      }
    }
    return out.sort((a, b) => {
      if (a.node === b.node) return a.i - b.i;
      const pos = a.node.compareDocumentPosition(b.node);
      return pos & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
    });
  };

  P.rangeOf = issue => {
    const r = D.createRange();
    const len = issue.node.length;
    r.setStart(issue.node, Math.min(issue.i, len));
    r.setEnd(issue.node, Math.min(issue.i + issue.l, len));
    return r;
  };

  P.highlight = (editor, issues) => {
    const groups = { 'nv-spelling': [], 'nv-repeat': [], 'nv-consistency': [], 'nv-punct': [] };
    const map = { spelling: 'nv-spelling', repeat: 'nv-repeat', consistency: 'nv-consistency', punct: 'nv-punct' };
    for (const x of issues) {
      if (!x.node.isConnected) continue;
      try { groups[map[x.kind] || 'nv-spelling'].push(P.rangeOf(x)); } catch (_) {}
    }
    if (CSS.highlights) {
      for (const [name, ranges] of Object.entries(groups)) {
        try { CSS.highlights.set(name, new Highlight(...ranges)); } catch (_) {}
      }
    }
    const badge = D.getElementById('issueBadge');
    if (badge) { badge.textContent = issues.length; badge.className = 'badge' + (issues.length ? ' has-issues' : ''); }
    return issues;
  };

  P.apply = (editor, issue, replacement) => {
    const fix = replacement === undefined ? issue.fix : replacement;
    editor.focus();
    const r = P.rangeOf(issue);
    const sel = window.getSelection();
    sel.removeAllRanges(); sel.addRange(r);
    if (fix) D.execCommand('insertText', false, fix);
    else D.execCommand('delete');
    P.recheck(editor);
  };

  P.addWord = (editor, word) => {
    const n = NV.state.novel, w = String(word || '').trim().toLowerCase();
    if (!w || n.words.some(x => x.toLowerCase() === w)) return;
    n.words.push(w); P.rebuild(); NV.save();
    if (editor) P.recheck(editor);
    NV.toast(`“${w}” added to your dictionary`);
  };

  P.ignore = (editor, issue) => {
    const n = NV.state.novel;
    if (!n.ignored.includes(issue.key)) n.ignored.push(issue.key);
    NV.save(); P.recheck(editor);
  };

  P.fixAllSafe = editor => {
    const issues = P.scan(editor).filter(x => x.safe).reverse();
    editor.focus();
    let done = 0;
    for (const x of issues) {
      if (!x.node.isConnected || x.i + x.l > x.node.length) continue;
      const sel = window.getSelection();
      sel.removeAllRanges(); sel.addRange(P.rangeOf(x));
      if (x.fix) D.execCommand('insertText', false, x.fix);
      else D.execCommand('delete');
      done++;
    }
    P.recheck(editor);
    NV.toast(done ? `Fixed ${done} safe typo${done > 1 ? 's' : ''}` : 'Nothing to auto-fix');
  };

  /* ---------- Suggestion popover ---------- */
  P.hidePopover = () => { D.getElementById('suggestPopover').hidden = true; };
  P.showPopover = (editor, issue, x, y) => {
    const pop = D.getElementById('suggestPopover');
    if (!issue || issue.kind !== 'spelling') {
      // For non-spelling issues, offer direct fix
      const box = NV.el('div', { class: 'suggest-popover' },
        NV.el('div', { class: 'word', text: issue ? issue.msg : '' }),
        issue && issue.fix ? NV.el('button', { text: 'Fix → ' + issue.fix, onclick: () => { P.hidePopover(); P.apply(editor, issue); } }) : null,
        issue ? NV.el('button', { text: 'Ignore this', onclick: () => { P.hidePopover(); P.ignore(editor, issue); } }) : null
      );
      pop.replaceChildren(box); pop.hidden = false;
      pop.style.left = Math.max(8, Math.min(x, innerWidth - 240)) + 'px';
      pop.style.top = Math.max(8, Math.min(y, innerHeight - 160)) + 'px';
      return;
    }
    const sugg = P.suggestions(issue.word);
    const box = NV.el('div', { class: 'suggest-popover' },
      NV.el('div', { class: 'word', text: '“' + issue.word + '”' }),
      ...sugg.map(w => NV.el('button', { text: w, onclick: () => { P.hidePopover(); P.apply(editor, issue, w); } })),
      NV.el('div', { class: 'pop-sep' }),
      NV.el('button', { text: '+ Add to dictionary', onclick: () => { P.hidePopover(); P.addWord(editor, issue.word); } }),
      NV.el('button', { text: 'Ignore', onclick: () => { P.hidePopover(); P.ignore(editor, issue); } })
    );
    pop.replaceChildren(box); pop.hidden = false;
    pop.style.left = Math.max(8, Math.min(x, innerWidth - 240)) + 'px';
    pop.style.top = Math.max(8, Math.min(y, innerHeight - (60 + sugg.length * 28))) + 'px';
  };

  P.issueAt = (issues, node, offset) =>
    issues.find(x => x.node === node && offset >= x.i && offset <= x.i + x.l) ||
    issues.find(x => x.node === node && Math.abs(offset - x.i) <= 2);

  P.recheck = editor => {
    if (!editor || !editor.isConnected) return;
    const issues = P.highlight(editor, P.scan(editor));
    NV.renderInspector(issues);
    return issues;
  };

  P.inspector = editor => {
    const box = D.getElementById('inspectorBody');
    if (!editor || !editor.isConnected) {
      box.replaceChildren(NV.el('div', { class: 'inspector-empty' },
        NV.el('div', { class: 'seal', text: '✦' }),
        NV.el('h4', { text: 'Open a chapter' }),
        NV.el('p', { text: 'Spelling, repeated words, punctuation, and character-name consistency are checked as you write — entirely offline.' })));
      return;
    }
    const issues = P.scan(editor);
    P.highlight(editor, issues);
    const counts = { spelling: 0, repeat: 0, consistency: 0, punct: 0 };
    issues.forEach(x => counts[x.kind]++);
    const labels = { spelling: ['Spelling', 'rose'], repeat: ['Repeated', 'gold'], consistency: ['Consistency', 'sage'], punct: ['Punctuation', ''] };
    const head = NV.el('div', { class: 'proof-summary' },
      ...Object.entries(counts).filter(([, v]) => v).map(([k, v]) => NV.el('span', { class: 'chip ' + labels[k][1], text: `${labels[k][0]} ${v}` })));
    if (!issues.length) {
      box.replaceChildren(head, NV.el('div', { class: 'inspector-empty' },
        NV.el('div', { class: 'seal', text: '✓' }),
        NV.el('h4', { text: 'Clean manuscript' }),
        NV.el('p', { text: 'No issues found. Your custom dictionary and character names are automatically protected.' })));
      return;
    }
    const topFix = x => x.kind === 'spelling' ? P.suggestions(x.word, 1)[0] : x.fix;
    const items = issues.slice(0, 60).map(x => {
      const fix = topFix(x);
      const ctx = NV.el('div', { class: 'ctx', text: '…' + x.node.data.slice(Math.max(0, x.i - 22), x.i + x.l + 22).trim() + '…' });
      return NV.el('div', { class: 'proof-item' },
        NV.el('div', { class: 'kind ' + x.kind, text: labels[x.kind][0] }),
        NV.el('div', { class: 'msg', text: x.msg }), ctx,
        NV.el('div', { class: 'actions' },
          (fix !== undefined && fix !== '') ? NV.el('button', { class: 'btn accent sm', text: fix ? 'Fix → ' + fix : 'Fix', onclick: () => P.apply(editor, x, fix) }) : null,
          NV.el('button', { class: 'btn ghost sm', text: 'Ignore', onclick: () => P.ignore(editor, x) }),
          x.kind === 'spelling' ? NV.el('button', { class: 'btn ghost sm', text: 'Add to dictionary', onclick: () => P.addWord(editor, x.word) }) : null
        ));
    });
    box.replaceChildren(head,
      NV.el('div', { class: 'row', style: { marginBottom: '12px' } },
        NV.el('button', { class: 'btn sm', text: 'Fix all safe typos', onclick: () => P.fixAllSafe(editor) }),
        NV.el('span', { style: { fontSize: '11px', color: 'var(--faint)' }, text: issues.length > 60 ? `Showing first 60 of ${issues.length}` : '' })),
      ...items);
  };
})();
