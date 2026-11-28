/* OEDAŞ Pusula — 06-tur (tools/bol.py ile index.html'den ayrıldı) */
/* ---------- GÜZERGAH TURU: tek tuşla işaretleme ---------- */
let tours = store.get('tours', []);
const saveTours = () => store.set('tours', tours);
const TOUR_COLORS = ['#f59e0b', '#dc2626', '#7c3aed', '#0891b2'];
const TOUR = { on: false, id: null, name: '', t0: 0, pts: [], marks: [], dist: 0, wid: null, tick: null, last: null, types: [] };
let audioCtx = null;
function beep(freq = 880, ms = 120) {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.frequency.value = freq; o.type = 'sine'; g.gain.value = 0.25;
    o.connect(g); g.connect(audioCtx.destination); o.start();
    g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + ms / 1000); o.stop(audioCtx.currentTime + ms / 1000 + 0.02);
  } catch { }
}
const fmtClock = ms => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 3600) ? Math.floor(s / 3600) + ':' : ''}${String(Math.floor(s % 3600 / 60)).padStart(Math.floor(s / 3600) ? 2 : 1, '0')}:${String(s % 60).padStart(2, '0')}`; };
const fmtKm = m => (m / 1000).toFixed(2).replace('.', ',') + ' km';

async function tourStart() {
  if (!TOUR.on && !(await ensureLoc(true))) { toast('Tur için telefonun konumunu aç'); return; }
  if (TOUR.on) { tourShow(); return; }
  if (!navigator.geolocation) { toast('Konum desteklenmiyor'); return; }
  const tt = S.tourTypes || ['Yanmayan lamba', 'Hasarlı direk', 'Diğer'];
  const r = await formDlg('Güzergah turu başlat', [
    { k: 'name', label: 'Tur adı', v: `Tur ${new Date().toLocaleDateString('tr-TR')} ${new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}`, ph: 'Çifteler yolu aydınlatma kontrolü' },
    { k: 't0', label: '1. buton (ses kısma tuşu)', v: tt[0] || '', ph: 'Yanmayan lamba' },
    { k: 't1', label: '2. buton (ses açma tuşu)', v: tt[1] || '', ph: 'Hasarlı direk' },
    { k: 't2', label: '3. buton (isteğe bağlı)', v: tt[2] || '', ph: 'Diğer' }
  ], 'Turu başlat');
  if (!r) return;
  const types = [r.t0, r.t1, r.t2].map(x => (x || '').trim()).filter(Boolean);
  if (!types.length) types.push('İşaret');
  S.tourTypes = [r.t0, r.t1, r.t2]; saveS();
  Object.assign(TOUR, { on: true, id: uid(), name: r.name || 'Tur', t0: Date.now(), pts: [], marks: [], dist: 0, last: null, types: types.map((n, i) => ({ n, c: TOUR_COLORS[i] })), known: [], alerted: new Set() });
  try { TOUR.known = await knownFaults(); } catch { TOUR.known = []; }
  TOUR.svc = false;
  if (HAS_SVC()) {
    if (TRK.on) { toast('Önce iz kaydını bitir'); TOUR.on = false; return; }
    await new Promise(res => navigator.geolocation.getCurrentPosition(() => res(), () => res(), { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }));
    try { TOUR.svc = AND.svcStart(JSON.stringify({ mode: 'tour', title: TOUR.name, types, known: S.nearAlert ? TOUR.known.map(k => ({ lat: k.lat, lon: k.lon, n: k.n })) : [], nearDist: S.nearDist || 25 })); } catch { TOUR.svc = false; }
  }
  keepAwake(true);
  try { AND && AND.setTour && AND.setTour(true); } catch { }
  if (TOUR.svc) { TOUR.tick = setInterval(tourSvcPoll, 1000); $('#tourBadge').classList.add('on'); tourShow(); tourPersist(); beep(660, 90); setTimeout(() => beep(990, 120), 130); return; }
  TOUR.wid = navigator.geolocation.watchPosition(p => {
    const c = p.coords, t = Date.now();
    TOUR.last = { lat: c.latitude, lon: c.longitude, acc: c.accuracy, t, spd: c.speed };
    tourCheckNear(c.latitude, c.longitude);
    if (c.accuracy <= 50) {
      const pt = [+c.latitude.toFixed(7), +c.longitude.toFixed(7), t, Math.round(c.accuracy)];
      const lp = TOUR.pts[TOUR.pts.length - 1];
      if (!lp || GEO.distance(lp, pt) >= 3) { if (lp) TOUR.dist += GEO.distance(lp, pt); TOUR.pts.push(pt); }
      if (TOUR.pts.length % 15 === 0) tourPersist();
    }
    tourUpd();
  }, e => { if (e.code === 1) toast('Konum izni yok'); }, { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 });
  TOUR.tick = setInterval(tourUpd, 1000);
  $('#tourBadge').classList.add('on');
  tourShow(); tourPersist();
  beep(660, 90); setTimeout(() => beep(990, 120), 130);
}
function tourSvcPoll() {
  if (!TOUR.on || !TOUR.svc) return;
  let r; try { r = JSON.parse(AND.svcPull()); } catch { return; }
  tourSvcApply(r); tourUpd();
}
function tourSvcApply(r) {
  (r.pts || []).forEach(p => TOUR.pts.push([p[0], p[1], p[2], p[3]]));
  if (r.dist != null) TOUR.dist = r.dist;
  (r.marks || []).forEach(m => TOUR.marks.push({ id: uid(), ti: m[0], t: m[1], lat: m[2], lon: m[3], acc: m[4], age: m[5] }));
  if (r.last) TOUR.last = { lat: r.last.lat, lon: r.last.lon, acc: r.last.acc, t: r.last.t, spd: r.last.spd >= 0 ? r.last.spd : null };
  (r.alerts || []).forEach(a => { const i = a.lastIndexOf('|'); tourWarn(a.slice(0, i), +a.slice(i + 1), false); });
  if ((r.pts || []).length || (r.marks || []).length) tourPersist();
  if (r.running === false && TOUR.on) toast('Arka plan servisi durdu');
}
function tourPersist() { IDB.put('tour_live', { id: TOUR.id, name: TOUR.name, t0: TOUR.t0, pts: TOUR.pts, marks: TOUR.marks, dist: TOUR.dist, types: TOUR.types }).catch(() => { }); }
function tourShow() {
  if (!TOUR.marks.length) $('#trWarn').classList.remove('on');
  const o = $('#tour'); o.classList.add('on');
  $('#trName').textContent = TOUR.name;
  $('#trBtns').innerHTML = TOUR.types.map((t, i) => `<button class="tr-btn" data-i="${i}" style="background:${t.c}"><span>${esc(t.n)}</span><b id="trC${i}">0</b>${i < 2 ? `<small>${i === 0 ? 'ses kısma' : 'ses açma'} tuşu</small>` : ''}</button>`).join('');
  $$('#trBtns .tr-btn').forEach(b => b.onclick = () => tourMark(+b.dataset.i));
  tourUpd();
}
function tourHide() { $('#tour').classList.remove('on'); }
function tourMark(i) {
  if (!TOUR.on || !TOUR.types[i]) return;
  if (TOUR.svc) {
    let ok = false; try { ok = AND.svcMark(i); } catch { }
    if (!ok) { toast('GPS bekleniyor, konum yok'); beep(220, 300); vibrate(300); return; }
    tourSvcPoll();
    vibrate(70); beep(i === 0 ? 880 : i === 1 ? 1180 : 660, 110);
    const bb = document.querySelector(`#trBtns .tr-btn[data-i="${i}"]`);
    if (bb) { bb.classList.remove('flash'); void bb.offsetWidth; bb.classList.add('flash'); }
    return;
  }
  const t = Date.now(), L = TOUR.last;
  if (!L) { toast('GPS bekleniyor, konum yok'); beep(220, 300); vibrate(300); return; }
  const m = { id: uid(), ti: i, t, lat: L.lat, lon: L.lon, acc: Math.round(L.acc), age: t - L.t };
  TOUR.marks.push(m); tourPersist();
  vibrate(70); beep(i === 0 ? 880 : i === 1 ? 1180 : 660, 110);
  const btn = document.querySelector(`#trBtns .tr-btn[data-i="${i}"]`);
  if (btn) { btn.classList.remove('flash'); void btn.offsetWidth; btn.classList.add('flash'); }
  tourUpd();
}
window.tourKey = k => { if (TOUR.on) tourMark(k); };
function tourUndo() {
  if (TOUR.svc) { tourSvcPoll(); try { if (!AND.svcUndo()) { toast('Geri alınacak işaret yok'); return; } } catch { return; } }
  const m = TOUR.marks.pop(); if (!m) { toast('Geri alınacak işaret yok'); return; }
  tourPersist(); beep(330, 160); toast(`Geri alındı: ${TOUR.types[m.ti].n}`); tourUpd();
}
function tourUpd() {
  if (!TOUR.on) return;
  const el = ms => document.getElementById(ms);
  el('trDist').textContent = fmtKm(TOUR.dist);
  el('trDur').textContent = fmtClock(Date.now() - TOUR.t0);
  const L = TOUR.last;
  let spd = L && L.spd != null && L.spd >= 0 ? L.spd : null;
  if (spd == null && TOUR.pts.length > 3) { const a = TOUR.pts[TOUR.pts.length - 4], b = TOUR.pts[TOUR.pts.length - 1]; if (b[2] > a[2] && Date.now() - b[2] < 8000) spd = GEO.distance(a, b) / ((b[2] - a[2]) / 1000); }
  el('trSpd').textContent = spd != null ? Math.round(spd * 3.6) + ' km/sa' : '— km/sa';
  const g = el('trGps');
  if (!L || Date.now() - L.t > 8000) { g.textContent = 'GPS yok'; g.className = 'chip bad'; }
  else { g.textContent = '±' + Math.round(L.acc) + ' m'; g.className = 'chip ' + accClass(L.acc); }
  TOUR.types.forEach((t, i) => { const c = el('trC' + i); if (c) c.textContent = TOUR.marks.filter(m => m.ti === i).length; });
  const lm = TOUR.marks[TOUR.marks.length - 1];
  el('trLast').innerHTML = lm ? `Son: <b>${esc(TOUR.types[lm.ti].n)} ${TOUR.marks.filter(m => m.ti === lm.ti).length}</b> · ${new Date(lm.t).toLocaleTimeString('tr-TR')} · toplam ${TOUR.marks.length} işaret` : 'Henüz işaret yok. Direğin yanından geçerken butona bas.';
}
async function tourEnd(ask = true) {
  if (!TOUR.on) return;
  if (ask && !await confirmDlg(`Tur bitirilsin mi? (${TOUR.marks.length} işaret)`, 'Bitir ve analiz et')) return;
  if (TOUR.svc) { tourSvcPoll(); try { AND.svcStop(); } catch { } }
  else navigator.geolocation.clearWatch(TOUR.wid);
  clearInterval(TOUR.tick);
  TOUR.on = false; keepAwake(false); $('#tourBadge').classList.remove('on'); tourHide();
  try { AND && AND.setTour && AND.setTour(false); } catch { }
  const data = { pts: TOUR.pts, marks: TOUR.marks, types: TOUR.types };
  const meta = tourMeta(TOUR.id, TOUR.name, TOUR.t0, Date.now(), TOUR.dist, data);
  try { await IDB.put('tour_' + meta.id, data); tours.unshift(meta); saveTours(); IDB.del('tour_live').catch(() => { }); }
  catch { toast('Tur kaydedilemedi'); return; }
  beep(990, 90); setTimeout(() => beep(660, 140), 120);
  tourAnalysis(meta.id);
}
function tourMeta(id, name, t0, t1, dist, d) {
  const counts = {}; d.marks.forEach(m => { const n = d.types[m.ti].n; counts[n] = (counts[n] || 0) + 1; });
  return { id, name, t0, t1, dist, n: d.marks.length, counts };
}
// Rota üzerinden zamana göre konum (gecikme düzeltmeli) ve km
function tourResolve(d, delaySec) {
  const P = d.pts, cum = [0];
  for (let i = 1; i < P.length; i++) cum[i] = cum[i - 1] + GEO.distance(P[i - 1], P[i]);
  return d.marks.map(m => {
    const t = m.t - delaySec * 1000;
    let lat = m.lat, lon = m.lon, km = null, how = 'gps';
    if (P.length > 1) {
      let lo = 0, hi = P.length - 1;
      if (t >= P[0][2] && t <= P[hi][2]) {
        while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (P[mid][2] <= t) lo = mid; else hi = mid; }
        const a = P[lo], b = P[hi], span = b[2] - a[2];
        if (span > 0 && span <= 20000) {
          const f = (t - a[2]) / span;
          lat = a[0] + (b[0] - a[0]) * f; lon = a[1] + (b[1] - a[1]) * f;
          km = cum[lo] + GEO.distance(a, [lat, lon]); how = 'rota';
        }
      }
      if (km == null) {
        let bi = 0, bd = 1e12; P.forEach((p, i) => { const dd = GEO.distance(p, [lat, lon]); if (dd < bd) { bd = dd; bi = i; } });
        km = cum[bi];
      }
    }
    return Object.assign({}, m, { plat: lat, plon: lon, km, how });
  });
}
function tourDupes(R, d) {
  const dup = new Set();
  for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) {
    const a = R[i], b = R[j];
    if (a.ti === b.ti && Math.abs(a.t - b.t) < 30000 && GEO.distance([a.plat, a.plon], [b.plat, b.plon]) < 15) dup.add(b.id);
  }
  return dup;
}
async function tourData(id) { try { return await IDB.get('tour_' + id); } catch { return null; } }
async function tourAnalysis(id) {
  const meta = tours.find(t => t.id === id); if (!meta) return;
  const d = await tourData(id); if (!d) { toast('Tur verisi bulunamadı'); return; }
  if (S.tourDelay == null) S.tourDelay = 1;
  const draw = () => {
    const R = tourResolve(d, S.tourDelay), dup = tourDupes(R, d);
    const dur = meta.t1 - meta.t0, avg = dur > 0 ? meta.dist / 1000 / (dur / 3600000) : 0;
    const weak = R.filter(m => m.acc > 25 || m.age > 5000).length;
    const byType = d.types.map((t, i) => ({ t, list: R.filter(m => m.ti === i) }));
    openSheet(meta.name, `
      <div class="card">
        <div style="display:flex;gap:1rem;flex-wrap:wrap">
          <div><div class="big">${R.length}</div><div class="hint" style="margin:0">işaret</div></div>
          <div><div class="big">${fmtKm(meta.dist)}</div><div class="hint" style="margin:0">güzergah</div></div>
          <div><div class="big">${fmtClock(dur)}</div><div class="hint" style="margin:0">süre · ort. ${avg.toFixed(0)} km/sa</div></div>
        </div>
        <div class="meta" style="margin-top:.7rem">${byType.map(x => `<span class="chip" style="color:#fff;background:${x.t.c};border-color:${x.t.c}">${esc(x.t.n)}: ${x.list.length}</span>`).join('')}</div>
        ${dup.size ? `<div class="hint" style="color:var(--warn)">⚠ ${dup.size} işaret, aynı direğe ikinci kez basılmış olabilir (15 m içinde, aynı tip). Listede işaretli.</div>` : ''}
        ${weak ? `<div class="hint">ℹ ${weak} işarette GPS zayıftı, konum ±25 m'den fazla sapabilir.</div>` : ''}
        <div class="hint">${fmtDate(meta.t0)} – ${new Date(meta.t1).toLocaleTimeString('tr-TR')}</div>
      </div>
      <div class="card">
        <h2>Basış gecikmesi düzeltmesi</h2>
        <div class="seg" id="taDel">${[0, 0.5, 1, 1.5, 2].map(v => `<button data-v="${v}" class="${v === S.tourDelay ? 'on' : ''}">${String(v).replace('.', ',')}${v === 2 ? ' sn' : ''}</button>`).join('')}</div>
        <div class="hint" style="margin-top:0">Direği görüp butona basmak ortalama 1 saniye sürer; 30 km/sa'te bu yaklaşık 8 m demek. Konumlar rota üzerinde bu kadar geriye alınır.</div>
      </div>
      <button class="btn" id="taMap">${ICON.map} Haritada göster</button>
      <div class="row" style="margin-top:.5rem"><button class="btn soft sm" id="taKml">Google Earth (KML)</button><button class="btn soft sm" id="taCsv">Excel (CSV)</button></div>
      <div class="row" style="margin-top:.5rem"><button class="btn soft sm" id="taGpx">GPX</button><button class="btn soft sm" id="taPdf">PDF rapor</button><button class="btn soft sm" id="taSave">Noktalara aktar</button></div>
      <div class="card list" style="margin-top:.8rem" id="taList">${R.length ? byType.map(x => x.list.map((m, k) => `
        <div class="it" data-id="${m.id}"><div class="ic" style="background:${x.t.c};color:#fff;font-weight:800">${k + 1}</div>
        <div class="tx"><div class="t1">${esc(x.t.n)} ${k + 1}${dup.has(m.id) ? ' <span class="chip warn">tekrar?</span>' : ''}</div>
        <div class="t2" data-addr="${m.id}">${m.km != null ? 'km ' + (m.km / 1000).toFixed(2).replace('.', ',') + ' · ' : ''}${new Date(m.t).toLocaleTimeString('tr-TR')} · ${m.addr ? esc(shortAddr(m.addr)) : m.plat.toFixed(5) + ', ' + m.plon.toFixed(5)}</div></div>
        <button class="x" data-del="${m.id}" aria-label="Sil">${ICON.trash}</button></div>`).join('')).join('') : '<div class="empty">Bu turda işaret yok.</div>'}</div>
      <div class="row" style="margin-top:.5rem"><button class="btn danger sm" id="taDelTour">${ICON.trash} Turu sil</button></div>`, b => {
      b.querySelectorAll('#taDel button').forEach(x => x.onclick = () => { S.tourDelay = +x.dataset.v; saveS(); draw(); });
      b.querySelector('#taMap').onclick = () => { closeSheet(); go('harita'); MAP.showTour(d.pts, R.map(m => ({ lat: m.plat, lon: m.plon, c: d.types[m.ti].c, n: R.filter(z => z.ti === m.ti).indexOf(m) + 1 }))); };
      b.querySelector('#taKml').onclick = () => tourExport(meta, d, R, 'kml');
      b.querySelector('#taCsv').onclick = () => tourExport(meta, d, R, 'csv');
      b.querySelector('#taGpx').onclick = () => tourExport(meta, d, R, 'gpx');
      b.querySelector('#taPdf').onclick = () => tourExport(meta, d, R, 'pdf');
      b.querySelector('#taSave').onclick = async () => {
        if (!R.length) return;
        if (!await confirmDlg(`${R.length} işaret "${meta.name}" projesiyle kayıtlı noktalara eklensin mi?`, 'Ekle')) return;
        let n = 0;
        byType.forEach(x => x.list.forEach((m, k) => {
          if (findSaved(m.plat, m.plon)) return;
          saved.push({ id: uid(), name: `${x.t.n} ${k + 1}`, type: 'ariza', status: 'bildirildi', statusTs: m.t, statusLog: [{ st: 'bildirildi', ts: m.t }], project: meta.name, note: `Güzergah turu · ${fmtDate(m.t)}${m.km != null ? ' · km ' + (m.km / 1000).toFixed(2) : ''}`, lat: m.plat, lon: m.plon, addr: m.addr || '', alt: null, acc: m.acc, photos: [], ts: m.t }); n++;
        }));
        saveSaved(); MAP.render(); toast(`${n} nokta eklendi`);
      };
      b.querySelectorAll('[data-del]').forEach(x => x.onclick = async ev => {
        ev.stopPropagation();
        if (!await confirmDlg('Bu işaret silinsin mi?', 'Sil', true)) return;
        d.marks = d.marks.filter(m => m.id !== x.dataset.del);
        Object.assign(meta, tourMeta(meta.id, meta.name, meta.t0, meta.t1, meta.dist, d));
        await IDB.put('tour_' + meta.id, d); saveTours(); draw();
      });
      b.querySelectorAll('#taList .it').forEach(it => it.onclick = () => {
        const m = R.find(z => z.id === it.dataset.id); if (!m) return;
        closeSheet(); go('harita'); MAP.select({ lat: m.plat, lon: m.plon, addr: m.addr }, true);
      });
      b.querySelector('#taDelTour').onclick = async () => {
        if (!await confirmDlg(`"${meta.name}" turu silinsin mi?`, 'Sil', true)) return;
        tours = tours.filter(t => t !== meta); saveTours(); IDB.del('tour_' + meta.id).catch(() => { }); closeSheet(); renderPts();
      };
      tourFillAddr(meta, d, R);
    });
  };
  draw();
}
let addrJob = 0;
async function tourFillAddr(meta, d, R) {
  const job = ++addrJob;
  for (const m of R) {
    if (job !== addrJob || !$('#sheet').classList.contains('on')) return;
    const src = d.marks.find(z => z.id === m.id); if (!src || src.addr) continue;
    try {
      const a = await reverse(m.plat, m.plon);
      if (a) { src.addr = a; m.addr = a; const e = document.querySelector(`[data-addr="${m.id}"]`); if (e) e.textContent = `${m.km != null ? 'km ' + (m.km / 1000).toFixed(2).replace('.', ',') + ' · ' : ''}${new Date(m.t).toLocaleTimeString('tr-TR')} · ${shortAddr(a)}`; }
    } catch { return; }
  }
  IDB.put('tour_' + meta.id, d).catch(() => { });
}
function kmlColor(hex) { return 'ff' + hex.slice(5, 7) + hex.slice(3, 5) + hex.slice(1, 3); }
function tourExport(meta, d, R, kind) {
  const base = 'oedas-tur-' + meta.name.replace(/[^\wçğıöşüÇĞİÖŞÜ-]+/g, '_');
  const groups = d.types.map((t, i) => ({ t, i, list: R.filter(m => m.ti === i) }));
  const desc = (g, m, k) => [`${g.t.n} ${k + 1}`, `Zaman: ${new Date(m.t).toLocaleDateString('tr-TR')} ${new Date(m.t).toLocaleTimeString('tr-TR')}`, m.km != null ? `Güzergah üzerinde: ${(m.km / 1000).toFixed(2).replace('.', ',')} km` : '', `Koordinat: ${m.plat.toFixed(6)}, ${m.plon.toFixed(6)}`, `UTM: ${GEO.formats(m.plat, m.plon)[3].v}`, m.addr ? `Adres: ${m.addr}` : '', `GPS doğruluğu: ±${m.acc} m`, `Google Maps: ${gmLink(m.plat, m.plon)}`].filter(Boolean).join('\n');
  if (kind === 'kml') {
    const styles = groups.map(g => `<Style id="t${g.i}"><IconStyle><color>${kmlColor(g.t.c)}</color><scale>1.1</scale><Icon><href>http://maps.google.com/mapfiles/kml/paddle/wht-blank.png</href></Icon></IconStyle><LabelStyle><scale>0.8</scale></LabelStyle></Style>`).join('') + `<Style id="route"><LineStyle><color>ffd6408a</color><width>4</width></LineStyle></Style>`;
    const folders = groups.filter(g => g.list.length).map(g => `<Folder><name>${xmlEsc(g.t.n)} (${g.list.length})</name>\n${g.list.map((m, k) => `  <Placemark><name>${xmlEsc(g.t.n)} ${k + 1}</name><styleUrl>#t${g.i}</styleUrl><TimeStamp><when>${new Date(m.t).toISOString()}</when></TimeStamp><description>${xmlEsc(desc(g, m, k))}</description><Point><coordinates>${m.plon.toFixed(7)},${m.plat.toFixed(7)},0</coordinates></Point></Placemark>`).join('\n')}\n</Folder>`).join('\n');
    const route = d.pts.length > 1 ? `<Folder><name>Güzergah (${fmtKm(meta.dist)})</name><Placemark><name>${xmlEsc(meta.name)} – güzergah</name><styleUrl>#route</styleUrl><LineString><tessellate>1</tessellate><coordinates>${d.pts.map(p => `${p[1]},${p[0]},0`).join(' ')}</coordinates></LineString></Placemark></Folder>` : '';
    const sum = `${fmtDate(meta.t0)} · ${fmtKm(meta.dist)} · ${groups.map(g => `${g.t.n}: ${g.list.length}`).join(', ')}${S.userName ? ' · ' + S.userName : ''} · OEDAŞ`;
    saveFile(base + '.kml', 'application/vnd.google-earth.kml+xml', `<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${xmlEsc(meta.name)}</name><description>${xmlEsc(sum)}</description>${styles}\n${folders}\n${route}\n</Document></kml>\n`);
  } else if (kind === 'csv') {
    const q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
    const rows = [['Tip', 'No', 'Saat', 'Km', 'Enlem', 'Boylam', 'UTM', 'Adres', 'GPS ±m', 'Google Maps'].map(q).join(';')];
    groups.forEach(g => g.list.forEach((m, k) => rows.push([g.t.n, k + 1, new Date(m.t).toLocaleTimeString('tr-TR'), m.km != null ? (m.km / 1000).toFixed(3).replace('.', ',') : '', m.plat.toFixed(6), m.plon.toFixed(6), GEO.formats(m.plat, m.plon)[3].v, m.addr || '', m.acc, gmLink(m.plat, m.plon)].map(q).join(';'))));
    saveFile(base + '.csv', 'text/csv', '﻿sep=;\r\n' + rows.join('\r\n'));
  } else if (kind === 'gpx') {
    const w = groups.map(g => g.list.map((m, k) => `  <wpt lat="${m.plat.toFixed(7)}" lon="${m.plon.toFixed(7)}"><time>${new Date(m.t).toISOString()}</time><name>${xmlEsc(g.t.n)} ${k + 1}</name><desc>${xmlEsc(m.addr || '')}</desc><type>${xmlEsc(g.t.n)}</type></wpt>`).join('\n')).join('\n');
    const trk = d.pts.length > 1 ? `<trk><name>${xmlEsc(meta.name)}</name><trkseg>\n${d.pts.map(p => `<trkpt lat="${p[0]}" lon="${p[1]}"><time>${new Date(p[2]).toISOString()}</time></trkpt>`).join('\n')}\n</trkseg></trk>` : '';
    saveFile(base + '.gpx', 'application/gpx+xml', `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="OEDAŞ" xmlns="http://www.topografix.com/GPX/1/1">\n${w}\n${trk}\n</gpx>\n`);
  } else if (kind === 'pdf') {
    const rows = groups.map(g => g.list.length ? `<h2><span style="background:${g.t.c}"></span>${esc(g.t.n)} (${g.list.length})</h2><table><tr><th>No</th><th>Saat</th><th>Km</th><th>Koordinat</th><th>Adres</th><th>Harita</th></tr>${g.list.map((m, k) => `<tr><td><b>${k + 1}</b></td><td>${new Date(m.t).toLocaleTimeString('tr-TR')}</td><td>${m.km != null ? (m.km / 1000).toFixed(2).replace('.', ',') : '–'}</td><td>${m.plat.toFixed(6)}, ${m.plon.toFixed(6)}</td><td>${esc(m.addr ? shortAddr(m.addr) : '')}</td><td><a href="${gmLink(m.plat, m.plon)}">Aç</a></td></tr>`).join('')}</table>` : '').join('');
    const html = `<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><title>${esc(meta.name)}</title><style>
      @page{size:A4;margin:14mm 12mm}body{font-family:system-ui,sans-serif;color:#0f172a;font-size:10pt;margin:0}
      header{display:flex;align-items:center;gap:12px;border-bottom:3px solid #1e3a5f;padding-bottom:10px;margin-bottom:12px}header svg{width:50px;height:50px}
      h1{margin:0;font-size:17pt;color:#1e3a5f}.s{color:#475569;font-size:9.5pt}
      .sum{display:flex;gap:18px;margin:8px 0 14px}.sum div b{display:block;font-size:15pt;color:#1e3a5f}
      h2{font-size:12pt;margin:14px 0 6px;display:flex;align-items:center;gap:8px}h2 span{width:12px;height:12px;border-radius:50%;display:inline-block}
      table{width:100%;border-collapse:collapse;font-size:9pt}th{background:#e8eef6;color:#1e3a5f;text-align:left;padding:4px}td{border-bottom:1px solid #e2e8f0;padding:4px;vertical-align:top}
      tr{page-break-inside:avoid}a{color:#1e3a5f}footer{margin-top:14px;border-top:1px solid #cbd5e1;padding-top:6px;color:#64748b;font-size:8.5pt;display:flex;justify-content:space-between}
    </style></head><body><header><svg viewBox="0 0 120 120">${EMBLEM}</svg><div><h1>${esc(meta.name)}</h1><div class="s">Güzergah turu raporu · ${fmtDate(meta.t0)}${S.userName ? ' · Hazırlayan: ' + esc(S.userName) : ''}</div></div></header>
    <div class="sum"><div><b>${R.length}</b>işaret</div><div><b>${fmtKm(meta.dist)}</b>güzergah</div><div><b>${fmtClock(meta.t1 - meta.t0)}</b>süre</div>${groups.map(g => `<div><b style="color:${g.t.c}">${g.list.length}</b>${esc(g.t.n)}</div>`).join('')}</div>
    ${rows}<footer><span>OEDAŞ ${APP.ver} ile hazırlanmıştır</span><span>Geliştiren: ${APP.dev}</span></footer></body></html>`;
    if (AND && AND.printHtml) AND.printHtml(base, html); else saveFile(base + '.html', 'text/html', html);
  }
}
function renderTours() {
  const L = $('#trkList');
  const head = `<div style="padding:.2rem 0 .6rem"><button class="btn" id="toNew">${TOUR.on ? '▶ Devam eden tura dön' : '● Yeni güzergah turu başlat'}</button></div>`;
  if (!tours.length) { L.innerHTML = head + `<div class="empty">Henüz tur yok.<br>Araçla giderken arızalı direkleri tek tuşla işaretlemek için tur başlat.</div>`; }
  else L.innerHTML = head + tours.map((t, i) => `<div class="it" data-i="${i}"><div class="ic" style="background:#f59e0b;color:#fff;font-weight:800">${t.n}</div><div class="tx"><div class="t1">${esc(t.name)}</div><div class="t2">${fmtKm(t.dist)} · ${Object.entries(t.counts).map(([k, v]) => `${k}: ${v}`).join(', ') || 'işaret yok'}</div></div><div class="rt">${new Date(t.t0).toLocaleDateString('tr-TR', { day: '2-digit', month: 'short' })}</div></div>`).join('');
  $('#toNew').onclick = tourStart;
  L.querySelectorAll('[data-i]').forEach(it => it.onclick = () => tourAnalysis(tours[+it.dataset.i].id));
}
// Yarım kalan tur (uygulama kapanırsa)
async function tourRecover() {
  let live = null; try { live = await IDB.get('tour_live'); } catch { }
  if (!live || TOUR.on || TRK.on) return;
  if (!live.marks.length && live.pts.length < 2) { IDB.del('tour_live').catch(() => { }); return; }
  const ok = await confirmDlg(`Yarım kalan "${live.name}" turu bulundu (${live.marks.length} işaret). Kaydedip analiz edeyim mi?`, 'Kaydet');
  if (!ok) { IDB.del('tour_live').catch(() => { }); return; }
  const d = { pts: live.pts, marks: live.marks, types: live.types };
  const t1 = Math.max(live.t0, ...live.pts.map(p => p[2]), ...live.marks.map(m => m.t));
  const meta = tourMeta(live.id, live.name, live.t0, t1, live.dist, d);
  await IDB.put('tour_' + meta.id, d); tours.unshift(meta); saveTours(); IDB.del('tour_live').catch(() => { });
  tourAnalysis(meta.id);
}
$('#qTour').onclick = tourStart;
$('#trMin').onclick = tourHide;
$('#trUndo').onclick = tourUndo;
$('#trEnd').onclick = () => tourEnd(true);
$('#tourBadge').onclick = tourShow;
