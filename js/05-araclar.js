/* OEDAŞ Pusula — 05-araclar (tools/bol.py ile index.html'den ayrıldı) */
/* ---------- RAPOR (PDF) ---------- */
$('#repBtn').onclick = async () => {
  const L = expList(); if (!L) return;
  toast('Rapor hazırlanıyor…');
  const ph = {};
  for (const s of L) for (const id of (s.photos || [])) { try { ph[id] = await IDB.get(id); } catch { } }
  const title = 'Saha Raporu' + (ptProj ? ' – ' + ptProj : '');
  const cnt = {}; L.forEach(s => cnt[tInfo(s).n] = (cnt[tInfo(s).n] || 0) + 1);
  const rows = L.map((s, i) => {
    const f = GEO.formats(s.lat, s.lon);
    const aft = s.afterPh || [], hasBA = aft.some(id => ph[id]);
    const pics = (s.photos || []).filter(id => ph[id]).map(id => hasBA ? `<figure><img src="${ph[id]}"><figcaption>${aft.includes(id) ? 'Sonra (onarım sonrası)' : 'Önce'}</figcaption></figure>` : `<img src="${ph[id]}">`).join('');
    return `<section class="pt"><div class="ph"><span class="no">${i + 1}</span><b>${esc(s.name)}</b><span class="tb" style="background:${tInfo(s).c}">${esc(tInfo(s).n)}</span>${s.project ? `<span class="pr">${esc(s.project)}</span>` : ''}</div>
      <table><tr><th>WGS84</th><td>${f[0].v}</td><th>UTM</th><td>${f[3].v}</td></tr>
      <tr><th>DMS</th><td>${f[1].v}</td><th>ITRF96 TM3</th><td>${f[6].v}</td></tr>
      ${s.addr ? `<tr><th>Adres</th><td colspan="3">${esc(s.addr)}</td></tr>` : ''}
      ${s.serial || s.parcel ? `<tr><th>Seri no</th><td>${esc(s.serial || '—')}</td><th>Ada/Parsel</th><td>${esc(s.parcel || '—')}</td></tr>` : ''}
      ${s.note ? `<tr><th>Not</th><td colspan="3">${esc(s.note)}</td></tr>` : ''}
      <tr><th>Tarih</th><td>${fmtDate(s.ts)}</td><th>Harita</th><td><a href="${gmLink(s.lat, s.lon)}">Google Maps'te aç</a></td></tr></table>
      ${pics ? `<div class="pics">${pics}</div>` : ''}</section>`;
  }).join('');
  const html = `<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><title>${esc(title)}</title><style>
    @page{size:A4;margin:14mm 12mm}
    body{font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#0f172a;font-size:10.5pt;margin:0}
    header{display:flex;align-items:center;gap:12px;border-bottom:3px solid #1e3a5f;padding-bottom:10px;margin-bottom:12px}
    header svg{width:52px;height:52px}header h1{margin:0;font-size:18pt;color:#1e3a5f}header .s{color:#475569;font-size:9.5pt;margin-top:2px}
    .sum{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px}.sum span{background:#e8eef6;color:#1e3a5f;border-radius:99px;padding:3px 10px;font-size:9pt;font-weight:600}
    .pt{border:1px solid #cbd5e1;border-radius:8px;padding:9px 10px;margin-bottom:10px;page-break-inside:avoid}
    .ph{display:flex;align-items:center;gap:8px;margin-bottom:6px;font-size:12pt}
    .no{background:#1e3a5f;color:#fff;border-radius:50%;width:22px;height:22px;display:inline-flex;align-items:center;justify-content:center;font-size:9pt;font-weight:700}
    .tb{color:#fff;border-radius:99px;padding:2px 8px;font-size:8.5pt;font-weight:700}.pr{color:#475569;font-size:9pt}
    table{width:100%;border-collapse:collapse;font-size:9.5pt}th{text-align:left;color:#475569;font-weight:600;width:13%;padding:2px 4px;vertical-align:top}td{padding:2px 4px;vertical-align:top}
    .pics{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:7px}.pics img{width:100%;border-radius:6px}.pics figure{margin:0}.pics figcaption{text-align:center;font-size:8.5pt;font-weight:700;color:#1e3a5f}
    a{color:#1e3a5f}footer{margin-top:14px;border-top:1px solid #cbd5e1;padding-top:6px;color:#64748b;font-size:8.5pt;display:flex;justify-content:space-between}
  </style></head><body>
    <header><svg viewBox="0 0 120 120">${EMBLEM}</svg><div><h1>${esc(title)}</h1><div class="s">${fmtDate(Date.now())} · ${L.length} nokta${S.userName ? ' · Hazırlayan: ' + esc(S.userName) : ''}</div></div></header>
    <div class="sum">${Object.entries(cnt).map(([k, v]) => `<span>${esc(k)}: ${v}</span>`).join('')}</div>
    ${rows}
    <footer><span>OEDAŞ ${APP.ver} ile hazırlanmıştır</span><span>Geliştiren: ${APP.dev}</span></footer>
  </body></html>`;
  if (AND && AND.printHtml) AND.printHtml(fileBase(), html);
  else saveFile(fileBase() + '.html', 'text/html', html);
};

