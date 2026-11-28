/* OEDAŞ Pusula — 08-v41 (tools/bol.py ile index.html'den ayrıldı) */
/* ================= 4.1 ================= */
/* ---------- Telefon köprüsü: söz verilen cevaplar ---------- */
const NRES = new Map();
window.__nres = (id, v) => { const f = NRES.get(id); if (f) { NRES.delete(id); f(v); } };
function nativeAsk(fn) {
  return new Promise(res => { const id = uid(); NRES.set(id, res); try { AND[fn](id); } catch (e) { NRES.delete(id); res(null); } });
}
function pickFile(accept) {
  return new Promise(res => {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = accept; inp.style.display = 'none';
    document.body.appendChild(inp); inp.onchange = () => { const f = inp.files[0]; inp.remove(); res(f || null); }; inp.click();
  });
}

/* ---------- Sesle not ---------- */
const canMic = () => !!((AND && AND.speech) || window.SpeechRecognition || window.webkitSpeechRecognition);
async function dictate() {
  if (AND && AND.speech) return nativeAsk('speech');
  const R = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!R) { toast('Sesle yazma bu cihazda yok'); return null; }
  return new Promise(res => {
    let got = null; const r = new R(); r.lang = 'tr-TR'; r.interimResults = false;
    r.onresult = e => { got = e.results[0][0].transcript; }; r.onerror = () => { }; r.onend = () => res(got);
    try { r.start(); } catch { res(null); }
  });
}

/* ---------- Barkod / QR okuma ---------- */
const canScan = () => !!(AND && AND.scanCode);
async function scanCode() {
  if (!canScan()) { toast('Barkod okuma telefondaki uygulamada çalışır'); return null; }
  const v = await nativeAsk('scanCode');
  if (v === '__ERR__') { toast('Barkod okuyucu açılamadı (Google Play Hizmetleri güncel olmalı)'); return null; }
  return v ? String(v).trim() : null;
}
async function scanTool() {
  const v = await scanCode(); if (!v) return;
  const low = v.toLocaleLowerCase('tr');
  const hit = saved.filter(s => (s.serial || '').trim().toLocaleLowerCase('tr') === low);
  if (hit.length) { vibrate(60); toast(hit.length > 1 ? `${hit.length} kayıt bulundu, ilki açıldı` : 'Kayıtlı nokta bulundu'); savedSheet(hit[0]); return; }
  const r = await dialog(`<h3>Okunan kod</h3><div class="mono" style="font-size:1.05rem;word-break:break-all;background:var(--soft);padding:.6rem;border-radius:.6rem">${esc(v)}</div>
    <div class="hint">Bu numarayla kayıtlı nokta yok.</div>
    <div class="row" style="margin-top:.8rem"><button class="btn ghost sm" data-r="copy">Kopyala</button><button class="btn sm" data-r="new">Burada yeni kayıt</button></div>`,
    d => d.querySelectorAll('[data-r]').forEach(b => b.onclick = () => closeDlg(b.dataset.r)));
  if (r === 'copy') copy(v);
  else if (r === 'new') fieldRecord({ serial: v });
}

/* ---------- Fotoğraftan nokta (fotoğrafın içindeki GPS) ---------- */
function readExif(buf) {
  try {
    const v = new DataView(buf); if (v.getUint16(0) !== 0xFFD8) return {};
    let o = 2;
    while (o + 10 < v.byteLength) {
      const m = v.getUint16(o), len = v.getUint16(o + 2);
      if (m === 0xFFE1 && v.getUint32(o + 4) === 0x45786966) return exifTiff(v, o + 10);
      if ((m & 0xFF00) !== 0xFF00 || m === 0xFFDA) break;
      o += 2 + len;
    }
  } catch { }
  return {};
}
function exifTiff(v, t) {
  const le = v.getUint16(t) === 0x4949, u16 = p => v.getUint16(t + p, le), u32 = p => v.getUint32(t + p, le);
  const ifd = p => { const n = u16(p), out = {}; for (let i = 0; i < n; i++) { const e = p + 2 + i * 12; out[u16(e)] = { type: u16(e + 2), cnt: u32(e + 4), off: e + 8 }; } return out; };
  const SZ = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 };
  const val = en => {
    const p = (SZ[en.type] || 1) * en.cnt > 4 ? u32(en.off) : en.off;
    if (en.type === 2) { let s = ''; for (let i = 0; i < en.cnt; i++) { const c = v.getUint8(t + p + i); if (!c) break; s += String.fromCharCode(c); } return s; }
    if (en.type === 5) { const a = []; for (let i = 0; i < en.cnt; i++) a.push(u32(p + i * 8) / (u32(p + i * 8 + 4) || 1)); return a; }
    if (en.type === 3) return u16(p); if (en.type === 4) return u32(p); return v.getUint8(t + p);
  };
  const r = {}, i0 = ifd(u32(4));
  const dt = s => { const m = String(s).match(/(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)/); return m ? new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime() : null; };
  if (i0[0x8769]) { const ex = ifd(val(i0[0x8769])); const d = ex[0x9003] || ex[0x9004]; if (d) r.time = dt(val(d)); }
  if (!r.time && i0[0x132]) r.time = dt(val(i0[0x132]));
  if (i0[0x8825]) {
    const g = ifd(val(i0[0x8825]));
    if (g[2] && g[4]) {
      const dms = a => a[0] + (a[1] || 0) / 60 + (a[2] || 0) / 3600;
      let lat = dms(val(g[2])), lon = dms(val(g[4]));
      if (g[1] && /^S/i.test(val(g[1]))) lat = -lat;
      if (g[3] && /^W/i.test(val(g[3]))) lon = -lon;
      if (lat || lon) { r.lat = lat; r.lon = lon; }
      if (g[6]) r.alt = val(g[6])[0] * (g[5] && val(g[5]) === 1 ? -1 : 1);
    }
  }
  return r;
}
async function geoPhotoTool() {
  let r;
  if (AND && AND.pickGeoPhoto) {
    const raw = await nativeAsk('pickGeoPhoto'); if (!raw) return;
    r = typeof raw === 'string' ? JSON.parse(raw) : raw;
  } else {
    const f = await pickFile('image/*'); if (!f) return;
    r = readExif(await f.arrayBuffer()); r.img = await fileToURL(f);
  }
  if (r.err || !r.img) { toast('Fotoğraf okunamadı'); return; }
  if (!isFinite(r.lat) || !isFinite(r.lon)) {
    await dialog(`<h3>Bu fotoğrafta konum yok</h3><div class="hint" style="font-size:.9rem">Fotoğraf çekilirken kamerada <b>konum etiketi</b> kapalıymış ya da fotoğraf WhatsApp gibi bir uygulamadan geldiği için konum bilgisi silinmiş.<br><br>İpucu: Kamera ayarlarında "Konum etiketleri"ni aç. Saha fotoğraflarını uygulamanın <b>Saha kaydı</b> düğmesiyle çekersen konum zaten otomatik eklenir.</div><button class="btn" data-r="1" style="margin-top:.8rem;width:100%">Tamam</button>`,
      d => d.querySelector('[data-r]').onclick = () => closeDlg(1));
    return;
  }
  if (!await preSaveCheck({ lat: r.lat, lon: r.lon, acc: 0 })) return;
  const P = { lat: r.lat, lon: r.lon, acc: null, alt: isFinite(r.alt) ? Math.round(r.alt) : null, addr: '' };
  toast('Adres bulunuyor…');
  try { P.addr = await Promise.race([reverse(P.lat, P.lon), new Promise(x => setTimeout(() => x(''), 3500))]) || ''; } catch { }
  const tn = (TYPES[S.lastType] || TYPES.direk).n;
  const fr = await formDlg(`Fotoğraftan nokta${r.time ? ' · ' + fmtDate(r.time) : ''}`, [{ k: '_info', info: `${P.lat.toFixed(6)}, ${P.lon.toFixed(6)}${P.addr ? '<br>' + esc(shortAddr(P.addr)) : ''}` }, ...pointFields({}, `${tn.split(' ')[0]} ${saved.filter(x => x.type === (S.lastType || 'direk')).length + 1}`)], 'Kaydet');
  if (!fr) return;
  const s = newSaved(P, fr);
  try {
    const blob = await (await fetch(r.img)).blob();
    const url = await stampPhoto(blob, s, r.time), id = 'ph_' + uid();
    await IDB.put(id, url); s.photos.push(id); saveSaved();
  } catch { toast('Fotoğraf eklenemedi'); }
  renderPts(); MAP.render(); savedSheet(s); toast('Fotoğraftan nokta oluşturuldu');
}

