/* OEDAŞ Pusula — 09-v42 (tools/bol.py ile index.html'den ayrıldı) */
/* ================= 4.2 ================= */
/* ---------- Kısa Türkçe adres ---------- */
function trAddr(j) {
  const a = (j && j.address) || {};
  if (!Object.keys(a).length) return (j && j.display_name) || '';
  const road = a.road || a.pedestrian || a.footway || a.path || a.residential || a.square || '';
  const mh = a.neighbourhood || a.suburb || a.quarter || a.village || a.hamlet || '';
  const ilce = a.town || a.county || a.city_district || a.district || a.municipality || '';
  const il = a.province || a.state || a.city || '';
  const name = j.name && j.name !== road && j.name !== mh && !/^\d+$/.test(j.name) ? j.name : '';
  const p1 = [road, a.house_number ? 'No:' + a.house_number : ''].filter(Boolean).join(' ');
  const yer = [ilce, il].filter((x, i, arr) => x && arr.indexOf(x) === i).join('/');
  const out = [name, p1, mh !== road ? mh : '', yer].filter(Boolean).join(', ');
  return out || j.display_name || '';
}

/* ---------- Durum geçmişi ---------- */
function statusTimeline(s) {
  const L = (s.statusLog || []).slice();
  if (L.length < 1) return '';
  const rows = L.map((l, i) => {
    const nx = L[i + 1], dur = nx ? nx.ts - l.ts : (l.st && l.st !== 'onarildi' ? Date.now() - l.ts : 0);
    const st = l.st && STATUS[l.st] ? STATUS[l.st] : null;
    return `<div class="tl"><span class="tld" style="background:${st ? st.c : 'var(--mute)'}"></span><div style="flex:1"><b>${st ? st.n : 'Durum kaldırıldı'}</b><div class="t2">${fmtDate(l.ts)}${dur > 6e4 ? ` · ${nx ? '' : 'şu an '}${fmtSpan(dur)}${nx ? ' sürdü' : ''}` : ''}</div></div></div>`;
  }).reverse().join('');
  const first = L.find(l => l.st === 'bildirildi' || l.st === 'ekip'), done = s.status === 'onarildi' && first ? s.statusTs - first.ts : 0;
  return `<div class="tlw">${rows}</div>${done > 0 ? `<div class="hint" style="margin:.3rem 0 0">Bildirimden onarıma: <b>${fmtSpan(done)}</b></div>` : ''}`;
}

/* ---------- Haritada filtre ---------- */
const MAPF = { all: 'Tüm kayıtlı noktalar', open: 'Sadece açık arızalar', status: 'Durumu olanlar', list: 'Noktalar sekmesindeki filtre', none: 'Kayıtlı noktaları gizle' };
function mapSaved() {
  if (JOBV) { const j = jobById(JOBV); return j ? jobPts(j) : []; }
  const f = S.mapFilter || 'all';
  if (!S.showSaved || f === 'none') return [];
  if (f === 'open') return saved.filter(isOpen);
  if (f === 'status') return saved.filter(s => s.status);
  if (f === 'list') return filteredSaved();
  return saved;
}
const pinColor = s => JOBV ? jobPinC(s) : S.mapStatusColor && s.status ? STATUS[s.status].c : tInfo(s).c;
function mapFilterSheet() {
  const cnt = { all: saved.length, open: saved.filter(isOpen).length, status: saved.filter(s => s.status).length, list: filteredSaved().length, none: 0 };
  const cur = S.showSaved ? (S.mapFilter || 'all') : 'none';
  openSheet('Haritada göster', `<div class="card list">${Object.entries(MAPF).map(([k, t]) => `<div class="it" data-f="${k}"><div class="tx"><div class="t1">${t}</div>${k === 'list' ? '<div class="t2">Tip, proje ve durum seçimi Noktalar sekmesinden yapılır</div>' : ''}</div><div class="rt">${k !== 'none' ? cnt[k] : ''}${cur === k ? ' <b style="color:var(--acc);font-size:1.2rem">✓</b>' : ''}</div></div>`).join('')}</div>
    <div class="card"><div class="sw" id="mfCol" style="border:0"><div class="tx"><div>Durum renkleriyle göster</div><div class="t2">🔴 bildirildi · 🟠 ekipte · 🟢 onarıldı; durumu olmayanlar tip renginde</div></div><div class="tog ${S.mapStatusColor ? 'on' : ''}"></div></div></div>`, b => {
    b.querySelectorAll('[data-f]').forEach(it => it.onclick = () => {
      const k = it.dataset.f;
      if (k === 'none') S.showSaved = false; else { S.showSaved = true; S.mapFilter = k; }
      saveS(); MAP.render(); closeSheet(); toast(MAPF[k]);
    });
    b.querySelector('#mfCol').onclick = () => { S.mapStatusColor = !S.mapStatusColor; saveS(); MAP.render(); mapFilterSheet(); };
  });
}