/* ---------- MESAFE ---------- */
function fillDistSel(keepA, keepB) {
  for (const id of ['dA', 'dB']) {
    const sel = $('#' + id), prev = (id === 'dA' ? keepA : keepB) ?? sel.value;
    let h = `<option value="me">Konumum${me ? '' : ' (bulunmadı)'}</option><option value="man">Elle koordinat gir</option>`;
    if (saved.length) h += `<optgroup label="Kayıtlı noktalar">${saved.map(s => `<option value="sv:${s.id}">★ ${esc(s.name)}</option>`).join('')}</optgroup>`;
    if (prev && prev.startsWith('pt:')) h += `<option value="${esc(prev)}">📌 Seçilen nokta</option>`;
    sel.innerHTML = h;
    sel.value = prev && [...sel.options].some(o => o.value === prev) ? prev : (id === 'dA' ? 'me' : (saved.length ? 'sv:' + saved[0].id : 'man'));
    $('#' + id + 'in').style.display = sel.value === 'man' ? '' : 'none';
  }
}
['dA', 'dB'].forEach(id => $('#' + id).onchange = () => { $('#' + id + 'in').style.display = $('#' + id).value === 'man' ? '' : 'none'; });
function setDist(a, b) { fillDistSel(a, b); $('#dOut').innerHTML = ''; if (a !== 'man') calcDist(); }
function resolveSel(id) {
  const v = $('#' + id).value;
  if (v === 'me') return me ? { p: [me.lat, me.lon], n: 'Konumum' } : null;
  if (v === 'man') { const p = GEO.parse($('#' + id + 'in').value); return p ? { p, n: 'Girilen nokta' } : null; }
  if (v.startsWith('sv:')) { const s = saved.find(x => x.id === v.slice(3)); return s ? { p: [s.lat, s.lon], n: s.name } : null; }
  if (v.startsWith('pt:')) { const [a, b] = v.slice(3).split(',').map(Number); return { p: [a, b], n: 'Seçilen nokta' }; }
  return null;
}
async function calcDist() {
  let A = resolveSel('dA'), B = resolveSel('dB');
  if ((!A && $('#dA').value === 'me') || (!B && $('#dB').value === 'me')) {
    $('#dOut').innerHTML = '<div class="hint"><span class="spin"></span> Konum alınıyor…</div>';
    try { await new Promise((res, rej) => navigator.geolocation.getCurrentPosition(p => { onPos(p, watchId != null); res(); }, rej, { enableHighAccuracy: true, timeout: 20000, maximumAge: 10000 })); }
    catch (e) { $('#dOut').innerHTML = '<div class="hint err">Konum alınamadı.</div>'; return; }
    A = resolveSel('dA'); B = resolveSel('dB');
  }
  if (!A || !B) { $('#dOut').innerHTML = '<div class="hint err">İki noktayı da seç ya da geçerli koordinat gir.</div>'; return; }
  const d = GEO.distance(A.p, B.p), br = GEO.bearing(A.p, B.p), rb = GEO.bearing(B.p, A.p);
  const mid = [(A.p[0] + B.p[0]) / 2, (A.p[1] + B.p[1]) / 2];
  $('#dOut').innerHTML = `
    <div style="display:flex;align-items:center;gap:1rem;margin-top:1rem">
      <svg class="compass" viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" fill="var(--bg)" stroke="var(--line)" stroke-width="2"/>
        <text x="50" y="16" text-anchor="middle" font-size="12" font-weight="700" fill="var(--mute)">K</text>
        <g transform="rotate(${br} 50 50)"><path d="M50 14 L58 54 L50 48 L42 54 Z" fill="var(--pin)"/><path d="M50 86 L42 54 L50 60 L58 54 Z" fill="var(--mute)" opacity=".5"/></g></svg>
      <div><div class="big">${GEO.fmtDist(d)}</div><div class="hint" style="margin:0">Kuş uçuşu · ${Math.round(br)}° ${GEO.dirLong(br)}</div></div>
    </div>
    <div style="margin-top:.8rem">
      <div class="kv"><span>${esc(A.n)} → ${esc(B.n)}</span><span>${br.toFixed(1)}° (${GEO.dirName(br)})</span></div>
      <div class="kv"><span>Ters yön</span><span>${rb.toFixed(1)}° (${GEO.dirName(rb)})</span></div>
      <div class="kv"><span>Metre</span><span>${Math.round(d).toLocaleString('tr-TR')} m</span></div>
      <div class="kv"><span>Orta nokta</span><span>${mid[0].toFixed(5)}, ${mid[1].toFixed(5)}</span></div>
    </div>
    <div class="row" style="margin-top:.8rem"><button class="btn soft sm" id="dMap">${ICON.map} Haritada göster</button><button class="btn soft sm" id="dNav">${ICON.nav} Yol tarifi</button></div>`;
  $('#dMap').onclick = () => { go('harita'); MAP.showLine(A.p, B.p); };
  $('#dNav').onclick = () => navSheet({ lat: B.p[0], lon: B.p[1] });
}
$('#dBtn').onclick = calcDist;

