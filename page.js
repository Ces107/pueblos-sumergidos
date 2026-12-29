(() => {
  // only when the site has a name in the counter (build.py COUNT): the page was opened, the book was opened, and one word for where the visit comes from. No identifier.
  // Our own browsers open ?nosotros=1 once and stop counting on all of cesio.es
  const U = new URLSearchParams(location.search), OURS = (() => { try { const q = U.get('nosotros'), k = 'adivina:nosotros'; if (q !== null) { localStorage.setItem(k, q === '0' ? '0' : '1'); } return localStorage.getItem(k) === '1'; } catch (e) { return false; } })();
  // the emails to newspapers of January 2027 carry ?from=<lake>: the place in this list says which one worked
  const PAPERS = ['detroit', 'lanier', 'mead', 'ozarks', 'norris', 'celilo', 'powell'];
  const src = (() => {
    if (U.has('from')) { return 'press'; } const w = U.get('de'); if (['wa', 'fb', 'tt', 'ig', 'yt', 'g', 'press', 'link'].includes(w)) { return w; }
    let h = ''; try { h = new URL(document.referrer).hostname; } catch (e) { return 'direct'; }
    return (Object.entries({ fb: /(^|\.)(facebook\.com|fb\.me)$/, wa: /(^|\.)(whatsapp\.com|wa\.me)$/, tt: /(^|\.)tiktok\.com$/, ig: /(^|\.)instagram\.com$/, yt: /(^|\.)(youtube\.com|youtu\.be)$/, g: /(^|\.)google\.[a-z.]+$/ }).find(e => e[1].test(h)) || ['link'])[0];
  })();
  const tell = (ev, how) => { const city = document.body.dataset.count; if (city && !OURS && location.hostname === 'cesio.es') { try { navigator.sendBeacon('https://gamekit-api.onrender.com/v1/city/web', new Blob([JSON.stringify({ ev, city, block: PAPERS.indexOf(U.get('from')) + 1 || -1, src, how })], { type: 'text/plain' })); } catch (e) { /* not counted */ } } };
  const $ = i => document.getElementById(i), M = $('map'), solo = /[?&]mapa\b/.test(location.search);
  if (solo) {
    document.documentElement.classList.add('solo');
    const n = document.querySelector('#level p b'), e = document.querySelector('#level p span'), q = $('plate');
    if (n && e && q) { const r = document.createElement('p'); r.className = 'lv'; r.textContent = `${JSON.parse(M.dataset.c).lv} ${n.textContent}, ${e.textContent.split(', ').pop()}`; q.append(r); }
  }
  if (M) {
    const V = $('view'), W = 1600, C = JSON.parse(M.dataset.c), H = C.h, L = C.t, B = $('bar'), root = M.style;
    let vw = 1, vh = 1, z = 1, cx = C.f[0] * W, cy = C.f[1] * H, x = .3, me = null, touched = false;
    const lim = (v, a, b) => Math.max(a, Math.min(b, v)), scale = () => Math.max(vw / W, vh / H) * z;
    function draw() {
      const s = scale(), hw = vw / 2 / s, hh = vh / 2 / s; cx = lim(cx, hw, W - hw); cy = lim(cy, hh, H - hh);
      const tx = vw / 2 - cx * s, ty = vh / 2 - cy * s, px = x * vw;
      root.setProperty('--s', s); root.setProperty('--tx', tx + 'px'); root.setProperty('--ty', ty + 'px'); root.setProperty('--x', px + 'px');
      $('now').style.opacity = px - 40 > $('now').offsetWidth ? 1 : 0; $('then').style.opacity = vw - px - 40 > $('then').offsetWidth ? 1 : 0;
      B.setAttribute('aria-valuenow', Math.round(x * 100));
      const one = W * s / C.km * C.unit; $('km').firstElementChild.style.width = one / (one > 170 ? 2 : 1) + 'px'; $('km').lastElementChild.textContent = one > 170 ? L.half : L.one;
      if (me) { $('me').style.transform = `translate(${tx + me[0] * s}px,${ty + me[1] * s}px)`; }
      V.classList.toggle('free', z > 1.01);
    }
    // the water starts where it can be seen: at least a hand wide, and wide enough to hold some of the lake
    function start() {
      if (!C.cols.length) { return .38; }
      const s = scale(), n = C.cols.length, left = cx - vw / 2 / s; let got = 0;
      for (let p = 0; p < .62; p += .02) { const c = lim(Math.floor((left + p * vw / s) / W * n), 0, n - 1); got += C.cols[c] * .02; if (p >= .27 && got >= 6) { return p; } }
      return .62;
    }
    function size() { vw = V.clientWidth; vh = V.clientHeight; draw(); }
    vw = V.clientWidth; vh = V.clientHeight; cy -= vh * .07 / scale(); draw(); const spot = (C.f[0] * W - cx) * scale() / vw + .5, goal = Math.max(.2, Math.min(Math.max(start(), ($('now').offsetWidth + 44) / vw), spot - .05));
    if (matchMedia('(prefers-reduced-motion:reduce)').matches) { x = goal; draw(); } else {
      x = 0; draw(); let t0 = 0; const step = t => { t0 = t0 || t; const k = Math.min(1, (t - t0) / 1100); if (touched) { return; } x = goal * (1 - Math.pow(1 - k, 3)); draw(); if (k < 1) { requestAnimationFrame(step); } };
      const im = new Image(), go = () => requestAnimationFrame(step); im.src = C.small; if (im.complete) { go(); } else { im.addEventListener('load', go); im.addEventListener('error', go); }
    }
    addEventListener('resize', size);
    const setX = v => { touched = true; x = lim(v, 0, 1); draw(); };
    // the handle below the map
    B.addEventListener('pointerdown', e => { const p = e.clientX - B.getBoundingClientRect().left, off = Math.abs(p - x * vw) < 40 ? p - x * vw : 0; B.setPointerCapture(e.pointerId); setX((p - off) / vw); $('hint').hidden = true;
      const mv = q => setX((q.clientX - B.getBoundingClientRect().left - off) / vw), up = () => { B.removeEventListener('pointermove', mv); }; B.addEventListener('pointermove', mv); B.addEventListener('pointerup', up, { once: true }); B.addEventListener('pointercancel', up, { once: true }); });
    B.addEventListener('keydown', e => { const d = { ArrowLeft: -.03, ArrowRight: .03, PageDown: -.2, PageUp: .2, Home: -1, End: 1 }[e.key]; if (d) { e.preventDefault(); setX(x + d); } });
    // the map: drag to look around, near the line to move the water, two fingers to come closer
    const P = new Map(); let mode = '', gap = 0;
    const at = e => { const r = V.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, near = p => Math.abs(p[0] - x * vw) < 24;
    const zoom = (k, p) => { const s = scale(), wx = cx + (p[0] - vw / 2) / s, wy = cy + (p[1] - vh / 2) / s; z = lim(z * k, 1, 5); const n = scale(); cx = wx - (p[0] - vw / 2) / n; cy = wy - (p[1] - vh / 2) / n; draw(); };
    V.addEventListener('pointerdown', e => { if (e.button) { return; } const p = at(e); P.set(e.pointerId, p); V.setPointerCapture(e.pointerId); touched = true; mode = P.size > 1 ? 'pinch' : near(p) ? 'edge' : 'pan'; if (P.size === 2) { const [a, b] = [...P.values()]; gap = Math.hypot(a[0] - b[0], a[1] - b[1]); } V.classList.toggle('drag', mode === 'pan'); });
    V.addEventListener('pointermove', e => { const p = at(e), o = P.get(e.pointerId); if (!o) { V.classList.toggle('edge', near(p)); return; } P.set(e.pointerId, p);
      if (mode === 'edge') { setX(p[0] / vw); } else if (mode === 'pan') { const s = scale(); cx -= (p[0] - o[0]) / s; cy -= (p[1] - o[1]) / s; draw(); }
      else if (P.size === 2) { const [a, b] = [...P.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) { zoom(g / gap, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]); } gap = g; } });
    const off = e => { P.delete(e.pointerId); gap = 0; if (!P.size) { mode = ''; V.classList.remove('drag'); } else { mode = 'pan'; } };
    V.addEventListener('pointerup', off); V.addEventListener('pointercancel', off);
    V.addEventListener('wheel', e => { if (e.ctrlKey) { e.preventDefault(); zoom(Math.exp(-e.deltaY * .01), at(e)); } }, { passive: false });
    $('in').onclick = () => zoom(1.6, [vw / 2, vh / 2]); $('out').onclick = () => zoom(1 / 1.6, [vw / 2, vh / 2]);
    // what lies on the covered side: the lake drawn full, the water of one day, the same day from the satellite, or the photo from a plane
    const ph = V.querySelector('.ph'), sp = V.querySelector('.sp'), S = $('show') ? [...$('show').children] : [], strip = [...document.querySelectorAll('.shots button')], dir = C.dir || '';
    let days = null, day = { k: 'now', when: '' };
    const say2 = (a, b) => { $('now').firstElementChild.textContent = a; $('now').lastElementChild.textContent = b; };
    const show = mode => { M.classList.remove('photo', 'day', 'sat'); if (mode !== 'lake') { M.classList.add(mode); } M.dataset.mode = mode;
      if (mode === 'photo' && !ph.src) { ph.src = ph.dataset.src; }
      if (mode === 'photo') { say2(L.photo, L.when); } else if (mode === 'day') { say2(L.water, day.when); } else if (mode === 'sat') { say2(L.sat, day.when); } else { say2(L.lake, L.full); }
      S.forEach(e => e.setAttribute('aria-pressed', e.dataset.m === (mode === 'sat' ? 'day' : mode))); strip.forEach(e => e.setAttribute('aria-pressed', mode !== 'lake' && mode !== 'photo' && e.dataset.k === day.k)); draw(); };
    const water = async () => { days = days || await (await fetch(`${dir}agua.json`, { cache: 'no-cache' })).json(); if (!day.when) { day.when = new Date(days.now.date + 'T12:00').toLocaleDateString(document.documentElement.lang === 'en' ? 'en-US' : 'es-ES', { day: 'numeric', month: 'long', year: 'numeric' }); } V.querySelectorAll('.dw path').forEach(p => p.setAttribute('d', days[day.k].d)); return days[day.k]; };
    const open = async (mode, wide) => { try { if (mode === 'day') { await water(); } if (mode === 'sat') { sp.src = `${dir}sat-${day.k}.webp?${day.when}`; } } catch (e) { return; } show(mode); if (wide && x < .55) { setX(.7); } };
    S.forEach(e => { e.onclick = () => (e.dataset.m === 'lake' ? show('lake') : open(e.dataset.m, true)); });
    strip.forEach(e => { e.onclick = () => { day = { k: e.dataset.k, when: e.dataset.when }; const b = S.find(q => q.dataset.m === 'day'); if (b) { b.textContent = e.dataset.short; } open('sat', true); M.scrollIntoView({ block: 'start' }); }; });
    if (!S.length) { show('photo'); } else if (solo || location.hash === '#hoy') { open('day', false); touched = true; x = .72; draw(); }
    // the map with the water of that day, 2000 points wide, with its sources written on it
    const save = $('save'); if (save) { save.onclick = async () => { save.disabled = true; try {
      const w = 2000, k = w / W, h = Math.round(H * k), foot = 132, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = w; c.height = h + foot; const d = await water(), im = V.querySelector('.sheet img'); await im.decode(); await document.fonts.ready;
      g.fillStyle = '#fff'; g.fillRect(0, 0, w, h + foot); g.drawImage(im, 0, 0, w, h); g.save(); g.scale(k, k); g.beginPath(); g.rect(0, 0, W, H); g.clip(); const q = new Path2D(d.d); g.globalCompositeOperation = 'multiply'; g.fillStyle = '#74bdf8'; g.fill(q, 'evenodd'); g.globalCompositeOperation = 'source-over'; g.strokeStyle = '#0e4a8c'; g.lineWidth = 2.6; g.stroke(q); g.restore();
      g.fillStyle = '#1b1a18'; g.font = '700 40px Archivo, Arial'; g.fillText(save.dataset.name.replace('#', day.when), 30, h + 56, w - 60); g.font = '400 27px Archivo, Arial'; g.fillText(save.dataset.credit.replace('#', d.date.slice(0, 4)), 30, h + 102, w - 60);
      const a = document.createElement('a'); a.download = `${save.dataset.file}-${d.date}.jpg`; a.href = URL.createObjectURL(await new Promise(r => { c.toBlob(r, 'image/jpeg', .88); })); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000);
    } catch (e) { /* the button can be pressed again */ } save.disabled = false; }; }
    // where the reader stands: worked out here, sent nowhere
    let hush; const say = t => { $('say').textContent = t; $('say').hidden = false; clearTimeout(hush); hush = setTimeout(() => { $('say').hidden = true; }, 5000); };
    $('here').onclick = () => { if (!navigator.geolocation) { say(L.nogeo); return; } say(L.asking); navigator.geolocation.getCurrentPosition(g => {
      const R = 6378137, q = Math.PI / 180, X = l => l * q * R, Y = l => Math.log(Math.tan((90 + l) * q / 2)) * R, [lo, la] = C.at, u = W / (C.km * 1000 / Math.cos(la * q)), a = g.coords, px = W / 2 + (X(a.longitude) - X(lo)) * u, py = H / 2 - (Y(a.latitude) - Y(la)) * u;
      if (px > 0 && px < W && py > 0 && py < H) { me = [px, py]; $('me').hidden = false; cx = px; cy = py; $('say').hidden = true; draw(); return; }
      const h = Math.sin((a.latitude - la) * q / 2) ** 2 + Math.cos(a.latitude * q) * Math.cos(la * q) * Math.sin((a.longitude - lo) * q / 2) ** 2, km = 12742 * Math.asin(Math.sqrt(h)) / C.unit; say(L.far.replace('#', km < 10 ? km.toFixed(1).replace('.', L.dot) : Math.round(km)));
    }, () => say(L.nogeo), { enableHighAccuracy: true, timeout: 15000 }); };
    B.setAttribute('tabindex', 0);
  }
  const code = $('code'); if (code) { code.onclick = async () => { const t = $('frame'); t.hidden = false; t.select(); try { await navigator.clipboard.writeText(t.value); code.textContent = code.dataset.done; } catch (e) { /* it is selected: copied by hand */ } }; }
  const S = $('share'); if (S) { S.onclick = async () => { const u = document.querySelector('link[rel=canonical]').href; if (navigator.share) { navigator.share({ title: document.title, url: u }).catch(() => 0); return; } try { await navigator.clipboard.writeText(u); S.textContent = S.dataset.done; } catch (e) { prompt(S.dataset.done, u); } }; }
  // the book, in the visitor's own Amazon: worked out from the clock of the device, nothing is asked or sent
  const K = window.BOOK, A = $('book'); if (A && K) {
    const z = Intl.DateTimeFormat().resolvedOptions().timeZone || '', city = z.split('/').pop(), day = Date.now() >= Date.parse(K.others + 'T00:00:00Z');
    const mine = { Madrid: 'es', Canary: 'es', Ceuta: 'es', Andorra: 'es', London: 'co.uk', Dublin: 'ie', Berlin: 'de', Vienna: 'de', Zurich: 'de', Busingen: 'de', Paris: 'fr', Monaco: 'fr', Brussels: 'com.be', Luxembourg: 'de', Rome: 'it', San_Marino: 'it', Vatican: 'it', Amsterdam: 'nl', Warsaw: 'pl', Stockholm: 'se' }[city] || (/^(America|Pacific|US)\//.test(z) ? 'com' : K.home);
    const to = e => { const n = (/[A-Z0-9]{10}/.exec(K[e] || '') || [''])[0], s = K.shops[e].split(' '); return n && `https://www.amazon.${day && s.includes(mine) ? mine : K.home}/dp/${n}`; };
    const all = ['paper', 'hard', 'kindle'].map(e => [e, to(e)]).filter(e => e[1]);
    if (all.length) { all.concat([['main', all[0][1]]]).forEach(([e, u]) => { const a = A.querySelector(`[data-e=${e}]`); a.href = u; a.hidden = false; a.addEventListener('click', () => tell('book')); }); A.hidden = false; gift(); }
  }
  // beside the book, never without it: a sheet to give today while the book is on its way (hoja.js, read when it is asked for; it is made here and sent nowhere)
  function gift() {
    const m = M && JSON.parse(M.dataset.c); if (!m || m.dir || solo || document.documentElement.lang !== 'es') { return; }
    const box = document.createElement('div'), b = document.createElement('button'), name = document.querySelector('#plate h1').textContent.trim(), big = m.small.replace('-s.webp', '.webp');
    box.className = 'acts'; b.type = 'button'; b.textContent = 'Hoja para regalarlo ya'; box.append(b); A.after(box);
    const load = (e, u) => new Promise((ok, no) => { e.onload = () => ok(e); e.onerror = no; e.src = u; });
    const draw = async () => { const img = await load(new Image(), big), font = 'Archivo, Arial, sans-serif'; await Promise.all(['400', '650', '800'].map(w => document.fonts.load(`${w} 60px Archivo`)));
      return window.Hoja.map({ img, name, year: big.match(/\d{4}/)[0], at: m.f, font, credit: 'Mapa: Instituto Geográfico Nacional, CC BY 4.0 ign.es, recortado. cesio.es/pueblos-sumergidos' }); };
    b.onclick = async () => { b.disabled = true; try { if (!window.Hoja) { const s = document.createElement('script'), up = load(s, '../hoja.js'); document.head.append(s); await up; } const h = document.createElement('div'); box.after(h); await window.Hoja.panel(h, { draw, file: `hoja-${location.pathname.split('/').filter(Boolean).pop()}`, done: () => tell('print', 'gift') }); box.hidden = true; } catch (e) { b.disabled = false; } };
  }
  tell('open');
  // the list: by province or state, or by how full the reservoir is
  const list = $('list'); if (list) {
    const home = [...list.children], rows = [...list.querySelectorAll('.go')], b = $('sort') ? [...$('sort').children] : [];
    b.forEach((e, i) => { e.onclick = () => { b.forEach(o => o.setAttribute('aria-pressed', o === e)); if (!i) { list.replaceChildren(...home); home.forEach(h => { rows.filter(r => r.dataset.g === h.dataset.g).forEach(r => h.append(r)); }); return; }
      const v = r => { const q = r.querySelector('b[data-v]'); return q ? +q.dataset.v : NaN; }; list.replaceChildren(...rows.filter(r => v(r) >= 0).sort((p, q) => v(p) - v(q))); }; });
    const dot = r => document.querySelector(`.land a[href="${r.getAttribute('href')}"]`); rows.forEach(r => { r.onmouseenter = () => { const d = dot(r); if (d) { d.classList.add('on'); d.parentNode.append(d); } }; r.onmouseleave = () => { const d = dot(r); if (d) { d.classList.remove('on'); } }; });
  }
})();
