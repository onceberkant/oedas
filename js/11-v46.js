/* OEDAŞ Pusula — 11-v46 (tools/bol.py ile index.html'den ayrıldı) */
/* ===== 4.6 ===== */
/* ---------- PLANLI BAKIM ÇALIŞMALARI ----------
   jobs (kd_jobs): {id, name, ts, crew, note, done}
   Nokta üzerinde işlem: s.ops[] = {id, job, ts, by, kind, note, before[], after[], tb, ta}
   İşlem fotoğrafları s.photos içinde de durur (yedek, ekip paketi, depolama onları da taşır). */
var jobs = store.get('jobs', []);
/* 4.14: Her çalışmaya son değişiklik zamanı (mt). Ekip paketi ve senkronda en son değişen hal kazanır;
   böylece kaldırılan iş güvenliği işaretleri ve silinen enerji kayıtları da doğru aktarılır. */
const jobSig = j => { const c = Object.assign({}, j); delete c.mt; return JSON.stringify(c); };
var jobHs = {}; jobs.forEach(j => { jobHs[j.id] = jobSig(j); });
function saveJobs() {
  const now = Date.now();
  for (const j of jobs) {
    if (!j || !j.id) continue;
    const h = jobSig(j);
    if (jobHs[j.id] === undefined) { if (!j.mt) j.mt = now; }
    else if (jobHs[j.id] !== h) j.mt = now;
    jobHs[j.id] = h;
  }
  store.set('jobs', jobs);
}
var JOBV = null; // haritada gösterilen çalışma
var OP_KINDS = ['İzolatör değişimi', 'Konsol / travers değişimi', 'İletken onarımı / germe', 'Parafudr değişimi', 'Sigorta değişimi', 'Direk değişimi', 'Topraklama', 'Armatür / lamba değişimi', 'Ağaç budama', 'Genel kontrol (sorun yok)', 'Diğer'];
const jobById = id => jobs.find(j => j.id === id);
const activeJob = () => { const j = jobById(S.activeJob); return j && !j.done ? j : null; };
function jobOps(job) { const L = []; saved.forEach(s => (s.ops || []).forEach(o => { if (o.job === job.id) L.push({ s, o }); })); return L.sort((a, b) => a.o.ts - b.o.ts); }
function jobPts(job) { const seen = new Set(), L = []; jobOps(job).forEach(x => { if (!seen.has(x.s)) { seen.add(x.s); L.push(x.s); } }); return L; }
function jobNo(s) { const j = jobById(JOBV); return j ? jobPts(j).indexOf(s) + 1 : 0; }
const opDone = o => (o.before || []).length > 0 && (o.after || []).length > 0;
const hhmm = ts => new Date(ts).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
const dmy = ts => new Date(ts).toLocaleDateString('tr-TR', { day: '2-digit', month: 'long', year: 'numeric' });
function jobPinC(s) { const j = jobById(JOBV), os = (s.ops || []).filter(o => j && o.job === j.id); return os.length && os.every(opDone) ? '#16a34a' : '#f59e0b'; }

function mergeOps(ex, p) {
  let ch = false;
  for (const o of (p.ops || [])) {
    const e = (ex.ops = ex.ops || []).find(x => x.id === o.id);
    if (!e) { ex.ops.push(JSON.parse(JSON.stringify(o))); ch = true; }
    else for (const k of ['before', 'after']) { const add = (o[k] || []).filter(id => !(e[k] || []).includes(id)); if (add.length) { e[k] = [...(e[k] || []), ...add]; ch = true; } }
    if (e) { if ((o.ta || 0) > (e.ta || 0)) e.ta = o.ta; if ((o.tb || 0) > (e.tb || 0)) e.tb = o.tb; }
    const ids = [...(o.before || []), ...(o.after || [])].filter(id => !(ex.photos || []).includes(id));
    if (ids.length) { ex.photos = [...(ex.photos || []), ...ids]; ch = true; }
  }
  if (ch) ex.ops.sort((a, b) => a.ts - b.ts);
  return ch;
}
function mergeJobs(list) {
  let n = 0;
  for (const j of (list || [])) {
    if (!j || !j.id) continue;
    const e = jobById(j.id);
    if (!e) { const c = Object.assign({}, j); jobs.push(c); jobHs[c.id] = jobSig(c); n++; }
    else if ((j.mt || 0) > (e.mt || 0)) {   // gelen daha yeni: çalışmanın tamamı onunla değişir
      for (const k of Object.keys(e)) if (!(k in j)) delete e[k];
      Object.assign(e, j); jobHs[e.id] = jobSig(e);
    }
    else if (!e.crew && j.crew) e.crew = j.crew;
  }
  if (n) { jobs.sort((a, b) => b.ts - a.ts); }
  saveJobs(); return n;
}

