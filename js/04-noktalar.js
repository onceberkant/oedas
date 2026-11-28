/* OEDAŞ Pusula — 04-noktalar (tools/bol.py ile index.html'den ayrıldı) */
/* ---------- NOKTA TİPLERİ ---------- */
const TYPES = {
  direk: { n: 'Direk', c: '#475569' },
  trafo: { n: 'Trafo', c: '#dc2626' },
  pano: { n: 'Pano / Kofre', c: '#7c3aed' },
  sayac: { n: 'Sayaç', c: '#0891b2' },
  ariza: { n: 'Arıza', c: '#ea580c' },
  abone: { n: 'Abone / Bina', c: '#16a34a' },
  diger: { n: 'Diğer', c: '#1e3a5f' }
};
const tInfo = s => TYPES[s && s.type] || TYPES.diger;
const tBadge = s => `<span class="tbadge" style="background:${tInfo(s).c}">${esc(tInfo(s).n)}</span>`;
const projects = () => [...new Set(saved.map(s => (s.project || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'tr'));

/* ---------- Fotoğraf deposu (IndexedDB) ---------- */
const IDB = (() => {
  let dbp = null;
  function db() {
    if (!dbp) dbp = new Promise((res, rej) => {
      const r = indexedDB.open('oedas_pusula', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
    return dbp;
  }
  async function op(mode, fn) {
    const d = await db();
    return new Promise((res, rej) => {
      const t = d.transaction('kv', mode), r = fn(t.objectStore('kv'));
      t.oncomplete = () => res(r ? r.result : undefined); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error);
    });
  }
  return { put: (k, v) => op('readwrite', s => s.put(v, k)), get: k => op('readonly', s => s.get(k)), del: k => op('readwrite', s => s.delete(k)), keys: () => op('readonly', s => s.getAllKeys()) };
})();

function loadImg(src) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; }); }
function fileToURL(f) { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); }); }
// Fotoğrafı küçült ve üstüne koordinat damgası bas
async function stampPhoto(file, s, ts) {
  const img = await loadImg(await fileToURL(file));
  const max = 1600, sc = Math.min(1, max / Math.max(img.width, img.height));
  const w = Math.round(img.width * sc), h = Math.round(img.height * sc);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'); x.drawImage(img, 0, 0, w, h);
  const fs = Math.max(14, Math.round(w / 42)), pad = Math.round(fs * .7), lh = Math.round(fs * 1.35);
  const f = GEO.formats(s.lat, s.lon);
  const lines = [
    [`${s.name} · ${tInfo(s).n}${s.project ? ' · ' + s.project : ''}`, 'bold'],
    [`${s.lat.toFixed(6)}, ${s.lon.toFixed(6)}${s.acc ? '  (±' + Math.round(s.acc) + ' m)' : ''}`, ''],
    [`UTM ${f[3].v}  ·  ${f[6].name.replace(/ \(.*/, '')} ${f[6].v}`, ''],
    [`${fmtDate(ts || Date.now())}${S.userName ? '  ·  ' + S.userName : ''}`, '']
  ];
  if (s.addr) lines.splice(3, 0, [shortAddr(s.addr), '']);
  const bh = pad * 2 + lh * lines.length;
  x.fillStyle = 'rgba(15,23,42,.62)'; x.fillRect(0, h - bh, w, bh);
  x.fillStyle = '#f59e0b'; x.fillRect(0, h - bh, Math.round(fs * .35), bh);
  x.textBaseline = 'top';
  lines.forEach((l, i) => {
    x.font = `${l[1] === 'bold' ? '700 ' : ''}${fs}px system-ui, sans-serif`; x.fillStyle = '#fff';
    let t = l[0]; while (x.measureText(t).width > w - pad * 3 && t.length > 4) t = t.slice(0, -2);
    if (t !== l[0]) t = t.slice(0, -1) + '…';
    x.fillText(t, pad * 1.5, h - bh + pad + i * lh);
  });
  x.font = `700 ${Math.round(fs * .85)}px system-ui, sans-serif`; x.textAlign = 'right';
  x.fillStyle = 'rgba(255,255,255,.9)'; x.fillText('OEDAŞ', w - pad, h - bh - lh);
  if (S.stampMap !== false) {
    try {
      const mm = await Promise.race([miniMap(s.lat, s.lon), new Promise(r => setTimeout(() => r(null), 6000))]);
      if (mm) {
        const ms = Math.round(Math.min(w, h) * .3), mx = w - ms - pad, my = pad;
        x.fillStyle = '#fff'; x.fillRect(mx - 3, my - 3, ms + 6, ms + 6);
        x.drawImage(mm, 40, 40, 176, 176, mx, my, ms, ms);
      }
    } catch { }
  }
  return c.toDataURL('image/jpeg', 0.82);
}
function pickPhoto(s, camera, after, opt = {}) {
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = 'image/*'; if (camera) inp.setAttribute('capture', 'environment');
  inp.style.display = 'none'; document.body.appendChild(inp);
  inp.onchange = async () => {
    const files = [...inp.files]; inp.remove(); if (!files.length) return;
    toast('Fotoğraf işleniyor…');
    for (const f of files) {
      try {
        const url = await stampPhoto(f, s), id = 'ph_' + uid();
        await IDB.put(id, url);
        (s.photos = s.photos || []).push(id);
        if (opt.after) (s.afterPh = s.afterPh || []).push(id);
      } catch (e) { toast('Fotoğraf eklenemedi'); }
    }
    saveSaved(); toast('Fotoğraf eklendi'); after && after();
  };
  inp.click();
}
function b64(url) { return url.slice(url.indexOf(',') + 1); }
function photoView(s, id) {
  IDB.get(id).then(url => {
    if (!url) { toast('Fotoğraf bulunamadı'); return; }
    const name = `${(s.name || 'nokta').replace(/[^\wçğıöşüÇĞİÖŞÜ-]+/g, '_')}_${id.slice(-5)}.jpg`;
    openSheet(s.name, `<div class="pview"><img src="${url}" alt=""></div>
      <div class="row" style="margin-top:.7rem"><button class="btn sm" id="pvShare">${ICON.share} Paylaş</button><button class="btn soft sm" id="pvDraw">✏️ Çiz</button><button class="btn soft sm" id="pvSave">Galeriye</button><button class="btn danger sm" id="pvDel">${ICON.trash}</button></div>`, b => {
      b.querySelector('#pvDraw').onclick = () => photoDraw(s, id);
      b.querySelector('#pvShare').onclick = () => { if (AND && AND.sharePhoto) AND.sharePhoto(name, b64(url)); else saveDataURL(name, url); };
      b.querySelector('#pvSave').onclick = () => { if (AND && AND.savePhoto) AND.savePhoto(name, b64(url)); else saveDataURL(name, url); };
      b.querySelector('#pvDel').onclick = async () => {
        if (!await confirmDlg('Bu fotoğraf silinsin mi?', 'Sil', true)) return;
        s.photos = (s.photos || []).filter(x => x !== id); if (s.afterPh) s.afterPh = s.afterPh.filter(x => x !== id);
        (s.ops || []).forEach(o => { o.before = (o.before || []).filter(x => x !== id); o.after = (o.after || []).filter(x => x !== id); }); saveSaved(); IDB.del(id).catch(() => { }); savedSheet(s); renderPts();
      };
    });
  });
}
function saveDataURL(name, url) { const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); }

