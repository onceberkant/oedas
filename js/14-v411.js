/* OEDAŞ Pusula — 14-v411 (tools/bol.py ile index.html'den ayrıldı) */
/* ===== 4.11 ===== */
/* ---------- SENTINEL-2 (Copernicus) ----------
   Uygulama içi katman: CDSE Sentinel Hub WMTS. Kullanıcının ücretsiz Copernicus hesabındaki
   "configuration instance" kimliği gerekir (S.s2Id, yedeğe girmez). Son S.s2Days gün, bulut ≤ S.s2Cc %, en yeni görüntü üstte.
   Ayrıca anahtarsız "Copernicus Browser'da aç" bağlantısı. */
const ymd = d => d.toISOString().slice(0, 10);
function s2Range() { const to = new Date(Date.now() + 864e5), fr = new Date(Date.now() - (S.s2Days || 30) * 864e5); return [ymd(fr), ymd(to)]; }
function s2TileUrl(z, x, y) {
  const [fr, to] = s2Range();
  return `https://sh.dataspace.copernicus.eu/ogc/wmts/${encodeURIComponent(S.s2Id || '')}?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=${encodeURIComponent(S.s2Layer || 'TRUE_COLOR')}&STYLE=default&FORMAT=image/jpeg&TILEMATRIXSET=${encodeURIComponent(S.s2Tms || 'PopularWebMercator256')}&TILEMATRIX=${z}&TILEROW=${y}&TILECOL=${x}&TIME=${fr}/${to}&MAXCC=${S.s2Cc || 30}`;
}
function copernicusLink(la, lo, z) {
  const [fr, to] = s2Range();
  return `https://browser.dataspace.copernicus.eu/?zoom=${Math.max(8, Math.min(18, Math.round(z || 14)))}&lat=${la.toFixed(5)}&lng=${lo.toFixed(5)}&datasetId=S2_L2A_CDAS&fromTime=${fr}T00:00:00.000Z&toTime=${to}T23:59:59.999Z`;
}
function s2Card() {
  return `<div class="card"><h2>Sentinel-2 · güncel uydu</h2>
    <div class="hint" style="margin:0 0 .5rem">Avrupa Uzay Ajansı uydusu. Aynı yeri birkaç günde bir çeker; yeni yol, yerleşim, sel ve yangın gibi büyük değişiklikleri gösterir. Çözünürlük 10 m: direk ve trafo seçilmez.</div>
    ${S.s2Id ? `<div class="row" style="margin-bottom:.5rem"><select id="s2Days">${[[7, 'Son 7 gün'], [30, 'Son 30 gün'], [90, 'Son 3 ay']].map(([v, n]) => `<option value="${v}" ${+(S.s2Days || 30) === v ? 'selected' : ''}>${n}</option>`).join('')}</select><select id="s2Cc">${[[10, 'Bulut ≤ %10'], [30, 'Bulut ≤ %30'], [100, 'Bulutlu da olsun']].map(([v, n]) => `<option value="${v}" ${+(S.s2Cc || 30) === v ? 'selected' : ''}>${n}</option>`).join('')}</select></div>` : ''}
    <div class="row"><button class="btn soft sm" id="s2Br" style="white-space:nowrap">🛰 Copernicus'ta aç</button><button class="btn ghost sm" id="s2Set">${S.s2Id ? 'Kimlik ayarı' : 'Uygulamada göster…'}</button></div></div>`;
}
function bindS2Card(b, center, done) {
  const br = b.querySelector('#s2Br'); if (br) br.onclick = () => { const [la, lo, z] = center(); closeSheet(); openExt(copernicusLink(la, lo, Math.max(13, z))); };
  const st = b.querySelector('#s2Set'); if (st) st.onclick = () => s2Setup();
  const d = b.querySelector('#s2Days'), c = b.querySelector('#s2Cc');
  if (d) d.onchange = () => { S.s2Days = +d.value; saveS(); if (S.layer === 's2') done(); };
  if (c) c.onchange = () => { S.s2Cc = +c.value; saveS(); if (S.layer === 's2') done(); };
}
function s2Setup() {
  openSheet('Sentinel-2 uygulamada', `<div class="card"><div class="hint" style="margin-top:0">Görüntüler Avrupa Uzay Ajansı'nın Copernicus servisinden gelir. Veri ücretsizdir; servisin kullanıcıyı tanıması için <b>bir kez</b> ücretsiz hesap ve kimlik gerekir (5 dakika):</div>
    <ol style="margin:.4rem 0 .6rem 1.1rem;padding:0;line-height:1.5;font-size:.9rem">
      <li><a href="#" data-u="https://dataspace.copernicus.eu">dataspace.copernicus.eu</a> adresinde ücretsiz hesap aç.</li>
      <li><a href="#" data-u="https://shapps.dataspace.copernicus.eu/dashboard/">Sentinel Hub Dashboard</a>'a aynı hesapla gir → <b>Configuration Utility</b> → <b>New configuration</b> → Sentinel-2 L2A şablonlarından birini seç → kaydet.</li>
      <li>Açılan yapılandırmanın <b>ID</b> değerini kopyala, aşağıya yapıştır.</li>
    </ol>
    <label class="lbl">Yapılandırma kimliği (ID)</label><input id="s2Id" value="${esc(S.s2Id || '')}" placeholder="ör. 1a2b3c4d-…" autocomplete="off">
    <label class="lbl">Katman adı (boş bırakırsan kendisi bulur)</label><input id="s2Ly" value="${esc(S.s2Layer || '')}" placeholder="TRUE_COLOR">
    <div class="hint" id="s2Msg"></div>
    <div class="row" style="margin-top:.6rem"><button class="btn ghost sm" id="s2Del">Kaldır</button><button class="btn sm" id="s2Ok">Dene ve kaydet</button></div></div>
    <div class="hint">Kimlik yalnızca bu telefonda tutulur, yedeğe girmez. Ücretsiz hesabın aylık bir kullanım kotası vardır; kota dolarsa görüntü gelmez, ay başında yenilenir.</div>`, b => {
    b.querySelectorAll('[data-u]').forEach(a => a.onclick = e => { e.preventDefault(); openExt(a.dataset.u); });
    b.querySelector('#s2Del').onclick = () => { S.s2Id = ''; if (S.layer === 's2') S.layer = 'sat'; saveS(); MAP.render && MAP.render(); toast('Sentinel-2 kimliği kaldırıldı'); closeSheet(); };
    b.querySelector('#s2Ok').onclick = async () => {
      const id = b.querySelector('#s2Id').value.trim(), msg = b.querySelector('#s2Msg'); let ly = b.querySelector('#s2Ly').value.trim();
      if (!/^[0-9a-f-]{20,}$/i.test(id)) { msg.innerHTML = '<span class="err">Kimlik 36 karakterlik, tireli bir kod olmalı (ör. 1a2b3c4d-5e6f-…).</span>'; return; }
      const old = [S.s2Id, S.s2Layer, S.s2Tms];
      msg.innerHTML = '<span class="spin"></span> Servis okunuyor…';
      let tms = 'PopularWebMercator256';
      try {
        const r = await fetch(`https://sh.dataspace.copernicus.eu/ogc/wmts/${encodeURIComponent(id)}?SERVICE=WMTS&REQUEST=GetCapabilities`);
        if (r.ok) {
          const x = new DOMParser().parseFromString(await r.text(), 'application/xml'), idOf = e => { const i = [...e.children].find(c => c.localName === 'Identifier'); return i ? i.textContent.trim() : ''; };
          const Ls = [...x.getElementsByTagNameNS('*', 'Layer')].map(idOf).filter(Boolean);
          const T = [...x.getElementsByTagNameNS('*', 'TileMatrixSet')].filter(e => [...e.children].some(c => c.localName === 'TileMatrix')).map(idOf).filter(Boolean);
          tms = T.find(t => /WebMercator256/i.test(t)) || T.find(t => /GoogleMaps|3857|WebMercator/i.test(t)) || tms;
          if (Ls.length && !Ls.includes(ly)) ly = Ls.find(l => /^TRUE[_-]?COLOU?R$/i.test(l)) || Ls.find(l => /TRUE|RGB|NATURAL/i.test(l)) || Ls[0];
        }
      } catch { }
      S.s2Id = id; S.s2Layer = ly || 'TRUE_COLOR'; S.s2Tms = tms;
      const c = me ? [me.lat, me.lon] : [39.7767, 30.5206], z = 12, n = 2 ** z;
      const tx = Math.floor((c[1] + 180) / 360 * n), sn = Math.sin(c[0] * Math.PI / 180), ty = Math.floor((0.5 - Math.log((1 + sn) / (1 - sn)) / (4 * Math.PI)) * n);
      msg.innerHTML = '<span class="spin"></span> Deneniyor…';
      const im = new Image(); let done = false;
      const fin = ok => { if (done) return; done = true;
        if (ok) { saveS(); S.layer = 's2'; saveS(); toast('Sentinel-2 hazır'); closeSheet(); go('harita'); MAP.render && MAP.render(); }
        else { [S.s2Id, S.s2Layer, S.s2Tms] = old; msg.innerHTML = '<span class="err">Görüntü alınamadı. Kimliği ve katman adını kontrol et; internet açık mı?</span>'; } };
      msg.innerHTML = `<span class="spin"></span> Deneniyor… (katman: ${esc(S.s2Layer)})`;
      im.onload = () => fin(im.naturalWidth > 0); im.onerror = () => fin(false); setTimeout(() => fin(false), 20000);
      im.src = s2TileUrl(z, tx, ty);
    };
  });
}


