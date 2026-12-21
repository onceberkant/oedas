/* OEDAŞ Pusula — 02-konum (tools/bol.py ile index.html'den ayrıldı) */
/* ---------- Nokta kartı ---------- */
function findSaved(lat, lon) { const k = key(lat, lon); return saved.find(s => key(s.lat, s.lon) === k); }
function shareBody(P) {
  const lines = [];
  const sv = findSaved(P.lat, P.lon);
  if (sv && sv.name) {
    lines.push('📍 *' + sv.name + '*');
    lines.push([tInfo(sv).n, sv.status ? STATUS[sv.status].e + ' ' + STATUS[sv.status].n : '', sv.project ? '📁 ' + sv.project : ''].filter(Boolean).join(' · '));
    if (sv.serial) lines.push('🏷 No: ' + sv.serial);
    if (sv.parcel) lines.push('📐 Ada/Parsel: ' + sv.parcel);
    if (sv.note) lines.push('📝 ' + sv.note);
  }
  if (S.shareAddr && P.addr) lines.push(P.addr);
  lines.push(`${P.lat.toFixed(6)}, ${P.lon.toFixed(6)}`);
  if (S.shareCode) { const f = GEO.formats(P.lat, P.lon); lines.push('UTM: ' + f[3].v, 'Plus Code: ' + f[5].v); }
  if (S.shareLink) lines.push(gmLink(P.lat, P.lon));
  return lines.join('\n');
}
function accClass(a) { return a <= 10 ? 'ok' : a <= 30 ? 'warn' : 'bad'; }

