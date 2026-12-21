/* ================= 4.16 ================= */
/* Sade arayüz: Araçlar sekmesinin alt sayfaları, Noktalar süzgeci ve işlem menüsü.
   İşlevler silinmedi; seyrek kullanılanlar bir dokunuş arkaya alındı. */

/* ---------- Araçlar alt sayfaları (data-pg) ---------- */
var PG = '';
const PG_T = { ayarlar: 'Ayarlar', cevir: 'Koordinat çevir', mesafe: 'Mesafe ve yön', gorunum: 'Görünüm', bicim: 'Koordinat biçimleri', davranis: 'Ad ve davranış', senkron: 'Ekip senkronu', yedek: 'Yedek', guncel: 'Güncelleme', hakkinda: 'Hakkında' };
const PG_UP = { ayarlar: '', cevir: '', mesafe: '' }; // diğerlerinin üstü: ayarlar
function pgShow(p) {
  PG = p;
  $$('#v-araclar [data-pg]').forEach(e => e.hidden = e.dataset.pg !== p);
  if (curView === 'araclar') { $('#title').textContent = p ? PG_T[p] : TITLES.araclar; $('#main').scrollTop = 0; }
  $('#backBtn').hidden = !(p || curView === 'ara');
  $('#findBtn').hidden = curView === 'ara' || !!p;
}
function pgBack() {
  if (curView !== 'araclar' || !PG) return false;
  pgShow(PG in PG_UP ? PG_UP[PG] : 'ayarlar'); return true;
}

/* ---------- Noktalar: süzgeç çubuğu ve işlem menüsü ---------- */
function ptBar(isS) {
  const has = isS && saved.length, F = $('#ptFilt'), on = [];
  $('#ptFb').style.display = has ? '' : 'none';
  if (!has) F.hidden = true;
  if (has) {
    if (ptStat) on.push(['s', ({ open: 'Açık arızalar', bildirildi: 'Bildirildi', ekip: 'Ekipte', onarildi: 'Onarıldı', week: 'Bu hafta onarılan', none: 'Durumu yok' })[ptStat] || ptStat]);
    if (ptType) on.push(['t', (TYPES[ptType] || TYPES.diger).n]);
    if (ptProj) on.push(['p', ptProj]);
  }
  $('#ptFb').classList.toggle('on', !F.hidden || on.length > 0);
  // Süzgeç kapalıyken de neyin süzüldüğü görünür; dokununca kalkar
  const B = $('#ptOn'); B.style.display = on.length && F.hidden ? '' : 'none';
  B.innerHTML = on.map(([k, n]) => `<button data-x="${k}">${esc(n)} <span aria-hidden="true">✕</span></button>`).join('');
  B.querySelectorAll('[data-x]').forEach(b => b.onclick = () => { const k = b.dataset.x; if (k === 's') ptStat = ''; else if (k === 't') ptType = ''; else ptProj = ''; renderPts(); });
}
function ptMenu() {
  const L = [];
  if (ptMode === 'saved') {
    if (saved.length) L.push(['selBtn', 'Seç', 'Birden çok noktaya durum, proje, rota'], ['repBtn', 'Fotoğraflı rapor', 'PDF'], ['expCsv', 'Excel', 'CSV'], ['expKml', 'Google Earth', 'KML'], ['expGpx', 'GPX', '']);
    L.push(['packBtn', 'Ekip paketi', '']);
  }
  L.push(['impBtn', 'İçe aktar', 'KML, GPX, CSV, GeoJSON']);
  if (ptMode === 'hist' && hist.length) L.push(['clrHist', 'Geçmişi temizle', '']);
  openSheet('İşlemler', `<div class="rows">${L.map(([id, n, d]) => `<button data-c="${id}">${n}<small>${d}</small><i>›</i></button>`).join('')}</div>`,
    b => b.querySelectorAll('[data-c]').forEach(x => x.onclick = () => { closeSheet(); $('#' + x.dataset.c).click(); }));
}

function sadeInit() {
  $('#backBtn').onclick = () => { if (!pgBack()) go('konum'); };
  $('#findBtn').onclick = () => { go('ara'); $('#q').focus(); };
  $('#ptFb').onclick = () => { $('#ptFilt').hidden = !$('#ptFilt').hidden; renderPts(); };
  $('#ptMore').onclick = ptMenu;
  $('#toolDist').onclick = () => pgShow('mesafe');
  $('#toolBulk').onclick = () => pgShow('cevir');
  $('#toolSet').onclick = () => pgShow('ayarlar');
  $$('#v-araclar [data-go]').forEach(b => b.onclick = () => b.dataset.go === 'depo' ? storageSheet() : pgShow(b.dataset.go));
  pgShow('');
}
