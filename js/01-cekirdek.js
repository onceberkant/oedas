/* OEDAŞ Pusula — 01-cekirdek (tools/bol.py ile index.html'den ayrıldı) */
/* ---------- Amblem ve Hakkında ---------- */
const APP = { name: 'OEDAŞ', ver: '4.16', dev: 'Ahmet Berkant ÖNCE', year: 2026 };
const EMBLEM = `<rect width="120" height="120" rx="28" fill="#1e3a5f"/><circle cx="60" cy="60" r="40" fill="none" stroke="#e2e8f0" stroke-width="3"/><path d="M60 22v6M60 92v6M22 60h6M92 60h6" stroke="#e2e8f0" stroke-width="3"/><polygon points="60,30 71,60 49,60" fill="#f59e0b"/><polygon points="60,90 71,60 49,60" fill="#e2e8f0"/><circle cx="60" cy="60" r="4.5" fill="#1e3a5f"/>`;
function aboutHTML() {
  return `<svg class="emb" viewBox="0 0 120 120">${EMBLEM}</svg>
    <h2>${APP.name}</h2>
    <div class="hint" style="margin-top:.2rem">Sürüm ${APP.ver} · Reklamsız</div>
    <div class="hint" style="margin-top:.6rem">Elektrik dağıtım sahası için konum ve adres bulma, arıza kaydı ve takibi, tek tuşla güzergah turu, fotoğraflı rapor, iş rotası, çevrimdışı harita ve ekip paylaşımı tek uygulamada.</div>
    <div class="dev"><span style="font-size:.8rem">Tasarlayan ve geliştiren</span><b>${APP.dev}</b></div>
    <div class="hint" style="margin-top:.8rem">© ${APP.year} ${APP.dev}. Tüm hakları saklıdır.</div>`;
}
function aboutSheet() {
  openSheet('Hakkında', `<div class="card about">${aboutHTML()}</div>
    <div class="card"><h2>Veri kaynakları</h2>
      <div class="kv"><span>Adres arama</span><span>OpenStreetMap / Nominatim</span></div>
      <div class="kv"><span>Harita</span><span>OpenStreetMap</span></div>
      <div class="kv"><span>Uydu</span><span>Esri World Imagery · Google (uygulamada açılır)</span></div>
      <div class="kv"><span>Sokak görünümü</span><span>Google Haritalar (uygulamada açılır)</span></div>
      <div class="kv"><span>Topoğrafik</span><span>OpenTopoMap</span></div>
      <div class="kv"><span>Rakım</span><span>Open-Meteo</span></div>
      <div class="hint">ED50 değerleri ortalama datum parametreleriyle hesaplanır, ±5–10 m sapabilir. Resmi işlerde ITRF96 kullanın.</div>
    </div>`);
}

/* ---------- Depolama ---------- */
const store = {
  get(k, d) { try { const v = localStorage.getItem('kd_' + k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('kd_' + k, JSON.stringify(v)); } catch { } }
};
const DEF_SET = { theme: 'auto', fs: '1', fmts: ['dec', 'dms', 'utm', 'mgrs', 'plus', 'itrf'], clip: true, shareAddr: true, shareLink: true, shareCode: false, layer: 'osm', showSaved: true, mapEngine: 'osm', gkey: '', lvCal: { b: 0, g: 0 }, userName: '', cartoKey: '', nearAlert: true, nearDist: 25, avgSec: 30, tourDelay: 1, tourTypes: null, sort: 'new', autoBackup: true, lastBackup: 0, askedName: false, lastType: 'direk', lastProj: '', stampMap: true, tileAuto: true, autoLocate: true, autoLive: true, zoomBtns: false, remind: true, lastRemind: '', mapFilter: 'all', mapStatusColor: false, lastUpd: 0, skipVer: '', activeJob: '', lastCrew: '', lastKind: '', cbsShow: true, lastSafeBy: '', s2Id: '', s2Days: 30, s2Cc: 30, hgmKey: '' };
let S = Object.assign({}, DEF_SET, store.get('set', {}));
let saved = store.get('saved', []);
let hist = store.get('hist', []);
const saveS = () => store.set('set', S);
const saveSaved = () => store.set('saved', saved);
const saveHist = () => store.set('hist', hist);

/* ---------- Tema ---------- */
function applyTheme() {
  let t = S.theme;
  if (t === 'auto') {
    let night = false;
    try { night = AND && AND.isNight ? AND.isNight() : matchMedia('(prefers-color-scheme: dark)').matches; } catch { }
    t = night ? 'dark' : 'light';
  }
  document.documentElement.dataset.theme = t;
  document.documentElement.style.setProperty('--fs', S.fs);
  try { AND && AND.setBar && AND.setBar(!splashDone ? '#1e3a5f' : t === 'dark' ? '#101214' : '#ffffff', t === 'dark'); } catch { }
  const tc = $('meta[name=theme-color]'); if (tc) tc.content = t === 'dark' ? '#101214' : '#ffffff';
  $('#app').classList.toggle('zbon', !!S.zoomBtns);
  if (window.MAP) MAP.render();
}
try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme); } catch { }