/* ---------- Toplu işlem ---------- */
var selMode = false; var SEL = new Set();
function selToggle(on) { selMode = on; SEL.clear(); renderPts(); selBar(); }
function selBar() {
  const bar = $('#selBar');
  if (!selMode || curView !== 'noktalar' || ptMode !== 'saved') { bar.classList.remove('on'); return; }
  bar.classList.add('on');
  bar.innerHTML = `<div class="sbt"><b>${SEL.size}</b> seçili<button class="lnk" data-a="all">Tümünü seç</button><button class="x" data-a="close" aria-label="Kapat"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
    <div class="sba"><button data-a="st">Durum</button><button data-a="pr">Proje</button><button data-a="rt">Rota</button><button data-a="pk">Gönder</button><button data-a="del" class="dg">Sil</button></div>`;
  bar.querySelectorAll('[data-a]').forEach(x => x.onclick = () => selAction(x.dataset.a));
}
async function selAction(a) {
  if (a === 'close') { selToggle(false); return; }
  if (a === 'all') { const L = filteredSaved(); if (SEL.size === L.length) SEL.clear(); else L.forEach(s => SEL.add(s.id)); renderPts(); selBar(); return; }
  const L = saved.filter(s => SEL.has(s.id));
  if (!L.length) { toast('Önce nokta seç'); return; }
  if (a === 'st') {
    const v = await dialog(`<h3>${L.length} noktanın durumu</h3><div class="card list" style="margin:0">${[['', 'Durum yok'], ...Object.entries(STATUS).map(([k, x]) => [k, x.e + ' ' + x.n])].map(([k, t]) => `<div class="it" data-v="${k}"><div class="tx"><div class="t1">${t}</div></div></div>`).join('')}</div><button class="btn ghost" data-v="__" style="margin-top:.7rem;width:100%">Vazgeç</button>`,
      d => d.querySelectorAll('[data-v]').forEach(x => x.onclick = () => closeDlg(x.dataset.v)));
    if (v == null || v === '__') return;
    const now = Date.now();
    L.forEach(s => { if ((s.status || '') === v) return; s.status = v || null; s.statusTs = now; (s.statusLog = s.statusLog || []).push({ st: s.status, ts: now }); });
    saveSaved(); MAP.render(); toast(`${L.length} nokta: ${v ? STATUS[v].n : 'durum kaldırıldı'}`); selToggle(false); renderToday();
  } else if (a === 'pr') {
    const r = await formDlg(`${L.length} noktanın projesi`, [{ k: 'project', label: 'Proje / iş emri (boş bırakırsan kaldırılır)', v: L[0].project || '', list: projects() }], 'Uygula');
    if (!r) return; L.forEach(s => s.project = r.project); saveSaved(); toast('Proje güncellendi'); selToggle(false);
  } else if (a === 'rt') {
    toast('Konum alınıyor…');
    let start = null; try { const f = me && Date.now() - me.ts < 120000 ? me : await getFix(60000); start = { lat: f.lat, lon: f.lon }; } catch { }
    const order = start ? routeOrder(start, L) : (L.length > 1 ? [L[0], ...routeOrder(L[0], L.slice(1))] : L);
    ROUTE = { ids: order.map(s => s.id), done: [], start, ts: Date.now() }; saveRoute(); selToggle(false); routeSheet(); renderToday();
  } else if (a === 'pk') { packSheet(L, `${L.length} seçili nokta`); }
  else if (a === 'del') {
    if (!await confirmDlg(`${L.length} nokta fotoğraflarıyla birlikte silinsin mi? Bu geri alınamaz.`, 'Sil', true)) return;
    L.forEach(s => (s.photos || []).forEach(id => IDB.del(id).catch(() => { })));
    saved = saved.filter(s => !SEL.has(s.id)); saveSaved(); MAP.render(); toast(`${L.length} nokta silindi`); selToggle(false); renderToday();
  }
}