/* ---------- Fotoğraf damgası için küçük harita ---------- */
async function miniMap(lat, lon) {
  const z = 17, n = 2 ** z, sn = Math.sin(lat * Math.PI / 180);
  const px = (lon + 180) / 360 * n * 256, py = (0.5 - Math.log((1 + sn) / (1 - sn)) / (4 * Math.PI)) * n * 256;
  const x0 = px - 128, y0 = py - 128, tx0 = Math.floor(x0 / 256), ty0 = Math.floor(y0 / 256);
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#e5e7eb'; g.fillRect(0, 0, 256, 256);
  const jobs = [];
  for (let tx = tx0; tx <= tx0 + 1; tx++) for (let ty = ty0; ty <= ty0 + 1; ty++) jobs.push(new Promise(res => {
    const im = new Image(); im.crossOrigin = 'anonymous';
    const tm = setTimeout(() => res(false), 5000);
    im.onload = () => { clearTimeout(tm); try { g.drawImage(im, tx * 256 - x0, ty * 256 - y0); res(true); } catch { res(false); } };
    im.onerror = () => { clearTimeout(tm); res(false); };
    im.src = MAP.tileUrl(z, ((tx % n) + n) % n, ty);
  }));
  if (!(await Promise.all(jobs)).some(Boolean)) return null;
  g.beginPath(); g.arc(128, 128, 11, 0, Math.PI * 2); g.fillStyle = 'rgba(225,29,72,.25)'; g.fill();
  g.beginPath(); g.arc(128, 128, 6, 0, Math.PI * 2); g.fillStyle = '#e11d48'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#fff'; g.stroke();
  try { c.toDataURL(); } catch { return null; } // karo izinsizse damgayı bozmasın
  return c;
}

