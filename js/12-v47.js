/* OEDAŞ Pusula — 12-v47 (tools/bol.py ile index.html'den ayrıldı) */
/* ===== 4.7 ===== */
/* ---------- CBS DİREK KATMANI ----------
   Direkler IDB 'cbs_poles' içinde: [{id, h (hat/fider), t (tip), tr (trafo), m (mahalle), la, lo}]
   Bilgi: localStorage kd_cbs = {n, file, crs, ts, hats:{ad:sayı}}. Yedeğe girmez (şirket verisi; dosyadan yeniden yüklenir). */
var CBS = { meta: store.get('cbs', null), poles: [], grid: new Map(), byId: new Map() };
var CBS_CELL = 0.002;
const cbsKey = (la, lo) => Math.floor(la / CBS_CELL) + '_' + Math.floor(lo / CBS_CELL);
function cbsIndex(arr) {
  CBS.poles = arr || []; CBS.grid = new Map(); CBS.byId = new Map();
  for (const p of CBS.poles) {
    const k = cbsKey(p.la, p.lo); let c = CBS.grid.get(k); if (!c) CBS.grid.set(k, c = []); c.push(p);
    CBS.byId.set(String(p.id).toLocaleUpperCase('tr'), p);
  }
}
function cbsLoad() { return IDB.get('cbs_poles').then(a => { cbsIndex(a || []); MAP.render && MAP.render(); }).catch(() => { }); }
function cbsNear(la, lo, R) {
  if (!CBS.poles.length) return [];
  const ci = Math.floor(la / CBS_CELL), cj = Math.floor(lo / CBS_CELL), n = Math.ceil(R / 150) + 1, out = [];
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
    const c = CBS.grid.get((ci + i) + '_' + (cj + j)); if (!c) continue;
    for (const p of c) { const d = GEO.distance([la, lo], [p.la, p.lo]); if (d <= R) out.push(Object.assign({ d }, p)); }
  }
  return out.sort((a, b) => a.d - b.d);
}
function cbsInView(tl, br) {
  const out = [], i0 = Math.floor(br[0] / CBS_CELL), i1 = Math.floor(tl[0] / CBS_CELL), j0 = Math.floor(tl[1] / CBS_CELL), j1 = Math.floor(br[1] / CBS_CELL);
  if ((i1 - i0 + 1) * (j1 - j0 + 1) > 4000) return out;
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const c = CBS.grid.get(i + '_' + j); if (c) for (const p of c) out.push(p); }
  return out;
}
const cbsMinZ = () => 14.5;
function cbsDraw(toScr, fromScr, W, H, z) {
  const jv = JOBV ? jobById(JOBV) : null, G = jv && jv.hat ? jobProgress(jv) : null;
  if (!G && (S.cbsShow === false || !CBS.poles.length || z < cbsMinZ())) return { svg: '', h: '' };
  if (G && z < 9.5) return { svg: '', h: '' };
  let V;
  if (G) { const a = fromScr(-20, -20), c = fromScr(W + 20, H + 20); V = G.all.filter(p => p.la <= a[0] && p.la >= c[0] && p.lo >= a[1] && p.lo <= c[1]); }
  else V = cbsInView(fromScr(-20, -20), fromScr(W + 20, H + 20));
  if (V.length > 2500) return { svg: '', h: '' };
  const linked = G ? new Set(G.done.map(p => p.id)) : new Set(saved.filter(s => s.cbs && (s.ops || []).length).map(s => s.cbs)); let svg = '', h = '';
  const r = (z >= 17 ? 5.5 : z >= 16 ? 4.5 : z >= 13 ? 3.5 : 2.6) + (G && z >= 13 ? 1 : 0), lab = z >= 17.5 && V.length < 300;
  for (const p of V) {
    const q = toScr(p.la, p.lo);
    if (p.w) svg += `<circle cx="${q[0].toFixed(1)}" cy="${q[1].toFixed(1)}" r="${r + 4}" fill="none" stroke="#dc2626" stroke-width="2.4"/>`;
    svg += `<circle cx="${q[0].toFixed(1)}" cy="${q[1].toFixed(1)}" r="${r}" fill="${linked.has(p.id) ? '#16a34a' : G ? '#94a3b8' : '#0f766e'}" stroke="#fff" stroke-width="${r < 3 ? 1 : 1.6}"/>`;
    if (lab) svg += `<text x="${(q[0] + r + 3).toFixed(1)}" y="${(q[1] + 4).toFixed(1)}" font-size="11" font-weight="700" fill="#0f172a" stroke="#fff" stroke-width="3" paint-order="stroke">${esc(p.id)}</text>`;
  }
  return { svg, h };
}
function cbsHit(toScr, fromScr, W, H, z, x, y) {
  if ((S.cbsShow === false && !JOBV) || !CBS.poles.length || z < (JOBV ? 11 : cbsMinZ())) return null;
  const g = fromScr(x, y); let best = null, bd = 18;
  for (const p of cbsNear(g[0], g[1], 200)) { const q = toScr(p.la, p.lo), d = Math.hypot(q[0] - x, q[1] - y); if (d < bd) { bd = d; best = p; } }
  return best;
}
function cbsFind(q) {
  if (!CBS.poles.length || !q) return null;
  const k = String(q).trim().toLocaleUpperCase('tr'); return CBS.byId.get(k) || null;
}
function cbsSearch(q, max = 25) {
  const k = String(q || '').trim().toLocaleUpperCase('tr'); if (!k) return [];
  const out = []; for (const p of CBS.poles) { if (String(p.id).toLocaleUpperCase('tr').includes(k) || (p.h && p.h.toLocaleUpperCase('tr').includes(k))) { out.push(p); if (out.length >= max) break; } }
  return out;
}
const cbsDesc = p => [p.h, p.t, p.tr ? 'Trafo: ' + p.tr : '', p.m].filter(Boolean).join(' · ');
function cbsPoleOf(s) { return s && s.cbs ? (CBS.byId.get(String(s.cbs).toLocaleUpperCase('tr')) || Object.assign({ id: s.cbs, la: s.lat, lo: s.lon }, s.cbsInfo || {})) : null; }