function renderPoint(el, P, opt = {}) {
  // P: {lat, lon, addr?, acc?, alt?, altAcc?, speed?, heading?, live?}
  el.classList.add('card', 'pt');
  const fm = GEO.formats(P.lat, P.lon).filter(f => S.fmts.includes(f.id));
  const sv = findSaved(P.lat, P.lon);
  const chips = [], ext = [];
  if (P.acc != null) chips.push(`<span class="${accClass(P.acc)}">± ${Math.round(P.acc)} m</span>`);
  if (me && !opt.isMe) { const d = GEO.distance([me.lat, me.lon], [P.lat, P.lon]); chips.push(`<span>Bana ${GEO.fmtDist(d)} ${GEO.dirName(GEO.bearing([me.lat, me.lon], [P.lat, P.lon]))}</span>`); }
  chips.push(`<span data-elev>Rakım …</span>`);
  if (P.speed != null && P.speed > 0.5) chips.push(`<span>${(P.speed * 3.6).toFixed(1)} km/sa</span>`);
  if (P.heading != null && !isNaN(P.heading) && P.speed > 0.5) ext.push(`Yön ${Math.round(P.heading)}° ${GEO.dirName(P.heading)}`);
  if (P.alt != null) ext.push(`GPS rakım ${Math.round(P.alt)} m`);
  if (P.ts) ext.push(`Ölçüm ${new Date(P.ts).toLocaleTimeString('tr-TR')}`);
  const fmt = f => `<div class="fmt" data-copy="${esc(f.v)}"><div style="min-width:0"><div class="n">${esc(f.name)}</div><div class="v">${esc(f.v)}</div></div><span class="c">${ICON.copy}</span></div>`;
  /* 4.16: kartta adres, tek koordinat, WhatsApp ve üç işlem; gerisi "Diğer" altında. Açık/kapalı hali el._more'da (canlı takip kartı yeniden çizer) */
  el.innerHTML = `
    ${sv && !opt.inSaved ? `<div class="pname">${esc(sv.name)}</div>` : ''}
    <div class="addr ${P.addr ? '' : 'loading'}" data-addr>${P.addr ? esc(P.addr) : (P.addrErr ? esc(P.addrErr) : '<span class="spin"></span> Adres bulunuyor…')}</div>
    ${sv && sv.note && !opt.inSaved ? `<div class="hint" style="margin-top:.3rem">${esc(sv.note)}</div>` : ''}
    <div class="meta">${chips.join('')}</div>
    <div class="f0">${fm.slice(0, 1).map(fmt).join('')}</div>
    <button class="btn wa" data-a="wa">${ICON.wa} WhatsApp'ta gönder</button>
    <div class="grid">
      <button class="act" data-a="save">${sv ? ICON.saved : ICON.save}${sv ? 'Kayıtlı' : 'Kaydet'}</button>
      <button class="act" data-a="nav">${ICON.nav}Yol tarifi</button>
      <button class="act" data-a="map">${ICON.map}Haritada</button>
      <button class="act" data-more aria-expanded="${!!el._more}"><svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="19" cy="12" r="1.9"/></svg>Diğer</button>
    </div>
    <div class="pmore" ${el._more ? '' : 'hidden'}>
      <div class="grid">
        <button class="act" data-a="share">${ICON.share}Paylaş</button>
        <button class="act" data-a="copy">${ICON.copy}Kopyala</button>
        <button class="act" data-a="qr">${ICON.qr}QR kod</button>
        <button class="act" data-a="dist">${ICON.ruler}Mesafe</button>
        <button class="act" data-a="find"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="m12 5 2.5 7h-5z" fill="currentColor"/><path d="m12 19-2.5-7h5z"/></svg>Pusulayla bul</button>
        <button class="act" data-a="gsat">${ICON.sat}Google uydu</button>
        <button class="act" data-a="gpano">${ICON.pano}Sokak görünümü</button>
      </div>
      <div class="fmts">${fm.slice(1).map(fmt).join('')}</div>
      ${ext.length ? `<div class="hint">${ext.join(' · ')}</div>` : ''}
    </div>`;
  el.querySelector('[data-more]').onclick = e => { el._more = !el._more; el.querySelector('.pmore').hidden = !el._more; e.currentTarget.setAttribute('aria-expanded', String(el._more)); };
  el.querySelectorAll('[data-copy]').forEach(r => r.onclick = () => copy(r.dataset.copy));
  el.querySelectorAll('[data-a]').forEach(b => b.onclick = () => pointAction(b.dataset.a, P, el, opt));
  // Adres
  if (!P.addr && !P.addrErr) {
    const k = key(P.lat, P.lon); el.dataset.k = k;
    reverse(P.lat, P.lon).then(a => { P.addr = a || 'Bu noktada adres bulunamadı'; if (!a) P.addr = ''; P.addrErr = a ? null : 'Bu noktada adres bulunamadı'; })
      .catch(e => { P.addrErr = 'Adres alınamadı: ' + e.message; })
      .finally(() => {
        if (el.dataset.k !== k) return;
        const ad = el.querySelector('[data-addr]'); if (!ad) return;
        ad.classList.toggle('loading', !P.addr); ad.textContent = P.addr || P.addrErr;
        if (P.addr) { addHist(P); opt.onAddr && opt.onAddr(P); }
      });
  }
  // Rakım
  const ec = el.querySelector('[data-elev]');
  elevation(P.lat, P.lon).then(v => { if (ec) ec.textContent = v == null ? 'Rakım yok' : `Rakım ${Math.round(v)} m`; })
    .catch(() => { if (ec) ec.remove(); });
}

async function pointAction(a, P, el, opt) {
  const text = () => shareBody(P);
  if (a === 'share') shareText(text());
  else if (a === 'copy') copy(text());
  else if (a === 'wa') whatsApp(text());
  else if (a === 'save') {
    const sv = findSaved(P.lat, P.lon);
    if (sv) { editSaved(sv, () => renderPoint(el, P, opt)); return; }
    const n = saved.length + 1;
    const r = await formDlg('Noktayı kaydet', pointFields({}, shortAddr(P.addr).split(',')[0] || `Nokta ${n}`));
    if (!r) return;
    const sv2 = newSaved(P, r);
    toast('Kaydedildi'); renderPoint(el, P, opt); MAP.render && MAP.render();
    if (!opt.noSheet) savedSheet(sv2);
  }
  else if (a === 'nav') navSheet(P);
  else if (a === 'map') { closeSheet(); go('harita'); MAP.select({ lat: P.lat, lon: P.lon, addr: P.addr }, true); }
  else if (a === 'qr') qrSheet(P);
  else if (a === 'dist') { closeSheet(); go('araclar'); pgShow('mesafe'); setDist(me ? 'me' : 'man', 'pt:' + P.lat + ',' + P.lon); }
  else if (a === 'ext') openExt(gmLink(P.lat, P.lon));
  else if (a === 'gsat') openGSat(P.lat, P.lon);
  else if (a === 'gpano') openGPano(P.lat, P.lon);
  else if (a === 'hgm') openHgm(P.lat, P.lon);
  else if (a === 'find') { const sv = findSaved(P.lat, P.lon); compassSheet({ p: [P.lat, P.lon], n: sv ? sv.name : (shortAddr(P.addr).split(',')[0] || 'Seçilen nokta') }); }
}