// Fotoğraf çek / seç → kimlikleri döndürür
function takePhotos(s, camera) {
  return new Promise(res => {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'image/*'; if (camera) inp.setAttribute('capture', 'environment'); else inp.multiple = true;
    inp.style.display = 'none'; document.body.appendChild(inp);
    inp.onchange = async () => {
      const files = [...inp.files]; inp.remove(); if (!files.length) return res([]);
      toast('Fotoğraf işleniyor…'); const ids = [];
      for (const f of files) { try { const url = await stampPhoto(f, s), id = 'ph_' + uid(); await IDB.put(id, url); (s.photos = s.photos || []).push(id); ids.push(id); } catch { toast('Fotoğraf eklenemedi'); } }
      saveSaved(); res(ids);
    };
    inp.click();
  });
}
async function opPhoto(s, o, which, camera) {
  const ids = await takePhotos(s, camera); if (!ids.length) return;
  (o[which] = o[which] || []).push(...ids); o[which === 'after' ? 'ta' : 'tb'] = Date.now();
  saveSaved(); toast(which === 'after' ? 'Sonra fotoğrafı eklendi' : 'Önce fotoğrafı eklendi');
  if (JOBV) MAP.render();
  opSheet(s, o);
}

/* Ana ekran: çalışmalar */
function bakimSheet() {
  const aj = activeJob();
  openSheet('Planlı bakım', `${aj ? `<div class="card" style="border:2px solid #f59e0b"><h2>Devam eden çalışma</h2>
      <div class="t1" style="font-weight:700;font-size:1.1rem">${esc(aj.name)}</div><div class="hint" style="margin:.1rem 0 .6rem">${dmy(aj.ts)} · 👥 ${esc(aj.crew || '—')} · ${jobPts(aj).length} direk</div>
      <button class="btn" id="bkAdd">➕ Bulunduğum direğe işlem ekle</button>
      <button class="btn soft sm" id="bkOpen" style="margin-top:.5rem">Çalışmayı aç</button></div>` : ''}
    <button class="btn ${aj ? 'soft' : ''}" id="bkNew" style="margin-bottom:.8rem">🔧 Yeni bakım çalışması başlat</button>
    ${jobs.length ? `<div class="card list"><h2>Çalışmalar</h2>${jobs.map(j => { const O = jobOps(j), P = jobPts(j), miss = O.filter(x => !opDone(x.o)).length; return `<div class="it" data-j="${j.id}"><div class="ic" style="background:${j.done ? '#64748b' : '#f59e0b'};color:#fff">🔧</div><div class="tx"><div class="t1">${esc(j.name)}</div><div class="t2">${dmy(j.ts)} · ${P.length} direk · ${O.length} işlem${miss ? ` · <span style="color:#d97706">${miss} eksik fotoğraf</span>` : ''}${j.done ? '' : ' · <b style="color:#d97706">devam ediyor</b>'}</div></div><div class="rt">›</div></div>`; }).join('')}</div>`
      : `<div class="card"><div class="hint" style="margin:0">Henüz çalışma yok. Planlı bakıma çıkınca "Yeni bakım çalışması başlat"a bas, hattın adını ve ekibi yaz. Her direkte "işlem ekle" deyip önce ve sonra fotoğrafını çek; konum, saat ve ekip kendiliğinden kaydedilir.</div></div>`}`, b => {
    b.querySelector('#bkNew').onclick = () => jobNew();
    const a = b.querySelector('#bkAdd'); if (a) a.onclick = () => opNew(aj);
    const o = b.querySelector('#bkOpen'); if (o) o.onclick = () => jobSheet(aj);
    b.querySelectorAll('[data-j]').forEach(e => e.onclick = () => jobSheet(jobById(e.dataset.j)));
  });
}
async function jobNew() {
  const hats = CBS.meta && CBS.meta.hats ? Object.keys(CBS.meta.hats).sort((a, b) => a.localeCompare(b, 'tr')) : [];
  const r = await formDlg('Yeni bakım çalışması', [
    ...(hats.length ? [{ k: 'hat', label: 'CBS hattı (ilerleme takibi için)', sel: [['', '— seçme —'], ...hats.map(h => [h, h])], v: '' }] : []),
    { k: 'name', label: 'Çalışma adı', ph: hats.length ? 'Boş bırakırsan hat adı kullanılır' : 'Gerenli hattı', list: projects() },
    { k: 'crew', label: 'Ekip (işlemi yapanlar)', v: S.lastCrew || S.userName || '', ph: 'Ahmet Yılmaz, Mehmet Kaya' },
    { k: 'out', label: 'Enerji kesilecek mi?', sel: [['1', 'Evet, planlı kesintiyle'], ['0', 'Hayır, kesintisiz çalışma']], v: '1' },
    { k: 'from', label: 'Planlanan kesinti başlangıcı', v: '09:00', type: 'time' },
    { k: 'to', label: 'Planlanan kesinti bitişi', v: '16:00', type: 'time' },
    { k: 'trafos', label: 'Etkilenen trafolar (isteğe bağlı)', ph: hats.length ? 'Boş bırakırsan CBS hattındaki trafolar yazılır' : 'TR-12, TR-14' },
    { k: 'note', label: 'Not (isteğe bağlı)', area: true, ph: 'Gerenli TR-2 çıkışı, izolatör değişimi', mic: true }
  ], 'Başlat');
  if (!r) return;
  const name = r.name || r.hat;
  if (!name) { toast('Çalışma adını yaz'); return jobNew(); }
  const prev = activeJob(); if (prev) prev.done = true;
  const j = { id: uid(), name, crew: r.crew, note: r.note, ts: Date.now(), done: false, out: r.out !== '0' };
  if (r.hat) j.hat = r.hat;
  if (j.out) { j.plan = { from: r.from || '', to: r.to || '' }; j.safe = {}; j.fin = {}; }
  j.trafos = r.trafos || (r.hat ? [...new Set(hatPoles(r.hat).map(p => p.tr).filter(Boolean))].slice(0, 12).join(', ') : '');
  jobs.unshift(j); saveJobs(); S.activeJob = j.id; S.lastCrew = r.crew; saveS(); renderToday();
  toast('Çalışma başladı'); jobSheet(j);
}
function jobSheet(j) {
  if (!j) return;
  const O = jobOps(j), P = jobPts(j), miss = O.filter(x => !opDone(x.o)).length;
  openSheet(j.name, `<div class="card"><h2>${j.done ? 'Tamamlanan çalışma' : 'Devam eden çalışma'}</h2>
      <div class="kv"><span>Tarih</span><span>${dmy(j.ts)} ${hhmm(j.ts)}</span></div>
      <div class="kv"><span>Ekip</span><span>${esc(j.crew || '—')}</span></div>
      <div class="kv"><span>Direk / işlem</span><span>${P.length} direk · ${O.length} işlem</span></div>
      ${miss ? `<div class="kv"><span>Eksik fotoğraf</span><span style="color:#d97706">${miss} işlemde önce ya da sonra yok</span></div>` : ''}
      ${j.note ? `<div class="hint">${esc(j.note)}</div>` : ''}
      ${j.done ? '' : `<button class="btn" id="jAdd" style="margin-top:.7rem">➕ Bulunduğum direğe işlem ekle</button>`}
      <div class="row" style="margin-top:.5rem"><button class="btn soft sm" id="jMap">${ICON.map} Haritada</button><button class="btn soft sm" id="jPdf">PDF rapor</button><button class="btn sm wa" id="jWa">${ICON.wa}</button></div></div>
    ${jobExtraHTML(j)}
    <div class="card list"><h2>İşlemler</h2>${O.length ? O.map(({ s, o }) => `<div class="it" data-s="${s.id}" data-o="${o.id}"><div class="ic" style="background:${opDone(o) ? '#16a34a' : '#f59e0b'};color:#fff;font-weight:800">${P.indexOf(s) + 1}</div><div class="tx"><div class="t1">${esc(s.name)} · ${esc(o.kind)}</div><div class="t2">${opDone(o) ? '<span style="color:#16a34a">✔ önce/sonra</span>' : `<span style="color:#d97706">⚠ ${!(o.before || []).length ? 'önce' : 'sonra'} fotoğrafı yok</span>`} · ${hhmm(o.ts)} · ${esc(o.by || '—')}</div></div><div class="rt">›</div></div>`).join('') : '<div class="hint" style="margin:0">Henüz işlem yok.</div>'}</div>
    <div class="row"><button class="btn ghost sm" id="jPack">Ekip paketi</button><button class="btn ghost sm" id="jEdit">${ICON.edit} Düzenle</button><button class="btn ghost sm" id="jDone">${j.done ? 'Yeniden aç' : '✔ Bitir'}</button></div>
    <button class="btn danger sm" id="jDel" style="margin-top:.5rem">${ICON.trash} Çalışmayı sil</button>`, b => {
    const a = b.querySelector('#jAdd'); if (a) a.onclick = () => opNew(j);
    bindJobExtra(b, j);
    b.querySelector('#jMap').onclick = () => jobMap(j);
    b.querySelector('#jPdf').onclick = () => jobReport(j);
    b.querySelector('#jWa').onclick = () => whatsApp(jobText(j));
    b.querySelector('#jPack').onclick = () => { if (!P.length) { toast('Gönderilecek direk yok'); return; } packSheet(P, `${j.name} bakımı · ${dmy(j.ts)}`); };
    b.querySelector('#jEdit').onclick = async () => {
      const r = await formDlg('Çalışmayı düzenle', [{ k: 'name', label: 'Hat / çalışma adı', v: j.name }, { k: 'crew', label: 'Ekip', v: j.crew || '' }, { k: 'note', label: 'Not', area: true, v: j.note || '' }]);
      if (!r) return; Object.assign(j, { name: r.name || j.name, crew: r.crew, note: r.note }); saveJobs(); jobSheet(j);
    };
    b.querySelector('#jDone').onclick = () => {
      j.done = !j.done; if (!j.done) { const p = activeJob(); if (p && p !== j) p.done = true; S.activeJob = j.id; } else if (S.activeJob === j.id) S.activeJob = '';
      saveJobs(); saveS(); renderToday(); toast(j.done ? 'Çalışma tamamlandı' : 'Çalışma yeniden açıldı'); jobSheet(j);
    };
    b.querySelector('#jDel').onclick = async () => {
      if (!await confirmDlg(`"${j.name}" çalışması silinsin mi? İşlemler ve işlem fotoğrafları silinir; direkler kayıtlı kalır.`, 'Sil', true)) return;
      saved.forEach(s => { const mine = (s.ops || []).filter(o => o.job === j.id); if (!mine.length) return; const ids = new Set(mine.flatMap(o => [...(o.before || []), ...(o.after || [])])); ids.forEach(id => IDB.del(id).catch(() => { })); s.photos = (s.photos || []).filter(id => !ids.has(id)); s.ops = s.ops.filter(o => o.job !== j.id); });
      jobs = jobs.filter(x => x !== j); if (S.activeJob === j.id) S.activeJob = ''; if (JOBV === j.id) jobMapOff();
      saveJobs(); saveSaved(); saveS(); renderToday(); renderPts(); closeSheet(); toast('Silindi');
    };
    b.querySelectorAll('[data-o]').forEach(e => e.onclick = () => { const s = saved.find(x => x.id === e.dataset.s), o = s && (s.ops || []).find(x => x.id === e.dataset.o); if (o) opSheet(s, o); });
  });
}
async function opNew(j, preset) {
  if (!j) return;
  if (j.out && !safeDone(j)) {
    const q = await dialog(`<h3>⚠ 5 altın kural tamamlanmadı</h3><div class="hint" style="margin-top:0">${SAFE5.filter(([k]) => !(j.safe && j.safe[k])).map(x => '• ' + esc(x[1])).join('<br>')}</div><div class="row"><button class="btn ghost" data-r="go">Yine de devam</button><button class="btn" data-r="list">Listeye git</button></div>`, d => d.querySelectorAll('[data-r]').forEach(x => x.onclick = () => closeDlg(x.dataset.r)));
    if (!q) return; if (q === 'list') { jobSheet(j); return; }
  }
  let f = null;
  if (preset) f = me && Date.now() - me.ts < 180000 ? me : null;
  else {
    if (!navigator.geolocation) { toast('Konum desteklenmiyor'); return; }
    toast('Konum alınıyor…');
    try { f = await getFix(10000); } catch (e) { geoErr(e); toast('Konum alınamadı'); return; }
  }
  const cnt = saved.filter(x => x.project === j.name && x.type === 'direk').length + 1;
  const tail = [{ k: 'kind', label: 'Yapılan işlem', sel: OP_KINDS.map(k => [k, k]), v: S.lastKind || OP_KINDS[0] },
    { k: 'note', label: 'Açıklama (isteğe bağlı)', area: true, ph: 'Kırık izolatör değiştirildi, 3. faz', mic: true },
    { k: 'by', label: 'Yapanlar', v: j.crew || '' }];
  const acc = f && f.acc ? ` · ±${Math.round(f.acc)} m` : '';
  let s = null, r, pole = null;
  // 1) CBS direkleri yüklüyse en yakın direkler
  const C = preset ? [Object.assign({ d: f ? GEO.distance([f.lat, f.lon], [preset.la, preset.lo]) : null }, preset)]
    : cbsNear(f.lat, f.lon, Math.max(25, Math.min(60, (f.acc || 10) * 2.5))).slice(0, 4);
  if (C.length) {
    const opts = C.map(p => [p.id, `${p.id}${p.d != null ? ' · ' + Math.round(p.d) + ' m' : ''}${p.h ? ' · ' + p.h : ''}`]);
    if (f) opts.push(['__new', 'Listede yok: yeni direk (GPS konumuyla)']);
    const pr = formDlg(`Yeni işlem${acc}`, [{ info: C.length > 1 && !preset ? `Yakında ${C.length} CBS direği var; en yakını seçili. Doğru direği seç.` : `CBS direği: <b>${esc(C[0].id)}</b>${cbsDesc(C[0]) ? ' · ' + esc(cbsDesc(C[0])) : ''}` },
      { k: 'pole', label: 'Direk', sel: opts, v: C[0].id, noFocus: true }, { k: 'name', label: 'Yeni direk adı', v: `Direk ${cnt}` }, ...tail], '📷 Kaydet, önce fotoğrafını çek');
    { const ps = $('#dlg [data-k=pole]'), ni = $('#dlg [data-k=name]'), nl = ni && ni.previousElementSibling;
      const upd = () => { const on = ps.value === '__new'; ni.style.display = on ? '' : 'none'; if (nl) nl.style.display = on ? '' : 'none'; if (on) ni.focus(); };
      if (ps && ni) { ps.onchange = upd; upd(); } }
    r = await pr;
    if (!r) return;
    if (r.pole && r.pole !== '__new') { pole = C.find(p => p.id === r.pole); s = cbsSavedFor(pole, j); }
  } else {
    // 2) CBS yoksa: yakında kayıtlı nokta var mı?
    let near = null, nd = 1e9;
    for (const x of saved) { const d = GEO.distance([f.lat, f.lon], [x.lat, x.lon]); if (d < nd) { nd = d; near = x; } }
    if (near && nd <= Math.max(15, Math.min(30, f.acc || 0))) {
      const q = await dialog(`<h3>Yakında kayıtlı direk var</h3><div class="hint" style="margin-top:0"><b>${esc(near.name)}</b> · ${Math.round(nd)} m uzakta${near.ops && near.ops.length ? ` · daha önce ${near.ops.length} işlem` : ''}</div>
        <div class="row"><button class="btn ghost" data-r="new">Yeni direk</button><button class="btn" data-r="use">Bu direğe ekle</button></div>`, d => d.querySelectorAll('[data-r]').forEach(x => x.onclick = () => closeDlg(x.dataset.r)));
      if (!q) return; if (q === 'use') s = near;
    }
    const fields = s ? tail : [{ k: 'name', label: 'Direk adı / numarası', v: `Direk ${cnt}`, ph: 'Direk 3, T-203…', scan: true }, { k: 'type', label: 'Tip', sel: typeOpts(), v: 'direk' }, ...tail];
    r = await formDlg(`${s ? esc(s.name) + ' · ' : ''}Yeni işlem${acc}`, fields, '📷 Kaydet, önce fotoğrafını çek');
    if (!r) return;
  }
  if (!s) {
    if (!f) { toast('Konum yok'); return; }
    s = newSaved({ lat: f.lat, lon: f.lon, acc: f.acc, alt: f.alt, addr: '' }, { name: r.name || `Direk ${cnt}`, type: r.type || 'direk', project: j.name });
  } else if (!s.project) s.project = j.name;
  const o = { id: uid(), job: j.id, ts: Date.now(), by: r.by || j.crew || S.userName || '', kind: r.kind || 'Diğer', note: r.note || '', before: [], after: [] };
  if (f) { o.gps = [+f.lat.toFixed(7), +f.lon.toFixed(7), Math.round(f.acc || 0)]; if (pole) o.d = Math.round(GEO.distance([f.lat, f.lon], [pole.la, pole.lo])); }
  (s.ops = s.ops || []).push(o); S.lastKind = o.kind; saveS(); saveSaved(); renderToday(); renderPts(); MAP.render();
  opSheet(s, o);
  opPhoto(s, o, 'before', true);
}
function opHTML(s, o) {
  const j = jobById(o.job);
  const col = (which, label, t) => { const ids = o[which] || []; return `<div><div class="t1" style="font-weight:700;margin-bottom:.3rem;color:${which === 'after' ? '#16a34a' : 'inherit'}">${label}${t ? ` <span class="hint" style="font-weight:400">${hhmm(t)}</span>` : ''}</div>
    ${ids.length ? `<div class="ba" style="grid-template-columns:1fr">${ids.map(id => `<img data-ph="${id}" alt="">`).join('')}</div>` : `<div class="ba" style="grid-template-columns:1fr"><div class="noimg">${label} fotoğrafı yok</div></div>`}
    <button class="btn ${which === 'after' && !ids.length && (o.before || []).length ? '' : 'soft'} sm" data-cam="${which}" style="margin-top:.4rem">📷 ${ids.length ? 'Bir tane daha' : label + ' çek'}</button>
    <button class="lnk" data-gal="${which}" style="display:block;margin:.35rem auto 0;font-size:.8rem">Galeriden seç</button></div>`; };
  return `<div class="card"><div style="font-size:1.15rem;font-weight:800">${esc(o.kind)}</div>${o.note ? `<div style="margin-top:.3rem">${esc(o.note)}</div>` : ''}
      <div class="kv" style="margin-top:.5rem"><span>Çalışma</span><span>${j ? esc(j.name) : '—'}</span></div>
      <div class="kv"><span>Tarih ve saat</span><span>${fmtDate(o.ts)}</span></div>
      <div class="kv"><span>Yapanlar</span><span>${esc(o.by || '—')}</span></div>
      ${s.cbs ? `<div class="kv"><span>CBS direk no</span><span style="color:#0f766e;font-weight:700">⚡ ${esc(s.cbs)}</span></div>${s.cbsInfo && (s.cbsInfo.h || s.cbsInfo.t || s.cbsInfo.tr) ? `<div class="kv"><span>CBS bilgisi</span><span>${esc(cbsDesc(s.cbsInfo))}</span></div>` : ''}${s.cbsInfo && s.cbsInfo.x ? `<div class="kv"><span>Teknik</span><span>${esc(s.cbsInfo.x)}</span></div>` : ''}${s.cbsInfo && s.cbsInfo.w ? `<div class="kv"><span>CBS uyarısı</span><span style="color:#dc2626;font-weight:700">⚠ ${esc(s.cbsInfo.w)}</span></div>` : ''}` : ''}
      <div class="kv"><span>Konum</span><span style="font-variant-numeric:tabular-nums">${s.lat.toFixed(6)}, ${s.lon.toFixed(6)}</span></div>
      ${o.d != null ? `<div class="kv"><span>Telefonun konumu</span><span>direğe ${o.d} m${o.gps && o.gps[2] ? ' (±' + o.gps[2] + ' m)' : ''}</span></div>` : ''}
      ${s.addr ? `<div class="kv"><span>Adres</span><span>${esc(shortAddr(s.addr))}</span></div>` : ''}</div>
    <div class="card"><h2>Önce / Sonra</h2><div style="display:grid;grid-template-columns:1fr 1fr;gap:.6rem">${col('before', 'Önce', o.tb)}${col('after', 'Sonra', o.ta)}</div></div>
    <div class="row"><button class="btn soft sm" id="opMap">${ICON.map} Haritada</button><button class="btn soft sm" id="opNav">${ICON.nav} Yol tarifi</button><button class="btn sm wa" id="opWa">${ICON.wa}</button></div>
    <div class="row" style="margin-top:.5rem"><button class="btn ghost sm" id="opPt">Direk sayfası</button><button class="btn ghost sm" id="opEdit">${ICON.edit} Düzenle</button><button class="btn danger sm" id="opDel" style="flex:.5">${ICON.trash}</button></div>`;
}
function opSheet(s, o) {
  const j = jobById(o.job);
  openSheet(`${j && JOBV === j.id ? jobPts(j).indexOf(s) + 1 + '. ' : ''}${s.name}`, opHTML(s, o), b => {
    b.querySelectorAll('[data-ph]').forEach(im => { IDB.get(im.dataset.ph).then(u => { if (u) im.src = u; }); im.onclick = () => photoView(s, im.dataset.ph); });
    b.querySelectorAll('[data-cam]').forEach(x => x.onclick = () => opPhoto(s, o, x.dataset.cam, true));
    b.querySelectorAll('[data-gal]').forEach(x => x.onclick = () => opPhoto(s, o, x.dataset.gal, false));
    b.querySelector('#opMap').onclick = () => { closeSheet(); go('harita'); MAP.select({ lat: s.lat, lon: s.lon, addr: s.addr }, true); };
    b.querySelector('#opNav').onclick = () => navSheet({ lat: s.lat, lon: s.lon, addr: s.addr });
    b.querySelector('#opWa').onclick = () => whatsApp(opText(s, o));
    b.querySelector('#opPt').onclick = () => savedSheet(s);
    b.querySelector('#opEdit').onclick = async () => {
      const r = await formDlg('İşlemi düzenle', [{ k: 'kind', label: 'Yapılan işlem', sel: [...new Set([...OP_KINDS, o.kind])].map(k => [k, k]), v: o.kind }, { k: 'note', label: 'Açıklama', area: true, v: o.note || '', mic: true }, { k: 'by', label: 'Yapanlar', v: o.by || '' }]);
      if (!r) return; Object.assign(o, { kind: r.kind, note: r.note, by: r.by }); saveSaved(); opSheet(s, o);
    };
    b.querySelector('#opDel').onclick = async () => {
      if (!await confirmDlg('Bu işlem ve fotoğrafları silinsin mi?', 'Sil', true)) return;
      const ids = new Set([...(o.before || []), ...(o.after || [])]); ids.forEach(id => IDB.del(id).catch(() => { }));
      s.photos = (s.photos || []).filter(id => !ids.has(id)); s.ops = s.ops.filter(x => x !== o); saveSaved(); MAP.render(); renderPts();
      if (j) jobSheet(j); else savedSheet(s); toast('İşlem silindi');
    };
  });
}
function opsHTML(s) {
  const L = (s.ops || []).slice().sort((a, b) => b.ts - a.ts);
  if (!L.length) return '';
  return `<div class="card list"><h2>Yapılan işlemler (${L.length})</h2>${L.map(o => { const j = jobById(o.job); return `<div class="it" data-op="${o.id}"><div class="ic" style="background:${opDone(o) ? '#16a34a' : '#f59e0b'};color:#fff">🔧</div><div class="tx"><div class="t1">${esc(o.kind)}</div><div class="t2">${fmtDate(o.ts)} · ${esc(o.by || '—')}${j ? ' · ' + esc(j.name) : ''}</div></div><div class="rt">›</div></div>`; }).join('')}</div>`;
}
function bindOps(b, s) { b.querySelectorAll('[data-op]').forEach(e => e.onclick = () => { const o = (s.ops || []).find(x => x.id === e.dataset.op); if (o) opSheet(s, o); }); }

