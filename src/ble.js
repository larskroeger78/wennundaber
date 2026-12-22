// Bluetooth-Anbindung (Web Bluetooth, nur Chrome/Edge, nicht Safari/Firefox)
//  - Trainer: FTMS (0x1826) mit Widerstandssteuerung (Indoor Bike Simulation), Fallback Cycling Power (0x1818) nur Leistung
//  - Zwift Click: experimentell (proprietäres, teils verschlüsseltes Protokoll), siehe ClickPad
const U16 = n => '0000' + n.toString(16).padStart(4, '0') + '-0000-1000-8000-00805f9b34fb';
const WAHOO_SVC = 'a026ee01-0a7d-4ab3-97fa-f1500f9feb8b', WAHOO_CP = 'a026e005-0a7d-4ab3-97fa-f1500f9feb8b';
export const BLE_OK = typeof navigator !== 'undefined' && !!navigator.bluetooth;
// Diagnose-Protokoll (nur im Speicher, wird nirgendwohin gesendet): Menue -> "Diagnose-Protokoll speichern"
export const DIAG = { lines: [], t0: typeof performance !== 'undefined' ? performance.now() : 0, add(s) { const t = ((performance.now() - this.t0) / 1000).toFixed(1); this.lines.push(t + ' s  ' + s); if (this.lines.length > 20000) this.lines.splice(0, 2000); } };
const hex = dv => { try { return Array.from(new Uint8Array(dv.buffer, dv.byteOffset, dv.byteLength)).map(b => b.toString(16).padStart(2, '0')).join(' '); } catch (_) { return '?'; } };

// ---------- Parser (rein, testbar) ----------
// FTMS Indoor Bike Data (0x2AD2): Flags uint16, danach Felder in fester Reihenfolge, je nach Flag-Bit
export function parseIndoorBikeData(dv) {
  const f = dv.getUint16(0, true); let o = 2; const r = {};
  if (!(f & 1)) { r.speed = dv.getUint16(o, true) / 100 / 3.6; o += 2; }   // Bit0 = 0: Momentangeschwindigkeit (0,01 km/h) -> m/s
  if (f & 2) o += 2;                                                       // Durchschnittsgeschwindigkeit
  if (f & 4) { r.cadence = dv.getUint16(o, true) / 2; o += 2; }            // 0,5 U/min
  if (f & 8) o += 2;                                                       // Durchschnitts-Trittfrequenz
  if (f & 16) o += 3;                                                      // Gesamtstrecke (uint24)
  if (f & 32) o += 2;                                                      // Widerstandsstufe
  if (f & 64) { r.power = dv.getInt16(o, true); o += 2; }                  // Momentanleistung W
  return r;
}
// Cycling Power Measurement (0x2A63): Flags uint16, Leistung sint16, optional Rad-/Kurbeldaten
export function parsePower(dv, prev) {
  const f = dv.getUint16(0, true); let o = 2; const r = { power: dv.getInt16(o, true) }; o += 2;
  if (f & 1) o += 1;            // Pedal power balance
  if (f & 4) o += 2;            // Accumulated torque
  if (f & 16) o += 6;           // Wheel revolution data
  if (f & 32) {                 // Crank revolution data -> Trittfrequenz
    const rev = dv.getUint16(o, true), t = dv.getUint16(o + 2, true);
    if (prev) {
      const dr = (rev - prev.rev + 65536) % 65536, dt = ((t - prev.t + 65536) % 65536) / 1024;
      if (dt > 0 && dt < 3) r.cadence = dr / dt * 60;
    }
    r.crank = { rev, t };
  }
  return r;
}

// Wartet kurz auf ein Funksignal des Geraets (noetig, damit ein gemerktes Geraet ohne Auswahlfenster verbunden werden kann)
function waitAdv(dev, ms = 6000) {
  return new Promise(res => {
    if (!dev.watchAdvertisements) return res();
    const ac = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const done = () => { try { dev.removeEventListener('advertisementreceived', done); } catch (_) {} try { ac && ac.abort(); } catch (_) {} clearTimeout(t); res(); };   // Funk-Suche nach Signal/Zeitablauf wieder beenden (lief sonst weiter und belastete den Rechner)
    const t = setTimeout(done, ms);
    dev.addEventListener('advertisementreceived', done);
    dev.watchAdvertisements(ac ? { signal: ac.signal } : undefined).catch(done);
  });
}

