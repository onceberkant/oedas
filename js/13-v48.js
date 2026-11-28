/* OEDAŞ Pusula — 13-v48 (tools/bol.py ile index.html'den ayrıldı) */
/* ===== 4.8 ===== */
/* ---------- İŞ GÜVENLİĞİ, KESİNTİ, HAVA, HAT İLERLEMESİ ----------
   job.out = true (enerji kesilerek yapılan iş) | false (kesintisiz)
   job.plan = {from:'09:00', to:'16:00'}  job.trafos = 'TR-12, TR-14'
   job.safe = {kes:{ts,by}, kilit:…, olc:…, topr:…, yalit:…}   job.fin = {uzak:…, toprk:…, kilitk:…}
   job.off = {ts,by}  job.on = {ts,by}   job.wx = {ts,t,w,g,p,c}   job.hat = CBS hat adı */
var SAFE5 = [
  ['kes', 'Enerjiyi kes', 'Kesici/ayırıcı açıldı, ayırma görünür.'],
  ['kilit', 'Kilitle ve etiketle', 'Tekrar enerji verilmesine karşı kilit ve "Çalışma var" etiketi takıldı.'],
  ['olc', 'Gerilim yokluğunu kontrol et', 'Uygun gerilim dedektörüyle bütün fazlarda ölçüldü.'],
  ['topr', 'Topraklayıp kısa devre yap', 'Çalışma noktasının her iki tarafında topraklama yapıldı.'],
  ['yalit', 'Yakındaki gerilimli kısımları yalıt', 'Yakında gerilimli bölüm varsa perdelendi; yoksa işaretle.']
];
var FIN3 = [
  ['uzak', 'Ekip ve aletler hattan uzaklaştı', 'Hat üzerinde kimse ve malzeme kalmadı.'],
  ['toprk', 'Topraklamalar kaldırıldı', 'Takılan bütün topraklamalar söküldü, sayıldı.'],
  ['kilitk', 'Kilit ve etiketler kaldırıldı', 'Enerji vermeye hazır.']
];
const safeDone = j => SAFE5.every(([k]) => j.safe && j.safe[k]);
const finDone = j => FIN3.every(([k]) => j.fin && j.fin[k]);
const durTxt = ms => { const m = Math.max(0, Math.round(ms / 60000)), h = Math.floor(m / 60); return h ? `${h} sa ${m % 60} dk` : `${m} dk`; };
function planTs(j, k) { const t = j.plan && j.plan[k]; if (!t || !/^\d{1,2}:\d{2}$/.test(t)) return null; const d = new Date(j.ts); const [h, m] = t.split(':').map(Number); d.setHours(h, m, 0, 0); return d.getTime(); }
function outState(j) {
  if (!j.out) return null;
  const to = planTs(j, 'to'), now = Date.now();
  if (j.on) return { k: 'on', t: `Enerji verildi · kesinti ${durTxt(j.on.ts - (j.off ? j.off.ts : j.on.ts))}`, c: '#16a34a', over: to && j.on.ts > to ? j.on.ts - to : 0 };
  if (j.off) return { k: 'off', t: `Enerji kesik · ${durTxt(now - j.off.ts)}`, c: to && now > to ? '#dc2626' : '#d97706', over: to && now > to ? now - to : 0 };
  return { k: 'wait', t: 'Enerji henüz kesilmedi', c: 'var(--mute)', over: 0 };
}
async function markStep(j, grp, k, label) {
  const o = (j[grp] = j[grp] || {});
  if (o[k]) {
    if (!await confirmDlg(`"${label}" işareti kaldırılsın mı?`, 'Kaldır', true)) return false;
    delete o[k]; saveJobs(); return true;
  }
  const r = await formDlg(label, [{ k: 'by', label: 'İşaretleyen', v: S.lastSafeBy || (j.crew || '').split(',')[0].trim() || S.userName || '' }, { k: 'hm', label: 'Saat', v: hhmm(Date.now()), type: 'time' }], '✔ Yapıldı');
  if (!r) return false;
  let ts = Date.now(); if (/^\d{1,2}:\d{2}$/.test(r.hm || '')) { const d = new Date(); const [h, m] = r.hm.split(':').map(Number); d.setHours(h, m, 0, 0); if (d.getTime() <= Date.now() + 60000) ts = d.getTime(); }
  o[k] = { ts, by: r.by || '' }; S.lastSafeBy = r.by || ''; saveS(); saveJobs(); return true;
}
async function markEnergy(j, k) {
  if (k === 'off' && j.off) { if (!await confirmDlg('"Enerji kesildi" kaydı silinsin mi?', 'Sil', true)) return; delete j.off; delete j.on; saveJobs(); return; }
  if (k === 'on' && j.on) { if (!await confirmDlg('"Enerji verildi" kaydı silinsin mi?', 'Sil', true)) return; delete j.on; saveJobs(); return; }
  if (k === 'on' && !finDone(j) && !await confirmDlg('İşi bitirme kontrolü tamamlanmadı (topraklamalar, kilitler, ekip). Yine de "enerji verildi" kaydedilsin mi?', 'Kaydet', true)) return;
  const r = await formDlg(k === 'off' ? '⚡ Enerji kesildi' : '💡 Enerji verildi', [{ k: 'hm', label: 'Saat', v: hhmm(Date.now()), type: 'time' }, { k: 'by', label: 'Kaydeden', v: S.lastSafeBy || S.userName || '' }]);
  if (!r) return;
  let ts = Date.now(); if (/^\d{1,2}:\d{2}$/.test(r.hm || '')) { const d = new Date(k === 'on' && j.off ? j.off.ts : Date.now()); const [h, m] = r.hm.split(':').map(Number); d.setHours(h, m, 0, 0); if (k === 'on' && j.off && d.getTime() < j.off.ts) d.setDate(d.getDate() + 1); if (d.getTime() <= Date.now() + 60000) ts = d.getTime(); }
  j[k] = { ts, by: r.by || '' }; saveJobs(); renderToday();
  toast(k === 'off' ? 'Enerji kesme saati kaydedildi' : `Enerji verildi · kesinti ${durTxt(ts - (j.off ? j.off.ts : ts))}`);
}