/* ---------- AYARLAR ---------- */
function renderSettings() {
  $('#bkInfo').textContent = S.lastBackup ? `Son yedek: ${fmtDate(S.lastBackup)}` : 'Henüz yedek alınmadı. Telefon değiştirirken noktaları taşımak için de kullanılır.';
  $('#bkAuto .tog').classList.toggle('on', !!S.autoBackup);
  $('#bkAuto').onclick = () => { S.autoBackup = !S.autoBackup; saveS(); renderSettings(); };
  $('#setUser').value = S.userName || '';
  $('#setUser').onchange = e => { S.userName = e.target.value.trim(); saveS(); toast('Kaydedildi'); };
  $$('#setTheme button').forEach(b => { b.classList.toggle('on', b.dataset.v === S.theme); b.onclick = () => { S.theme = b.dataset.v; saveS(); applyTheme(); renderSettings(); }; });
  $$('#setFs button').forEach(b => { b.classList.toggle('on', b.dataset.v === String(S.fs)); b.onclick = () => { S.fs = b.dataset.v; saveS(); applyTheme(); renderSettings(); }; });
  const all = GEO.formats(41, 29);
  $('#setFmts').innerHTML = all.map(f => `<div class="sw" data-f="${f.id}"><div class="tx">${esc(f.name.replace(/\(DOM \d+°\)/, '(3°)'))}</div><div class="tog ${S.fmts.includes(f.id) ? 'on' : ''}"></div></div>`).join('');
  $$('#setFmts [data-f]').forEach(r => r.onclick = () => {
    const id = r.dataset.f; S.fmts = S.fmts.includes(id) ? S.fmts.filter(x => x !== id) : all.map(f => f.id).filter(x => x === id || S.fmts.includes(x));
    if (!S.fmts.length) S.fmts = ['dec'];
    saveS(); renderSettings(); if (meP) renderPoint(locOut, meP, { isMe: true });
  });
  const beh = [
    ['nearAlert', 'Turda "daha önce işaretli" uyarısı', 'Onarılmamış arızalı noktaya 25 m yaklaşınca titreşimle uyarır'],
    ['autoLive', 'Açılışta canlı takip', 'Uygulama açılır açılmaz canlı takip başlar; arka plandayken pil için durur'],
    ['autoLocate', 'Açılışta konumumu bul', 'Canlı takip kapalıysa açılışta konum bir kez alınır'],
    ['remind', 'Bekleyen arıza hatırlatması', 'Açılışta 3 günden uzun süredir onarılmayan arızaları bir kez (günde) hatırlatır'],
    ['stampMap', 'Fotoğraf damgasına küçük harita ekle', 'Fotoğrafın sağ üst köşesine noktanın yerini gösteren harita koyar'],
    ['clip', 'Panodaki koordinatı algıla', 'Kopyaladığın koordinat ya da Maps linkini uygulamayı açınca gösterir'],
    ['shareAddr', 'Paylaşırken adresi ekle', ''],
    ['shareLink', 'Paylaşırken Google Maps linki ekle', ''],
    ['shareCode', 'Paylaşırken UTM ve Plus Code ekle', ''],
    ['zoomBtns', 'Haritada + / − düğmeleri', 'Eldivenle ya da tek elle kullanırken; kapalıyken iki parmakla yakınlaştırılır']
  ];
  $('#setBeh').innerHTML = beh.map(b => `<div class="sw" data-b="${b[0]}"><div class="tx"><div>${b[1]}</div>${b[2] ? `<div class="t2">${b[2]}</div>` : ''}</div><div class="tog ${S[b[0]] ? 'on' : ''}"></div></div>`).join('');
  $$('#setBeh [data-b]').forEach(r => r.onclick = () => { S[r.dataset.b] = !S[r.dataset.b]; saveS(); renderSettings(); if (r.dataset.b === 'zoomBtns') applyTheme(); });
}

/* ---------- SAHA ARAÇLARI: Su terazisi ve Pusula ---------- */
function vibrate(ms) { try { if (AND && AND.vibrate) AND.vibrate(ms); else if (navigator.vibrate) navigator.vibrate(ms); } catch { } }
function keepAwake(on) { try { AND && AND.keepAwake && AND.keepAwake(!!on); } catch { } }
function levelSheet() {
  openSheet('Su terazisi', `<div class="card">
      <div class="lvl"><svg viewBox="0 0 200 200" id="lvSvg">
        <circle cx="100" cy="100" r="92" fill="var(--bg)" stroke="var(--line)" stroke-width="2"/>
        <circle cx="100" cy="100" r="62" fill="none" stroke="var(--line)" stroke-width="1.5" stroke-dasharray="4 5"/>
        <circle cx="100" cy="100" r="31" fill="none" stroke="var(--line)" stroke-width="1.5" stroke-dasharray="4 5"/>
        <path d="M100 8v184M8 100h184" stroke="var(--line)" stroke-width="1.5"/>
        <circle cx="100" cy="100" r="17" fill="none" stroke="var(--mute)" stroke-width="2.5"/>
        <circle id="lvB" cx="100" cy="100" r="14" fill="#f59e0b" opacity=".92"/>
      </svg></div>
      <div style="text-align:center"><div class="big" id="lvT" style="font-size:2.2rem">—</div><div class="hint" id="lvS" style="margin:0">Eğim</div></div>
      <div style="margin-top:.8rem">
        <div class="kv"><span>Sağ–sol (X)</span><span id="lvX">—</span></div>
        <div class="kv"><span>Ön–arka (Y)</span><span id="lvY">—</span></div>
        <div class="kv"><span>Eğim yüzdesi</span><span id="lvP">—</span></div>
      </div>
      <div class="row" style="margin-top:.8rem"><button class="btn soft sm" id="lvCal">Sıfırla (kalibre et)</button><button class="btn ghost sm" id="lvClr">Kalibrasyonu sil</button></div>
      <div class="hint" id="lvH">Telefonu ölçmek istediğin yüzeye düz koy. Kabarcık ortadaki halkaya girip yeşile dönünce yüzey yataydır. Telefon kılıfı veya kamera çıkıntısı sapma yapıyorsa düz bir yüzeyde "Sıfırla"ya bas.</div>
    </div>`, b => {
    let fb = null, fg = null, lastOk = false, got = false, raw = { b: 0, g: 0 };
    const B = b.querySelector('#lvB');
    const on = e => {
      if (e.beta == null || e.gamma == null) return;
      got = true; raw = { b: e.beta, g: e.gamma };
      fb = fb == null ? e.beta : fb + (e.beta - fb) * 0.25;
      fg = fg == null ? e.gamma : fg + (e.gamma - fg) * 0.25;
      let y = fb - S.lvCal.b, x = fg - S.lvCal.g;
      if (y > 90) y = 180 - y; else if (y < -90) y = -180 - y;
      const tilt = Math.min(90, Math.hypot(x, y));
      const k = 78 / 15, rr = Math.min(78, Math.hypot(x, y) * k), ang = Math.atan2(-y, -x);
      B.setAttribute('cx', (100 + rr * Math.cos(ang)).toFixed(1)); B.setAttribute('cy', (100 + rr * Math.sin(ang)).toFixed(1));
      const ok = tilt < 0.5;
      B.setAttribute('fill', ok ? '#16a34a' : tilt < 2 ? '#84cc16' : '#f59e0b');
      b.querySelector('#lvT').textContent = tilt.toFixed(1).replace('.', ',') + '°';
      b.querySelector('#lvS').textContent = ok ? 'Tam yatay ✓' : 'Eğim';
      b.querySelector('#lvX').textContent = (x >= 0 ? 'sağ ' : 'sol ') + Math.abs(x).toFixed(1).replace('.', ',') + '°';
      b.querySelector('#lvY').textContent = (y >= 0 ? 'ön ' : 'arka ') + Math.abs(y).toFixed(1).replace('.', ',') + '°';
      b.querySelector('#lvP').textContent = '%' + (Math.tan(tilt * Math.PI / 180) * 100).toFixed(1).replace('.', ',');
      if (ok && !lastOk) vibrate(60); lastOk = ok;
    };
    window.addEventListener('deviceorientation', on);
    keepAwake(true);
    const chk = setTimeout(() => { if (!got) b.querySelector('#lvH').innerHTML = '<span class="err">Eğim sensöründen veri gelmiyor. Bu cihazda sensör olmayabilir.</span>'; }, 2500);
    b.querySelector('#lvCal').onclick = () => { if (!got) return; S.lvCal = { b: raw.b, g: raw.g }; saveS(); toast('Sıfırlandı'); };
    b.querySelector('#lvClr').onclick = () => { S.lvCal = { b: 0, g: 0 }; saveS(); toast('Kalibrasyon silindi'); };
    sheetCleanup = () => { window.removeEventListener('deviceorientation', on); clearTimeout(chk); keepAwake(false); };
  });
}