/* ---------- Bugün kartı ve bekleyen arıza hatırlatması ---------- */
const REMIND_DAYS = 3;
const overdue = () => saved.filter(s => isOpen(s) && Date.now() - (s.statusTs || s.ts) > REMIND_DAYS * 864e5).sort((a, b) => (a.statusTs || a.ts) - (b.statusTs || b.ts));
function routeNext() {
  if (!ROUTE) return null;
  const done = new Set(ROUTE.done || []);
  return routeStops().find(s => !done.has(s.id)) || null;
}
function renderToday() {
  const el = $('#today'); if (!el) return;
  const op = saved.filter(isOpen), od = overdue(), t0 = new Date().setHours(0, 0, 0, 0);
  const nNew = saved.filter(s => s.ts >= t0).length, nFix = saved.filter(s => (s.statusLog || []).some(l => l.st === 'onarildi' && l.ts >= t0)).length;
  const nx = routeNext();
  const aj = activeJob();
  if (!saved.length && !nx && !aj) { el.style.display = 'none'; return; }
  el.style.display = '';
  el.innerHTML = `<h2>Bugün · ${new Date().toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' })}</h2>
    <div class="tdy">
      <button data-t="open"><b style="color:${op.length ? '#dc2626' : 'var(--ok)'}">${op.length}</b><span>Açık arıza</span></button>
      <button data-t="new"><b>${nNew}</b><span>Bugün kayıt</span></button>
      <button data-t="fix"><b style="color:#16a34a">${nFix}</b><span>Bugün onarıldı</span></button>
    </div>
    ${aj ? (() => { const os = outState(aj), G = jobProgress(aj), red = os && os.over; return `<button class="tdw" data-t="job" style="background:${red ? 'rgba(220,38,38,.12)' : 'rgba(245,158,11,.16)'};color:${red ? '#b91c1c' : '#92400e'}">🔧 <b>Bakım: ${esc(aj.name)}</b> · ${G ? `${G.k}/${G.n} direk` : jobPts(aj).length + ' direk'}${os && os.k === 'off' ? ` · ⚡ ${durTxt(Date.now() - aj.off.ts)}${red ? ' · süre aşıldı' : ''}` : aj.out && !safeDone(aj) ? ` · 5 kural ${SAFE5.filter(([k]) => aj.safe && aj.safe[k]).length}/5` : ''}<span>›</span></button>`; })() : ''}
    ${mtDue(7).length ? `<button class="tdw" data-t="mt" style="background:rgba(217,119,6,.12);color:#b45309">🔧 <b>${mtDue(7).length} noktanın</b> periyodik kontrolü geldi<span>›</span></button>` : ''}
    ${od.length ? `<button class="tdw" data-t="od">⏰ <b>${od.length} arıza</b> ${REMIND_DAYS} günden uzun süredir bekliyor<span>›</span></button>` : ''}
    ${nx ? `<div class="tdr"><div style="flex:1;min-width:0"><div class="t2">🗺 Rotada sıradaki · ${(ROUTE.done || []).length}/${ROUTE.ids.length} tamam</div><div class="t1">${esc(nx.name)}${me ? ' · ' + GEO.fmtDist(GEO.distance([me.lat, me.lon], [nx.lat, nx.lon])) : ''}</div></div><button class="btn sm" data-t="go">${ICON.nav} Git</button><button class="btn soft sm" data-t="rt">Rota</button></div>` : ''}`;
  el.querySelectorAll('[data-t]').forEach(x => x.onclick = () => {
    const t = x.dataset.t;
    if (t === 'open' || t === 'od') { ptMode = 'saved'; ptStat = 'open'; ptType = ''; ptProj = ''; S.sort = t === 'od' ? 'old' : S.sort; go('noktalar'); }
    else if (t === 'new' || t === 'fix') daySheet();
    else if (t === 'go') navSheet({ lat: nx.lat, lon: nx.lon, addr: nx.addr });
    else if (t === 'rt') routeSheet();
    else if (t === 'mt') maintSheet();
    else if (t === 'job') jobSheet(activeJob());
  });
}
function remindOnce() {
  if (S.remind === false) return;
  const od = overdue(), today = dayKey(Date.now());
  if (!od.length || S.lastRemind === today) return;
  S.lastRemind = today; saveS();
  dialog(`<h3>⏰ Bekleyen arızalar</h3><div class="hint" style="margin-top:0">${od.length} arıza ${REMIND_DAYS} günden uzun süredir onarılmadı.</div>
    <div class="card list" style="margin:.5rem 0">${od.slice(0, 5).map(s => `<div class="it"><div class="ic" style="background:${STATUS[s.status].c};color:#fff">${ICON.pin}</div><div class="tx"><div class="t1">${esc(s.name)}</div><div class="t2">${STATUS[s.status].n} · ${Math.floor((Date.now() - (s.statusTs || s.ts)) / 864e5)} gün${s.addr ? ' · ' + esc(shortAddr(s.addr).split(',')[0]) : ''}</div></div></div>`).join('')}${od.length > 5 ? `<div class="hint" style="padding:.4rem .8rem">… ve ${od.length - 5} tane daha</div>` : ''}</div>
    <div class="row"><button class="btn ghost" data-r="0">Tamam</button><button class="btn" data-r="1">Listeyi aç</button></div>`,
    d => d.querySelectorAll('[data-r]').forEach(b => b.onclick = () => closeDlg(b.dataset.r === '1'))).then(v => {
    if (v) { ptMode = 'saved'; ptStat = 'open'; S.sort = 'old'; saveS(); go('noktalar'); }
  });
}