/* --- Hava durumu --- */
async function wxFetch(la, lo) {
  const u = `https://api.open-meteo.com/v1/forecast?latitude=${la.toFixed(4)}&longitude=${lo.toFixed(4)}&current=temperature_2m,precipitation,weather_code,wind_speed_10m,wind_gusts_10m&hourly=precipitation_probability,weather_code,wind_speed_10m,wind_gusts_10m,temperature_2m&forecast_hours=8&wind_speed_unit=kmh&timezone=auto`;
  const r = await fetch(u); if (!r.ok) throw new Error(r.status); return r.json();
}
const WX_STORM = c => c >= 95, WX_SNOW = c => (c >= 71 && c <= 77) || c === 85 || c === 86, WX_RAIN = c => (c >= 51 && c <= 67) || (c >= 80 && c <= 82);
function wxEval(d) {
  const c = d.current || {}, H = d.hourly || {}, n = (H.time || []).length;
  const mx = k => Math.max(c[k] || 0, ...(H[k] || []).slice(0, n).map(x => x || 0));
  const gust = mx('wind_gusts_10m'), wind = mx('wind_speed_10m'), codes = [c.weather_code, ...(H.weather_code || [])].filter(x => x != null);
  const storm = codes.some(WX_STORM), rainP = Math.max(0, ...(H.precipitation_probability || []).map(x => x || 0));
  const temps = [c.temperature_2m, ...(H.temperature_2m || [])].filter(x => x != null);
  const W = [];
  if (storm) W.push(['r', '⛈ Gök gürültülü fırtına bekleniyor. Havai hatta çalışma yapılmaz; ekibi güvenli yere al.']);
  if (gust >= 45 || wind >= 40) W.push(['r', `💨 Rüzgâr saatte ${Math.round(wind)} km, esintiler ${Math.round(gust)} km'ye kadar çıkıyor. Yüksekte ve sepetli araçla çalışma durdurulmalı.`]);
  else if (gust >= 30 || wind >= 25) W.push(['y', `💨 Rüzgâr saatte ${Math.round(wind)} km, esintiler ${Math.round(gust)} km'ye kadar. Yüksekte çalışırken dikkatli ol; sepetli aracın rüzgâr sınırına bak.`]);
  if (codes.some(WX_SNOW)) W.push(['y', '❄ Kar bekleniyor. Kaygan zemin ve iletkende buz yüküne dikkat.']);
  else if (codes.some(WX_RAIN) || (c.precipitation || 0) > 0.2 || rainP >= 60) W.push(['y', `🌧 Yağış ihtimali %${Math.round(rainP)}. Islak ortamda yalıtkan eldiveni, ıstankayı ve merdiveni kontrol et.`]);
  if (temps.length && Math.min(...temps) <= -10) W.push(['y', `🥶 Sıcaklık ${Math.round(Math.min(...temps))} °C'ye düşüyor. Soğuğa karşı önlem al.`]);
  if (temps.length && Math.max(...temps) >= 35) W.push(['y', `🥵 Sıcaklık ${Math.round(Math.max(...temps))} °C. Sık mola ver, bol su iç.`]);
  const lvl = W.some(w => w[0] === 'r') ? 'r' : W.length ? 'y' : 'g';
  return { lvl, W, t: c.temperature_2m, w: c.wind_speed_10m, g: c.wind_gusts_10m, code: c.weather_code, gust, wind, rainP };
}
const WX_COL = { r: ['#dc2626', 'rgba(220,38,38,.1)'], y: ['#d97706', 'rgba(245,158,11,.12)'], g: ['#16a34a', 'rgba(22,163,74,.1)'] };
async function wxFill(el, j) {
  if (!el) return;
  const pos = me ? [me.lat, me.lon] : (() => { const P = jobPts(j)[0]; return P ? [P.lat, P.lon] : null; })();
  if (!pos) { el.innerHTML = '<div class="hint" style="margin:0">Konum alınınca hava durumu gösterilir.</div>'; return; }
  el.innerHTML = '<span class="spin"></span> Hava durumu alınıyor…';
  try {
    const E = wxEval(await wxFetch(pos[0], pos[1])), [fg, bg] = WX_COL[E.lvl];
    if (!j.wx) { j.wx = { ts: Date.now(), t: E.t, w: E.w, g: E.g, c: E.code, lvl: E.lvl }; saveJobs(); }
    el.style.background = bg; el.style.borderColor = fg;
    el.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;gap:.5rem"><b style="color:${fg}">${E.lvl === 'r' ? '⛔ Çalışmaya uygun değil' : E.lvl === 'y' ? '⚠ Dikkat' : '✔ Hava çalışmaya uygun'}</b><span style="font-size:.85rem">${Math.round(E.t)} °C · 💨 ${Math.round(E.w)} km/sa</span></div>
      ${E.W.map(w => `<div style="margin-top:.35rem;font-size:.86rem;color:${w[0] === 'r' ? '#b91c1c' : 'inherit'}">${esc(w[1])}</div>`).join('')}
      <div class="hint" style="margin:.35rem 0 0">Önümüzdeki 8 saatte en kuvvetli esinti saatte ${Math.round(E.gust)} km, yağış ihtimali %${Math.round(E.rainP)}. Kurum talimatı ve iş güvenliği uzmanının kararı esastır.</div>`;
  } catch { el.innerHTML = '<div class="hint" style="margin:0">Hava durumu alınamadı (internet yok).</div>'; el.style.background = ''; }
}

/* --- Hat ilerlemesi (CBS) --- */
function hatPoles(h) { return CBS.poles.filter(p => (p.h || '(hat bilgisi yok)') === h); }
function opPoleIds(filter) { const S1 = new Set(); saved.forEach(s => { if (s.cbs && (s.ops || []).some(filter)) S1.add(String(s.cbs).toLocaleUpperCase('tr')); }); return S1; }
function jobProgress(j) {
  if (!j.hat || !CBS.poles.length) return null;
  const P = hatPoles(j.hat); if (!P.length) return null;
  const done = opPoleIds(o => o.job === j.id), d = P.filter(p => done.has(String(p.id).toLocaleUpperCase('tr')));
  return { all: P, done: d, n: P.length, k: d.length, pct: Math.round(d.length / P.length * 100), todo: P.filter(p => !done.has(String(p.id).toLocaleUpperCase('tr'))) };
}
function todoSheet(j) {
  const G = jobProgress(j); if (!G) return;
  const L = G.todo.map(p => Object.assign({ d: me ? GEO.distance([me.lat, me.lon], [p.la, p.lo]) : null }, p)).sort((a, b) => (a.d ?? 0) - (b.d ?? 0) || String(a.id).localeCompare(String(b.id), 'tr', { numeric: true }));
  openSheet(`Kontrol edilmeyen direkler (${L.length})`, L.length ? `<div class="hint" style="margin-top:0">${esc(j.hat)} · ${me ? 'yakından uzağa' : 'numara sırasıyla'}. Dokununca haritada açılır.</div>
    <div class="card list">${L.slice(0, 80).map(p => `<div class="it" data-p="${esc(p.id)}"><div class="ic" style="background:#94a3b8;color:#fff">⚡</div><div class="tx"><div class="t1">${esc(p.id)}</div><div class="t2">${p.w ? `<b style="color:#dc2626">⚠ ${esc(p.w)}</b> · ` : ''}${esc([p.t, p.tr ? 'Trafo: ' + p.tr : '', p.m].filter(Boolean).join(' · ') || '—')}</div></div><div class="rt">${p.d != null ? GEO.fmtDist(p.d) : ''} ›</div></div>`).join('')}</div>${L.length > 80 ? `<div class="hint">İlk 80 direk gösteriliyor.</div>` : ''}`
    : '<div class="card"><b style="color:#16a34a">✔ Hattın bütün direkleri kontrol edildi.</b></div>', b => b.querySelectorAll('[data-p]').forEach(e => e.onclick = () => { const p = cbsFind(e.dataset.p); if (p) { if (JOBV !== j.id) jobMap(j); cbsGo(p); } }));
}

/* --- Çalışma sayfasına eklenen bölümler --- */
function jobExtraHTML(j) {
  if (j.done && !j.out && !j.hat) return '';
  const G = jobProgress(j), os = outState(j);
  const step = (grp, [k, t, d], i) => { const v = j[grp] && j[grp][k]; return `<div class="it" data-st="${grp}:${k}" style="${v ? '' : 'opacity:.95'}"><div class="ic" style="background:${v ? '#16a34a' : 'var(--soft)'};color:${v ? '#fff' : 'var(--soft-ink)'};font-weight:800">${v ? '✔' : i + 1}</div><div class="tx"><div class="t1">${esc(t)}</div><div class="t2">${v ? `${hhmm(v.ts)} · ${esc(v.by || '—')}` : esc(d)}</div></div></div>`; };
  return `${j.done ? '' : `<div class="card" id="jWx" style="border:2px solid var(--line)"></div>`}
    ${j.out ? `<div class="card"><h2>Kesinti</h2>
      <div class="kv"><span>Planlanan</span><span>${j.plan && j.plan.from ? esc(j.plan.from) + ' – ' + esc(j.plan.to || '?') : '—'}</span></div>
      ${j.trafos ? `<div class="kv"><span>Etkilenen trafolar</span><span>${esc(j.trafos)}</span></div>` : ''}
      <div class="kv"><span>Enerji kesildi</span><span>${j.off ? hhmm(j.off.ts) + ' · ' + esc(j.off.by || '—') : '—'}</span></div>
      <div class="kv"><span>Enerji verildi</span><span>${j.on ? hhmm(j.on.ts) + ' · ' + esc(j.on.by || '—') : '—'}</span></div>
      <div style="margin:.5rem 0;padding:.55rem .7rem;border-radius:.7rem;background:var(--bg);font-weight:700;color:${os.c}">${os.t}${os.over ? ` · planlanan saat ${durTxt(os.over)} aşıldı` : ''}</div>
      <div class="row"><button class="btn ${j.off ? 'ghost' : ''} sm" id="jOff" ${j.done && !j.off ? 'disabled' : ''}>⚡ ${j.off ? 'Kesme kaydı' : 'Enerji kesildi'}</button><button class="btn ${j.on ? 'ghost' : 'soft'} sm" id="jOn" ${!j.off ? 'disabled' : ''}>💡 ${j.on ? 'Verme kaydı' : 'Enerji verildi'}</button></div></div>
    <div class="card list"><h2>5 altın kural ${safeDone(j) ? '<span style="color:#16a34a">✔</span>' : `<span style="color:#d97706">${SAFE5.filter(([k]) => j.safe && j.safe[k]).length}/5</span>`}</h2>
      <div class="hint" style="margin:0 0 .4rem">İşe başlamadan sırayla yap ve işaretle. Saat ve işaretleyen kaydedilir, rapora girer.</div>
      ${SAFE5.map((x, i) => step('safe', x, i)).join('')}</div>
    <div class="card list"><h2>İşi bitirme ${finDone(j) ? '<span style="color:#16a34a">✔</span>' : `<span style="color:var(--mute)">${FIN3.filter(([k]) => j.fin && j.fin[k]).length}/3</span>`}</h2>
      <div class="hint" style="margin:0 0 .4rem">Enerji vermeden önce.</div>
      ${FIN3.map((x, i) => step('fin', x, i)).join('')}</div>` : ''}
    ${G ? `<div class="card"><h2>Hat ilerlemesi</h2><div style="display:flex;justify-content:space-between;font-weight:700"><span>${esc(j.hat)}</span><span>${G.k} / ${G.n} direk · %${G.pct}</span></div>
      <div class="prog" style="margin:.45rem 0 .55rem"><i style="width:${G.pct}%;background:${G.pct >= 100 ? '#16a34a' : 'var(--acc)'}"></i></div>
      ${G.todo.length ? `<button class="btn soft sm" id="jTodo">Kontrol edilmeyen ${G.todo.length} direk</button>` : '<b style="color:#16a34a">✔ Hattın bütün direkleri kontrol edildi</b>'}</div>` : ''}`;
}
function bindJobExtra(b, j) {
  wxFill(b.querySelector('#jWx'), j);
  b.querySelectorAll('[data-st]').forEach(e => e.onclick = async () => {
    const [grp, k] = e.dataset.st.split(':'), it = (grp === 'safe' ? SAFE5 : FIN3).find(x => x[0] === k);
    if (await markStep(j, grp, k, it[1])) jobSheet(j);
  });
  const off = b.querySelector('#jOff'); if (off) off.onclick = async () => { await markEnergy(j, 'off'); jobSheet(j); };
  const on = b.querySelector('#jOn'); if (on) on.onclick = async () => { await markEnergy(j, 'on'); jobSheet(j); };
  const td = b.querySelector('#jTodo'); if (td) td.onclick = () => todoSheet(j);
}
function safeReportHTML(j) {
  if (!j.out) return '';
  const row = (grp, L) => L.map(([k, t]) => { const v = j[grp] && j[grp][k]; return `<tr><td>${v ? '✔' : '✗'}</td><td>${esc(t)}</td><td>${v ? hhmm(v.ts) : '—'}</td><td>${v ? esc(v.by || '') : ''}</td></tr>`; }).join('');
  const os = outState(j);
  return `<h2 class="sec">Kesinti ve iş güvenliği</h2><table class="sum"><tr><th>Planlanan kesinti</th><td>${j.plan && j.plan.from ? esc(j.plan.from) + ' – ' + esc(j.plan.to || '?') : '—'}</td><th>Gerçekleşen</th><td>${j.off ? hhmm(j.off.ts) : '—'} – ${j.on ? hhmm(j.on.ts) : '—'}${j.off && j.on ? ' (' + durTxt(j.on.ts - j.off.ts) + ')' : ''}${os && os.over ? ` <b style="color:#dc2626">· ${durTxt(os.over)} aşım</b>` : ''}</td></tr>
    ${j.trafos ? `<tr><th>Etkilenen trafolar</th><td colspan="3">${esc(j.trafos)}</td></tr>` : ''}${j.wx ? `<tr><th>Hava (başlangıç)</th><td colspan="3">${Math.round(j.wx.t)} °C · rüzgâr ${Math.round(j.wx.w)} km/sa, esinti ${Math.round(j.wx.g)} km/sa${j.wx.lvl === 'r' ? ' · <b style="color:#dc2626">uygun değil</b>' : j.wx.lvl === 'y' ? ' · dikkat' : ''}</td></tr>` : ''}</table>
    <table class="sum"><tr><th style="width:5%"></th><th>5 altın kural</th><th style="width:12%">Saat</th><th style="width:30%">İşaretleyen</th></tr>${row('safe', SAFE5)}<tr><th></th><th>İşi bitirme</th><th></th><th></th></tr>${row('fin', FIN3)}</table>`;
}


/* ---------- ŞİMŞEK (OEDAŞ CBS) direk dökümü ön ayarı ---------- */
var SIM = { id: 'Direk no (ŞİMŞEK)', h: 'Fider (ŞİMŞEK)', t: 'Direk tipi (ŞİMŞEK)', tr: 'Trafo (ŞİMŞEK)', m: 'Mahalle (ŞİMŞEK)', x: 'Teknik (ŞİMŞEK)', w: 'Uyarı (ŞİMŞEK)' };
function simsekPrep(cols, rows) {
  if (!(cols.includes('asset_id') && cols.includes('trace_cubicle_name'))) return null;
  const g = (r, k) => String(r[k] ?? '').trim(), cnt = {};
  rows.forEach(r => { const a = g(r, 'asset_number'); if (a) cnt[a] = (cnt[a] || 0) + 1; });
  const cap = t => t ? t.toLocaleLowerCase('tr').replace(/(^|[\s/(])(\p{L})/gu, (m, a, b) => a + b.toLocaleUpperCase('tr')) : '';
  for (const r of rows) {
    const an = g(r, 'asset_number');
    r[SIM.id] = an && cnt[an] === 1 ? an : g(r, 'asset_id') || an;
    const cub = g(r, 'trace_cubicle_name'), st = g(r, 'trace_station_name');
    r[SIM.h] = /^(ç|c)[ıi]k[ıi][şs]$/i.test(cub) && st ? `${st} ${cub}` : cub || st;
    const ec = g(r, 'element_class'), fn = g(r, 'pole_function').replace(/^\([A-ZÇĞİÖŞÜ]+\)\s*/, '');
    r[SIM.t] = [/TRANSFORMATÖR/i.test(ec) ? 'Trafo direği' : g(r, 'element_subtype'), cap(g(r, 'material')), cap(fn), g(r, 'height') ? g(r, 'height').replace('.', ',') + ' m' : ''].filter(Boolean).join(' · ');
    r[SIM.tr] = g(r, 'trace_transformer_asset_number');
    r[SIM.m] = [cap(g(r, 'neighborhood_name')), cap(g(r, 'district_name'))].filter(Boolean).join(' / ');
    const pf = g(r, 'peak_force'), pg = g(r, 'protective_grounding'), og = g(r, 'operational_grounding'), kv = g(r, 'operating_voltage');
    r[SIM.x] = [kv ? kv.replace('.', ',') + ' kV' : '', pf ? `tepe kuvveti ${pf} daN` : '', pg ? `koruma topr. ${pg.toLocaleLowerCase('tr')}` : '', og ? `işletme topr. ${og.toLocaleLowerCase('tr')}` : '', cap(g(r, 'owner')) ? 'sahibi: ' + cap(g(r, 'owner')) : '', `varlık ID ${g(r, 'asset_id')}`].filter(Boolean).join(' · ');
    const ps = g(r, 'physical_status'); r[SIM.w] = ps && !/^NORMAL$/i.test(ps) ? cap(ps) : '';
  }
  return Object.values(SIM);
}
