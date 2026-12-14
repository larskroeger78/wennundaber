// Fahrtenprotokoll: Start, Ende (Dauer, Status, Bluetooth-Zusammenfassung) und Bluetooth-Ereignisse -> Google-Sheet (gleicher Apps-Script-Webhook wie die Meldungen). Umgebungsvariablen: REPORT_WEBHOOK_URL, REPORT_SECRET
import { json } from './_lib/token.js';
import { createHash } from 'node:crypto';

const hits = new Map();   // Ratenbegrenzung pro Geraet (nur Hash, nicht gespeichert; best effort je Serverinstanz)
const clean = (v, n) => String(v == null ? '' : v).replace(/[^\p{L}\p{N} ._\-äöüÄÖÜß]/gu, '').replace(/\s+/g, ' ').trim().slice(0, n);

export default async function handler(req, res) {
  if (req.method !== 'POST') return json(res, 405, { ok: false });
  try {
    const b = req.body || {};
    const typ = ['start', 'ende', 'ble'].indexOf(b.typ) >= 0 ? b.typ : 'start';
    const name = clean(b.name, 16), route = clean(b.route, 40), sid = clean(b.sid, 20);
    if (typ === 'start' && (!name || !route)) return json(res, 400, { ok: false });
    if (!sid) return json(res, 400, { ok: false });
    const num = (v, max) => { const n = Math.round(+v); return isFinite(n) ? Math.max(0, Math.min(max, n)) : 0; };
    const txt = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
    const prot = String(b.protokoll == null ? '' : b.protokoll).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').slice(0, 1500);
    const url = process.env.REPORT_WEBHOOK_URL, secret = process.env.REPORT_SECRET;
    if (!url || !secret) return json(res, 200, { ok: false });   // nicht eingerichtet: Spiel laeuft trotzdem
    const ip = String((req.headers['x-forwarded-for'] || '').split(',')[0] || req.socket && req.socket.remoteAddress || '');
    const key = createHash('sha256').update(ip + '|' + (req.headers['user-agent'] || '')).digest('hex').slice(0, 16);
    const now = Date.now(), arr = (hits.get(key) || []).filter(t => now - t < 3600e3);
    if (arr.length >= 90) return json(res, 200, { ok: false });
    arr.push(now); hits.set(key, arr);
    if (hits.size > 5000) hits.clear();
    const row = { secret, typ: 'fahrt', art: typ, sid, name, route, ua: txt(b.ua, 80) };
    if (typ === 'ende') Object.assign(row, { dauer: num(b.dauer, 86400), km: Math.max(0, Math.min(1000, +b.km || 0)), status: txt(b.status, 20), trainer: txt(b.trainer, 60), tries: num(b.tries, 999), fails: num(b.fails, 999), drops: num(b.drops, 999), last: txt(b.last, 160), hrm: num(b.hrm, 1), click: num(b.click, 1), protokoll: prot });
    if (typ === 'ble') Object.assign(row, { gerat: txt(b.gerat, 30), ok: num(b.ok, 1), fehler: txt(b.fehler, 160), protokoll: prot });
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(row), redirect: 'follow' });
    if (!r.ok) throw new Error('Webhook ' + r.status);
    json(res, 200, { ok: true });
  } catch (e) {
    console.error('log', e && e.message);
    json(res, 200, { ok: false });
  }
}
