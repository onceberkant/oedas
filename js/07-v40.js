/* OEDAŞ Pusula — 07-v40 (tools/bol.py ile index.html'den ayrıldı) */
/* ---------- 4.0: ARIZA DURUMU ---------- */
const STATUS = {
  bildirildi: { n: 'Bildirildi', c: '#dc2626', e: '🔴' },
  ekip: { n: 'Ekip gönderildi', c: '#f59e0b', e: '🟠' },
  onarildi: { n: 'Onarıldı', c: '#16a34a', e: '🟢' }
};
const isOpen = s => s.status === 'bildirildi' || s.status === 'ekip';
function setStatus(s, st) {
  s.status = st || null; s.statusTs = Date.now();
  (s.statusLog = s.statusLog || []).push({ st: s.status, ts: s.statusTs });
  saveSaved(); MAP.render();
}
function statusHTML(s) {
  return `<div class="card"><h2>Arıza durumu</h2><div class="seg" id="svSt" style="margin-bottom:.4rem">
    <button data-v="">Yok</button>${Object.entries(STATUS).map(([k, v]) => `<button data-v="${k}"><span class="dot" style="display:inline-block;width:.55rem;height:.55rem;border-radius:50%;background:${v.c};margin-right:.25rem"></span>${v.n.split(' ')[0]}</button>`).join('')}</div>
    ${(s.statusLog || []).length ? statusTimeline(s) : '<div class="hint" style="margin:0">Durum yok</div>'}</div>`;
}
function bindStatus(b, s, after) {
  b.querySelectorAll('#svSt button').forEach(x => {
    x.classList.toggle('on', (s.status || '') === x.dataset.v);
    x.onclick = async () => {
      const was = s.status; setStatus(s, x.dataset.v); toast(x.dataset.v ? STATUS[x.dataset.v].n : 'Durum kaldırıldı'); after && after();
      if (x.dataset.v === 'onarildi' && was !== 'onarildi' && await confirmDlg('Onarım sonrası fotoğrafı çekilsin mi? Raporda önceki fotoğrafla yan yana çıkar.', '📷 Fotoğraf çek'))
        pickPhoto(s, true, () => { if ($('#sheet').classList.contains('on')) savedSheet(s); renderPts(); }, { after: true });
    };
  });
}

