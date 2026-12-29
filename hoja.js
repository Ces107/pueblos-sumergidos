/* «Hoja para regalarlo ya»: one A4 to give today, while the book is on its way, with «Para» and «De» to fill in by hand. The three books use this same file.
   It is made in the browser and nothing of it goes anywhere. It says no date and no feast: it serves for any day. No libraries.
     Hoja.map({ img, name, year, at: [x, y], credit, font }) -> canvas     the old map of a drowned town (Atlas de los pueblos sumergidos). at: where the town is, 0 to 1
     Hoja.question({ text, art, font }) -> a promise of the canvas     one question with its drawing (the inside of an <svg>, in millimetres) and six lines to answer it by hand (La casa de los abuelos)
     Hoja.plan({ name, sub, page, draw, credit, font }) -> canvas     a village, house by house, and its page in the book (Todos los pueblos). draw(canvas): fills a square one
     Hoja.panel(host, { draw, file, done })     the sheet in small and its two buttons: draw() -> a promise of the canvas, done() when it goes to the printer or is kept
     Hoja.open({ draw, file, done, font })     the same in a window of its own, for a page that fills the screen
     Hoja.crop, Hoja.pdf, Hoja.fit, Hoja.rows     for hoja.test.js
   A page of 2100 x 2970: ten points a millimetre. */
