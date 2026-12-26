function pdfCoverCanvas() {
  if ($('coverImage').value === 'original') {
    if (!source) throw Error('Upload your original image first, or choose Stitched preview under PDF cover image. Saved chart projects do not include the original image.');
    const scale = Math.min(1, 3000 / Math.max(source.width, source.height)),
      c = canvas(Math.max(1, Math.round(source.width * scale)), Math.max(1, Math.round(source.height * scale))),
      g = c.getContext('2d');
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, c.width, c.height);
    g.drawImage(source, 0, 0, c.width, c.height);
    return c;
  }
  const c = canvas(1, 1);
  if (typeof buildArtwork === 'function') {
    const a = buildArtwork(mediaSnapshot(), 1400, {
      cloth: $('clothColor').value,
      frame: 'none',
      ratio: 'portrait',
      mode: 'rows'
    });
    a.compose(c, 1);
  } else render(c, 'stitches', 12);
  return c;
}
'use strict';
const $ = id => document.getElementById(id),
  symbols = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ012345';
let source = null,
  pattern = null,
  undo = [],
  redo = [],
  selected = 0,
  drawing = false,
  dirty = false;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function num(id, a, b) {
  let v = Number($(id).value);
  if (!Number.isFinite(v)) v = a;
  v = clamp(v, a, b);
  $(id).value = v;
  return v;
}
function lab(rgb) {
  let v = rgb.map(c => {
    c /= 255;
    return c > .04045 ? ((c + .055) / 1.055) ** 2.4 : c / 12.92;
  });
  let [r, g, b] = v;
  let f = t => t > .008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
  let x = f((.4124564 * r + .3575761 * g + .1804375 * b) / .95047),
    y = f(.2126729 * r + .7151522 * g + .072175 * b),
    z = f((.0193339 * r + .119192 * g + .9503041 * b) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
const distance = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
DMC.forEach(p => p.lab = lab(p.rgb));
function nearest(lab, pal) {
  let best = 0,
    d = Infinity;
  pal.forEach((p, i) => {
    let t = distance(lab, p.lab);
    if (t < d) {
      d = t;
      best = i;
    }
  });
  return best;
}
function status(t) {
  $('status').textContent = t;
}
function settings() {
  return Object.fromEntries([...document.querySelectorAll('[data-setting]')].map(e => [e.id, e.type === 'checkbox' ? e.checked : e.value]));
}
function info() {
  const count = num('count', 6, 40),
    over = +$('over').value,
    spi = count / over,
    margin = num('margin', 0, 6),
    strands = num('strands', 1, 6);
  return {
    spi,
    count,
    over,
    margin,
    strands,
    w: pattern.w / spi,
    h: pattern.h / spi
  };
}
function counts() {
  let n = pattern.palette.map(() => 0);
  pattern.cells.forEach(i => {
    if (i >= 0) n[i]++;
  });
  return n;
}
function checkpoint() {
  if (!pattern) return;
  undo.push(JSON.stringify(pattern));
  if (undo.length > 30) undo.shift();
  redo = [];
  dirty = true;
}
function restore(stack, target) {
  if (!stack.length) return;
  target.push(JSON.stringify(pattern));
  pattern = JSON.parse(stack.pop());
  selected = clamp(selected, 0, pattern.palette.length - 1);
  refresh();
  status("Edit history restored.");
}
function canvas(w, h) {
  let c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}
async function loadImage(file, runSample = false) {
  if (!file) return;
  if (file.size > 30 * 1024 * 1024) return status('Image too large. Use an image under 30 MB.');
  if (!/^image\/(png|jpeg|webp)$/.test(file.type)) return status('Please use PNG, JPG or WebP.');
  let url = URL.createObjectURL(file),
    im = new Image();
  im.onload = () => {
    if (im.width * im.height > 40000000) {
      URL.revokeObjectURL(url);
      status('Please resize this image below 40 megapixels.');
      return;
    }
    if (source) URL.revokeObjectURL(source.src);
    source = im;
    $('original').src = url;
    $('sourceLabel').textContent = file.name;
    $('title').value = file.name.replace(/\.[^.]+$/, '');
    for (let id of ['left', 'right', 'top', 'bottom']) $(id).value = 0;
    status('Image loaded. Set the stitch size, then Convert image.');
    if (runSample) convert();
  };
  im.onerror = () => {
    URL.revokeObjectURL(url);
    status('This image could not be read.');
  };
  im.src = url;
}
async function convert() {
  if (!source) return status('Upload an image first.');
  if (dirty && !confirm('Convert again? Manual stitch edits will be replaced.')) return;
  $('convert').disabled = true;
  status('Converting colors and building your chart…');
  await new Promise(r => setTimeout(r, 30));
  try {
    let l = num('left', 0, 45) / 100,
      r = num('right', 0, 45) / 100,
      t = num('top', 0, 45) / 100,
      b = num('bottom', 0, 45) / 100;
    let sw = source.width * (1 - l - r),
      sh = source.height * (1 - t - b),
      rotation = +$('rotation').value;
    let cropped = canvas(Math.round(sw), Math.round(sh));
    cropped.getContext('2d').drawImage(source, source.width * l, source.height * t, sw, sh, 0, 0, cropped.width, cropped.height);
    let rot = canvas(rotation % 180 ? cropped.height : cropped.width, rotation % 180 ? cropped.width : cropped.height),
      rg = rot.getContext('2d');
    rg.translate(rot.width / 2, rot.height / 2);
    rg.rotate(rotation * Math.PI / 180);
    rg.drawImage(cropped, -cropped.width / 2, -cropped.height / 2);
    const max = Math.round(num('size', 16, 300)),
      w = Math.max(1, Math.round(max * rot.width / Math.max(rot.width, rot.height))),
      h = Math.max(1, Math.round(max * rot.height / Math.max(rot.width, rot.height))),
      c = canvas(w, h),
      ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = $('sampling').value === 'smooth';
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(rot, 0, 0, w, h);
    const raw = ctx.getImageData(0, 0, w, h).data,
      mask = new Uint8Array(w * h),
      bg = $('bgcolor').value.match(/\w\w/g).map(x => parseInt(x, 16)),
      tol = num('tolerance', 0, 160),
      mode = $('background').value;
    const matches = i => raw[i * 4 + 3] < 128 || Math.sqrt(raw.slice(i * 4, i * 4 + 3).reduce((s, v, j) => s + (v - bg[j]) ** 2, 0)) <= tol;
    for (let i = 0; i < mask.length; i++) if (raw[i * 4 + 3] < 128) mask[i] = 1;
    if (mode === 'all') {
      for (let i = 0; i < mask.length; i++) if (matches(i)) mask[i] = 1;
    }
    if (mode === 'edge') {
      let q = [],
        seen = new Uint8Array(mask.length);
      const push = i => {
        if (!seen[i] && matches(i)) {
          seen[i] = 1;
          mask[i] = 1;
          q.push(i);
        }
      };
      for (let x = 0; x < w; x++) {
        push(x);
        push((h - 1) * w + x);
      }
      for (let y = 0; y < h; y++) {
        push(y * w);
        push(y * w + w - 1);
      }
      for (let k = 0; k < q.length; k++) {
        let i = q[k],
          x = i % w,
          y = Math.floor(i / w);
        if (x) push(i - 1);
        if (x < w - 1) push(i + 1);
        if (y) push(i - w);
        if (y < h - 1) push(i + w);
      }
    }
    let hist = new Map(),
      pixels = [];
    for (let i = 0; i < w * h; i++) {
      if (mask[i]) {
        pixels.push(null);
        continue;
      }
      let a = raw[i * 4 + 3] / 255;
      let rgb = Array.from(raw.slice(i * 4, i * 4 + 3)).map(v => v * a + 255 * (1 - a)),
        key = rgb.map(v => Math.round(v / 8) * 8).join(',');
      if (!hist.has(key)) hist.set(key, {
        rgb,
        lab: lab(rgb),
        n: 0
      });
      hist.get(key).n++;
      pixels.push(key);
    }
    if (!hist.size) throw Error('No stitches remain. Reduce background tolerance or keep the background.');
    let pts = [...hist.values()].sort((a, b) => b.n - a.n),
      k = Math.min(Math.round(num('colors', 2, 32)), pts.length),
      centers = [pts[0].lab.slice()];
    while (centers.length < k) {
      let best = pts[0],
        score = -1;
      for (let p of pts) {
        let d = Math.min(...centers.map(c => distance(p.lab, c))) * Math.sqrt(p.n);
        if (d > score) {
          best = p;
          score = d;
        }
      }
      if (score < .001) break;
      centers.push(best.lab.slice());
    }
    for (let it = 0; it < 8; it++) {
      let acc = centers.map(() => [0, 0, 0, 0]);
      for (let p of pts) {
        let j = nearest(p.lab, centers.map(lab => ({
          lab
        })));
        for (let z = 0; z < 3; z++) acc[j][z] += p.lab[z] * p.n;
        acc[j][3] += p.n;
      }
      centers = centers.map((c, i) => acc[i][3] ? acc[i].slice(0, 3).map(v => v / acc[i][3]) : c);
    }
    let pal = [...new Set(centers.map(c => nearest(c, DMC)))].map(i => ({
        ...DMC[i]
      })),
      map = new Map();
    hist.forEach((p, key) => map.set(key, nearest(p.lab, pal)));
    pattern = {
      version: 1,
      w,
      h,
      palette: pal,
      cells: pixels.map(p => p === null ? -1 : map.get(p))
    };
    undo = [];
    redo = [];
    dirty = false;
    selected = 0;
    refresh();
    status('Pattern created. Select a thread and use Paint, Erase or Fill to refine it.');
  } catch (e) {
    status(e.message);
  } finally {
    $('convert').disabled = false;
  }
}
function clean() {
  if (!pattern) return;
  checkpoint();
  let src = pattern.cells.slice(),
    changed = 0;
  for (let i = 0; i < src.length; i++) {
    if (src[i] < 0) continue;
    let x = i % pattern.w,
      y = Math.floor(i / pattern.w),
      neighbors = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      if (x + dx >= 0 && x + dx < pattern.w && y + dy >= 0 && y + dy < pattern.h) neighbors.push(src[(y + dy) * pattern.w + x + dx]);
    }
    if (neighbors.includes(src[i])) continue;
    let freq = {};
    neighbors.filter(n => n >= 0).forEach(n => freq[n] = (freq[n] || 0) + 1);
    let best = Object.keys(freq).sort((a, b) => freq[b] - freq[a])[0];
    if (best !== undefined && freq[best] >= 3) {
      pattern.cells[i] = +best;
      changed++;
    }
  }
  refresh();
  status(`${changed} isolated stitches replaced. Undo is available.`);
}
function render(target, mode, cell) {
  let {
    w,
    h,
    palette,
    cells
  } = pattern;
  target.width = w * cell;
  target.height = h * cell;
  let g = target.getContext('2d');
  g.fillStyle = '#fffdf7';
  g.fillRect(0, 0, target.width, target.height);
  g.font = `bold ${cell * .62}px monospace`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  cells.forEach((p, i) => {
    if (p < 0) return;
    let x = i % w * cell,
      y = Math.floor(i / w) * cell,
      col = palette[p];
    if (mode === 'stitches') {
      g.strokeStyle = col.hex;
      g.lineWidth = Math.max(1, cell * .24);
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(x + cell * .2, y + cell * .2);
      g.lineTo(x + cell * .8, y + cell * .8);
      g.moveTo(x + cell * .8, y + cell * .2);
      g.lineTo(x + cell * .2, y + cell * .8);
      g.stroke();
    } else {
      g.fillStyle = mode === 'bw' ? '#fff' : col.hex;
      g.fillRect(x, y, cell, cell);
      if (cell >= 8 && mode !== 'color') {
        g.fillStyle = mode === 'bw' || col.lab[0] > 55 ? '#17212a' : '#fff';
        g.fillText(symbols[p], x + cell / 2, y + cell / 2);
      }
    }
  });
  if (mode !== 'stitches') {
    for (let x = 0; x <= w; x++) {
      g.beginPath();
      g.strokeStyle = x % 10 ? '#bbb' : '#414955';
      g.lineWidth = x % 10 ? .35 : 1.2;
      g.moveTo(x * cell, 0);
      g.lineTo(x * cell, h * cell);
      g.stroke();
    }
    for (let y = 0; y <= h; y++) {
      g.beginPath();
      g.strokeStyle = y % 10 ? '#bbb' : '#414955';
      g.lineWidth = y % 10 ? .35 : 1.2;
      g.moveTo(0, y * cell);
      g.lineTo(w * cell, y * cell);
      g.stroke();
    }
  }
}
function refresh() {
  if (pattern) {
    $('start').hidden = true;
    $('chart').hidden = false;
  }
  if (!pattern) return;
  const n = counts(),
    f = info();
  $('metrics').textContent = `${pattern.w} × ${pattern.h} grid  ·  ${n.reduce((a, b) => a + b, 0).toLocaleString()} stitches  ·  ${n.filter(Boolean).length} colors`;
  $('dimensions').textContent = `Design: ${f.w.toFixed(2)} × ${f.h.toFixed(2)} in / ${(f.w * 2.54).toFixed(1)} × ${(f.h * 2.54).toFixed(1)} cm. Fabric cut: ${(f.w + 2 * f.margin).toFixed(2)} × ${(f.h + 2 * f.margin).toFixed(2)} in (margin included).`;
  render($('chart'), $('view').value, +$('zoom').value);
  $('palette').replaceChildren();
  pattern.palette.forEach((p, i) => {
    let btn = document.createElement('button');
    btn.className = 'thread' + (i === selected ? ' active' : '');
    btn.title = p.name;
    let sw = document.createElement('span');
    sw.className = 'swatch';
    sw.style.background = p.hex;
    sw.style.color = p.lab[0] > 55 ? '#111' : '#fff';
    sw.textContent = symbols[i];
    let text = document.createElement('span');
    text.textContent = `${p.code} · ${p.name}`;
    let qty = document.createElement('small');
    qty.textContent = n[i] + ' stitches';
    btn.append(sw, text, qty);
    btn.onclick = () => {
      selected = i;
      refresh();
    };
    $('palette').append(btn);
  });
  $('selected').textContent = `Selected: ${symbols[selected]} · DMC ${pattern.palette[selected].code}`;
  document.querySelectorAll('[data-export]').forEach(b => b.disabled = false);
  $('undo').disabled = !undo.length;
  $('redo').disabled = !redo.length;
}
function edit(e) {
  if (!pattern || !drawing) return;
  let rect = $('chart').getBoundingClientRect(),
    x = Math.floor((e.clientX - rect.left) * pattern.w / rect.width),
    y = Math.floor((e.clientY - rect.top) * pattern.h / rect.height);
  if (x < 0 || y < 0 || x >= pattern.w || y >= pattern.h) return;
  let i = y * pattern.w + x,
    tool = $('tool').value,
    old = pattern.cells[i];
  if (tool === 'pick') {
    if (old >= 0) selected = old;
    drawing = false;
  } else if (tool === 'fill') {
    if (old !== selected) {
      let q = [i];
      pattern.cells[i] = selected;
      for (let j = 0; j < q.length; j++) {
        let a = q[j],
          xx = a % pattern.w;
        for (let b of [xx ? a - 1 : -1, xx < pattern.w - 1 ? a + 1 : -1, a - pattern.w, a + pattern.w]) if (b >= 0 && b < pattern.cells.length && pattern.cells[b] === old) {
          pattern.cells[b] = selected;
          q.push(b);
        }
      }
    }
    drawing = false;
  } else if (tool === 'paint' || tool === 'erase') pattern.cells[i] = tool === 'erase' ? -1 : selected;
  refresh();
}
function download(data, name, type) {
  let blob = data instanceof Blob ? data : new Blob([data], {
      type
    }),
    url = URL.createObjectURL(blob),
    a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
const filename = () => $('title').value.trim().replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 70) || 'Cross_Stitch_Pattern';
function saveProject() {
  if (!pattern) return;
  download(JSON.stringify({
    format: 'StitchStudio',
    version: 1,
    pattern,
    settings: settings()
  }, null, 2), filename() + '.stitch.json', 'application/json');
  dirty = false;
  status('Editable project saved. Keep this file to reopen your work.');
}
async function openProject(file) {
  if (!file) return;
  try {
    if (file.size > 5e6) throw Error('Project is too large.');
    const o = JSON.parse(await file.text()),
      p = o.pattern;
    if (o.format !== 'StitchStudio' || o.version !== 1 || !p || !Number.isInteger(p.w) || !Number.isInteger(p.h) || p.w < 1 || p.h < 1 || p.w > 300 || p.h > 300 || !Array.isArray(p.palette) || p.palette.length < 1 || p.palette.length > 32 || !Array.isArray(p.cells) || p.cells.length !== p.w * p.h || p.cells.some(i => !Number.isInteger(i) || i < -1 || i >= p.palette.length)) throw Error('Not a valid Stitch Studio project.');
    for (let c of p.palette) {
      let ref = DMC.find(d => d.code === c.code);
      if (!ref) throw Error('Unrecognized DMC thread.');
      Object.assign(c, ref);
    }
    if (dirty && !confirm('Replace current edits with this saved project?')) return;
    pattern = p;
    for (let [key, v] of Object.entries(o.settings || {})) {
      let el = $(key);
      if (el && el.hasAttribute('data-setting')) {
        if (el.type === 'checkbox') {
          el.checked = !!v;
        } else if (el.tagName === 'SELECT') {
          if (Array.from(el.options).some(opt => opt.value === v)) el.value = v;
        } else if (el.type === 'number') {
          if (Number.isFinite(+v)) el.value = clamp(+v, Number(el.min), Number(el.max));
        } else {
          el.value = String(v).slice(0, el.maxLength > 0 ? el.maxLength : 150);
        }
      }
    }
    if (source) URL.revokeObjectURL(source.src);
    source = null;
    $('original').removeAttribute('src');
    $('coverImage').value = 'stitched';
    $('sourceLabel').textContent = 'Saved chart loaded (source image not stored)';
    undo = [];
    redo = [];
    selected = 0;
    dirty = false;
    refresh();
    status('Project restored. Your chart, thread palette and settings are ready.');
  } catch (e) {
    status(e.message);
  }
}
function csv() {
  let n = counts(),
    rows = [['Symbol', 'DMC', 'Color name', 'Stitches']];
  pattern.palette.forEach((p, i) => {
    if (n[i]) rows.push([symbols[i], p.code, p.name, n[i]]);
  });
  download('\uFEFF' + rows.map(r => r.map(v => '"' + String(v).replaceAll('"', '""') + '"').join(',')).join('\r\n'), filename() + '_Thread_Key.csv', 'text/csv;charset=utf-8');
}
function png() {
  let c = canvas(1, 1);
  render(c, 'stitches', 12);
  c.toBlob(b => download(b, filename() + '_Preview.png', 'image/png'));
}
async function makePDF() {
  if (!pattern) return;
  const {
      PDFDocument,
      StandardFonts,
      rgb
    } = PDFLib,
    doc = await PDFDocument.create(),
    font = await doc.embedFont(StandardFonts.Helvetica),
    mono = await doc.embedFont(StandardFonts.CourierBold),
    f = info(),
    n = counts(),
    paper = $('paper').value === 'letter' ? [612, 792] : [595.28, 841.89],
    title = ($('title').value.trim() || 'Cross Stitch Pattern').replace(/[^\x20-\x7e]/g, '?').slice(0, 100),
    ink = rgb(.12, .17, .20),
    muted = rgb(.38, .43, .45),
    accent = rgb(.12, .40, .34);
  let page;
  const text = (s, x, y, size = 10, color = ink, ft = font) => page.drawText(String(s), {
    x,
    y,
    size,
    font: ft,
    color
  });
  const wrapped = (s, x, y, size, maxWidth) => {
    let line = '';
    for (let word of s.split(' ')) {
      if (font.widthOfTextAtSize(line + word, size) > maxWidth && line) {
        text(line, x, y, size);
        line = '';
        y -= size * 1.5;
      }
      line += word + ' ';
    }
    if (line) text(line, x, y, size);
    return y - size * 1.5;
  };
  const add = heading => {
    page = doc.addPage(paper);
    page.drawRectangle({
      x: 0,
      y: paper[1] - 16,
      width: paper[0],
      height: 16,
      color: accent
    });
    text(heading, 36, paper[1] - 48, 17);
    text(title.slice(0, 65), 36, 22, 8, muted);
    text(String(doc.getPageCount()), paper[0] - 48, 22, 9, muted);
    return paper[1] - 78;
  };
  const color = p => rgb(...p.rgb.map(v => v / 255));
  function chart(x0, y0, cw, ch, x, y, size, bw, labels = true) {
    let right = x + cw * size,
      bottom = y - ch * size;
    for (let yy = 0; yy < ch; yy++) for (let xx = 0; xx < cw; xx++) {
      let i = pattern.cells[(y0 + yy) * pattern.w + x0 + xx];
      if (i < 0) continue;
      let p = pattern.palette[i],
        px = x + xx * size,
        py = y - (yy + 1) * size;
      if (!bw) page.drawRectangle({
        x: px,
        y: py,
        width: size,
        height: size,
        color: color(p)
      });
      if (size >= 4) {
        let fs = size * .64,
          sym = symbols[i];
        page.drawText(sym, {
          x: px + (size - mono.widthOfTextAtSize(sym, fs)) / 2,
          y: py + size * .23,
          size: fs,
          font: mono,
          color: bw || p.lab[0] > 55 ? ink : rgb(1, 1, 1)
        });
      }
    }
    for (let xx = 0; xx <= cw; xx++) {
      let bold = (x0 + xx) % 10 === 0;
      page.drawLine({
        start: {
          x: x + xx * size,
          y
        },
        end: {
          x: x + xx * size,
          y: bottom
        },
        thickness: bold ? .8 : .2,
        color: bold ? ink : rgb(.7, .7, .7)
      });
      if (labels && xx < cw && (xx === 0 || (x0 + xx + 1) % 10 === 0)) {
        let s = String(x0 + xx + 1);
        text(s, x + xx * size, y + 6, 6);
      }
    }
    for (let yy = 0; yy <= ch; yy++) {
      let bold = (y0 + yy) % 10 === 0;
      page.drawLine({
        start: {
          x,
          y: y - yy * size
        },
        end: {
          x: right,
          y: y - yy * size
        },
        thickness: bold ? .8 : .2,
        color: bold ? ink : rgb(.7, .7, .7)
      });
      if (labels && yy < ch && (yy === 0 || (y0 + yy + 1) % 10 === 0)) text(y0 + yy + 1, x - 22, y - (yy + .75) * size, 6);
    }
    if (x0 <= pattern.w / 2 && x0 + cw >= pattern.w / 2) {
      let cx = x + (pattern.w / 2 - x0) * size;
      page.drawLine({
        start: {
          x: cx,
          y: y + 3
        },
        end: {
          x: cx,
          y: y + 13
        },
        thickness: 1.5,
        color: accent
      });
    }
    if (y0 <= pattern.h / 2 && y0 + ch >= pattern.h / 2) {
      let cy = y - (pattern.h / 2 - y0) * size;
      page.drawLine({
        start: {
          x: right + 3,
          y: cy
        },
        end: {
          x: right + 13,
          y: cy
        },
        thickness: 1.5,
        color: accent
      });
    }
  }
  let y = add('Your cross-stitch pattern');
  y = wrapped(title, 36, y, 22, paper[0] - 72) - 8;
  text(`${pattern.w} x ${pattern.h} stitches | ${n.reduce((a, b) => a + b, 0)} full crosses | ${n.filter(Boolean).length} DMC colors`, 36, y, 11);
  y -= 22;
  text(`Finished: ${f.w.toFixed(2)} x ${f.h.toFixed(2)} in / ${(f.w * 2.54).toFixed(1)} x ${(f.h * 2.54).toFixed(1)} cm`, 36, y, 10);
  y -= 20;
  text(`Fabric: ${f.count} count, over ${f.over} | ${f.strands} strands | Full cross stitches only`, 36, y, 10);
  y -= 25;
  let preview = pdfCoverCanvas();
  let img = await doc.embedPng(preview.toDataURL()),
    scale = Math.min((paper[0] - 100) / img.width, (y - 95) / img.height);
  page.drawImage(img, {
    x: (paper[0] - img.width * scale) / 2,
    y: y - img.height * scale,
    width: img.width * scale,
    height: img.height * scale
  });
  text($('coverImage').value === 'original' ? 'Original uploaded artwork - reference image.' : 'Digital stitched preview - not a photograph of a sewn sample.', 36, 62, 9, muted);
  y = add('Thread key');
  text('Symbol     DMC code        Color name                                      Stitches', 36, y, 10);
  y -= 16;
  pattern.palette.forEach((p, i) => {
    if (!n[i]) return;
    page.drawRectangle({
      x: 36,
      y: y - 5,
      width: 18,
      height: 17,
      color: color(p)
    });
    text(symbols[i], 61, y, 11, ink, mono);
    text(p.code, 100, y, 10);
    text(p.name, 174, y, 9);
    text(n[i], paper[0] - 82, y, 10);
    y -= 19;
  });
  y -= 20;
  wrapped('Thread colors are digital approximations. Compare important shades with physical DMC floss. Stitch counts are exact; thread consumption depends on fabric, strands, tails and travel.', 36, y, 10, paper[0] - 72);
  y = add('Size, supplies & stitching guide');
  const lines = [`Chart size: ${pattern.w} columns x ${pattern.h} rows. Blank squares are not stitched.`, `Selected fabric: ${f.count} count stitched over ${f.over} = ${f.spi} stitches per inch.`, `Design size: ${f.w.toFixed(2)} x ${f.h.toFixed(2)} inches.`, `Cut fabric: ${(f.w + 2 * f.margin).toFixed(2)} x ${(f.h + 2 * f.margin).toFixed(2)} inches, including ${f.margin} inches on EACH side.`, `Supplies: selected fabric, listed DMC floss, tapestry needle, scissors and optional hoop.`, `Use ${f.strands} strands for each full cross. Keep the top diagonal facing the same direction.`, `Find the center by folding the fabric in half both ways. Green ticks mark chart center.`, `Each square is one full cross. Match its letter/number symbol to the thread key.`, `Heavy grid lines mark 10-stitch blocks. Page ranges use 1-based inclusive numbering.`, `Chart pages do not overlap: continue with the next numbered row or column.`, `Print at Actual Size for intended readability. Printed chart size is not the finished fabric size.`, `Secure tails; follow the fabric and floss manufacturer's washing and pressing instructions.`];
  for (let l of lines) y = wrapped(l, 36, y, 10, paper[0] - 72) - 10;
  y -= 8;
  text('Size examples (Aida, over 1)', 36, y, 12);
  y -= 22;
  for (let ct of [11, 14, 16, 18, 20]) {
    text(`${ct} count: ${(pattern.w / ct).toFixed(2)} x ${(pattern.h / ct).toFixed(2)} in`, 36, y, 10);
    y -= 18;
  }
  const modes = $('pdfmode').value === 'both' ? [false, true] : [$('pdfmode').value === 'bw'];
  for (let bw of modes) {
    y = add(bw ? 'Black & white overview' : 'Color overview');
    text('Overview only. Use enlarged sections for stitching.', 36, y, 10);
    let sz = Math.min((paper[0] - 105) / pattern.w, (paper[1] - 160) / pattern.h);
    chart(0, 0, pattern.w, pattern.h, 58, y - 30, sz, bw, false);
    for (let y0 = 0; y0 < pattern.h; y0 += 60) for (let x0 = 0; x0 < pattern.w; x0 += 50) {
      let cw = Math.min(50, pattern.w - x0),
        ch = Math.min(60, pattern.h - y0);
      y = add(`${bw ? 'B&W' : 'Color'} section ${Math.floor(y0 / 60) * Math.ceil(pattern.w / 50) + Math.floor(x0 / 50) + 1}`);
      text(`Columns ${x0 + 1}-${x0 + cw} | Rows ${y0 + 1}-${y0 + ch} | No overlap`, 36, y, 10);
      chart(x0, y0, cw, ch, 58, y - 30, Math.min((paper[0] - 100) / 50, (paper[1] - 165) / 60), bw);
    }
  }
  doc.setTitle(title);
  doc.setProducer('Stitch Studio Offline');
  return await doc.save();
}
async function exportPDF() {
  if (!pattern) return;
  $('pdf').disabled = true;
  status('Building your PDF. Large patterns may take a moment…');
  await new Promise(r => setTimeout(r, 40));
  try {
    let bytes = await makePDF();
    download(bytes, filename() + '.pdf', 'application/pdf');
    status('PDF pattern exported. Check the chart before printing.');
  } catch (e) {
    status('PDF failed: ' + e.message);
  } finally {
    $('pdf').disabled = false;
  }
}
function merge() {
  if (!pattern) return;
  const target = +$('mergeTarget').value;
  if (!Number.isInteger(target) || target < 0 || target >= pattern.palette.length || target === selected) return status('Choose a different thread to merge into.');
  checkpoint();
  pattern.cells = pattern.cells.map(v => v === selected ? target : v);
  refresh();
  status('Thread merged. Undo is available.');
}
$('image').onchange = e => loadImage(e.target.files[0]);
$('project').onchange = e => openProject(e.target.files[0]);
$('convert').onclick = convert;
$('clean').onclick = clean;
$('undo').onclick = () => restore(undo, redo);
$('redo').onclick = () => restore(redo, undo);
$('save').onclick = saveProject;
$('png').onclick = png;
$('csv').onclick = csv;
$('pdf').onclick = exportPDF;
for (let id of ['view', 'zoom', 'count', 'over', 'margin', 'strands']) $(id).onchange = refresh;
$('chart').onpointerdown = e => {
  if (!pattern || $('tool').value === 'inspect') return;
  drawing = true;
  if ($('tool').value !== 'pick') checkpoint();
  $('chart').setPointerCapture(e.pointerId);
  edit(e);
};
$('chart').onpointermove = e => {
  if (drawing) edit(e);
};
$('chart').onpointerup = () => drawing = false;
$('chart').onpointercancel = () => drawing = false;
$('merge').onclick = () => {
  if (!pattern) return;
  $('mergeTarget').replaceChildren();
  pattern.palette.forEach((p, i) => {
    if (i !== selected) {
      let o = document.createElement('option');
      o.value = i;
      o.textContent = symbols[i] + ' · ' + p.code + ' ' + p.name;
      $('mergeTarget').append(o);
    }
  });
  $('mergeDialog').showModal();
};
$('mergeApply').onclick = () => {
  merge();
  $('mergeDialog').close();
};
$('mergeClose').onclick = () => $('mergeDialog').close();
$('addThread').onclick = () => {
  if (!pattern) return;
  if (pattern.palette.length >= 32) return status('Maximum 32 thread symbols.');
  let code = $('newCode').value.trim(),
    p = DMC.find(p => p.code.toLowerCase() === code.toLowerCase());
  if (!p) return status('Code not found in this bundled DMC palette.');
  let exists = pattern.palette.findIndex(c => c.code === p.code);
  if (exists >= 0) {
    selected = exists;
    refresh();
    return;
  }
  checkpoint();
  pattern.palette.push({
    ...p
  });
  selected = pattern.palette.length - 1;
  refresh();
  status('Thread added. Select Paint to add stitches.');
};
$('tool').onchange = () => {
  $('chart').style.cursor = $('tool').value === 'inspect' ? 'default' : 'crosshair';
};
window.addEventListener('beforeunload', e => {
  if (dirty) {
    e.preventDefault();
    e.returnValue = '';
  }
});
window.addEventListener('keydown', e => {
  if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    e.shiftKey ? restore(redo, undo) : restore(undo, redo);
  }
});
$('drop').ondragover = e => e.preventDefault();
$('drop').ondrop = e => {
  e.preventDefault();
  loadImage(e.dataTransfer.files[0]);
};