/* ---------- 4.0: ŞEKİLLER (kaydedilen çizgi ve alanlar) ---------- */
let shapes = store.get('shapes', []);
const saveShapes = () => store.set('shapes', shapes);
const SHAPE_C = { line: '#0ea5e9', area: '#16a34a' };
function shapeInfo(sh) {
  const len = GEO.pathLen(sh.pts, sh.kind === 'area');
  return sh.kind === 'area' ? `${GEO.fmtArea(GEO.area(sh.pts))} · ${(GEO.area(sh.pts) / 1000).toFixed(2).replace('.', ',')} dönüm · çevre ${GEO.fmtDist(len)}` : `${GEO.fmtDist(len)} · ${sh.pts.length} nokta`;
}
async function saveShape(pts, closed) {
  const kind = closed && pts.length > 2 ? 'area' : 'line';
  const r = await formDlg(kind === 'area' ? 'Alanı kaydet' : 'Hattı kaydet', [
    { k: 'name', label: 'İsim', v: `${kind === 'area' ? 'Alan' : 'Hat'} ${shapes.filter(x => x.kind === kind).length + 1}`, ph: kind === 'area' ? 'Parsel 112/5, Trafo sahası…' : 'AG hattı Çifteler 3…' },
    { k: 'project', label: 'Proje (isteğe bağlı)', v: S.lastProj || '', list: projects() },
    { k: 'note', label: 'Not (isteğe bağlı)', area: true }]);
  if (!r) return null;
  const sh = { id: uid(), kind, name: r.name || 'Şekil', project: r.project || '', note: r.note || '', pts: pts.map(p => [+p[0].toFixed(7), +p[1].toFixed(7)]), ts: Date.now() };
  shapes.unshift(sh); saveShapes(); toast('Kaydedildi'); MAP.render();
  return sh;
}
function shapeKml(list, title) {
  const pm = list.map(sh => {
    const c = sh.pts.map(p => `${p[1]},${p[0]},0`).join(' ');
    const desc = xmlEsc([shapeInfo(sh), sh.project, sh.note].filter(Boolean).join('\n'));
    return sh.kind === 'area'
      ? `<Placemark><name>${xmlEsc(sh.name)}</name><description>${desc}</description><styleUrl>#area</styleUrl><Polygon><tessellate>1</tessellate><outerBoundaryIs><LinearRing><coordinates>${c} ${sh.pts[0][1]},${sh.pts[0][0]},0</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark>`
      : `<Placemark><name>${xmlEsc(sh.name)}</name><description>${desc}</description><styleUrl>#line</styleUrl><LineString><tessellate>1</tessellate><coordinates>${c}</coordinates></LineString></Placemark>`;
  }).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${xmlEsc(title)}</name><Style id="line"><LineStyle><color>ffe9a50e</color><width>4</width></LineStyle></Style><Style id="area"><LineStyle><color>ff4aa316</color><width>3</width></LineStyle><PolyStyle><color>554aa316</color></PolyStyle></Style>\n${pm}\n</Document></kml>\n`;
}
function shapeSheet(sh) {
  openSheet(sh.name, `<div class="card"><div class="meta" style="margin-top:0"><span class="tbadge" style="background:${SHAPE_C[sh.kind]}">${sh.kind === 'area' ? 'Alan' : 'Hat'}</span>${sh.project ? `<span class="chip">📁 ${esc(sh.project)}</span>` : ''}</div>
      <div class="big" style="margin-top:.5rem;font-size:1.25rem">${shapeInfo(sh)}</div>
      ${sh.note ? `<div class="hint">📝 ${esc(sh.note)}</div>` : ''}<div class="hint">${fmtDate(sh.ts)}</div></div>
    <button class="btn" id="shMap">${ICON.map} Haritada göster</button>
    <div class="row" style="margin-top:.5rem"><button class="btn sm wa" id="shWa">${ICON.wa}</button><button class="btn soft sm" id="shKml">KML</button><button class="btn soft sm" id="shCopy">Koordinatlar</button></div>
    <div class="row" style="margin-top:.5rem"><button class="btn ghost sm" id="shEdit">${ICON.edit} Düzenle</button><button class="btn danger sm" id="shDel">${ICON.trash} Sil</button></div>`, b => {
    const txt = () => [`${sh.kind === 'area' ? 'Alan' : 'Hat'}: ${sh.name}`, shapeInfo(sh), ...sh.pts.map((p, i) => `${i + 1}) ${p[0].toFixed(6)}, ${p[1].toFixed(6)}`)].join('\n');
    b.querySelector('#shMap').onclick = () => { closeSheet(); go('harita'); MAP.fit(sh.pts); };
    b.querySelector('#shWa').onclick = () => whatsApp(txt());
    b.querySelector('#shCopy').onclick = () => copy(txt());
    b.querySelector('#shKml').onclick = () => saveFile(`oedas-${sh.name.replace(/[^\wçğıöşüÇĞİÖŞÜ-]+/g, '_')}.kml`, 'application/vnd.google-earth.kml+xml', shapeKml([sh], sh.name));
    b.querySelector('#shEdit').onclick = async () => {
      const r = await formDlg('Düzenle', [{ k: 'name', label: 'İsim', v: sh.name }, { k: 'project', label: 'Proje', v: sh.project, list: projects() }, { k: 'note', label: 'Not', v: sh.note, area: true }]);
      if (!r) return; Object.assign(sh, { name: r.name || sh.name, project: r.project, note: r.note }); saveShapes(); shapeSheet(sh); renderPts();
    };
    b.querySelector('#shDel').onclick = async () => { if (!await confirmDlg(`"${sh.name}" silinsin mi?`, 'Sil', true)) return; shapes = shapes.filter(x => x !== sh); saveShapes(); closeSheet(); renderPts(); MAP.render(); };
  });
}
function renderShapes() {
  const L = $('#trkList');
  if (!shapes.length) { L.innerHTML = `<div class="empty">Henüz kayıtlı hat ya da alan yok.<br>Haritada cetvel butonuyla ölçüm yapıp <b>Kaydet</b>'e dokun.</div>`; return; }
  L.innerHTML = `<div style="padding:.2rem 0 .6rem"><button class="btn soft sm" id="shAll" style="width:100%">Tümünü Google Earth'e aktar (KML)</button></div>` + shapes.map((sh, i) => `<div class="it" data-i="${i}"><div class="ic" style="background:${SHAPE_C[sh.kind]};color:#fff">${ICON.ruler}</div><div class="tx"><div class="t1">${esc(sh.name)}</div><div class="t2">${shapeInfo(sh)}</div></div><div class="rt">${new Date(sh.ts).toLocaleDateString('tr-TR', { day: '2-digit', month: 'short' })}</div></div>`).join('');
  $('#shAll').onclick = () => saveFile(`oedas-hat-alan-${stamp()}.kml`, 'application/vnd.google-earth.kml+xml', shapeKml(shapes, 'OEDAŞ – hatlar ve alanlar'));
  L.querySelectorAll('[data-i]').forEach(it => it.onclick = () => shapeSheet(shapes[+it.dataset.i]));
}