// ---------- Trainer ----------
export class Trainer {
  constructor() { this.connected = false; this.name = ''; this.power = 0; this.cadence = 0; this.speed = 0; this.ctrl = null; this.canControl = false; this.status = ''; this.onChange = () => {}; this._q = Promise.resolve(); this._lastSent = null; this._lastT = 0; this._crank = null; }
  // Nach dem Neuladen: bereits erlaubten Trainer ohne Auswahlfenster wieder verbinden (nur Chrome/Edge mit getDevices)
  async reconnect() {
    try {
      if (!BLE_OK || !navigator.bluetooth.getDevices || this.connected) return false;
      const id = localStorage.getItem('miworu_trn_id'); if (!id) return false;
      const dev = (await navigator.bluetooth.getDevices()).find(d => d.id === id); if (!dev) return false;
      await waitAdv(dev);
      await this.connect(dev); return this.connected;
    } catch (e) { return false; }
  }
  async connect(devArg) {
    if (!BLE_OK) throw new Error('Dieser Browser unterstützt kein Web Bluetooth. Bitte Chrome oder Edge am Mac/PC benutzen (nicht Safari).');
    const all = !!this.all; this.all = false;   // Ausweich-Suche: alle Bluetooth-Geraete zeigen (manche Trainer melden ihre Dienste nicht im Suchsignal, z.B. aeltere KICKR)
    const dev = devArg || await navigator.bluetooth.requestDevice(all
      ? { acceptAllDevices: true, optionalServices: [U16(0x1826), U16(0x1818), WAHOO_SVC] }
      : {
        filters: [{ services: [U16(0x1826)] }, { services: [U16(0x1818)] }, { namePrefix: 'KICKR' }, { namePrefix: 'Wahoo' }, { namePrefix: 'Tacx' }, { namePrefix: 'Zwift' }, { namePrefix: 'Elite' }, { namePrefix: 'Saris' }, { namePrefix: 'VANRYSEL' }, { namePrefix: 'Wattbike' }, { namePrefix: 'JetBlack' }],
        optionalServices: [U16(0x1826), U16(0x1818), WAHOO_SVC]
      });
    try { localStorage.setItem('miworu_trn_id', dev.id); } catch (_) {}
    this.name = dev.name || 'Trainer';
    DIAG.add('TRAINER verbinden: ' + this.name + (devArg ? ' (automatisch, gemerktes Geraet)' : ' (Auswahlfenster)'));
    dev.addEventListener('gattserverdisconnected', () => { DIAG.add('TRAINER getrennt'); this.connected = false; this.canControl = false; this.power = 0; this.cadence = 0; this.status = 'Verbindung verloren'; this.onChange(); });
    const srv = await dev.gatt.connect();
    this.dev = dev; this.srv = srv;
    let ok = false; this.wahoo = false;
    try {
      let s = null, lastErr = null, all = [];
      try { s = await srv.getPrimaryService(U16(0x1826)); } catch (e) {
        lastErr = e; DIAG.add('FTMS-Suche fehlgeschlagen: ' + (e && e.name || '') + ' ' + (e && e.message || e));
        try { all = await srv.getPrimaryServices(); } catch (e2) { DIAG.add('Dienste nicht auslesbar: ' + (e2 && e2.message || e2)); }
        DIAG.add('Dienste des Trainers: ' + (all.map(x => x.uuid).join(', ') || 'keine'));
        s = all.find(x => /1826/.test(x.uuid)) || null;   // Bluefy: Suche ueber die Liste statt ueber die UUID
        if (!s) throw lastErr;
      }
      const bd = await s.getCharacteristic(U16(0x2ad2));
      bd.addEventListener('characteristicvaluechanged', e => {
        const r = parseIndoorBikeData(e.target.value);
        if (r.power !== undefined) this.power = Math.max(0, r.power);
        if (r.cadence !== undefined) this.cadence = r.cadence;
        if (r.speed !== undefined) this.speed = r.speed;
      });
      await bd.startNotifications();
      try {
        DIAG.add('FTMS-Dienst (0x1826) gefunden');
        this.ctrl = await s.getCharacteristic(U16(0x2ad9));
        this.ctrl.addEventListener('characteristicvaluechanged', e => DIAG.add('Control-Point-Antwort: ' + hex(e.target.value) + '  (80 <Befehl> 01 = ok, 02 = nicht unterstuetzt, 03 = ungueltig, 04 = fehlgeschlagen, 05 = keine Kontrolle)'));
        await this.ctrl.startNotifications().catch(e => DIAG.add('Control-Point startNotifications FEHLER: ' + (e && e.message || e)));
        await this._write([0x00]);          // Request Control
        try { await this._write([0x01]); } catch (e) { DIAG.add('Reset nicht moeglich (ignoriert): ' + (e && e.message || e)); }   // Reset: holt den Trainer aus einem haengenden ERG-Modus (feste Zielleistung einer anderen App)
        await this._write([0x07]);          // Start/Resume
        this.canControl = true;
        this.minGrade = null; this.maxGrade = null;
        this._irSrv = s;   // Steigungsbereich wird erst NACH dem Verbinden im Hintergrund gelesen (siehe _readIncl)
        DIAG.add('Widerstand steuerbar: ja (Request Control gesendet)');
      } catch (e) { this.canControl = false; DIAG.add('FTMS-Steuerung FEHLER, Widerstand nicht steuerbar: ' + (e && e.name || '') + ' ' + (e && e.message || e)); }
      ok = true;
    } catch (e) { DIAG.add('Kein FTMS: ' + (e && e.name || '') + ' ' + (e && e.message || e) + ' -> Fallback Leistungsmesser'); /* kein FTMS -> Fallback */ }
    if (!ok) {
      DIAG.add('Fallback: nur Leistung (0x1818), Widerstand NICHT steuerbar');
      const s = await srv.getPrimaryService(U16(0x1818));
      const pm = await s.getCharacteristic(U16(0x2a63));
      pm.addEventListener('characteristicvaluechanged', e => {
        const r = parsePower(e.target.value, this._crank);
        this.power = Math.max(0, r.power); if (r.cadence !== undefined) this.cadence = r.cadence; if (r.crank) this._crank = r.crank;
      });
      await pm.startNotifications();
      this.canControl = false;
      // Wahoo-Eigenprotokoll (KICKR, wenn FTMS fehlt, z.B. in Bluefy/iOS): Dienst A026EE01, Steuerpunkt A026E005
      try {
        let wc = null;
        const lst = await srv.getPrimaryServices();
        for (const sv of lst) {   // Bluefy: alle Wahoo-Dienste (A026EExx) durchsuchen und Merkmale samt Eigenschaften ins Protokoll schreiben
          if (!/^a026ee/i.test(sv.uuid)) continue;
          try {
            const cl = await sv.getCharacteristics();
            DIAG.add('Wahoo-Dienst ' + sv.uuid.slice(0, 8) + ': ' + cl.map(c => c.uuid.slice(0, 8) + '[' + Object.keys(c.properties || {}).filter(k => c.properties[k]).join('+') + ']').join(', '));
            if (!wc) wc = cl.find(c => /^a026e005/i.test(c.uuid)) || null;
          } catch (e) { DIAG.add('Wahoo-Dienst ' + sv.uuid.slice(0, 8) + ' Merkmale nicht lesbar: ' + (e && e.message || e)); }
        }
        if (!wc) throw new Error('Wahoo-Steuerpunkt (E005) nicht gefunden');
        wc.addEventListener('characteristicvaluechanged', e => DIAG.add('Wahoo-Antwort: ' + hex(e.target.value) + '  (01 <Befehl> 01 = ok)'));
        await wc.startNotifications().catch(e => DIAG.add('Wahoo startNotifications FEHLER: ' + (e && e.message || e)));
        this.ctrl = wc; this.wahoo = true;
        await this._write([0x20, 0xEE, 0xFC]);   // Entsperren
        const sm = new Uint8Array(7), d = new DataView(sm.buffer);
        sm[0] = 0x43; d.setUint16(1, Math.round(85 * 100), true); d.setUint16(3, Math.round(0.004 * 1000), true); d.setUint16(5, Math.round(0.51 * 1000), true);   // Simulationsmodus: Gewicht 85 kg, Rollwiderstand, Windwiderstand
        await this._write(sm);
        this.canControl = true; this.minGrade = null; this.maxGrade = null;
        DIAG.add('Widerstand ueber Wahoo-Protokoll steuerbar: ja (ungetestet, siehe Antworten)');
      } catch (e) { DIAG.add('Wahoo-Protokoll nicht nutzbar: ' + (e && e.name || '') + ' ' + (e && e.message || e)); this.wahoo = false; }
    }
    this.connected = true; this.status = this.canControl ? 'Leistung + Widerstand' : 'nur Leistung (Widerstand nicht steuerbar)';
    this.onChange();
    if (ok && this.canControl && this._irSrv) this._readIncl(this._irSrv, dev.id);
  }
  // Optional: unterstuetzter Steigungsbereich. Manche Trainer (z.B. Van Rysel) beantworten das Lesen erst nach ~30 s oder gar nicht und
  // blockieren dabei die Verbindung -> deshalb nie im Verbindungsaufbau warten; nach einem Haenger/Fehler beim naechsten Mal ueberspringen.
  async _readIncl(s, id) {
    const key = 'miworu_ir_' + id; let st = null; try { st = localStorage.getItem(key); } catch (_) {}
    if (st === 'bad' || st === 'try') { DIAG.add('Steigungsbereich uebersprungen (beim letzten Mal nicht lesbar)'); try { localStorage.setItem(key, 'bad'); } catch (_) {} return; }
    try { localStorage.setItem(key, 'try'); } catch (_) {}
    try {
      const ir = await (await s.getCharacteristic(U16(0x2ad5))).readValue();
      const mn = ir.getInt16(0, true) / 10, mx = ir.getInt16(2, true) / 10;
      if (isFinite(mn) && isFinite(mx) && mx > mn) { this.minGrade = mn; this.maxGrade = mx; }
      DIAG.add('Steigungsbereich des Trainers: ' + mn + ' .. ' + mx + ' %');
      try { localStorage.setItem(key, 'ok'); } catch (_) {}
    } catch (e) { DIAG.add('Steigungsbereich nicht lesbar: ' + (e && e.message || e)); try { localStorage.setItem(key, 'bad'); } catch (_) {} }
  }
  _write(bytes) {
    const buf = new Uint8Array(bytes);
    DIAG.add('Senden: ' + hex({ buffer: buf.buffer, byteOffset: 0, byteLength: buf.length }));
    this._q = this._q.then(() => this.ctrl.writeValueWithResponse(buf)).catch(e => DIAG.add('Schreiben FEHLER: ' + (e && e.name || '') + ' ' + (e && e.message || e)));
    return this._q;
  }
  // Steigung in % (Gelände) + Rollwiderstand-Beiwert; wird gedrosselt gesendet
  setGrade(gradePct, crr = 0.005, force = false) {
    if (!this.connected || !this.canControl) return;
    const g = Math.max(this.minGrade != null ? Math.max(-10, this.minGrade) : -10, Math.min(this.maxGrade != null ? Math.min(20, this.maxGrade) : 20, gradePct)), now = performance.now();
    if (!force && this._lastSent !== null && Math.abs(g - this._lastSent) < 0.2 && now - this._lastT < 3000) return;
    if (!force && now - this._lastT < 700) return;
    this._lastSent = g; this._lastT = now;
    DIAG.add('Steigung an Trainer: ' + g.toFixed(1) + ' % (gewuenscht ' + gradePct.toFixed(1) + ' %)');
    if (this.wahoo) {   // Wahoo: Steigung als Bruchteil, 0x46 = Simulations-Steigung, Wert (Steigung+1)/2 * 65535
      const wb = new Uint8Array(3); wb[0] = 0x46; new DataView(wb.buffer).setUint16(1, Math.max(0, Math.min(65535, Math.round((g / 100 + 1) / 2 * 65535))), true);
      this._write(wb); return;
    }
    const b = new Uint8Array(7), dv = new DataView(b.buffer);
    b[0] = 0x11; dv.setInt16(1, 0, true); dv.setInt16(3, Math.round(g * 100), true); b[5] = Math.round(crr / 0.0001); b[6] = Math.round(0.38 / 0.01 * 0.84);   // Wind 0, Steigung 0,01 %, Crr 0,0001, Cw 0,01 kg/m
    this._q = this._q.then(() => this.ctrl.writeValueWithResponse(b)).catch(e => DIAG.add('Steigung schreiben FEHLER: ' + (e && e.name || '') + ' ' + (e && e.message || e)));
  }
  stop() { if (this.connected && this.canControl && !this.wahoo) this._write([0x08, 0x01]); }
}


