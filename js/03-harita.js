/* OEDAŞ Pusula — 03-harita (tools/bol.py ile index.html'den ayrıldı) */
/* ---------- HARİTA ---------- */
const MAP = (() => {
  const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services/';
  const LAYERS0 = {
    osm: { n: 'Sokak', d: 'OpenStreetMap', url: [(z, x, y) => `https://tile.openstreetmap.org/${z}/${x}/${y}.png`], max: 19, dark: true, g: 'roadmap', attr: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> katkıcıları' },
    /* 4.5: CARTO katmanı arayüzden kaldırıldı */ _carto: { n: 'Sade sokak', d: 'CARTO Voyager', key: true, url: [(z, x, y) => `https://basemaps.cartocdn.com/rastertiles/voyager/${z}/${x}/${y}.png?key=${encodeURIComponent(S.cartoKey)}`], max: 20, dark: true, g: 'roadmap', attr: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> katkıcıları © <a href="https://carto.com/attributions">CARTO</a>' },
    sat: { n: 'Uydu', d: 'Esri World Imagery', url: [(z, x, y) => `${ESRI}World_Imagery/MapServer/tile/${z}/${y}/${x}`], max: 19, g: 'satellite', attr: 'Görüntü © Esri, Maxar, Earthstar Geographics' },
    hyb: { n: 'Uydu + yer adları', d: 'Esri görüntü ve etiket', url: [(z, x, y) => `${ESRI}World_Imagery/MapServer/tile/${z}/${y}/${x}`, (z, x, y) => `${ESRI}Reference/World_Boundaries_and_Places/MapServer/tile/${z}/${y}/${x}`, (z, x, y) => `${ESRI}Reference/World_Transportation/MapServer/tile/${z}/${y}/${x}`], max: 19, g: 'hybrid', attr: 'Görüntü ve etiketler © Esri, Maxar, Earthstar Geographics' },
    hgm: { n: 'HGM ortofoto', d: 'Harita Genel Müdürlüğü · hava fotoğrafı', key3: true, url: [(z, x, y) => `https://atlas.harita.gov.tr/webservis/ortofoto/${z}/${x}/${y}.png?apikey=${encodeURIComponent(S.hgmKey || '')}`], max: 19, g: 'satellite', attr: 'Ortofoto © Harita Genel Müdürlüğü (HGM Atlas)' },
    s2: { n: 'Sentinel-2 (güncel)', d: 'Copernicus uydu · son günlerin görüntüsü · 10 m', key2: true, url: [(z, x, y) => s2TileUrl(z, x, y)], max: 15, g: 'satellite', attr: 'Contains modified Copernicus Sentinel data ' + new Date().getFullYear() + ' · Sentinel Hub (CDSE)' },
    topo: { n: 'Topoğrafik', d: 'OpenTopoMap · eş yükselti', url: [(z, x, y) => `https://${'abc'[(x + y) % 3]}.tile.opentopomap.org/${z}/${x}/${y}.png`], max: 17, g: 'terrain', attr: 'Harita verisi © OpenStreetMap katkıcıları, SRTM · Stil © <a href="https://opentopomap.org">OpenTopoMap</a> (CC-BY-SA)' }
  };
  /* 4.12 sadeleştirme: Sentinel-2 ve HGM menüden gizli; kodu duruyor. Geri açmak için LAYER_HIDE'dan çıkar. */
  const LAYER_HIDE = { s2: 1, hgm: 1 };
  const LAYERS = Object.fromEntries(Object.entries(LAYERS0).filter(([k]) => k[0] !== '_' && !LAYER_HIDE[k]));
  if (LAYER_HIDE[S.layer]) { S.layer = 'sat'; try { saveS(); } catch (e) {} }
  const layerOK = k => LAYERS[k] && (!LAYERS[k].key || !!S.cartoKey) && (!LAYERS[k].key2 || !!S.s2Id) && (!LAYERS[k].key3 || !!S.hgmKey);
  let el, ov, mk, inited = false, W = 0, H = 0;
  let st = store.get('mapst', { lat: 39.0, lon: 35.2, z: 5.6 });
  let sel = null, line = null, trkLine = null, tourMk = null, autoDone = false; const tiles = new Map();
  const meas = { on: false, pts: [], closed: false };
  const proj = (lat, lon, z) => { const s = 256 * 2 ** z, sn = Math.sin(Math.max(-85.0511, Math.min(85.0511, lat)) * Math.PI / 180); return [(lon + 180) / 360 * s, (0.5 - Math.log((1 + sn) / (1 - sn)) / (4 * Math.PI)) * s]; };
  const unproj = (x, y, z) => { const s = 256 * 2 ** z, lon = x / s * 360 - 180, n = Math.PI - 2 * Math.PI * y / s; return [180 / Math.PI * Math.atan(Math.sinh(n)), lon]; };
  const toScr = (lat, lon) => { const c = proj(st.lat, st.lon, st.z), p = proj(lat, lon, st.z); return [p[0] - c[0] + W / 2, p[1] - c[1] + H / 2]; };
  const fromScr = (x, y) => { const c = proj(st.lat, st.lon, st.z); return unproj(c[0] + x - W / 2, c[1] + y - H / 2, st.z); };
  const L = () => (layerOK(S.layer) ? LAYERS[S.layer] : LAYERS.osm);
  let raf = 0; const req = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; draw(); }); };
  // ---- Google Maps (API anahtarı ile) ----
  let gm = null, gObjs = [], gLoad = null, gKeyLoaded = '';
  function loadG() {
    if (gLoad && gKeyLoaded === S.gkey) return gLoad;
    if (window.google && window.google.maps && gKeyLoaded && gKeyLoaded !== S.gkey) return Promise.reject(new Error('reload'));
    gKeyLoaded = S.gkey;
    gLoad = new Promise((res, rej) => {
      const t = setTimeout(() => rej(new Error('timeout')), 15000);
      window.__gmReady = () => { clearTimeout(t); res(); };
      const sc = document.createElement('script');
      sc.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(S.gkey)}&callback=__gmReady&language=tr&region=TR`;
      sc.async = true; sc.onerror = () => { clearTimeout(t); gLoad = null; gKeyLoaded = ''; sc.remove(); rej(new Error('net')); };
      document.head.appendChild(sc);
    });
    return gLoad;
  }
  window.gm_authFailure = () => { toast('Google Maps anahtarı geçersiz, OpenStreetMap kullanılıyor'); stopG(); const m = $('#gkeyMsg'); if (m) m.innerHTML = '<span class="err">Google anahtarı reddedildi. Anahtarı ve "Maps JavaScript API" iznini kontrol et.</span>'; };
  async function startG() {
    if (gm || !inited || S.mapEngine !== 'google' || !S.gkey) return;
    try { await loadG(); }
    catch (e) { toast(e.message === 'reload' ? 'Yeni anahtar için uygulamayı yeniden aç' : 'Google Maps yüklenemedi, OpenStreetMap kullanılıyor'); return; }
    if (gm || S.mapEngine !== 'google') return;
    const d = document.createElement('div'); d.id = 'gmap'; d.style.cssText = 'position:absolute;inset:0;z-index:1'; el.appendChild(d);
    gm = new google.maps.Map(d, { center: { lat: st.lat, lng: st.lon }, zoom: Math.round(st.z), disableDefaultUI: true, gestureHandling: 'greedy', clickableIcons: false, mapTypeId: (LAYERS[S.layer] || LAYERS.osm).g });
    gm.addListener('click', e => { if (meas.on) measAdd([e.latLng.lat(), e.latLng.lng()]); else select({ lat: e.latLng.lat(), lon: e.latLng.lng() }); });
    gm.addListener('idle', () => { const c = gm.getCenter(); st.lat = c.lat(); st.lon = c.lng(); st.z = gm.getZoom(); persist(); });
    el.classList.add('g'); req();
  }
  function stopG() {
    gObjs.forEach(o => o.setMap(null)); gObjs = [];
    const d = document.getElementById('gmap'); if (d) d.remove();
    gm = null; if (el) el.classList.remove('g');
    if (S.mapEngine === 'google') { S.mapEngine = 'osm'; saveS(); if (curView === 'araclar') renderSettings(); }
    req();
  }
  function refreshEngine() {
    if (S.mapEngine === 'google' && S.gkey) startG();
    else if (gm) { gObjs.forEach(o => o.setMap(null)); gObjs = []; const d = document.getElementById('gmap'); if (d) d.remove(); gm = null; el.classList.remove('g'); req(); }
  }
  function gIcon(c, sc = 1) {
    const inner = ICON.mpin(c).replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
    const z = Math.round(36 * sc);
    return { url: 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${z}" height="${z}" viewBox="0 0 24 24">${inner}</svg>`), scaledSize: new google.maps.Size(z, z), anchor: new google.maps.Point(z / 2, z * 0.95) };
  }
  function drawG() {
    gObjs.forEach(o => o.setMap(null)); gObjs = [];
    const add = o => { gObjs.push(o); return o; }, LL = (a, b) => ({ lat: a, lng: b });
    for (const s of mapSaved()) {
      const m = add(new google.maps.Marker({ map: gm, position: LL(s.lat, s.lon), icon: gIcon(pinColor(s), .75), title: s.name, opacity: s.status === 'onarildi' ? .55 : 1 }));
      m.addListener('click', () => { if (meas.on) measAdd([s.lat, s.lon]); else select({ lat: s.lat, lon: s.lon, addr: s.addr }); });
    }
    if (me) {
      add(new google.maps.Circle({ map: gm, center: LL(me.lat, me.lon), radius: me.acc || 0, fillColor: '#2563eb', fillOpacity: .12, strokeColor: '#2563eb', strokeOpacity: .4, strokeWeight: 1, clickable: false }));
      add(new google.maps.Marker({ map: gm, position: LL(me.lat, me.lon), clickable: false, zIndex: 5, icon: { path: google.maps.SymbolPath.CIRCLE, scale: 8, fillColor: '#2563eb', fillOpacity: 1, strokeColor: '#ffffff', strokeWeight: 3 } }));
    }
    if (line) {
      add(new google.maps.Polyline({ map: gm, path: [LL(line[0][0], line[0][1]), LL(line[1][0], line[1][1])], strokeOpacity: 0, icons: [{ icon: { path: 'M 0,-1 0,1', strokeOpacity: 1, strokeColor: '#e11d48', scale: 3 }, offset: '0', repeat: '14px' }] }));
      add(new google.maps.Marker({ map: gm, position: LL(line[0][0], line[0][1]), icon: gIcon('#2563eb'), clickable: false }));
    }
    vecFeatures().forEach(f => {
      const path = f.pts.map(q => LL(q[0], q[1])); let o;
      if (f.k === 'pt') o = add(new google.maps.Marker({ map: gm, position: path[0], title: f.n, icon: { path: google.maps.SymbolPath.CIRCLE, scale: 6, fillColor: f.c, fillOpacity: 1, strokeColor: '#ffffff', strokeWeight: 2 } }));
      else if (f.k === 'pg') o = add(new google.maps.Polygon({ map: gm, paths: path, fillColor: f.c, fillOpacity: .18, strokeColor: f.c, strokeWeight: 2.5 }));
      else o = add(new google.maps.Polyline({ map: gm, path, strokeColor: f.c, strokeWeight: 3.5, strokeOpacity: .9 }));
      o.addListener('click', () => { if (meas.on) return; sel = null; featureCard(f); });
    });
    if (tourMk) tourMk.forEach(q => add(new google.maps.Marker({ map: gm, position: LL(q.lat, q.lon), clickable: false, zIndex: 6, label: { text: String(q.n), color: '#ffffff', fontSize: '10px', fontWeight: '700' }, icon: { path: google.maps.SymbolPath.CIRCLE, scale: 10, fillColor: q.c, fillOpacity: 1, strokeColor: '#ffffff', strokeWeight: 2 } })));
    if (trkLine && trkLine.length > 1) add(new google.maps.Polyline({ map: gm, path: trkLine.map(q => LL(q[0], q[1])), strokeColor: '#7c3aed', strokeWeight: 4, strokeOpacity: .85, clickable: false }));
    if (meas.on && meas.pts.length) {
      const path = meas.pts.map(q => LL(q[0], q[1]));
      if (meas.closed && path.length > 2) add(new google.maps.Polygon({ map: gm, paths: path, fillColor: '#f59e0b', fillOpacity: .22, strokeColor: '#f59e0b', strokeWeight: 3, clickable: false }));
      else add(new google.maps.Polyline({ map: gm, path, strokeColor: '#f59e0b', strokeWeight: 3, clickable: false }));
      path.forEach(q => add(new google.maps.Marker({ map: gm, position: q, clickable: false, zIndex: 8, icon: { path: google.maps.SymbolPath.CIRCLE, scale: 6, fillColor: '#ffffff', fillOpacity: 1, strokeColor: '#f59e0b', strokeWeight: 3 } })));
    }
    if (sel) add(new google.maps.Marker({ map: gm, position: LL(sel.lat, sel.lon), icon: gIcon('#e11d48'), clickable: false, zIndex: 10 }));
    $('#mMeas').classList.toggle('on', meas.on);
    gm.setMapTypeId((LAYERS[S.layer] || LAYERS.osm).g);
    $('#mLayer').classList.toggle('on', S.layer !== 'osm');
    $('#mSaved').classList.toggle('on', !!S.showSaved);
  }
  function centerOn(lat, lon, minZ) {
    autoDone = true;
    if (gm) { gm.panTo({ lat, lng: lon }); if (minZ && gm.getZoom() < 15) gm.setZoom(minZ); return; }
    st.lat = lat; st.lon = lon; if (minZ && st.z < 15) st.z = minZ; req();
  }
  function zoomBtn(d) { if (gm) gm.setZoom(gm.getZoom() + d); else zoomAt(d, W / 2, H / 2); }
  function clampZ() { st.z = Math.max(2, Math.min(L().max, st.z)); st.lat = Math.max(-85, Math.min(85, st.lat)); st.lon = ((st.lon + 180) % 360 + 360) % 360 - 180; }
  function draw() {
    if (!inited) return;
    if (gm) { drawG(); return; }
    if (!W) return;
    clampZ();
    const lay = L(), tz = Math.max(0, Math.min(lay.max, Math.round(st.z))), f = 2 ** (st.z - tz), n = 2 ** tz;
    const c = proj(st.lat, st.lon, tz);
    const x0 = Math.floor((c[0] - W / 2 / f) / 256), x1 = Math.floor((c[0] + W / 2 / f) / 256);
    const y0 = Math.max(0, Math.floor((c[1] - H / 2 / f) / 256)), y1 = Math.min(n - 1, Math.floor((c[1] + H / 2 / f) / 256));
    const want = new Set();
    const lid = layerOK(S.layer) ? S.layer : 'osm';
    lay.url.forEach((uf, li) => {
      for (let tx = x0; tx <= x1; tx++) for (let ty = y0; ty <= y1; ty++) {
        const wx = ((tx % n) + n) % n, k = `${lid}${lid === 's2' ? `:${S.s2Days || 30}:${S.s2Cc || 30}` : ''}/${li}/${tz}/${tx}/${ty}`; want.add(k);
        let im = tiles.get(k);
        if (!im) { im = new Image(); im.className = 'tile ' + (lay.dark ? 'osm' : lid); im.draggable = false; im.alt = ''; im.style.zIndex = li; im.onerror = () => { im.style.visibility = 'hidden'; }; im.src = uf(tz, wx, ty); el.insertBefore(im, ov); tiles.set(k, im); }
        const sx = (tx * 256 - c[0]) * f + W / 2, sy = (ty * 256 - c[1]) * f + H / 2;
        im.style.transform = `translate(${sx}px,${sy}px) scale(${f * 1.002})`;
      }
    });
    for (const [k, im] of tiles) if (!want.has(k)) { im.remove(); tiles.delete(k); }
    // İşaretler
    let h = '', svg = '';
    { const tl = fromScr(-40, -40), br = fromScr(W + 40, H + 40);
      for (const f of vecFeatures()) {
        const b = f.bb || (f.bb = [Math.min(...f.pts.map(q => q[0])), Math.min(...f.pts.map(q => q[1])), Math.max(...f.pts.map(q => q[0])), Math.max(...f.pts.map(q => q[1]))]);
        if (b[2] < br[0] || b[0] > tl[0] || b[3] < tl[1] || b[1] > br[1]) continue;
        if (f.k === 'pt') { const q = toScr(f.pts[0][0], f.pts[0][1]); svg += `<circle cx="${q[0]}" cy="${q[1]}" r="6" fill="${f.c}" stroke="#fff" stroke-width="2"/>`; if (st.z >= 15.5 && f.n) h += `<div class="mkl" style="left:${q[0]}px;top:${q[1] + 4}px">${esc(f.n)}</div>`; continue; }
        const ps = f.pts.map(q => toScr(q[0], q[1]).map(v => v.toFixed(1)).join(',')).join(' ');
        svg += f.k === 'pg' ? `<polygon points="${ps}" fill="${f.c}" fill-opacity=".18" stroke="${f.c}" stroke-width="2.5" stroke-linejoin="round"/>` : `<polyline points="${ps}" fill="none" stroke="${f.c}" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round" opacity=".9"/>`;
      } }
    { const cb = cbsDraw(toScr, fromScr, W, H, st.z); svg += cb.svg; h += cb.h; }
    for (const s of mapSaved()) { const p = toScr(s.lat, s.lon); if (p[0] > -30 && p[0] < W + 30 && p[1] > -30 && p[1] < H + 40) h += `<div class="mk sv${s.status === 'onarildi' ? ' done' : ''}" style="left:${p[0]}px;top:${p[1]}px">${ICON.mpin(pinColor(s))}${JOBV ? `<span class="mjn">${jobNo(s)}</span>` : ''}${s.status && !JOBV ? `<span class="mst" style="background:${STATUS[s.status].c}"></span>` : ''}</div>${st.z >= 15.5 ? `<div class="mkl" style="left:${p[0]}px;top:${p[1]}px">${esc(s.name)}</div>` : ''}`; }
    if (me) {
      const p = toScr(me.lat, me.lon), r = me.acc / (156543.03392 * Math.cos(me.lat * Math.PI / 180) / 2 ** st.z);
      if (r > 8) svg += `<circle cx="${p[0]}" cy="${p[1]}" r="${r}" fill="rgba(37,99,235,.12)" stroke="rgba(37,99,235,.4)"/>`;
      h += `<div class="me" style="left:${p[0]}px;top:${p[1]}px"></div>`;
    }
    if (line) { const a = toScr(line[0][0], line[0][1]), b = toScr(line[1][0], line[1][1]); svg += `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="#e11d48" stroke-width="3" stroke-dasharray="8 6"/>`; h += `<div class="mk" style="left:${a[0]}px;top:${a[1]}px">${ICON.mpin('#2563eb')}</div>`; }
    if (tourMk) tourMk.forEach(q => { const p = toScr(q.lat, q.lon); if (p[0] > -20 && p[0] < W + 20 && p[1] > -20 && p[1] < H + 20) h += `<div class="mkn" style="left:${p[0]}px;top:${p[1]}px;background:${q.c}">${q.n}</div>`; });
    if (trkLine && trkLine.length > 1) svg += `<polyline points="${trkLine.map(q => toScr(q[0], q[1]).map(v => v.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="#7c3aed" stroke-width="4" stroke-linejoin="round" stroke-linecap="round" opacity=".85"/>`;
    if (meas.on && meas.pts.length) {
      const Q = meas.pts.map(q => toScr(q[0], q[1])), ps = Q.map(q => q.join(',')).join(' ');
      svg += meas.closed && Q.length > 2 ? `<polygon points="${ps}" fill="rgba(245,158,11,.22)" stroke="#f59e0b" stroke-width="3" stroke-linejoin="round"/>` : `<polyline points="${ps}" fill="none" stroke="#f59e0b" stroke-width="3" stroke-linejoin="round"/>`;
      Q.forEach(q => svg += `<circle cx="${q[0]}" cy="${q[1]}" r="6" fill="#fff" stroke="#f59e0b" stroke-width="3"/>`);
    }
    if (sel) { const p = toScr(sel.lat, sel.lon); h += `<div class="mk" style="left:${p[0]}px;top:${p[1]}px">${ICON.mpin('#e11d48')}</div>`; }
    mk.innerHTML = h; ov.innerHTML = svg;
    $('#mMeas').classList.toggle('on', meas.on);
    $('#mapAttr').innerHTML = lay.attr;
    $('#mLayer').classList.toggle('on', S.layer !== 'osm');
    $('#mSaved').classList.toggle('on', !!S.showSaved);
    $('#mSaved').classList.toggle('flt', !!S.showSaved && (S.mapFilter || 'all') !== 'all');
    $('#mLayer').classList.toggle('flt', !S.showSaved || (S.mapFilter || 'all') !== 'all');
    persist();
  }
  let pt; function persist() { clearTimeout(pt); pt = setTimeout(() => store.set('mapst', { lat: st.lat, lon: st.lon, z: st.z }), 500); }
  function zoomAt(dz, x, y) {
    autoDone = true; const g = fromScr(x, y); st.z = Math.max(2, Math.min(L().max, st.z + dz));
    const p = proj(g[0], g[1], st.z), c = [p[0] - (x - W / 2), p[1] - (y - H / 2)], u = unproj(c[0], c[1], st.z);
    st.lat = u[0]; st.lon = u[1]; req();
  }
  function panBy(dx, dy) { autoDone = true; const c = proj(st.lat, st.lon, st.z), u = unproj(c[0] - dx, c[1] - dy, st.z); st.lat = u[0]; st.lon = u[1]; req(); }
  function select(P, center) {
    if (P && meas.on) { meas.on = false; }
    sel = P; line = null;
    const card = $('#mapCard');
    if (!P) { card.classList.remove('on'); req(); return; }
    if (center) centerOn(P.lat, P.lon, 16);
    card.classList.add('on');
    const sv = findSaved(P.lat, P.lon), jop = sv && JOBV ? jobOpsOf(sv).slice(-1)[0] : null;
    const cp = P.cbs ? (cbsFind(P.cbs) || { id: P.cbs, la: P.lat, lo: P.lon }) : sv ? cbsPoleOf(sv) : null, aj = activeJob();
    card.innerHTML = `<div style="display:flex;gap:.6rem;align-items:flex-start"><div style="flex:1;min-width:0">
        ${sv ? `<div style="font-size:.8rem;color:var(--acc);font-weight:700">${esc(sv.name)}</div>` : ''}
        <div class="addr ${P.addr ? '' : 'loading'}" style="font-size:.98rem" data-ma>${P.addr ? esc(shortAddr(P.addr)) : '<span class="spin"></span> Adres bulunuyor…'}</div>
        <div class="hint" style="margin-top:.2rem;font-variant-numeric:tabular-nums">${P.lat.toFixed(6)}, ${P.lon.toFixed(6)}${me ? ' · bana ' + GEO.fmtDist(GEO.distance([me.lat, me.lon], [P.lat, P.lon])) : ''}</div>
        ${cp && cp.w ? `<div style="margin-top:.3rem;font-size:.85rem;font-weight:700;color:#dc2626">⚠ ${esc(cp.w)}</div>` : ''}
        ${cp ? `<div style="margin-top:.3rem;font-size:.88rem;color:#0f766e"><b>⚡ CBS ${esc(cp.id)}</b>${cbsDesc(cp) ? ' · ' + esc(cbsDesc(cp)) : ''}${cp.x ? `<div class="hint" style="margin:.1rem 0 0">${esc(cp.x)}</div>` : ''}${sv && !jop && (sv.ops || []).length ? ` · <span style="color:var(--ink)">${sv.ops.length} işlem</span>` : ''}</div>` : ''}
        ${jop ? `<div style="margin-top:.35rem;font-size:.9rem"><b>🔧 ${esc(jop.kind)}</b><div class="hint" style="margin:0">${fmtDate(jop.ts)} · ${esc(jop.by || '—')}</div></div>` : ''}</div>
        <button class="x" data-m="close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
      <div class="row" style="margin-top:.6rem"><button class="btn sm" data-m="det">${jop ? 'İşlem' : 'Detay'}</button><button class="btn sm wa" data-m="wa" aria-label="WhatsApp">${ICON.wa}</button><button class="btn soft sm" data-m="save" aria-label="Kaydet">${sv ? ICON.saved : ICON.save}</button><button class="btn soft sm" data-m="nav" aria-label="Yol tarifi">${ICON.nav}</button></div>
      ${cp && aj && !jop ? `<button class="btn sm" data-m="cbsop" style="margin-top:.5rem">🔧 Bu direğe işlem ekle · ${esc(aj.name)}</button>` : ''}
      ${jop ? `<div class="mcba"><figure>${(jop.before || [])[0] ? `<img data-mph="${jop.before[0]}" alt="">` : '<div class="noimg">Önce yok</div>'}<figcaption>Önce${jop.tb ? ' · ' + hhmm(jop.tb) : ''}</figcaption></figure><figure>${(jop.after || []).length ? `<img data-mph="${jop.after[jop.after.length - 1]}" alt="">` : '<div class="noimg">Sonra yok</div>'}<figcaption style="color:#16a34a">Sonra${jop.ta ? ' · ' + hhmm(jop.ta) : ''}</figcaption></figure></div>` : ''}`;
    card.querySelectorAll('[data-mph]').forEach(im => { IDB.get(im.dataset.mph).then(u => { if (u) im.src = u; }); im.onclick = () => opSheet(sv, jop); });
    card.querySelectorAll('[data-m]').forEach(b => b.onclick = () => {
      const m = b.dataset.m;
      if (m === 'close') select(null);
      else if (m === 'cbsop') opNew(aj, cp);
      else if (m === 'det') { if (jop) opSheet(sv, jop); else if (sv) savedSheet(sv); else detailSheet(P); }
      else if (m === 'share') shareText(shareBody(P));
      else if (m === 'wa') whatsApp(shareBody(P));
      else if (m === 'nav') navSheet(P);
      else if (m === 'gsat') openGSat(P.lat, P.lon, Math.max(18, st.z));
      else if (m === 'gpano') openGPano(P.lat, P.lon);
      else if (m === 'hgm') openHgm(P.lat, P.lon);
      else if (m === 'save') { const fake = document.createElement('div'); pointAction('save', P, fake, { noSheet: true }).then(() => select(P)); }
    });
    if (!P.addr) {
      const k = key(P.lat, P.lon);
      reverse(P.lat, P.lon).then(a => { P.addr = a; if (a) addHist(Object.assign({ src: 'harita' }, P)); }).catch(() => { }).finally(() => {
        if (!sel || key(sel.lat, sel.lon) !== k) return;
        const e = card.querySelector('[data-ma]'); if (e) { e.classList.remove('loading'); e.textContent = P.addr ? shortAddr(P.addr) : 'Adres bulunamadı'; }
      });
    }
    req();
  }
  function init() {
    if (inited) return; inited = true;
    el = $('#map'); ov = $('#mapOv'); mk = $('#mapMk');
    const ptrs = new Map(); let pinch = null, down = null, lastTap = 0;
    el.addEventListener('pointerdown', e => {
      if (gm) return;
      el.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]);
      if (ptrs.size === 1) down = { x: e.clientX, y: e.clientY, t: Date.now(), moved: false };
      if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; if (down) down.moved = true; }
      el.style.cursor = 'grabbing';
    });
    el.addEventListener('pointermove', e => {
      if (gm) return;
      if (!ptrs.has(e.pointerId)) return;
      const prev = ptrs.get(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]);
      const r = el.getBoundingClientRect();
      if (ptrs.size === 2 && pinch) {
        const [a, b] = [...ptrs.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        panBy(m[0] - pinch.m[0], m[1] - pinch.m[1]);
        if (pinch.d > 0 && d > 0) zoomAt(Math.log2(d / pinch.d), m[0] - r.left, m[1] - r.top);
        pinch = { d, m };
      } else if (ptrs.size === 1) {
        if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) down.moved = true;
        if (down && down.moved) panBy(e.clientX - prev[0], e.clientY - prev[1]);
      }
    });
    const up = e => {
      if (gm) return;
      if (!ptrs.has(e.pointerId)) return;
      ptrs.delete(e.pointerId);
      if (ptrs.size < 2) pinch = null;
      if (ptrs.size === 0) {
        el.style.cursor = '';
        if (down && !down.moved && Date.now() - down.t < 500 && e.type === 'pointerup') {
          const r = el.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, now = Date.now();
          if (meas.on) { let hp = null; for (const s of mapSaved()) { const p = toScr(s.lat, s.lon); if (Math.hypot(p[0] - x, p[1] - 12 - y) < 18) { hp = [s.lat, s.lon]; break; } } measAdd(hp || fromScr(x, y)); down = null; return; }
          if (now - lastTap < 300) { zoomAt(1, x, y); lastTap = 0; }
          else {
            lastTap = now;
            // Kayıtlı noktaya mı dokunuldu?
            let hit = null;
            for (const s of mapSaved()) { const p = toScr(s.lat, s.lon); if (Math.hypot(p[0] - x, p[1] - 12 - y) < 22) { hit = s; break; } }
            const cph = hit ? null : cbsHit(toScr, fromScr, W, H, st.z, x, y);
            if (hit) select({ lat: hit.lat, lon: hit.lon, addr: hit.addr });
            else if (cph) select({ lat: cph.la, lon: cph.lo, cbs: cph.id });
            else {
              const vf = vecHit(x, y);
              if (vf) { sel = null; req(); featureCard(vf); }
              else { const g = fromScr(x, y); select({ lat: g[0], lon: g[1] }); }
            }
          }
        }
        down = null;
      }
    };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', e => { if (gm) return; e.preventDefault(); const r = el.getBoundingClientRect(); zoomAt(-e.deltaY * (e.deltaMode ? 0.05 : 0.0025), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
    $('#mzIn').onclick = () => zoomBtn(1);
    $('#mzOut').onclick = () => zoomBtn(-1);
    $('#mLayer').onclick = () => layerSheet();
    $('#mMeas').onclick = () => measToggle();
    $('#mSaved').onclick = () => mapFilterSheet();
    $('#mMe').onclick = () => {
      if (me) centerOn(me.lat, me.lon, 16);
      toast('Konum alınıyor…');
      navigator.geolocation && navigator.geolocation.getCurrentPosition(p => { onPos(p, watchId != null); centerOn(me.lat, me.lon, 16); }, geoErr, { enableHighAccuracy: true, timeout: 20000, maximumAge: 5000 });
    };
    $('#mapQ').addEventListener('keydown', async e => {
      if (e.key !== 'Enter') return;
      const q = e.target.value.trim(); if (!q) return; e.target.blur();
      const c = GEO.parse(q);
      if (c) { select({ lat: c[0], lon: c[1] }, true); return; }
      const cpq = cbsFind(q); if (cpq) { select({ lat: cpq.la, lon: cpq.lo, cbs: cpq.id }, true); return; }
      try { const r = await search(q); if (!r.length) { toast('Bulunamadı'); return; } select({ lat: +r[0].lat, lon: +r[0].lon, addr: r[0].display_name }, true); }
      catch (err) { toast(err.message); }
    });
    window.addEventListener('resize', resize);
    startG();
    // İlk açılışta konumuma git (kullanıcı haritayı oynatmadıysa)
    const toMe = () => { if (autoDone || !me) return; autoDone = true; st.lat = me.lat; st.lon = me.lon; if (st.z < 15) st.z = 16; if (gm) { gm.setCenter({ lat: me.lat, lng: me.lon }); gm.setZoom(Math.round(st.z)); } req(); };
    if (me) setTimeout(toMe, 0);
    else if (navigator.geolocation) navigator.geolocation.getCurrentPosition(p => { onPos(p, watchId != null); toMe(); }, () => { }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 60000 });
  }
  function resize() { if (!inited) return; const r = el.getBoundingClientRect(); W = r.width; H = r.height; req(); }
  function vecHit(x, y) {
    const F = vecFeatures();
    for (const f of F) if (f.k === 'pt') { const q = toScr(f.pts[0][0], f.pts[0][1]); if (Math.hypot(q[0] - x, q[1] - y) < 16) return f; }
    const segD = (px, py, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy; let t = l ? ((px - a[0]) * dx + (py - a[1]) * dy) / l : 0; t = Math.max(0, Math.min(1, t)); return Math.hypot(px - a[0] - t * dx, py - a[1] - t * dy); };
    for (const f of F) if (f.k === 'ln' || f.k === 'pg') {
      const Q = f.pts.map(q => toScr(q[0], q[1]));
      for (let i = 1; i < Q.length; i++) if (segD(x, y, Q[i - 1], Q[i]) < 12) return f;
      if (f.k === 'pg') { let inn = false; for (let i = 0, j = Q.length - 1; i < Q.length; j = i++) if ((Q[i][1] > y) !== (Q[j][1] > y) && x < (Q[j][0] - Q[i][0]) * (y - Q[i][1]) / (Q[j][1] - Q[i][1]) + Q[i][0]) inn = !inn; if (inn) return f; }
    }
    return null;
  }
  function measAdd(p) { meas.pts.push([p[0], p[1]]); measPanel(); req(); }
  function measPanel() {
    const c = $('#mapCard');
    if (!meas.on) { c.classList.remove('on'); return; }
    c.classList.add('on');
    const n = meas.pts.length, len = GEO.pathLen(meas.pts, meas.closed), ar = meas.closed ? GEO.area(meas.pts) : 0;
    c.innerHTML = `<div style="display:flex;align-items:flex-start;gap:.6rem"><div style="flex:1;min-width:0">
        <div class="hint" style="margin:0">${meas.closed ? 'Alan ölçümü' : 'Hat / mesafe ölçümü'} · ${n} nokta</div>
        ${n < 2 ? '<div style="font-weight:600;margin-top:.2rem">Haritaya dokunarak nokta ekle</div>' :
        meas.closed && n > 2 ? `<div class="big">${GEO.fmtArea(ar)}</div><div class="hint" style="margin:0">${(ar / 1000).toFixed(2).replace('.', ',')} dönüm · çevre ${GEO.fmtDist(len)}</div>` :
        `<div class="big">${GEO.fmtDist(len)}</div>${n > 2 ? `<div class="hint" style="margin:0">Son parça ${GEO.fmtDist(GEO.distance(meas.pts[n - 2], meas.pts[n - 1]))}</div>` : ''}`}
      </div><button class="x" data-m="close" aria-label="Kapat"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
      <div class="row" style="margin-top:.6rem"><button class="btn soft sm" data-m="undo">Geri al</button><button class="btn soft sm" data-m="mode">${meas.closed ? 'Hat ölç' : 'Alan ölç'}</button><button class="btn soft sm" data-m="clear">Temizle</button><button class="btn sm" data-m="share" aria-label="Paylaş">${ICON.share}</button></div>
      ${n >= 2 ? `<button class="btn sm" data-m="save" style="width:100%;margin-top:.5rem">${ICON.save} ${meas.closed && n > 2 ? 'Alanı' : 'Hattı'} kaydet</button>` : ''}`;
    c.querySelectorAll('[data-m]').forEach(b => b.onclick = () => {
      const m = b.dataset.m;
      if (m === 'close') measOff();
      else if (m === 'undo') { meas.pts.pop(); measPanel(); req(); }
      else if (m === 'clear') { meas.pts = []; measPanel(); req(); }
      else if (m === 'save') { saveShape(meas.pts, meas.closed).then(sh => { if (sh) { meas.pts = []; measOff(); } }); }
      else if (m === 'mode') { meas.closed = !meas.closed; measPanel(); req(); }
      else if (m === 'share') {
        if (n < 2) { toast('En az 2 nokta ekle'); return; }
        const t = ['Ölçüm – OEDAŞ', meas.closed && n > 2 ? `Alan: ${GEO.fmtArea(ar)} (${(ar / 1000).toFixed(2).replace('.', ',')} dönüm), çevre ${GEO.fmtDist(len)}` : `Uzunluk: ${GEO.fmtDist(len)}`, ...meas.pts.map((q, i) => `${i + 1}) ${q[0].toFixed(6)}, ${q[1].toFixed(6)}`)].join('\n');
        shareText(t);
      }
    });
  }
  function measOn() { return meas.on; }
  function measOff() { meas.on = false; measPanel(); req(); }
  function measToggle() {
    meas.on = !meas.on;
    if (meas.on) { sel = null; line = null; toast('Haritaya dokunarak nokta ekle'); }
    measPanel(); req();
  }
  function fitPts(P) {
    if (!P.length) return; autoDone = true;
    if (gm) { const bd = new google.maps.LatLngBounds(); P.forEach(q => bd.extend({ lat: q[0], lng: q[1] })); gm.fitBounds(bd, 60); return; }
    const pr = P.map(q => proj(q[0], q[1], 0)), xs = pr.map(q => q[0]), ys = pr.map(q => q[1]);
    const u = unproj((Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2, 0); st.lat = u[0]; st.lon = u[1];
    const span = Math.max((Math.max(...xs) - Math.min(...xs)) / (W || 360), (Math.max(...ys) - Math.min(...ys)) / (H || 500), 1e-9);
    st.z = Math.max(3, Math.min(18, Math.log2(0.75 / span)));
  }
  function setTrack(pts) { trkLine = pts; req(); }
  function showTour(pts, mk) { tourMk = mk; trkLine = pts; sel = null; line = null; meas.on = false; $('#mapCard').classList.remove('on'); fitPts(pts.length ? pts : mk.map(q => [q.lat, q.lon])); req(); }
  function showTrack(pts) { tourMk = null; trkLine = pts; sel = null; line = null; meas.on = false; $('#mapCard').classList.remove('on'); fitPts(pts); req(); }
  function showLine(a, b) {
    sel = { lat: b[0], lon: b[1] }; line = [a, b]; autoDone = true;
    if (gm) { const bd = new google.maps.LatLngBounds(); bd.extend({ lat: a[0], lng: a[1] }); bd.extend({ lat: b[0], lng: b[1] }); gm.fitBounds(bd, 60); $('#mapCard').classList.remove('on'); req(); return; }
    const ca = proj(a[0], a[1], 0), cb = proj(b[0], b[1], 0);
    const u = unproj((ca[0] + cb[0]) / 2, (ca[1] + cb[1]) / 2, 0); st.lat = u[0]; st.lon = u[1];
    const span = Math.max(Math.abs(ca[0] - cb[0]) / (W || 360), Math.abs(ca[1] - cb[1]) / (H || 500), 1e-9);
    st.z = Math.min(17, Math.log2(0.7 / span)); $('#mapCard').classList.remove('on'); req();
  }
  function layerSheet() {
    const g = !!gm;
    const ic = { osm: '#64748b', carto: '#0ea5e9', sat: '#166534', hyb: '#854d0e', hgm: '#b91c1c', s2: '#1d4ed8', topo: '#a16207' };
    const mf = S.showSaved ? (S.mapFilter || 'all') : 'none';
    openSheet('Harita', `<div class="card list lay">${Object.entries(LAYERS).map(([k, l]) => {
      const ok = layerOK(k), on = (layerOK(S.layer) ? S.layer : 'osm') === k;
      return `<div class="it" data-k="${k}" style="${ok ? '' : 'opacity:.55'}"><div class="tx"><div class="t1">${esc(l.n)}${g ? ' <span class="chip">Google</span>' : ''}</div><div class="t2">${ok ? esc(g ? 'Google Maps' : k === 's2' ? `${l.d} · son ${S.s2Days || 30} gün` : l.d) : k === 's2' ? 'Bir kez ücretsiz Copernicus kimliği girilmeli · dokun' : k === 'hgm' ? 'HGM API anahtarı gerekli (kurum protokolü) · dokun' : 'Ücretsiz CARTO anahtarı gerekli · Araçlar → Harita altyapısı'}</div></div><div class="rt">${on ? '<b style="color:var(--acc);font-size:1.2rem">✓</b>' : ''}</div></div>`;
    }).join('')}</div><div class="card list"><div class="it" id="lyPts"><div class="tx"><div class="t1">Kayıtlı noktalar</div><div class="t2">${MAPF[mf]}</div></div><div class="rt">›</div></div><div class="it" id="lyMeas"><div class="tx"><div class="t1">Hat ve alan ölç</div></div><div class="rt">›</div></div><div class="it" id="lyOff"><div class="tx"><div class="t1">Bu alanı çevrimdışı için indir</div></div><div class="rt">›</div></div><div class="it" data-g="gsat"><div class="tx"><div class="t1">Google uydu</div><div class="t2">Haritanın ortasını Google Haritalar'da açar</div></div><div class="rt">›</div></div><div class="it" data-g="gpano"><div class="tx"><div class="t1">Sokak görünümü</div><div class="t2">Fotoğraf yoksa en yakın yoldan açılır</div></div><div class="rt">›</div></div></div>${ovlSection()}`, b => { bindOvl(b); b.querySelector('#lyPts').onclick = () => mapFilterSheet(); b.querySelector('#lyMeas').onclick = () => { closeSheet(); if (!meas.on) measToggle(); };
      b.querySelectorAll('[data-g]').forEach(q => q.onclick = () => {
        let la = st.lat, lo = st.lon, zz = st.z;
        if (gm) { const c = gm.getCenter(); la = c.lat(); lo = c.lng(); zz = gm.getZoom(); }
        closeSheet(); if (q.dataset.g === 'gsat') openGSat(la, lo, Math.max(15, zz)); else if (q.dataset.g === 'hgm') openHgm(la, lo); else openGPano(la, lo);
      }); bindS2Card(b, () => { let la = st.lat, lo = st.lon, zz = st.z; if (gm) { const c = gm.getCenter(); la = c.lat(); lo = c.lng(); zz = gm.getZoom(); } return [la, lo, zz]; }, () => { closeSheet(); req(); }); b.querySelector('#lyOff').onclick = () => offlineSheet(); b.querySelectorAll('[data-k]').forEach(it => it.onclick = () => {
      const k = it.dataset.k;
      if (!layerOK(k) && k === 's2') { s2Setup(); return; }
      if (!layerOK(k) && k === 'hgm') { hgmSetup(); return; }
      if (!layerOK(k)) { closeSheet(); go('araclar'); setTimeout(() => { const i = $('#cartoKey'); if (i) { i.scrollIntoView({ block: 'center' }); i.focus(); } }, 150); return; }
      S.layer = k; saveS(); closeSheet(); req();
    }); });
  }
  function fit(P) { if (!P || !P.length) return; sel = null; line = null; $('#mapCard').classList.remove('on'); fitPts(P.length === 1 ? [[P[0][0] - .002, P[0][1] - .002], [P[0][0] + .002, P[0][1] + .002]] : P); req(); }
  function view() {
    const w = W || window.innerWidth, h = H || Math.max(300, window.innerHeight - 140), c = proj(st.lat, st.lon, st.z);
    const tl = unproj(c[0] - w / 2, c[1] - h / 2, st.z), br = unproj(c[0] + w / 2, c[1] + h / 2, st.z);
    return { lat: st.lat, lon: st.lon, z: st.z, n: tl[0], w: tl[1], s: br[0], e: br[1] };
  }
  const layerKey = () => (layerOK(S.layer) ? S.layer : 'osm');
  const layerUrls = k => (LAYERS[k] || LAYERS.osm).url;
  const tileUrl = (z, x, y) => { const l = LAYERS[layerKey()]; return (l.max >= z ? l : LAYERS.osm).url[0](z, x, y); };
  return { fit, layerSheet, init, resize, render: req, select, showLine, refreshEngine, showTrack, showTour, setTrack, measOn, measOff, measToggle, view, layerKey, layerUrls, tileUrl, ready: () => !!W };
})();
window.MAP = MAP;

function detailSheet(P) {
  openSheet('Nokta detayı', '<div id="detCard"></div>', b => renderPoint(b.querySelector('#detCard'), P, {}));
}