/* ---------- NOKTALAR ---------- */
let ptMode = 'saved', ptType = '', ptProj = '', ptStat = '';
$$('#ptSeg button').forEach(b => b.onclick = () => { ptMode = b.dataset.k; $$('#ptSeg button').forEach(x => x.classList.toggle('on', x === b)); renderPts(); });
$('#ptQ').addEventListener('input', () => renderPts());
$('#ptProj').onchange = e => { ptProj = e.target.value; renderPts(); };
$('#ptSort').onchange = e => { S.sort = e.target.value; saveS(); if (S.sort === 'near' && !me && navigator.geolocation) navigator.geolocation.getCurrentPosition(p => { onPos(p, watchId != null); renderPts(); }, () => toast('Konum alınamadı'), { enableHighAccuracy: true, timeout: 20000, maximumAge: 30000 }); renderPts(); };
function filteredSaved() {
  const q = $('#ptQ').value.trim().toLocaleLowerCase('tr');
  const wk = Date.now() - 7 * 864e5;
  return saved.filter(s => (!ptType || (s.type || 'diger') === ptType) && (!ptProj || (s.project || '') === ptProj)
    && (!ptStat || (ptStat === 'open' ? isOpen(s) : ptStat === 'none' ? !s.status : ptStat === 'week' ? (s.status === 'onarildi' && s.statusTs >= wk) : s.status === ptStat))
    && (!q || [s.name, s.addr, s.note, s.project, s.serial, s.parcel, tInfo(s).n].join(' ').toLocaleLowerCase('tr').includes(q)));
}
function renderPts() {
  const isS = ptMode === 'saved', isT = ptMode === 'trk' || ptMode === 'tur' || ptMode === 'shp';
  $('#ptQ').style.display = isT ? 'none' : '';
  $('#ptTypes').style.display = isS && saved.length ? '' : 'none';
  $('#ptProjWrap').style.display = isS && saved.length ? '' : 'none';
  $('#ptProj').style.display = projects().length ? '' : 'none';
  $('#ptSort').value = S.sort || 'new';
  $('#ptActs').style.display = isS ? '' : 'none';
  $('#repBtn').style.display = isS ? '' : 'none';
  $('#impBtn').style.display = isS ? '' : 'none';
  $('#packBtn').style.display = isS ? '' : 'none';
  $('#clrHist').style.display = ptMode === 'hist' && hist.length ? '' : 'none';
  $('#ptList').style.display = isT ? 'none' : '';
  $('#trkList').style.display = isT ? '' : 'none';
  $('#ptStatus').style.display = isS && saved.some(x => x.status) ? '' : 'none';
  $('#selBtn').textContent = selMode ? 'Bitti' : 'Seç'; $('#selBtn').style.display = isS && saved.length ? '' : 'none'; selBar();
  if (isT) { if (ptMode === 'tur') renderTours(); else if (ptMode === 'shp') renderShapes(); else renderTracks(); return; }
  if (isS) {
    const counts = {}; saved.forEach(s => { const t = s.type || 'diger'; counts[t] = (counts[t] || 0) + 1; });
    $('#ptTypes').innerHTML = `<button data-t="" class="${ptType ? '' : 'on'}">Tümü (${saved.length})</button>` +
      Object.entries(TYPES).filter(([k]) => counts[k]).map(([k, t]) => `<button data-t="${k}" class="${ptType === k ? 'on' : ''}"><span class="dot" style="background:${t.c}"></span>${esc(t.n)} (${counts[k]})</button>`).join('');
    $$('#ptTypes button').forEach(b => b.onclick = () => { ptType = b.dataset.t; renderPts(); });
    const wk = Date.now() - 7 * 864e5, sc = { open: saved.filter(isOpen).length, onarildi: saved.filter(x => x.status === 'onarildi').length, week: saved.filter(x => x.status === 'onarildi' && x.statusTs >= wk).length };
    $('#ptStatus').innerHTML = [['', 'Tüm durumlar'], ['open', `🔴 Açık arızalar (${sc.open})`], ['bildirildi', 'Bildirildi'], ['ekip', '🟠 Ekipte'], ['onarildi', `🟢 Onarıldı (${sc.onarildi})`], ['week', `Bu hafta onarılan (${sc.week})`]].map(([k, t]) => `<button data-s="${k}" class="${ptStat === k ? 'on' : ''}">${t}</button>`).join('');
    $$('#ptStatus button').forEach(b => b.onclick = () => { ptStat = b.dataset.s; renderPts(); });
    const pr = projects(); if (ptProj && !pr.includes(ptProj)) ptProj = '';
    $('#ptProj').innerHTML = `<option value="">📁 Tüm projeler</option>` + pr.map(p => `<option value="${esc(p)}" ${p === ptProj ? 'selected' : ''}>📁 ${esc(p)}</option>`).join('');
  }
  const q = $('#ptQ').value.trim().toLocaleLowerCase('tr');
  const src = isS ? saved : hist;
  let items = isS ? filteredSaved() : hist.filter(s => !q || (s.addr || '').toLocaleLowerCase('tr').includes(q));
  if (isS) {
    const so = S.sort || 'new';
    if (so === 'near' && me) items = items.slice().sort((a, b) => GEO.distance([me.lat, me.lon], [a.lat, a.lon]) - GEO.distance([me.lat, me.lon], [b.lat, b.lon]));
    else if (so === 'old') items = items.slice().sort((a, b) => (a.statusTs || a.ts) - (b.statusTs || b.ts));
    else if (so === 'az') items = items.slice().sort((a, b) => (a.name || '').localeCompare(b.name || '', 'tr', { numeric: true }));
    else items = items.slice().sort((a, b) => b.ts - a.ts);
  }
  const L = $('#ptList');
  if (!items.length) {
    L.innerHTML = `<div class="empty">${isS ? ICON.save : ICON.clock}<div style="margin-top:.5rem">${(q || ptType || ptProj) ? 'Eşleşen nokta yok' : isS ? 'Henüz kayıtlı nokta yok.<br>Konumum sekmesinde <b>Saha kaydı</b>\'na ya da bir kartta <b>Kaydet</b>\'e dokun.' : 'Geçmiş boş.'}</div></div>`;
    return;
  }
  L.innerHTML = items.map(s => {
    const d = me ? GEO.fmtDist(GEO.distance([me.lat, me.lon], [s.lat, s.lon])) : '';
    const t1 = isS ? s.name : (shortAddr(s.addr).split(',')[0] || `${s.lat.toFixed(5)}, ${s.lon.toFixed(5)}`);
    const t2 = isS ? [s.status ? STATUS[s.status].e + ' ' + STATUS[s.status].n : '', s.project ? '📁 ' + s.project : '', (s.photos && s.photos.length) ? '📷 ' + s.photos.length : '', shortAddr(s.addr) || `${s.lat.toFixed(5)}, ${s.lon.toFixed(5)}`].filter(Boolean).join(' · ') : shortAddr(s.addr).split(',').slice(1).join(',');
    const ic = isS && selMode ? `<div class="ic chk ${SEL.has(s.id) ? 'on' : ''}">${SEL.has(s.id) ? '✓' : ''}</div>` : isS ? `<div class="ic" style="background:${tInfo(s).c};color:#fff">${ICON.pin}</div>` : `<div class="ic">${ICON.clock}</div>`;
    return `<div class="it" data-i="${src.indexOf(s)}">${ic}<div class="tx"><div class="t1">${esc(t1)}</div><div class="t2">${esc(t2)}</div></div><div class="rt">${d}<br>${new Date(s.ts).toLocaleDateString('tr-TR', { day: '2-digit', month: 'short' })}</div></div>`;
  }).join('');
  L.querySelectorAll('[data-i]').forEach(it => it.onclick = () => {
    const s = src[+it.dataset.i];
    if (isS && selMode) { SEL.has(s.id) ? SEL.delete(s.id) : SEL.add(s.id); renderPts(); selBar(); return; }
    if (isS) savedSheet(s); else detailSheet({ lat: s.lat, lon: s.lon, addr: s.addr });
  });
}
function savedSheet(s) {
  openSheet(s.name, `<div style="display:flex;gap:.4rem;flex-wrap:wrap;margin-bottom:.6rem">${tBadge(s)}${s.project ? `<span class="chip">📁 ${esc(s.project)}</span>` : ''}</div>
    ${(s.note || s.serial || s.parcel) ? `<div class="card info"><h2>Bilgiler</h2>${s.note ? `<div class="note">${esc(s.note)}</div>` : ''}${s.serial ? `<div class="kv"><span>Seri / etiket no</span><span>${esc(s.serial)}</span></div>` : ''}${s.parcel ? `<div class="kv"><span>Ada / Parsel</span><span>${esc(s.parcel)}</span></div>` : ''}</div>` : `<button class="btn ghost sm" id="svNote" style="margin-bottom:.8rem;width:100%">📝 Not ekle</button>`}
    ${statusHTML(s)}
    ${opsHTML(s)}
    ${maintHTML(s)}
    ${baHTML(s)}
    <div class="card"><h2>Fotoğraflar</h2><div class="photos" id="svPh"></div></div>
    <div id="detCard"></div>
    <div class="row"><button class="btn ghost sm" id="svEdit">${ICON.edit} Düzenle</button><button class="btn danger sm" id="svDel">${ICON.trash} Sil</button></div>
    <div class="hint" style="text-align:center">Kaydedilme: ${fmtDate(s.ts)}</div>`, b => {
    bindStatus(b, s, () => { savedSheet(s); renderPts(); renderToday(); });
    const P = { lat: s.lat, lon: s.lon, addr: s.addr || null, alt: s.alt, acc: s.acc ?? null };
    renderPoint(b.querySelector('#detCard'), P, { onAddr: p => { if (!s.addr) { s.addr = p.addr; saveSaved(); } } });
    const ph = b.querySelector('#svPh'), ids = s.photos || [];
    bindMaint(b, s); bindBA(b, s); bindOps(b, s);
    const aft = new Set(s.afterPh || []);
    ph.innerHTML = ids.map(id => `<img data-id="${id}" alt="" class="${aft.has(id) ? 'aft' : ''}">`).join('') +
      (s.status === 'onarildi' ? `<button class="add" data-c="2" style="border-color:#16a34a;color:#16a34a"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><path d="m9 13.5 2 2 4-4"/></svg>Onarım sonrası</button>` : '') +
      `<button class="add" data-c="1"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.5"/></svg>Fotoğraf çek</button>
       <button class="add" data-c="0"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/></svg>Galeriden</button>`;
    ph.querySelectorAll('img').forEach(im => { IDB.get(im.dataset.id).then(u => { if (u) im.src = u; }); im.onclick = () => photoView(s, im.dataset.id); });
    ph.querySelectorAll('.add').forEach(a => a.onclick = () => pickPhoto(s, a.dataset.c !== '0', () => { if ($('#sheet').classList.contains('on')) savedSheet(s); renderPts(); }, { after: a.dataset.c === '2' }));
    b.querySelector('#svEdit').onclick = () => editSaved(s, () => { savedSheet(s); renderPts(); });
    const sn = b.querySelector('#svNote'); if (sn) sn.onclick = () => editSaved(s, () => { savedSheet(s); renderPts(); });
    b.querySelector('#svDel').onclick = async () => {
      if (!await confirmDlg(`"${s.name}" silinsin mi?`, 'Sil', true)) return;
      (s.photos || []).forEach(id => IDB.del(id).catch(() => { }));
      saved = saved.filter(x => x !== s); saveSaved(); closeSheet(); renderPts(); MAP.render(); toast('Silindi');
    };
  });
}
const typeOpts = () => Object.entries(TYPES).map(([k, t]) => [k, t.n]);
function pointFields(s, defName) {
  return [
    { k: 'name', label: 'İsim', v: s.name || defName, ph: 'Direk 14, Trafo T-203…', autoName: s.name ? null : (t => `${(TYPES[t] || TYPES.diger).n.split(' ')[0]} ${saved.filter(x => x.type === t).length + 1}`) },
    { k: 'type', label: 'Tip', sel: typeOpts(), v: s.type || S.lastType || 'direk' },
    { k: 'project', label: 'Proje / iş emri (isteğe bağlı)', v: s.project ?? S.lastProj ?? '', list: projects(), ph: 'Çifteler hattı, İE-2026-118…' },
    ...(s.id ? [] : [{ k: 'status', label: 'Arıza durumu', sel: [['', 'Durum yok'], ...Object.entries(STATUS).map(([k, x]) => [k, x.e + ' ' + x.n])], v: s.status ?? ((s.type || S.lastType) === 'ariza' ? 'bildirildi' : '') }]),
    { k: 'serial', label: 'Seri / etiket no (isteğe bağlı)', v: s.serial || '', ph: 'Sayaç no, trafo kodu, direk etiketi…', scan: true },
    { k: 'parcel', label: 'Ada / Parsel (isteğe bağlı)', v: s.parcel || '', ph: '112/5' },
    { k: 'period', label: 'Periyodik kontrol', sel: MT_OPTS, v: String(s.period || 0) },
    { k: 'note', label: 'Not (isteğe bağlı)', area: true, v: s.note || '', ph: 'Durum, arıza açıklaması… 🎤 ile sesle yazabilirsin', mic: true }
  ];
}
async function editSaved(s, after) {
  const r = await formDlg('Noktayı düzenle', pointFields(s, s.name));
  if (!r) return;
  Object.assign(s, { name: r.name || s.name, type: r.type, project: r.project, note: r.note, serial: r.serial || '', parcel: r.parcel || '', period: +r.period || 0 });
  saveSaved(); MAP.render(); renderToday(); toast('Güncellendi'); after && after();
}
$('#clrHist').onclick = async () => { if (await confirmDlg('Tüm geçmiş silinsin mi?', 'Temizle', true)) { hist = []; saveHist(); renderPts(); } };