// ---------- Brustgurt / Pulsmesser (Heart Rate Service 0x180D, Messwert 0x2A37) ----------
export function parseHeartRate(dv) {
  const f = dv.getUint8(0);
  return (f & 1) ? dv.getUint16(1, true) : dv.getUint8(1);   // Bit0: 16-Bit- oder 8-Bit-Wert
}
export class HeartRate {
  constructor() { this.connected = false; this.name = ''; this.bpm = 0; this.status = ''; this.onChange = () => {}; this._t = 0; }
  get live() { return this.connected && performance.now() - this._t < 6000 && this.bpm > 0; }   // ohne Messwert seit 6 s gilt der Gurt als nicht aktiv
  async reconnect() {
    try {
      if (!BLE_OK || !navigator.bluetooth.getDevices || this.connected) return false;
      const id = localStorage.getItem('miworu_hr_id'); if (!id) return false;
      const dev = (await navigator.bluetooth.getDevices()).find(d => d.id === id); if (!dev) return false;
      await waitAdv(dev);
      await this.connect(dev); return this.connected;
    } catch (e) { return false; }
  }
  async connect(devArg) {
    if (!BLE_OK) throw new Error('Dieser Browser unterstützt kein Web Bluetooth. Bitte Chrome oder Edge am Mac/PC benutzen (nicht Safari).');
    const dev = devArg || await navigator.bluetooth.requestDevice({ filters: [{ services: [U16(0x180d)] }], optionalServices: [U16(0x180d)] });
    try { localStorage.setItem('miworu_hr_id', dev.id); } catch (_) {}
    this.name = dev.name || 'Brustgurt';
    dev.addEventListener('gattserverdisconnected', () => { this.connected = false; this.bpm = 0; this.status = 'Verbindung verloren'; this.onChange(); });
    const srv = await dev.gatt.connect();
    const s = await srv.getPrimaryService(U16(0x180d)), c = await s.getCharacteristic(U16(0x2a37));
    c.addEventListener('characteristicvaluechanged', e => { const b = parseHeartRate(e.target.value); if (b > 0 && b < 250) { this.bpm = b; this._t = performance.now(); } });
    await c.startNotifications();
    this.dev = dev; this.connected = true; this.status = 'verbunden'; this.onChange();
  }
}