/* ---------- Ekip paketi ---------- */
async function buildPack(list, withPhotos, withShapes) {
  const photos = {};
  if (withPhotos) for (const s of list) for (const id of (s.photos || [])) { try { const u = await IDB.get(id); if (u) photos[id] = u; } catch { } }
  const pts = list.map(s => withPhotos ? s : Object.assign({}, s, { photos: [] }));
  return JSON.stringify({ app: 'koordinat', kind: 'pack', v: 1, from: S.userName || '', ts: Date.now(), saved: pts, photos, shapes: withShapes ? shapes : [], jobs: jobs.filter(j => list.some(s => (s.ops || []).some(o => o.job === j.id))) });
}
function packSheet(list, label) {
  const L = list || filteredSaved(), nPh = L.reduce((a, s) => a + (s.photos || []).length, 0);
  const flt = [ptType ? tInfo({ type: ptType }).n : '', ptProj ? '📁 ' + ptProj : '', ptStat ? { open: 'açık arızalar', week: 'bu hafta onarılan', none: 'durumsuz' }[ptStat] || STATUS[ptStat].n : ''].filter(Boolean).join(' · ');
  openSheet('Ekip paketi', `<div class="card"><h2>Gönder</h2>
      <div class="big" style="font-size:1.6rem">${L.length} nokta</div>
      <div class="hint" style="margin-top:.1rem">${label ? esc(label) : flt ? 'Filtre: ' + esc(flt) : 'Tüm kayıtlı noktalar'} · ${nPh} fotoğraf · durum geçmişiyle birlikte</div>
      <div class="sw" id="pkPh"><div class="tx"><div>Fotoğrafları ekle</div><div class="t2">Kapatırsan dosya çok küçülür</div></div><div class="tog on"></div></div>
      <div class="sw" id="pkSh" style="${shapes.length ? '' : 'display:none'}"><div class="tx"><div>Kayıtlı hat ve alanları ekle (${shapes.length})</div></div><div class="tog"></div></div>
      <button class="btn wa" id="pkGo" style="margin-top:.6rem">${ICON.wa} Paketi gönder</button>
      <div class="hint">Farklı noktalar göndermek için önce Noktalar sekmesinde tip, proje veya durum filtresi seç.</div></div>
    <div class="card"><h2>Gelen paketi aç</h2>
      <div class="hint" style="margin-top:0">WhatsApp'ta gelen dosyaya dokun, <b>OEDAŞ ile aç</b>'ı seç. Ya da dosyayı buradan seç. Yeni noktalar eklenir; aynı noktada durum değişmişse güncellenir, fotoğraflar birleştirilir.</div>
      <button class="btn soft" id="pkIn" style="margin-top:.5rem">Paket dosyası seç</button></div>`, b => {
    let ph = true, sh = false;
    b.querySelector('#pkPh').onclick = e => { ph = !ph; e.currentTarget.querySelector('.tog').classList.toggle('on', ph); };
    b.querySelector('#pkSh').onclick = e => { sh = !sh; e.currentTarget.querySelector('.tog').classList.toggle('on', sh); };
    b.querySelector('#pkGo').onclick = async () => {
      if (!L.length) { toast('Gönderilecek nokta yok'); return; }
      toast('Paket hazırlanıyor…');
      const who = (S.userName || 'ekip').split(' ')[0].replace(/[^\wçğıöşüÇĞİÖŞÜ-]+/g, '');
      saveFile(`oedas-paket-${who}-${stamp()}-${L.length}nokta.json`, 'application/json', await buildPack(L, ph, sh));
    };
    b.querySelector('#pkIn').onclick = () => $('#impFile').click();
  });
}
// Sessiz birleştirme: ekranı değiştirmez, sayıları döner. Ekip paketi ve senkron ortak kullanır.
async function mergePack(j) {
  let added = 0, upd = 0;
  if (Array.isArray(j.jobs)) mergeJobs(j.jobs);
  for (const p of (j.saved || [])) {
    if (!isFinite(p.lat) || !isFinite(p.lon)) continue;
    const ex = saved.find(s => s.id && s.id === p.id) || findSaved(p.lat, p.lon);
    const phs = (p.photos || []).filter(id => j.photos && j.photos[id]);
    if (p.ops) p.ops = p.ops.map(o => Object.assign({}, o, { before: (o.before || []).filter(id => phs.includes(id)), after: (o.after || []).filter(id => phs.includes(id)) }));
    for (const id of phs) { try { await IDB.put(id, j.photos[id]); } catch { } }
    if (!ex) {
      saved.push(Object.assign({}, p, { id: p.id || uid(), photos: phs }));
      added++; continue;
    }
    let ch = false;
    if ((p.statusTs || 0) > (ex.statusTs || 0)) {
      ex.status = p.status || null; ex.statusTs = p.statusTs;
      const log = [...(ex.statusLog || []), ...(p.statusLog || [])], seen = new Set();
      ex.statusLog = log.filter(l => { const k = l.ts + '|' + l.st; if (seen.has(k)) return false; seen.add(k); return true; }).sort((a, b) => a.ts - b.ts);
      ch = true;
    }
    const newPh = phs.filter(id => !(ex.photos || []).includes(id));
    if (newPh.length) { ex.photos = [...(ex.photos || []), ...newPh]; ch = true; }
    for (const k of ['note', 'serial', 'addr', 'project']) if (!ex[k] && p[k]) { ex[k] = p[k]; ch = true; }
    if (mergeOps(ex, p)) ch = true;
    const na = (p.afterPh || []).filter(id => phs.includes(id) && !(ex.afterPh || []).includes(id));
    if (na.length) { ex.afterPh = [...(ex.afterPh || []), ...na]; ch = true; }
    if (p.period && !ex.period) { ex.period = p.period; ch = true; }
    if ((p.lastCheck || 0) > (ex.lastCheck || 0)) { ex.lastCheck = p.lastCheck; ex.checkLog = [...new Set([...(ex.checkLog || []), ...(p.checkLog || [])])].sort((a, b) => a - b); ch = true; }
    if (ch) upd++;
  }
  let nsh = 0;
  if (Array.isArray(j.shapes)) j.shapes.forEach(sh => { if (!shapes.some(x => x.id === sh.id)) { shapes.push(sh); nsh++; } });
  if (nsh) saveShapes();
  saveSaved(); renderPts(); MAP.render();
  return { added, upd, nsh };
}
async function importPack(j) {
  const { added, upd, nsh } = await mergePack(j);
  go('noktalar');
  const who = j.from ? ` · gönderen: ${j.from}` : '';
  dialog(`<h3>Ekip paketi alındı</h3><div class="kv"><span>Yeni nokta</span><span>${added}</span></div><div class="kv"><span>Güncellenen</span><span>${upd}</span></div>${nsh ? `<div class="kv"><span>Hat / alan</span><span>${nsh}</span></div>` : ''}<div class="hint">${esc(fmtDate(j.ts || Date.now()) + who)}</div><button class="btn" data-r="1" style="margin-top:.8rem;width:100%">Tamam</button>`,
    d => d.querySelector('[data-r]').onclick = () => closeDlg(1));
}
window.openFile = name => {
  const f = () => { const t = AND && AND.takeFile ? AND.takeFile() : ''; if (t) importText(t, name || 'dosya.json'); };
  if (splashDone) f(); else afterSplash.push(f);
};