function compassSheet(preTgt) {
  const opts = (preTgt ? `<option value="pre" selected>📌 ${esc(preTgt.n)}</option>` : '') + saved.map(s => `<option value="sv:${s.id}">★ ${esc(s.name)}</option>`).join('');
  openSheet('Pusula', `<div class="card">
      <div class="lvl"><svg viewBox="0 0 200 200">
        <circle cx="100" cy="100" r="94" fill="var(--bg)" stroke="var(--line)" stroke-width="2"/>
        <g id="cpRose">
          ${Array.from({ length: 72 }, (_, i) => { const a = i * 5, L = a % 30 === 0 ? 12 : a % 10 === 0 ? 8 : 5; return `<line x1="100" y1="10" x2="100" y2="${10 + L}" stroke="var(--mute)" stroke-width="${a % 30 === 0 ? 2 : 1}" transform="rotate(${a} 100 100)"/>`; }).join('')}
          ${[['K', 0], ['D', 90], ['G', 180], ['B', 270]].map(([t, a]) => `<text x="100" y="40" text-anchor="middle" font-size="16" font-weight="700" fill="${t === 'K' ? '#e11d48' : 'var(--ink)'}" transform="rotate(${a} 100 100)">${t}</text>`).join('')}
          ${[30, 60, 120, 150, 210, 240, 300, 330].map(a => `<text x="100" y="38" text-anchor="middle" font-size="9" fill="var(--mute)" transform="rotate(${a} 100 100)">${a}</text>`).join('')}
        </g>
        <g id="cpTgt" style="display:none"><path d="M100 50 L109 74 L100 69 L91 74 Z" fill="#16a34a"/></g>
        <path d="M100 2 L107 16 L93 16 Z" fill="#f59e0b"/>
        <circle cx="100" cy="100" r="3" fill="var(--mute)"/>
      </svg></div>
      <div style="text-align:center"><div class="big" id="cpH" style="font-size:2.4rem">—</div><div class="hint" id="cpD" style="margin:0">Telefonun baktığı yön</div></div>
      <label class="lbl" style="margin-top:.8rem">Hedefe yön göster</label>
      <select id="cpSel"><option value="">Hedef yok</option>${opts}</select>
      <div id="cpInfo" class="hint"></div>
      <div class="hint" id="cpHint">Telefonu yere paralel tut. Direk, trafo, araç gibi metal ve elektrikli ekipmana yakınken sapma olur. Değerler tutarsızsa telefonu havada 8 çizerek kalibre et.</div>
    </div>`, b => {
    let hd = null, got = false, absOK = false, tgt = null, wid = null, arrived = false;
    const rose = b.querySelector('#cpRose'), tg = b.querySelector('#cpTgt');
    const scr = () => (screen.orientation && screen.orientation.angle) || window.orientation || 0;
    const upd = h => {
      got = true;
      hd = hd == null ? h : (hd + ((((h - hd) % 360) + 540) % 360 - 180) * 0.2 + 360) % 360;
      rose.setAttribute('transform', `rotate(${-hd} 100 100)`);
      b.querySelector('#cpH').textContent = Math.round(hd) + '° ' + GEO.dirName(hd);
      b.querySelector('#cpD').textContent = GEO.dirLong(hd) + ' yönüne bakıyorsun';
      showTgt();
    };
    const onAbs = e => { if (e.alpha == null) return; absOK = true; upd((360 - e.alpha + scr()) % 360); };
    const onRel = e => {
      if (absOK) return;
      if (e.webkitCompassHeading != null) { upd((e.webkitCompassHeading + scr()) % 360); return; }
      if (e.absolute && e.alpha != null) upd((360 - e.alpha + scr()) % 360);
    };
    function showTgt() {
      if (!tgt || !me) { tg.style.display = 'none'; return; }
      const br = GEO.bearing([me.lat, me.lon], tgt.p), d = GEO.distance([me.lat, me.lon], tgt.p);
      tg.style.display = ''; tg.setAttribute('transform', `rotate(${br - (hd || 0)} 100 100)`);
      const diff = ((br - (hd || 0)) % 360 + 540) % 360 - 180;
      const near = d <= Math.max(10, (me.acc || 0) * 0.8);
      if (near && !arrived) { arrived = true; vibrate(400); toast('Hedefe ulaştın ✓'); } else if (d > 25) arrived = false;
      b.querySelector('#cpInfo').innerHTML = near ? `<b style="color:var(--ok);font-size:1.15rem">✓ Hedefe ulaştın</b><br>${esc(tgt.n)} · ${GEO.fmtDist(d)}` : `<b>${esc(tgt.n)}</b> · <b style="font-size:1.15rem">${GEO.fmtDist(d)}</b> · ${Math.round(br)}° ${GEO.dirName(br)}<br>${Math.abs(diff) < 8 ? '<span style="color:var(--ok)">✓ Tam karşında, düz ilerle</span>' : (diff > 0 ? 'Sağa dön ' : 'Sola dön ') + Math.abs(Math.round(diff)) + '°'}`;
    }
    b.querySelector('#cpSel').onchange = e => {
      const v = e.target.value; const s = saved.find(x => 'sv:' + x.id === v);
      tgt = v === 'pre' ? preTgt : s ? { p: [s.lat, s.lon], n: s.name } : null; arrived = false;
      if (tgt && !me) b.querySelector('#cpInfo').innerHTML = '<span class="spin"></span> Konum alınıyor…';
      if (!tgt) b.querySelector('#cpInfo').textContent = '';
      if (tgt && wid == null && navigator.geolocation) wid = navigator.geolocation.watchPosition(p => { onPos(p, watchId != null); showTgt(); }, () => { b.querySelector('#cpInfo').innerHTML = '<span class="err">Konum alınamadı</span>'; }, { enableHighAccuracy: true, maximumAge: 3000, timeout: 30000 });
      showTgt();
    };
    window.addEventListener('deviceorientationabsolute', onAbs);
    window.addEventListener('deviceorientation', onRel);
    keepAwake(true);
    if (preTgt) b.querySelector('#cpSel').onchange({ target: b.querySelector('#cpSel') });
    const chk = setTimeout(() => { if (!got) b.querySelector('#cpHint').innerHTML = '<span class="err">Pusula sensöründen veri gelmiyor. Bu cihazda manyetik sensör olmayabilir.</span>'; }, 3000);
    sheetCleanup = () => {
      window.removeEventListener('deviceorientationabsolute', onAbs); window.removeEventListener('deviceorientation', onRel);
      clearTimeout(chk); keepAwake(false);
      if (wid != null) navigator.geolocation.clearWatch(wid);
    };
  });
}
$('#toolLevel').onclick = levelSheet;
$('#toolCompass').onclick = () => compassSheet();