function navSheet(P) {
  const ll = `${P.lat.toFixed(6)},${P.lon.toFixed(6)}`;
  const opts = [
    ['Google Haritalar – yol tarifi', `https://www.google.com/maps/dir/?api=1&destination=${ll}&travelmode=driving`],
    ['Google Haritalar – sadece göster', gmLink(P.lat, P.lon)],
    ['Yandex Navigasyon', `yandexnavi://build_route_on_map?lat_to=${P.lat.toFixed(6)}&lon_to=${P.lon.toFixed(6)}`],
    ['Yandex Haritalar', `https://yandex.com.tr/harita/?rtext=~${ll}&rtt=auto`],
    ['Waze', `https://waze.com/ul?ll=${ll}&navigate=yes`],
    ['Diğer harita uygulaması', `geo:${ll}?q=${ll}`]
  ];
  if (!AND) opts.pop();
  openSheet('Yol tarifi', `<div class="card list">${opts.map((o, i) => `<div class="it" data-i="${i}"><div class="ic">${ICON.nav}</div><div class="tx"><div class="t1">${o[0]}</div></div><div class="rt">›</div></div>`).join('')}</div>`,
    b => b.querySelectorAll('[data-i]').forEach(it => it.onclick = () => { openExt(opts[+it.dataset.i][1]); closeSheet(); }));
}

function qrSheet(P) {
  const kinds = { link: ['Google Maps linki', gmLink(P.lat, P.lon)], geo: ['geo: (harita uygulaması)', `geo:${P.lat.toFixed(6)},${P.lon.toFixed(6)}`], text: ['Tam metin', shareBody(P)] };
  openSheet('QR kod', `<div class="seg" id="qrSeg"><button data-k="link" class="on">Link</button><button data-k="geo">geo:</button><button data-k="text">Metin</button></div>
    <div class="qrbox"><canvas id="qrC"></canvas></div><div class="hint" id="qrH" style="text-align:center"></div>`, b => {
    const draw = k => {
      const m = makeQR(kinds[k][1]), n = m.length, sc = 8, q = 4, c = b.querySelector('#qrC');
      c.width = c.height = (n + q * 2) * sc; const x = c.getContext('2d');
      x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#000';
      for (let r = 0; r < n; r++) for (let cc = 0; cc < n; cc++) if (m[r][cc]) x.fillRect((cc + q) * sc, (r + q) * sc, sc, sc);
      b.querySelector('#qrH').textContent = 'Karşı taraf telefon kamerasıyla okutsun · ' + kinds[k][0];
      b.querySelectorAll('#qrSeg button').forEach(x => x.classList.toggle('on', x.dataset.k === k));
    };
    b.querySelectorAll('#qrSeg button').forEach(x => x.onclick = () => draw(x.dataset.k));
    draw('link');
  });
}

function newSaved(P, r) {
  const s = { id: uid(), name: r.name || `Nokta ${saved.length + 1}`, type: r.type || 'diger', project: r.project || '', note: r.note || '', serial: r.serial || '', parcel: r.parcel || '', lat: P.lat, lon: P.lon, addr: P.addr || '', alt: P.alt ?? null, acc: P.acc ?? null, photos: [], ts: Date.now() };
  if (r.status && STATUS[r.status]) { s.status = r.status; s.statusTs = s.ts; s.statusLog = [{ st: r.status, ts: s.ts }]; }
  if (+r.period) s.period = +r.period;
  S.lastType = s.type; S.lastProj = s.project; saveS();
  saved.unshift(s); saveSaved(); setTimeout(renderToday, 0);
  if (!s.addr) reverse(s.lat, s.lon).then(a => { if (a) { s.addr = a; saveSaved(); } }).catch(() => { });
  return s;
}

/* ---------- Geçmiş ---------- */
function addHist(P) {
  if (!P.addr) return;
  const k = key(P.lat, P.lon);
  hist = hist.filter(h => key(h.lat, h.lon) !== k);
  hist.unshift({ lat: P.lat, lon: P.lon, addr: P.addr, ts: Date.now(), src: P.src || '' });
  if (hist.length > 150) hist.length = 150;
  saveHist();
}