/* ---------- HGM ortofoto (Harita Genel Müdürlüğü, HGM Atlas) ----------
   Karo servisi HGM protokolüyle verilen API anahtarı ister (S.hgmKey, yedeğe girmez).
   Anahtarsız kullanılmaz. Karolar çevrimdışı önbelleğe alınmaz. */
function hgmSetup() {
  openSheet('HGM ortofoto', `<div class="card"><div class="hint" style="margin-top:0">Harita Genel Müdürlüğü'nün hava fotoğraflarından üretilen ortofotolar. Direk ve trafo ölçeğinde detay verir; HGM paftaları dönem dönem günceller.</div>
    <div class="hint">Servis, HGM ile yapılan <b>kurum protokolü</b> kapsamında verilen <b>API anahtarıyla</b> çalışır. Anahtarı OEDAŞ CBS birimi ya da bilgi işlemden iste; şirketin Netcad gibi programlarda kullandığı HGM anahtarı olabilir.</div>
    <label class="lbl">HGM API anahtarı</label><input id="hgmKey" value="${esc(S.hgmKey || '')}" placeholder="Anahtarı buraya yapıştır" autocomplete="off">
    <div class="hint" id="hgmMsg"></div>
    <div class="row" style="margin-top:.6rem"><button class="btn ghost sm" id="hgmDel">Kaldır</button><button class="btn sm" id="hgmOk">Dene ve kaydet</button></div></div>
    <div class="hint">Anahtar yalnızca bu telefonda tutulur, yedeğe ve ekip paketine girmez. Başkalarıyla paylaşma.</div>
    <div class="card"><h2>Anahtar yoksa</h2><div class="hint" style="margin:0 0 .5rem">Aynı ortofotoları HGM Atlas sitesinde ya da HGM Mobil uygulamasında anahtarsız görebilirsin. Bulunduğun yerin koordinatı kopyalanır, oradaki arama kutusuna yapıştırırsın.</div><button class="btn soft sm" id="hgmOpen">🗺 HGM Atlas'ta aç</button></div>`, b => {
    b.querySelector('#hgmOpen').onclick = () => { const c = me ? [me.lat, me.lon] : (window.MAP && MAP.view ? [MAP.view().lat, MAP.view().lon] : [39.7767, 30.5206]); closeSheet(); openHgm(c[0], c[1]); };
    b.querySelector('#hgmDel').onclick = () => { S.hgmKey = ''; if (S.layer === 'hgm') S.layer = 'sat'; saveS(); MAP.render && MAP.render(); toast('HGM anahtarı kaldırıldı'); closeSheet(); };
    b.querySelector('#hgmOk').onclick = () => {
      const key = b.querySelector('#hgmKey').value.trim(), msg = b.querySelector('#hgmMsg');
      if (key.length < 8) { msg.innerHTML = '<span class="err">Anahtar çok kısa görünüyor.</span>'; return; }
      const c = me ? [me.lat, me.lon] : [39.7767, 30.5206], z = 15, n = 2 ** z;
      const tx = Math.floor((c[1] + 180) / 360 * n), sn = Math.sin(c[0] * Math.PI / 180), ty = Math.floor((0.5 - Math.log((1 + sn) / (1 - sn)) / (4 * Math.PI)) * n);
      msg.innerHTML = '<span class="spin"></span> Deneniyor…';
      const im = new Image(); let done = false;
      const fin = ok => { if (done) return; done = true;
        if (ok) { S.hgmKey = key; S.layer = 'hgm'; saveS(); toast('HGM ortofoto hazır'); closeSheet(); go('harita'); MAP.render && MAP.render(); }
        else msg.innerHTML = '<span class="err">Görüntü alınamadı. Anahtarı ve internet bağlantısını kontrol et. Anahtar belirli adreslere tanımlıysa HGM\'den mobil kullanım için izin istenmesi gerekebilir.</span>'; };
      im.onload = () => fin(im.naturalWidth > 0); im.onerror = () => fin(false); setTimeout(() => fin(false), 20000);
      im.src = `https://atlas.harita.gov.tr/webservis/ortofoto/${z}/${tx}/${ty}.png?apikey=${encodeURIComponent(key)}`;
    };
  });
}