(function (root) {
  'use strict';
  const W = 2100, H = 2970, M = 150, INK = '#1b1a18', SOFT = '#5d5a55';
  const doc = root.document;

  function page() {
    const c = doc.createElement('canvas'), g = c.getContext('2d');
    c.width = W; c.height = H;
    g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
    g.fillStyle = INK; g.textBaseline = 'alphabetic';
    return { c, g };
  }
  // the largest size, from big down to small, at which the text goes in the width
  function fit(measure, text, big, small, width) {
    let s = big;
    while (s > small && measure(text, s) > width) s -= 2;
    return s;
  }
  function line(g, text, x, y, o) {
    const font = (s) => (o.style ? o.style + ' ' : '') + (o.weight || 400) + ' ' + s + 'px ' + o.font;
    const s = fit((t, n) => { g.font = font(n); return g.measureText(t).width; }, text, o.size, o.least || Math.round(o.size / 2), o.width || W - 2 * M);
    g.font = font(s); g.fillStyle = o.color || INK; g.textAlign = o.align || 'left';
    g.fillText(text, x, y);
    return s;
  }
  // the text in as few rows as fit in the width, and those rows as even as they can be: no word alone at the end
  function rows(measure, text, width) {
    const words = text.split(' '), pack = (w) => words.reduce((a, t) => { const last = a[a.length - 1]; if (last !== undefined && measure(last + ' ' + t) <= w) a[a.length - 1] = last + ' ' + t; else a.push(t); return a; }, []);
    let best = pack(width);
    for (let w = width - 20; w > width / 3; w -= 20) { const n = pack(w); if (n.length > best.length || n.some((t) => measure(t) > w)) break; best = n; }
    return best;
  }
  function text(g, t, x, y, o) {
    g.font = (o.weight || 400) + ' ' + o.size + 'px ' + o.font; g.fillStyle = o.color || INK; g.textAlign = 'left';
    const L = rows((q) => g.measureText(q).width, t, o.width || W - 2 * M);
    L.forEach((q, i) => g.fillText(q, x, y + i * o.lead));
    return y + (L.length - 1) * o.lead;
  }
  // «Para» and «De», each with a line to write on, 12 mm high
  function names(g, y, font) {
    const half = (W - 2 * M - 90) / 2;
    ['Para', 'De'].forEach((t, i) => {
      const x = M + i * (half + 90);
      line(g, t, x, y, { size: 50, font, color: SOFT });
      const w = g.measureText(t).width + 26;
      g.fillStyle = INK; g.fillRect(x + w, y + 4, half - w, 4);
    });
  }
  // the piece of the picture that is seen: `part` of its width, in the shape of the box, with the town in the middle or as near as the edge lets it be
  function crop(iw, ih, bw, bh, at, part) {
    let w = iw * part, h = w * bh / bw;
    if (h > ih) { h = ih; w = h * bw / bh; }
    const put = (c, size, all) => Math.max(0, Math.min(all - size, c * all - size / 2));
    return { x: put(at[0], w, iw), y: put(at[1], h, ih), w, h };
  }
  function map(o) {
    const { c, g } = page(), font = o.font, box = { x: M, y: 560, w: W - 2 * M, h: 1990 }, im = o.img, p = crop(im.naturalWidth || im.width, im.naturalHeight || im.height, box.w, box.h, o.at || [0.5, 0.5], 0.84);
    names(g, 235, font);
    line(g, o.name, M - 6, 425, { size: 170, least: 80, weight: 800, font });
    line(g, 'en el mapa de ' + o.year, M, 516, { size: 52, font, color: SOFT });
    g.drawImage(im, p.x, p.y, p.w, p.h, box.x, box.y, box.w, box.h);
    g.strokeStyle = INK; g.lineWidth = 4; g.strokeRect(box.x, box.y, box.w, box.h);
    line(g, 'Este mapa es de un libro que viene de camino.', M, 2690, { size: 78, weight: 650, font });
    line(g, o.credit, M, 2810, { size: 34, font, color: SOFT });
    return c;
  }

  function plan(o) {
    const { c, g } = page(), font = o.font, S = W - 2 * M, y = 580, sq = doc.createElement('canvas');
    names(g, 235, font);
    const wide = (q, s) => { g.font = '700 ' + s + 'px ' + font; return g.measureText(q).width; };
    if (wide(o.name, 104) <= S) line(g, o.name, M - 6, 425, { size: 170, least: 104, weight: 700, font });
    else text(g, o.name, M - 4, 356, { size: 90, lead: 96, weight: 700, font });
    line(g, o.sub, M, 530, { size: 52, font, color: SOFT });
    sq.width = sq.height = S; o.draw(sq); g.drawImage(sq, M, y);
    g.strokeStyle = INK; g.lineWidth = 4; g.strokeRect(M, y, S, S);
    text(g, 'Viene de camino un libro en\u00a0el\u00a0que\u00a0sale ' + o.name + ', en la página\u00a0' + o.page + '.', M, y + S + 130, { size: 72, lead: 88, weight: 600, font });
    line(g, o.credit, M, 2830, { size: 34, font, color: SOFT });
    return c;
  }
  // the drawing at its own size and place is measured by the browser itself, then made a picture as large as it is printed
  async function picture(art, tall) {
    const NS = 'http://www.w3.org/2000/svg', s = doc.createElementNS(NS, 'svg'), k = doc.createElementNS(NS, 'g');
    s.setAttribute('style', 'position:absolute;left:-999px;top:0;width:10px;height:10px;visibility:hidden'); k.innerHTML = art; s.append(k); doc.body.append(s);   // the drawings of our own page
    const b = k.getBBox(); s.remove();
    const x = b.x - 1, y = b.y - 1, w = b.width + 2, h = b.height + 2, im = new root.Image();
    im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="' + NS + '" viewBox="' + [x, y, w, h].join(' ') + '" width="' + Math.round(tall * w / h) + '" height="' + tall + '" stroke-linecap="round" stroke-linejoin="round">' + art + '</svg>');
    await im.decode();
    return { im, w: tall * w / h, h: tall };
  }
  async function question(o) {
    const { c, g } = page(), font = o.font, art = await picture(o.art, 1080), S = W - 2 * M, left = W - M - art.w, first = 1050, step = 190;
    names(g, 235, font);
    text(g, o.text, M - 6, 560, { size: 214, lead: 226, weight: 700, font, width: left - M - 60 });
    g.drawImage(art.im, left, 400, art.w, art.h);
    g.fillStyle = INK;
    for (let i = 0; i < 6; i++) { const y = first + i * step; g.fillRect(M, y, (y < 400 + art.h + 60 ? left - M - 60 : S), 4); }
    text(g, 'Viene de camino un libro con cien preguntas como esta. Esta es para contestarla hoy.', M, 2330, { size: 92, lead: 112, weight: 700, font });
    line(g, 'cesio.es/abuelos', M, 2830, { size: 40, weight: 500, font, color: SOFT });
    return c;
  }

  // ================ to the printer, or kept ================
  // one page with one picture: a PDF opens everywhere, also in the shop where it is printed
  function pdf(jpeg, w, h) {
    const enc = new TextEncoder(), parts = [], at = [];
    let n = 0;
    const put = (x) => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); n += b.length; }, obj = (i, x) => { at[i] = n; put(i + ' 0 obj\n' + x); };
    put('%PDF-1.4\n');
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>\nendobj\n'); obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');
    obj(3, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /I 5 0 R >> >> /Contents 4 0 R >>\nendobj\n');
    const say = 'q 595.28 0 0 841.89 0 0 cm /I Do Q';
    obj(4, '<< /Length ' + say.length + ' >>\nstream\n' + say + '\nendstream\nendobj\n');
    obj(5, '<< /Type /XObject /Subtype /Image /Width ' + w + ' /Height ' + h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jpeg.length + ' >>\nstream\n'); put(jpeg); put('\nendstream\nendobj\n');
    const x = n;
    put('xref\n0 6\n0000000000 65535 f \n' + [1, 2, 3, 4, 5].map((i) => String(at[i]).padStart(10, '0') + ' 00000 n \n').join('') + 'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + x + '\n%%EOF\n');
    const out = new Uint8Array(n);
    let q = 0;
    for (const b of parts) { out.set(b, q); q += b.length; }
    return out;
  }
  const jpeg = (cv) => new Promise((ok, no) => { cv.toBlob((b) => (b ? ok(b) : no(new Error('no picture'))), 'image/jpeg', 0.9); });
  // everything ready before a button is pressed: a phone prints and shares only at the press itself
  async function ready(cv, file) {
    const b = await jpeg(cv), out = new root.File([pdf(new Uint8Array(await b.arrayBuffer()), cv.width, cv.height)], file + '.pdf', { type: 'application/pdf' }), im = doc.createElement('img');
    im.alt = ''; im.src = root.URL.createObjectURL(b); await im.decode().catch(() => null);
    return { out, im, file };
  }
  async function keep({ out, file }) {
    const nav = root.navigator;
    if (nav.canShare && nav.canShare({ files: [out] }) && nav.maxTouchPoints > 0) { try { await nav.share({ files: [out] }); return true; } catch (e) { if (e.name === 'AbortError') return false; } }
    const a = doc.createElement('a'), u = root.URL.createObjectURL(out);
    a.href = u; a.download = file + '.pdf'; doc.body.append(a); a.click(); a.remove(); setTimeout(() => root.URL.revokeObjectURL(u), 30000);
    return true;
  }
  async function print({ im }) {
    const box = doc.createElement('div'), css = doc.createElement('style');
    box.className = 'hoja-paper'; box.append(im);
    css.textContent = '.hoja-paper{display:none}@page{size:A4 portrait;margin:0}@media print{html,body{margin:0!important;padding:0!important;height:auto!important;overflow:visible!important;background:#fff!important}'
      + 'body>*:not(.hoja-paper){display:none!important}.hoja-paper{display:block!important}.hoja-paper img{display:block;width:100vw;max-width:210mm;height:auto;max-height:100vh;object-fit:contain}}';
    doc.head.append(css); doc.body.append(box);
    root.print();
    setTimeout(() => { box.remove(); css.remove(); }, 60000);   // a phone returns from print() before it has read the page
    return true;
  }

  // ================ in the page ================
  const CSS = '.hoja{margin:14px 0 0}.hoja canvas{display:block;width:min(100%,300px);height:auto;border:1px solid #0003;background:#fff}.hoja p{margin:0 0 10px}'
    + '.hoja-b{display:flex;gap:10px;margin:12px 0 0;max-width:300px}.hoja-b button{flex:1;min-height:48px;padding:8px 10px;border:2px solid currentColor;background:none;color:inherit;font:inherit;font-weight:650;text-align:center;cursor:pointer}'
    + '.hoja-b button:disabled{opacity:.5}.hoja-d{box-sizing:border-box;width:min(100%,364px);max-width:100%;max-height:100%;margin:auto;padding:14px 32px 22px;border:0;background:#fff;color:#1b1a18;font-size:16px;line-height:1.35;text-align:left;overflow:auto}.hoja-d::backdrop{background:#000b}.hoja-d .hoja{margin:0}.hoja-d .hoja canvas{width:auto;max-width:100%;max-height:calc(100vh - 220px);margin:0 auto}'
    + '.hoja-x{display:block;margin:0 -10px 4px auto;min-height:44px;padding:0 10px;border:0;background:none;color:inherit;font:inherit;text-decoration:underline;text-underline-offset:3px;cursor:pointer}.hoja-x:focus-visible,.hoja-b button:focus-visible{outline:3px solid currentColor;outline-offset:3px}';
  function panel(host, o) {
    if (!doc.getElementById('hoja-css')) { const s = doc.createElement('style'); s.id = 'hoja-css'; s.textContent = CSS; doc.head.append(s); }
    const box = doc.createElement('div'), say = doc.createElement('p'), row = doc.createElement('div'), a = doc.createElement('button'), b = doc.createElement('button');
    box.className = 'hoja'; row.className = 'hoja-b'; a.type = b.type = 'button'; a.textContent = 'Imprimir'; b.textContent = 'Guardar'; row.append(a, b); row.hidden = true;
    say.textContent = 'Preparando la hoja'; say.setAttribute('role', 'status'); box.append(say, row); host.append(box);
    return o.draw().then(async (big) => {
      const sheet = await ready(big, o.file);
      const c = doc.createElement('canvas');
      c.width = 600; c.height = Math.round(600 * H / W); c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'La hoja, en pequeño');
      const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(big, 0, 0, c.width, c.height);
      say.textContent = 'Escribe a mano para quién es y de quién.'; say.after(c); row.hidden = false;
      let told = false;
      const run = (f) => () => { a.disabled = b.disabled = true; f(sheet).then((did) => { if (did && o.done && !told) { told = true; o.done(); } }, () => { say.textContent = 'No se ha podido. Prueba con el otro botón.'; }).then(() => { a.disabled = b.disabled = false; }); };
      a.addEventListener('click', run(print)); b.addEventListener('click', run(keep));
      return box;
    }).catch(() => { say.textContent = 'No se ha podido hacer la hoja. Vuelve a cargar la página.'; return box; });
  }
  function open(o) {
    const d = doc.createElement('dialog'), x = doc.createElement('button');
    d.className = 'hoja-d'; d.setAttribute('aria-label', 'Hoja para regalarlo ya'); if (o.font) d.style.fontFamily = o.font;
    x.type = 'button'; x.className = 'hoja-x'; x.textContent = 'Cerrar'; x.addEventListener('click', () => d.close()); d.append(x);
    d.addEventListener('click', (e) => { if (e.target === d) d.close(); }); d.addEventListener('close', () => d.remove()); d.addEventListener('keydown', (e) => e.stopPropagation());   // the page's own keys stay out
    const p = panel(d, o); doc.body.append(d); d.showModal();
    return p;
  }
  const API = { map, plan, question, panel, open, crop, pdf, fit, rows, W, H };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.Hoja = API;
})(typeof window !== 'undefined' ? window : globalThis);