/* ---------- HASSAS (ORTALAMALI) ÖLÇÜM ---------- */
function avgSheet() {
  openSheet('Hassas konum ölçümü', `<div class="card">
      <div class="hint" style="margin-top:0">Telefonu sabit tut, mümkünse noktanın üstüne koy. Uygulama seçtiğin süre boyunca sürekli ölçüm alır ve ortalamasını hesaplar. Sonuç tek ölçümden çok daha hassastır.</div>
      <label class="lbl" style="margin-top:.7rem">Süre</label>
      <div class="seg" id="avSeg"><button data-v="15">15 sn</button><button data-v="30">30 sn</button><button data-v="60">1 dk</button><button data-v="120">2 dk</button></div>
      <button class="btn" id="avGo">Ölçümü başlat</button>
      <div class="prog"><i id="avBar"></i></div>
      <div class="kv"><span>Örnek sayısı</span><span id="avN">0</span></div>
      <div class="kv"><span>Anlık doğruluk</span><span id="avA">—</span></div>
      <div class="kv"><span>Ölçümlerin dağılımı</span><span id="avS">—</span></div>
    </div><div id="avOut"></div>`, b => {
    let wid = null, tick = null, smp = [], t0 = 0, running = false;
    const segs = () => b.querySelectorAll('#avSeg button').forEach(x => { x.classList.toggle('on', +x.dataset.v === S.avgSec); x.onclick = () => { if (running) return; S.avgSec = +x.dataset.v; saveS(); segs(); }; });
    segs();
    const stats = () => {
      let sw = 0, la = 0, lo = 0, al = 0, alw = 0;
      for (const q of smp) { const w = 1 / Math.max(1, q.acc) ** 2; sw += w; la += q.lat * w; lo += q.lon * w; if (q.alt != null) { al += q.alt * w; alw += w; } }
      const m = [la / sw, lo / sw];
      const rms = Math.sqrt(smp.reduce((a, q) => a + GEO.distance(m, [q.lat, q.lon]) ** 2, 0) / smp.length);
      return { lat: m[0], lon: m[1], alt: alw ? al / alw : null, spread: rms, acc: Math.max(rms, Math.sqrt(1 / sw)) };
    };
    const stop = () => { running = false; if (wid != null) navigator.geolocation.clearWatch(wid); wid = null; clearInterval(tick); keepAwake(false); b.querySelector('#avGo').textContent = 'Yeniden ölç'; };
    const finish = () => {
      stop();
      if (smp.length < 3) { b.querySelector('#avOut').innerHTML = '<div class="card hint err">Yeterli ölçüm alınamadı. Açık alanda tekrar dene.</div>'; return; }
      const r = stats();
      b.querySelector('#avOut').innerHTML = `<div class="card" style="border-color:var(--ok)"><b style="color:var(--ok)">✓ ${smp.length} ölçümün ortalaması</b><div class="hint" style="margin:.2rem 0 0">Tahmini hassasiyet ±${r.acc.toFixed(1).replace('.', ',')} m</div></div><div id="avCard"></div>`;
      const P = { lat: r.lat, lon: r.lon, acc: r.acc, alt: r.alt, src: 'hassas' };
      renderPoint(b.querySelector('#avCard'), P, { noSheet: false });
      vibrate(120);
    };
    b.querySelector('#avGo').onclick = () => {
      if (running) { finish(); return; }
      if (!navigator.geolocation) { toast('Konum desteklenmiyor'); return; }
      smp = []; t0 = Date.now(); running = true; keepAwake(true);
      b.querySelector('#avOut').innerHTML = ''; b.querySelector('#avGo').textContent = 'Erken bitir';
      wid = navigator.geolocation.watchPosition(p => {
        const c = p.coords; if (c.accuracy > 60) { b.querySelector('#avA').textContent = '±' + Math.round(c.accuracy) + ' m (zayıf, atlandı)'; return; }
        smp.push({ lat: c.latitude, lon: c.longitude, acc: c.accuracy, alt: c.altitude });
        b.querySelector('#avN').textContent = smp.length;
        b.querySelector('#avA').textContent = '±' + c.accuracy.toFixed(1).replace('.', ',') + ' m';
        if (smp.length > 2) b.querySelector('#avS').textContent = '±' + stats().spread.toFixed(1).replace('.', ',') + ' m';
      }, e => { if (e.code === 1) { geoErr(e); stop(); } }, { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 });
      let lastPoll = 0;
      tick = setInterval(() => {
        if (Date.now() - lastPoll > 1000) { lastPoll = Date.now(); navigator.geolocation.getCurrentPosition(p => { const c = p.coords; if (running && c.accuracy <= 60) { smp.push({ lat: c.latitude, lon: c.longitude, acc: c.accuracy, alt: c.altitude }); b.querySelector('#avN').textContent = smp.length; b.querySelector('#avA').textContent = '±' + c.accuracy.toFixed(1).replace('.', ',') + ' m'; if (smp.length > 2) b.querySelector('#avS').textContent = '±' + stats().spread.toFixed(1).replace('.', ',') + ' m'; } }, () => { }, { enableHighAccuracy: true, maximumAge: 0, timeout: 4000 }); }
        const f = Math.min(1, (Date.now() - t0) / (S.avgSec * 1000));
        b.querySelector('#avBar').style.width = (f * 100).toFixed(1) + '%';
        if (f >= 1) finish();
      }, 200);
    };
    sheetCleanup = () => { if (running) stop(); };
  });
}