/* ---------- 4.0: KML / KMZ / GPX KATMANLARI ---------- */
let overlays = store.get('ovl', []);
const saveOvl = () => store.set('ovl', overlays);
const OVL = new Map(); // id -> features
const OV_COLORS = ['#e11d48', '#7c3aed', '#0891b2', '#ca8a04', '#db2777', '#059669'];
async function ovlLoadAll() {
  for (const o of overlays) if (!OVL.has(o.id)) { try { const f = await IDB.get('ovl_' + o.id); if (f) OVL.set(o.id, f); } catch { } }
  MAP.render();
}
function kmlColor2css(k) { // aabbggrr -> #rrggbb + alfa
  if (!k || k.length < 8) return null; k = k.trim();
  return { c: '#' + k.slice(6, 8) + k.slice(4, 6) + k.slice(2, 4), a: parseInt(k.slice(0, 2), 16) / 255 };
}
function parseCoords(txt) {
  return txt.trim().split(/\s+/).map(t => t.split(',').map(Number)).filter(a => a.length >= 2 && isFinite(a[0]) && isFinite(a[1])).map(a => [a[1], a[0]]);
}
function parseKML(text, base) {
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  if (doc.querySelector('parsererror')) throw new Error('KML okunamadı');
  const styles = {};
  doc.querySelectorAll('Style[id]').forEach(st => {
    const lc = st.querySelector('LineStyle color'), pc = st.querySelector('PolyStyle color'), ic = st.querySelector('IconStyle color');
    styles['#' + st.getAttribute('id')] = { line: lc && kmlColor2css(lc.textContent), poly: pc && kmlColor2css(pc.textContent), icon: ic && kmlColor2css(ic.textContent) };
  });
  doc.querySelectorAll('StyleMap[id]').forEach(sm => {
    const pr = [...sm.querySelectorAll('Pair')].find(p => (p.querySelector('key') || {}).textContent === 'normal');
    const u = pr && pr.querySelector('styleUrl'); if (u) styles['#' + sm.getAttribute('id')] = styles[u.textContent.trim()];
  });
  const F = [];
  doc.querySelectorAll('Placemark').forEach(pm => {
    const name = (pm.querySelector('name') || {}).textContent || '';
    const su = pm.querySelector('styleUrl'), inl = pm.querySelector('Style');
    let st = su ? styles[su.textContent.trim()] : null;
    if (inl) { const lc = inl.querySelector('LineStyle color'), pc = inl.querySelector('PolyStyle color'), ic = inl.querySelector('IconStyle color'); st = { line: lc && kmlColor2css(lc.textContent), poly: pc && kmlColor2css(pc.textContent), icon: ic && kmlColor2css(ic.textContent) }; }
    const desc = ((pm.querySelector('description') || {}).textContent || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 400);
    const props = {}; pm.querySelectorAll('ExtendedData Data, ExtendedData SimpleData').forEach(dd => { const k = dd.getAttribute('name'); if (k) props[k] = ((dd.querySelector('value') || dd).textContent || '').trim(); });
    const pnm = parcelName(props);
    pm.querySelectorAll('Point coordinates').forEach(c => { const p = parseCoords(c.textContent)[0]; if (p) F.push({ k: 'pt', n: name, d: desc, pts: [p], c: st && st.icon ? st.icon.c : null }); });
    pm.querySelectorAll('LineString coordinates').forEach(c => { const p = parseCoords(c.textContent); if (p.length > 1) F.push({ k: 'ln', n: name, d: desc, pts: p, c: st && st.line ? st.line.c : null }); });
    pm.querySelectorAll('Polygon').forEach(pg => { const c = pg.querySelector('outerBoundaryIs coordinates') || pg.querySelector('coordinates'); if (!c) return; let p = parseCoords(c.textContent); if (p.length > 3 && p[0][0] === p[p.length - 1][0] && p[0][1] === p[p.length - 1][1]) p = p.slice(0, -1); if (p.length > 2) F.push({ k: 'pg', n: pnm || name, d: desc, props, pts: p, c: st && (st.line || st.poly) ? (st.line || st.poly).c : null }); });
  });
  return F;
}
function parseGPX(text) {
  const doc = new DOMParser().parseFromString(text, 'application/xml'), F = [];
  const nm = el => (el.querySelector(':scope > name') || {}).textContent || '';
  doc.querySelectorAll('wpt').forEach(w => F.push({ k: 'pt', n: nm(w), d: (w.querySelector('desc') || {}).textContent || '', pts: [[+w.getAttribute('lat'), +w.getAttribute('lon')]] }));
  doc.querySelectorAll('trk').forEach(t => t.querySelectorAll('trkseg').forEach(sg => { const p = [...sg.querySelectorAll('trkpt')].map(q => [+q.getAttribute('lat'), +q.getAttribute('lon')]); if (p.length > 1) F.push({ k: 'ln', n: nm(t), pts: p }); }));
  doc.querySelectorAll('rte').forEach(r => { const p = [...r.querySelectorAll('rtept')].map(q => [+q.getAttribute('lat'), +q.getAttribute('lon')]); if (p.length > 1) F.push({ k: 'ln', n: nm(r), pts: p }); });
  return F;
}
async function unzipFirstKml(buf) {
  const u8 = new Uint8Array(buf), dv = new DataView(buf);
  let eocd = -1; for (let i = u8.length - 22; i >= Math.max(0, u8.length - 70000); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('KMZ okunamadı');
  let p = dv.getUint32(eocd + 16, true); const n = dv.getUint16(eocd + 10, true);
  const dec = new TextDecoder();
  for (let i = 0; i < n; i++) {
    const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lho = dv.getUint32(p + 42, true);
    const name = dec.decode(u8.subarray(p + 46, p + 46 + nl));
    p += 46 + nl + el + cl;
    if (!/\.kml$/i.test(name)) continue;
    const lnl = dv.getUint16(lho + 26, true), lel = dv.getUint16(lho + 28, true), start = lho + 30 + lnl + lel;
    const data = u8.subarray(start, start + csize);
    if (method === 0) return dec.decode(data);
    if (method === 8) { const ds = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')); return await new Response(ds).text(); }
    throw new Error('KMZ sıkıştırma türü desteklenmiyor');
  }
  throw new Error('KMZ içinde KML bulunamadı');
}
async function addOverlayFile(file) {
  try {
    toast('Dosya okunuyor…');
    const low = file.name.toLowerCase();
    let F;
    if (low.endsWith('.kmz')) F = parseKML(await unzipFirstKml(await file.arrayBuffer()));
    else { const t = await file.text(); F = /<gpx/i.test(t) ? parseGPX(t) : /^\s*[{\[]/.test(t) ? parseGeoJSON(t) : parseKML(t); }
    if (!F.length) { toast('Dosyada gösterilecek nokta/çizgi bulunamadı'); return; }
    const all = F.flatMap(f => f.pts), bb = [Math.min(...all.map(p => p[0])), Math.min(...all.map(p => p[1])), Math.max(...all.map(p => p[0])), Math.max(...all.map(p => p[1]))];
    const col = OV_COLORS[overlays.length % OV_COLORS.length];
    F.forEach(f => { f.c = f.c || col; f.bb = [Math.min(...f.pts.map(p => p[0])), Math.min(...f.pts.map(p => p[1])), Math.max(...f.pts.map(p => p[0])), Math.max(...f.pts.map(p => p[1]))]; });
    if (F.length) { await addOverlayData(file.name.replace(/\.(kml|kmz|gpx|geojson|json)$/i, ''), F); return; }
    const o = { id: uid(), name: file.name.replace(/\.(kml|kmz|gpx)$/i, ''), vis: true, ts: Date.now(), bb, col, cnt: { pt: F.filter(f => f.k === 'pt').length, ln: F.filter(f => f.k === 'ln').length, pg: F.filter(f => f.k === 'pg').length } };
    await IDB.put('ovl_' + o.id, F); OVL.set(o.id, F); overlays.unshift(o); saveOvl();
    toast(`${o.name}: ${F.length} öğe eklendi`);
    go('harita'); MAP.fit([[bb[0], bb[1]], [bb[2], bb[3]]]);
  } catch (e) { toast(e.message || 'Dosya okunamadı'); }
}
function vecFeatures() {
  const out = [];
  if (S.showSaved) shapes.forEach(sh => out.push({ k: sh.kind === 'area' ? 'pg' : 'ln', n: sh.name, pts: sh.pts, c: SHAPE_C[sh.kind], src: 'shape', ref: sh }));
  overlays.forEach(o => { if (!o.vis) return; (OVL.get(o.id) || []).forEach(f => out.push(Object.assign({ src: 'ovl', ref: o }, f))); });
  return out;
}
function featureCard(f) {
  const card = $('#mapCard'); card.classList.add('on');
  const pi = f.props ? parcelInfo(f.props) : {}, isP = f.k === 'pg' && !!(pi.ada || pi.parsel);
  const info = isP ? [[pi.ilce, pi.il].filter(Boolean).join('/'), pi.nitelik ? esc(pi.nitelik) : '', pi.alan ? esc(pi.alan) + ' m² (tapu)' : GEO.fmtArea(GEO.area(f.pts))].filter(Boolean).join(' · ') : f.k === 'pt' ? `${f.pts[0][0].toFixed(6)}, ${f.pts[0][1].toFixed(6)}` : f.k === 'pg' ? `${GEO.fmtArea(GEO.area(f.pts))} · ${(GEO.area(f.pts) / 1000).toFixed(2).replace('.', ',')} dönüm · çevre ${GEO.fmtDist(GEO.pathLen(f.pts, true))}` : GEO.fmtDist(GEO.pathLen(f.pts));
  card.innerHTML = `<div style="display:flex;gap:.6rem;align-items:flex-start"><div style="flex:1;min-width:0">
      <div class="hint" style="margin:0">${f.src === 'shape' ? 'Kayıtlı ' + (f.k === 'pg' ? 'alan' : 'hat') : '📄 ' + esc(f.ref.name)}</div>
      <div style="font-weight:700">${esc(f.n || (f.k === 'pt' ? 'Nokta' : f.k === 'pg' ? 'Alan' : 'Çizgi'))}</div>
      <div class="hint" style="margin:.1rem 0 0">${info}</div>${f.d && !isP ? `<div class="hint" style="margin:.2rem 0 0;max-height:3.2em;overflow:hidden">${esc(f.d)}</div>` : ''}</div>
      <button class="x" data-m="close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
    <div class="row" style="margin-top:.6rem">${isP ? `<button class="btn sm" data-m="pc">Merkez</button><button class="btn sm wa" data-m="pwa" aria-label="WhatsApp">${ICON.wa}</button><button class="btn soft sm" data-m="psv">${ICON.save}</button>` : ''}${f.src === 'shape' ? '<button class="btn sm" data-m="open">Detay</button>' : ''}${f.k === 'pt' ? '<button class="btn sm" data-m="pt">Nokta kartı</button>' : ''}<button class="btn soft sm" data-m="fit">${ICON.map}</button></div>`;
  card.querySelectorAll('[data-m]').forEach(b => b.onclick = () => {
    const m = b.dataset.m;
    if (m === 'close') card.classList.remove('on');
    else if (m === 'open') shapeSheet(f.ref);
    else if (m === 'pt') detailSheet({ lat: f.pts[0][0], lon: f.pts[0][1] });
    else if (m === 'fit') MAP.fit(f.pts);
    else if (m === 'pc') { const c = centroid(f.pts); detailSheet({ lat: c[0], lon: c[1] }); }
    else if (m === 'pwa') whatsApp(parcelText(f));
    else if (m === 'psv') parcelSave(f);
  });
}
function ovlSection() {
  return `<h2 style="margin:1rem 0 .5rem;font-size:.8rem;text-transform:uppercase;letter-spacing:.06em;color:var(--mute)">Eklenen dosyalar</h2>
    <div class="card list">${overlays.map((o, i) => `<div class="it" data-o="${i}"><div class="ic" style="background:${o.col};color:#fff">${ICON.map}</div><div class="tx"><div class="t1">${esc(o.name)}</div><div class="t2">${[o.cnt.pt ? o.cnt.pt + ' nokta' : '', o.cnt.ln ? o.cnt.ln + ' çizgi' : '', o.cnt.pg ? o.cnt.pg + ' alan' : ''].filter(Boolean).join(' · ')}</div></div>
      <button class="x" data-vis="${i}" aria-label="Göster/gizle" style="${o.vis ? '' : 'opacity:.4'}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/></svg></button>
      <button class="x" data-del="${i}" aria-label="Sil" style="margin-left:.3rem">${ICON.trash}</button></div>`).join('') || '<div class="empty" style="padding:1rem">Henüz dosya yok. Hat güzergahı, parsel ya da başkasının gönderdiği KML/KMZ/GPX dosyalarını haritada görebilirsin.</div>'}</div>
    <button class="btn soft" id="ovAdd">+ KML / KMZ / GPX dosyası ekle</button>`;
}
function bindOvl(b) {
  b.querySelector('#ovAdd').onclick = () => $('#ovlFile').click();
  b.querySelectorAll('[data-o]').forEach(it => it.onclick = ev => { if (ev.target.closest('[data-vis],[data-del]')) return; const o = overlays[+it.dataset.o]; o.vis = true; saveOvl(); closeSheet(); MAP.fit([[o.bb[0], o.bb[1]], [o.bb[2], o.bb[3]]]); });
  b.querySelectorAll('[data-vis]').forEach(x => x.onclick = () => { const o = overlays[+x.dataset.vis]; o.vis = !o.vis; saveOvl(); MAP.render(); MAP.layerSheet(); });
  b.querySelectorAll('[data-del]').forEach(x => x.onclick = async () => { const o = overlays[+x.dataset.del]; if (!await confirmDlg(`"${o.name}" haritadan kaldırılsın mı?`, 'Kaldır', true)) { MAP.layerSheet(); return; } overlays = overlays.filter(z => z !== o); OVL.delete(o.id); saveOvl(); IDB.del('ovl_' + o.id).catch(() => { }); MAP.render(); MAP.layerSheet(); });
}
$('#ovlFile').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) { closeSheet(); addOverlayFile(f); } };

/* ---------- 4.0: TOPLU DÖNÜŞTÜRÜCÜ ---------- */
const BC_SRC = { auto: 'Otomatik algıla', wgs: 'WGS84 enlem, boylam', itrf3: 'ITRF96 TM3 (Y X)', ed503: 'ED50 TM3 (Y X)', utm: 'WGS84 UTM (Doğu Kuzey)', ed50utm: 'ED50 UTM (Doğu Kuzey)' };
const BC_DST = { wgs: 'WGS84 ondalık', dms: 'WGS84 derece-dakika-saniye', itrf3: 'ITRF96 TM3', ed503: 'ED50 TM3', utm: 'WGS84 UTM', ed50utm: 'ED50 UTM', mgrs: 'MGRS' };
let bcRes = [];
function bcLine(line) {
  let parts = line.trim().split(/[\t;]+|\s+/).filter(Boolean);
  if (parts.length === 1 && (parts[0].match(/,/g) || []).length === 1) parts = parts[0].split(',');
  else if (parts.length > 1 && !line.includes('\t') && !line.includes(';') && parts.some(p => /^-?\d+\.\d+,$/.test(p))) parts = parts.map(p => p.replace(/,$/, ''));
  const nums = [], names = [];
  for (const p of parts) { if (/^-?\d+([.,]\d+)?$/.test(p)) nums.push(+p.replace(',', '.')); else names.push(p.replace(/,$/, '')); }
  return { name: names.join(' '), nums };
}
function bcToWgs(line, src, cm, zone) {
  if (src === 'auto') { const g = GEO.parse(line); if (g) { const t0 = line.trim().split(/[\t;]+|\s+/)[0] || ''; return { p: g, name: /\d/.test(t0) ? '' : t0 }; } }
  const { name, nums } = bcLine(line);
  if (nums.length < 2) return null;
  let a = nums[nums.length - 2], b = nums[nums.length - 1];
  const nm = name || (nums.length > 2 ? String(nums[nums.length - 3]) : '');
  let s = src;
  if (s === 'auto') {
    if (Math.abs(a) <= 180 && Math.abs(b) <= 180) s = 'wgs';
    else if (Math.max(a, b) > 3500000) s = 'itrf3';
    else return null;
  }
  if (s === 'wgs') { if (a > 25 && a < 46 && b > 35 && b < 43) [a, b] = [b, a]; return Math.abs(a) <= 90 ? { p: [a, b], name: nm } : null; }
  if (b < a) [a, b] = [b, a]; // Y (doğu) küçük, X (kuzey) büyük
  if (s === 'itrf3' || s === 'ed503') return { p: GEO.fromTM3(a, b, cm, s === 'ed503' ? 'ed50' : 'itrf'), name: nm };
  if (s === 'utm' || s === 'ed50utm') return { p: GEO.fromUTM(zone, 'N', a, b, s === 'ed50utm' ? 'ed50' : 'wgs'), name: nm };
  return null;
}
function bcFromWgs(p, dst, cmT) {
  const r0 = v => Math.round(v * 100) / 100;
  if (dst === 'wgs') return `${p[0].toFixed(7)}, ${p[1].toFixed(7)}`;
  if (dst === 'dms') return `${GEO.dms(p[0], 'N', 'S')} ${GEO.dms(p[1], 'E', 'W')}`;
  if (dst === 'mgrs') return GEO.mgrs(p[0], p[1]);
  if (dst === 'itrf3' || dst === 'ed503') { const t = GEO.toTM3(p[0], p[1], dst === 'ed503' ? 'ed50' : 'itrf', cmT || null); return `Y ${r0(t.e).toFixed(2)}  X ${r0(t.n).toFixed(2)}  (DOM ${t.cm})`; }
  const u = GEO.toUTM(p[0], p[1], dst === 'ed50utm' ? 'ed50' : 'wgs'); return `${u.zone}${u.hemi} ${r0(u.e).toFixed(2)} ${r0(u.n).toFixed(2)}`;
}
function bcRender() {
  const src = $('#bcSrc').value;
  $('#bcCmW').style.display = /3$/.test(src) || src === 'auto' ? '' : 'none';
  $('#bcZoneW').style.display = /utm$/.test(src) ? '' : 'none';
  $('#bcCmTW').style.display = /3$/.test($('#bcDst').value) ? '' : 'none';
}
function bcRun() {
  const lines = $('#bcIn').value.split(/\r?\n/).filter(l => l.trim() && !/^sep=/i.test(l));
  if (!lines.length) { toast('Önce koordinatları yapıştır'); return; }
  const src = $('#bcSrc').value, dst = $('#bcDst').value, cm = +$('#bcCm').value, zone = +$('#bcZone').value, cmT = +$('#bcCmT').value || 0;
  bcRes = lines.map((l, i) => { const r = bcToWgs(l, src, cm, zone); return r && isFinite(r.p[0]) && isFinite(r.p[1]) ? { i: i + 1, inp: l.trim(), name: r.name || `${i + 1}`, p: r.p, out: bcFromWgs(r.p, dst, cmT) } : { i: i + 1, inp: l.trim(), err: true }; });
  const ok = bcRes.filter(r => !r.err).length;
  $('#bcOut').innerHTML = `<div class="hint">${ok} / ${bcRes.length} satır dönüştürüldü${ok < bcRes.length ? ' · <span class="err">' + (bcRes.length - ok) + ' satır anlaşılamadı</span>' : ''}</div>
    <div style="max-height:22rem;overflow:auto;border:1px solid var(--line);border-radius:.7rem;margin-top:.4rem">${bcRes.map(r => `<div class="kv" style="padding:.45rem .6rem;display:block"><div style="font-size:.75rem;color:var(--mute)">${r.i}. ${esc(r.name || '')} · ${esc(r.inp.slice(0, 60))}</div><div style="font-weight:600;font-variant-numeric:tabular-nums;${r.err ? 'color:var(--bad)' : ''}">${r.err ? 'Anlaşılamadı' : esc(r.out)}</div></div>`).join('')}</div>
    <div class="row" style="margin-top:.6rem"><button class="btn soft sm" id="bcCopy">${ICON.copy} Kopyala</button><button class="btn soft sm" id="bcCsv">Excel</button><button class="btn soft sm" id="bcMap">${ICON.map} Harita</button><button class="btn soft sm" id="bcSave">Kaydet</button></div>`;
  const good = () => bcRes.filter(r => !r.err);
  $('#bcCopy').onclick = () => copy(good().map(r => `${r.name}\t${r.out}`).join('\n'), `${good().length} satır kopyalandı`);
  $('#bcCsv').onclick = () => { const q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"'; saveFile(`oedas-donusum-${stamp()}.csv`, 'text/csv', '﻿sep=;\r\n' + [['No', 'Ad', 'Giriş', 'Enlem', 'Boylam', BC_DST[$('#bcDst').value]].map(q).join(';'), ...bcRes.map(r => [r.i, r.name, r.inp, r.err ? '' : r.p[0].toFixed(7), r.err ? '' : r.p[1].toFixed(7), r.err ? 'HATA' : r.out].map(q).join(';'))].join('\r\n')); };
  $('#bcMap').onclick = async () => {
    const F = good().map(r => ({ k: 'pt', n: r.name, pts: [r.p], c: '#ca8a04' })); if (!F.length) return;
    F.forEach(f => f.bb = [f.pts[0][0], f.pts[0][1], f.pts[0][0], f.pts[0][1]]);
    const all = F.map(f => f.pts[0]), bb = [Math.min(...all.map(p => p[0])), Math.min(...all.map(p => p[1])), Math.max(...all.map(p => p[0])), Math.max(...all.map(p => p[1]))];
    const o = { id: uid(), name: `Dönüştürülen liste ${new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}`, vis: true, ts: Date.now(), bb, col: '#ca8a04', cnt: { pt: F.length, ln: 0, pg: 0 } };
    await IDB.put('ovl_' + o.id, F); OVL.set(o.id, F); overlays.unshift(o); saveOvl(); go('harita'); MAP.fit(all);
  };
  $('#bcSave').onclick = async () => {
    const G = good(); if (!G.length) return;
    const r = await formDlg(`${G.length} nokta kaydedilsin`, [{ k: 'project', label: 'Proje', v: S.lastProj || '', list: projects() }, { k: 'type', label: 'Tip', sel: typeOpts(), v: 'diger' }], 'Kaydet');
    if (!r) return; let n = 0;
    G.forEach(x => { if (findSaved(x.p[0], x.p[1])) return; saved.push({ id: uid(), name: x.name, type: r.type, project: r.project, note: x.inp, lat: x.p[0], lon: x.p[1], addr: '', alt: null, acc: null, photos: [], ts: Date.now() }); n++; });
    saveSaved(); MAP.render(); toast(`${n} nokta kaydedildi`);
  };
}

/* ---------- 4.0: DAHA ÖNCE İŞARETLİ UYARISI ---------- */
async function knownFaults() {
  const K = [];
  saved.forEach(s => { if (isOpen(s)) K.push({ lat: s.lat, lon: s.lon, n: s.name, d: s.statusTs || s.ts }); });
  for (const t of tours.slice(0, 40)) {
    const d = await tourData(t.id); if (!d) continue;
    const cnt = {};
    d.marks.forEach(m => {
      cnt[m.ti] = (cnt[m.ti] || 0) + 1;
      if (K.some(q => GEO.distance([q.lat, q.lon], [m.lat, m.lon]) < 12)) return;
      if (saved.some(s => s.status === 'onarildi' && GEO.distance([s.lat, s.lon], [m.lat, m.lon]) < 15)) return;
      K.push({ lat: m.lat, lon: m.lon, n: `${d.types[m.ti].n} ${cnt[m.ti]} · ${new Date(m.t).toLocaleDateString('tr-TR', { day: '2-digit', month: 'short' })}`, d: m.t });
    });
  }
  return K;
}
let trWarnT = null;
function tourWarn(name, dist, buzz) {
  const w = $('#trWarn'); if (!w) return;
  w.innerHTML = `⚠ <b>Daha önce işaretlendi:</b> ${esc(name)} · ${Math.round(dist)} m`; w.classList.add('on');
  if (buzz) { vibrate(500); beep(440, 220); setTimeout(() => beep(440, 220), 300); }
  clearTimeout(trWarnT); trWarnT = setTimeout(() => w.classList.remove('on'), 9000);
}
function tourCheckNear(lat, lon) {
  if (!S.nearAlert || !TOUR.known) return;
  TOUR.known.forEach((k, i) => {
    if (TOUR.alerted.has(i)) return;
    const d = GEO.distance([lat, lon], [k.lat, k.lon]);
    if (d <= (S.nearDist || 25)) { TOUR.alerted.add(i); tourWarn(k.n, d, true); }
  });
}
