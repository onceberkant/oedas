/* OEDAŞ Pusula — 15-senkron: Google Drive üzerinden ekip senkronu (4.14) */
/* ================= Senkron ================= */
/*
  Sunucu: kullanıcının kendi Google hesabındaki Apps Script (tools/senkron/Kod.gs).
  Her telefon değişen noktalarını "ekip paketi" biçiminde Drive klasörüne dosya olarak yazar,
  başkalarının yazdığı dosyaları okuyup mergePack ile birleştirir (son durum kazanır, fotoğraflar birleşir).
  Silme eşitlenmez (bilerek): bir telefondan yanlışlıkla silinen kayıt herkesten gitmesin.
  Ayarlar localStorage 'kd_sync' içindedir; S'ye girmez, bu yüzden yedeğe de girmez (anahtar dışarı sızmaz).
*/
const SYNC = (() => {
  const CHUNK = 6 * 1024 * 1024;        // tek gönderim hedefi (~6 MB)
  const PUSH_WAIT = 20e3, PULL_EVERY = 5 * 60e3, TICK = 60e3;
  const st = Object.assign({ url: '', key: '', dev: '', on: false, lastTs: 0, seen: [], ph: {}, sh: {}, hs: {}, js: {}, lastOk: 0, lastErr: '', lastPush: 0, lastPull: 0, got: 0, sent: 0 }, store.get('sync', {}));
  if (!st.dev) {
    const who = (S.userName || 'ekip').split(' ')[0].toLocaleLowerCase('tr').replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ş/g, 's').replace(/ü/g, 'u').replace(/[^a-z0-9]/g, '').slice(0, 12) || 'ekip';
    st.dev = who + '-' + Math.random().toString(36).slice(2, 7);
  }
  const save = () => store.set('sync', st);
  save();
  let busy = false;

  const ERR = {
    'anahtar-yanlis': 'Ekip anahtarı yanlış.',
    'anahtar-kurulmamis': 'Drive betiğinde EKIP_ANAHTARI tanımlanmamış.',
    'cok-buyuk': 'Gönderim çok büyük.',
    'ag': 'İnternete ulaşılamadı.',
    'zaman': 'Drive cevap vermedi (zaman aşımı).',
    'adres': 'Senkron adresi hatalı ya da betik yayımlanmamış.'
  };
  const errText = e => ERR[e] || ('Hata: ' + e);
  const ready = () => !!(st.url && st.key);

  // Kısa, hızlı özet (FNV-1a) — nokta değişti mi anlamak için
  function hash(o) {
    const s = JSON.stringify(o); let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(36) + s.length.toString(36);
  }

  async function call(q, ms) {
    if (!navigator.onLine) throw new Error('ag');
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), ms || 90e3);
    let r;
    try {
      r = await fetch(st.url, { method: 'POST', body: JSON.stringify(Object.assign({ key: st.key, device: st.dev }, q)), headers: { 'Content-Type': 'text/plain;charset=utf-8' }, redirect: 'follow', signal: ctl.signal });
    } catch (e) { throw new Error(e.name === 'AbortError' ? 'zaman' : 'ag'); }
    finally { clearTimeout(t); }
    let j; try { j = await r.json(); } catch { throw new Error('adres'); }
    if (!j || !j.ok) throw new Error((j && j.hata) || 'adres');
    return j;
  }

  const pending = () => saved.filter(s => s.id && st.hs[s.id] !== hash(s));
  const allJobs = () => (typeof jobs !== 'undefined' && Array.isArray(jobs)) ? jobs : [];
  const pendingJobs = () => allJobs().filter(j => j && j.id && st.js[j.id] !== hash(j));
  const pendingN = () => pending().length + pendingJobs().length;

  async function push() {
    const list = pending();
    const newSh = (typeof shapes !== 'undefined' ? shapes : []).filter(x => x.id && !st.sh[x.id]);
    const pj = pendingJobs().map(j => Object.assign({}, j));
    if (!list.length && !newSh.length && !pj.length) return 0;
    // Parçalara böl: her parça kendi yeni fotoğraflarını taşır
    const chunks = []; let cur = { pts: [], photos: {}, size: 0 };
    for (const s of list) {
      const ph = {}; let sz = JSON.stringify(s).length;
      for (const id of (s.photos || [])) {
        if (st.ph[id]) continue;
        try { const u = await IDB.get(id); if (u) { ph[id] = u; sz += u.length; } } catch { }
      }
      if (cur.pts.length && cur.size + sz > CHUNK) { chunks.push(cur); cur = { pts: [], photos: {}, size: 0 }; }
      cur.pts.push(s); Object.assign(cur.photos, ph); cur.size += sz;
    }
    if (cur.pts.length || newSh.length || pj.length) chunks.push(cur);
    let n = 0;
    for (let i = 0; i < chunks.length; i++) {
      const c = chunks[i], sh = i === 0 ? newSh : [], jb = i === 0 ? pj : [];
      const data = JSON.stringify({ app: 'koordinat', kind: 'pack', v: 1, sync: 1, from: S.userName || '', dev: st.dev, ts: Date.now(), saved: c.pts, photos: c.photos, shapes: sh, jobs: jb });
      const sentHs = c.pts.map(s => [s.id, hash(s)]);   // gönderilen hal; gönderim sırasında değişen nokta bir sonraki turda yine gider
      await call({ op: 'push', data });
      for (const [id, h] of sentHs) st.hs[id] = h;
      for (const id of Object.keys(c.photos)) st.ph[id] = 1;
      for (const x of sh) st.sh[x.id] = 1;
      for (const j of jb) st.js[j.id] = hash(j);
      n += c.pts.length; save();
    }
    st.sent += n; st.lastPush = Date.now(); save();
    return n;
  }

  async function pull() {
    let added = 0, upd = 0, loops = 0, more = true;
    const seen = new Set(st.seen);
    while (more && loops++ < 10) {
      const j = await call({ op: 'list', since: Math.max(0, st.lastTs - 120e3) }, 60e3);
      more = !!j.more;
      const files = (j.files || []).filter(f => !seen.has(f.name));
      if (!files.length) break;
      for (const f of files) {
        const g = await call({ op: 'get', name: f.name });
        let p; try { p = JSON.parse(g.data); } catch { p = null; }
        if (p && p.app === 'koordinat' && p.kind === 'pack') {
          // Yerelde bekleyen değişikliği olmayan noktalar, birleştirmeden sonra "temiz" sayılır (geri yankı olmasın)
          const before = new Map(saved.map(s => [s.id, st.hs[s.id] === hash(s)]));
          const beforeJ = new Map(allJobs().map(j => [j.id, st.js[j.id] === hash(j)]));
          const r = await mergePack(p);
          added += r.added; upd += r.upd;
          for (const s of saved) if (s.id && (!before.has(s.id) || before.get(s.id))) st.hs[s.id] = hash(s);
          for (const j of allJobs()) if (j && j.id && (!beforeJ.has(j.id) || beforeJ.get(j.id))) st.js[j.id] = hash(j);
          if (Array.isArray(p.jobs) && p.jobs.length) { try { if (typeof renderToday === 'function') renderToday(); } catch { } }
          for (const id of Object.keys(p.photos || {})) st.ph[id] = 1;
          for (const x of (p.shapes || [])) if (x.id) st.sh[x.id] = 1;
        }
        seen.add(f.name); st.lastTs = Math.max(st.lastTs, f.ts);
        st.seen = [...seen].slice(-800); save();
      }
    }
    st.got += added + upd; st.lastPull = Date.now(); save();
    return { added, upd };
  }

  async function run(manual) {
    if (busy || !ready() || (!st.on && !manual)) return;
    busy = true; render('Eşitleniyor…');
    try {
      const r = await pull();
      const n = await push();
      st.lastOk = Date.now(); st.lastErr = ''; save();
      if (r.added || r.upd) toast(`Ekipten ${r.added ? r.added + ' yeni' : ''}${r.added && r.upd ? ', ' : ''}${r.upd ? r.upd + ' güncel' : ''} kayıt geldi`);
      else if (manual) toast(n ? `${n} kayıt ekibe gönderildi` : 'Her şey güncel');
    } catch (e) {
      st.lastErr = e.message; save();
      if (manual) toast(errText(e.message));
    } finally { busy = false; render(); }
  }

  function statusLine() {
    if (!ready()) return 'Kurulmadı. Ekipteki herkesin kayıtları Google Drive üzerinden kendiliğinden birbirine gider.';
    if (!st.on) return 'Kapalı. Açınca kayıtlar birkaç dakikada bir eşitlenir.';
    const p = pendingN();
    const last = st.lastOk ? 'Son eşitleme: ' + fmtDate(st.lastOk) : 'Henüz eşitlenmedi';
    return [last, p ? `${p} kayıt gönderilmeyi bekliyor` : 'Gönderilecek kayıt yok', st.lastErr ? '⚠️ ' + errText(st.lastErr) : ''].filter(Boolean).join(' · ');
  }

  function render(msg) {
    const c = $('#syncCard'); if (!c) return;
    c.querySelector('#syInfo').textContent = msg || statusLine();
    c.querySelector('#syOn').style.display = ready() ? '' : 'none';
    c.querySelector('#syOn .tog').classList.toggle('on', !!st.on);
    c.querySelector('#syNow').style.display = ready() ? '' : 'none';
    c.querySelector('#sySet').textContent = ready() ? 'Ayarlar' : 'Kur';
  }

  function drawQR(canvas, text) {
    const m = makeQR(text), n = m.length, sc = 5, q = 4;
    canvas.width = canvas.height = (n + q * 2) * sc; const x = canvas.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, canvas.width, canvas.height); x.fillStyle = '#000';
    for (let r = 0; r < n; r++) for (let cc = 0; cc < n; cc++) if (m[r][cc]) x.fillRect((cc + q) * sc, (r + q) * sc, sc, sc);
  }
  const setupCode = () => 'OEDASSYNC1|' + st.url + '|' + st.key;
  function readCode(t) {
    const m = /^OEDASSYNC1\|(https:\/\/script\.google(?:usercontent)?\.com\/[^|\s]+)\|(.+)$/.exec(String(t || '').trim());
    return m ? { url: m[1], key: m[2] } : null;
  }

  function setupSheet() {
    openSheet('Ekip senkronu', `<div class="card">
      <div class="hint" style="margin-top:0">Kayıtlar senin Google Drive'ındaki <b>OEDAS Pusula Senkron</b> klasöründe toplanır. Kurulum bir kez, bilgisayardan yapılır (5 dakika). Ekip arkadaşların sadece aşağıdaki QR kodu okutur.</div>
      <button class="btn soft sm" id="syScan" style="margin-top:.6rem">📷 Ekip arkadaşının QR kodunu okut</button>
      <label class="lbl" for="syUrl" style="margin-top:.7rem">Senkron adresi (Apps Script)</label>
      <input id="syUrl" placeholder="https://script.google.com/macros/s/…/exec" autocomplete="off" spellcheck="false">
      <label class="lbl" for="syKey">Ekip anahtarı</label>
      <input id="syKey" placeholder="Drive betiğinde yazdığın anahtar" autocomplete="off" spellcheck="false">
      <div class="row" style="margin-top:.6rem"><button class="btn sm" id="sySave">Kaydet ve dene</button></div>
      <div class="hint" id="syMsg"></div></div>
      <div class="card" id="syShare" style="${ready() ? '' : 'display:none'}"><h2>Ekip arkadaşını ekle</h2>
        <div class="hint" style="margin-top:0">Arkadaşın kendi telefonunda Araçlar → Ayarlar → Ekip senkronu → Kur → <b>QR kodunu okut</b>'a dokunsun.</div>
        <div class="qrbox"><canvas id="syQR"></canvas></div>
        <div class="hint">Bu kodda ekip anahtarı var; yalnızca ekibe göster, gruplara atma.</div></div>
      <div class="card"><h2>Nasıl çalışır?</h2>
        <div class="hint" style="margin-top:0">• Yeni ve değişen kayıtlar (planlı çalışmalar ve iş güvenliği adımları dahil) fotoğraflarıyla birlikte birkaç dakikada bir gönderilir, ekibinkiler alınır.<br>• Aynı noktada en son durum kazanır, fotoğraflar birleşir.<br>• Bir telefondan silinen kayıt diğerlerinden silinmez.<br>• İnternet yoksa bekler, çekince kendiliğinden gönderir.<br>• Cihaz adı: ${esc(st.dev)}</div></div>`, b => {
      b.querySelector('#syUrl').value = st.url; b.querySelector('#syKey').value = st.key;
      const msg = (t, err) => { b.querySelector('#syMsg').innerHTML = err ? `<span class="err">${esc(t)}</span>` : esc(t); };
      const showQR = () => { if (!ready()) return; b.querySelector('#syShare').style.display = ''; drawQR(b.querySelector('#syQR'), setupCode()); };
      showQR();
      b.querySelector('#syScan').onclick = async () => {
        const v = await scanCode(); if (!v) return;
        const c = readCode(v);
        if (!c) { msg('Bu bir OEDAŞ senkron kodu değil.', true); return; }
        b.querySelector('#syUrl').value = c.url; b.querySelector('#syKey').value = c.key;
        b.querySelector('#sySave').click();
      };
      b.querySelector('#sySave').onclick = async () => {
        const url = b.querySelector('#syUrl').value.trim(), key = b.querySelector('#syKey').value.trim();
        if (!/^https:\/\/script\.google(usercontent)?\.com\//.test(url)) { msg('Adres https://script.google.com/… ile başlamalı.', true); return; }
        if (key.length < 8) { msg('Ekip anahtarı en az 8 karakter olmalı.', true); return; }
        const old = { url: st.url, key: st.key };
        st.url = url; st.key = key; msg('Deneniyor…');
        try {
          await call({ op: 'ping' }, 30e3);
          if (old.url !== url) { st.lastTs = 0; st.seen = []; st.hs = {}; st.ph = {}; st.sh = {}; st.js = {}; } // yeni klasör: her şey yeniden gider
          st.on = true; st.lastErr = ''; save(); msg('Bağlantı tamam. Senkron açıldı.'); showQR(); render(); run(true);
        } catch (e) { st.url = old.url; st.key = old.key; save(); msg(errText(e.message), true); }
      };
    });
  }

  function mount() {
    if ($('#syncCard')) return;
    const bk = $('#bkInfo') && $('#bkInfo').closest('.card'); if (!bk) return;
    const c = document.createElement('div'); c.className = 'card'; c.id = 'syncCard'; c.dataset.pg = 'senkron'; c.hidden = PG !== 'senkron';
    c.innerHTML = `<div class="hint" id="syInfo" style="margin-top:0"></div>
      <div class="sw" id="syOn"><div class="tx"><div>Otomatik eşitle</div><div class="t2">Google Drive üzerinden, birkaç dakikada bir</div></div><div class="tog"></div></div>
      <div class="row" style="margin-top:.5rem"><button class="btn soft sm" id="sySet">Kur</button><button class="btn soft sm" id="syNow">Şimdi eşitle</button></div>`;
    bk.parentNode.insertBefore(c, bk);
    c.querySelector('#syOn').onclick = () => { st.on = !st.on; save(); render(); if (st.on) run(); };
    c.querySelector('#sySet').onclick = setupSheet;
    c.querySelector('#syNow').onclick = () => run(true);
    render();
  }

  function tick() {
    if (!st.on || !ready() || document.hidden) return;
    const now = Date.now();
    if (now - st.lastPull > PULL_EVERY || (pendingN() && now - st.lastPush > PUSH_WAIT)) run();
    else render();
  }
  function start() {
    mount();
    setInterval(tick, TICK);
    document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - st.lastPull > 60e3) run(); });
    window.addEventListener('online', () => run());
    setTimeout(() => run(), 3000);
  }
  return { start, run, setupSheet, pending, pendingJobs, render, readCode, state: () => st };
})();
if (splashDone) SYNC.start(); else afterSplash.push(SYNC.start);