/* ---------- İZ KAYDI ---------- */
let tracks = store.get('tracks', []);
const saveTracks = () => store.set('tracks', tracks);
const TRK = { on: false, pts: [], t0: 0, dist: 0, wid: null, tick: null };
function fmtDur(ms) {
  const s = Math.round(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), ss = s % 60;
  return h ? `${h} sa ${String(m).padStart(2, '0')} dk` : `${m} dk ${String(ss).padStart(2, '0')} sn`;
}
function trkSvcPoll() {
  if (!TRK.on || !TRK.svc) return;
  let r; try { r = JSON.parse(AND.svcPull()); } catch { return; }
  (r.pts || []).forEach(p => TRK.pts.push([p[0], p[1], p[2], p[4] != null && isFinite(p[4]) ? Math.round(p[4] * 10) / 10 : null]));
  if (r.dist != null) TRK.dist = r.dist;
  if ((r.pts || []).length) { MAP.setTrack(TRK.pts); if (TRK.pts.length % 10 < (r.pts || []).length) IDB.put('trk_live', { t0: TRK.t0, pts: TRK.pts }).catch(() => { }); }
  trkUpd();
}
async function trkStart() {
  if (!TRK.on && !(await ensureLoc(true))) { toast('İz kaydı için telefonun konumunu aç'); return; }
  if (!navigator.geolocation || TRK.on) return;
  if (TOUR.on) { toast('Önce güzergah turunu bitir'); return; }
  Object.assign(TRK, { on: true, pts: [], t0: Date.now(), dist: 0, svc: false });
  keepAwake(true); $('#trkBadge').classList.add('on');
  if (HAS_SVC()) { try { TRK.svc = AND.svcStart(JSON.stringify({ mode: 'track', title: 'İz kaydı', types: [] })); } catch { TRK.svc = false; } }
  if (TRK.svc) { TRK.tick = setInterval(trkSvcPoll, 1000); return; }
  TRK.wid = navigator.geolocation.watchPosition(p => {
    const c = p.coords; if (c.accuracy > 35) return;
    const pt = [+c.latitude.toFixed(7), +c.longitude.toFixed(7), Date.now(), c.altitude != null ? Math.round(c.altitude * 10) / 10 : null];
    const last = TRK.pts[TRK.pts.length - 1];
    if (last) { const d = GEO.distance(last, pt); if (d < 3) return; TRK.dist += d; }
    TRK.pts.push(pt); MAP.setTrack(TRK.pts);
    if (TRK.pts.length % 10 === 0) IDB.put('trk_live', { t0: TRK.t0, pts: TRK.pts }).catch(() => { });
    trkUpd();
  }, e => { if (e.code === 1) toast('İz kaydı: konum izni yok'); }, { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 });
  TRK.tick = setInterval(trkUpd, 1000);
}
async function trkStop(save) {
  if (!TRK.on) return;
  if (TRK.svc) { trkSvcPoll(); try { AND.svcStop(); } catch { } } else navigator.geolocation.clearWatch(TRK.wid);
  clearInterval(TRK.tick);
  TRK.on = false; keepAwake(false); $('#trkBadge').classList.remove('on');
  IDB.del('trk_live').catch(() => { });
  if (!save) { MAP.setTrack(null); return; }
  if (TRK.pts.length < 2) { toast('Kaydedilecek kadar hareket olmadı'); MAP.setTrack(null); return; }
  const r = await formDlg('İzi kaydet', [{ k: 'name', label: 'İsim', v: `İz ${new Date(TRK.t0).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}` }]);
  const id = uid();
  const meta = { id, name: (r && r.name) || 'İz', ts: TRK.t0, dur: Date.now() - TRK.t0, dist: TRK.dist, n: TRK.pts.length };
  try { await IDB.put('trk_' + id, TRK.pts); tracks.unshift(meta); saveTracks(); toast('İz kaydedildi'); } catch { toast('İz kaydedilemedi'); }
}
function trkUpd() {
  const e = document.getElementById('tkDist'); if (!e) return;
  e.textContent = GEO.fmtDist(TRK.dist);
  document.getElementById('tkDur').textContent = fmtDur(Date.now() - TRK.t0);
  document.getElementById('tkN').textContent = TRK.pts.length;
  const h = (Date.now() - TRK.t0) / 3600000;
  document.getElementById('tkSpd').textContent = h > 0.003 ? (TRK.dist / 1000 / h).toFixed(1).replace('.', ',') + ' km/sa' : '—';
}
function trackSheet() {
  openSheet('İz kaydı', `<div class="card">${TRK.on ? `
      <div style="text-align:center"><div class="big" id="tkDist" style="font-size:2.2rem">0 m</div><div class="hint" style="margin:0">kat edilen mesafe</div></div>
      <div style="margin-top:.7rem"><div class="kv"><span>Süre</span><span id="tkDur">—</span></div><div class="kv"><span>Nokta</span><span id="tkN">0</span></div><div class="kv"><span>Ortalama hız</span><span id="tkSpd">—</span></div></div>
      <div class="row" style="margin-top:.8rem"><button class="btn" id="tkStop">Durdur ve kaydet</button><button class="btn ghost sm" id="tkMap" style="flex:.5">${ICON.map}</button></div>
      <button class="btn danger sm" id="tkCancel" style="width:100%;margin-top:.5rem">Kaydetmeden iptal et</button>` : `
      <div class="hint" style="margin-top:0">Yürüdüğün ya da araçla gittiğin güzergahı kaydeder: hat güzergahı, keşif yolu, kontrol turu. Bitince GPX/KML olarak paylaşabilir, haritada görebilirsin.</div>
      <button class="btn" id="tkGo" style="margin-top:.8rem">● Kaydı başlat</button>`}
      <div class="hint">${HAS_SVC() ? 'Telefonu kilitlesen de kayıt arka planda sürer; bildirim çubuğunda görünür.' : 'Kayıt sırasında ekran açık kalır. Uygulamadan çıkarsan ya da ekranı kilitlersen kayıt duraklar.'}</div></div>
      <button class="btn soft sm" id="tkList" style="width:100%">Kayıtlı izler (${tracks.length})</button>`, b => {
    const g = b.querySelector('#tkGo'); if (g) g.onclick = () => { trkStart(); trackSheet(); };
    const st = b.querySelector('#tkStop'); if (st) st.onclick = async () => { closeSheet(); await trkStop(true); };
    const cc = b.querySelector('#tkCancel'); if (cc) cc.onclick = async () => { if (await confirmDlg('Kayıt silinsin mi?', 'İptal et', true)) { trkStop(false); trackSheet(); } };
    const mp = b.querySelector('#tkMap'); if (mp) mp.onclick = () => { closeSheet(); go('harita'); MAP.showTrack(TRK.pts); };
    b.querySelector('#tkList').onclick = () => { closeSheet(); go('noktalar'); $$('#ptSeg button').forEach(x => x.classList.toggle('on', x.dataset.k === 'trk')); ptMode = 'trk'; renderPts(); };
    trkUpd();
  });
}
function renderTracks() {
  const L = $('#trkList');
  if (!tracks.length) { L.innerHTML = `<div class="empty">${ICON.ruler}<div style="margin-top:.5rem">Henüz iz yok.</div><button class="btn sm" id="tkNew" style="margin-top:.8rem">İz kaydı başlat</button></div>`; $('#tkNew').onclick = trackSheet; return; }
  L.innerHTML = tracks.map((t, i) => `<div class="it" data-i="${i}"><div class="ic" style="background:#7c3aed;color:#fff">${ICON.ruler}</div><div class="tx"><div class="t1">${esc(t.name)}</div><div class="t2">${GEO.fmtDist(t.dist)} · ${fmtDur(t.dur)} · ${t.n} nokta</div></div><div class="rt">${new Date(t.ts).toLocaleDateString('tr-TR', { day: '2-digit', month: 'short' })}</div></div>`).join('');
  L.querySelectorAll('[data-i]').forEach(it => it.onclick = () => trackDetail(tracks[+it.dataset.i]));
}
async function trackDetail(t) {
  let pts = []; try { pts = await IDB.get('trk_' + t.id) || []; } catch { }
  const fn = `oedas-iz-${t.name.replace(/[^\wçğıöşüÇĞİÖŞÜ-]+/g, '_')}`;
  openSheet(t.name, `<div class="card"><div class="kv"><span>Mesafe</span><span>${GEO.fmtDist(t.dist)}</span></div><div class="kv"><span>Süre</span><span>${fmtDur(t.dur)}</span></div><div class="kv"><span>Nokta</span><span>${t.n}</span></div><div class="kv"><span>Başlangıç</span><span>${fmtDate(t.ts)}</span></div></div>
    <button class="btn" id="tdMap">${ICON.map} Haritada göster</button>
    <div class="row" style="margin-top:.5rem"><button class="btn soft sm" id="tdGpx">GPX</button><button class="btn soft sm" id="tdKml">Google Earth (KML)</button><button class="btn danger sm" id="tdDel">${ICON.trash}</button></div>`, b => {
    b.querySelector('#tdMap').onclick = () => { closeSheet(); go('harita'); MAP.showTrack(pts); };
    b.querySelector('#tdGpx').onclick = () => saveFile(fn + '.gpx', 'application/gpx+xml', `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="OEDAŞ" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>${xmlEsc(t.name)}</name><trkseg>\n${pts.map(q => `<trkpt lat="${q[0]}" lon="${q[1]}">${q[3] != null ? `<ele>${q[3]}</ele>` : ''}<time>${new Date(q[2]).toISOString()}</time></trkpt>`).join('\n')}\n</trkseg></trk></gpx>\n`);
    b.querySelector('#tdKml').onclick = () => saveFile(fn + '.kml', 'application/vnd.google-earth.kml+xml', `<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${xmlEsc(t.name)}</name><Style id="t"><LineStyle><color>ffed3a7c</color><width>4</width></LineStyle></Style><Placemark><name>${xmlEsc(t.name)}</name><styleUrl>#t</styleUrl><LineString><tessellate>1</tessellate><coordinates>${pts.map(q => `${q[1]},${q[0]},0`).join(' ')}</coordinates></LineString></Placemark></Document></kml>\n`);
    b.querySelector('#tdDel').onclick = async () => {
      if (!await confirmDlg(`"${t.name}" silinsin mi?`, 'Sil', true)) return;
      tracks = tracks.filter(x => x !== t); saveTracks(); IDB.del('trk_' + t.id).catch(() => { }); closeSheet(); renderPts();
    };
  });
}