/* ---------- Gün sonu raporu ---------- */
const dayKey = ts => { const d = new Date(ts); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
function dayData(dstr) {
  const [y, m, d] = dstr.split('-').map(Number), t0 = new Date(y, m - 1, d).getTime(), t1 = new Date(y, m - 1, d + 1).getTime();
  const inD = ts => ts >= t0 && ts < t1;
  const newPts = saved.filter(s => inD(s.ts)).sort((a, b) => a.ts - b.ts);
  const changes = [];
  saved.forEach(s => (s.statusLog || []).forEach((l, i, a) => { if (inD(l.ts)) changes.push({ s, st: l.st, prev: i ? a[i - 1].st : null, ts: l.ts }); }));
  changes.sort((a, b) => a.ts - b.ts);
  const tr = tours.filter(t => inD(t.t0)).sort((a, b) => a.t0 - b.t0);
  const trCounts = {}; tr.forEach(t => Object.entries(t.counts || {}).forEach(([k, v]) => trCounts[k] = (trCounts[k] || 0) + v));
  const lastSt = new Map(); changes.forEach(c => lastSt.set(c.s, c.st));
  const by = st => [...lastSt].filter(([, v]) => v === st).map(([s]) => s);
  return { t0, t1, label: new Date(t0).toLocaleDateString('tr-TR', { day: '2-digit', month: 'long', year: 'numeric', weekday: 'long' }), newPts, changes, tr, trCounts,
    repaired: by('onarildi'), toTeam: by('ekip'), reported: by('bildirildi'), open: saved.filter(isOpen), km: tr.reduce((a, t) => a + (t.dist || 0), 0), marks: tr.reduce((a, t) => a + (t.n || 0), 0) };
}
function typeCount(list) { const c = {}; list.forEach(s => { const n = tInfo(s).n; c[n] = (c[n] || 0) + 1; }); return Object.entries(c).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', '); }
function dayText(D) {
  const L = [`📋 *Gün sonu raporu*`, `📅 ${D.label}`];
  if (S.userName) L.push(`👤 ${S.userName}`);
  L.push('');
  L.push(`• Yeni kayıt: ${D.newPts.length}${D.newPts.length ? ' (' + typeCount(D.newPts) + ')' : ''}`);
  if (D.repaired.length) L.push(`• 🟢 Onarılan: ${D.repaired.length}`);
  if (D.toTeam.length) L.push(`• 🟠 Ekibe verilen: ${D.toTeam.length}`);
  if (D.reported.length) L.push(`• 🔴 Bildirilen: ${D.reported.length}`);
  if (D.tr.length) L.push(`• 🚗 Tur: ${D.tr.length} tur · ${fmtKm(D.km)} · ${D.marks} işaret${Object.keys(D.trCounts).length ? ' (' + Object.entries(D.trCounts).map(([k, v]) => `${k} ${v}`).join(', ') + ')' : ''}`);
  L.push(`• Bekleyen açık arıza (toplam): ${D.open.length}`);
  const lst = (t, arr) => { if (!arr.length) return; L.push('', t); arr.slice(0, 25).forEach(s => L.push(`  - ${s.name}${s.addr ? ' – ' + shortAddr(s.addr).split(',')[0] : ''}`)); if (arr.length > 25) L.push(`  … ve ${arr.length - 25} tane daha`); };
  lst('🟢 Onarılanlar:', D.repaired); lst('🟠 Ekibe verilenler:', D.toTeam); lst('🆕 Yeni kayıtlar:', D.newPts);
  L.push('', `_${APP.name}_`);
  return L.join('\n');
}
function dayHtml(D) {
  const st = s => s.status ? `<span class="st" style="background:${STATUS[s.status].c}">${STATUS[s.status].n}</span>` : '';
  const tbl = (head, rows) => rows.length ? `<table><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr>${rows.join('')}</table>` : '<div class="none">Kayıt yok</div>';
  const card = (n, t, c) => `<div class="c"><b style="color:${c}">${n}</b><span>${t}</span></div>`;
  return `<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><title>Gün sonu raporu ${dayKey(D.t0)}</title><style>
    @page{size:A4;margin:13mm 12mm}body{font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#0f172a;font-size:10pt;margin:0}
    header{display:flex;align-items:center;gap:12px;border-bottom:3px solid #1e3a5f;padding-bottom:9px;margin-bottom:12px}header svg{width:50px;height:50px}
    h1{margin:0;font-size:17pt;color:#1e3a5f}.s{color:#475569;font-size:9.5pt;margin-top:2px}
    .cards{display:grid;grid-template-columns:repeat(5,1fr);gap:7px;margin-bottom:12px}.c{border:1px solid #cbd5e1;border-radius:8px;padding:7px;text-align:center}.c b{display:block;font-size:17pt}.c span{font-size:8.5pt;color:#475569}
    h2{font-size:11.5pt;color:#1e3a5f;margin:14px 0 5px;border-bottom:1px solid #e2e8f0;padding-bottom:3px}
    table{width:100%;border-collapse:collapse;font-size:9pt}th{text-align:left;background:#f1f5f9;color:#334155;padding:4px 5px}td{padding:4px 5px;border-bottom:1px solid #e2e8f0;vertical-align:top}
    .st{color:#fff;border-radius:99px;padding:1px 7px;font-size:8pt;font-weight:700;white-space:nowrap}.none{color:#94a3b8;font-size:9pt}
    footer{margin-top:16px;border-top:1px solid #cbd5e1;padding-top:6px;color:#64748b;font-size:8.5pt;display:flex;justify-content:space-between}
  </style></head><body>
  <header><svg viewBox="0 0 120 120">${EMBLEM}</svg><div><h1>Gün Sonu Raporu</h1><div class="s">${esc(D.label)}${S.userName ? ' · ' + esc(S.userName) : ''}</div></div></header>
  <div class="cards">${card(D.newPts.length, 'Yeni kayıt', '#1e3a5f')}${card(D.repaired.length, 'Onarılan', '#16a34a')}${card(D.toTeam.length, 'Ekibe verilen', '#d97706')}${card(D.tr.length ? fmtKm(D.km) : '0', 'Tur mesafesi', '#7c3aed')}${card(D.open.length, 'Açık arıza (toplam)', '#dc2626')}</div>
  <h2>Durum değişiklikleri (${D.changes.length})</h2>
  ${tbl(['Saat', 'Nokta', 'Değişiklik', 'Adres'], D.changes.map(c => `<tr><td>${new Date(c.ts).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}</td><td><b>${esc(c.s.name)}</b><br>${esc(tInfo(c.s).n)}</td><td>${c.prev ? esc(STATUS[c.prev] ? STATUS[c.prev].n : '') + ' → ' : ''}${c.st ? `<span class="st" style="background:${STATUS[c.st].c}">${STATUS[c.st].n}</span>` : 'Durum kaldırıldı'}</td><td>${esc(shortAddr(c.s.addr))}</td></tr>`))}
  <h2>Yeni kayıtlar (${D.newPts.length})</h2>
  ${tbl(['Saat', 'Nokta', 'Tip', 'Durum', 'Konum / adres'], D.newPts.map(s => `<tr><td>${new Date(s.ts).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}</td><td><b>${esc(s.name)}</b>${s.serial ? '<br>No: ' + esc(s.serial) : ''}${s.note ? '<br><span style="color:#475569">' + esc(s.note) + '</span>' : ''}</td><td>${esc(tInfo(s).n)}</td><td>${st(s)}</td><td>${s.lat.toFixed(6)}, ${s.lon.toFixed(6)}<br>${esc(shortAddr(s.addr))}</td></tr>`))}
  <h2>Güzergah turları (${D.tr.length})</h2>
  ${tbl(['Tur', 'Saat', 'Mesafe', 'İşaretler'], D.tr.map(t => `<tr><td><b>${esc(t.name)}</b></td><td>${new Date(t.t0).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })} – ${new Date(t.t1).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}</td><td>${fmtKm(t.dist || 0)}</td><td>${Object.entries(t.counts || {}).map(([k, v]) => `${esc(k)}: ${v}`).join('<br>') || '—'}</td></tr>`))}
  <h2>Bekleyen açık arızalar (${D.open.length})</h2>
  ${tbl(['Nokta', 'Durum', 'Bekleme', 'Adres'], D.open.slice().sort((a, b) => (a.statusTs || a.ts) - (b.statusTs || b.ts)).map(s => `<tr><td><b>${esc(s.name)}</b></td><td>${st(s)}</td><td>${Math.max(0, Math.floor((D.t1 - (s.statusTs || s.ts)) / 864e5))} gün</td><td>${esc(shortAddr(s.addr)) || s.lat.toFixed(5) + ', ' + s.lon.toFixed(5)}</td></tr>`))}
  <footer><span>${APP.name} ${APP.ver} ile hazırlanmıştır · ${fmtDate(Date.now())}</span><span>Geliştiren: ${APP.dev}</span></footer></body></html>`;
}
function dayCsv(D) {
  const q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"', R = [];
  R.push(['Gün sonu raporu', D.label, S.userName || ''].map(q).join(';'), '');
  R.push(['Bölüm', 'Saat', 'Nokta', 'Tip', 'Durum', 'Önceki durum', 'Seri no', 'Enlem', 'Boylam', 'Adres', 'Not'].map(q).join(';'));
  const hm = ts => new Date(ts).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
  D.changes.forEach(c => R.push(['Durum değişikliği', hm(c.ts), c.s.name, tInfo(c.s).n, c.st ? STATUS[c.st].n : 'kaldırıldı', c.prev && STATUS[c.prev] ? STATUS[c.prev].n : '', c.s.serial, c.s.lat.toFixed(6), c.s.lon.toFixed(6), c.s.addr, c.s.note].map(q).join(';')));
  D.newPts.forEach(s => R.push(['Yeni kayıt', hm(s.ts), s.name, tInfo(s).n, s.status ? STATUS[s.status].n : '', '', s.serial, s.lat.toFixed(6), s.lon.toFixed(6), s.addr, s.note].map(q).join(';')));
  D.tr.forEach(t => R.push(['Tur', hm(t.t0), t.name, '', '', '', '', '', '', fmtKm(t.dist || 0), Object.entries(t.counts || {}).map(([k, v]) => `${k}: ${v}`).join(', ')].map(q).join(';')));
  D.open.forEach(s => R.push(['Açık arıza', '', s.name, tInfo(s).n, STATUS[s.status].n, '', s.serial, s.lat.toFixed(6), s.lon.toFixed(6), s.addr, s.note].map(q).join(';')));
  return '﻿sep=;\r\n' + R.join('\r\n');
}
function daySheet(dstr) {
  dstr = dstr || dayKey(Date.now());
  const D = dayData(dstr);
  const stat = (n, t, c) => `<div class="stat"><b style="color:${c}">${n}</b><span>${t}</span></div>`;
  openSheet('Gün sonu raporu', `<input type="date" id="dyDate" value="${dstr}" max="${dayKey(Date.now())}" style="margin-bottom:.7rem">
    <div class="stats">${stat(D.newPts.length, 'Yeni kayıt', 'var(--acc)')}${stat(D.repaired.length, 'Onarılan', '#16a34a')}${stat(D.toTeam.length, 'Ekibe verilen', '#d97706')}${stat(D.tr.length ? fmtKm(D.km) : '—', D.tr.length ? `${D.tr.length} tur · ${D.marks} işaret` : 'Tur yok', '#7c3aed')}${stat(D.open.length, 'Açık arıza', '#dc2626')}${stat(D.changes.length, 'Durum değişikliği', 'var(--ink)')}</div>
    <button class="btn wa" id="dyWa" style="margin-top:.7rem">${ICON.wa} WhatsApp'a özet gönder</button>
    <div class="row" style="margin-top:.5rem"><button class="btn sm" id="dyPdf">PDF rapor</button><button class="btn soft sm" id="dyCsv">Excel</button><button class="btn soft sm" id="dyCopy">Kopyala</button></div>
    <div class="card" style="margin-top:.8rem"><h2>Önizleme</h2><pre class="mono" style="white-space:pre-wrap;font-size:.8rem;margin:0">${esc(dayText(D))}</pre></div>`, b => {
    b.querySelector('#dyDate').onchange = e => { if (e.target.value) daySheet(e.target.value); };
    b.querySelector('#dyWa').onclick = () => whatsApp(dayText(D));
    b.querySelector('#dyCopy').onclick = () => copy(dayText(D), 'Rapor kopyalandı');
    b.querySelector('#dyCsv').onclick = () => saveFile(`gun-sonu-${dstr}.csv`, 'text/csv', dayCsv(D));
    b.querySelector('#dyPdf').onclick = () => { const h = dayHtml(D); if (AND && AND.printHtml) AND.printHtml(`gun-sonu-${dstr}`, h); else saveFile(`gun-sonu-${dstr}.html`, 'text/html', h); };
  });
}