/* ---------- Dışa / içe aktarma ---------- */
const xmlEsc = s => String(s ?? '').replace(/[<>&"']/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' }[c]));
const stamp = () => dayKey(Date.now());
const fileBase = () => 'oedas-pusula' + (ptProj ? '-' + ptProj.replace(/[^\wçğıöşüÇĞİÖŞÜ-]+/g, '_') : '') + '-' + stamp();
function expList() { const l = filteredSaved(); if (!l.length) { toast(saved.length ? 'Filtreye uyan nokta yok' : 'Önce nokta kaydet'); return null; } return l; }
$('#expCsv').onclick = () => {
  const L = expList(); if (!L) return;
  const q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  const rows = [['İsim', 'Tip', 'Durum', 'Durum tarihi', 'Proje', 'Seri no', 'Ada/Parsel', 'Enlem', 'Boylam', 'Adres', 'Not', 'UTM', 'ITRF96 TM3', 'Google Maps', 'Fotoğraf', 'Tarih'].map(q).join(';')];
  for (const s of L) { const f = GEO.formats(s.lat, s.lon); rows.push([s.name, tInfo(s).n, s.status ? STATUS[s.status].n : '', s.status ? fmtDate(s.statusTs) : '', s.project, s.serial, s.parcel, s.lat.toFixed(6), s.lon.toFixed(6), s.addr, s.note, f[3].v, f[6].v, gmLink(s.lat, s.lon), (s.photos || []).length, fmtDate(s.ts)].map(q).join(';')); }
  saveFile(fileBase() + '.csv', 'text/csv', '﻿sep=;\r\n' + rows.join('\r\n'));
};
$('#expKml').onclick = () => {
  const L = expList(); if (!L) return;
  const styles = Object.entries(TYPES).map(([k, t]) => `<Style id="${k}"><IconStyle><color>ff${t.c.slice(5, 7)}${t.c.slice(3, 5)}${t.c.slice(1, 3)}</color><scale>1.1</scale><Icon><href>http://maps.google.com/mapfiles/kml/paddle/wht-blank.png</href></Icon></IconStyle></Style>`).join('');
  const pm = L.map(s => `  <Placemark><name>${xmlEsc(s.name)}</name><styleUrl>#${s.type || 'diger'}</styleUrl><description>${xmlEsc([tInfo(s).n, s.status ? 'Durum: ' + STATUS[s.status].n + ' (' + fmtDate(s.statusTs) + ')' : '', s.project, s.serial ? 'No: ' + s.serial : '', s.parcel ? 'Ada/Parsel: ' + s.parcel : '', s.addr, s.note].filter(Boolean).join('\n'))}</description><ExtendedData><Data name="durum"><value>${xmlEsc(s.status ? STATUS[s.status].n : '')}</value></Data><Data name="tip"><value>${xmlEsc(tInfo(s).n)}</value></Data><Data name="proje"><value>${xmlEsc(s.project || '')}</value></Data></ExtendedData><Point><coordinates>${s.lon.toFixed(7)},${s.lat.toFixed(7)},0</coordinates></Point></Placemark>`).join('\n');
  saveFile(fileBase() + '.kml', 'application/vnd.google-earth.kml+xml', `<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>OEDAŞ${ptProj ? ' - ' + xmlEsc(ptProj) : ''}</name>${styles}\n${pm}\n</Document></kml>\n`);
};
$('#expGpx').onclick = () => {
  const L = expList(); if (!L) return;
  const w = L.map(s => `  <wpt lat="${s.lat.toFixed(7)}" lon="${s.lon.toFixed(7)}">${s.alt != null ? `<ele>${s.alt}</ele>` : ''}<time>${new Date(s.ts).toISOString()}</time><name>${xmlEsc(s.name)}</name><desc>${xmlEsc([tInfo(s).n, s.project, s.addr, s.note].filter(Boolean).join(' | '))}</desc><type>${xmlEsc(tInfo(s).n)}</type></wpt>`).join('\n');
  saveFile(fileBase() + '.gpx', 'application/gpx+xml', `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="OEDAŞ" xmlns="http://www.topografix.com/GPX/1/1">\n${w}\n</gpx>\n`);
};
async function buildBackup() {
  const photos = {};
  for (const s of saved) for (const id of (s.photos || [])) { try { const u = await IDB.get(id); if (u) photos[id] = u; } catch { } }
  const tr = {};
  for (const t of tracks) { try { tr[t.id] = await IDB.get('trk_' + t.id); } catch { } }
  const set = Object.assign({}, S); delete set.gkey; delete set.cartoKey; delete set.s2Id; delete set.hgmKey;
  const tourD = {}; for (const t of tours) { try { tourD[t.id] = await IDB.get('tour_' + t.id); } catch { } }
  const ovD = {}; for (const o of overlays) { try { ovD[o.id] = await IDB.get('ovl_' + o.id); } catch { } }
  return JSON.stringify({ app: 'koordinat', v: 4, ts: Date.now(), saved, hist, set, photos, tracks, trackPts: tr, tours, tourData: tourD, shapes, overlays, ovlData: ovD, jobs });
}
$('#bkOut').onclick = async () => {
  toast('Yedek hazırlanıyor…');
  saveFile(`oedas-pusula-yedek-${stamp()}.json`, 'application/json', await buildBackup());
  S.lastBackup = Date.now(); saveS(); renderSettings();
};
async function autoBackup() {
  if (!AND || !AND.saveBackup || !S.autoBackup || !saved.length) return;
  if (Date.now() - (S.lastBackup || 0) < 7 * 864e5) return;
  try {
    const ok = AND.saveBackup(`oedas-pusula-otomatik-yedek-${stamp()}.json`, await buildBackup());
    if (ok) { S.lastBackup = Date.now(); saveS(); toast('Haftalık yedek alındı · İndirilenler/OEDAS Pusula'); }
  } catch { }
}
$('#bkIn').onclick = $('#impBtn').onclick = () => $('#impFile').click();
$('#impFile').onchange = e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  const rd = new FileReader(); rd.onload = () => importText(rd.result, f.name); rd.readAsText(f);
};
async function importText(t, name) {
  let pts = [];
  try {
    const low = name.toLowerCase();
    if (low.endsWith('.json') || t.trim().startsWith('{')) {
      const j = JSON.parse(t);
      if (j.app === 'koordinat' && j.kind === 'pack') { await importPack(j); return; }
      if (/^(FeatureCollection|Feature|Polygon|MultiPolygon|LineString|Point)$/.test(j.type || '')) { const F = parseGeoJSON(t); if (!F.length) { toast('Dosyada çizim bulunamadı'); return; } await addOverlayData(name.replace(/\.(geojson|json)$/i, ''), F); return; }
      if (j.app === 'koordinat') {
        if (Array.isArray(j.hist)) { hist = mergeBy(j.hist, hist).slice(0, 150); saveHist(); }
        if (j.set) { const keep = { gkey: S.gkey, cartoKey: S.cartoKey }; S = Object.assign({}, DEF_SET, j.set); if (!S.gkey) S.gkey = keep.gkey; if (!S.cartoKey) S.cartoKey = keep.cartoKey; saveS(); applyTheme(); renderSettings(); }
        if (j.photos) for (const [id, u] of Object.entries(j.photos)) { try { await IDB.put(id, u); } catch { } }
        if (Array.isArray(j.tracks)) for (const tr of j.tracks) {
          if (tracks.some(x => x.id === tr.id)) continue;
          try { if (j.trackPts && j.trackPts[tr.id]) await IDB.put('trk_' + tr.id, j.trackPts[tr.id]); tracks.unshift(tr); } catch { }
        }
        saveTracks();
        if (Array.isArray(j.tours)) for (const t of j.tours) { if (tours.some(x => x.id === t.id)) continue; try { if (j.tourData && j.tourData[t.id]) { await IDB.put('tour_' + t.id, j.tourData[t.id]); tours.push(t); } } catch { } }
        tours.sort((a, b) => b.t0 - a.t0); saveTours();
        if (Array.isArray(j.shapes)) { j.shapes.forEach(sh => { if (!shapes.some(x => x.id === sh.id)) shapes.push(sh); }); saveShapes(); }
        if (Array.isArray(j.jobs)) mergeJobs(j.jobs);
        if (Array.isArray(j.overlays)) for (const o of j.overlays) { if (overlays.some(x => x.id === o.id)) continue; try { if (j.ovlData && j.ovlData[o.id]) { await IDB.put('ovl_' + o.id, j.ovlData[o.id]); OVL.set(o.id, j.ovlData[o.id]); overlays.push(o); } } catch { } }
        saveOvl();
        pts = (j.saved || []).map(s => ({ ...s }));
      }
    } else if ((/<kml/i.test(t) && /<(Polygon|LineString)\b/i.test(t)) || (/<gpx/i.test(t) && /<trk\b|<rte\b/i.test(t))) {
      const F = /<gpx/i.test(t) ? parseGPX(t) : parseKML(t);
      if (F.length) { await addOverlayData(name.replace(/\.(kml|gpx)$/i, ''), F); return; }
    } else if (/<kml/i.test(t) || /<gpx/i.test(t)) {
      const doc = new DOMParser().parseFromString(t, 'application/xml');
      const tByName = n => (Object.entries(TYPES).find(([, v]) => v.n === n) || [])[0];
      doc.querySelectorAll('Placemark').forEach(p => {
        const c = p.querySelector('Point coordinates'); if (!c) return;
        const [lon, lat] = c.textContent.trim().split(/[\s,]+/).map(Number);
        const dv = n => { const d = [...p.querySelectorAll('Data')].find(x => x.getAttribute('name') === n); return d ? d.textContent.trim() : ''; };
        /* 4.13: ŞİMŞEK / CBS dışa aktarımı — ad boşsa direk kimliği (asset_id) ad olur */
        const sv = n => { const d = [...p.querySelectorAll('SimpleData')].find(x => x.getAttribute('name') === n); return d ? d.textContent.trim() : ''; };
        const aid = sv('asset_id'), anum = sv('asset_number');
        let nm = (p.querySelector('name')?.textContent || '').trim(), nt = (p.querySelector('description')?.textContent || '').trim();
        if (/^[\s/]*$/.test(nt)) nt = '';
        if (aid) {
          if (!nm) nm = aid;
          const info = [sv('element_class') && sv('element_class') + ' direk', sv('pole_function'), sv('material'), sv('height') && sv('height') + ' m', sv('physical_status') && sv('physical_status') !== 'NORMAL' ? '⚠ ' + sv('physical_status') : '', anum && 'Demirbaş no: ' + anum].filter(Boolean).join(' · ');
          if (!nt) nt = info;
          pts.push({ name: nm, note: nt, serial: anum || aid, lat, lon, type: 'direk', project: '', simsek: 1 });
          return;
        }
        pts.push({ name: nm, note: nt, lat, lon, type: tByName(dv('tip')), project: dv('proje') });
      });
      doc.querySelectorAll('wpt').forEach(w => pts.push({ name: w.querySelector('name')?.textContent || '', note: w.querySelector('desc')?.textContent || '', lat: +w.getAttribute('lat'), lon: +w.getAttribute('lon'), alt: w.querySelector('ele') ? +w.querySelector('ele').textContent : null, type: tByName(w.querySelector('type')?.textContent || '') }));
    } else {
      const lines = t.replace(/^﻿/, '').split(/\r?\n/).filter(l => l.trim() && !/^sep=/i.test(l));
      const sep = (lines[0].match(/;/g) || []).length >= (lines[0].match(/,/g) || []).length ? ';' : (lines[0].includes('\t') ? '\t' : ',');
      const split = l => { const out = []; let cur = '', q = false; for (let i = 0; i < l.length; i++) { const ch = l[i]; if (q) { if (ch === '"' && l[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; } else if (ch === '"') q = true; else if (ch === sep) { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out.map(x => x.trim()); };
      const head = split(lines[0]).map(h => h.toLocaleLowerCase('tr'));
      const fi = re => head.findIndex(h => re.test(h));
      let iLat = fi(/^(enlem|lat|latitude|y)$/), iLon = fi(/^(boylam|lon|lng|long|longitude|x)$/), iName = fi(/^(isim|ad|name|başlık|title)$/), iNote = fi(/^(not|note|açıklama|description|desc)$/), iAddr = fi(/^(adres|address)$/), iType = fi(/^(tip|type)$/), iProj = fi(/^(proje|project)$/);
      const tByName = n => (Object.entries(TYPES).find(([, v]) => v.n.toLocaleLowerCase('tr') === String(n || '').toLocaleLowerCase('tr')) || [])[0];
      let start = 1;
      if (iLat < 0 || iLon < 0) { iLat = -1; start = 0; }
      for (const l of lines.slice(start)) {
        const c = split(l);
        if (iLat >= 0) pts.push({ name: c[iName] || '', note: c[iNote] || '', addr: c[iAddr] || '', lat: +String(c[iLat]).replace(',', '.'), lon: +String(c[iLon]).replace(',', '.'), type: iType >= 0 ? tByName(c[iType]) : undefined, project: iProj >= 0 ? c[iProj] : '' });
        else { const p = GEO.parse(l) || GEO.parse(c.slice(1).join(' ')); if (p) pts.push({ name: GEO.parse(l) ? '' : c[0], lat: p[0], lon: p[1] }); }
      }
    }
  } catch (err) { toast('Dosya okunamadı'); return; }
  pts = pts.filter(p => isFinite(p.lat) && isFinite(p.lon) && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180);
  let added = 0;
  for (const p of pts) {
    { const ex = findSaved(p.lat, p.lon); if (ex) { if (p.simsek && p.name && /^Nokta \d+$/.test(ex.name || '')) { ex.name = p.name; ex.type = 'direk'; if (!ex.serial) ex.serial = p.serial; if (!ex.note) ex.note = p.note; } mergeOps(ex, p); continue; } }
    saved.push({ id: p.id || uid(), name: p.name || `Nokta ${saved.length + 1}`, type: p.type || 'diger', project: p.project || '', note: p.note || '', serial: p.serial || '', lat: p.lat, lon: p.lon, addr: p.addr || '', alt: p.alt ?? null, acc: p.acc ?? null, photos: p.photos || [], ts: p.ts || Date.now() });
    { const n = saved[saved.length - 1]; ['ops', 'afterPh', 'period', 'lastCheck', 'checkLog', 'status', 'statusTs', 'statusLog', 'parcel', 'cbs', 'cbsInfo'].forEach(k => { if (p[k] != null && n[k] == null) n[k] = p[k]; }); }
    added++;
  }
  saveSaved(); renderPts(); MAP.render();
  toast(added ? `${added} nokta eklendi` : 'Yeni nokta yok');
}
function mergeBy(a, b) { const seen = new Set(), out = []; for (const x of [...a, ...b]) { const k = key(x.lat, x.lon); if (!seen.has(k)) { seen.add(k); out.push(x); } } return out.sort((x, y) => y.ts - x.ts); }
