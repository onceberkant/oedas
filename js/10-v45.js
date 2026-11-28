/* OEDAŞ Pusula — 10-v45 (tools/bol.py ile index.html'den ayrıldı) */
/* ===== 4.5 ===== */
/* ---------- OEDAŞ bağlantıları ---------- */
var OEDAS_SITE = 'https://www.osmangaziedas.com.tr';
function oedasSheet() {
  const big = [
    ['Planlı kesinti duyuruları', 'Kesinti olacak ilçe, mahalle ve saatler', OEDAS_SITE + '/Kesinti-Duyurulari', '#b91c1c', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M13 2 4 14h7l-1 8 9-12h-7z"/><path d="M3 3l18 18"/></svg>'],
    ['Aydınlatma komisyon kararları', 'Eskişehir, Afyon, Kütahya, Uşak, Bilecik karar dosyaları', OEDAS_SITE + '/aydinlatma-komisyon-duyurulari', '#b45309', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.4 1 1.1 1 1.8V16h5v-.3c0-.7.4-1.4 1-1.8A6 6 0 0 0 12 3z"/></svg>']
  ];
  openSheet('OEDAŞ', `${big.map((x, i) => `<button class="olink" data-o="b${i}" style="background:${x[3]}">${x[4]}<div><b>${x[0]}</b><span>${x[1]}</span></div></button>`).join('')}
    <div class="hint">Sayfalar OEDAŞ'ın resmi sitesinde, tarayıcıda açılır.</div>`, b => b.querySelectorAll('[data-o]').forEach(e => e.onclick = () => {
      const x = big[+e.dataset.o.slice(1)];
      closeSheet(); openExt(x[2]);
    }));
}

/* ---------- Güncelleme bildirimi ---------- */
// GitHub deposu ("kullanıcı/depo"). Boşken güncelleme denetimi kapalıdır.
// Depoya yalnızca APK konur (Releases); imza anahtarı ASLA konmaz.
var UPD_REPO = '';
function verGt(a, b) {
  const n = v => String(v).replace(/^[^\d]*/, '').split('.').map(x => parseInt(x) || 0);
  const x = n(a), y = n(b);
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  return false;
}
function updInfo(t) {
  const e = $('#updInfo'); if (!e) return;
  e.textContent = t || (UPD_REPO ? `Kullandığın sürüm ${APP.ver}. Uygulama günde bir kez kendisi de denetler.${S.lastUpd ? ' Son denetim: ' + fmtDate(S.lastUpd) : ''}` : `Kullandığın sürüm ${APP.ver}. Otomatik güncelleme denetimi henüz kurulmadı.`);
}
async function updCheck(manual) {
  if (!UPD_REPO) { if (manual) toast('Güncelleme denetimi henüz kurulmadı'); return; }
  if (!manual && S.lastUpd && Date.now() - S.lastUpd < 864e5) return;
  if (!manual && !navigator.onLine) return;
  try {
    if (manual) updInfo('Denetleniyor…');
    const r = await fetch(`https://api.github.com/repos/${UPD_REPO}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' }, cache: 'no-store' });
    if (!r.ok) throw new Error(r.status);
    const j = await r.json(); S.lastUpd = Date.now(); saveS();
    const v = j.tag_name || j.name || '', apk = (j.assets || []).find(a => /\.apk$/i.test(a.name));
    if (v && apk && verGt(v, APP.ver)) {
      updInfo(`Yeni sürüm var: ${v.replace(/^v/i, '')}`);
      if (!manual && S.skipVer === v) return;
      const notes = String(j.body || '').trim().slice(0, 600);
      const res = await dialog(`<h3>🎉 Yeni sürüm: ${esc(v.replace(/^v/i, ''))}</h3><div class="hint" style="margin-top:0">Şu an ${APP.ver} kullanıyorsun.</div>
        ${notes ? `<div class="card" style="white-space:pre-wrap;font-size:.85rem;max-height:35vh;overflow:auto">${esc(notes)}</div>` : ''}
        <div class="hint">İndirme bitince bildirime dokunup kur. Verilerin silinmez; uygulama üstüne güncellenir.</div>
        <div class="row"><button class="btn ghost" data-r="skip">Bu sürümü atla</button><button class="btn" data-r="go">İndir</button></div>`,
        d => d.querySelectorAll('[data-r]').forEach(x => x.onclick = () => closeDlg(x.dataset.r)));
      if (res === 'go') openExt(apk.browser_download_url);
      else if (res === 'skip') { S.skipVer = v; saveS(); }
    } else { updInfo(); if (manual) toast(`En güncel sürüm sende (${APP.ver})`); }
  } catch (e) { updInfo(); if (manual) toast('Denetlenemedi. İnternet bağlantını kontrol et.'); }
}

/* ---------- Önce / sonra fotoğrafı ---------- */
function baHTML(s) {
  const ph = s.photos || [], A = (s.afterPh || []).filter(id => ph.includes(id));
  if (!A.length) return '';
  const B = ph.filter(id => !A.includes(id));
  return `<div class="card"><h2>Önce / Sonra</h2><div class="ba">
    <figure>${B.length ? `<img data-ba="${B[0]}" alt="">` : '<div class="noimg">Önce fotoğrafı yok</div>'}<figcaption>Önce</figcaption></figure>
    <figure><img data-ba="${A[A.length - 1]}" alt=""><figcaption style="color:#16a34a">Sonra</figcaption></figure></div></div>`;
}
function bindBA(b, s) {
  b.querySelectorAll('[data-ba]').forEach(im => { IDB.get(im.dataset.ba).then(u => { if (u) im.src = u; }); im.onclick = () => photoView(s, im.dataset.ba); });
}

/* ---------- Periyodik bakım ---------- */
var MT_OPTS = [['0', 'Yok'], ['3', '3 ayda bir'], ['6', '6 ayda bir'], ['12', 'Yılda bir']];
function mtNext(s) { if (!s.period) return null; const d = new Date(s.lastCheck || s.ts); d.setMonth(d.getMonth() + (+s.period)); return d.getTime(); }
function mtDue(days = 0) { const lim = Date.now() + days * 864e5; return saved.filter(s => s.period && mtNext(s) <= lim).sort((a, b) => mtNext(a) - mtNext(b)); }
function mtLeft(s) {
  const d = Math.floor((new Date(mtNext(s)).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 864e5);
  return { d, t: d < 0 ? `${-d} gün gecikti` : d === 0 ? 'bugün' : `${d} gün kaldı`, c: d < 0 ? '#dc2626' : d <= 7 ? '#d97706' : 'var(--ink)' };
}
function maintHTML(s) {
  if (!s.period) return '';
  const L = mtLeft(s), per = (MT_OPTS.find(o => +o[0] === +s.period) || [0, s.period + ' ayda bir'])[1];
  return `<div class="card"><h2>Periyodik kontrol</h2>
    <div class="kv"><span>Sıklık</span><span>${esc(per)}</span></div>
    <div class="kv"><span>Son kontrol</span><span>${s.lastCheck ? fmtDate(s.lastCheck) : 'Henüz yapılmadı'}</span></div>
    <div class="kv"><span>Sonraki kontrol</span><span style="color:${L.c}">${new Date(mtNext(s)).toLocaleDateString('tr-TR')} · ${L.t}</span></div>
    <button class="btn sm" id="mtDone" style="margin-top:.6rem">✔ Kontrol yapıldı</button></div>`;
}
function bindMaint(b, s) {
  const x = b.querySelector('#mtDone'); if (!x) return;
  x.onclick = () => {
    s.lastCheck = Date.now(); (s.checkLog = s.checkLog || []).push(s.lastCheck);
    saveSaved(); renderToday(); toast('Kontrol kaydedildi'); savedSheet(s);
  };
}
function maintSheet() {
  const L = saved.filter(s => s.period).sort((a, b) => mtNext(a) - mtNext(b));
  openSheet('Periyodik kontrol', L.length ? `<div class="hint" style="margin-top:0">Süresi geçenler üstte. Bir noktaya dokun, kontrolü yapınca "Kontrol yapıldı" de.</div>
    <div class="card list">${L.map(s => { const l = mtLeft(s); return `<div class="it" data-id="${s.id}"><div class="ic" style="background:${tInfo(s).c};color:#fff">${ICON.pin}</div><div class="tx"><div class="t1">${esc(s.name)}</div><div class="t2" style="color:${l.c}">${new Date(mtNext(s)).toLocaleDateString('tr-TR')} · ${l.t}</div></div><div class="rt">›</div></div>`; }).join('')}</div>`
    : `<div class="card"><div class="hint" style="margin:0">Henüz periyodik kontrolü olan nokta yok. Bir trafo ya da panoyu düzenleyip "Periyodik kontrol" sıklığını seçebilirsin.</div></div>`,
    b => b.querySelectorAll('[data-id]').forEach(e => e.onclick = () => { const s = saved.find(x => x.id === e.dataset.id); if (s) savedSheet(s); }));
}

/* ---------- Depolama ---------- */
async function storageScan() {
  const keys = await IDB.keys(), size = {};
  let other = 0;
  for (const k of keys) {
    const v = await IDB.get(k); const n = typeof v === 'string' ? v.length * (k.startsWith('ph_') ? 0.75 : 2) : JSON.stringify(v || '').length * 2;
    if (k.startsWith('ph_')) size[k] = n; else other += n;
  }
  const owner = {}; saved.forEach(s => (s.photos || []).forEach(id => owner[id] = s));
  const proj = {}; let orphan = [], tot = 0;
  for (const [id, n] of Object.entries(size)) {
    tot += n; const s = owner[id];
    if (!s) { orphan.push(id); continue; }
    const p = s.project || 'Projesiz'; (proj[p] = proj[p] || { n: 0, c: 0 }).n += n; proj[p].c++;
  }
  return { size, proj, orphan, tot, other, cnt: Object.keys(size).length };
}
async function storageSheet() {
  openSheet('Depolama', '<div class="card"><span class="spin"></span> Hesaplanıyor…</div>');
  let R; try { R = await storageScan(); } catch (e) { openSheet('Depolama', '<div class="card"><span class="err">Depolama okunamadı.</span></div>'); return; }
  let tiles = null; try { if (AND && AND.tilesInfo) tiles = JSON.parse(AND.tilesInfo()); } catch { }
  let est = null; try { if (navigator.storage && navigator.storage.estimate) est = await navigator.storage.estimate(); } catch { }
  const P = Object.entries(R.proj).sort((a, b) => b[1].n - a[1].n), mx = Math.max(1, ...P.map(p => p[1].n));
  const orphN = R.orphan.reduce((t, id) => t + R.size[id], 0);
  const big = Object.entries(R.size).filter(([, n]) => n > 300 * 1024).length;
  openSheet('Depolama', `<div class="stats">
      <div class="stat"><b>${fmtMB(R.tot)}</b><span>${R.cnt} fotoğraf</span></div>
      <div class="stat"><b>${fmtMB(R.other)}</b><span>İz, tur, dosya</span></div>
      <div class="stat"><b>${tiles ? fmtMB(tiles.bytes || 0) : '—'}</b><span>Çevrimdışı harita</span></div></div>
    ${est && est.usage ? `<div class="hint" style="margin-top:0">Uygulamanın telefonda kullandığı toplam alan: <b>${fmtMB(est.usage)}</b></div>` : ''}
    <div class="card"><h2>Projeye göre fotoğraflar</h2>${P.length ? P.map(([k, v]) => `<div class="bar"><span class="bl">${esc(k)}</span><span class="bt"><i style="width:${Math.max(3, v.n / mx * 100)}%;background:var(--acc)"></i></span><b style="min-width:4.2rem">${fmtMB(v.n)}</b></div>`).join('') : '<div class="hint" style="margin:0">Fotoğraf yok</div>'}</div>
    <div class="card"><h2>Yer aç</h2>
      <div class="hint" style="margin-top:0">Büyük fotoğraflar (${big} adet) gözle görülür kalite kaybı olmadan küçültülür; damga ve çizimler korunur. Önce yedek alman önerilir.</div>
      <div class="row"><button class="btn soft sm" id="stBk">Önce yedek al</button><button class="btn sm" id="stShrink" ${big ? '' : 'disabled'}>Fotoğrafları küçült</button></div>
      ${R.orphan.length ? `<div class="hint">${R.orphan.length} fotoğraf hiçbir noktaya bağlı değil (${fmtMB(orphN)}). Silinen noktalardan kalmış olabilir.</div><button class="btn ghost sm" id="stOrph">Bağlantısız fotoğrafları sil</button>` : ''}
      ${tiles && tiles.bytes ? `<button class="btn ghost sm" id="stTiles" style="margin-top:.5rem">Çevrimdışı harita ayarları</button>` : ''}
    </div>`, b => {
    b.querySelector('#stBk').onclick = () => { closeSheet(); $('#bkOut').click(); };
    const sh = b.querySelector('#stShrink'); if (sh) sh.onclick = () => shrinkPhotos(R);
    const o = b.querySelector('#stOrph'); if (o) o.onclick = async () => {
      if (!await confirmDlg(`${R.orphan.length} bağlantısız fotoğraf silinsin mi?`, 'Sil', true)) return;
      for (const id of R.orphan) { try { await IDB.del(id); } catch { } }
      toast('Silindi'); storageSheet();
    };
    const t = b.querySelector('#stTiles'); if (t) t.onclick = () => offlineSheet();
  });
}
async function shrinkPhotos(R) {
  const ids = Object.entries(R.size).filter(([, n]) => n > 300 * 1024).map(([id]) => id);
  if (!ids.length) return;
  if (!await confirmDlg(`${ids.length} fotoğraf küçültülsün mü? Bu işlem geri alınamaz.`, 'Küçült')) return;
  let saved0 = 0, done = 0;
  openSheet('Depolama', `<div class="card"><h2>Fotoğraflar küçültülüyor</h2><div class="prog"><i id="stPr"></i></div><div class="hint" id="stTx">0 / ${ids.length}</div></div>`);
  for (const id of ids) {
    try {
      const u = await IDB.get(id), img = await loadImg(u), max = 1280, sc = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      const nu = c.toDataURL('image/jpeg', 0.74);
      if (nu.length < u.length * 0.9) { await IDB.put(id, nu); saved0 += (u.length - nu.length) * 0.75; }
    } catch { }
    done++; const pr = $('#stPr'), tx = $('#stTx');
    if (pr) pr.style.width = (done / ids.length * 100) + '%'; if (tx) tx.textContent = `${done} / ${ids.length}`;
  }
  toast(`${fmtMB(saved0)} yer açıldı`); storageSheet();
}