/* ---------- İş rotası (gidilecek noktaları en kısa sıraya diz) ---------- */
let ROUTE = store.get('route', null);
const saveRoute = () => store.set('route', ROUTE);
function routeOrder(start, pts) {
  const D = (a, b) => GEO.distance([a.lat, a.lon], [b.lat, b.lon]);
  const left = pts.slice(), out = [start];
  while (left.length) { const c = out[out.length - 1]; let bi = 0, bd = Infinity; left.forEach((p, i) => { const d = D(c, p); if (d < bd) { bd = d; bi = i; } }); out.push(left.splice(bi, 1)[0]); }
  let better = true, it = 0;
  while (better && it++ < 60) {
    better = false;
    for (let i = 1; i < out.length - 1; i++) for (let k = i + 1; k < out.length; k++) {
      const a = out[i - 1], b = out[i], c = out[k], d = out[k + 1];
      const delta = D(a, c) + (d ? D(b, d) : 0) - D(a, b) - (d ? D(c, d) : 0);
      if (delta < -0.5) { out.splice(i, k - i + 1, ...out.slice(i, k + 1).reverse()); better = true; }
    }
  }
  return out.slice(1);
}
function routeStops() { return ROUTE ? ROUTE.ids.map(id => saved.find(s => s.id === id)).filter(Boolean) : []; }
function routeSheet() {
  const stops = routeStops();
  if (!stops.length) { routePick(); return; }
  const done = new Set(ROUTE.done || []), rest = stops.filter(s => !done.has(s.id));
  let cum = 0, prev = ROUTE.start;
  const rows = stops.map((s, i) => {
    const d = prev ? GEO.distance([prev.lat, prev.lon], [s.lat, s.lon]) : 0; cum += d; prev = s;
    const ok = done.has(s.id);
    return `<div class="it" data-i="${i}" style="${ok ? 'opacity:.5' : ''}"><div class="ic" style="background:${ok ? '#16a34a' : tInfo(s).c};color:#fff;font-weight:800">${ok ? '✓' : i + 1}</div><div class="tx"><div class="t1">${esc(s.name)}</div><div class="t2">${esc([s.status ? STATUS[s.status].e + ' ' + STATUS[s.status].n : '', shortAddr(s.addr)].filter(Boolean).join(' · ') || s.lat.toFixed(5) + ', ' + s.lon.toFixed(5))}</div></div><div class="rt">+${GEO.fmtDist(d)}<br><button class="btn soft sm" data-go="${i}" style="padding:.25rem .6rem;margin-top:.2rem">${ok ? 'Geri al' : 'Git'}</button></div></div>`;
  }).join('');
  openSheet('İş rotası', `<div class="hint" style="margin-top:0">${stops.length} durak · ${rest.length} kaldı · toplam ≈ ${GEO.fmtDist(cum)} (kuş uçuşu) · ${fmtDate(ROUTE.ts)}</div>
    <div class="row" style="margin:.5rem 0"><button class="btn sm" id="rtGm">${ICON.nav} Google Maps'te başlat</button><button class="btn soft sm" id="rtMap">${ICON.map} Haritada</button></div>
    <div class="card list">${rows}</div>
    <div class="row"><button class="btn ghost sm" id="rtNew">Yeni rota</button><button class="btn ghost sm" id="rtWa">${ICON.wa} Ekibe gönder</button><button class="btn danger sm" id="rtDel">${ICON.trash}</button></div>
    <div class="hint">Durağa vardığında <b>Git</b> yerine noktaya dokunup işini yap; listeye dönüp yeşil tik için soldaki numaraya dokun.</div>`, b => {
    b.querySelectorAll('[data-i]').forEach(it => {
      const s = stops[+it.dataset.i];
      it.querySelector('.ic').onclick = e => { e.stopPropagation(); routeDone(s.id); };
      it.querySelector('[data-go]').onclick = e => { e.stopPropagation(); if (done.has(s.id)) routeDone(s.id); else navSheet({ lat: s.lat, lon: s.lon, addr: s.addr }); };
      it.onclick = () => savedSheet(s);
    });
    b.querySelector('#rtGm').onclick = () => {
      if (!rest.length) { toast('Tüm duraklar tamamlandı 👏'); return; }
      const R = rest.slice(0, 10), ll = s => `${s.lat.toFixed(6)},${s.lon.toFixed(6)}`;
      const u = `https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=${ll(R[R.length - 1])}${R.length > 1 ? '&waypoints=' + R.slice(0, -1).map(ll).join('%7C') : ''}`;
      if (rest.length > 10) toast(`İlk 10 durak açıldı; bitince kalan ${rest.length - 10} durak için tekrar dokun`);
      openExt(u);
    };
    b.querySelector('#rtMap').onclick = () => { routeOnMap(); closeSheet(); };
    b.querySelector('#rtNew').onclick = routePick;
    b.querySelector('#rtWa').onclick = () => whatsApp(['🗺 *İş rotası*' + (S.userName ? ' – ' + S.userName : ''), ...stops.map((s, i) => `${i + 1}) ${s.name}${s.addr ? ' – ' + shortAddr(s.addr).split(',')[0] : ''}\n    ${gmLink(s.lat, s.lon)}`), '', `_${APP.name}_`].join('\n'));
    b.querySelector('#rtDel').onclick = async () => { if (await confirmDlg('Rota silinsin mi? (Noktalar silinmez)', 'Sil', true)) { ROUTE = null; saveRoute(); closeSheet(); toast('Rota silindi'); } };
  });
}
function routeDone(id) {
  ROUTE.done = ROUTE.done || [];
  ROUTE.done = ROUTE.done.includes(id) ? ROUTE.done.filter(x => x !== id) : [...ROUTE.done, id];
  saveRoute(); vibrate(30); routeSheet();
}
function routeOnMap() {
  const stops = routeStops(), done = new Set(ROUTE.done || []);
  const path = [ROUTE.start, ...stops].filter(Boolean).map(s => [s.lat, s.lon]);
  go('harita'); setTimeout(() => MAP.showTour(path, stops.map((s, i) => ({ lat: s.lat, lon: s.lon, n: i + 1, c: done.has(s.id) ? '#16a34a' : '#1e3a5f' }))), 80);
}
function routePick(mode) {
  mode = mode || (saved.some(isOpen) ? 'open' : 'filter');
  const src = mode === 'open' ? saved.filter(isOpen) : mode === 'filter' ? filteredSaved() : saved;
  const near = me ? src.slice().sort((a, b) => GEO.distance([me.lat, me.lon], [a.lat, a.lon]) - GEO.distance([me.lat, me.lon], [b.lat, b.lon])) : src;
  const pre = new Set(ROUTE && ROUTE.ids ? [] : []);
  openSheet('İş rotası oluştur', `<div class="chips" id="rpSrc">${[['open', `🔴 Açık arızalar (${saved.filter(isOpen).length})`], ['filter', `Noktalar filtresi (${filteredSaved().length})`], ['all', `Tümü (${saved.length})`]].map(([k, t]) => `<button data-k="${k}" class="${k === mode ? 'on' : ''}">${t}</button>`).join('')}</div>
    <div class="row" style="margin-bottom:.5rem"><button class="btn ghost sm" id="rpAll">Tümünü seç</button><button class="btn ghost sm" id="rpNone">Hiçbiri</button></div>
    <div class="card list" id="rpList">${near.length ? near.map(s => `<label class="it" style="cursor:pointer"><input type="checkbox" value="${esc(s.id)}" ${near.length <= 25 || pre.has(s.id) ? 'checked' : ''} style="width:1.3rem;height:1.3rem;flex:none"><div class="tx"><div class="t1">${esc(s.name)}</div><div class="t2">${esc([s.status ? STATUS[s.status].e + ' ' + STATUS[s.status].n : tInfo(s).n, shortAddr(s.addr)].filter(Boolean).join(' · '))}</div></div><div class="rt">${me ? GEO.fmtDist(GEO.distance([me.lat, me.lon], [s.lat, s.lon])) : ''}</div></label>`).join('') : '<div class="empty">Bu listede nokta yok</div>'}</div>
    <button class="btn" id="rpGo">Rotayı hesapla</button>
    <div class="hint">Başlangıç: bulunduğun konum. Seçilen noktalar en kısa sıraya dizilir.</div>`, b => {
    b.querySelectorAll('#rpSrc button').forEach(x => x.onclick = () => routePick(x.dataset.k));
    b.querySelector('#rpAll').onclick = () => b.querySelectorAll('#rpList input').forEach(i => i.checked = true);
    b.querySelector('#rpNone').onclick = () => b.querySelectorAll('#rpList input').forEach(i => i.checked = false);
    b.querySelector('#rpGo').onclick = async () => {
      const ids = [...b.querySelectorAll('#rpList input:checked')].map(i => i.value);
      if (ids.length < 1) { toast('En az 1 nokta seç'); return; }
      const pts = ids.map(id => saved.find(s => s.id === id)).filter(Boolean);
      toast('Konum alınıyor…');
      let start = null; try { const f = me && Date.now() - me.ts < 120000 ? me : await getFix(60000); start = { lat: f.lat, lon: f.lon }; } catch { }
      const order = start ? routeOrder(start, pts) : (pts.length > 1 ? [pts[0], ...routeOrder(pts[0], pts.slice(1))] : pts);
      ROUTE = { ids: order.map(s => s.id), done: [], start, ts: Date.now() }; saveRoute();
      toast(`${order.length} duraklı rota hazır`); routeSheet();
    };
  });
}