/* ---------- KONUMUM ---------- */
const locOut = document.createElement('div'); $('#locOut').appendChild(locOut); locOut.style.display = 'none';
let meP = null, lastGeoAt = null;
function geoErr(e) {
  const m = e.code === 1 ? 'Konum izni verilmedi. Telefon ayarlarından uygulamaya konum izni ver.' : e.code === 3 ? 'Konum zaman aşımına uğradı. Açık alanda tekrar dene.' : 'Konum alınamadı. Konum (GPS) açık mı?';
  $('#locMsg').innerHTML = `<span class="err">${m}</span>`;
}
function onPos(p, live) {
  const c = p.coords;
  me = { lat: c.latitude, lon: c.longitude, acc: c.accuracy, alt: c.altitude, altAcc: c.altitudeAccuracy, speed: c.speed, heading: c.heading, ts: p.timestamp || Date.now() };
  $('#locMsg').textContent = ''; $('#v-konum').classList.add('has');
  const moved = !lastGeoAt || GEO.distance([lastGeoAt.lat, lastGeoAt.lon], [me.lat, me.lon]) > 25;
  const keepAddr = !moved && meP && meP.addr;
  meP = { lat: me.lat, lon: me.lon, acc: me.acc, alt: me.alt, speed: me.speed, heading: me.heading, ts: me.ts, addr: keepAddr ? meP.addr : null, src: 'konum' };
  if (moved) lastGeoAt = { lat: me.lat, lon: me.lon };
  locOut.style.display = '';
  renderPoint(locOut, meP, { isMe: true });
  if (window.MAP) MAP.render();
}
/* 4.11: Telefonun konumu kapalıysa sor ya da aç */
let locAsked = false;
const locIsOn = () => { try { return !(AND && AND.locEnabled) || AND.locEnabled(); } catch { return true; } };
function locOffMsg() {
  $('#locMsg').innerHTML = `<span class="err">Telefonun konumu kapalı.</span> <button class="btn sm" id="locOnBtn" style="width:auto;display:inline-flex;margin:.4rem 0 0;padding:.45rem .9rem">Konumu aç</button>`;
  const b = $('#locOnBtn'); if (b) b.onclick = async () => { if (await ensureLoc(true)) { if (liveWanted || S.autoLive !== false) { liveWanted = true; setLive(true); } else locate(); } };
}
async function ensureLoc(ask = true) {
  if (locIsOn()) return true;
  locOffMsg();
  if (!ask || !(AND && AND.askLocation)) return false;
  const r = await nativeAsk('askLocation');
  if (r === 'on' || locIsOn()) { $('#locMsg').innerHTML = '<span class="spin"></span> Konum açıldı, bekleniyor…'; return true; }
  if (r === 'settings') toast('Konumu açıp uygulamaya geri dön');
  return false;
}
function locate() {
  if (!navigator.geolocation) { $('#locMsg').innerHTML = '<span class="err">Bu cihaz konum desteklemiyor.</span>'; return; }
  if (!locIsOn()) { ensureLoc(true).then(ok => { if (ok) locate(); }); return; }
  $('#locMsg').innerHTML = '<span class="spin"></span> Konum alınıyor…';
  lastGeoAt = null;
  navigator.geolocation.getCurrentPosition(p => onPos(p, false), geoErr, { enableHighAccuracy: true, timeout: 25000, maximumAge: 0 });
}
function setLive(on) {
  if (on && !navigator.geolocation) return;
  if (on && !locIsOn()) {
    if (watchId != null) { navigator.geolocation.clearWatch(watchId); watchId = null; }
    $('#liveTog').classList.add('on'); $('#liveBadge').classList.remove('on');
    const ask = !locAsked; locAsked = true;
    ensureLoc(ask).then(ok => { if (ok && liveWanted) setLive(true); });
    return;
  }
  if (watchId != null) { navigator.geolocation.clearWatch(watchId); watchId = null; }
  if (on) {
    $('#locMsg').innerHTML = '<span class="spin"></span> Konum alınıyor…';
    watchId = navigator.geolocation.watchPosition(p => onPos(p, true), e => { if (e.code === 1) { geoErr(e); liveWanted = false; setLive(false); } else $('#locMsg').innerHTML = '<span class="spin"></span> GPS sinyali bekleniyor…'; }, { enableHighAccuracy: true, timeout: 30000, maximumAge: 0 });
  } else if ($('#locMsg .spin')) $('#locMsg').textContent = '';
  $('#liveTog').classList.toggle('on', on); $('#liveBadge').classList.toggle('on', on);
}
$('#locBtn').onclick = locate;
$('#liveSw').onclick = () => { liveWanted = watchId == null; setLive(liveWanted); };
// Uygulama arka plandayken canlı takip GPS'i durdurur (pil), öne gelince devam eder
let liveWanted = false;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { if (watchId != null) { liveWanted = true; navigator.geolocation.clearWatch(watchId); watchId = null; } }
  else if (liveWanted && watchId == null) setLive(true);
  else if (!document.hidden && !locIsOn() && $('#locOnBtn') == null && liveWanted) locOffMsg();
});

