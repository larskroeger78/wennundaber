// Google Apps Script für das Sheet "miworu-Bugfixes" (Erweiterungen -> Apps Script).
// 1) Dieses Skript einfügen, SECRET unten durch einen langen Zufallswert ersetzen (denselben Wert in Vercel als REPORT_SECRET eintragen).
// 2) Bereitstellen -> Neue Bereitstellung -> Typ "Web-App": Ausführen als "Ich", Zugriff "Jeder". URL kopieren und in Vercel als REPORT_WEBHOOK_URL eintragen.
// Fahrtenprotokoll: Blatt "Fahrten" (eine Zeile je Fahrt: Start, Dauer, km, Status gestartet/läuft/Ziel erreicht/abgebrochen, Trainer, Bluetooth-Versuche und -Fehler)
// und Blatt "Bluetooth" (jeder Verbindungsversuch mit Ergebnis und Fehlertext). Beide werden automatisch angelegt bzw. um fehlende Spaltenköpfe ergänzt.
// Spaltenreihenfolge im Blatt: Fehlerart | Strecke | Position | Nachricht | Zeit | Gerät/Browser | Grafik | Trainer | Version | Kontakt | Status
const SECRET = 'HIER-LANGEN-ZUFALLSWERT-EINTRAGEN';
const FAHRTEN = 'Fahrten';
const BLUETOOTH = 'Bluetooth';
const FAHRT_KOPF = ['Zeit', 'Nickname', 'Strecke', 'Dauer (min)', 'km', 'Status', 'Trainer', 'BT-Versuche', 'BT-Fehler', 'Trainer-Abbrüche', 'Letzte BT-Meldung', 'Gerät/Browser', 'Sitzung', 'Fehlerprotokoll'];
const SHEET = 'Tabellenblatt1';   // Name des Blatts, falls umbenannt: hier anpassen

function safe(v) {   // verhindert, dass Text als Formel ausgeführt wird
  v = String(v == null ? '' : v);
  return /^[=+\-@]/.test(v) ? "'" + v : v;
}

function blatt(ss, name, kopf) {   // Blatt holen oder anlegen, Kopfzeile ergaenzen
  let sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  const r = sh.getRange(1, 1, 1, kopf.length);
  if (r.getValues()[0].join('|') !== kopf.join('|')) { r.setValues([kopf]).setFontWeight('bold'); sh.setFrozenRows(1); }
  return sh;
}

function doPost(e) {
  try {
    const d = JSON.parse(e.postData.contents);
    if (d.secret !== SECRET) return out({ ok: false });
    if (d.typ === 'fahrt') {   // Fahrtenprotokoll
      const ss = SpreadsheetApp.getActive();
      const art = d.art || 'start';
      if (art === 'ble') {   // Bluetooth-Ereignis: jeder Verbindungsversuch (auch Fehlschlaege vor dem Start)
        const bs = blatt(ss, BLUETOOTH, ['Zeit', 'Nickname', 'Gerät', 'Ergebnis', 'Fehler', 'Browser', 'Sitzung', 'Fehlerprotokoll']);
        bs.appendRow([new Date(), safe(d.name), safe(d.gerat), d.ok ? 'verbunden' : 'FEHLER', safe(d.fehler), safe(d.ua), safe(d.sid), safe(d.protokoll)]);
        return out({ ok: true });
      }
      const fs = blatt(ss, FAHRTEN, FAHRT_KOPF);
      if (art === 'start') {
        fs.appendRow([new Date(), safe(d.name), safe(d.route), '', '', 'gestartet', '', '', '', '', '', safe(d.ua), safe(d.sid), '']);
        return out({ ok: true });
      }
      // Ende / Zwischenstand: Zeile der Sitzung suchen und aktualisieren
      const hit = fs.getRange(2, 13, Math.max(1, fs.getLastRow() - 1), 1).createTextFinder(String(d.sid)).matchEntireCell(true).findNext();
      const werte = [Math.round(d.dauer / 6) / 10, d.km, safe(d.status), safe(d.trainer), d.tries, d.fails, d.drops, safe(d.last)];
      if (hit) {
        fs.getRange(hit.getRow(), 4, 1, 8).setValues([werte]);
        if (d.protokoll) fs.getRange(hit.getRow(), 14).setValue(safe(d.protokoll));
      } else fs.appendRow([new Date(), safe(d.name), safe(d.route)].concat(werte, ['', safe(d.sid), safe(d.protokoll)]));
      return out({ ok: true });
    }
    const sh = SpreadsheetApp.getActive().getSheetByName(SHEET) || SpreadsheetApp.getActiveSheet();
    sh.appendRow([safe(d.cat), safe(d.route), safe(d.pos), safe(d.msg), new Date(), safe(d.device), safe(d.gfx), safe(d.trainer), safe(d.ver), safe(d.contact), 'offen']);
    return out({ ok: true });
  } catch (err) {
    return out({ ok: false });
  }
}

function out(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