/* ---------- İstatistik ---------- */
function fmtSpan(ms) { const h = ms / 36e5; return h < 1 ? Math.max(1, Math.round(ms / 6e4)) + ' dk' : h < 48 ? h.toFixed(1).replace('.', ',') + ' saat' : (h / 24).toFixed(1).replace('.', ',') + ' gün'; }
function statsSheet(per) {
  per = per || 'month';
  const now = Date.now(), t0 = per === 'week' ? now - 7 * 864e5 : per === 'month' ? now - 30 * 864e5 : 0;
  const inP = ts => ts >= t0;
  const newP = saved.filter(s => inP(s.ts));
  const rep = saved.filter(s => s.status === 'onarildi' && inP(s.statusTs || 0));
  const durs = rep.map(s => { const st = (s.statusLog || []).find(l => l.st === 'bildirildi' || l.st === 'ekip'); return (s.statusTs || 0) - (st ? st.ts : s.ts); }).filter(x => x > 0);
  const avg = durs.length ? durs.reduce((a, b) => a + b, 0) / durs.length : 0;
  const trs = tours.filter(t => inP(t.t0)), km = trs.reduce((a, t) => a + (t.dist || 0), 0), mk = trs.reduce((a, t) => a + (t.n || 0), 0);
  const trC = {}; trs.forEach(t => Object.entries(t.counts || {}).forEach(([k, v]) => trC[k] = (trC[k] || 0) + v));
  const tc = {}; newP.forEach(s => { const k = s.type || 'diger'; tc[k] = (tc[k] || 0) + 1; });
  const streets = {}; saved.filter(s => s.status || s.type === 'ariza').filter(s => inP(s.statusTs || s.ts)).forEach(s => { const k = (shortAddr(s.addr).split(',')[0] || '').trim() || 'Adres yok'; streets[k] = (streets[k] || 0) + 1; });
  const days = []; for (let i = 13; i >= 0; i--) { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - i); days.push(d.getTime()); }
  const dayN = days.map(d0 => ({ d: d0, p: saved.filter(s => s.ts >= d0 && s.ts < d0 + 864e5).length, m: tours.filter(t => t.t0 >= d0 && t.t0 < d0 + 864e5).reduce((a, t) => a + (t.n || 0), 0), r: saved.filter(s => (s.statusLog || []).some(l => l.st === 'onarildi' && l.ts >= d0 && l.ts < d0 + 864e5)).length }));
  const dmax = Math.max(1, ...dayN.map(x => x.p + x.m + x.r));
  const bars = (obj, color) => { const e = Object.entries(obj).sort((a, b) => b[1] - a[1]).slice(0, 8), mx = Math.max(1, ...e.map(x => x[1])); return e.length ? e.map(([k, v]) => `<div class="bar"><span class="bl">${esc(k)}</span><span class="bt"><i style="width:${Math.max(4, v / mx * 100)}%;background:${typeof color === 'function' ? color(k) : color}"></i></span><b>${v}</b></div>`).join('') : '<div class="hint">Veri yok</div>'; };
  const stat = (n, t, c) => `<div class="stat"><b style="color:${c}">${n}</b><span>${t}</span></div>`;
  openSheet('İstatistik', `<div class="seg" id="stPer" style="margin-bottom:.7rem"><button data-v="week">7 gün</button><button data-v="month">30 gün</button><button data-v="all">Tümü</button></div>
    <div class="stats">${stat(newP.length, 'Yeni kayıt', 'var(--acc)')}${stat(saved.filter(isOpen).length, 'Açık arıza (şu an)', '#dc2626')}${stat(rep.length, 'Onarılan', '#16a34a')}${stat(durs.length ? fmtSpan(avg) : '—', 'Ort. onarım süresi', '#d97706')}${stat(trs.length ? fmtKm(km) : '—', `${trs.length} tur`, '#7c3aed')}${stat(mk, 'Tur işareti', '#0891b2')}</div>
    <div class="card"><h2>Son 14 gün</h2><div class="days">${dayN.map(x => `<div class="dc" title="${new Date(x.d).toLocaleDateString('tr-TR')}"><div class="dcol">${x.r ? `<i style="height:${x.r / dmax * 100}%;background:#16a34a"></i>` : ''}${x.m ? `<i style="height:${x.m / dmax * 100}%;background:#0891b2"></i>` : ''}${x.p ? `<i style="height:${x.p / dmax * 100}%;background:var(--acc)"></i>` : ''}</div><span>${new Date(x.d).getDate()}</span></div>`).join('')}</div>
      <div class="hint" style="display:flex;gap:.8rem;flex-wrap:wrap"><span><i class="lg" style="background:var(--acc)"></i>Kayıt</span><span><i class="lg" style="background:#0891b2"></i>Tur işareti</span><span><i class="lg" style="background:#16a34a"></i>Onarılan</span></div></div>
    <div class="card"><h2>Yeni kayıt tipleri</h2>${bars(Object.fromEntries(Object.entries(tc).map(([k, v]) => [TYPES[k] ? TYPES[k].n : k, v])), k => (Object.values(TYPES).find(t => t.n === k) || TYPES.diger).c)}</div>
    <div class="card"><h2>Turda en çok işaretlenen</h2>${bars(trC, '#0891b2')}</div>
    <div class="card"><h2>Arızanın yoğun olduğu yerler</h2>${bars(streets, '#dc2626')}</div>`, b => {
    b.querySelectorAll('#stPer button').forEach(x => { x.classList.toggle('on', x.dataset.v === per); x.onclick = () => statsSheet(x.dataset.v); });
  });
}