// ---------- Zwift Click (experimentell) ----------
// Das Click nutzt Zwifts proprietäres Protokoll (Service FC82, Handshake "RideOn", Protobuf, bei neueren Geräten verschlüsselt).
// Ohne offizielle Spezifikation: wir koppeln, senden den RideOn-Handshake und protokollieren die Rohdaten.
// Erkannte Tastendrücke rufen onShift(+1/-1) auf. Zusätzlich funktionieren die Tasten + / - (oder Bild hoch/runter) im Spiel.
export class ClickPad {
  // Click v1 = ein Gerät mit + und −. Click v2 = zwei getrennte Geräte (links −, rechts +): beide koppeln, der erste Druck auf den LINKEN legt die Rollen fest.
  constructor() { this.devs = []; this.log = []; this.dlog = []; this.t0 = Date.now(); this.kaOk = 0; this.rxN = 0; this.rxT = 0; this.onShift = () => {}; this.onChange = () => {}; this.onNote = () => {}; this.onUnknown = () => {}; this.err = ''; this.calib = false; this.lastBit = -1; this._solo = { down: 0, role: 0 }; }
  dbg(m) { this.dlog.push(((Date.now() - this.t0) / 1000).toFixed(1).padStart(6) + ' s  ' + m); if (this.dlog.length > 80) this.dlog.shift(); }
  get connected() { return this.devs.some(x => !x.lost && x.dev.gatt && x.dev.gatt.connected) && Date.now() - this.rxT < 12000; }   // ohne Antwort/Paket seit 12 s gilt der Click als getrennt
  get name() { return this.devs.length > 1 ? this.devs.length + ' Click' : (this.devs[0] ? this.devs[0].name : ''); }
  async reconnect() {   // Nach dem Neuladen: bereits erlaubte Click-Haelften ohne Auswahlfenster wieder verbinden
    try {
      if (!BLE_OK || !navigator.bluetooth.getDevices || this.devs.length) return false;
      let ids = []; try { ids = JSON.parse(localStorage.getItem('miworu_clk_ids') || '[]'); } catch (_) {}
      if (!ids.length) return false;
      const all = await navigator.bluetooth.getDevices();
      for (const id of ids.slice(0, 2)) { const dev = all.find(d => d.id === id); if (!dev) continue; try { await waitAdv(dev); await this.connect(dev); } catch (e) { this.dbg('Auto-Verbinden fehlgeschlagen: ' + (e && e.message || e)); } }
      return this.connected;
    } catch (e) { return false; }
  }
  async connect(devArg) {
    this.dbg('Koppeln gestartet');
    if (!BLE_OK) throw new Error('Kein Web Bluetooth in diesem Browser (Chrome/Edge verwenden).');
    // Click v2 besteht aus zwei Haelften: die linke ist der Anker, die rechte haengt per Funk daran und trennt allein nach ca. 1 Minute.
    // Darum beide koppeln (zweiter Aufruf); geschaltet wird nur ueber die rechte Haelfte.
    if (this.devs.filter(x => !x.lost).length >= 2) throw new Error('Beide Click-Haelften sind schon verbunden.');
    // Ein bekannter, getrennter Click: erst direkt neu verbinden (alte Sitzung vorher kappen), erst dann Geraeteauswahl
    const old = this.devs.find(x => x.lost);
    if (old) {
      this.dbg('direktes Neuverbinden (ohne Auswahl)');
      try { old.dev.gatt.disconnect(); } catch (e) {}
      await new Promise(r => setTimeout(r, 500));
      try { await this._setup(old); this.dbg('direkt wieder verbunden'); this.onChange(); return; } catch (e) { this.dbg('direkt fehlgeschlagen: ' + (e && e.message || e)); }
      for (const x of this.devs.filter(y => y.lost)) x.gone = true;
      this.devs = this.devs.filter(x => !x.lost);
    }
    const ADV = '0000fc82-0000-1000-8000-00805f9b34fb';          // Werbe-Kennung der Zwift-Controller
    const ZSV = '00000001-19ca-4651-86e5-fa29dcdd09d1';          // eigentlicher GATT-Dienst (Click / Play / Ride)
    const dev = devArg || await navigator.bluetooth.requestDevice({ filters: [{ services: [ADV] }, { services: [ZSV] }, { namePrefix: 'Zwift' }], optionalServices: [ADV, ZSV] });
    if (this.devs.some(x => x.id === dev.id)) throw new Error('Dieser Click ist schon verbunden – bitte den anderen wählen.');
    const d = { id: dev.id, name: dev.name || 'Zwift Click', down: 0, role: 0, dev, lost: false };
    dev.addEventListener('gattserverdisconnected', () => { this.dbg('GETRENNT (gattserverdisconnected) · KA ok ' + this.kaOk + ' · letztes Paket vor ' + ((Date.now() - this.rxT) / 1000).toFixed(0) + ' s'); clearTimeout(d.ht); d.down = 0; this._lost(d); });
    this.dbg('Geraet gewaehlt: ' + d.name);
    await this._setup(d);
    this.dbg('verbunden, Dienste/Benachrichtigungen aktiv');
    this.devs.push(d); this._reset();
    try { localStorage.setItem('miworu_clk_ids', JSON.stringify(this.devs.map(x => x.id))); } catch (_) {}
    this.onChange();
  }
  async _setup(d) {
    const ADV = '0000fc82-0000-1000-8000-00805f9b34fb', ZSV = '00000001-19ca-4651-86e5-fa29dcdd09d1';
    const srv = await d.dev.gatt.connect();
    let s = null;
    for (const u of [ZSV, ADV]) { try { s = await srv.getPrimaryService(u); if (s) break; } catch (e) { this.err = e.message; } }
    if (!s) throw new Error('Zwift-Dienst am Gerät nicht gefunden (Click im blauen Koppelmodus?).');
    const chars = await s.getCharacteristics();
    for (const c of chars) {
      if (c.properties.notify || c.properties.indicate) {
        try {
          if (!c._h) { c._h = e => this._rx(c.uuid, new Uint8Array(e.target.value.buffer), d); }
          c.removeEventListener('characteristicvaluechanged', c._h);
          c.addEventListener('characteristicvaluechanged', c._h);
          await c.startNotifications();
        } catch (e) { this.err = e.message; }
      }
    }
    const rx = chars.find(c => c.uuid.startsWith('00000003'));
    d.rx = rx;
    if (rx) {
      // Aktivierungsfolge wie bei funktionierenden Fremd-Implementierungen: RideOn, dann zwei kurze Steuerbefehle (00 08 00, 00 08 10)
      for (const m of [[0x52, 0x69, 0x64, 0x65, 0x4f, 0x6e, 0x01, 0x02], [0x00, 0x08, 0x00], [0x00, 0x08, 0x10]]) {
        try { await rx.writeValueWithoutResponse(new Uint8Array(m)); } catch (e) { this.err = e.message; this.dbg('Aktivierung FEHLER: ' + e.message); }
        await new Promise(r => setTimeout(r, 120));
      }
      this.dbg('Aktivierungsfolge gesendet (RideOn + 2 Steuerbefehle)');
    }
    d.lost = false;
  }
  // Verbindung weg (Click schlaeft ein / Funkabbruch): automatisch neu verbinden, ohne neues Koppeln
  async _lost(d) {
    if (!this.devs.includes(d) || d.reconnecting) return;
    this.dbg('Verbindung weg -> versuche neu zu verbinden'); d.lost = true; d.reconnecting = true; this.onChange();
    // Sobald der Click wieder funkt (Taste druecken), sofort verbinden
    try { if (d.dev.watchAdvertisements) { d.dev.addEventListener('advertisementreceived', () => { d.adv = true; }, { once: true }); d.dev.watchAdvertisements().catch(() => {}); } } catch (e) {}
    while (d.lost && !d.gone && this.devs.includes(d)) {
      for (let t = 0; t < 30 && !d.adv; t++) await new Promise(r => setTimeout(r, 100));
      d.adv = false;
      try { d.dev.gatt.disconnect(); } catch (e) {}
      await new Promise(r => setTimeout(r, 400));
      try { await this._setup(d); this.dbg('wieder verbunden'); this.onNote && this.onNote('Click wieder verbunden'); break; } catch (e) { this.err = e.message; this.dbg('Neuverbinden fehlgeschlagen: ' + e.message); }
      await new Promise(r => setTimeout(r, 1500));
    }
    d.reconnecting = false; this.onChange();
  }
  // Abbruch erkennen, auch wenn der Browser das Ereignis nicht liefert
  // Zusaetzlich alle 3 s RideOn als Lebenszeichen (Click schaltet sonst nach ca. 1 Minute in den Ruhezustand und trennt)
  watch() { setInterval(() => { for (const d of this.devs) if (!d.lost && d.rx && d.dev.gatt && d.dev.gatt.connected) d.rx.writeValueWithoutResponse(new Uint8Array([0x52, 0x69, 0x64, 0x65, 0x4f, 0x6e, 0x01, 0x02])).then(() => { this.kaOk++; if (this.kaOk % 20 === 1) this.dbg('Lebenszeichen #' + this.kaOk + ' ok · Pakete ' + this.rxN); }).catch(e => this.dbg('Lebenszeichen FEHLER: ' + (e && e.message || e))); }, 3000);
  setInterval(() => { for (const d of this.devs) if (!d.lost && d.dev.gatt && !d.dev.gatt.connected) this._lost(d); const c = this.connected; if (c !== this._lastC) { this._lastC = c; this.onChange(); } }, 2000); }
  _reset() { for (const x of this.devs) x.role = 0; this.calib = false; }
  // Behelf fuer den linken (verschluesselten) Click: Plus-Taste kurz = +1 (beim Loslassen), lang halten (>= LONG_MS) = −1
  _press(d, n) {
    this.lastBit = n;
    if (n !== 12) { this.onShift(-1); return; }   // andere Taste (z. B. Bit 8) = sofort −1
    clearTimeout(d.ht); d.fired = false;
    d.ht = setTimeout(() => { d.fired = true; this.onShift(-1); }, ClickPad.LONG_MS);
  }
  _release(d, n) {
    if (n !== 12) return;
    clearTimeout(d.ht);
    if (!d.fired) this.onShift(1);
  }
  _rx(uuid, b, d) {
    d = d || this._solo;
    if (b[0] === 0xff && b[1] === 0x03 && !d.anchor) { d.anchor = true; this.dbg('Anker-Haelfte erkannt (verschluesselt) - Tasten dieser Haelfte werden ignoriert'); }
    this.rxN++; this.rxT = Date.now(); if (this.rxN <= 6 || this.rxN % 50 === 0) this.dbg('Paket #' + this.rxN + ' 0x' + b[0].toString(16) + ' len ' + b.length);
    // Button-Meldung (Typ 0x23, Protobuf): Feld 1 = 32-Bit-Maske, alle Bits 1 = nichts gedrückt, gedrückte Taste = Bit 0 (0x19 = Keepalive)
    if (b[0] === 0x23 && b.length >= 3 && !d.anchor) {
      const f = parsePb(b.slice(1));
      if (f[1] !== undefined) {
        const down = (~f[1]) >>> 0, fresh = down & ~d.down, rel = d.down & ~down;
        d.down = down;
        for (let n = 0; n < 32; n++) { if (fresh & (1 << n)) this._press(d, n); if (rel & (1 << n)) this._release(d, n); }
      }
    }
  }
}
ClickPad.LONG_MS = 450;
function parsePb(b) {   // minimale Protobuf-Auswertung: nur Varint-Felder (Wire-Typ 0), Rest wird übersprungen
  const out = {};
  let i = 0;
  const varint = () => { let v = 0, sh = 0; while (i < b.length) { const x = b[i++]; v += (x & 0x7f) * Math.pow(2, sh); sh += 7; if (!(x & 0x80)) break; } return v; };
  while (i < b.length) {
    const tag = varint(), wt = tag & 7, fn = tag >> 3;
    if (wt === 0) out[fn] = varint();
    else if (wt === 2) { const n = varint(); i += n; }
    else if (wt === 1) i += 8;
    else if (wt === 5) i += 4;
    else break;
  }
  return out;
}
