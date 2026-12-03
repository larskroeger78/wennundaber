// Island (und alle Orte ohne eigenen Landesdienst): Geländemodell aus den offenen Höhenkacheln "Terrain Tiles" (Mapzen/Tilezen auf AWS, frei nutzbar,
// Quellen u. a. ArcticDEM, NASADEM, Copernicus) -> src/routes/<name>.gelaende.json (gleiches Format wie fetch-terrain.mjs / fetch-terrain-tirol.mjs)
// und src/routes/<name>.fern.json (grobes Fernmodell fuers Bergpanorama).
// Aufruf: npm run terrain-island -- iceland            (Node 18+, Internet nötig, kein Schlüssel)
// Optionen: --cell=8 --margin=1500 --z=12 (Zoomstufe der Kacheln, 12 = ca. 8 m am Boden bei 64° N, 13 = ca. 4 m) --fern=9000 --ohne-fern --nur-fern --force
// Am Ende wird das Ergebnis gegen die Höhen der GPX-Strecke geprüft (fängt falsche Daten/Verschiebungen ab).
import fs from 'node:fs';
import { fromArrayBuffer } from 'geotiff';

const args = process.argv.slice(2);
const NAME = args.find(a => !a.startsWith('--')) || 'iceland';
const opt = (k, d) => { const a = args.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const FORCE = args.includes('--force');
const ROUTE = JSON.parse(fs.readFileSync(new URL(`../src/routes/${NAME}.json`, import.meta.url), 'utf8'));
const [LAT0, LON0] = ROUTE.origin;
const NHN0 = ROUTE.nhn0 !== undefined ? ROUTE.nhn0 : 0;
const KX = 111320 * Math.cos(LAT0 * Math.PI / 180), KY = 111320;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const toLL = (x, z) => [LAT0 - z / KY, LON0 + x / KX];     // Spiel (x Ost, z = -Nord) -> lat/lon
const BASE = opt('base', 'https://s3.amazonaws.com/elevation-tiles-prod/geotiff');

const cache = new Map();
async function tile(z, tx, ty) {
  const key = `${z}/${tx}/${ty}`;
  if (cache.has(key)) return cache.get(key);
  const p = (async () => {
    let last;
    for (let t = 0; t < 5; t++) {
      try {
        const r = await fetch(`${BASE}/${key}.tif`, { headers: { 'User-Agent': 'miworu-terrain-island/1.0' }, signal: AbortSignal.timeout(60000) });
        if (r.status === 404) return null;
        if (!r.ok) throw new Error(`${r.status} bei ${key}`);
        const img = await (await fromArrayBuffer(await r.arrayBuffer())).getImage();
        return { w: img.getWidth(), h: img.getHeight(), d: (await img.readRasters())[0] };
      } catch (e) { last = e; await sleep(1000 * (t + 1)); }
    }
    throw last;
  })();
  cache.set(key, p);
  return p;
}
const TS = 512;   // Kachelbreite in Pixeln
const world = (lat, lon, z) => {   // Pixelposition in der Weltkarte (Web-Mercator) bei Zoom z
  const s = TS * 2 ** z, sin = Math.sin(lat * Math.PI / 180);
  return [(lon + 180) / 360 * s, (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * s];
};
async function px(z, ix, iy) {   // Höhe an einem ganzen Pixel
  const tx = Math.floor(ix / TS), ty = Math.floor(iy / TS), t = await tile(z, tx, ty);
  if (!t) return NaN;
  const v = t.d[(iy - ty * TS) * t.w + (ix - tx * TS)];
  return v < -500 ? NaN : v;
}
async function height(z, lat, lon) {   // bilineare Höhe
  const [gx, gy] = world(lat, lon, z), u = gx - 0.5, v = gy - 0.5, i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j;
  const [a, b, c, d] = await Promise.all([px(z, i, j), px(z, i + 1, j), px(z, i, j + 1), px(z, i + 1, j + 1)]);
  return (a * (1 - fu) + b * fu) * (1 - fv) + (c * (1 - fu) + d * fu) * fv;
}

async function build(CELL, MARGIN, Z, OUT) {
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (const p of ROUTE.pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, -p[1]); z1 = Math.max(z1, -p[1]); }
  x0 = Math.floor((x0 - MARGIN) / CELL) * CELL; x1 = Math.ceil((x1 + MARGIN) / CELL) * CELL; z0 = Math.floor((z0 - MARGIN) / CELL) * CELL; z1 = Math.ceil((z1 + MARGIN) / CELL) * CELL;
  const nx = (x1 - x0) / CELL + 1, nz = (z1 - z0) / CELL + 1;
  console.log(`Gebiet: ${((x1 - x0) / 1000).toFixed(1)} x ${((z1 - z0) / 1000).toFixed(1)} km, Raster ${nx} x ${nz} (${(nx * nz / 1e6).toFixed(2)} Mio. Zellen à ${CELL} m), Kachelzoom ${Z}`);
  const F = new Float32Array(nx * nz); let bad = 0;
  for (let iz = 0; iz < nz; iz++) {
    const row = [];
    for (let ix = 0; ix < nx; ix++) { const [la, lo] = toLL(x0 + ix * CELL, z0 + iz * CELL); row.push(height(Z, la, lo)); }
    const vals = await Promise.all(row);
    for (let ix = 0; ix < nx; ix++) { const e = vals[ix]; if (e > -200 && e < 3000) F[iz * nx + ix] = e; else { F[iz * nx + ix] = NaN; bad++; } }
    if (iz % 20 === 0) process.stdout.write(`\r  Zeile ${iz + 1}/${nz} (Kacheln im Speicher: ${cache.size})`);
  }
  console.log('\nGelände erhalten.');
  let todo = [];   // Lücken schrittweise aus den Nachbarn füllen
  for (let k = 0; k < F.length; k++) if (Number.isNaN(F[k])) todo.push(k);
  while (todo.length) {
    const add = [], rest = [];
    for (const k of todo) {
      const ix = k % nx, iz = (k - ix) / nx; let sm = 0, n = 0;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const X = ix + dx, Z = iz + dz; if (X < 0 || Z < 0 || X >= nx || Z >= nz) continue; const v = F[Z * nx + X]; if (!Number.isNaN(v)) { sm += v; n++; } }
      if (n) add.push([k, sm / n]); else rest.push(k);
    }
    if (!add.length) break;
    for (const [k, v] of add) F[k] = v;
    todo = rest;
  }
  const q = new Int16Array(nx * nz); let mn = 1e9, mx = -1e9;
  for (let k = 0; k < F.length; k++) { const e = Number.isNaN(F[k]) ? NHN0 : F[k]; mn = Math.min(mn, e); mx = Math.max(mx, e); q[k] = Math.round((e - NHN0) * 10); }
  let sum = 0, cnt = 0, sgn = 0;   // Prüfung gegen die GPX-Höhen
  for (let i = 0; i < ROUTE.pts.length; i += 10) { const p = ROUTE.pts[i], [la, lo] = toLL(p[0], -p[1]), e = await height(Z, la, lo); if (e > -200 && e < 3000) { sum += Math.abs(e - p[2]); sgn += e - p[2]; cnt++; } }
  const dev = cnt ? sum / cnt : 999;
  console.log(`Höhen ${mn.toFixed(0)} bis ${mx.toFixed(0)} m, ungültige Zellen: ${bad}, mittlere Abweichung zur GPX-Höhe: ${dev.toFixed(1)} m (Mittel mit Vorzeichen ${cnt ? (sgn / cnt).toFixed(1) : '-'} m)`);
  if (dev > 60 && !FORCE) { console.error('\nAbweichung zu groß (GPX-Höhen oder Kachelquelle falsch?). Schick mir diese Ausgabe (oder mit --force trotzdem schreiben).'); process.exit(1); }
  fs.writeFileSync(OUT, JSON.stringify({ origin: ROUTE.origin, cell: CELL, x0, z0, nx, nz, nhn0: NHN0, dm: Buffer.from(q.buffer).toString('base64') }));
  console.log(`Fertig → ${OUT.pathname.split('/').pop()} (${(fs.statSync(OUT).size / 1e6).toFixed(1)} MB)`);
}
if (!args.includes('--nur-fern')) await build(+opt('cell', 8), +opt('margin', 1500), +opt('z', 12), new URL(`../src/routes/${NAME}.gelaende.json`, import.meta.url));
if (!args.includes('--ohne-fern')) {
  console.log('\n--- Fernmodell für das Bergpanorama (grob) ---');
  await build(40, +opt('fern', 9000), 10, new URL(`../src/routes/${NAME}.fern.json`, import.meta.url));
}
