/* OEDAŞ Pusula — 99-baslangic (tools/bol.py ile index.html'den ayrıldı) */
/* ---------- Başlangıç ---------- */
$('#hLogo').innerHTML = EMBLEM;
$('#bcSrc').innerHTML = Object.entries(BC_SRC).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
$('#bcDst').innerHTML = Object.entries(BC_DST).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
$('#bcSrc').onchange = $('#bcDst').onchange = bcRender; $('#bcGo').onclick = bcRun; bcRender();
ovlLoadAll();
try { if (AND && AND.tilesAuto) AND.tilesAuto(S.tileAuto !== false); } catch { }
$('#toolStats').onclick = () => statsSheet();
$('#toolDay').onclick = () => daySheet();
$('#toolRoute').onclick = () => routeSheet();
$('#toolOffline').onclick = () => offlineSheet();
$('#toolPack').onclick = () => packSheet();
$('#toolGeoPhoto').onclick = () => geoPhotoTool();
$('#toolScan').onclick = () => scanTool();
$('#toolWa').onclick = () => quickShare(true);
$('#packBtn').onclick = () => packSheet();
$('#selBtn').onclick = () => selToggle(!selMode);
$('#toolParcel').onclick = () => parcelSheet();
$('#toolOedas').onclick = $('#oedasBtn').onclick = () => oedasSheet();
$('#toolStore').onclick = () => storageSheet();
$('#qBakim').onclick = () => bakimSheet();
$('#toolCbs').onclick = () => cbsSheet();
cbsLoad();
$('#updBtn').onclick = () => updCheck(true);
updInfo();
if (S.mapEngine !== 'osm' || S.layer === 'carto') { S.mapEngine = 'osm'; if (S.layer === 'carto') S.layer = 'osm'; saveS(); }
setTimeout(() => updCheck(false), 9000);
renderToday();
$('#aboutCard').innerHTML = aboutHTML();
$('#aboutBtn').onclick = aboutSheet;
applyTheme();
if (AND) setTimeout(checkClip, 600); else checkClip();
window.addEventListener('resize', () => { if (curView === 'harita') MAP.resize(); });
// Dışarıdan link/metin ile açılırsa (Android paylaşımı)
window.openShared = t => { const f = () => { go('ara'); doSearch(t); }; if (splashDone) f(); else afterSplash.push(f); };