/* ---------- SAHA KAYDI (fotoğraflı, tek dokunuş) ---------- */
async function getFix(maxAge = 15000) {
  if (!locIsOn() && !(await ensureLoc(true))) throw { code: 2, message: 'Konum kapalı' };
  const lim = watchId != null ? Math.max(maxAge, 30000) : maxAge; // canlı takipte taze konum zaten elde
  if (me && Date.now() - me.ts < lim && me.acc <= 50) return Promise.resolve(me);
  return new Promise((res, rej) => navigator.geolocation.getCurrentPosition(p => { onPos(p, watchId != null); res(me); }, rej, { enableHighAccuracy: true, timeout: 25000, maximumAge: 3000 }));
}
async function fieldRecord(pre) {
  if (!navigator.geolocation) { toast('Konum desteklenmiyor'); return; }
  toast('Konum alınıyor…');
  let f; try { f = await getFix(); } catch (e) { geoErr(e); toast('Konum alınamadı'); return; }
  if (!await preSaveCheck(f)) return;
  const P = { lat: f.lat, lon: f.lon, acc: f.acc, alt: f.alt, addr: meP && meP.addr && key(meP.lat, meP.lon) === key(f.lat, f.lon) ? meP.addr : '' };
  const tn = (TYPES[S.lastType] || TYPES.direk).n;
  const r = await formDlg(`Saha kaydı · ±${Math.round(f.acc)} m`, pointFields(pre && pre.serial ? { serial: pre.serial } : {}, `${tn.split(' ')[0]} ${saved.filter(x => x.type === (S.lastType || 'direk')).length + 1}`), 'Kaydet ve fotoğraf çek');
  if (!r) return;
  const s = newSaved(P, r);
  savedSheet(s);
  pickPhoto(s, true, () => { if ($('#sheet').classList.contains('on')) savedSheet(s); renderPts(); });
}
async function quickShare(wa) {
  toast('Konum alınıyor…');
  try {
    const f = await getFix(5000), P = { lat: f.lat, lon: f.lon };
    try { P.addr = await Promise.race([reverse(f.lat, f.lon), new Promise(r => setTimeout(() => r(''), 3500))]); } catch { }
    if (wa) whatsApp(shareBody(P)); else shareText(shareBody(P));
  } catch (e) { geoErr(e); toast('Konum alınamadı'); }
}
$('#qRecord').onclick = () => fieldRecord();
$('#qAvg').onclick = avgSheet;
$('#qTrack').onclick = trackSheet;

