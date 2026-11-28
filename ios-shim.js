/* OEDAŞ — iPhone / web uyumluluk katmanı
   Uygulama Android'de window.Android köprüsüyle çalışır. Web sürümünde (iPhone Safari → Ana Ekrana Ekle)
   bu dosya, js/00-giris.js'ten ÖNCE yüklenir ve köprünün tarayıcıda karşılığı olan kısmını kurar.
   Bilerek YOK (uygulama bunları zaten "yoksa" diye denetler): ekran kapalıyken tur/iz (svc*),
   çevrimdışı harita indirme (tiles*), barkod (scanCode), otomatik yedek (saveBackup), takeFile,
   konum hizmeti açtırma (locEnabled/askLocation), galeriden GPS'li fotoğraf (pickGeoPhoto). */
(function () {
  if (window.Android) return;                       // gerçek Android uygulaması: dokunma
  window.OEDAS_WEB = true;

  const say = t => { try { if (typeof toast === 'function') toast(t); } catch (e) { } };

  // Paylaşım menüsü (iPhone 15+); olmazsa indirme bağlantısı
  function download(blob, name) {
    const a = document.createElement('a'), u = URL.createObjectURL(blob);
    a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 8000);
  }
  async function shareOrSave(name, blob) {
    try {
      const f = new File([blob], name, { type: blob.type || 'application/octet-stream' });
      if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f] }); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    download(blob, name);
  }
  function b64Blob(b64, name) {
    const ext = (name.split('.').pop() || '').toLowerCase();
    const mime = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }[ext] || 'application/octet-stream';
    const bin = atob(b64), u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return new Blob([u], { type: mime });
  }
  // geo: bağlantıları iPhone'da Apple Haritalar'a gider
  function fixUrl(url) {
    const m = /^geo:(-?[\d.]+),(-?[\d.]+)/i.exec(url || '');
    return m ? `https://maps.apple.com/?ll=${m[1]},${m[2]}&q=${m[1]},${m[2]}` : url;
  }
  function openUrl(url) {
    url = fixUrl(url);
    // Ana ekrandan açılan uygulamada sayfayı terk etmemek için yeni pencere/bağlantı
    const w = window.open(url, '_blank', 'noopener');
    if (!w) { const a = document.createElement('a'); a.href = url; a.target = '_blank'; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove(); }
  }
  let wake = null, wantWake = false;

  window.Android = {
    copy(t) {
      const done = () => say('Kopyalandı');
      const fb = () => { const a = document.createElement('textarea'); a.value = t; a.setAttribute('readonly', ''); a.style.position = 'fixed'; a.style.opacity = '0'; document.body.appendChild(a); a.select(); a.setSelectionRange(0, t.length); try { document.execCommand('copy'); done(); } catch (e) { say('Kopyalanamadı'); } a.remove(); };
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(t).then(done, fb); else fb();
    },
    // iPhone panoyu her okumada izin sorar; uygulama açılışta panoya bakmasın
    readClip() { return ''; },
    open: openUrl,
    whatsapp(text) { openUrl('https://wa.me/?text=' + encodeURIComponent(text)); },
    share(text) {
      if (navigator.share) navigator.share({ text }).catch(e => { if (e.name !== 'AbortError') window.Android.copy(text); });
      else window.Android.copy(text);
    },
    saveFile(name, mime, content) { shareOrSave(name, new Blob([content], { type: mime || 'text/plain' })); },
    sharePhoto(name, b64) { shareOrSave(name, b64Blob(b64, name)); },
    savePhoto(name, b64) { shareOrSave(name, b64Blob(b64, name)); },
    // Rapor: yazdır penceresi (iPhone'da "PDF olarak kaydet" buradan)
    printHtml(name, html) {
      const f = document.createElement('iframe');
      f.style.cssText = 'position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0';
      document.body.appendChild(f);
      const d = f.contentWindow.document; d.open(); d.write(html.replace(/<title>[^<]*<\/title>/i, '').replace(/<head>/i, `<head><title>${String(name).replace(/[<>&]/g, '')}</title>`)); d.close();
      setTimeout(() => { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) { shareOrSave(name + '.html', new Blob([html], { type: 'text/html' })); } setTimeout(() => f.remove(), 60000); }, 500);
    },
    keepAwake(on) {
      wantWake = !!on;
      try {
        if (on && 'wakeLock' in navigator && !wake) navigator.wakeLock.request('screen').then(l => { wake = l; l.addEventListener('release', () => { wake = null; }); }).catch(() => { });
        if (!on && wake) { wake.release(); wake = null; }
      } catch (e) { }
    },
    isNight() { try { return matchMedia('(prefers-color-scheme: dark)').matches; } catch (e) { return false; } },
    setBar(color) { try { document.querySelectorAll('meta[name="theme-color"]').forEach(m => m.setAttribute('content', color)); } catch (e) { } },
    vibrate(ms) { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) { } }
  };
  // Ekran kilidi uygulama öne gelince yeniden alınır
  document.addEventListener('visibilitychange', () => { if (!document.hidden && wake === null && wantWake) window.Android.keepAwake(true); });

  // Çevrimdışı açılış için uygulama dosyalarını saklayan hizmet
  if ('serviceWorker' in navigator && window.isSecureContext) {
    window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => { }); });
  }
})();