/* --- Dosya okuma --- */
async function unzipAll(buf) {
  const u8 = new Uint8Array(buf), dv = new DataView(buf), out = {};
  let eocd = -1; for (let i = u8.length - 22; i >= Math.max(0, u8.length - 70000); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('Zip dosyası okunamadı');
  let p = dv.getUint32(eocd + 16, true); const n = dv.getUint16(eocd + 10, true);
  for (let i = 0; i < n; i++) {
    const flag = dv.getUint16(p + 8, true), method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lho = dv.getUint32(p + 42, true);
    const nb = u8.subarray(p + 46, p + 46 + nl); let name; try { name = new TextDecoder(flag & 0x800 ? 'utf-8' : 'ibm857', { fatal: false }).decode(nb); } catch { name = new TextDecoder().decode(nb); }
    p += 46 + nl + el + cl;
    if (name.endsWith('/')) continue;
    const lnl = dv.getUint16(lho + 26, true), lel = dv.getUint16(lho + 28, true), start = lho + 30 + lnl + lel, data = u8.subarray(start, start + csize);
    if (method === 0) out[name] = data;
    else if (method === 8) out[name] = new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
  }
  return out;
}
const zipPick = (Z, re) => { const k = Object.keys(Z).filter(n => re.test(n) && !/__MACOSX/.test(n)).sort()[0]; return k ? Z[k] : null; };
function decodeText(u8, cp) {
  if (cp) { try { return new TextDecoder(cp).decode(u8); } catch { } }
  const t = new TextDecoder('utf-8').decode(u8); if (!t.includes('�')) return t;
  try { return new TextDecoder('windows-1254').decode(u8); } catch { return t; }
}
function readShp(shp, dbf, cpg) {
  const dv = new DataView(shp.buffer, shp.byteOffset, shp.byteLength), pts = [];
  let o = 100;
  while (o + 8 <= shp.byteLength) {
    const len = dv.getInt32(o + 4, false) * 2, c = o + 8, t = dv.getInt32(c, true);
    if (t === 1 || t === 11 || t === 21) pts.push([dv.getFloat64(c + 4, true), dv.getFloat64(c + 12, true)]);
    else if ((t === 8 || t === 18 || t === 28) && dv.getInt32(c + 36, true) > 0) pts.push([dv.getFloat64(c + 40, true), dv.getFloat64(c + 48, true)]);
    else pts.push(null);
    o = c + len;
  }
  const props = [];
  if (dbf) {
    const d = new DataView(dbf.buffer, dbf.byteOffset, dbf.byteLength), nr = d.getUint32(4, true), hl = d.getUint16(8, true), rl = d.getUint16(10, true), F = [];
    for (let f = 32; f < hl - 1 && dbf[f] !== 0x0d; f += 32) { let e = f; while (e < f + 11 && dbf[e]) e++; F.push({ n: decodeText(dbf.subarray(f, e), cpg).trim(), l: dbf[f + 16] }); }
    for (let r = 0; r < nr; r++) {
      const b = hl + r * rl; if (dbf[b] === 0x2a) { props.push(null); continue; }
      let q = b + 1; const pr = {};
      for (const f of F) { pr[f.n] = decodeText(dbf.subarray(q, q + f.l), cpg).trim(); q += f.l; }
      props.push(pr);
    }
  }
  return pts.map((p, i) => p && props[i] !== null ? { a: p[0], b: p[1], props: props[i] || {} } : null).filter(Boolean);
}
function readGeoJSON(j) {
  const out = []; let crs = j.crs && j.crs.properties && j.crs.properties.name || '';
  const add = (c, pr) => { if (Array.isArray(c) && isFinite(c[0]) && isFinite(c[1])) out.push({ a: +c[0], b: +c[1], props: pr || {} }); };
  for (const f of (j.type === 'FeatureCollection' ? j.features : [j])) {
    const g = f && f.geometry; if (!g) continue;
    if (g.type === 'Point') add(g.coordinates, f.properties); else if (g.type === 'MultiPoint') add(g.coordinates[0], f.properties);
  }
  return { rows: out, prj: crs, geo: true };
}
function readKMLPoles(t) {
  const doc = new DOMParser().parseFromString(t, 'application/xml'), out = [];
  doc.querySelectorAll('Placemark').forEach(pm => {
    const c = pm.querySelector('Point coordinates'); if (!c) return;
    const [lo, la] = c.textContent.trim().split(/[\s,]+/).map(Number), pr = {};
    const nm = pm.querySelector('name'); if (nm) pr.name = nm.textContent.trim();
    pm.querySelectorAll('Data').forEach(d => { const v = d.querySelector('value'); pr[d.getAttribute('name')] = v ? v.textContent.trim() : ''; });
    pm.querySelectorAll('SimpleData').forEach(d => pr[d.getAttribute('name')] = d.textContent.trim());
    out.push({ a: lo, b: la, props: pr });
  });
  return { rows: out, geo: true, prj: 'WGS84' };
}
function readCSVTable(t) {
  const lines = t.replace(/^﻿/, '').split(/\r?\n/).filter(l => l.trim() && !/^sep=/i.test(l));
  if (lines.length < 2) return { cols: [], rows: [] };
  const h0 = lines[0], sep = h0.includes('\t') ? '\t' : (h0.match(/;/g) || []).length >= (h0.match(/,/g) || []).length ? ';' : ',';
  const split = l => { const o = []; let cur = '', q = false; for (let i = 0; i < l.length; i++) { const ch = l[i]; if (q) { if (ch === '"' && l[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; } else if (ch === '"') q = true; else if (ch === sep) { o.push(cur); cur = ''; } else cur += ch; } o.push(cur); return o.map(x => x.trim()); };
  const cols = split(h0).map((c, i) => c || 'Sütun ' + (i + 1));
  return { cols, rows: lines.slice(1).map(l => { const c = split(l), pr = {}; cols.forEach((k, i) => pr[k] = c[i] ?? ''); return pr; }) };
}
async function readXlsxTable(buf) {
  const Z = await unzipAll(buf), dec = u => new TextDecoder().decode(u);
  const ss = []; const ssf = Z['xl/sharedStrings.xml'];
  if (ssf) new DOMParser().parseFromString(dec(ssf), 'application/xml').querySelectorAll('si').forEach(si => ss.push([...si.querySelectorAll('t')].map(t => t.textContent).join('')));
  const sh = Object.keys(Z).filter(n => /^xl\/worksheets\/sheet\d+\.xml$/.test(n)).sort((a, b) => parseInt(a.match(/\d+/)) - parseInt(b.match(/\d+/)))[0];
  if (!sh) throw new Error('Excel sayfası bulunamadı');
  const doc = new DOMParser().parseFromString(dec(Z[sh]), 'application/xml'), grid = [];
  const colIdx = r => { const m = /^([A-Z]+)/.exec(r || ''); if (!m) return -1; let n = 0; for (const ch of m[1]) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };
  doc.querySelectorAll('sheetData row').forEach(row => {
    const R = []; let k = 0;
    row.querySelectorAll('c').forEach(c => {
      const i = colIdx(c.getAttribute('r')); if (i >= 0) k = i;
      const t = c.getAttribute('t'), v = c.querySelector('v'), is = c.querySelector('is');
      R[k++] = t === 's' ? (ss[+(v && v.textContent)] ?? '') : t === 'inlineStr' ? (is ? [...is.querySelectorAll('t')].map(x => x.textContent).join('') : '') : (v ? v.textContent : '');
    });
    grid.push(R);
  });
  const hi = grid.findIndex(r => r && r.filter(x => x !== undefined && String(x).trim()).length >= 2); if (hi < 0) return { cols: [], rows: [] };
  const cols = Array.from({ length: grid[hi].length }, (_, i) => String(grid[hi][i] ?? '').trim() || 'Sütun ' + (i + 1));
  return { cols, rows: grid.slice(hi + 1).filter(r => r && r.some(x => String(x ?? '').trim())).map(r => { const pr = {}; cols.forEach((k, i) => pr[k] = String(r[i] ?? '').trim()); return pr; }) };
}
async function readCbsFile(file) {
  const low = file.name.toLowerCase(), buf = await file.arrayBuffer(), u8 = new Uint8Array(buf);
  if (low.endsWith('.zip')) {
    const Z = await unzipAll(buf);
    const shp = zipPick(Z, /\.shp$/i);
    if (shp) { const cpgF = zipPick(Z, /\.cpg$/i), prjF = zipPick(Z, /\.prj$/i); const cp = cpgF ? new TextDecoder().decode(cpgF).trim().replace(/^(\d{3,4})$/, 'windows-$1').replace(/^ANSI 1254$/i, 'windows-1254') : ''; return { rows: readShp(shp, zipPick(Z, /\.dbf$/i), cp), prj: prjF ? new TextDecoder().decode(prjF) : '', geo: true }; }
    const gj = zipPick(Z, /\.(geo)?json$/i); if (gj) return readGeoJSON(JSON.parse(decodeText(gj)));
    const km = zipPick(Z, /\.kml$/i); if (km) return readKMLPoles(decodeText(km));
    const cs = zipPick(Z, /\.(csv|txt)$/i); if (cs) return readCSVTable(decodeText(cs));
    throw new Error('Zip içinde direk dosyası bulunamadı (shp, geojson, kml veya csv olmalı)');
  }
  if (low.endsWith('.shp')) throw new Error('Shapefile tek başına okunamaz. .shp, .dbf, .prj (ve varsa .cpg) dosyalarını birlikte zip yapıp yükle.');
  if (low.endsWith('.kmz')) return readKMLPoles(await unzipFirstKml(buf));
  if (low.endsWith('.kml')) return readKMLPoles(decodeText(u8));
  if (low.endsWith('.xlsx')) return readXlsxTable(buf);
  if (low.endsWith('.xls')) throw new Error('Eski Excel (.xls) okunamıyor. Excel\'de "Farklı kaydet → Excel Çalışma Kitabı (.xlsx)" ya da "CSV" seçip yükle.');
  const t = decodeText(u8);
  if (/\.(geo)?json$/.test(low) || t.trim().startsWith('{')) return readGeoJSON(JSON.parse(t));
  return readCSVTable(t);
}

/* --- Koordinat sistemi --- */
var CBS_CRS = { wgs: 'WGS84 enlem / boylam', 'itrf:30': 'ITRF96 TM3 · DOM 30', 'itrf:27': 'ITRF96 TM3 · DOM 27', 'itrf:33': 'ITRF96 TM3 · DOM 33', 'ed50:30': 'ED50 TM3 · DOM 30', 'ed50:27': 'ED50 TM3 · DOM 27', 'ed50:33': 'ED50 TM3 · DOM 33', 'utm:35': 'WGS84 UTM 35', 'utm:36': 'WGS84 UTM 36', 'ed50utm:35': 'ED50 UTM 35', 'ed50utm:36': 'ED50 UTM 36' };
function crsToLL(e, n, crs) {
  if (crs === 'wgs') return [n, e];
  const [k, v] = crs.split(':');
  if (k === 'itrf' || k === 'ed50') return GEO.fromTM3(e, n, +v, k === 'ed50' ? 'ed50' : '');
  return GEO.fromUTM(+v, 'N', e, n, k === 'ed50utm' ? 'ed50' : '');
}
const inOedas = ll => ll && ll[0] > 37.3 && ll[0] < 41.2 && ll[1] > 28 && ll[1] < 32.3;
const inTR = ll => ll && ll[0] > 35.7 && ll[0] < 42.3 && ll[1] > 25.5 && ll[1] < 45;
function crsFromPrj(t) {
  t = String(t || ''); if (!t) return null;
  const ep = /EPSG:{1,2}(\d{4,5})/i.exec(t);
  if (ep) return ({ 4326: 'wgs', 4258: 'wgs', 5253: 'itrf:27', 5254: 'itrf:30', 5255: 'itrf:33', 2319: 'ed50:27', 2320: 'ed50:30', 2321: 'ed50:33', 32635: 'utm:35', 32636: 'utm:36', 23035: 'ed50utm:35', 23036: 'ed50utm:36' })[ep[1]] || null;
  if (/^GEOGCS/i.test(t.trim()) || /^WGS ?84$/i.test(t.trim())) return 'wgs';
  const ed = /European_1950|ED50|ED_1950|International_1924/i.test(t);
  const z = /UTM[^0-9]{0,12}(3[56])/i.exec(t) || /zone[_ ]?(3[56])/i.exec(t);
  if (z) return (ed ? 'ed50utm:' : 'utm:') + z[1];
  const cm = /central_meridian"?\s*,\s*(2[47]|3[0369])(\.0+)?\b/i.exec(t) || /TM ?(27|30|33)\b/i.exec(t);
  if (cm) return (ed ? 'ed50:' : 'itrf:') + cm[1];
  return null;
}
const median = a => { const s = a.filter(isFinite).slice().sort((x, y) => x - y); return s.length ? s[s.length >> 1] : NaN; };
function cbsGuess(cols, rows) {
  const nz = c => String(c).toLocaleLowerCase('tr').replace(/ı/g, 'i').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ş/g, 's').replace(/ö/g, 'o').replace(/ç/g, 'c').replace(/[\s_.\-()]+/g, '');
  const used = new Set();
  const nm = (...res) => { for (const re of res) { const c = cols.find(c => !used.has(c) && re.test(nz(c))); if (c) return c; } return null; };
  const num = c => median(rows.slice(0, 200).map(r => parseFloat(String(r[c] ?? '').replace(',', '.'))));
  const g = {};
  g.lat = nm(/^(lat|latitude|enlem|enl)$/); g.lon = nm(/^(lon|lng|long|longitude|boylam|boy)$/);
  g.e = nm(/^(y|saga|sagadeger|east|easting|dogu|e|ykoord|ykoordinat|koordinaty|ydegeri|pointy|ycoord)$/);
  g.n = nm(/^(x|yukari|yukarideger|north|northing|kuzey|n|xkoord|xkoordinat|koordinatx|xdegeri|pointx|xcoord)$/);
  [g.lat, g.lon, g.e, g.n].forEach(c => c && used.add(c));
  g.h = nm(/(fider|feeder|hatadi|hatismi|^hat$|^hatt?i?$|enh|sebeke|cikis)/, /(hat|line)/); g.h && used.add(g.h);
  g.tr = nm(/(trafo|transformer)/); g.tr && used.add(g.tr);
  g.m = nm(/(mahalle|^mah$|^mahadi$|koy|mevki|semt|ilce)/); g.m && used.add(g.m);
  g.t = nm(/(direktip|tipi?$|turu$|^tur$|cinsi?$|type|malzeme)/); g.t && used.add(g.t);
  g.id = nm(/^(direkno|direknumarasi|direkadi|direkid|direkkodu|tesisno|tesisid|tesiskodu|tesisnumarasi|varlikno|assetid|poleid|poleno)$/, /(direk|tesis|pole).*(no|id|kod|numara|ad)/, /^(no|numara|kod|kodu|ad|adi|name|isim|label|etiket|id)$/);
  if (g.lat && g.lon) { g.e = g.lon; g.n = g.lat; }
  if (!g.e || !g.n) { const nc = cols.filter(c => isFinite(num(c)) && Math.abs(num(c)) > 20 && c !== g.id); if (nc.length >= 2) { g.e = g.e || nc[0]; g.n = g.n || nc.find(c => c !== g.e); } }
  if (g.e && g.n) {
    const ve = num(g.e), vn = num(g.n);
    if (Math.abs(ve) > 1e6 && Math.abs(vn) < 1e6) [g.e, g.n] = [g.n, g.e]; // kuzey değeri her zaman 4 milyon civarı
    else if (Math.abs(ve) <= 180 && Math.abs(vn) <= 180 && !(g.lat && g.lon) && ve > vn) [g.e, g.n] = [g.n, g.e]; // OEDAŞ bölgesinde enlem > boylam
  }
  if (g.id && [g.e, g.n].includes(g.id)) g.id = null;
  return g;
}
function cbsAutoCrs(sample, prjCrs) {
  if (!sample.length) return 'wgs';
  if (sample.every(s => Math.abs(s[0]) <= 180 && Math.abs(s[1]) <= 90)) return 'wgs';
  const c = [median(sample.map(s => s[0])), median(sample.map(s => s[1]))];
  if (prjCrs && prjCrs !== 'wgs') return prjCrs;
  // TM3 dilimi ±1,5° olduğu için doğu değeri 500.000'den 140 km'den fazla uzaksa veri UTM'dir
  const C = Math.abs(c[0] - 500000) > 140000 ? ['utm:35', 'utm:36'] : ['itrf:30', 'itrf:27', 'itrf:33', 'utm:36', 'utm:35'];
  return C.find(k => inOedas(crsToLL(c[0], c[1], k))) || C.find(k => inTR(crsToLL(c[0], c[1], k))) || 'itrf:30';
}

/* --- Yükleme akışı --- */
function cbsPickFile() {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.zip,.geojson,.json,.kml,.kmz,.csv,.txt,.xlsx,.xls,.shp'; inp.style.display = 'none'; document.body.appendChild(inp);
  inp.onchange = async () => { const f = inp.files[0]; inp.remove(); if (f) cbsImportFile(f); };
  inp.click();
}
async function cbsImportFile(file) {
  toast('Dosya okunuyor…');
  let D; try { D = await readCbsFile(file); } catch (e) { dialog(`<h3>Dosya okunamadı</h3><div class="hint" style="margin-top:0">${esc(e.message || String(e))}</div><div class="row"><button class="btn" data-r="1">Tamam</button></div>`, d => d.querySelector('[data-r]').onclick = () => closeDlg(1)); return; }
  let cols, rows, geo = !!D.geo;
  if (geo) { rows = D.rows.map(r => Object.assign({ __e: r.a, __n: r.b }, r.props)); cols = [...new Set(D.rows.flatMap(r => Object.keys(r.props)))]; }
  else { rows = D.rows; cols = D.cols; }
  if (!rows.length) { toast('Dosyada direk bulunamadı'); return; }
  const simsek = simsekPrep(cols, rows); if (simsek) cols = [...simsek, ...cols];
  const g = cbsGuess(cols, rows), prj = crsFromPrj(D.prj);
  if (simsek) Object.assign(g, { id: SIM.id, h: SIM.h, t: SIM.t, tr: SIM.tr, m: SIM.m });
  const opt = (sel, none = true) => (none ? '<option value="">— yok —</option>' : '') + cols.map(c => { const ex = rows.find(r => String(r[c] ?? '').trim()); return `<option value="${esc(c)}" ${c === sel ? 'selected' : ''}>${esc(c)}${ex ? ' (örn. ' + esc(String(ex[c]).slice(0, 18)) + ')' : ''}</option>`; }).join('');
  const have = CBS.poles.length;
  const res = await dialog(`<h3>CBS direkleri · ${rows.length.toLocaleString('tr-TR')} kayıt</h3><div class="hint" style="margin-top:0">${esc(file.name)}${D.prj ? ' · koordinat bilgisi dosyada var' : ''}${simsek ? '<br><b style="color:#0f766e">✔ ŞİMŞEK dosyası tanındı; sütunlar hazır seçildi.</b>' : ''}</div>
    <div style="max-height:58vh;overflow-y:auto">
    ${geo ? '' : `<label class="lbl">Doğu değeri sütunu (Y / sağa / boylam)</label><select id="cE">${opt(g.e, false)}</select><label class="lbl">Kuzey değeri sütunu (X / yukarı / enlem)</label><select id="cN">${opt(g.n, false)}</select>`}
    <label class="lbl">Koordinat sistemi</label><select id="cCrs">${Object.entries(CBS_CRS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select>
    <div class="hint" id="cPrev" style="margin:.4rem 0 .2rem"></div>
    <label class="lbl">Direk numarası sütunu</label><select id="cId">${opt(g.id)}</select>
    <label class="lbl">Hat / fider sütunu</label><select id="cH">${opt(g.h)}</select>
    <label class="lbl">Direk tipi sütunu</label><select id="cT">${opt(g.t)}</select>
    <label class="lbl">Trafo sütunu</label><select id="cTr">${opt(g.tr)}</select>
    <label class="lbl">Mahalle / köy sütunu</label><select id="cM">${opt(g.m)}</select>
    ${have ? `<label class="lbl">Mevcut ${have.toLocaleString('tr-TR')} direk</label><select id="cMode"><option value="add">Bunlara ekle (aynı numaralılar güncellenir)</option><option value="replace">Sil, yerine bunları koy</option></select>` : ''}
    </div><div class="row" style="margin-top:1rem"><button class="btn ghost" data-r="0">Vazgeç</button><button class="btn" data-r="1">Yükle</button></div>`, d => {
    const $d = s => d.querySelector(s);
    const pts = () => { const E = geo ? '__e' : $d('#cE').value, N = geo ? '__n' : $d('#cN').value; return rows.slice(0, 300).map(r => [parseFloat(String(r[E] ?? '').replace(',', '.')), parseFloat(String(r[N] ?? '').replace(',', '.'))]).filter(p => isFinite(p[0]) && isFinite(p[1])); };
    const prev = () => {
      const P = pts(); if (!P.length) { $d('#cPrev').innerHTML = '<span class="err">Seçili sütunlarda sayı yok</span>'; return; }
      const c = [median(P.map(p => p[0])), median(P.map(p => p[1]))], ll = crsToLL(c[0], c[1], $d('#cCrs').value);
      const ok = inOedas(ll), tr = inTR(ll), dm = me && ll ? GEO.distance([me.lat, me.lon], ll) : null;
      $d('#cPrev').innerHTML = !ll || !isFinite(ll[0]) ? '<span class="err">Bu koordinat sistemiyle çevrilemedi</span>'
        : `${ok ? '✔' : '⚠'} Direklerin ortası: ${ll[0].toFixed(5)}, ${ll[1].toFixed(5)}${dm != null ? ' · sana ' + GEO.fmtDist(dm) : ''}<br>${ok ? 'OEDAŞ bölgesinde görünüyor.' : tr ? '<span class="err">Türkiye içinde ama OEDAŞ bölgesi dışında. Koordinat sistemini kontrol et.</span>' : '<span class="err">Türkiye dışına düşüyor. Koordinat sistemi ya da sütunlar yanlış.</span>'}`;
    };
    const auto = () => { $d('#cCrs').value = cbsAutoCrs(pts(), prj); prev(); };
    $d('#cCrs').onchange = prev; if (!geo) { $d('#cE').onchange = auto; $d('#cN').onchange = auto; }
    auto();
    d.querySelectorAll('[data-r]').forEach(b => b.onclick = () => {
      if (b.dataset.r !== '1') return closeDlg(null);
      closeDlg({ X: simsek ? SIM.x : '', W: simsek ? SIM.w : '', E: geo ? '__e' : $d('#cE').value, N: geo ? '__n' : $d('#cN').value, crs: $d('#cCrs').value, id: $d('#cId').value, h: $d('#cH').value, t: $d('#cT').value, tr: $d('#cTr').value, m: $d('#cM').value, mode: $d('#cMode') ? $d('#cMode').value : 'replace' });
    });
  });
  if (!res) return;
  toast('Direkler işleniyor…');
  const v = (r, k) => k ? String(r[k] ?? '').trim() : '';
  const out = []; let bad = 0, k = 0; const seenId = new Set();
  for (const r of rows) {
    const e = parseFloat(String(r[res.E] ?? '').replace(',', '.')), n = parseFloat(String(r[res.N] ?? '').replace(',', '.'));
    if (!isFinite(e) || !isFinite(n)) { bad++; continue; }
    const ll = crsToLL(e, n, res.crs); if (!ll || !inTR(ll)) { bad++; continue; }
    k++; let id = v(r, res.id) || 'CBS-' + k; if (seenId.has(id)) id = `${id} (${k})`; seenId.add(id);
    const P = { id, h: v(r, res.h), t: v(r, res.t), tr: v(r, res.tr), m: v(r, res.m), la: +ll[0].toFixed(7), lo: +ll[1].toFixed(7) };
    if (v(r, res.X)) P.x = v(r, res.X); if (v(r, res.W)) P.w = v(r, res.W);
    out.push(P);
  }
  if (!out.length) { toast('Geçerli koordinatlı direk yok'); return; }
  let all = out;
  if (res.mode === 'add' && CBS.poles.length) { const m = new Map(CBS.poles.map(p => [p.id, p])); out.forEach(p => m.set(p.id, p)); all = [...m.values()]; }
  try { await IDB.put('cbs_poles', all); } catch (e) { toast('Kaydedilemedi: telefonda yer yok'); return; }
  cbsIndex(all);
  const hats = {}; all.forEach(p => { const h = p.h || '(hat bilgisi yok)'; hats[h] = (hats[h] || 0) + 1; });
  CBS.meta = { n: all.length, file: file.name, crs: res.crs, ts: Date.now(), hats }; store.set('cbs', CBS.meta);
  S.cbsShow = true; saveS(); MAP.render();
  await dialog(`<h3>✔ ${out.length.toLocaleString('tr-TR')} direk yüklendi</h3><div class="hint" style="margin-top:0">${bad ? `${bad} satır koordinatı olmadığı ya da Türkiye dışına düştüğü için atlandı. ` : ''}Toplam ${all.length.toLocaleString('tr-TR')} direk. Haritada yakınlaşınca yeşil-mavi noktalar olarak görünür; "işlem ekle" dediğinde en yakın direk kendiliğinden seçilir.</div>
    <div class="row"><button class="btn ghost" data-r="0">Tamam</button><button class="btn" data-r="1">Haritada göster</button></div>`, d => d.querySelectorAll('[data-r]').forEach(b => b.onclick = () => closeDlg(b.dataset.r === '1')))
    .then(go2 => { if (go2) cbsShowAll(out); else cbsSheet(); });
}
function cbsShowAll(list) {
  const L = list || CBS.poles; if (!L.length) return;
  closeSheet(); go('harita');
  const la = L.map(p => p.la), lo = L.map(p => p.lo);
  setTimeout(() => { MAP.fit([[Math.min(...la), Math.min(...lo)], [Math.max(...la), Math.max(...lo)]]); }, 80);
}
function cbsGo(p) { closeSheet(); go('harita'); setTimeout(() => MAP.select({ lat: p.la, lon: p.lo, cbs: p.id }, true), 80); }
function cbsSheet() {
  const M = CBS.meta, n = CBS.poles.length;
  openSheet('CBS direkleri', n ? `<div class="card"><h2>Yüklü direkler</h2>
      <div class="kv"><span>Direk sayısı</span><span>${n.toLocaleString('tr-TR')}</span></div>
      ${M ? `<div class="kv"><span>Dosya</span><span>${esc(M.file || '')}</span></div><div class="kv"><span>Koordinat sistemi</span><span>${esc(CBS_CRS[M.crs] || M.crs || '')}</span></div><div class="kv"><span>Yüklenme</span><span>${fmtDate(M.ts)}</span></div>` : ''}
      <div class="sw" id="cbShow"><div class="tx"><div>Haritada göster</div><div class="t2">Yakınlaşınca görünür; işlem yapılmış direkler yeşil</div></div><div class="tog ${S.cbsShow !== false ? 'on' : ''}"></div></div></div>
    <div class="card"><h2>Direk ara</h2><input id="cbQ" placeholder="Direk numarası ya da hat adı" autocomplete="off"><div class="list" id="cbR"></div></div>
    ${M && M.hats ? (() => { const D = opPoleIds(() => true), cnt = {}; CBS.poles.forEach(p => { if (D.has(String(p.id).toLocaleUpperCase('tr'))) { const h = p.h || '(hat bilgisi yok)'; cnt[h] = (cnt[h] || 0) + 1; } }); return `<div class="card list"><h2>Hatlar · kontrol edilen direk</h2>${Object.entries(M.hats).sort((a, b) => b[1] - a[1]).slice(0, 30).map(([h, c]) => { const k = cnt[h] || 0, pc = Math.round(k / c * 100); return `<div class="it" data-h="${esc(h)}"><div class="tx"><div class="t1">${esc(h)}</div><div class="prog" style="margin-top:.3rem;height:.35rem"><i style="width:${pc}%;background:${pc >= 100 ? '#16a34a' : 'var(--acc)'}"></i></div></div><div class="rt">${k}/${c} ›</div></div>`; }).join('')}</div>`; })() : ''}
    <div class="row"><button class="btn soft sm" id="cbAdd">Dosya yükle</button><button class="btn danger sm" id="cbDel">${ICON.trash} Katmanı sil</button></div>`
    : `<div class="card"><div class="hint" style="margin-top:0">CBS biriminden gelen direk dosyasını yükle. Direkler haritada görünür; planlı bakımda "işlem ekle" dediğinde bulunduğun yere en yakın direk kendiliğinden seçilir ve işlem o direğin numarasıyla kaydedilir.</div>
      <div class="kv"><span>Desteklenen dosyalar</span><span style="text-align:right">Shapefile (zip), GeoJSON, KML/KMZ, Excel (.xlsx), CSV</span></div>
      <div class="kv"><span>Koordinat</span><span style="text-align:right">WGS84, ITRF96 TM3, ED50 TM3, UTM</span></div>
      <button class="btn" id="cbAdd" style="margin-top:.8rem">CBS dosyası yükle</button></div>`, b => {
    b.querySelector('#cbAdd').onclick = () => cbsPickFile();
    const sh = b.querySelector('#cbShow'); if (sh) sh.onclick = () => { S.cbsShow = S.cbsShow === false; saveS(); MAP.render(); cbsSheet(); };
    const q = b.querySelector('#cbQ'); if (q) q.oninput = () => {
      const R = cbsSearch(q.value); b.querySelector('#cbR').innerHTML = R.map(p => `<div class="it" data-p="${esc(p.id)}"><div class="ic" style="background:#0f766e;color:#fff">⚡</div><div class="tx"><div class="t1">${esc(p.id)}</div><div class="t2">${esc(cbsDesc(p) || '')}${me ? ' · ' + GEO.fmtDist(GEO.distance([me.lat, me.lon], [p.la, p.lo])) : ''}</div></div><div class="rt">›</div></div>`).join('') || (q.value.trim() ? '<div class="hint">Bulunamadı</div>' : '');
      b.querySelectorAll('#cbR [data-p]').forEach(e => e.onclick = () => cbsGo(cbsFind(e.dataset.p)));
    };
    b.querySelectorAll('[data-h]').forEach(e => e.onclick = () => { const h = e.dataset.h; cbsShowAll(CBS.poles.filter(p => (p.h || '(hat bilgisi yok)') === h)); });
    const del = b.querySelector('#cbDel'); if (del) del.onclick = async () => {
      if (!await confirmDlg('CBS direk katmanı silinsin mi? Kayıtlı işlemler silinmez.', 'Sil', true)) return;
      await IDB.del('cbs_poles').catch(() => { }); cbsIndex([]); CBS.meta = null; store.set('cbs', null); MAP.render(); cbsSheet(); toast('Katman silindi');
    };
  });
}
/* Direk için kayıt (saved) bul ya da oluştur */
function cbsSavedFor(p, j) {
  let s = saved.find(x => x.cbs && String(x.cbs).toLocaleUpperCase('tr') === String(p.id).toLocaleUpperCase('tr'));
  if (s) { if (!s.project && j) s.project = j.name; return s; }
  const ty = /trafo/i.test(p.t || '') ? 'trafo' : 'direk';
  s = newSaved({ lat: p.la, lon: p.lo, acc: null, alt: null, addr: '' }, { name: p.id, type: ty, project: j ? j.name : '' });
  s.cbs = p.id; s.cbsInfo = { h: p.h || '', t: p.t || '', tr: p.tr || '', m: p.m || '' }; if (p.x) s.cbsInfo.x = p.x; if (p.w) s.cbsInfo.w = p.w;
  if (p.h || p.tr) s.note = s.note || cbsDesc(p);
  saveSaved(); return s;
}