function svcResume() {
  if (!HAS_SVC() || !AND.svcState) return;
  let r; try { r = JSON.parse(AND.svcState()); } catch { return; }
  if (!r.running) return;
  if (r.mode === 'tour' && !TOUR.on) {
    Object.assign(TOUR, { on: true, svc: true, id: uid(), name: r.title, t0: r.t0, pts: [], marks: [], dist: 0, last: null, types: (r.types || []).map((n, i) => ({ n, c: TOUR_COLORS[i] })), known: [], alerted: new Set() });
    IDB.get('tour_live').then(l => { if (l && l.t0 === r.t0) TOUR.id = l.id; }).catch(() => { });
    tourSvcApply(r);
    keepAwake(true); try { AND.setTour && AND.setTour(true); } catch { }
    TOUR.tick = setInterval(tourSvcPoll, 1000); $('#tourBadge').classList.add('on'); tourShow();
    toast('Devam eden tura bağlanıldı');
  } else if (r.mode === 'track' && !TRK.on) {
    Object.assign(TRK, { on: true, svc: true, pts: (r.pts || []).map(p => [p[0], p[1], p[2], null]), t0: r.t0, dist: r.dist || 0 });
    keepAwake(true); $('#trkBadge').classList.add('on'); MAP.setTrack(TRK.pts);
    TRK.tick = setInterval(trkSvcPoll, 1000); toast('Devam eden iz kaydına bağlanıldı');
  }
}

/* ---------- Açılış ekranı ve kısayollar ---------- */
let splashDone = false; const afterSplash = [];
(function () {
  $('#spVer').textContent = 'Sürüm ' + APP.ver;
  const sp = $('#splash');
  setTimeout(() => { sp.classList.add('out'); setTimeout(() => { sp.remove(); splashDone = true; applyTheme(); afterSplash.splice(0).forEach(f => { try { f(); } catch { } }); }, 450); }, 5000);
})();
afterSplash.push(async () => {
  if (!S.askedName && !S.userName) {
    S.askedName = true; saveS();
    const r = await formDlg('Hoş geldin 👋', [{ k: 'name', label: 'Adın soyadın (rapor ve fotoğraf damgasında görünür)', ph: 'Ad Soyad' }], 'Kaydet');
    if (r && r.name) { S.userName = r.name; saveS(); toast('Teşekkürler, ' + r.name.split(' ')[0]); }
  }
  setTimeout(autoBackup, 4000);
  if (S.autoLive !== false && navigator.geolocation) { liveWanted = true; setLive(true); }
  else if (S.autoLocate !== false && navigator.geolocation && !meP) locate();
  setTimeout(remindOnce, 1200);
  svcResume();
  tourRecover();
});
window.runAction = a => {
  const run = () => {
    if (a === 'record') { go('konum'); fieldRecord(); }
    else if (a === 'share') { go('konum'); quickShare(); }
    else if (a === 'wa') { go('konum'); quickShare(true); }
    else if (a === 'level') { go('araclar'); levelSheet(); }
    else if (a === 'compass') { go('araclar'); compassSheet(); }
    else if (a === 'map') go('harita');
    else if (a === 'tour') { go('konum'); tourStart(); }
  };
  if (splashDone) run(); else afterSplash.push(run);
};