/* ---------- Akıllı kayıt: yakında kayıt var mı, doğruluk yeterli mi ---------- */
function nearestSaved(lat, lon) {
  let best = null, bd = Infinity;
  saved.forEach(s => { const d = GEO.distance([lat, lon], [s.lat, s.lon]); if (d < bd) { bd = d; best = s; } });
  return best ? { s: best, d: bd } : null;
}
async function preSaveCheck(f) {
  if (f.acc > 30) {
    const r = await dialog(`<h3>Konum doğruluğu düşük</h3><div class="hint" style="margin-top:0;font-size:.92rem">GPS şu an <b>±${Math.round(f.acc)} m</b> doğrulukta. Açık alana çık ya da birkaç saniye bekle. Hassas ölçüm konumu ortalayarak düzeltir.</div>
      <div class="row" style="margin-top:.8rem"><button class="btn ghost sm" data-r="no">Vazgeç</button><button class="btn soft sm" data-r="avg">Hassas ölçüm</button><button class="btn sm" data-r="ok">Yine de kaydet</button></div>`,
      d => d.querySelectorAll('[data-r]').forEach(b => b.onclick = () => closeDlg(b.dataset.r)));
    if (r === 'avg') { avgSheet(); return false; }
    if (r !== 'ok') return false;
  }
  const n = nearestSaved(f.lat, f.lon), lim = Math.max(10, Math.min(25, f.acc || 10));
  if (n && n.d <= lim) {
    const r = await dialog(`<h3>Burada zaten kayıt var</h3><div class="card list" style="margin:.3rem 0 .5rem"><div class="it"><div class="ic" style="background:${tInfo(n.s).c};color:#fff">${ICON.pin}</div><div class="tx"><div class="t1">${esc(n.s.name)}</div><div class="t2">${Math.round(n.d)} m uzakta${n.s.status ? ' · ' + STATUS[n.s.status].e + ' ' + STATUS[n.s.status].n : ''} · ${fmtDate(n.s.ts)}</div></div></div></div>
      <div class="hint" style="margin-top:0">Aynı direk/nokta ise yeni kayıt açmak yerine onu güncelle.</div>
      <div class="row" style="margin-top:.6rem"><button class="btn ghost sm" data-r="new">Yeni kayıt</button><button class="btn sm" data-r="open">Onu aç</button></div>`,
      d => d.querySelectorAll('[data-r]').forEach(b => b.onclick = () => closeDlg(b.dataset.r)));
    if (r === 'open') { savedSheet(n.s); return false; }
    if (r !== 'new') return false;
  }
  return true;
}

