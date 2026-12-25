// Oesterreich: Gelaendemodell ALS-DGM 1 m (BEV, CC-BY 4.0 – "Datenquelle: Bundesamt fuer Eich- und Vermessungswesen (BEV)")
// als Cloud-Optimized GeoTIFF (50-km-Kacheln, EPSG:3035) per HTTP-Range-Abruf -> src/routes/<name>.gelaende.json (+ <name>.fern.json),
// gleiches Format wie fetch-terrain-suedtirol.mjs. Es wird nur der benoetigte Ausschnitt geladen, nicht die ganze Kachel.
// Aufruf: npm run terrain-bev -- hacklberg        (Node 18+, Internet nötig)
// Optionen: --cell=8 --margin=1200 --pix=2 --fern=9000 --ohne-fern --nur-fern --force
// Das Skript sucht die Kachel-URL selbst (data.bev.gv.at/download/ALS/DTM/<Stichtag>/...) und prüft das Ergebnis gegen die GPX-Höhen.
import fs from 'node:fs';
import { fromUrl } from 'geotiff';

const args = process.argv.slice(2);
const NAME = args.find(a => !a.startsWith('--')) || 'alpen';
const opt = (k, d) => { const a = args.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const FORCE = args.includes('--force');
const ROUTE = JSON.parse(fs.readFileSync(new URL(`../src/routes/${NAME}.json`, import.meta.url), 'utf8'));
const [LAT0, LON0] = ROUTE.origin;
const NHN0 = ROUTE.nhn0 !== undefined ? ROUTE.nhn0 : 0;
const KX = 111320 * Math.cos(LAT0 * Math.PI / 180), KY = 111320;
const UA = { 'User-Agent': 'miworu-terrain-bev/1.0' };
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---- Koordinatensysteme -------------------------------------------------------------------------------------------
function laea(lat, lon) {   // ETRS89-LAEA (EPSG:3035)
  const a = 6378137, f = 1 / 298.257222101, e2 = 2 * f - f * f, e = Math.sqrt(e2);
  const p0 = 52 * Math.PI / 180, l0 = 10 * Math.PI / 180, p = lat * Math.PI / 180, l = lon * Math.PI / 180;
  const q = ph => (1 - e2) * (Math.sin(ph) / (1 - e2 * Math.sin(ph) ** 2) - Math.log((1 - e * Math.sin(ph)) / (1 + e * Math.sin(ph))) / (2 * e));
  const qp = q(Math.PI / 2), q0 = q(p0), qq = q(p), b = Math.asin(qq / qp), b0 = Math.asin(q0 / qp);
  const Rq = a * Math.sqrt(qp / 2), D = a * Math.cos(p0) / Math.sqrt(1 - e2 * Math.sin(p0) ** 2) / (Rq * Math.cos(b0));
  const B = Rq * Math.sqrt(2 / (1 + Math.sin(b0) * Math.sin(b) + Math.cos(b0) * Math.cos(b) * Math.cos(l - l0)));
  return [4321000 + B * D * Math.cos(b) * Math.sin(l - l0), 3210000 + (B / D) * (Math.cos(b0) * Math.sin(b) - Math.sin(b0) * Math.cos(b) * Math.cos(l - l0))];
}
const proj = laea;
const toLL = (x, z) => [LAT0 - z / KY, LON0 + x / KX];     // Spiel (x Ost, z = -Nord) -> lat/lon

async function get(url, tries = 6) {
  let last;
  for (let t = 0; t < tries; t++) {
    try {
      const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(60000) });
      if (r.ok) return r;
      const body = (await r.text()).slice(0, 600);
      last = new Error(`${r.status} bei ${url}\n${body}`);
      if (r.status >= 400 && r.status < 500 && r.status !== 429) throw last;
    } catch (e) { last = e; if (/^4\d\d /.test(e.message)) throw e; }
    await sleep(1500 * (t + 1));
  }
  throw last;
}