/* ---------- Çevrimdışı harita ---------- */
const fmtMB = n => n > 1048576 * 1024 ? (n / 1073741824).toFixed(2).replace('.', ',') + ' GB' : (n / 1048576).toFixed(1).replace('.', ',') + ' MB';
const PREFETCH_OK = { sat: 'Uydu', hyb: 'Uydu + yer adları' };
const MAX_TILES = 6000;
function tileJobs(lay, v, zMax) {
  const urls = [], zMin = Math.max(10, Math.min(Math.floor(v.z), zMax));
  const t = (lat, lon, z) => { const n = 2 ** z, s = Math.sin(lat * Math.PI / 180); return [Math.floor((lon + 180) / 360 * n), Math.floor((0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n)]; };
  for (let z = zMin; z <= zMax; z++) {
    const a = t(v.n, v.w, z), b = t(v.s, v.e, z);
    const cnt = (b[0] - a[0] + 1) * (b[1] - a[1] + 1) * MAP.layerUrls(lay).length;
    if (urls.length + cnt > MAX_TILES * 1.5) return { urls, over: true, zMin };
    for (let x = a[0]; x <= b[0]; x++) for (let y = a[1]; y <= b[1]; y++) MAP.layerUrls(lay).forEach(f => urls.push(f(z, x, y)));
  }
  return { urls, over: urls.length > MAX_TILES, zMin };
}
let pfTimer = null;
function offlineSheet() {
  const has = !!(AND && AND.tilesInfo);
  const info = has ? JSON.parse(AND.tilesInfo() || '{}') : { n: 0, bytes: 0 };
  const v = MAP.view(), cur = MAP.layerKey();
  let lay = PREFETCH_OK[cur] ? cur : 'sat';
  const opts = Object.entries(PREFETCH_OK).filter(([k]) => k !== 'carto' || S.cartoKey);
  openSheet('Çevrimdışı harita', `<div class="card"><h2>Telefondaki harita</h2>
      <div class="big" style="font-size:1.5rem">${fmtMB(info.bytes || 0)}</div><div class="hint" style="margin-top:.1rem">${(info.n || 0).toLocaleString('tr-TR')} karo · en fazla 600 MB tutulur, eskiler kendiliğinden silinir</div>
      <div class="sw" id="ofAuto"><div class="tx"><div>Gezdiğim yerleri sakla</div><div class="t2">Haritada baktığın her yer telefona kaydedilir; çekmeyen yerde de açılır</div></div><div class="tog ${S.tileAuto !== false ? 'on' : ''}"></div></div>
      <button class="btn ghost sm" id="ofClr" style="margin-top:.4rem">Kayıtlı haritayı sil</button></div>
    <div class="card"><h2>Bölge indir</h2>
      <div class="hint" style="margin-top:0">Haritada şu an ekranda görünen alan indirilir${MAP.ready() ? '' : ' (önce Harita sekmesinde alanı ekrana getir)'}. Merkez: ${v.lat.toFixed(4)}, ${v.lon.toFixed(4)} · yakınlık ${v.z.toFixed(1)}</div>
      <div class="row" style="margin-top:.5rem"><div><label class="lbl">Katman</label><select id="ofLay" class="sm">${opts.map(([k, t]) => `<option value="${k}" ${k === lay ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
      <div style="flex:.7"><label class="lbl">En yüksek detay</label><select id="ofZ" class="sm"><option value="16">Orta (16)</option><option value="17" selected>Yüksek (17)</option><option value="18">Çok yüksek (18)</option></select></div></div>
      <div id="ofEst" class="hint"></div>
      <div id="ofProg" style="display:none;margin:.5rem 0"><div class="prog"><i></i></div><div class="hint" id="ofPt"></div></div>
      <div class="row" style="margin-top:.4rem"><button class="btn" id="ofGo">İndir</button><button class="btn ghost" id="ofMap" style="flex:.6">Alanı seç</button></div>
      <div class="hint">OpenStreetMap ve Topoğrafik katmanlar gönüllü sunuculardan geldiği için toplu indirilmez; bunlarda gezdiğin yerler otomatik saklanır.</div></div>`, b => {
    const est = () => {
      lay = b.querySelector('#ofLay').value; const J = tileJobs(lay, v, +b.querySelector('#ofZ').value);
      b.querySelector('#ofEst').innerHTML = J.over ? `<span class="err">Alan bu detay için çok büyük. Haritada yakınlaş ya da detayı düşür.</span>` : `${J.urls.length.toLocaleString('tr-TR')} karo · yaklaşık ${fmtMB(J.urls.length * (lay === 'carto' ? 18e3 : 22e3))}`;
      b.querySelector('#ofGo').disabled = J.over || !J.urls.length; return J;
    };
    b.querySelector('#ofLay').onchange = b.querySelector('#ofZ').onchange = est; est();
    b.querySelector('#ofAuto').onclick = e => { S.tileAuto = S.tileAuto === false; saveS(); e.currentTarget.querySelector('.tog').classList.toggle('on', S.tileAuto); if (AND && AND.tilesAuto) AND.tilesAuto(S.tileAuto); };
    b.querySelector('#ofClr').onclick = async () => { if (!has) return; if (await confirmDlg('Telefona kaydedilen tüm harita karoları silinsin mi?', 'Sil', true)) { AND.tilesClear(); toast('Harita önbelleği silindi'); offlineSheet(); } };
    b.querySelector('#ofMap').onclick = () => { closeSheet(); go('harita'); toast('İndirmek istediğin alanı ekrana getir, sonra katman menüsünden "Bu alanı indir"e dokun'); };
    const poll = () => {
      clearInterval(pfTimer);
      const tick = () => {
        const p = JSON.parse(AND.tilesProgress() || '{}'), el = b.querySelector('#ofProg');
        if (!el || !document.body.contains(el)) { clearInterval(pfTimer); return; }
        el.style.display = ''; el.querySelector('i').style.width = (p.total ? p.done / p.total * 100 : 0) + '%';
        b.querySelector('#ofPt').textContent = `${p.done} / ${p.total}${p.fail ? ` · ${p.fail} başarısız` : ''}${p.run ? '' : ' · bitti ✓'}`;
        b.querySelector('#ofGo').textContent = p.run ? 'Durdur' : 'İndir';
        if (!p.run) { clearInterval(pfTimer); if (p.total) toast(p.fail ? `İndirme bitti, ${p.fail} karo alınamadı` : 'Bölge indirildi ✓'); }
      };
      tick(); pfTimer = setInterval(tick, 700);
    };
    b.querySelector('#ofGo').onclick = () => {
      if (!has) { toast('Çevrimdışı indirme telefondaki uygulamada çalışır'); return; }
      const p = JSON.parse(AND.tilesProgress() || '{}');
      if (p.run) { AND.tilesCancel(); toast('Durduruluyor…'); return; }
      const J = est(); if (J.over || !J.urls.length) return;
      if (AND.tilesPrefetch(JSON.stringify(J.urls))) { toast('İndirme başladı; ekranı kapatma'); keepAwake(true); poll(); }
    };
    if (has && JSON.parse(AND.tilesProgress() || '{}').run) poll();
  });
  sheetCleanup = () => { clearInterval(pfTimer); if (!TOUR.on) keepAwake(false); };
}