/* ---------- Ada / Parsel (TKGM'nin resmi dosyası ile) ---------- */
function parseGeoJSON(text) {
  const j = JSON.parse(text), F = [];
  const feats = j.type === 'FeatureCollection' ? j.features : j.type === 'Feature' ? [j] : j.type ? [{ type: 'Feature', geometry: j, properties: {} }] : [];
  const ring = r => { let p = r.map(c => [c[1], c[0]]); if (p.length > 3 && p[0][0] === p[p.length - 1][0] && p[0][1] === p[p.length - 1][1]) p = p.slice(0, -1); return p; };
  feats.forEach(f => {
    const g = f && f.geometry, pr = (f && f.properties) || {}; if (!g) return;
    const pn = parcelName(pr), n = pn || pr.name || pr.ad || pr.Name || '', d = Object.entries(pr).filter(([, v]) => v != null && v !== '' && typeof v !== 'object').slice(0, 14).map(([k, v]) => `${k}: ${v}`).join(' · ');
    const add = (k, pts) => F.push({ k, n, d, pts, props: pr });
    if (g.type === 'Point') add('pt', [[g.coordinates[1], g.coordinates[0]]]);
    else if (g.type === 'MultiPoint') g.coordinates.forEach(c => add('pt', [[c[1], c[0]]]));
    else if (g.type === 'LineString') add('ln', g.coordinates.map(c => [c[1], c[0]]));
    else if (g.type === 'MultiLineString') g.coordinates.forEach(l => add('ln', l.map(c => [c[1], c[0]])));
    else if (g.type === 'Polygon') add('pg', ring(g.coordinates[0]));
    else if (g.type === 'MultiPolygon') g.coordinates.forEach(pg => add('pg', ring(pg[0])));
  });
  return F.filter(f => f.pts.length && f.pts.every(p => isFinite(p[0]) && isFinite(p[1])));
}
const PKEYS = { il: /^(il|ilad|il_ad|ilAdi|province)$/i, ilce: /^(ilce|ilçe|ilcead|ilce_ad|ilceAdi|district)$/i, mahalle: /^(mahalle|mahallead|mahalle_ad|mahalleAdi|mevkii_mahalle)$/i, ada: /^(ada|adano|ada_no|adaNo)$/i, parsel: /^(parsel|parselno|parsel_no|parselNo)$/i, alan: /^(alan|yuzolcum|yüzölçüm|area)$/i, nitelik: /^(nitelik|cins)$/i, mevkii: /^(mevkii|mevki)$/i };
function parcelInfo(pr) {
  const o = {}; if (!pr) return o;
  for (const [k, re] of Object.entries(PKEYS)) { const e = Object.entries(pr).find(([kk]) => re.test(kk)); if (e && e[1] != null && e[1] !== '') o[k] = String(e[1]); }
  return o;
}
function parcelName(pr) { const p = parcelInfo(pr); return p.ada || p.parsel ? `${p.mahalle ? p.mahalle + ' · ' : ''}Ada ${p.ada || '—'} / Parsel ${p.parsel || '—'}` : ''; }
function centroid(pts) {
  let a = 0, x = 0, y = 0;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const f = pts[j][1] * pts[i][0] - pts[i][1] * pts[j][0]; a += f; x += (pts[j][1] + pts[i][1]) * f; y += (pts[j][0] + pts[i][0]) * f; }
  if (Math.abs(a) < 1e-14) return [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];
  return [y / (3 * a), x / (3 * a)];
}
async function addOverlayData(name, F) {
  const all = F.flatMap(f => f.pts), bb = [Math.min(...all.map(p => p[0])), Math.min(...all.map(p => p[1])), Math.max(...all.map(p => p[0])), Math.max(...all.map(p => p[1]))];
  const col = OV_COLORS[overlays.length % OV_COLORS.length];
  F.forEach(f => { f.c = f.c || col; f.bb = [Math.min(...f.pts.map(p => p[0])), Math.min(...f.pts.map(p => p[1])), Math.max(...f.pts.map(p => p[0])), Math.max(...f.pts.map(p => p[1]))]; });
  const o = { id: uid(), name, vis: true, ts: Date.now(), bb, col, cnt: { pt: F.filter(f => f.k === 'pt').length, ln: F.filter(f => f.k === 'ln').length, pg: F.filter(f => f.k === 'pg').length } };
  await IDB.put('ovl_' + o.id, F); OVL.set(o.id, F); overlays.unshift(o); saveOvl();
  toast(`${name}: ${F.length} öğe haritaya eklendi`);
  go('harita');
  setTimeout(() => { MAP.fit([[bb[0], bb[1]], [bb[2], bb[3]]]); const pg = F.find(f => f.k === 'pg' && f.props && (parcelInfo(f.props).ada || parcelInfo(f.props).parsel)); if (pg) featureCard(Object.assign({ src: 'ovl', ref: o }, pg)); }, 120);
  return o;
}
function parcelText(f) {
  const p = parcelInfo(f.props), c = centroid(f.pts), ar = GEO.area(f.pts);
  return ['📐 *Parsel bilgisi*', [p.il, p.ilce, p.mahalle].filter(Boolean).join(' / '), (p.ada || p.parsel) ? `Ada ${p.ada || '—'} / Parsel ${p.parsel || '—'}` : '', p.nitelik ? 'Nitelik: ' + p.nitelik : '', p.mevkii ? 'Mevkii: ' + p.mevkii : '',
    `Alan: ${p.alan ? p.alan + ' m² (tapu)' : GEO.fmtArea(ar)}`, `Merkez: ${c[0].toFixed(6)}, ${c[1].toFixed(6)}`, gmLink(c[0], c[1])].filter(Boolean).join('\n');
}
async function parcelSave(f) {
  const p = parcelInfo(f.props), c = centroid(f.pts);
  const P = { lat: c[0], lon: c[1], addr: '' };
  try { P.addr = await Promise.race([reverse(P.lat, P.lon), new Promise(x => setTimeout(() => x(''), 3000))]) || ''; } catch { }
  const r = await formDlg('Parsel merkezini kaydet', pointFields({ parcel: (p.ada || p.parsel) ? `${p.ada || ''}/${p.parsel || ''}` : '', type: 'abone' }, f.n || 'Parsel'), 'Kaydet');
  if (!r) return; const s = newSaved(P, r); MAP.render(); savedSheet(s); renderToday();
}
function parcelSheet() {
  openSheet('Ada / Parsel', `<div class="card"><h2>Nasıl çalışır?</h2>
      <div class="kv"><span>1</span><span style="font-weight:400;text-align:left;flex:1">Aşağıdaki düğmeyle Tapu Kadastro'nun resmi <b>Parsel Sorgu</b> uygulamasını aç; il, ilçe, mahalle, ada ve parseli seçip sorgula.</span></div>
      <div class="kv"><span>2</span><span style="font-weight:400;text-align:left;flex:1">Parsel bilgisinde <b>indir / dışa aktar</b> deyip <b>KML</b> ya da <b>GeoJSON</b> seç.</span></div>
      <div class="kv"><span>3</span><span style="font-weight:400;text-align:left;flex:1">İnen dosyaya dokun, <b>OEDAŞ ile aç</b>'ı seç. Ya da aşağıdan dosyayı seç.</span></div>
      <div class="hint">Parsel haritada çizilir; ada/parsel, alan, merkez koordinatı görünür. Parsel merkezini nokta olarak kaydedebilir, WhatsApp'a gönderebilirsin.</div>
      <button class="btn" id="pcOpen" style="margin-top:.7rem">TKGM Parsel Sorgu'yu aç</button>
      <button class="btn soft" id="pcFile" style="margin-top:.5rem">İndirdiğim parsel dosyasını aç</button></div>
    <div class="hint">Parsel verisi Tapu ve Kadastro Genel Müdürlüğü'nün resmi uygulamasından alınır; OEDAŞ TKGM servislerine doğrudan bağlanmaz.</div>`, b => {
    b.querySelector('#pcOpen').onclick = () => openExt('https://parselsorgu.tkgm.gov.tr/');
    b.querySelector('#pcFile').onclick = async () => {
      const f = await pickFile('.kml,.kmz,.geojson,.json,application/vnd.google-earth.kml+xml,application/geo+json,application/json'); if (!f) return;
      closeSheet(); addOverlayFile(f);
    };
  });
}