// ---- BEV-Kacheln (COG) ----------------------------------------------------------------------------------------
const DATES = ['20240915', '20230915', '20220915', '20210915', '20200915', '20190915'];
const TIFS = new Map();
async function openTile(E50, N50) {
  const key = E50 + '_' + N50;
  if (TIFS.has(key)) return TIFS.get(key);
  let res = null;
  outer: for (const d of DATES) for (const pat of [`ALS_DTM_CRS3035RES50000mN${N50}E${E50}.tif`, `CRS3035RES50000mN${N50}E${E50}.tif`]) {
    const url = `https://data.bev.gv.at/download/ALS/DTM/${d}/${pat}`;
    try { const tiff = await fromUrl(url); const n = await tiff.getImageCount(); res = { tiff, n, url }; console.log('\n  BEV-Kachel gefunden:', url, `(${n} Ebenen)`); break outer; } catch (e) { tiffErr = e.message; }
  }
  if (!res) console.log(`\n  Keine BEV-Kachel für E${E50} N${N50} gefunden (letzter Fehler: ${tiffErr || '?'})`);
  TIFS.set(key, res); return res;
}
let tiffErr = '';
async function readWin(E50, N50, e0, e1, n0, n1, pixM) {
  const t = await openTile(E50, N50); if (!t) return null;
  let idx = 0;
  for (let i = 1; i < t.n; i++) { const im = await t.tiff.getImage(i); if (50000 / im.getWidth() <= pixM * 1.01) idx = i; else break; }
  const im = await t.tiff.getImage(idx), sc = im.getWidth() / 50000;
  const px0 = Math.max(0, Math.floor((e0 - E50) * sc)), px1 = Math.min(im.getWidth(), Math.ceil((e1 - E50) * sc));
  const py0 = Math.max(0, Math.floor((N50 + 50000 - n1) * sc)), py1 = Math.min(im.getHeight(), Math.ceil((N50 + 50000 - n0) * sc));
  if (px1 <= px0 || py1 <= py0) return null;
  const data = (await im.readRasters({ window: [px0, py0, px1, py1], samples: [0] }))[0];
  return { w: px1 - px0, h: py1 - py0, data, bx0: E50 + px0 / sc, by1: N50 + 50000 - py0 / sc, p: 1 / sc };
}
async function mosaic(e0, e1, n0, n1, pixM) {      // Ausschnitt aus 1-2 BEV-Kacheln auf ein Raster mit ca. pixM Metern setzen
  const w = Math.max(2, Math.round((e1 - e0) / pixM)), h = Math.max(2, Math.round((n1 - n0) / pixM)), p = (e1 - e0) / w;
  const out = new Float32Array(w * h).fill(NaN); let any = false;
  for (let E50 = Math.floor(e0 / 50000) * 50000; E50 < e1; E50 += 50000) for (let N50 = Math.floor(n0 / 50000) * 50000; N50 < n1; N50 += 50000) {
    let r; try { r = await readWin(E50, N50, e0, e1, n0, n1, pixM); } catch (e) { tiffErr = e.message; r = null; }
    if (!r) continue;
    for (let j = 0; j < h; j++) { const N = n1 - (j + 0.5) * p; const ry = Math.floor((r.by1 - N) / r.p); if (ry < 0 || ry >= r.h) continue;
      for (let i = 0; i < w; i++) { const E = e0 + (i + 0.5) * p, rx = Math.floor((E - r.bx0) / r.p); if (rx < 0 || rx >= r.w) continue; const v = r.data[ry * r.w + rx]; if (v > -500 && v < 5000) { out[j * w + i] = v; any = true; } } }
  }
  if (!any) throw new Error('keine Daten' + (tiffErr ? ': ' + tiffErr : ''));
  return { img: { getBoundingBox: () => [e0, n0, e1, n1], getWidth: () => w, getHeight: () => h }, data: out };
}
const cov = 'BEV ALS-DGM 1 m';


