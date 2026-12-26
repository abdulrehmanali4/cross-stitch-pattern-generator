function chartCallouts(p, cell) {
  const stride = p.w + 1,
    sum = new Int32Array(stride * (p.h + 1));
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
    let k = (y + 1) * stride + x + 1;
    sum[k] = (p.cells[y * p.w + x] >= 0 ? 1 : 0) + sum[k - 1] + sum[k - stride] - sum[k - stride - 1];
  }
  const clear = (x, y, w, h) => sum[(y + h) * stride + x + w] - sum[y * stride + x + w] - sum[(y + h) * stride + x] + sum[y * stride + x] === 0;
  const groups = p.palette.map(() => []);
  p.cells.forEach((v, i) => {
    if (v >= 0) groups[v].push(i);
  });
  let out = [];
  groups.map((g, i) => ({
    g,
    i
  })).filter(o => o.g.length).sort((a, b) => b.g.length - a.g.length).slice(0, 16).forEach(({
    g,
    i
  }) => {
    const cx = g.reduce((s, n) => s + n % p.w, 0) / g.length,
      cy = g.reduce((s, n) => s + Math.floor(n / p.w), 0) / g.length;
    let anchor = g.reduce((best, n) => {
        let score = (n % p.w - cx) ** 2 + (Math.floor(n / p.w) - cy) ** 2;
        return score < best.score ? {
          n,
          score
        } : best;
      }, {
        n: g[0],
        score: Infinity
      }).n,
      ax = anchor % p.w + .5,
      ay = Math.floor(anchor / p.w) + .5;
    const lw = Math.max(5, Math.ceil((p.palette[i].code.length * 4.5 + 18) / cell)),
      lh = Math.max(2, Math.ceil(13 / cell));
    let best = null;
    for (let y = 1; y + lh < p.h; y += 2) for (let x = 1; x + lw < p.w; x += 2) {
      if (!clear(x, y, lw, lh)) continue;
      if (out.some(o => x < o.x + o.w + 1 && x + lw + 1 > o.x && y < o.y + o.h + 1 && y + lh + 1 > o.y)) continue;
      const score = (x + lw / 2 - ax) ** 2 + (y + lh / 2 - ay) ** 2;
      if (!best || score < best.score) best = {
        x,
        y,
        w: lw,
        h: lh,
        ax,
        ay,
        i,
        score
      };
    }
    if (best && Math.sqrt(best.score) * cell < 180) out.push(best);
  });
  return out;
}
const makeDetailedPDF = makePDF;
makePDF = async function () {
  if ($('pdfStyle').value === 'detailed') return makeDetailedPDF();
  const {
      PDFDocument,
      StandardFonts,
      rgb
    } = PDFLib,
    doc = await PDFDocument.create(),
    font = await doc.embedFont(StandardFonts.Helvetica),
    bold = await doc.embedFont(StandardFonts.HelveticaBold),
    mono = await doc.embedFont(StandardFonts.CourierBold),
    blue = rgb(.12, .18, .64),
    black = rgb(.12, .12, .14),
    gray = rgb(.4, .4, .43),
    paper = $('paper').value === 'letter' ? [612, 792] : [595.28, 841.89],
    W = paper[0],
    H = paper[1],
    f = info(),
    n = counts(),
    title = ($('title').value.trim() || 'Cross Stitch Pattern').replace(/[^\x20-\x7e]/g, '?').slice(0, 90),
    brand = $('shopName').value.trim().replace(/[^\x20-\x7e]/g, '?').slice(0, 70),
    used = pattern.palette.map((p, i) => ({
      p,
      i,
      count: n[i]
    })).filter(x => x.count),
    pages = [];
  let page;
  const text = (s, x, y, size = 9, ft = font, col = blue) => page.drawText(String(s), {
    x,
    y,
    size,
    font: ft,
    color: col
  });
  const center = (s, y, size = 10, ft = font) => text(s, (W - ft.widthOfTextAtSize(s, size)) / 2, y, size, ft);
  const wrap = (s, x, y, size, width, ft = font) => {
    let line = '';
    for (let word of s.split(' ')) {
      if (ft.widthOfTextAtSize(line + word, size) > width && line) {
        text(line, x, y, size, ft);
        line = '';
        y -= size * 1.55;
      }
      line += word + ' ';
    }
    if (line) text(line, x, y, size, ft);
    return y - size * 1.55;
  };
  const line = y => page.drawLine({
    start: {
      x: 30,
      y
    },
    end: {
      x: W - 30,
      y
    },
    thickness: .6,
    color: blue
  });
  function add(sub) {
    page = doc.addPage(paper);
    pages.push(page);
    let fs = Math.min(16, (W - 65) / Math.max(1, bold.widthOfTextAtSize(title.toUpperCase(), 1)));
    center(title.toUpperCase(), H - 42, fs, bold);
    center(sub.toUpperCase(), H - 65, 8);
    line(H - 83);
    line(48);
    return H - 110;
  }
  let y = add('Cross-stitch pattern');
  let preview = pdfCoverCanvas();
  let img = await doc.embedPng(preview.toDataURL()),
    maxW = W - 64,
    maxH = H - 166,
    scale = Math.min(maxW / img.width, maxH / img.height),
    iw = img.width * scale,
    ih = img.height * scale,
    ix = (W - iw) / 2,
    iy = H - 101 - ih;
  page.drawImage(img, {
    x: ix,
    y: iy,
    width: iw,
    height: ih
  });
  page.drawRectangle({
    x: ix,
    y: iy,
    width: iw,
    height: ih,
    borderWidth: .8,
    borderColor: blue
  });
  center($('coverImage').value === 'original' ? 'ORIGINAL UPLOADED ARTWORK' : 'DIGITAL STITCHED PREVIEW', 64, 7);
  y = add('Getting started');
  text('TOOL KIT', 36, y, 12, bold);
  y -= 24;
  const lines = [`DMC stranded cotton - ${used.length} colors; see thread key.`, `${f.count}-count fabric, stitched over ${f.over}.`, `Tapestry needle, scissors and optional embroidery hoop.`, `${f.strands} strands for full cross stitches.`];
  for (let s of lines) {
    text(s, 36, y, 10);
    y -= 18;
  }
  y -= 25;
  text('DESIGN SIZE', 36, y, 12, bold);
  y -= 24;
  text(`${(f.w * 2.54).toFixed(1)} x ${(f.h * 2.54).toFixed(1)} cm / ${f.w.toFixed(2)} x ${f.h.toFixed(2)} in`, 36, y, 11);
  y -= 20;
  text(`${pattern.w} x ${pattern.h} stitches | ${n.reduce((a, b) => a + b, 0).toLocaleString()} full crosses`, 36, y, 10);
  y -= 35;
  text('FABRIC CUT SIZE', 36, y, 12, bold);
  y -= 24;
  text(`${(f.w + 2 * f.margin).toFixed(2)} x ${(f.h + 2 * f.margin).toFixed(2)} in, including ${f.margin} in on each side.`, 36, y, 10);
  y -= 65;
  y = wrap('The fabric count determines the finished size. A higher effective stitch count makes a smaller design. Working over two fabric threads halves the number of stitches per inch.', 70, y, 12, W - 140) - 30;
  text('READING YOUR CHART', 36, y, 12, bold);
  y -= 25;
  y = wrap('One square represents one full cross stitch. Blank squares are left unstitched. Match each symbol to the thread key. Bold lines mark 10-stitch blocks; arrows on all four sides mark the center. Keep the top diagonal of each cross facing the same direction.', 36, y, 10, W - 72) - 18;
  y = wrap('This design uses full crosses only. No backstitch, French knots, fractional stitches or blended threads are included. Digital thread colors are approximate; compare important shades with physical floss.', 36, y, 10, W - 72);
  y = add('Technical chart');
  const cols = used.length > 16 ? 3 : 2,
    rows = Math.ceil(used.length / cols),
    keyH = 54 + rows * 15,
    keyTop = 65 + keyH,
    chartTop = H - 103,
    availH = chartTop - keyTop - 22,
    cell = Math.min((W - 112) / pattern.w, availH / pattern.h),
    cw = cell * pattern.w,
    ch = cell * pattern.h,
    x = (W - cw) / 2,
    bottom = chartTop - ch,
    bw = $('pdfmode').value === 'bw';
  for (let yy = 0; yy < pattern.h; yy++) for (let xx = 0; xx < pattern.w; xx++) {
    let i = pattern.cells[yy * pattern.w + xx];
    if (i < 0) continue;
    let p = pattern.palette[i],
      px = x + xx * cell,
      py = chartTop - (yy + 1) * cell;
    if (!bw) page.drawRectangle({
      x: px,
      y: py,
      width: cell,
      height: cell,
      color: rgb(...p.rgb.map(v => v / 255))
    });
    const fs = cell * .65;
    page.drawText(symbols[i], {
      x: px + (cell - mono.widthOfTextAtSize(symbols[i], fs)) / 2,
      y: py + cell * .23,
      font: mono,
      size: fs,
      color: bw || p.lab[0] > 55 ? black : rgb(1, 1, 1)
    });
  }
  for (let xx = 0; xx <= pattern.w; xx++) page.drawLine({
    start: {
      x: x + xx * cell,
      y: chartTop
    },
    end: {
      x: x + xx * cell,
      y: bottom
    },
    thickness: xx % 10 ? .22 : 1,
    color: xx % 10 ? gray : black
  });
  for (let yy = 0; yy <= pattern.h; yy++) page.drawLine({
    start: {
      x,
      y: chartTop - yy * cell
    },
    end: {
      x: x + cw,
      y: chartTop - yy * cell
    },
    thickness: yy % 10 ? .22 : 1,
    color: yy % 10 ? gray : black
  });
  for (let xx = 10; xx <= pattern.w; xx += 10) text(xx, x + (xx - .7) * cell, chartTop + 5, 5, font, gray);
  for (let yy = 10; yy <= pattern.h; yy += 10) text(yy, x - 16, chartTop - (yy - .3) * cell, 5, font, gray);
  const arrow = (tx, ty, dx, dy) => {
    page.drawLine({
      start: {
        x: tx - dx * 10,
        y: ty - dy * 10
      },
      end: {
        x: tx,
        y: ty
      },
      thickness: .9,
      color: black
    });
    for (let side of [-1, 1]) page.drawLine({
      start: {
        x: tx,
        y: ty
      },
      end: {
        x: tx - dx * 4 + dy * side * 2.5,
        y: ty - dy * 4 - dx * side * 2.5
      },
      thickness: .9,
      color: black
    });
  };
  arrow(W / 2, chartTop - 1, 0, -1);
  arrow(W / 2, bottom + 1, 0, 1);
  arrow(x + 1, chartTop - ch / 2, 1, 0);
  arrow(x + cw - 1, chartTop - ch / 2, -1, 0);
  if ($('colorCallouts').value === 'on') for (const c of chartCallouts(pattern, cell)) {
    const px = x + c.x * cell,
      py = chartTop - (c.y + c.h) * cell,
      pw = c.w * cell,
      ph = c.h * cell,
      tx = x + c.ax * cell,
      ty = chartTop - c.ay * cell;
    page.drawLine({
      start: {
        x: px + pw / 2,
        y: py + ph / 2
      },
      end: {
        x: tx,
        y: ty
      },
      color: blue,
      thickness: .45
    });
    page.drawRectangle({
      x: px,
      y: py,
      width: pw,
      height: ph,
      color: rgb(1, 1, 1)
    });
    const q = pattern.palette[c.i];
    page.drawRectangle({
      x: px + 2,
      y: py + (ph - 5) / 2,
      width: 6,
      height: 5,
      color: bw ? rgb(1, 1, 1) : rgb(...q.rgb.map(v => v / 255)),
      borderColor: gray,
      borderWidth: .25
    });
    text(q.code, px + 11, py + (ph - 7) / 2, 7, bold);
  }
  page.drawRectangle({
    x: 30,
    y: 65,
    width: W - 60,
    height: keyH,
    borderWidth: .6,
    borderColor: blue
  });
  center(`FULL CROSS STITCH | ${f.strands} STRANDS | DMC THREAD KEY`, keyTop - 17, 8, bold);
  center('Symbol / DMC code / exact stitch count - labels point to thread colors', keyTop - 31, 6.5);
  let colW = (W - 86) / cols;
  used.forEach(({
    p,
    i,
    count
  }, j) => {
    let col = Math.floor(j / rows),
      row = j % rows,
      px = 43 + col * colW,
      py = keyTop - 48 - row * 15;
    page.drawRectangle({
      x: px,
      y: py - 3,
      width: 10,
      height: 10,
      color: bw ? rgb(1, 1, 1) : rgb(...p.rgb.map(v => v / 255)),
      borderColor: gray,
      borderWidth: .2
    });
    text(symbols[i], px + 2, py - 1, 7, mono, bw || p.lab[0] > 55 ? black : rgb(1, 1, 1));
    text(p.code, px + 17, py, 8);
    text(count + ' sts', px + colW - 54, py, 7, font, gray);
  });
  // Add the original enlarged charts when a compact chart would be too small.
  const needsTiles = cell < 5.5,
    needsBW = $('pdfmode').value === 'both';
  if (needsTiles || needsBW) {
    let original = $('pdfmode').value;
    try {
      if (needsBW) $('pdfmode').value = 'both';
      let bytes = await makeDetailedPDF(),
        other = await PDFDocument.load(bytes),
        tileCount = Math.ceil(pattern.w / 50) * Math.ceil(pattern.h / 60),
        ids = [];
      if (needsTiles) {
        for (let i = 4; i < 4 + tileCount; i++) ids.push(i);
      }
      if (needsBW) {
        let begin = 4 + tileCount;
        ids.push(begin);
        if (needsTiles) for (let i = begin + 1; i < other.getPageCount(); i++) ids.push(i);
      }
      let copied = await doc.copyPages(other, ids);
      copied.forEach(p => doc.addPage(p));
    } finally {
      $('pdfmode').value = original;
    }
  }
  pages.forEach((p, i) => {
    page = p;
    text(brand || 'CROSS-STITCH COLLECTION', 30, 30, 8, bold);
    text(`${i + 1}/${doc.getPageCount()}`, W - 56, 30, 9);
  });
  doc.setTitle(title);
  doc.setProducer('Stitch Studio Offline');
  return doc.save();
};