/* ---------- Fotoğrafa çizim (ok, daire, kalem, yazı) ---------- */
async function photoDraw(s, id) {
  const url = await IDB.get(id); if (!url) { toast('Fotoğraf bulunamadı'); return; }
  const img = await loadImg(url), W = img.width, H = img.height, lw = Math.max(4, Math.round(Math.max(W, H) / 160));
  const ops = []; let tool = 'arrow', col = '#ef4444', cur = null;
  const COLS = ['#ef4444', '#facc15', '#ffffff', '#22c55e', '#111827'];
  openSheet('Fotoğrafa çiz', `<div class="dtools" id="pdT">${[['arrow', '➜ Ok'], ['circle', '◯ Daire'], ['pen', '✎ Kalem'], ['text', 'T Yazı']].map(([k, t]) => `<button data-t="${k}">${t}</button>`).join('')}</div>
    <div class="dcols" id="pdC">${COLS.map(c => `<button data-c="${c}" style="background:${c}"></button>`).join('')}<button class="lnk" id="pdU">↶ Geri al</button></div>
    <canvas id="pdCv" style="width:100%;border-radius:.6rem;touch-action:none;display:block;background:#000"></canvas>
    <div class="row" style="margin-top:.7rem"><button class="btn ghost" id="pdX">Vazgeç</button><button class="btn" id="pdS">Kaydet</button></div>
    <div class="hint">Ok ve daire için parmağını sürükle. Yazı için fotoğrafta yazının olacağı yere dokun.</div>`, b => {
    const cv = b.querySelector('#pdCv'); cv.width = W; cv.height = H; const x = cv.getContext('2d');
    const arrow = (a, c) => {
      const ang = Math.atan2(c[1] - a[1], c[0] - a[0]), hl = lw * 4.5;
      x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(c[0], c[1]); x.stroke();
      x.beginPath(); x.moveTo(c[0], c[1]); x.lineTo(c[0] - hl * Math.cos(ang - .45), c[1] - hl * Math.sin(ang - .45)); x.lineTo(c[0] - hl * Math.cos(ang + .45), c[1] - hl * Math.sin(ang + .45)); x.closePath(); x.fill();
    };
    const drawOp = o => {
      x.strokeStyle = o.c; x.fillStyle = o.c; x.lineWidth = lw; x.lineCap = 'round'; x.lineJoin = 'round';
      x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = lw;
      if (o.t === 'arrow') arrow(o.a, o.b);
      else if (o.t === 'circle') { x.beginPath(); x.ellipse((o.a[0] + o.b[0]) / 2, (o.a[1] + o.b[1]) / 2, Math.abs(o.b[0] - o.a[0]) / 2 + 1, Math.abs(o.b[1] - o.a[1]) / 2 + 1, 0, 0, Math.PI * 2); x.stroke(); }
      else if (o.t === 'pen') { x.beginPath(); o.p.forEach((q, i) => i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1])); x.stroke(); }
      else if (o.t === 'text') {
        const fs = Math.round(Math.max(W, H) / 22); x.font = `700 ${fs}px system-ui, sans-serif`; x.shadowBlur = 0;
        const tw = x.measureText(o.s).width, pd = fs * .3;
        x.fillStyle = 'rgba(0,0,0,.6)'; x.fillRect(o.a[0] - pd, o.a[1] - fs - pd * .4, tw + pd * 2, fs + pd * 1.6);
        x.fillStyle = o.c; x.textBaseline = 'alphabetic'; x.fillText(o.s, o.a[0], o.a[1] + pd * .2);
      }
      x.shadowBlur = 0;
    };
    const redraw = () => { x.drawImage(img, 0, 0); ops.forEach(drawOp); if (cur) drawOp(cur); };
    const ui = () => { b.querySelectorAll('#pdT button').forEach(q => q.classList.toggle('on', q.dataset.t === tool)); b.querySelectorAll('#pdC [data-c]').forEach(q => q.classList.toggle('on', q.dataset.c === col)); };
    b.querySelectorAll('#pdT button').forEach(q => q.onclick = () => { tool = q.dataset.t; ui(); });
    b.querySelectorAll('#pdC [data-c]').forEach(q => q.onclick = () => { col = q.dataset.c; ui(); });
    b.querySelector('#pdU').onclick = () => { ops.pop(); redraw(); };
    const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; };
    cv.addEventListener('pointerdown', async e => {
      e.preventDefault(); const p = pos(e);
      if (tool === 'text') {
        const r = await formDlg('Fotoğrafa yazı', [{ k: 's', label: 'Yazı', ph: 'Kırık izolatör, kopuk iletken…', mic: true }], 'Ekle');
        if (r && r.s) { ops.push({ t: 'text', a: p, s: r.s, c: col }); redraw(); }
        return;
      }
      cv.setPointerCapture(e.pointerId);
      cur = tool === 'pen' ? { t: 'pen', p: [p], c: col } : { t: tool, a: p, b: p, c: col };
    });
    cv.addEventListener('pointermove', e => { if (!cur) return; const p = pos(e); if (cur.t === 'pen') cur.p.push(p); else cur.b = p; redraw(); });
    const end = () => { if (!cur) return; const ok = cur.t === 'pen' ? cur.p.length > 1 : Math.hypot(cur.b[0] - cur.a[0], cur.b[1] - cur.a[1]) > lw * 2; if (ok) ops.push(cur); cur = null; redraw(); };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
    b.querySelector('#pdX').onclick = () => photoView(s, id);
    b.querySelector('#pdS').onclick = async () => {
      if (!ops.length) { photoView(s, id); return; }
      redraw(); await IDB.put(id, cv.toDataURL('image/jpeg', 0.86)); toast('Fotoğraf kaydedildi'); photoView(s, id);
    };
    ui(); redraw();
  });
}