/* ---------- Küçük yardımcılar ---------- */
let toastT;
function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 1800); }
function copy(t, msg) {
  if (AND && AND.copy) { AND.copy(t); return; }
  const done = () => toast(msg || 'Kopyalandı');
  if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(t).then(done, fallback); else fallback();
  function fallback() { const a = document.createElement('textarea'); a.value = t; a.style.position = 'fixed'; a.style.opacity = '0'; document.body.appendChild(a); a.select(); try { document.execCommand('copy'); done(); } catch { toast('Kopyalanamadı'); } a.remove(); }
}
async function readClip() {
  if (AND && AND.readClip) { try { return AND.readClip() || ''; } catch { return ''; } }
  try { return await navigator.clipboard.readText(); } catch { return ''; }
}
function openExt(url) {
  if (AND && AND.open) { AND.open(url); return; }
  const w = window.open(url, '_blank', 'noopener'); if (!w) location.href = url;
}
function whatsApp(text) {
  if (AND && AND.whatsapp) { AND.whatsapp(text); return; }
  openExt('https://wa.me/?text=' + encodeURIComponent(text));
}
function shareText(text) {
  if (AND && AND.share) { AND.share(text); return; }
  if (navigator.share) { navigator.share({ text }).catch(e => { if (e.name !== 'AbortError') copy(text, 'Panoya kopyalandı'); }); return; }
  copy(text, 'Paylaşım yok, panoya kopyalandı');
}
function saveFile(name, mime, content) {
  if (AND && AND.saveFile) { AND.saveFile(name, mime, content); return; }
  const b = new Blob([content], { type: mime }), a = document.createElement('a');
  a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
const key = (lat, lon) => lat.toFixed(5) + ',' + lon.toFixed(5);
const gmLink = (lat, lon) => `https://www.google.com/maps?q=${lat.toFixed(6)},${lon.toFixed(6)}`;
/* 4.4: Google Haritalar'ı uydu ya da sokak görünümünde açar (resmi Maps URLs; anahtar ve ücret gerekmez) */
const gmSatLink = (lat, lon, z = 19) => `https://www.google.com/maps/@?api=1&map_action=map&center=${lat.toFixed(6)},${lon.toFixed(6)}&zoom=${Math.max(3, Math.min(21, Math.round(z)))}&basemap=satellite`;
const gmPanoLink = (lat, lon) => `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${lat.toFixed(6)},${lon.toFixed(6)}`;
function openGSat(lat, lon, z) { openExt(gmSatLink(lat, lon, z)); }
function openGPano(lat, lon) { toast('Sokak görünümü açılıyor…'); openExt(gmPanoLink(lat, lon)); }
const gViewBtns = (attr) => `<div class="row" style="margin-top:.6rem"><button class="btn soft sm" style="white-space:nowrap;font-size:.86rem;padding-left:.4rem;padding-right:.4rem" ${attr}="gsat">${ICON.sat} Google uydu</button><button class="btn soft sm" style="white-space:nowrap;font-size:.86rem;padding-left:.4rem;padding-right:.4rem" ${attr}="gpano">${ICON.pano} Sokak görünümü</button></div>`;
/* 4.11: HGM Atlas sitesini açar; koordinatı panoya kopyalar (site arama kutusuna yapıştırılır). Anahtar gerekmez. */
function openHgm(lat, lon) {
  copy(`${lat.toFixed(6)}, ${lon.toFixed(6)}`, 'Koordinat kopyalandı');
  toast("Koordinat kopyalandı. HGM Atlas'ta arama kutusuna yapıştır.");
  setTimeout(() => openExt('https://atlas.harita.gov.tr/'), 700);
}
const fmtDate = ts => new Date(ts).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const shortAddr = a => a ? a.split(',').slice(0, 3).join(',').trim() : '';
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/* ---------- Ağ: adres ve rakım (önbellekli, hız sınırlı) ---------- */
const addrCache = new Map(store.get('acache', []));
let lastNom = 0;
async function nominatim(path) {
  const wait = Math.max(0, lastNom + 1100 - Date.now()); lastNom = Date.now() + wait;
  if (wait) await new Promise(r => setTimeout(r, wait));
  const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 12000);
  try {
    const r = await fetch('https://nominatim.openstreetmap.org/' + path + (path.includes('?') ? '&' : '?') + 'accept-language=tr&format=jsonv2', { signal: ctl.signal });
    if (!r.ok) throw new Error('Adres servisi yanıt vermedi (' + r.status + ')');
    return await r.json();
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('Adres servisi zaman aşımı');
    if (e instanceof TypeError) throw new Error('İnternet bağlantısı yok');
    throw e;
  } finally { clearTimeout(tm); }
}
async function reverse(lat, lon) {
  const k = key(lat, lon);
  if (addrCache.has(k)) return addrCache.get(k);
  const j = await nominatim(`reverse?lat=${lat}&lon=${lon}&zoom=18&addressdetails=1`);
  const a = j && !j.error ? trAddr(j) : '';
  addrCache.set(k, a);
  if (addrCache.size > 300) addrCache.delete(addrCache.keys().next().value);
  store.set('acache', [...addrCache]);
  return a;
}
async function search(q) {
  return await nominatim(`search?q=${encodeURIComponent(q)}&limit=8&addressdetails=0`);
}
const elevCache = new Map();
async function elevation(lat, lon) {
  const k = key(lat, lon);
  if (elevCache.has(k)) return elevCache.get(k);
  const r = await fetch(`https://api.open-meteo.com/v1/elevation?latitude=${lat.toFixed(5)}&longitude=${lon.toFixed(5)}`);
  if (!r.ok) throw new Error();
  const j = await r.json(); const v = j && j.elevation ? j.elevation[0] : null;
  elevCache.set(k, v); return v;
}