async function build(CELL, MARGIN, PIX, TM, OUT, COV = cov) {
  // ---- Gebiet ------------------------------------------------------------------------------------------------------
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (const p of ROUTE.pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, -p[1]); z1 = Math.max(z1, -p[1]); }
  x0 = Math.floor((x0 - MARGIN) / CELL) * CELL; x1 = Math.ceil((x1 + MARGIN) / CELL) * CELL; z0 = Math.floor((z0 - MARGIN) / CELL) * CELL; z1 = Math.ceil((z1 + MARGIN) / CELL) * CELL;
  const nx = (x1 - x0) / CELL + 1, nz = (z1 - z0) / CELL + 1;
  const o = proj(LAT0, LON0), k = Math.hypot(...[proj(LAT0, LON0 + 1 / KX)].map(p => [p[0] - o[0], p[1] - o[1]])[0]);   // Meter im CRS je Spiel-Meter
  let eMin = 1e12, eMax = -1e12, nMin = 1e12, nMax = -1e12;
  for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) { const [E, N] = proj(...toLL(x, z)); eMin = Math.min(eMin, E); eMax = Math.max(eMax, E); nMin = Math.min(nMin, N); nMax = Math.max(nMax, N); }
  eMin = Math.floor(eMin / 10) * 10 - 20; eMax = Math.ceil(eMax / 10) * 10 + 20; nMin = Math.floor(nMin / 10) * 10 - 20; nMax = Math.ceil(nMax / 10) * 10 + 20;
  console.log(`Gebiet: ${((x1 - x0) / 1000).toFixed(1)} x ${((z1 - z0) / 1000).toFixed(1)} km, Raster ${nx} x ${nz} (${(nx * nz / 1e6).toFixed(2)} Mio. Zellen à ${CELL} m)`);

  // ---- Kacheln -------------------------------------------------------------------------------------------------------
  const T = TM * k;                                 // Kachelgröße im CRS (≈ TM Spiel-Meter)
  const tryTile = (e0, e1, n0, n1) => mosaic(e0, e1, n0, n1, PIX * k);
  const cols = Math.ceil((eMax - eMin) / T), rows = Math.ceil((nMax - nMin) / T), tiles = []; let missing = 0;
  console.log(`Lade ${cols * rows} Kacheln …`);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const e0 = eMin + c * T, n0 = nMin + r * T, e1 = e0 + T, n1 = n0 + T, ov = 4 * k;
    try {
      const { img, data } = await tryTile(e0 - ov, e1 + ov, n0 - ov, n1 + ov);
      const [bx0, by0, bx1, by1] = img.getBoundingBox(), w = img.getWidth(), h = img.getHeight();
      tiles.push({ bx0, by1, w, h, px: (bx1 - bx0) / w, py: (by1 - by0) / h, data });
    } catch (e) {            // z. B. ausserhalb von Tirol (Italien/Bayern): keine Daten, wird spaeter aus der Umgebung aufgefuellt
      tiles.push(null); missing++; if (missing <= 3) console.log('\n  Kachel ' + (tiles.length) + ' ohne Daten (vermutlich ausserhalb Österreichs): ' + e.message.split('\n').slice(0, 2).join(' ').slice(0, 160));
    }
    process.stdout.write(`\r  Kachel ${tiles.length}/${cols * rows}  (ohne Daten: ${missing})`);
  }
  if (missing === cols * rows) throw new Error('Keine einzige Kachel geladen – Dienst/Coverage prüfen.');
  console.log('\nGelände erhalten.');
  const at = (E, N) => {
    const c = Math.max(0, Math.min(cols - 1, Math.floor((E - eMin) / T))), r = Math.max(0, Math.min(rows - 1, Math.floor((N - nMin) / T)));
    const t = tiles[r * cols + c];
    if (!t) return NaN;
    const u = (E - t.bx0) / t.px - 0.5, v = (t.by1 - N) / t.py - 0.5, i = Math.floor(u), j = Math.floor(v);
    const g = (ii, jj) => t.data[Math.max(0, Math.min(t.h - 1, jj)) * t.w + Math.max(0, Math.min(t.w - 1, ii))];
    const fu = u - i, fv = v - j;
    const ok = z => z > 300 && z < 4000;                       // NoData (ausserhalb Suedtirols) nicht in die Nachbarzellen einrechnen
    if (!ok(g(i, j)) || !ok(g(i + 1, j)) || !ok(g(i, j + 1)) || !ok(g(i + 1, j + 1))) return NaN;
    return (g(i, j) * (1 - fu) + g(i + 1, j) * fu) * (1 - fv) + (g(i, j + 1) * (1 - fu) + g(i + 1, j + 1) * fu) * fv;
  };
  const q = new Int16Array(nx * nz), F = new Float32Array(nx * nz);
  let mn = 1e9, mx = -1e9, bad = 0;
  const heightAt = (x, z) => { const [E, N] = proj(...toLL(x, z)); return at(E, N); };
  for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) {
    const e = heightAt(x0 + ix * CELL, z0 + iz * CELL);
    if (e > 300 && e < 4000) F[iz * nx + ix] = e; else { F[iz * nx + ix] = NaN; bad++; }
  }
  // Luecken (ausserhalb des Datengebiets) schrittweise aus den Nachbarn auffuellen (weiche Fortsetzung des Gelaendes)
  let todo = [];
  for (let k2 = 0; k2 < F.length; k2++) if (Number.isNaN(F[k2])) todo.push(k2);
  while (todo.length) {
    const add = [], rest = [];
    for (const k2 of todo) {
      const ix = k2 % nx, iz = (k2 - ix) / nx; let sm = 0, n = 0;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const X = ix + dx, Z = iz + dz; if (X < 0 || Z < 0 || X >= nx || Z >= nz) continue; const v = F[Z * nx + X]; if (!Number.isNaN(v)) { sm += v; n++; } }
      if (n) add.push([k2, sm / n]); else rest.push(k2);
    }
    if (!add.length) break;
    for (const [k2, v] of add) F[k2] = v;
    todo = rest;
  }
  for (let k2 = 0; k2 < F.length; k2++) { const e = Number.isNaN(F[k2]) ? NHN0 : F[k2]; mn = Math.min(mn, e); mx = Math.max(mx, e); q[k2] = Math.round((e - NHN0) * 10); }
  // Prüfung gegen die GPX-Höhen
  let sum = 0, cnt = 0;
  for (let i = 0; i < ROUTE.pts.length; i += 10) { const p = ROUTE.pts[i], e = heightAt(p[0], -p[1]); if (e > 300 && e < 4000) { sum += Math.abs(e - p[2]); cnt++; } }
  const dev = cnt ? sum / cnt : 999;
  console.log(`Höhen ${mn.toFixed(0)} bis ${mx.toFixed(0)} m, ungültige Zellen: ${bad}, mittlere Abweichung zur GPX-Höhe: ${dev.toFixed(1)} m`);
  if (dev > (CELL > 20 ? 80 : 40) && !FORCE) { console.error('\nAbweichung zu groß – vermutlich falsche Ebene oder Koordinatensystem. Schick mir diese Ausgabe (oder mit --force trotzdem schreiben).'); process.exit(1); }
  fs.writeFileSync(OUT, JSON.stringify({ origin: ROUTE.origin, cell: CELL, x0, z0, nx, nz, nhn0: NHN0, dm: Buffer.from(q.buffer).toString('base64') }));
  console.log(`Fertig → ${OUT.pathname.split('/').pop()} (${(fs.statSync(OUT).size / 1e6).toFixed(1)} MB)`);
}
const FERN = args.includes('--ohne-fern') ? null : +opt('fern', 9000);
if (!args.includes('--nur-fern')) await build(+opt('cell', 8), +opt('margin', 1200), +opt('pix', 2), 1000, new URL(`../src/routes/${NAME}.gelaende.json`, import.meta.url));
if (FERN) {
  console.log('\n--- Fernmodell für das Bergpanorama (grob, ' + FERN + ' m Rand) ---');
  const cov5 = cov;
  console.log('Fernmodell aus Coverage', cov5);
  await build(40, FERN, 16, 4000, new URL(`../src/routes/${NAME}.fern.json`, import.meta.url), cov5);
}