/* Harita görünümü */
function jobMap(j) {
  const P = jobPts(j), G0 = jobProgress(j); if (!P.length && !G0) { toast('Bu çalışmada henüz direk yok'); return; }
  JOBV = j.id; closeSheet(); go('harita');
  const bar = $('#jobBar');
  bar.innerHTML = `<div style="flex:1;min-width:0"><b>🔧 ${esc(j.name)}</b><div class="t2">${G0 ? `${G0.k}/${G0.n} direk (%${G0.pct}) · 🟢 yapıldı ⚪ kalan` : `${dmy(j.ts)} · ${P.length} direk · 🟢 tamam 🟠 eksik fotoğraf`}</div></div><button class="lnk" id="jbList">Liste</button><button class="x" id="jbX" aria-label="Kapat"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M6 6l12 12M18 6L6 18"/></svg></button>`;
  bar.classList.add('on');
  bar.querySelector('#jbX').onclick = jobMapOff;
  bar.querySelector('#jbList').onclick = () => jobSheet(j);
  setTimeout(() => { MAP.select(null); MAP.fit([...P.map(s => [s.lat, s.lon]), ...(G0 ? G0.all.map(p => [p.la, p.lo]) : [])]); MAP.render(); }, 80);
}
function jobMapOff() { JOBV = null; const bar = $('#jobBar'); if (bar) bar.classList.remove('on'); MAP.select(null); MAP.render(); }
function jobOpsOf(s) { return (s.ops || []).filter(o => o.job === JOBV); }