/* ---------- ARA ---------- */
const qOut = $('#qOut');
async function doSearch(text) {
  const q = (text ?? $('#q').value).trim(); if (!q) return;
  $('#q').value = q; $('#q').blur();
  const c = GEO.parse(q);
  qOut.innerHTML = '';
  if (c) {
    $('#qMsg').textContent = '';
    const el = document.createElement('div'); qOut.appendChild(el);
    renderPoint(el, { lat: c[0], lon: c[1], src: 'ara' });
    return;
  }
  $('#qMsg').innerHTML = '<span class="spin"></span> Aranıyor…';
  try {
    const r = await search(q);
    if (!r.length) { $('#qMsg').innerHTML = '<span class="err">Sonuç bulunamadı. Daha açık yazmayı dene (mahalle, ilçe, il).</span>'; return; }
    $('#qMsg').textContent = `${r.length} sonuç`;
    const list = document.createElement('div'); list.className = 'card list res'; qOut.appendChild(list);
    list.innerHTML = r.map((x, i) => {
      const d = me ? GEO.fmtDist(GEO.distance([me.lat, me.lon], [+x.lat, +x.lon])) : '';
      const parts = x.display_name.split(',');
      return `<div class="it" data-i="${i}"><div class="ic">${ICON.pin}</div><div class="tx"><div class="t1">${esc(parts[0])}</div><div class="t2">${esc(parts.slice(1).join(',').trim())}</div></div><div class="rt">${d}</div></div>`;
    }).join('');
    const card = document.createElement('div'); qOut.appendChild(card);
    list.querySelectorAll('[data-i]').forEach(it => it.onclick = () => {
      const x = r[+it.dataset.i]; list.querySelectorAll('.it').forEach(e => e.style.background = ''); it.style.background = 'var(--soft)';
      const P = { lat: +x.lat, lon: +x.lon, addr: x.display_name, src: 'ara' }; addHist(P);
      renderPoint(card, P); card.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    if (r.length === 1) list.querySelector('.it').click();
  } catch (e) { $('#qMsg').innerHTML = `<span class="err">${esc(e.message)}</span>`; }
}
$('#qBtn').onclick = () => doSearch();
$('#q').addEventListener('keydown', e => { if (e.key === 'Enter') doSearch(); });
$('#pasteBtn').onclick = async () => { const t = await readClip(); if (!t) { toast('Pano boş'); return; } $('#q').value = t.trim(); doSearch(); };

/* ---------- Pano algılama ---------- */
let lastClip = store.get('lastClip', '');
async function checkClip() {
  if (!S.clip) return;
  const t = (await readClip() || '').trim();
  if (!t || t === lastClip || t.length > 600) return;
  const c = GEO.parse(t); if (!c) return;
  lastClip = t; store.set('lastClip', t);
  $('#clipTxt').textContent = `${c[0].toFixed(5)}, ${c[1].toFixed(5)}`;
  $('#clipBanner').classList.add('on');
  $('#clipOpen').onclick = () => { $('#clipBanner').classList.remove('on'); go('ara'); doSearch(t); };
}
$('#clipClose').onclick = () => $('#clipBanner').classList.remove('on');
window.onAppFocus = () => { setTimeout(checkClip, 250); };
document.addEventListener('visibilitychange', () => { if (!document.hidden && !AND) checkClip(); });