/* ---------- Konum durumu ---------- */
let me = null; // {lat,lon,acc,alt,altAcc,speed,heading,ts}
let watchId = null;

/* ---------- Görünümler ---------- */
const TITLES = { konum: 'OEDAŞ', ara: 'Ara', harita: 'Harita', noktalar: 'Noktalar', araclar: 'Araçlar' };
let curView = 'konum';
function go(v) {
  curView = v; $('#app').classList.toggle('mapv', v === 'harita');
  $$('.view').forEach(e => e.classList.toggle('on', e.id === 'v-' + v));
  $$('#nav button').forEach(b => b.classList.toggle('on', b.dataset.v === v));
  $('#title').textContent = TITLES[v]; pgShow(''); 
  $('#main').classList.toggle('full', v === 'harita');
  $('#clipBanner').style.display = v === 'harita' ? 'none' : '';
  if (v === 'harita') { MAP.init(); MAP.resize(); }
  if (v === 'noktalar') renderPts();
  if (v === 'konum') renderToday();
  if (v !== 'noktalar' && window.selMode) { selMode = false; SEL.clear(); }
  if (window.selBar) selBar();
  if (v === 'araclar') { fillDistSel(); renderSettings(); }
  if (v !== 'harita') $('#main').scrollTop = 0;
}
$$('#nav button').forEach(b => b.onclick = () => go(b.dataset.v));