/* Metin ve rapor */
function opText(s, o) {
  const j = jobById(o.job);
  return [`🔧 *${o.kind}*`, `📍 ${s.name}${j ? ' · ' + j.name : ''}`, o.note ? `📝 ${o.note}` : '', `🕒 ${fmtDate(o.ts)}`, o.by ? `👥 ${o.by}` : '', s.addr ? `🏠 ${shortAddr(s.addr)}` : '', `🌐 ${s.lat.toFixed(6)}, ${s.lon.toFixed(6)}`, gmLink(s.lat, s.lon), '', `_${APP.name}_`].filter((x, i, a) => x || (i && a[i - 1])).join('\n');
}
function jobText(j) {
  const O = jobOps(j), P = jobPts(j);
  const L = [`🔧 *Planlı bakım – ${j.name}*`, `📅 ${dmy(j.ts)}`]; if (j.crew) L.push(`👥 ${j.crew}`);
  if (j.out) { L.push(`⚡ Kesinti: ${j.off ? hhmm(j.off.ts) : '—'} – ${j.on ? hhmm(j.on.ts) : 'devam ediyor'}${j.off && j.on ? ' (' + durTxt(j.on.ts - j.off.ts) + ')' : ''}${j.plan && j.plan.to ? ' · plan ' + j.plan.from + '–' + j.plan.to : ''}`); L.push(`🦺 5 altın kural: ${safeDone(j) ? 'tamam' : SAFE5.filter(([k]) => j.safe && j.safe[k]).length + '/5'}`); }
  { const G = jobProgress(j); if (G) L.push(`📊 ${j.hat}: ${G.k}/${G.n} direk (%${G.pct})`); }
  L.push(`${P.length} direk · ${O.length} işlem`, '');
  O.forEach(({ s, o }) => L.push(`${P.indexOf(s) + 1}) ${s.name} – ${o.kind} (${hhmm(o.ts)})${opDone(o) ? '' : ' ⚠ fotoğraf eksik'}${o.note ? '\n    ' + o.note : ''}\n    ${gmLink(s.lat, s.lon)}`));
  L.push('', `_${APP.name}_`);
  return L.join('\n');
}
async function jobReport(j) {
  const O = jobOps(j), P = jobPts(j); if (!O.length) { toast('Raporlanacak işlem yok'); return; }
  toast('Rapor hazırlanıyor…');
  const ph = {}; for (const { o } of O) for (const id of [...(o.before || []), ...(o.after || [])]) { try { ph[id] = await IDB.get(id); } catch { } }
  const pics = (ids, lbl, t) => `<div class="col"><div class="cap">${lbl}${t ? ' · ' + hhmm(t) : ''}</div>${(ids || []).filter(id => ph[id]).map(id => `<img src="${ph[id]}">`).join('') || '<div class="no">Fotoğraf yok</div>'}</div>`;
  const sum = O.map(({ s, o }) => `<tr><td><b>${P.indexOf(s) + 1}</b></td><td>${esc(s.name)}</td><td>${esc(o.kind)}</td><td>${hhmm(o.ts)}</td><td>${(o.before || []).length ? '✔' : '–'} / ${(o.after || []).length ? '✔' : '–'}</td></tr>`).join('');
  const rows = O.map(({ s, o }) => { const f = GEO.formats(s.lat, s.lon); return `<section class="pt"><div class="ph"><span class="no">${P.indexOf(s) + 1}</span><b>${esc(s.name)}</b><span class="tb">${esc(o.kind)}</span></div>
    <table><tr><th>Tarih / saat</th><td>${fmtDate(o.ts)}</td><th>Yapanlar</th><td>${esc(o.by || '—')}</td></tr>
    ${s.cbs ? `<tr><th>CBS direk no</th><td><b>${esc(s.cbs)}</b></td><th>Hat / bilgi</th><td>${esc(cbsDesc(s.cbsInfo || {}) || '—')}</td></tr>` : ''}
    <tr><th>WGS84</th><td>${f[0].v}</td><th>UTM</th><td>${f[3].v}</td></tr>
    ${s.addr ? `<tr><th>Adres</th><td colspan="3">${esc(s.addr)}</td></tr>` : ''}
    ${o.note ? `<tr><th>Açıklama</th><td colspan="3">${esc(o.note)}</td></tr>` : ''}
    <tr><th>Harita</th><td colspan="3"><a href="${gmLink(s.lat, s.lon)}">Google Maps'te aç</a></td></tr></table>
    <div class="pics">${pics(o.before, 'ÖNCE', o.tb)}${pics(o.after, 'SONRA', o.ta)}</div></section>`; }).join('');
  const html = `<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><title>Planlı bakım – ${esc(j.name)}</title><style>
    @page{size:A4;margin:14mm 12mm}body{font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#0f172a;font-size:10.5pt;margin:0}
    header{display:flex;align-items:center;gap:12px;border-bottom:3px solid #1e3a5f;padding-bottom:10px;margin-bottom:12px}header svg{width:52px;height:52px}header h1{margin:0;font-size:18pt;color:#1e3a5f}header .s{color:#475569;font-size:9.5pt;margin-top:2px}
    .sum{width:100%;border-collapse:collapse;margin-bottom:12px;font-size:9.5pt}.sum th{background:#e8eef6;color:#1e3a5f;text-align:left;padding:4px 6px}.sum td{border-bottom:1px solid #e2e8f0;padding:3px 6px}
    .pt{border:1px solid #cbd5e1;border-radius:8px;padding:9px 10px;margin-bottom:10px;page-break-inside:avoid}.ph{display:flex;align-items:center;gap:8px;margin-bottom:6px;font-size:12pt}
    .ph .no{background:#1e3a5f;color:#fff;border-radius:50%;width:22px;height:22px;display:inline-flex;align-items:center;justify-content:center;font-size:9pt;font-weight:700}.tb{background:#f59e0b;color:#1c1302;border-radius:99px;padding:2px 8px;font-size:8.5pt;font-weight:700}
    table{width:100%;border-collapse:collapse;font-size:9.5pt}th{text-align:left;color:#475569;font-weight:600;width:14%;padding:2px 4px;vertical-align:top}td{padding:2px 4px;vertical-align:top}
    .pics{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:7px}.pics img{width:100%;border-radius:6px;margin-bottom:4px}.cap{font-weight:800;color:#1e3a5f;font-size:9pt;margin-bottom:3px}.col:last-child .cap{color:#15803d}.pics .no{border:1px dashed #cbd5e1;border-radius:6px;padding:20px;text-align:center;color:#94a3b8}
    h2.sec{font-size:12pt;color:#1e3a5f;margin:12px 0 6px;border-bottom:1px solid #cbd5e1;padding-bottom:3px}
    a{color:#1e3a5f}footer{margin-top:14px;border-top:1px solid #cbd5e1;padding-top:6px;color:#64748b;font-size:8.5pt;display:flex;justify-content:space-between}
  </style></head><body><header><svg viewBox="0 0 120 120">${EMBLEM}</svg><div><h1>Planlı Bakım – ${esc(j.name)}</h1><div class="s">${dmy(j.ts)} · ${P.length} direk · ${O.length} işlem${j.crew ? ' · Ekip: ' + esc(j.crew) : ''}</div></div></header>
    ${j.note ? `<p>${esc(j.note)}</p>` : ''}${(() => { const G = jobProgress(j); return G ? `<p><b>Hat ilerlemesi:</b> ${esc(j.hat)} · ${G.k} / ${G.n} direk kontrol edildi (%${G.pct})</p>` : ''; })()}${safeReportHTML(j)}<h2 class="sec">İşlemler</h2><table class="sum"><tr><th>No</th><th>Direk</th><th>İşlem</th><th>Saat</th><th>Önce / Sonra</th></tr>${sum}</table>${rows}
    <footer><span>OEDAŞ ${APP.ver} ile hazırlanmıştır${S.userName ? ' · Hazırlayan: ' + esc(S.userName) : ''}</span><span>Geliştiren: ${APP.dev}</span></footer></body></html>`;
  const name = `planli-bakim-${j.name.replace(/[^\wçğıöşüÇĞİÖŞÜ-]+/g, '_')}-${dayKey(j.ts)}`;
  if (AND && AND.printHtml) AND.printHtml(name, html); else { const w = window.open('', '_blank'); if (w) { w.document.write(html); w.document.close(); setTimeout(() => w.print(), 400); } }
}
