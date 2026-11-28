/* Koordinat hesapları — tamamen çevrimdışı */
const GEO = (() => {
  const D2R = Math.PI / 180, R2D = 180 / Math.PI;
  const ELL = {
    WGS84: { a: 6378137, f: 1 / 298.257223563 },
    GRS80: { a: 6378137, f: 1 / 298.257222101 },
    INT24: { a: 6378388, f: 1 / 297 } // ED50 (Hayford 1924)
  };

  // Transverse Mercator ileri dönüşüm
  function tmFwd(lat, lon, lon0, k0, FE, FN, E) {
    const a = E.a, f = E.f, e2 = f * (2 - f), ep2 = e2 / (1 - e2);
    const phi = lat * D2R, lam = lon * D2R, l0 = lon0 * D2R;
    const N = a / Math.sqrt(1 - e2 * Math.sin(phi) ** 2);
    const T = Math.tan(phi) ** 2, C = ep2 * Math.cos(phi) ** 2, A = Math.cos(phi) * (lam - l0);
    const M = a * ((1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256) * phi
      - (3 * e2 / 8 + 3 * e2 ** 2 / 32 + 45 * e2 ** 3 / 1024) * Math.sin(2 * phi)
      + (15 * e2 ** 2 / 256 + 45 * e2 ** 3 / 1024) * Math.sin(4 * phi)
      - (35 * e2 ** 3 / 3072) * Math.sin(6 * phi));
    const x = FE + k0 * N * (A + (1 - T + C) * A ** 3 / 6 + (5 - 18 * T + T * T + 72 * C - 58 * ep2) * A ** 5 / 120);
    const y = FN + k0 * (M + N * Math.tan(phi) * (A * A / 2 + (5 - T + 9 * C + 4 * C * C) * A ** 4 / 24
      + (61 - 58 * T + T * T + 600 * C - 330 * ep2) * A ** 6 / 720));
    return [x, y];
  }
  // Transverse Mercator ters dönüşüm
  function tmInv(x, y, lon0, k0, FE, FN, E) {
    const a = E.a, f = E.f, e2 = f * (2 - f), ep2 = e2 / (1 - e2);
    const e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2));
    const M = (y - FN) / k0;
    const mu = M / (a * (1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256));
    const p1 = mu + (3 * e1 / 2 - 27 * e1 ** 3 / 32) * Math.sin(2 * mu) + (21 * e1 ** 2 / 16 - 55 * e1 ** 4 / 32) * Math.sin(4 * mu)
      + (151 * e1 ** 3 / 96) * Math.sin(6 * mu) + (1097 * e1 ** 4 / 512) * Math.sin(8 * mu);
    const N1 = a / Math.sqrt(1 - e2 * Math.sin(p1) ** 2), T1 = Math.tan(p1) ** 2, C1 = ep2 * Math.cos(p1) ** 2;
    const R1 = a * (1 - e2) / (1 - e2 * Math.sin(p1) ** 2) ** 1.5, Dd = (x - FE) / (N1 * k0);
    const lat = p1 - (N1 * Math.tan(p1) / R1) * (Dd * Dd / 2 - (5 + 3 * T1 + 10 * C1 - 4 * C1 * C1 - 9 * ep2) * Dd ** 4 / 24
      + (61 + 90 * T1 + 298 * C1 + 45 * T1 * T1 - 252 * ep2 - 3 * C1 * C1) * Dd ** 6 / 720);
    const lon = lon0 * D2R + (Dd - (1 + 2 * T1 + C1) * Dd ** 3 / 6 + (5 - 2 * C1 + 28 * T1 - 3 * C1 * C1 + 8 * ep2 + 24 * T1 * T1) * Dd ** 5 / 120) / Math.cos(p1);
    return [lat * R2D, lon * R2D];
  }

  // Datum kaydırma (3 parametreli Helmert, jeosentrik)
  function toXYZ(lat, lon, h, E) {
    const e2 = E.f * (2 - E.f), p = lat * D2R, l = lon * D2R, N = E.a / Math.sqrt(1 - e2 * Math.sin(p) ** 2);
    return [(N + h) * Math.cos(p) * Math.cos(l), (N + h) * Math.cos(p) * Math.sin(l), (N * (1 - e2) + h) * Math.sin(p)];
  }
  function fromXYZ(X, Y, Z, E) {
    const a = E.a, e2 = E.f * (2 - E.f), lon = Math.atan2(Y, X), p = Math.hypot(X, Y);
    let lat = Math.atan2(Z, p * (1 - e2)), h = 0;
    for (let i = 0; i < 6; i++) {
      const N = a / Math.sqrt(1 - e2 * Math.sin(lat) ** 2);
      h = p / Math.cos(lat) - N;
      lat = Math.atan2(Z, p * (1 - e2 * N / (N + h)));
    }
    return [lat * R2D, lon * R2D];
  }
  // ED50 -> WGS84 için Türkiye'de yaygın kullanılan ortalama parametreler
  const ED50_SHIFT = [-87, -98, -121];
  function wgsToEd50(lat, lon) {
    const [X, Y, Z] = toXYZ(lat, lon, 0, ELL.WGS84);
    return fromXYZ(X - ED50_SHIFT[0], Y - ED50_SHIFT[1], Z - ED50_SHIFT[2], ELL.INT24);
  }
  function ed50ToWgs(lat, lon) {
    const [X, Y, Z] = toXYZ(lat, lon, 0, ELL.INT24);
    return fromXYZ(X + ED50_SHIFT[0], Y + ED50_SHIFT[1], Z + ED50_SHIFT[2], ELL.WGS84);
  }

  // UTM
  function utmZone(lat, lon) {
    let z = Math.floor((lon + 180) / 6) + 1;
    if (lat >= 56 && lat < 64 && lon >= 3 && lon < 12) z = 32;
    if (lat >= 72 && lat < 84) {
      if (lon >= 0 && lon < 9) z = 31; else if (lon >= 9 && lon < 21) z = 33;
      else if (lon >= 21 && lon < 33) z = 35; else if (lon >= 33 && lon < 42) z = 37;
    }
    return z;
  }
  function utm(lat, lon, E = ELL.WGS84) {
    const zone = utmZone(lat, lon), [x, y] = tmFwd(lat, lon, (zone - 1) * 6 - 180 + 3, 0.9996, 500000, lat < 0 ? 10000000 : 0, E);
    return { zone, hemi: lat >= 0 ? 'N' : 'S', e: x, n: y };
  }
  function utmInv(zone, hemi, e, n) {
    return tmInv(e, n, (zone - 1) * 6 - 180 + 3, 0.9996, 500000, hemi === 'S' ? 10000000 : 0, ELL.WGS84);
  }
  // Türkiye 3 derecelik TM (DOM 27,30,...,45)
  function tm3(lat, lon, E) {
    const cm = Math.round(lon / 3) * 3, [x, y] = tmFwd(lat, lon, cm, 1, 500000, 0, E);
    return { cm, e: x, n: y };
  }

  // MGRS
  const BANDS = 'CDEFGHJKLMNPQRSTUVWXX';
  function mgrs(lat, lon) {
    if (lat < -80 || lat > 84) return '—';
    const u = utm(lat, lon), band = BANDS[Math.floor((lat + 80) / 8)];
    const set = (u.zone - 1) % 6;
    const colLetters = ['ABCDEFGH', 'JKLMNPQR', 'STUVWXYZ'][set % 3];
    const rowLetters = 'ABCDEFGHJKLMNPQRSTUV';
    const col = colLetters[Math.floor(u.e / 100000) - 1];
    let rowIdx = Math.floor(u.n / 100000) % 20;
    if (set % 2 === 1) rowIdx = (rowIdx + 5) % 20;
    const row = rowLetters[rowIdx];
    const e5 = String(Math.floor(u.e % 100000)).padStart(5, '0'), n5 = String(Math.floor(u.n % 100000)).padStart(5, '0');
    return `${u.zone}${band} ${col}${row} ${e5} ${n5}`;
  }

  // Open Location Code (Plus Code)
  const OLC = '23456789CFGHJMPQRVWX';
  function plusCode(lat, lon) {
    lat = Math.min(90, Math.max(-90, lat));
    if (lat === 90) lat = 90 - 1e-10;
    lon = ((lon + 180) % 360 + 360) % 360 - 180;
    let la = Math.round((lat + 90) * 8000 * 5 * 1e6) / 1e6, lo = Math.round((lon + 180) * 8000 * 4 * 1e6) / 1e6; la = Math.floor(la); lo = Math.floor(lo);
    // 10 hane + 1 grid hanesi
    let gr = '';
    { const r = la % 5, c = lo % 4; gr = OLC[r * 4 + c]; la = Math.floor(la / 5); lo = Math.floor(lo / 4); }
    let code = '';
    for (let i = 0; i < 5; i++) {
      code = OLC[lo % 20] + code; code = OLC[la % 20] + code;
      la = Math.floor(la / 20); lo = Math.floor(lo / 20);
    }
    return code.slice(0, 8) + '+' + code.slice(8) + gr;
  }

  // Biçimlendirme
  function dms(v, pos, neg) {
    const h = v >= 0 ? pos : neg; v = Math.abs(v);
    let d = Math.floor(v), m = Math.floor((v - d) * 60), s = (v - d - m / 60) * 3600;
    s = Math.round(s * 10) / 10;
    if (s >= 60) { s = 0; m++; } if (m >= 60) { m = 0; d++; }
    return `${d}°${String(m).padStart(2, '0')}'${s.toFixed(1).padStart(4, '0')}"${h}`;
  }
  function ddm(v, pos, neg) {
    const h = v >= 0 ? pos : neg; v = Math.abs(v);
    let d = Math.floor(v), m = (v - d) * 60;
    if (m.toFixed(4) === '60.0000') { d++; m = 0; }
    return `${d}°${m.toFixed(4).padStart(7, '0')}'${h}`;
  }
  const r0 = x => Math.round(x).toLocaleString('tr-TR').replace(/\./g, ' ').replace(/ /g, '');

  function formats(lat, lon) {
    const u = utm(lat, lon);
    const t3 = tm3(lat, lon, ELL.GRS80);
    const [elat, elon] = wgsToEd50(lat, lon);
    const eu = utm(elat, elon, ELL.INT24), et = tm3(elat, elon, ELL.INT24);
    return [
      { id: 'dec', name: 'Ondalık (WGS84)', v: `${lat.toFixed(6)}, ${lon.toFixed(6)}` },
      { id: 'dms', name: 'Derece-Dakika-Saniye', v: `${dms(lat, 'N', 'S')} ${dms(lon, 'E', 'W')}` },
      { id: 'ddm', name: 'Derece-Ondalık Dakika', v: `${ddm(lat, 'N', 'S')} ${ddm(lon, 'E', 'W')}` },
      { id: 'utm', name: 'UTM (WGS84)', v: `${u.zone}${u.hemi} ${r0(u.e)} ${r0(u.n)}` },
      { id: 'mgrs', name: 'MGRS', v: mgrs(lat, lon) },
      { id: 'plus', name: 'Plus Code', v: plusCode(lat, lon) },
      { id: 'itrf', name: `ITRF96 TM3 (DOM ${t3.cm}°)`, v: `Y ${r0(t3.e)}  X ${r0(t3.n)}` },
      { id: 'ed50tm3', name: `ED50 TM3 (DOM ${et.cm}°) ≈`, v: `Y ${r0(et.e)}  X ${r0(et.n)}` },
      { id: 'ed50utm', name: 'ED50 UTM ≈', v: `${eu.zone}${eu.hemi} ${r0(eu.e)} ${r0(eu.n)}` }
    ];
  }

  // Mesafe ve yön
  function distance(a, b) {
    const R = 6371008.8, p1 = a[0] * D2R, p2 = b[0] * D2R, dp = p2 - p1, dl = (b[1] - a[1]) * D2R;
    const h = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  function bearing(a, b) {
    const p1 = a[0] * D2R, p2 = b[0] * D2R, dl = (b[1] - a[1]) * D2R;
    const y = Math.sin(dl) * Math.cos(p2), x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
    return (Math.atan2(y, x) * R2D + 360) % 360;
  }
  const DIRS = ['K', 'KKD', 'KD', 'DKD', 'D', 'DGD', 'GD', 'GGD', 'G', 'GGB', 'GB', 'BGB', 'B', 'BKB', 'KB', 'KKB'];
  const dirName = deg => DIRS[Math.round(deg / 22.5) % 16];
  const DIRL = { K: 'Kuzey', KD: 'Kuzeydoğu', D: 'Doğu', GD: 'Güneydoğu', G: 'Güney', GB: 'Güneybatı', B: 'Batı', KB: 'Kuzeybatı' };
  const dirLong = deg => DIRL[['K', 'KD', 'D', 'GD', 'G', 'GB', 'B', 'KB'][Math.round(deg / 45) % 8]];
  function fmtDist(m) {
    if (m < 1000) return `${Math.round(m)} m`;
    if (m < 100000) return `${(m / 1000).toFixed(2).replace('.', ',')} km`;
    return `${Math.round(m / 1000).toLocaleString('tr-TR')} km`;
  }

  // Serbest metinden koordinat ayrıştırma
  function parse(str) {
    if (!str) return null;
    let s = String(str).trim();
    if (s.length > 2000) return null;
    let m;
    // Google/Apple/OSM linkleri
    m = s.match(/[?&](?:q|query|ll|destination|daddr|center)=(-?\d+(?:\.\d+)?)(?:,|%2C)\s*(-?\d+(?:\.\d+)?)/i)
      || s.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/)
      || s.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/)
      || s.match(/mlat=(-?\d+\.\d+)&mlon=(-?\d+\.\d+)/)
      || s.match(/#map=\d+\/(-?\d+\.\d+)\/(-?\d+\.\d+)/)
      || s.match(/^geo:(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/i);
    if (m) return ok(+m[1], +m[2]);
    // Türkiye 3° TM (ITRF96 / ED50): "ITRF DOM 30 Y 414058 X 4541987", "TM3 30 414058 4541987", "ED50 DOM30 ..."
    m = s.match(/(?:itrf\s*96|itrf|tm3|tm\s*3|dom|d\.o\.m|ed\s*50)[^\d]{0,20}?(27|30|33|36|39|42|45)\b[^\d]{0,12}?(\d{6,7}(?:[.,]\d+)?)[^\d]{1,12}?(\d{6,7}(?:[.,]\d+)?)/i);
    if (m) {
      const cm = +m[1]; let a = +m[2].replace(',', '.'), b = +m[3].replace(',', '.');
      if (a > 1000000 && b < 1000000) [a, b] = [b, a];
      if (a > 100000 && a < 900000 && b > 3500000 && b < 4800000) {
        const ed = /ed\s*50/i.test(s);
        let r = tmInv(a, b, cm, 1, 500000, 0, ed ? ELL.INT24 : ELL.GRS80);
        if (ed) r = ed50ToWgs(r[0], r[1]);
        return ok(r[0], r[1]);
      }
    }
    // UTM: "35N 666371 4541552" / "35T 666371 4541552"
    m = s.match(/^\s*(\d{1,2})\s*([C-HJ-NP-X])\s+(\d{5,7}(?:[.,]\d+)?)\s*[mE]?\s*[,;\s]\s*(\d{6,8}(?:[.,]\d+)?)\s*[mN]?\s*$/i);
    if (m) {
      const z = +m[1], b = m[2].toUpperCase(), hemi = (b === 'N' || b >= 'N') ? 'N' : 'S';
      const r = utmInv(z, hemi, +m[3].replace(',', '.'), +m[4].replace(',', '.'));
      return ok(r[0], r[1]);
    }
    // DMS / DDM
    const re = /([NSEWKGDB])?\s*(-?\d+(?:[.,]\d+)?)\s*[°º˚d]\s*(?:(\d+(?:[.,]\d+)?)\s*['′’m]\s*)?(?:(\d+(?:[.,]\d+)?)\s*(?:["″”]|''|s)\s*)?([NSEWKGDB])?/gi;
    const parts = [...s.matchAll(re)].filter(p => p[0].trim());
    if (parts.length === 2) {
      const v = parts.map(p => {
        let x = Math.abs(+p[2].replace(',', '.')) + (+(p[3] || '0').replace(',', '.')) / 60 + (+(p[4] || '0').replace(',', '.')) / 3600;
        const h = (p[1] || p[5] || '').toUpperCase();
        if (p[2].startsWith('-') || h === 'S' || h === 'W' || h === 'G' || h === 'B') x = -x;
        return { x, lonHint: 'EWDB'.includes(h) && h !== '' };
      });
      return v[0].lonHint && !v[1].lonHint ? ok(v[1].x, v[0].x) : ok(v[0].x, v[1].x);
    }
    // Ondalık
    m = s.match(/^\s*\(?\s*(-?\d{1,3}\.\d+)\s*[,;\s]\s*(-?\d{1,3}\.\d+)\s*\)?\s*$/)
      || s.match(/^\s*(-?\d{1,3},\d+)\s*[;\s]\s*(-?\d{1,3},\d+)\s*$/)
      || s.match(/^\s*(-?\d{1,3}(?:\.\d+)?)\s*[,;]\s*(-?\d{1,3}(?:\.\d+)?)\s*$/)
      || s.match(/^\s*(-?\d{1,3}(?:\.\d+)?)\s+(-?\d{1,3}(?:\.\d+)?)\s*$/);
    if (m) return ok(+m[1].replace(',', '.'), +m[2].replace(',', '.'));
    return null;
    function ok(a, b) { return (isFinite(a) && isFinite(b) && Math.abs(a) <= 90 && Math.abs(b) <= 180) ? [a, b] : null; }
  }

  // Toplu dönüştürücü için açık dönüşümler
  function fromTM3(y, x, cm, datum) {
    let r = tmInv(y, x, cm, 1, 500000, 0, datum === 'ed50' ? ELL.INT24 : ELL.GRS80);
    if (datum === 'ed50') r = ed50ToWgs(r[0], r[1]);
    return r;
  }
  function fromUTM(zone, hemi, e, n, datum) {
    let r = tmInv(e, n, (zone - 1) * 6 - 180 + 3, 0.9996, 500000, hemi === 'S' ? 10000000 : 0, datum === 'ed50' ? ELL.INT24 : ELL.WGS84);
    if (datum === 'ed50') r = ed50ToWgs(r[0], r[1]);
    return r;
  }
  function toTM3(lat, lon, datum, cmForce) {
    let la = lat, lo = lon;
    if (datum === 'ed50') [la, lo] = wgsToEd50(lat, lon);
    const cm = cmForce || Math.round(lo / 3) * 3;
    const [x, y] = tmFwd(la, lo, cm, 1, 500000, 0, datum === 'ed50' ? ELL.INT24 : ELL.GRS80);
    return { cm, e: x, n: y };
  }
  function toUTM(lat, lon, datum, zoneForce) {
    let la = lat, lo = lon;
    if (datum === 'ed50') [la, lo] = wgsToEd50(lat, lon);
    const zone = zoneForce || utmZone(la, lo);
    const [x, y] = tmFwd(la, lo, (zone - 1) * 6 - 180 + 3, 0.9996, 500000, la < 0 ? 10000000 : 0, datum === 'ed50' ? ELL.INT24 : ELL.WGS84);
    return { zone, hemi: la >= 0 ? 'N' : 'S', e: x, n: y };
  }

  // Çokgen alanı (m²) ve yol uzunluğu (m)
  function area(pts) {
    if (pts.length < 3) return 0;
    const lat0 = pts.reduce((a, p) => a + p[0], 0) / pts.length * D2R, R = 6371008.8;
    const xy = pts.map(p => [R * p[1] * D2R * Math.cos(lat0), R * p[0] * D2R]);
    let s = 0; for (let i = 0; i < xy.length; i++) { const a = xy[i], b = xy[(i + 1) % xy.length]; s += a[0] * b[1] - b[0] * a[1]; }
    return Math.abs(s) / 2;
  }
  function pathLen(pts, closed) {
    let d = 0; for (let i = 1; i < pts.length; i++) d += distance(pts[i - 1], pts[i]);
    if (closed && pts.length > 2) d += distance(pts[pts.length - 1], pts[0]);
    return d;
  }
  function fmtArea(m2) {
    if (m2 < 10000) return `${Math.round(m2).toLocaleString('tr-TR')} m²`;
    if (m2 < 1e7) return `${(m2 / 10000).toFixed(2).replace('.', ',')} ha`;
    return `${Math.round(m2 / 1e6).toLocaleString('tr-TR')} km²`;
  }
  return { fromTM3, fromUTM, toTM3, toUTM, ddm, area, pathLen, fmtArea, formats, distance, bearing, dirName, dirLong, fmtDist, parse, utm, tm3, mgrs, plusCode, wgsToEd50, ed50ToWgs, dms, ELL };
})();
if (typeof module !== 'undefined') module.exports = GEO;