/* ---------- Sheet / Dialog ---------- */
function openSheet(title, html, onOpen) {
  if (sheetCleanup) { const f = sheetCleanup; sheetCleanup = null; try { f(); } catch { } }
  $('#shTitle').textContent = title; $('#shBody').innerHTML = html;
  $('#sback').classList.add('on'); $('#sheet').classList.add('on'); $('#sheet').scrollTop = 0;
  if (onOpen) onOpen($('#shBody'));
}
let sheetCleanup = null;
function closeSheet() { $('#sback').classList.remove('on'); $('#sheet').classList.remove('on'); if (sheetCleanup) { const f = sheetCleanup; sheetCleanup = null; try { f(); } catch { } } }
$('#sback').onclick = closeSheet; $('#shClose').onclick = closeSheet;
let dlgResolve = null;
function dialog(html, onOpen) {
  return new Promise(res => {
    dlgResolve = res; $('#dlg').innerHTML = html; $('#dback').classList.add('on'); $('#dlg').classList.add('on');
    onOpen && onOpen($('#dlg'));
  });
}
function closeDlg(v) { $('#dback').classList.remove('on'); $('#dlg').classList.remove('on'); const r = dlgResolve; dlgResolve = null; r && r(v); }
$('#dback').onclick = () => closeDlg(null);
function confirmDlg(msg, okTxt = 'Evet', danger = false) {
  return dialog(`<h3>${esc(msg)}</h3><div class="row"><button class="btn ghost" data-r="0">Vazgeç</button><button class="btn ${danger ? 'danger' : ''}" data-r="1">${esc(okTxt)}</button></div>`,
    d => d.querySelectorAll('[data-r]').forEach(b => b.onclick = () => closeDlg(b.dataset.r === '1')));
}
function formDlg(title, fields, okTxt = 'Kaydet') {
  const fld0 = f => f.sel ? `<select data-k="${f.k}">${f.sel.map(([v, t]) => `<option value="${esc(v)}" ${v === f.v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`
    : f.area ? `<textarea rows="3" data-k="${f.k}" placeholder="${esc(f.ph || '')}">${esc(f.v || '')}</textarea>`
    : `<input data-k="${f.k}" ${f.type ? `type="${f.type}"` : ''} value="${esc(f.v || '')}" placeholder="${esc(f.ph || '')}" ${f.list ? `list="dl_${f.k}"` : ''}>${f.list ? `<datalist id="dl_${f.k}">${f.list.map(x => `<option value="${esc(x)}">`).join('')}</datalist>` : ''}`;
  const fld = f => { const ex = (f.mic && canMic() ? `<button type="button" class="ib" data-mic="${f.k}" aria-label="Sesle yaz">🎤</button>` : '') + (f.scan && canScan() ? `<button type="button" class="ib" data-scan="${f.k}" aria-label="Barkod okut">${ICON.qr}</button>` : ''); return ex ? `<div class="inb">${fld0(f)}${ex}</div>` : fld0(f); };
  /* 4.16: more:true olan alanlar "Diğer alanlar" altında; içi doluysa açık gelir (gizli değer kaydedilmesin) */
  const row = f => f.info ? `<div class="hint" style="margin:0 0 .2rem">${f.info}</div>` : `<label class="lbl">${esc(f.label)}</label>${fld(f)}`, gap = '<div style="height:.5rem"></div>';
  const mo = fields.filter(f => f.more), moOpen = mo.some(f => f.v && f.v !== '0');
  return dialog(`<h3>${esc(title)}</h3><div style="max-height:62vh;overflow-y:auto">${fields.filter(f => !f.more).map(row).join(gap)}${mo.length ? `<details class="fmore" ${moOpen ? 'open' : ''}><summary>Diğer alanlar</summary>${mo.map(row).join(gap)}</details>` : ''}</div>
    <div class="row" style="margin-top:1rem"><button class="btn ghost" data-r="0">Vazgeç</button><button class="btn" data-r="1">${esc(okTxt)}</button></div>`,
    d => {
      const inp = fields.some(f => f.noFocus) ? null : d.querySelector('input'); setTimeout(() => { inp && inp.focus(); inp && inp.select && inp.select(); }, 80);
      d.querySelectorAll('[data-r]').forEach(b => b.onclick = () => {
        if (b.dataset.r !== '1') return closeDlg(null);
        const o = {}; d.querySelectorAll('[data-k]').forEach(i => o[i.dataset.k] = i.value.trim()); closeDlg(o);
      });
      d.querySelectorAll('input').forEach(i => i.onkeydown = e => { if (e.key === 'Enter') d.querySelector('[data-r="1"]').click(); });
      d.querySelectorAll('[data-mic]').forEach(b => b.onclick = async () => {
        const el = d.querySelector(`[data-k="${b.dataset.mic}"]`); b.classList.add('rec');
        const t = await dictate(); b.classList.remove('rec');
        if (t) { el.value = (el.value.trim() ? el.value.trimEnd() + ' ' : '') + t; el.focus(); }
      });
      d.querySelectorAll('[data-scan]').forEach(b => b.onclick = async () => { const t = await scanCode(); if (t) { d.querySelector(`[data-k="${b.dataset.scan}"]`).value = t; vibrate(40); } });
      const ts = d.querySelector('select[data-k=type]'), nm = d.querySelector('input[data-k=name]'), af = fields.find(f => f.autoName);
      const ss = d.querySelector('select[data-k=status]');
      if (ts && ss) { let touched = false; ss.addEventListener('change', () => touched = true); ts.addEventListener('change', () => { if (!touched) ss.value = ts.value === 'ariza' ? 'bildirildi' : ''; }); }
      if (ts && nm && af) { let auto = nm.value; nm.addEventListener('input', () => auto = null); ts.onchange = () => { if (auto !== null && nm.value === auto) { nm.value = af.autoName(ts.value); auto = nm.value; } }; }
    });
}
// Android geri tuşu
window.onBack = function () {
  if ($('#dlg').classList.contains('on')) { closeDlg(null); return true; }
  if ($('#tour').classList.contains('on')) { tourHide(); return true; }
  if ($('#dlg').classList.contains('on')) { closeDlg(null); return true; }
  if ($('#sheet').classList.contains('on')) { closeSheet(); return true; }
  if (selMode) { selToggle(false); return true; }
  if (curView === 'harita' && MAP.measOn()) { MAP.measOff(); return true; }
  if (curView === 'harita' && $('#mapCard').classList.contains('on')) { MAP.select(null); return true; }
  if (pgBack()) return true;
  if (curView !== 'konum') { go('konum'); return true; }
  return false;
};
