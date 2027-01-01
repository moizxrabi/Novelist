/* ============================================================
   character.js — character sheet, sketch studio, image upload,
   printable / PNG reference sheet
   ============================================================ */
(function () {
  'use strict';
  const NV = window.NV, D = document;
  const C = NV.char = {};
  let brushBtn;

  const EYE_PRESETS = [
    ['#5b3a1e', 'Amber'], ['#2f6db0', 'Ocean blue'], ['#3d7a4a', 'Emerald'],
    ['#8a8f98', 'Silver grey'], ['#b8860b', 'Gold'], ['#8b1e2d', 'Crimson'], ['#4a3525', 'Hazel']
  ];
  const HAIR_PRESETS = [
    ['#141210', 'Raven black'], ['#5a3825', 'Chestnut'], ['#d8b26a', 'Ash blonde'],
    ['#a33b20', 'Copper red'], ['#d9d9d9', 'Silver'], ['#3b4a8c', 'Midnight blue'], ['#8d6748', 'Warm brown']
  ];
  const STYLES = ['Short', 'Long straight', 'Wavy', 'Curly', 'Ponytail', 'Braids', 'Bun', 'Shaved', 'Bob', 'Half-up'];

  function field(o, key, label, opts = {}) {
    const tag = opts.tag || 'input';
    const e = NV.el(tag, { class: opts.cls || '' });
    const val = o[key] ?? '';
    if (tag === 'select') {
      opts.options.forEach(v => e.append(NV.el('option', { value: v, text: v, selected: v === val })));
    } else e.value = val;
    e.oninput = () => {
      o[key] = e.value; NV.save();
      opts.after ? opts.after(e.value) : null;
    };
    if (opts.change) e.onchange = opts.change;
    return NV.el('label', { class: 'field' }, NV.el('span', { text: label }), e);
  }

  C.refreshAvatar = (c, thumb, portrait) => {
    if (thumb) {
      thumb.replaceChildren(c.img ? NV.el('img', { class: 'avatar', src: c.img, alt: c.name }) :
        NV.el('span', { class: 'avatar empty', text: (c.name || '?')[0].toUpperCase() }));
    }
    if (portrait) {
      portrait.replaceChildren(c.img ? NV.el('img', { src: c.img, alt: c.name }) :
        NV.el('div', { class: 'portrait-empty' },
          NV.el('span', { class: 'glyph', text: '✧' }),
          NV.el('p', { text: 'Draw your character or drop an image here' })));
    }
  };

  C.sheetPrint = c => {
    const rows = [
      ['Aliases', c.aliases], ['Role', c.role], ['Age', c.age], ['Pronouns', c.gender],
      ['Eye color', [c.eyeName, c.eye].filter(Boolean).join(' · ')],
      ['Hair color', [c.hairName, c.hair].filter(Boolean).join(' · ')],
      ['Hairstyle', c.hairstyle], ['Skin tone', c.skin], ['Height / build', c.height],
      ['Outfit', c.outfit], ['Distinguishing features', c.features],
      ['Personality', c.personality], ['Backstory', c.backstory], ['Notes', c.notes],
      ...(c.custom || []).filter(r => r[0] || r[1])
    ];
    const area = D.getElementById('printArea');
    area.replaceChildren(
      NV.el('h1', { text: c.name || 'Untitled character' }),
      c.img ? NV.el('img', { src: c.img }) : null,
      NV.el('div', { class: 'sheet-grid' }, ...rows.map(([k, v]) =>
        NV.el('div', {}, NV.el('b', { text: k + ': ' }), NV.el('span', { text: v || '—' }))))
    );
    print();
  };

  C.sheetPNG = c => {
    const cv = NV.el('canvas', { width: 900, height: 1180 }), g = cv.getContext('2d');
    g.fillStyle = '#f8f4ec'; g.fillRect(0, 0, 900, 1180);
    g.strokeStyle = '#c9bba3'; g.lineWidth = 2; g.strokeRect(34, 34, 832, 1112);
    g.fillStyle = '#a96c2c'; g.font = '600 13px sans-serif';
    g.fillText('N O V E L I S T   ·   C H A R A C T E R   S H E E T', 66, 80);
    g.fillStyle = '#2c2620'; g.font = '600 44px Georgia, serif';
    g.fillText(c.name || 'Untitled character', 66, 140);
    const finish = () => {
      const rows = [
        ['Aliases', c.aliases], ['Role', c.role], ['Age', c.age], ['Pronouns', c.gender],
        ['Eye color', [c.eyeName, c.eye].filter(Boolean).join(' · ')],
        ['Hair color', [c.hairName, c.hair].filter(Boolean).join(' · ')],
        ['Hairstyle', c.hairstyle], ['Skin tone', c.skin], ['Height / build', c.height],
        ['Outfit', c.outfit], ['Features', c.features], ['Personality', c.personality],
        ['Backstory', c.backstory], ['Notes', c.notes], ...(c.custom || [])
      ].filter(r => r[0] || r[1]);
      let y = 400;
      for (const [k, v] of rows) {
        if (y > 1110) break;
        g.font = '600 14px sans-serif'; g.fillStyle = '#8d7c65';
        g.fillText(String(k).toUpperCase(), 66, y);
        g.font = '16px Georgia, serif'; g.fillStyle = '#2c2620';
        const words = String(v || '—').split(/\s+/); let line = '';
        for (const w of words) {
          if (g.measureText(line + ' ' + w).width > 750) { g.fillText(line, 330, y); y += 24; line = w; }
          else line = line ? line + ' ' + w : w;
        }
        if (line) g.fillText(line, 330, y);
        y += 34;
      }
      NV.download((c.name || 'character').replace(/[\\/:*?"<>|]/g, '_') + '-sheet.png', cv.toDataURL('image/png').split(',')[1], 'image/png');
      NV.toast('Reference sheet saved as PNG');
    };
    if (c.img) {
      const img = new Image();
      img.onload = () => {
        const s = Math.min(300 / img.width, 210 / img.height);
        g.drawImage(img, 66 + (300 - img.width * s) / 2, 180 + (210 - img.height * s) / 2, img.width * s, img.height * s);
        finish();
      };
      img.onerror = finish;
      img.src = c.img;
    } else finish();
  };

  const colorRow = (o, key, label, presets, after) => {
    const picker = NV.el('input', { type: 'color', value: o[key] || '#000000' });
    const name = NV.el('input', { type: 'text', value: o[key === 'eye' ? 'eyeName' : 'hairName'] || '', placeholder: 'Color name (e.g. Amber)' });
    const nameKey = key === 'eye' ? 'eyeName' : 'hairName';
    picker.oninput = () => { o[key] = picker.value; NV.save(); after && after(); };
    name.oninput = () => { o[nameKey] = name.value; NV.save(); };
    const chips = NV.el('div', { class: 'preset-row' }, ...presets.map(([hex, labelText]) =>
      NV.el('button', {
        class: 'preset-chip', text: labelText, title: hex,
        onclick: () => { o[key] = hex; o[nameKey] = labelText; picker.value = hex; name.value = labelText; NV.save(); }
      })));
    return NV.el('div', { class: 'color-field' },
      NV.el('span', { class: 'eyebrow', text: label }),
      NV.el('div', { class: 'color-input-row' }, picker, name), chips);
  };

  C.pane = c => {
    const frame = NV.el('div', { class: 'portrait-frame portrait-drop' });
    C.refreshAvatar(c, null, frame);

    const cv = NV.el('canvas', { class: 'sketch-canvas', width: 600, height: 750 });
    const g = cv.getContext('2d');
    const pen = NV.el('input', { type: 'color', value: '#24201c' });
    const size = NV.el('input', { type: 'range', min: 1, max: 48, value: 6 });
    const opacity = NV.el('input', { type: 'range', min: 10, max: 100, value: 100 });
    const studio = NV.el('div', { class: 'sketch-studio' });
    const undo = [], redo = [];
    let erasing = false, down = false;
    const palette = ['#24201c', '#ffffff', '#8b5a3c', '#d9a566', '#a33b20', '#2f6db0', '#3d7a4a', '#8b1e2d', '#7b5aa6', '#d98ca8'];

    const paint = src => {
      g.clearRect(0, 0, 600, 750);
      if (src) { const i = new Image(); i.onload = () => g.drawImage(i, 0, 0); i.src = src; }
    };
    paint(c.img);
    const keep = () => {
      c.img = cv.toDataURL('image/png');
      NV.save(); C.refreshAvatar(c, null, frame);
      NV.renderSidebar(); NV.chapter.refresh();
    };
    const snap = () => { undo.push(c.img || ''); if (undo.length > 30) undo.shift(); redo.length = 0; };
    const step = (from, to) => {
      if (!from.length) return;
      to.push(c.img || ''); c.img = from.pop(); paint(c.img); keep();
    };
    const pt = e => {
      const r = cv.getBoundingClientRect();
      return [(e.clientX - r.left) * 600 / r.width, (e.clientY - r.top) * 750 / r.height];
    };
    cv.onpointerdown = e => {
      e.stopPropagation(); snap(); down = true;
      cv.setPointerCapture(e.pointerId);
      g.beginPath(); g.moveTo(...pt(e));
    };
    cv.onpointermove = e => {
      if (!down) return;
      const [x, y] = pt(e);
      g.globalCompositeOperation = erasing ? 'destination-out' : 'source-over';
      g.globalAlpha = erasing ? 1 : Number(opacity.value) / 100;
      g.strokeStyle = pen.value; g.lineWidth = Number(size.value);
      g.lineCap = g.lineJoin = 'round';
      g.lineTo(x, y); g.stroke();
    };
    const endStroke = () => { if (down) { down = false; g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; keep(); } };
    cv.onpointerup = endStroke; cv.onpointercancel = endStroke;

    const loadFile = f => {
      if (!f || !f.type.startsWith('image/')) return;
      if (f.size > 20 * 1024 * 1024) return NV.toast('Image is too large (max 20 MB)', true);
      const r = new FileReader();
      r.onload = () => {
        const i = new Image();
        i.onload = () => {
          snap();
          const s = Math.min(600 / i.width, 750 / i.height);
          g.clearRect(0, 0, 600, 750);
          g.drawImage(i, (600 - i.width * s) / 2, (750 - i.height * s) / 2, i.width * s, i.height * s);
          keep();
        };
        i.src = r.result;
      };
      r.readAsDataURL(f);
    };

    const fileInput = NV.el('input', { type: 'file', accept: 'image/*', style: { display: 'none' }, onchange: e => { loadFile(e.target.files[0]); e.target.value = ''; } });
    const toggleBtn = NV.el('button', { class: 'btn sm', text: '✎ Sketch', onclick: () => { studio.hidden = !studio.hidden; toggleBtn.classList.toggle('active', !studio.hidden); } });
    studio.append(
      NV.el('h4', { text: 'Drawing studio' }),
      NV.el('div', { class: 'sketch-tools' },
        NV.el('div', { class: 'palette' },
          ...palette.map(hex => NV.el('button', { class: 'swatch', style: { background: hex }, title: hex, onclick: () => { pen.value = hex; erasing = false; brushBtn.textContent = '✎ Brush'; } })),
          pen),
        NV.el('div', { class: 'range' }, 'Size', size),
        NV.el('div', { class: 'range' }, 'Opacity', opacity),
        NV.el('div', { class: 'row' },
          (brushBtn = NV.el('button', { class: 'btn sm', text: '✎ Brush', onclick: e => { erasing = !erasing; e.target.textContent = erasing ? '◌ Eraser' : '✎ Brush'; e.target.classList.toggle('active', erasing); } })),
          NV.el('button', { class: 'btn sm', text: '↶ Undo', onclick: () => step(undo, redo) }),
          NV.el('button', { class: 'btn sm', text: '↷ Redo', onclick: () => step(redo, undo) }))
      ),
      cv
    );
    // Drag & drop upload on both portrait frame and canvas
    for (const zone of [frame, cv]) {
      zone.ondragover = e => { e.preventDefault(); zone.classList.add('dragover'); };
      zone.ondragleave = () => zone.classList.remove('dragover');
      zone.ondrop = e => { e.preventDefault(); zone.classList.remove('dragover'); loadFile(e.dataTransfer.files[0]); };
    }

    const onName = () => { NV.proof.rebuild(); NV.renderSidebar(); NV.renderTabs(); NV.chapter.refresh(); };
    const customBox = NV.el('div');
    const drawCustom = () => {
      customBox.replaceChildren(
        ...(c.custom || []).map((r, i) => NV.el('div', { class: 'custom-row' },
          NV.el('input', { type: 'text', value: r[0], placeholder: 'Field name', oninput: e => { r[0] = e.target.value; NV.save(); } }),
          NV.el('input', { type: 'text', value: r[1], placeholder: 'Value', oninput: e => { r[1] = e.target.value; NV.save(); } }),
          NV.el('button', { class: 'btn ghost icon sm', title: 'Remove field', text: '✕', onclick: () => { c.custom.splice(i, 1); NV.save(); drawCustom(); } }))),
        NV.el('button', { class: 'btn sm', text: '+ Add custom field', onclick: () => { c.custom.push(['', '']); NV.save(); drawCustom(); } })
      );
    };
    drawCustom();

    const nameInput = field(c, 'name', 'Character name', { after: onName });
    const aliasesInput = field(c, 'aliases', 'Aliases / nicknames (comma separated)', { after: onName });
    const styleInput = field(c, 'hairstyle', 'Hairstyle');
    const styleChips = NV.el('div', { class: 'preset-row' }, ...STYLES.map(v =>
      NV.el('button', { class: 'preset-chip', text: v, onclick: () => { c.hairstyle = v; styleInput.lastChild.value = v; NV.save(); } })));

    const left = NV.el('div', { class: 'card char-portrait-card' }, frame,
      NV.el('div', { class: 'portrait-actions' },
        toggleBtn,
        NV.el('button', { class: 'btn sm', text: '↑ Upload image', onclick: () => fileInput.click() }),
        NV.el('button', { class: 'btn danger sm', text: 'Clear', onclick: async () => {
          if (!await NV.dialog({ title: 'Clear portrait?', message: 'This removes the current drawing or image.', ok: 'Clear', danger: true })) return;
          snap(); c.img = ''; paint(''); keep();
        } })),
      fileInput, studio);

    const right = NV.el('div', { class: 'char-form' },
      NV.el('div', { class: 'card form-block' },
        NV.el('span', { class: 'eyebrow accent', text: 'Identity' }),
        NV.el('div', { class: 'grid-2' }, nameInput, aliasesInput),
        NV.el('div', { class: 'grid-2' }, field(c, 'role', 'Role in the story'), field(c, 'age', 'Age')),
        field(c, 'gender', 'Gender / pronouns')),
      NV.el('div', { class: 'card form-block' },
        NV.el('span', { class: 'eyebrow accent', text: 'Appearance' }),
        NV.el('div', { class: 'grid-2' },
          colorRow(c, 'eye', 'Eye color', EYE_PRESETS),
          colorRow(c, 'hair', 'Hair color', HAIR_PRESETS)),
        styleInput, styleChips,
        NV.el('div', { class: 'grid-2' }, field(c, 'skin', 'Skin tone'), field(c, 'height', 'Height / build')),
        NV.el('div', { class: 'grid-2' }, field(c, 'outfit', 'Typical outfit'), field(c, 'features', 'Distinguishing features'))),
      NV.el('div', { class: 'card form-block' },
        NV.el('span', { class: 'eyebrow accent', text: 'Inner world' }),
        field(c, 'personality', 'Personality', { tag: 'textarea' }),
        field(c, 'backstory', 'Backstory', { tag: 'textarea' }),
        field(c, 'notes', 'Notes', { tag: 'textarea' })),
      NV.el('div', { class: 'card form-block' },
        NV.el('span', { class: 'eyebrow accent', text: 'Custom attributes' }), customBox));

    return NV.el('div', { class: 'pane' },
      NV.el('div', { class: 'pane-head' },
        NV.el('div', {}, NV.el('h1', { class: 'pane-title', text: c.name || 'Untitled character' }),
          NV.el('p', { class: 'pane-sub', text: (c.role || 'Character sheet') + ' · Names & aliases are automatically added to autocorrection' })),
        NV.el('div', { class: 'row' },
          NV.el('button', { class: 'btn sm', text: 'Print sheet', onclick: () => C.sheetPrint(c) }),
          NV.el('button', { class: 'btn accent sm', text: 'Save sheet PNG', onclick: () => C.sheetPNG(c) }))),
      NV.el('div', { class: 'char-layout' }, left, right));
  };
})();
