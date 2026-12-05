/* Kochschule – Webapp v2 (Kochen + Ernährung)
   Keine Server, keine KI. Katalog: data/katalog.js (öffentlich). Persönliche Daten: localStorage dieses Geräts.
   Modul ernaehrung.js (vorher geladen): Profile, Ersteinrichtung, Ziele, Tagebuch, Bilder. */
'use strict';
const K = window.KATALOG || { rezepte: [], techniken: [], zutaten: [], quellen: {}, naehrstoffe: {} };
const APP_VERSION = '2.48.3';
const APP_BUILD = '202612051447';   // wird von tools/build-katalog.ps1 gesetzt (gleich der Version in sw.js)
const SCHEMA = 3;                   // Datenformat der persönlichen Daten; Änderungen nur über MIGRATIONEN unten
// Getrennte Profile nutzen eigene Speicherschlüssel: ?profil=test (Tests) oder ein unter „Profile“ gewähltes Profil.
const PROFIL = (new URLSearchParams(location.search).get('profil') || aktivesProfilId()).replace(/[^a-z0-9-]/gi, '').slice(0, 20);
const SPEICHER = 'kochschule.daten.v1' + (PROFIL ? '.' + PROFIL : '');
const TIMER_SPEICHER = 'kochschule.timer.v1' + (PROFIL ? '.' + PROFIL : '');
const ZWISCHEN_SPEICHER = SPEICHER + '.zwischenstaende';
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Lokales Datum (nicht UTC): sonst landen Einträge zwischen 0 und 1 Uhr (Sommerzeit: 0–2 Uhr) am Vortag
const isoLokal = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const heute = () => isoLokal(new Date());
// Kalendertag/Uhrzeit eines gespeicherten Zeitstempels (ISO mit „Z“) in Ortszeit; reine Datumsangaben bleiben unverändert
const tagVon = iso => { const s = String(iso || ''); if (s.length <= 10) return s; const d = new Date(s); return isNaN(d) ? s.slice(0, 10) : isoLokal(d); };
const zeitVon = iso => { const d = new Date(iso); return isNaN(d) ? String(iso || '').slice(11, 16) : d.toTimeString().slice(0, 5); };
const plusTage = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return isoLokal(d); };
const tageBis = iso => Math.round((new Date(iso + 'T12:00:00') - new Date(heute() + 'T12:00:00')) / 864e5);
const datumDE = iso => iso ? new Date(iso + 'T12:00:00').toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' }) : '';
const uid = p => p + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const zahlDE = (n, st = 0) => n == null || isNaN(n) ? '–' : Number(n).toLocaleString('de-DE', { maximumFractionDigits: st, minimumFractionDigits: 0 });

/* Katalog besteht aus drei Dateien desselben Builds. Fehlt ein Teil oder stammt er aus einem anderen Build,
   wird das unten im Kopf verständlich gemeldet (statt einer stillen, leeren Rezeptliste). Persönliche Daten sind davon nicht betroffen. */
const KATALOG_PROBLEM = (() => { const t = window.KATALOG_TEILE || {}; const p = [];
  if (!window.KATALOG) p.push('Grunddaten'); if (!K.rezepte || !K.rezepte.length) p.push('Rezepte'); if (!K.zutaten || !K.zutaten.length) p.push('Zutaten');
  ['rezepte', 'zutaten'].forEach(k => { if (t[k] && K.version && t[k] !== K.version && !p.includes(k === 'rezepte' ? 'Rezepte' : 'Zutaten')) p.push((k === 'rezepte' ? 'Rezepte' : 'Zutaten') + ' (anderer Stand)'); });
  // 2.44: Rezepte liegen in zwei Dateien (je < 10 MB zum Hochladen); fehlt Teil 2 oder ist er von einem anderen Stand, wird das gemeldet
  if (t.rezepte && !p.includes('Rezepte') && !p.includes('Rezepte (anderer Stand)') && t.rezepte2 !== t.rezepte) p.push(t.rezepte2 ? 'Rezepte (anderer Stand)' : 'Rezepte (Teil 2 fehlt)');
  return p.length ? p : null; })();
if (!K.rezepte) K.rezepte = []; if (!K.zutaten) K.zutaten = [];
/* ---------- Katalog-Indizes ---------- */
const R = {}; K.rezepte.forEach(r => { R[r.id] = r; });
const RN = {}; K.rezepte.forEach(r => { RN[r.datei] = r; });
const Z = {}; K.zutaten.forEach(z => { Z[z.id] = z; });
const ZN = {}; K.zutaten.forEach(z => { ZN[z.name] = z; (z.aliases || []).forEach(a => { if (!ZN[a]) ZN[a] = z; }); });
const T = {}; K.techniken.forEach(t => { T[t.id] = t; });
const TN = {}; K.techniken.forEach(t => { TN[t.name] = t; });
const arr = v => Array.isArray(v) ? v : (v == null || v === '' ? [] : [v]);

const BEREICHE = [['fruehstueck', 'Frühstück'], ['vorspeise', 'Vorspeise & Kleines'], ['suppe', 'Suppe & Eintopf'], ['salat', 'Salat & Bowl'], ['hauptgericht', 'Hauptgericht'], ['beilage', 'Beilage'], ['sauce', 'Sauce, Dip & Dressing'], ['snack', 'Snack'], ['dessert', 'Dessert'], ['backen', 'Backen']];
const BEREICH_NAME = Object.fromEntries(BEREICHE);
const RICHTUNGEN = [['schnell', 'schnell (≤ 30 Min.)'], ['wenig', 'wenig Aufwand'], ['fitness', 'fitnessgeeignet'], ['lernen', 'Neues lernen'], ['anspruchsvoll', 'anspruchsvoll']];
const GERAETE = { kochfeld: 'Kochfeld', backofen: 'Backofen', backblech: 'Backblech', auflaufform: 'Auflaufform', pfanne: 'Pfanne', deckel: 'Deckel (passend)', topf: 'Topf', reiskocher: 'Reiskocher', kochmesser: 'Kochmesser', schneidebrett: 'Schneidebrett', kuechenwaage: 'Küchenwaage', reibe: 'Reibe', sieb: 'Sieb', schneebesen: 'Schneebesen', kartoffelstampfer: 'Kartoffelstampfer/-presse', puerierstab: 'Pürierstab', kernthermometer: 'Kernthermometer', glaeser: 'Gläser/Förmchen', schuessel: 'Rührschüssel', backpapier: 'Backpapier', moerser: 'Mörser', sparschaeler: 'Sparschäler', nudelholz: 'Nudelholz', kelle: 'Schöpfkelle', pfannenwender: 'Pfannenwender', kochloeffel: 'Kochlöffel', gabel: 'Gabel', heissluftfritteuse: 'Heißluftfritteuse', wasserkocher: 'Wasserkocher', mikrowelle: 'Mikrowelle', eierkocher: 'Eierkocher', mixer: 'Standmixer', loeffel: 'Löffel', messbecher: 'Messbecher', dosenoeffner: 'Dosenöffner', wok: 'Wok', kuechenmaschine: 'Küchenmaschine', waffeleisen: 'Waffeleisen', dampfgarer: 'Dampfgarer', toaster: 'Toaster' };
const LADEN = ['Obst & Gemüse', 'Brot & Backwaren', 'Kühlregal: Milch, Eier, Käse', 'Fleisch & Fisch', 'Tiefkühl', 'Trockenware: Getreide, Nudeln, Hülsenfrüchte', 'Konserven & Gläser', 'Öl, Essig, Würzsaucen', 'Gewürze', 'Backzutaten & Süßes', 'Sonstiges'];
const LADEN_ID = { 'zut-dosentomaten': 6, 'zut-tomatenmark': 6, 'zut-kidneybohne': 6, 'zut-kapern': 6, 'zut-gemuesebruehe': 6, 'zut-petersilie': 0, 'zut-basilikum': 0, 'zut-himbeeren': 4, 'zut-weissbrot': 1, 'zut-butter': 2, 'zut-sahne': 2, 'zut-joghurt': 2, 'zut-griechischer-joghurt': 2, 'zut-parmesan': 2, 'zut-milch': 2, 'zut-sojasauce': 7, 'zut-apfelessig': 7, 'zut-rapsoel': 7, 'zut-olivenoel': 7, 'zut-honig': 9, 'zut-zucker': 9, 'zut-weizenmehl': 9, 'zut-speisestaerke': 9, 'zut-agar-agar': 9, 'zut-vanille': 9, 'zut-sonnenblumenkerne': 5, 'zut-ingwer': 0, 'zut-knoblauch': 0, 'zut-limette': 0, 'zut-zitrone': 0, 'zut-salz': 8, 'zut-pfeffer': 8 };
const LADEN_KAT = { gemuese: 0, obst: 0, milch: 2, ei: 2, fleisch: 3, fisch: 3, getreide: 5, huelsenfrucht: 5, fett: 7, gewuerz_kraut: 8, sonstiges: 10 };
const ladenbereich = zid => { if (zid in LADEN_ID) return LADEN_ID[zid]; const z = Z[zid]; return z && z.kategorie in LADEN_KAT ? LADEN_KAT[z.kategorie] : 10; };
const lagerortFuer = zid => { const b = ladenbereich(zid); return b === 4 ? 'tiefkuehler' : ([0, 2, 3].includes(b) ? 'kuehlschrank' : 'vorratsschrank'); };
const LAGER = { vorratsschrank: 'Vorratsschrank', kuehlschrank: 'Kühlschrank', tiefkuehler: 'Tiefkühler' };

/* ---------- Persönliche Daten ---------- */
function leer() {
  return { schema: SCHEMA, angelegt: heute(),
    einstellungen: { ausschluesse: null, geraete: null, geraete_hinweise: {}, grundvorrat: null, portionen: 2, hilfen_offen: true, ziele: { modus: 'keine' },
      person: {}, ernaehrungsweise: null, allergien: [], abneigungen: {}, budget: null, kochzeit: null, einrichtung: null },
    vorrat: [], auswahl: [], planung: { tage: '' }, einkauf: { abgehakt: {}, bestaetigt: {} }, einkaeufe: [],
    restportionen: [], tagebuch: [], kochprotokolle: [], fortschritt: {}, tage: {}, lebensmittel: [], anpassungen: {}, varianten: {}, kochbuch: { favoriten: [], kochen_wollen: [], sammlungen: [], zuletzt: [], variante_standard: {} }, mahlzeiten: [], training: { uebungen: [], routinen: [], einheiten: [], aktiv: null, koerpergewicht: [] }, letzter_export: null, geschrieben_von: null };
}
/* Datenformat-Updates: je Schritt eine Funktion „von Schema n auf n+1“. Vorher wird der unveränderte Stand
   als Zwischenstand gesichert. Nie Felder löschen, die eine ältere Version noch braucht. */
const MIGRATIONEN = {
  // 1 → 2: Vermerk, mit welcher App-Version zuletzt gespeichert wurde; Kochfortschritt bekommt Zeitstempel
  1: d => { d.geschrieben_von = null; Object.values(d.fortschritt || {}).forEach(f => { if (f && typeof f === 'object') { f.schritt = Number(f.schritt) || 0; if (!f.aktualisiert) f.aktualisiert = f.start || null; } }); },
  // 2 → 3: Profil/Ziele/Ernährung. Bestehende Nutzer werden NIE zur Einrichtung gezwungen; alte manuelle Ziele bleiben erhalten.
  2: d => {
    const e = d.einstellungen = d.einstellungen || {};
    const alt = e.ziele;
    if (alt && !alt.modus && ['kcal', 'protein', 'kh', 'fett'].some(k => alt[k] != null)) e.ziele = { modus: 'manuell', manuell: { kcal: alt.kcal ?? null, protein: alt.protein ?? null, kh: alt.kh ?? null, fett: alt.fett ?? null, ballaststoffe: null }, quelle: alt.quelle || '', geaendert_am: alt.gesetzt_am || null };
    else if (!alt || !alt.modus) e.ziele = { modus: 'keine' };
    e.person = e.person || {}; e.allergien = e.allergien || []; e.abneigungen = e.abneigungen || {};
    if (e.einrichtung == null) e.einrichtung = 'bestehend';
    d.tage = d.tage || {}; d.lebensmittel = d.lebensmittel || [];
    (d.tagebuch || []).forEach(t => { if (!t.einheit) t.einheit = 'Portion'; });
  }
};
// 2.46: Einkaufsverlauf aus 2.45.1 (einkauf.verlauf) in D.einkaeufe übernehmen – zusätzliches Feld, kein neues Schema; Posten bekommen eine Herkunft
function einkaufVerlaufUebernehmen(d) {
  const alt = d && d.einkauf && Array.isArray(d.einkauf.verlauf) ? d.einkauf.verlauf : null; if (!alt || !alt.length) return;
  d.einkaeufe = Array.isArray(d.einkaeufe) ? d.einkaeufe : [];
  alt.forEach(v => { if (!v || d.einkaeufe.some(x => x.id === v.id)) return;
    d.einkaeufe.push({ id: v.id, datum: v.datum, zeit: v.zeit || null, laden: v.haendler || null, bon: v.bon ?? null, geschaetzt: v.geschaetzt ?? null,
      posten: [...(v.posten || []).map(p => Object.assign({ herkunft: 'plan', menge: p.packungen && p.packung ? Math.round(p.packungen * p.packung) : null }, p)), ...(v.extra || []).map(x => ({ name: x.name, zutat: x.zutat || null, ref: null, herkunft: 'spontan', packungen: 1, packung: null, menge: null, einheit: 'g', preis: x.preis ?? null, preis_art: x.preis ? 'kasse' : null }))] }); });
  delete d.einkauf.verlauf;
}
function aufSchemaBringen(d) {
  if (!d || typeof d !== 'object' || typeof d.schema !== 'number' || d.schema < 1) return null;
  if (d.schema > SCHEMA) throw new Error('neuer');
  while (d.schema < SCHEMA) { MIGRATIONEN[d.schema](d); d.schema += 1; }
  einkaufVerlaufUebernehmen(d);
  return Object.assign(leer(), d, { einstellungen: Object.assign(leer().einstellungen, d.einstellungen || {}), einkauf: Object.assign(leer().einkauf, d.einkauf || {}) });
}
let ladeProblem = null, schreibschutz = false, migriert = null, istNeu = false;
function laden() {
  let roh = null;
  try { roh = localStorage.getItem(SPEICHER); } catch (e) { ladeProblem = 'Speicher nicht lesbar: ' + e.message; return leer(); }
  if (!roh) { istNeu = true; return leer(); }
  let d = null; try { d = JSON.parse(roh); } catch (e) { console.warn(e); }
  if (d && typeof d.schema === 'number' && d.schema > SCHEMA) {
    // Daten einer neueren App-Version (z. B. zweiter, noch alter Tab): anzeigen, aber nichts überschreiben
    schreibschutz = true;
    ladeProblem = 'Deine Daten stammen von einer neueren App-Version. Bitte unter Mehr aktualisieren – bis dahin speichert diese Version nichts.';
    return Object.assign(leer(), d, { einstellungen: Object.assign(leer().einstellungen, d.einstellungen || {}), einkauf: Object.assign(leer().einkauf, d.einkauf || {}) });
  }
  try {
    const von = d && d.schema;
    const neu = aufSchemaBringen(d);
    if (neu) { if (von < SCHEMA) { zwischenstandRoh(`vor Datenformat-Update (Schema ${von} → ${SCHEMA})`, roh); migriert = von; } return neu; }
  } catch (e) { console.warn(e); }
  // Unbekanntes Format: niemals verwerfen, ohne vorher eine unveränderte Kopie abzulegen
  const sk = SPEICHER + '.unlesbar-' + Date.now(); try { localStorage.setItem(sk, roh); } catch (e) { /* */ }
  ladeProblem = 'Gespeicherte Daten hatten ein unbekanntes Format. Eine unveränderte Kopie liegt im Browser unter „' + sk + '“. Bitte den Browser-Speicher nicht löschen.';
  return leer();
}
function zwischenstaende() { try { return JSON.parse(localStorage.getItem(ZWISCHEN_SPEICHER)) || []; } catch (e) { return []; } }
function zwischenstandRoh(grund, daten) {
  try { const z = zwischenstaende(); z.unshift({ zeit: new Date().toISOString(), grund, daten }); localStorage.setItem(ZWISCHEN_SPEICHER, JSON.stringify(z.slice(0, 6))); } catch (e) { console.warn('Zwischenstand', e); }
}
function zwischenstand(grund) { zwischenstandRoh(grund, JSON.stringify(D)); }
let D = laden();
let speicherFehler = false;
/* Essensplanung: Einträge an künftigen Tagen sind immer „geplant“. Geplante Einträge zählen nirgends als gegessen,
   bis sie mit „✓ gegessen“ bestätigt werden (auch nicht, wenn ihr Tag erreicht oder vorbei ist). */
function planNormalisieren(d) { const h = heute(); (d.tagebuch || []).forEach(e => { if (e.datum > h && !e.geplant) e.geplant = true; }); }
const istGegessen = e => !e.geplant;
/* „Heute planen“ (2.32): Ist der Schalter für heute an, werden ALLE neu entstandenen Einträge von heute als geplant gebucht –
   zentral nach jeder Änderung, damit jeder Buchungsweg (Suche, Marken, eigene Produkte, Vorlagen, Liste, „erneut“, frei) gleich behandelt wird.
   Ausnahmen: Restportionen und „Fertig gekocht“ sind tatsächlich gegessen. */
const heutePlanenAn = d => !!(d && d.einstellungen && d.einstellungen.heute_planen === heute());
function heutePlanenAnwenden(d, vorherIds) { if (!heutePlanenAn(d)) return; const h = heute();
  (d.tagebuch || []).forEach(e => { if (!vorherIds.has(e.id) && e.datum === h && !e.restportion && !e.kochprotokoll && !['restportion', 'kochen', 'fertig'].includes(e.quelle) && !e.gegessen_am) e.geplant = true; }); }
function speichern() {
  if (schreibschutz) { toast('Nicht gespeichert: Bitte zuerst die App aktualisieren (Mehr).'); navZaehler(); return; }
  D.geschrieben_von = { version: APP_VERSION, build: APP_BUILD };
  planNormalisieren(D);
  try { localStorage.setItem(SPEICHER, JSON.stringify(D)); speicherFehler = false; } catch (e) { speicherFehler = true; toast('Speichern fehlgeschlagen – bitte jetzt exportieren.'); }
  navZaehler();
}
const undoStapel = [];
function aendere(text, fn, { neuZeichnen = true } = {}) {
  undoStapel.push(JSON.stringify(D)); if (undoStapel.length > 25) undoStapel.shift();
  const zs = zwischenstaende(); if (!zs.length || tagVon(zs[0].zeit) !== heute()) zwischenstand('automatisch: erste Änderung des Tages');
  const vorherIds = new Set((D.tagebuch || []).map(e => e.id)); const vorherGeplant = new Set((D.tagebuch || []).filter(e => e.geplant).map(e => e.id));
  fn(D); heutePlanenAnwenden(D, vorherIds);
  const leer = typeof vorratBeimEintragen === 'function' ? vorratBeimEintragen(D, vorherIds, vorherGeplant) : [];   // 2.42 (C2): im selben Schritt → Rückgängig stellt den Vorrat wieder her
  speichern();
  /* Erfolg erst melden, wenn die Ansicht tatsächlich aufgebaut wurde (route() liefert false bei einem Darstellungsfehler) */
  const ok = neuZeichnen ? route() !== false : true;
  const regelHw = typeof tagesRegelHinweis === 'function' ? tagesRegelHinweis(vorherIds) : '';
  if (ok && !speicherFehler && (text || regelHw)) toast([text, regelHw].filter(Boolean).join(' – '), true);
  if (typeof ersetzenPruefen === 'function') ersetzenPruefen(vorherIds);
  if (leer && leer.length && typeof vorratLeerFragen === 'function') vorratLeerFragen(leer);
}
function rueckgaengig() { const s = undoStapel.pop(); if (!s) return; D = JSON.parse(s); speichern(); toast('Rückgängig gemacht'); route(); }

/* ---------- Rückfragen in der App statt Browser-Dialog (confirm) ----------
   bestaetigt(text): beim ersten Aufruf erscheint eine Rückfrage in der App und es wird false geliefert.
   Nach „Ja“ wird derselbe Knopf erneut ausgelöst; dieser zweite Durchlauf bekommt true. So bleibt der Ablauf jeder Aktion unverändert. */
let letzterKlick = null; let frageFreigabe = null;
document.addEventListener('click', ev => { if (!ev.target.closest('#frage')) letzterKlick = ev.target.closest('button, a, [data-a], input[type="checkbox"]'); }, true);
function bestaetigt(text, opt = {}) {
  if (frageFreigabe === text) { frageFreigabe = null; return true; }
  const b = letzterKlick;
  frageZeigen(text, () => { if (b && b.isConnected) { frageFreigabe = text; try { b.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window })); } finally { frageFreigabe = null; } } else toast('Die Ansicht hat sich geändert – bitte noch einmal tippen.'); }, opt);
  return false;
}
function frageZeigen(text, ja, { jaText = 'Ja, fortfahren', neinText = 'Abbrechen', gefahr = /lösch|verwerf|abbrech/i.test(text) } = {}) {
  let el = $('#frage'); if (!el) { el = document.createElement('div'); el.id = 'frage'; document.body.appendChild(el); }
  const vorher = document.activeElement;
  el.setAttribute('role', 'alertdialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'frage-text');
  el.innerHTML = `<div class="frage-karte"><p id="frage-text">${esc(text).replace(/\n/g, '<br>')}</p><div class="knopfreihe"><button type="button" class="haupt${gefahr ? ' gefahr' : ''}" data-frage="ja">${esc(jaText)}</button><button type="button" data-frage="nein">${esc(neinText)}</button></div></div>`;
  el.hidden = false; document.body.classList.add('frage-offen');
  const zu = () => { el.hidden = true; el.innerHTML = ''; document.body.classList.remove('frage-offen'); document.removeEventListener('keydown', taste, true); if (vorher && vorher.isConnected) try { vorher.focus(); } catch (e) { /* */ } };
  const taste = e => { if (e.key === 'Escape') { e.preventDefault(); zu(); } };
  document.addEventListener('keydown', taste, true);
  el.querySelector('[data-frage="ja"]').addEventListener('click', e => { e.stopPropagation(); zu(); ja(); });
  el.querySelector('[data-frage="nein"]').addEventListener('click', e => { e.stopPropagation(); zu(); });
  el.onclick = e => { if (e.target === el) zu(); };
  el.querySelector('[data-frage="nein"]').focus();
}

// Fehlerhinweis direkt an einem Feld (app-weit nutzbar)
function feldHinweis(el, text) {
  if (!el) { toast(text); return; } const lab = el.closest('label') || el.parentNode; let k = lab.querySelector('.feld-fehler');
  if (!k) { k = document.createElement('small'); k.className = 'feld-fehler'; k.setAttribute('role', 'alert'); lab.appendChild(k); }
  k.textContent = text || ''; k.hidden = !text; if (text) { el.setAttribute('aria-invalid', 'true'); el.focus(); } else el.removeAttribute('aria-invalid');
}

// Navigation während einer offenen Rückfrage: Rückfrage schließen (entspricht „Abbrechen“), nichts wird ausgeführt
window.addEventListener('hashchange', () => { const el = document.getElementById('frage'); if (el && !el.hidden) { el.hidden = true; el.innerHTML = ''; document.body.classList.remove('frage-offen'); frageFreigabe = null; } });

let toastZeit;
function toast(text, mitUndo = false) {
  const el = $('#toast'); el.innerHTML = `<span>${esc(text)}</span>` + (mitUndo ? '<button data-a="undo">Rückgängig</button>' : '');
  el.hidden = false; clearTimeout(toastZeit); toastZeit = setTimeout(() => { el.hidden = true; }, mitUndo ? 6000 : 3000);
}

/* ---------- Markdown (Teilmenge, wie im Vault genutzt) ---------- */
function linkHtml(ziel, alias) {
  const [name, anker] = ziel.split('#');
  if (name === 'Quellenverzeichnis' && anker) {
    const q = K.quellen[anker.replace(/^\^/, '')];
    if (q && q.url) return `<a class="q" href="${esc(q.url)}" target="_blank" rel="noopener" title="${esc(q.titel + (q.status ? ' – ' + q.status : ''))}">${esc(alias || 'Quelle')} ↗</a>`;
    return `<span class="q">${esc(alias || 'Quelle')}</span>`;
  }
  if (name === 'Mobility – Grundlagen' && anker) { const q = ((K.mobility || {}).quellen || {})[anker.replace(/^\^/, '')]; return q && q.url ? `<a class="q" href="${esc(q.url)}" target="_blank" rel="noopener" title="${esc(q.titel)}">${esc(alias || 'Quelle')} ↗</a>` : `<span class="q">${esc(alias || 'Quelle')}</span>`; }
  const text = alias || name;
  if (TN[name]) return `<a href="#/technik/${esc(TN[name].id)}">${esc(text)}</a>`;
  if (RN[name]) return `<a href="#/rezept/${esc(RN[name].id)}">${esc(text)}</a>`;
  if (ZN[name] && ZN[name].name === name) return `<a href="#/zutat/${esc(ZN[name].id)}">${esc(text)}</a>`;
  return esc(text);
}
function inline(s) {
  const links = [];
  s = s.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (m, a, b) => { links.push(linkHtml(a.trim(), b && b.trim())); return `\u0001${links.length - 1}\u0001`; });
  const ext = [];
  s = s.replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, (m, t, u) => { ext.push(`<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)} ↗</a>`); return `\u0002${ext.length - 1}\u0002`; });
  s = esc(s);
  s = s.replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/(^|[\s(„])\*([^*\s][^*]*?)\*(?=[\s).,;:!?“]|$)/g, '$1<i>$2</i>');
  s = s.replace(/⟦([^⟧]+)⟧/g, '<span class="skaliert">$1</span>').replace(/⟪ug⟫/g, '<span class="ug" title="Eigener Vorschlag ohne direkt gelesene Quelle">ungeprüft</span>');
  s = s.replace(/\u0001(\d+)\u0001/g, (m, i) => links[i]).replace(/\u0002(\d+)\u0002/g, (m, i) => ext[i]);
  return s;
}
const CALLOUT_TITEL = { danger: 'Sicherheit', warning: 'Achtung', tip: 'Tipp', info: 'Info', abstract: 'Überblick', question: 'Probieren', example: 'Beispiel' };
function md(text) {
  if (!text) return '';
  const zeilen = String(text).replace(/\r/g, '').split('\n');
  let html = '', i = 0;
  while (i < zeilen.length) {
    const z = zeilen[i];
    if (!z.trim()) { i++; continue; }
    const c = z.match(/^>\s*\[!(\w+)\]([+-]?)\s*(.*)$/);
    if (c) {
      const typ = c[1].toLowerCase(), fold = c[2], titel = c[3] || CALLOUT_TITEL[typ] || typ; const innen = []; i++;
      while (i < zeilen.length && /^>/.test(zeilen[i])) { innen.push(zeilen[i].replace(/^>\s?/, '')); i++; }
      const nieZu = typ === 'danger' || typ === 'question';
      const offen = fold !== '-' && (fold === '' || D.einstellungen.hilfen_offen || nieZu);
      if (fold && !nieZu) html += `<details class="callout c-${esc(typ)}"${offen ? ' open' : ''}><summary>${inline(titel)}</summary><div class="cb">${md(innen.join('\n'))}</div></details>`;
      else html += `<div class="callout c-${esc(typ)}"><div class="ct">${inline(titel)}</div><div class="cb">${md(innen.join('\n'))}</div></div>`;
      continue;
    }
    if (/^>/.test(z)) { const innen = []; while (i < zeilen.length && /^>/.test(zeilen[i])) { innen.push(zeilen[i].replace(/^>\s?/, '')); i++; } html += `<blockquote>${md(innen.join('\n'))}</blockquote>`; continue; }
    const h = z.match(/^(#{2,4})\s+(.*)$/);
    if (h) { const lv = Math.min(4, h[1].length + 1); html += `<h${lv}>${inline(h[2])}</h${lv}>`; i++; continue; }
    if (/^\|/.test(z)) {
      const rows = []; while (i < zeilen.length && /^\|/.test(zeilen[i])) { rows.push(zeilen[i]); i++; }
      const zellen = r => r.trim().replace(/^\||\|$/g, '').split('|').map(x => x.trim());
      const kopf = zellen(rows[0]); const body = rows.slice(rows[1] && /^\|[\s:|-]+\|?$/.test(rows[1].trim()) ? 2 : 1);
      html += `<div class="tabelle-wrap"><table><thead><tr>${kopf.map(x => `<th>${inline(x)}</th>`).join('')}</tr></thead><tbody>${body.map(r => `<tr>${zellen(r).map(x => `<td>${inline(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
      continue;
    }
    if (/^\s*([-*]|\d+\.)\s+/.test(z)) {
      const geordnet = /^\s*\d+\./.test(z); const items = [];
      while (i < zeilen.length && /^\s*([-*]|\d+\.)\s+/.test(zeilen[i])) {
        let it = zeilen[i].replace(/^\s*([-*]|\d+\.)\s+/, ''); i++;
        while (i < zeilen.length && /^\s{2,}\S/.test(zeilen[i]) && !/^\s*([-*]|\d+\.)\s+/.test(zeilen[i])) { it += ' ' + zeilen[i].trim(); i++; }
        it = it.replace(/^\[ \]\s*/, '☐ ').replace(/^\[x\]\s*/i, '☑ ');
        items.push(`<li>${inline(it)}</li>`);
      }
      html += geordnet ? `<ol>${items.join('')}</ol>` : `<ul>${items.join('')}</ul>`; continue;
    }
    const absatz = []; while (i < zeilen.length && zeilen[i].trim() && !/^(>|\||#{2,4}\s|\s*([-*]|\d+\.)\s)/.test(zeilen[i])) { absatz.push(zeilen[i].trim()); i++; }
    if (absatz.length) html += `<p>${inline(absatz.join(' '))}</p>`; else { html += `<p>${inline(z)}</p>`; i++; }
  }
  return html;
}

/* ---------- Mengen ---------- */
const BRUCH = [[0.25, '¼'], [1 / 3, '⅓'], [0.5, '½'], [2 / 3, '⅔'], [0.75, '¾']];
function fmtMenge(m, einheit) {
  if (m == null) return '';
  // Löffel, Stück, Bund usw.: Brüche lesbar (½ TL, 1 ¼ EL) statt „0,50“
  if (einheit && !/^(g|ml|kg|l)$/.test(einheit) && m > 0 && m < 20) { const g = Math.floor(m + 1e-9), r = m - g; if (r < 0.02) return String(g); const b = BRUCH.find(([w]) => Math.abs(r - w) < 0.02); if (b) return (g ? g + ' ' : '') + b[1]; }
  let st = 0; if (m < 10 && einheit !== 'g' && einheit !== 'ml') st = 1; if (m < 1) st = 2;
  if ((einheit === 'g' || einheit === 'ml') && m >= 50) m = Math.round(m / 5) * 5;
  return zahlDE(m, st);
}
function skaliereText(s, f) {
  if (!s || Math.abs(f - 1) < 1e-9) return s;
  return s.replace(/(\d+(?:[.,]\d+)?)(\s*)(kg|g|ml|l|EL|TL|Stück|Stk\.|Zehen?|Eier|Ei|Scheiben?|Dosen?|Prisen?)(?![a-zäöüß])/g, (m, n, sp, e) => {
    const v = parseFloat(n.replace(',', '.')) * f; return `⟦${fmtMenge(v, e)}${sp}${e}⟧`;
  });
}
function faktor(r, portionen) { return portionen / (Number(r.meta.portionen) || 1); }

/* ---------- Ableitungen je Rezept ---------- */
const istFleischFisch = z => z && (['fleisch', 'fisch'].includes(z.kategorie) || ['rind', 'gefluegel', 'schwein', 'fisch', 'gemischt'].includes(z.tier_herkunft));
// Nicht vegetarisch: Fleisch/Fisch oder ausdrücklich gekennzeichnet (z. B. Käse mit tierischem Lab)
const nichtVegetarisch = z => istFleischFisch(z) || (z && z.vegetarisch === false);
function rezeptInfo(r) {
  const m = r.meta; const zeilen = r.zutaten.filter(z => z.zutat && Z[z.zutat]); const zs = zeilen.map(z => Z[z.zutat]);
  // Vegetarisch nach den notwendigen Zutaten; optionale nicht-vegetarische Zutaten werden genannt („vegetarisch ohne …“)
  const nv = zeilen.filter(z => nichtVegetarisch(Z[z.zutat]));
  const veg = !nv.some(z => z.bedarf !== 'optional');
  const vegOhne = veg ? [...new Set(nv.map(z => Z[z.zutat].name))] : [];
  const vegUnklar = veg ? [...new Set(zeilen.filter(z => z.bedarf !== 'optional' && Z[z.zutat].vegetarisch === 'unklar').map(z => Z[z.zutat].name))] : [];
  const veganOhne = veg ? [...new Set(zeilen.filter(z => z.bedarf === 'optional' && Z[z.zutat].vegan !== true).map(z => Z[z.zutat].name))] : [];
  const pruefen = zs.filter(z => z.tier_herkunft === 'unbekannt' || /Gelatine|Schwein|tierisch|Herkunft|Fleisch|Alkohol/i.test(z.pruef_hinweis || ''));
  const kat = arr(m.kategorien);
  return { veg, vegOhne, vegUnklar, veganOhne, pruefen, kat, aktiv: Number(m.zeit_aktiv_min) || null, gesamt: Number(m.zeit_gesamt_min) || null, schwierigkeit: Number(m.schwierigkeit) || null };
}
/* Harte Filter: Ausschlüsse, Ernährungsweise, Allergien, „esse ich nie“ (Logik in ernaehrung.js) */
function ausgeschlossen(r) { return rezeptPruefung(r).hart; }
const GERAET_ARTIKEL = { mixer: 'einen Mixer oder Pürierstab', backofen: 'einen Backofen', kochfeld: 'ein Kochfeld', mikrowelle: 'eine Mikrowelle', reiskocher: 'einen Reiskocher', eierkocher: 'einen Eierkocher', heissluftfritteuse: 'eine Heißluftfritteuse', wasserkocher: 'einen Wasserkocher', wok: 'einen Wok', kuechenmaschine: 'eine Küchenmaschine', waffeleisen: 'ein Waffeleisen', dampfgarer: 'einen Dampfgarer', toaster: 'einen Toaster' };
// Grund eines Ausschlusses in Worten (erste harte Zutat → Gruppe): „enthalten Schwein“, „enthalten Fisch“ … sonst „passen nicht zu deinen Ausschlüssen“
function ausschlussGrund(r) {
  const aus = typeof effektiveAusschluesse === 'function' ? effektiveAusschluesse() : []; const name = { schwein: 'enthalten Schwein', rind: 'enthalten Rind', gefluegel: 'enthalten Geflügel', fisch: 'enthalten Fisch', meeresfruechte: 'enthalten Meeresfrüchte', alkohol: 'enthalten Alkohol', gemischt: 'enthalten Fleisch' };
  for (const z of r.zutaten) { const zz = Z[z.zutat]; if (!zz) continue; const g = [zz.tier_herkunft, ...arr(zz.ausschluss_gruppen)].find(x => aus.includes(x)); if (g) return name[g] || `enthalten ${g}`; if ((D.einstellungen.abneigungen || {})[zz.id] === 3) return `enthalten etwas, das du nie isst`; }
  return 'passen nicht zu Allergien bzw. Ernährungsweise';
}
/* 2.42.1 (A1): Ausgeblendet wird nur noch wegen echter Geräte. Kleinzeug (Schneidebrett, Schüssel, Sieb, Pfanne, Topf …) zählt immer
   als vorhanden – wer es wirklich nicht hat, sieht es im Rezept unter „Geräte“. Mixer und Pürierstab ersetzen einander. */
const ECHTE_GERAETE = ['kochfeld', 'backofen', 'mikrowelle', 'mixer', 'puerierstab', 'reiskocher', 'eierkocher', 'heissluftfritteuse', 'wasserkocher', 'wok', 'kuechenmaschine', 'waffeleisen', 'dampfgarer', 'toaster'];
const GERAET_ERSATZ = { mixer: ['mixer', 'puerierstab'], puerierstab: ['puerierstab', 'mixer'] };
// Grundausstattung, die immer als vorhanden gilt (nur zur Anzeige und für die einmalige Ergänzung gespeicherter Listen)
const GERAETE_IMMER = ['schneidebrett', 'kochmesser', 'schuessel', 'gabel', 'loeffel', 'kochloeffel', 'pfannenwender', 'schneebesen', 'sieb', 'pfanne', 'topf', 'deckel', 'reibe', 'messbecher', 'backpapier', 'dosenoeffner', 'backblech', 'auflaufform', 'kuechenwaage', 'sparschaeler', 'kelle', 'kartoffelstampfer', 'glaeser'];
function geraeteMigration2421() {
  const e = D.einstellungen; if (!Array.isArray(e.geraete) || e.geraete_grund_2421) return;
  const fehlt = GERAETE_IMMER.filter(g => !e.geraete.includes(g));
  aendere(null, d => { d.einstellungen.geraete = [...d.einstellungen.geraete, ...fehlt]; d.einstellungen.geraete_grund_2421 = true; }, { neuZeichnen: false });
  if (fehlt.length) setTimeout(() => { toast('Geräteliste aktualisiert – Grundausstattung zählt jetzt immer.'); const t = document.getElementById('toast'); if (t) t.insertAdjacentHTML('beforeend', '<a class="knopf klein still" href="#/einstellungen">Ansehen</a>'); }, 400);
}
document.addEventListener('click', ev => { const b = ev.target.closest('[data-a="geraet-hab-ich"]'); if (!b) return; const g = b.dataset.v;
  aendere(`${GERAETE[g] || g} ergänzt – Rezepte damit werden wieder gezeigt`, d => { d.einstellungen.geraete = [...new Set([...arr(d.einstellungen.geraete), g])]; }); });
function geraeteFehlen(r) {
  const g = typeof aktiveGeraete === 'function' ? aktiveGeraete() : D.einstellungen.geraete; if (!g) return null;   // 2.37: Geräte am heutigen Ort
  return [...new Set(arr(r.meta.geraete_noetig).filter(x => ECHTE_GERAETE.includes(x) && !(GERAET_ERSATZ[x] || [x]).some(y => g.includes(y))).map(x => x === 'puerierstab' ? 'mixer' : x))];
}
// 2.48: Vorlieben aus dem Profil – „seltener“ bis Datum (herabstufen, nicht ausschließen) und „immer im Haus“ (nur nach „leer“ auf die Einkaufsliste)
function seltenerBis(zid, tag = heute()) { const s = zid && (D.einstellungen.seltener || {})[zid]; return s && s.bis && tag <= s.bis ? s.bis : ''; }
const immerDa = zid => !!zid && arr(D.einstellungen.immer_da).includes(zid);
// „leer“ gilt, bis wieder etwas davon in den Vorrat kommt (erfasst nach dem Leer-Datum) oder „wieder da“ getippt wird
function immerLeer(zid) { const l = (D.einstellungen.immer_leer || {})[zid]; return !!l && !arr(D.vorrat).some(v => v.zutat === zid && String(v.erfasst || '') > l); }
function vorratMenge(zid) {
  if (immerDa(zid)) return immerLeer(zid) ? { vorhanden: false, menge: 0, unbekannt: false, reicht: false, leer: true } : { vorhanden: true, menge: 0, unbekannt: true, reicht: true, immer: true };
  let menge = 0, unbekannt = false, vorhanden = false, reicht = false;
  for (const v of D.vorrat) {
    if (v.zutat !== zid) continue;
    if (v.verbrauchsdatum && tageBis(v.verbrauchsdatum) < 0) continue;
    vorhanden = true; if (v.menge == null || v.menge === '') { unbekannt = true; if (v.reicht) reicht = true; } else menge += Number(v.menge);
  }
  // 2.39: „reicht“ = ohne Mengenangabe, aber laut dir genug da (z. B. Salz, Öl, Gewürze) – die Einkaufsliste fragt dann nicht nach
  return { vorhanden, menge, unbekannt, reicht };
}
function prioritaetsZutaten() {
  const ids = new Set();
  for (const v of D.vorrat) {
    const bald = v.prioritaet === 'bald' || v.prioritaet === 'dringend' || (v.verbrauchsdatum && tageBis(v.verbrauchsdatum) <= 2 && tageBis(v.verbrauchsdatum) >= 0) || v.geoeffnet;
    if (bald) ids.add(v.zutat);
  }
  return ids;
}
function letzteKochung(rid) { const p = D.kochprotokolle.filter(k => k.rezept === rid).sort((a, b) => b.datum.localeCompare(a.datum))[0]; return p || null; }
function tagesSumme(tag) {
  const s = { kcal: 0, protein: 0, kh: 0, fett: 0, eintraege: 0, unvollstaendig: false };
  D.tagebuch.filter(e => e.datum === tag && istGegessen(e)).forEach(e => { s.eintraege++; for (const k of ['kcal', 'protein', 'kh', 'fett']) { if (e.naehr && e.naehr[k] != null) s[k] += e.naehr[k]; else s.unvollstaendig = true; } if (e.status === 'unvollstaendig') s.unvollstaendig = true; });
  return s;
}
function bewerte(r, filter) {
  const info = rezeptInfo(r); const gruende = []; let punkte = 0;
  const notw = r.zutaten.filter(z => z.zutat && z.bedarf === 'notwendig');
  const fehlend = []; let vorhanden = 0;
  notw.forEach(z => { const v = vorratMenge(z.zutat); if (v.vorhanden) vorhanden++; else fehlend.push(Z[z.zutat] ? Z[z.zutat].name : z.text); });
  if (D.vorrat.length) {
    if (!fehlend.length) { gruende.push(['gut', 'Alles Notwendige im Vorrat']); punkte += 40; }
    else if (fehlend.length <= 2) { gruende.push(['info', 'fehlt: ' + fehlend.join(', ')]); punkte += 25 * vorhanden / Math.max(1, notw.length); }
    else { gruende.push(['', `${fehlend.length} Zutaten fehlen`]); punkte += 20 * vorhanden / Math.max(1, notw.length); }
    const prio = prioritaetsZutaten(); const nutzt = [...new Set(r.zutaten.filter(z => prio.has(z.zutat)).map(z => Z[z.zutat].name))];
    if (nutzt.length) { gruende.push(['akzent', 'verbraucht ' + nutzt.join(', ')]); punkte += 20; }
  }
  if (info.aktiv) gruende.push(['', `aktiv ${info.aktiv} Min.` + (info.gesamt ? ` · gesamt ${info.gesamt} Min.` : '')]);
  if (r.meta.vorkochen_kuehlschrank === 'ja') gruende.push(['', `vorkochbar · Kühlschrank ${r.meta.kuehl_max_tage || '2'} Tage`]);
  const lk = letzteKochung(r.id);
  if (lk) { const tage = -tageBis(lk.datum); gruende.push(['', tage === 0 ? 'heute gekocht' : `zuletzt vor ${tage} Tagen gekocht`]); if (tage < 4) punkte -= 10; if (lk.nochmal === 'ja') { gruende.push(['gut', 'wolltest du wieder kochen']); punkte += 10; } if (lk.nochmal === 'nein') punkte -= 15; }
  else if (filter.richtung.includes('lernen')) { gruende.push(['info', 'neu für dich']); punkte += 5; }
  const z = aktuelleZiele(); const np = r.naehrwerte.pro_portion;
  if (z && z.kcal && np.kcal != null) {
    const s = tagesSumme(heute()); const rest = Number(z.kcal) - s.kcal;
    if (s.eintraege && np.kcal <= rest) { gruende.push(['info', `passt in dein restliches Tagesziel (laut Protokoll)`]); punkte += 5; }
  }
  const pr = rezeptPruefung(r);
  if (pr.malus) { punkte -= pr.malus; gruende.push(['', 'enthält ' + pr.abneigung.join(', ')]); }
  if (pr.warn.length) gruende.unshift(['warn', 'Allergene: Etikett prüfen']);
  const kz = Number(D.einstellungen.kochzeit); if (kz && info.aktiv && info.aktiv <= kz) punkte += 5;
  for (const rt of filter.richtung) if (passtRichtung(r, info, rt)) punkte += 15;
  return { info, gruende, punkte, fehlend };
}
function passtRichtung(r, info, rt) { return EIGENSCHAFT[rt] ? EIGENSCHAFT[rt][2](r, info) : true; }

/* ---------- Router ---------- */
const filterZustand = { bereich: '', kuechen: [], richtung: [], maxGesamt: '', maxAktiv: '', suche: '', ohneGeraete: false };
const FILTER_SPEICHER = 'kochschule.filter.v1' + (PROFIL ? '.' + PROFIL : '');
try { Object.assign(filterZustand, JSON.parse(localStorage.getItem(FILTER_SPEICHER)) || {}); } catch (e) { /* gemerkte Filter sind nur Komfort */ }
// 2.44: Merkmal „zum Mitnehmen“ heißt jetzt `arbeit` (gemerkte Filter umstellen, unbekannte Schlüssel verwerfen)
if (Array.isArray(filterZustand.richtung)) filterZustand.richtung = [...new Set(filterZustand.richtung.map(x => x === 'mitnehmen' ? 'arbeit' : x))].filter(x => typeof EIGENSCHAFT === 'undefined' || EIGENSCHAFT[x]);
const scrollPos = {};
/* Bereich der App (für Akzentfarbe): Kochen warm, Ernährung ruhig, Training konzentriert */
const BEREICH_VON_SEITE = { tagebuch: 'ernaehrung', ziele: 'ernaehrung', produkte: 'ernaehrung', training: 'training' };
/* „Weitermachen“: laufendes Kochen, laufendes Training, bald fällige Restportionen */
// Nur Laufendes aus dem eigenen Bereich groß zeigen; anderes als eine dezente Zeile. In Mentality nichts davon (Ruhe beim Üben).
function weitermachenHtml(haupt) {
  if (haupt === 'mentality') return '';
  const teile = []; const fremd = [];
  if (haupt !== 'food') { const n = Object.keys(D.fortschritt || {}).filter(id => R[id]).length; if (n) fremd.push(`<a href="#/kochen/${esc(Object.keys(D.fortschritt).find(id => R[id]))}">${n === 1 ? 'Kochvorgang' : n + ' Kochvorgänge'}</a>`); }
  if (haupt !== 'training' && D.training && D.training.aktiv) fremd.push(`<a href="#/training/einheit">Training</a>`);
  if (haupt !== 'mobility' && D.mobility && D.mobility.lauf) fremd.push(`<a href="#/mobility/lauf">Mobility-Routine</a>`);
  // Laufender Kochvorgang als Karte: Name darf umbrechen (max. 2 Zeilen), „Abbrechen“ bleibt als eigener, gut treffbarer Knopf sichtbar
  if (haupt === 'food') Object.entries(D.fortschritt || {}).forEach(([rid, fo]) => { const r = R[rid]; if (r) teile.push(`<div class="weiter-karte"><a class="weiter-haupt" href="#/kochen/${esc(rid)}">${ico('flamme')}<span class="weiter-text"><span class="leise klein">Weiter kochen · Schritt ${fo.schritt + 1} von ${r.schritte.length}</span><span class="weiter-titel">${esc(kurztitel(r.titel))}</span></span></a><button class="weiter-abbruch" data-a="fortschritt-weg" data-v="${esc(rid)}" aria-label="Kochvorgang ${esc(kurztitel(r.titel))} abbrechen">Abbrechen</button></div>`); });
  if (haupt === 'training' && D.training && D.training.aktiv) { const e = (D.training.einheiten || []).find(x => x.id === D.training.aktiv); teile.push(`<a class="weiter-chip" href="#/training/${e && e.fuehrung ? 'fuehrung' : 'einheit'}">${ico('hantel', 'klein')} Training fortsetzen</a>`); }
  if (haupt === 'mobility' && D.mobility && D.mobility.lauf) teile.push(`<a class="weiter-chip" href="#/mobility/lauf">${ico('dehnen', 'klein')} Mobility-Routine fortsetzen</a>`);
  if (haupt === 'food') D.restportionen.filter(p => p.portionen > 0 && p.verbrauchen_bis && tageBis(p.verbrauchen_bis) <= 1 && tageBis(p.verbrauchen_bis) >= 0).forEach(p => teile.push(`<a class="weiter-chip" href="#/vorrat">${ico('portion', 'klein')} ${esc(kurztitel(p.titel))}: ${tageBis(p.verbrauchen_bis) === 0 ? 'heute' : 'bis morgen'} essen</a>`));
  return (teile.length ? `<div class="weitermachen" role="region" aria-label="Weitermachen">${teile.join('')}</div>` : '') + (fremd.length ? `<p class="leise klein weiter-fremd">Läuft noch: ${fremd.join(' · ')}</p>` : '');
}
// 2.38: kein drittes Segment mehr – Unterseiten von „Planen“ (Kochplan, Gerichte) und „Einkauf“ (Preise, Vorrat) haben nur einen Zurück-Link
function planTabs(akt) { const zu = akt === 'planung' || akt === 'auswahl' ? ['#/planen', 'Planen'] : akt === 'preise' || akt === 'vorrat' ? ['#/einkauf', 'Einkauf'] : null;
  return zu ? `<p class="zurueck-link klein"><a href="${zu[0]}">${ico('zurueck', 'klein')} ${zu[1]}</a></p>` : ''; }
/* ---------- Drei Hauptbereiche: Food · Training · Mobility – mit Unterreitern und Fortsetzen-Anzeige ---------- */
const FOOD_SEITEN = ['entdecken', 'jetzt', 'meinkochbuch', 'date', 'ablauf', 'preise', 'rezept', 'kochen', 'fertig', 'auswahl', 'einkauf', 'einkaeufe', 'planung', 'planen', 'vorrat', 'tagebuch', 'ziele', 'produkte', 'zutat', 'technik', 'lieblinge', 'baukasten'];
function hauptBereich(seite) { return seite === 'heute' ? 'heute' : FOOD_SEITEN.includes(seite) ? 'food' : seite === 'training' ? 'training' : seite === 'mobility' ? 'mobility' : seite === 'mentality' ? 'mentality' : ''; }
const UNTERREITER = {
  // 2.38: vier Reiter; „Lernen“ steckt in „Rezepte“ (Chip „Kochen lernen“), „Vorrat“ und „Preise“ in „Einkauf“, Kochplan und Gerichte in „Planen“
  food: [['tagebuch', '#/tagebuch', 'Tagebuch'], ['planen', '#/planen', 'Planen'], ['einkauf', '#/einkauf', 'Einkauf'], ['entdecken', '#/entdecken', 'Rezepte']],
  training: [['', '#/training', 'Übersicht'], ['plaene', '#/training/plaene', 'Pläne'], ['uebungen', '#/training/uebungen', 'Übungen'], ['verlauf', '#/training/verlauf', 'Verlauf'], ['cardio', '#/training/cardio', 'Cardio']],
  mobility: [['', '#/mobility', 'Routinen'], ['plan', '#/mobility/plan', 'Mein Plan'], ['verlauf', '#/mobility/verlauf', 'Verlauf']],
  mentality: [['', '#/mentality', 'Start'], ['werkzeuge', '#/mentality/werkzeuge', 'Werkzeuge'], ['journal', '#/mentality/journal', 'Journal'], ['verlauf', '#/mentality/verlauf', 'Verlauf']]
};
function kopfLeiste(seite, a) {
  const haupt = hauptBereich(seite);
  const zeigeReiter = (haupt === 'food' && (['entdecken', 'tagebuch', 'planen', 'auswahl', 'einkauf', 'einkaeufe', 'planung', 'vorrat', 'preise'].includes(seite) || (seite === 'meinkochbuch' && a === 'lernen'))) || (haupt === 'training' && (!a || ['plaene', 'uebungen', 'verlauf', 'cardio'].includes(a))) || (haupt === 'mobility' && (!a || ['plan', 'verlauf'].includes(a))) || (haupt === 'mentality' && (!a || ['werkzeuge', 'journal', 'verlauf'].includes(a)));
  if (!zeigeReiter) return '';
  const akt = haupt === 'food' ? (seite === 'auswahl' || seite === 'planung' ? 'planen' : seite === 'vorrat' || seite === 'preise' || seite === 'einkaeufe' ? 'einkauf' : seite === 'meinkochbuch' || seite === 'lieblinge' || seite === 'baukasten' ? 'entdecken' : seite) : (a || '');
  const nAusw = D.auswahl.length;
  return `${seite === 'kochen' ? '' : weitermachenHtml(haupt)}<nav class="unterreiter" aria-label="${{ food: 'Food', training: 'Training', mobility: 'Mobility', mentality: 'Mentality' }[haupt]}">${UNTERREITER[haupt].map(([k, href, n]) => [k, href, k === 'entdecken' && typeof nicoAn === 'function' && nicoAn() ? 'Deine Gerichte' : n]).map(([k, href, n]) => `<a href="${href}" ${k === akt ? 'aria-current="page"' : ''}>${n}${k === 'einkauf' && nAusw ? ` <b class="zaehl">${nAusw}</b>` : ''}</a>`).join('')}</nav>`;
}
/* Darstellung Hell/Dunkel/Wie Gerät – je Gerät (reine Anzeige-Vorliebe, keine persönlichen Daten); früh gesetzt im Kopf von index.html */
const FARBE_SPEICHER = 'kochschule.farbe.v1';
function farbeWahl() { try { const f = localStorage.getItem(FARBE_SPEICHER); return f === 'hell' || f === 'dunkel' ? f : 'system'; } catch (e) { return 'system'; } }
function farbeAnwenden(f) {
  const r = document.documentElement; if (f === 'hell' || f === 'dunkel') r.dataset.farbe = f; else delete r.dataset.farbe;
  const dunkel = f === 'dunkel' || (f !== 'hell' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
  document.querySelectorAll('meta[name="theme-color"]').forEach(m => { if (f === 'system') { m.content = /dark/.test(m.media) ? '#171412' : '#fbf8f3'; } else m.content = dunkel ? '#171412' : '#fbf8f3'; });
}
/* Start-Animation: Fischtomate schwimmt groß durchs Bild und an ihren Platz neben „Fitomat“.
   Einmal je App-Start (Sitzung), überspringbar per Tippen, aus bei „Bewegung reduzieren“ oder per Schalter. */
const INTRO_AUS = 'kochschule.intro-aus.v1';
function introAn() { try { return localStorage.getItem(INTRO_AUS) !== '1'; } catch (e) { return true; } }
const FISCH_SVG = `<svg class="intro-fisch" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 100">
  <g class="schwanz"><path d="M36,56 C27,46 19,36 5,29 C8,42 13,50 20,56 C13,62 8,70 5,83 C19,76 27,66 36,56 Z" fill="#3E9B4F"/><path d="M32,56 C24,50 17,43 10,38 C13,46 16,51 21,56 C16,61 13,66 10,74 C17,69 24,62 32,56 Z" fill="#57B565"/></g>
  <ellipse cx="68" cy="57" rx="38" ry="32" fill="#E3402B"/><path d="M102,66 C94,86 50,95 32,68 C40,82 80,90 102,66 Z" fill="#B92E1E" opacity="0.55"/>
  <path d="M82,31 C90,46 90,68 81,84" fill="none" stroke="#C3321F" stroke-width="2.4" stroke-linecap="round" opacity="0.8"/><path d="M54,30 C46,45 46,68 55,84" fill="none" stroke="#C3321F" stroke-width="2.4" stroke-linecap="round" opacity="0.55"/>
  <ellipse cx="76" cy="38" rx="10" ry="5" transform="rotate(24 76 38)" fill="#fff" opacity="0.38"/>
  <path d="M68,30 C74,26 82,24 89,26 C82,21 75,21 70,24 C72,18 77,13 82,11 C74,12 69,17 67,23 C64,17 58,13 51,13 C57,17 62,21 64,25 C58,22 50,22 44,26 C51,26 60,27 65,31 Z" fill="#3E9B4F"/>
  <path d="M68,24 C69,18 67,12 62,8" fill="none" stroke="#2F7D3C" stroke-width="3.2" stroke-linecap="round"/>
  <path class="flosse" d="M70,68 C65,61 56,61 52,69 C59,73 66,73 70,68 Z" fill="#3E9B4F"/>
  <circle cx="92" cy="49" r="7.5" fill="#fff"/><circle cx="93.5" cy="49.5" r="3.8" fill="#1f1a17"/><circle cx="94.7" cy="48" r="1.3" fill="#fff"/>
  <path d="M105,62 Q101,66 96,62" fill="none" stroke="#5a1a10" stroke-width="2.4" stroke-linecap="round"/></svg>`;
/* Schwimmbahn (Fisch schaut im Ruhezustand nach rechts):
   A) groß von links nach rechts durchs Bild, in Wellen  ·  B) Wende (dreht sich um)  ·  C) kopfvoran zum Logo-Platz, dabei kleiner
   D) am Platz umdrehen, sodass er wieder nach rechts schaut. Kopf zeigt immer in Schwimmrichtung, Körper neigt sich mit. */
function logoIntro() {
  if (!introAn() || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
  try { if (sessionStorage.getItem('fitomat-intro')) return; sessionStorage.setItem('fitomat-intro', '1'); } catch (e) { /* */ }
  const ziel = document.querySelector('.marke-logo'); if (!ziel || !window.requestAnimationFrame) return;
  const ov = document.createElement('div'); ov.className = 'intro'; ov.setAttribute('aria-hidden', 'true'); ov.innerHTML = `<div class="intro-bg"></div>${FISCH_SVG}`; document.body.appendChild(ov);
  const f = ov.querySelector('.intro-fisch'), bg = ov.querySelector('.intro-bg'); const W = innerWidth, H = innerHeight; const fw = Math.min(W * 0.6, 300), fh = fw * 100 / 120;
  Object.assign(f.style, { width: fw + 'px', height: fh + 'px', transformOrigin: '50% 50%' }); ziel.style.visibility = 'hidden';
  const r = ziel.getBoundingClientRect(); const s = r.width / fw; const tx = r.left + r.width / 2, ty = r.top + r.height / 2;
  const cy = H * 0.46, wende = W * 0.64; const dauer = 4600;
  const sanft = x => 0.5 - Math.cos(Math.PI * Math.min(1, Math.max(0, x))) / 2; const lerp = (a, b, x) => a + (b - a) * x;
  const lage = u => {   // u: 0…1 → Mittelpunkt, Größe, Blickrichtung (+1 rechts, −1 links)
    if (u < 0.42) { const a = u / 0.42; return { x: lerp(-fw * 0.7, wende, sanft(a)), y: cy + 22 * Math.sin(a * Math.PI * 2.5), sc: 1, fx: 1 }; }
    if (u < 0.55) { const b = (u - 0.42) / 0.13; return { x: wende + 16 * Math.sin(b * Math.PI), y: cy - 10 * Math.sin(b * Math.PI), sc: 1, fx: Math.cos(b * Math.PI) }; }
    if (u < 0.9) { const c = sanft((u - 0.55) / 0.35); const kx = W * 0.32, ky = cy - H * 0.22;   // Bogen nach oben links
      const x = (1 - c) * (1 - c) * wende + 2 * (1 - c) * c * kx + c * c * tx, y0 = (1 - c) * (1 - c) * cy + 2 * (1 - c) * c * ky + c * c * ty;
      return { x, y: y0 + 14 * (1 - c) * Math.sin(c * Math.PI * 2.5), sc: lerp(1, s, Math.pow(c, 1.4)), fx: -1 }; }
    const d = sanft((u - 0.9) / 0.1); return { x: tx, y: ty, sc: s, fx: -Math.cos(d * Math.PI) };
  };
  let t0 = null, vor = null, laeuft = true; const blasen = [0.16, 0.27, 0.36, 0.66];
  const bild = (t) => {
    if (!laeuft) return; if (t0 == null) t0 = t; const u = Math.min(1, (t - t0) / dauer); const l = lage(u);
    let rot = 0; if (vor && u < 0.9) { const vx = l.x - vor.x, vy = l.y - vor.y; if (Math.abs(vx) + Math.abs(vy) > 0.3) { const w = Math.atan2(-vy, Math.abs(vx)) * 180 / Math.PI; rot = Math.max(-16, Math.min(16, (l.fx >= 0 ? -w : w) * 0.6)); } }
    const glatt = vor ? lerp(vor.rot, rot, 0.12) : rot; vor = { x: l.x, y: l.y, rot: glatt };
    const breiteFx = Math.abs(l.fx) < 0.08 ? 0.08 * Math.sign(l.fx || 1) : l.fx;   // beim Wenden nie ganz flach
    f.style.transform = `translate(${l.x - fw / 2}px, ${l.y - fh / 2}px) rotate(${glatt * (u >= 0.9 ? 1 - (u - 0.9) / 0.1 : 1)}deg) scale(${l.sc * breiteFx}, ${l.sc})`;
    bg.style.opacity = u < 0.7 ? 1 : Math.max(0, 1 - (u - 0.7) / 0.22);
    while (blasen.length && u >= blasen[0]) { blasen.shift(); const g = 7 + Math.random() * 7; const b = document.createElement('span'); b.className = 'blase';
      Object.assign(b.style, { width: g + 'px', height: g + 'px', left: (l.x + Math.sign(l.fx || 1) * fw * 0.4 * l.sc) + 'px', top: (l.y + fh * 0.05 * l.sc) + 'px' }); ov.appendChild(b);
      b.animate([{ transform: 'translate(0,0) scale(.6)', opacity: 0.85 }, { transform: `translate(${Math.sign(l.fx || 1) * 10}px, ${-80 - Math.random() * 40}px) scale(1)`, opacity: 0 }], { duration: 1300, easing: 'ease-out', fill: 'forwards' }); }
    if (u < 1) requestAnimationFrame(bild); else ende();
  };
  const ende = () => { if (!laeuft) return; laeuft = false; ziel.style.visibility = ''; ov.remove(); };
  ov.addEventListener('click', ende, { once: true });
  requestAnimationFrame(bild);
  setTimeout(() => { if (t0 == null) ende(); }, 450);   // keine Bilder (z. B. im Hintergrund geöffnet) → nichts verdecken
  setTimeout(ende, dauer + 2000);   // Sicherheitsnetz
}
document.addEventListener('change', ev => { const b = ev.target; if (!b.dataset || b.dataset.a !== 'intro-schalter') return;
  try { if (b.checked) localStorage.removeItem(INTRO_AUS); else localStorage.setItem(INTRO_AUS, '1'); } catch (e) { /* */ } toast(b.checked ? 'Start-Animation an' : 'Start-Animation aus'); });
function farbeSetzen(f) { try { if (f === 'system') localStorage.removeItem(FARBE_SPEICHER); else localStorage.setItem(FARBE_SPEICHER, f); } catch (e) { /* privates Fenster: gilt bis zum Schließen */ } farbeAnwenden(f); }
farbeAnwenden(farbeWahl());
/* 2.35: Nie mitten in einem Tipp neu zeichnen. Ändert man ein Feld und tippt direkt auf einen Knopf, feuert „change“ (beim Verlassen
   des Felds) zwischen Finger-runter und Klick. Würde die Ansicht dann neu gezeichnet, ginge der Klick ins Leere (Knopf ersetzt).
   Solange ein Zeiger gedrückt ist, wird das Neuzeichnen bis direkt nach dem Klick aufgeschoben; Tastatur/„Fertig“ zeichnen sofort. */
let zeigerAktiv = false, zeigerWarte = [], zeigerTimer = null;
function nachTipp(fn) { if (!zeigerAktiv) return fn(); if (!zeigerWarte.includes(fn)) zeigerWarte.push(fn); }
function zeigerFrei() { zeigerAktiv = false; clearTimeout(zeigerTimer); const l = zeigerWarte; zeigerWarte = []; l.forEach(f => { try { f(); } catch (e) { console.error(e); } }); }
document.addEventListener('pointerdown', () => { zeigerAktiv = true; clearTimeout(zeigerTimer); zeigerTimer = setTimeout(zeigerFrei, 2500); }, true);
document.addEventListener('pointerup', () => { clearTimeout(zeigerTimer); zeigerTimer = setTimeout(zeigerFrei, 500); }, true);
document.addEventListener('pointercancel', () => zeigerFrei(), true);
document.addEventListener('click', () => { if (!zeigerAktiv && !zeigerWarte.length) return; zeigerAktiv = false; setTimeout(zeigerFrei, 0); }, true);
function route() {
  if (zeigerAktiv) { nachTipp(route); return; }
  rezepteAktualisieren();   // angepasste Mengen (nur für diesen Kochvorgang) wirken überall über R
  const h = location.hash.replace(/^#\/?/, '') || 'heute';   // 2.33: Startseite „Heute“
  const [seite, a, b] = h.split('/');
  document.body.classList.toggle('kochen', seite === 'kochen');
  const kf = (D.einstellungen && D.einstellungen.kochmodus_farbe) || 'hell';   // Standard hell, wählbar
  document.body.classList.toggle('koch-hell', kf === 'hell'); document.body.classList.toggle('koch-dunkel', kf === 'dunkel');
  // Neue Nutzer (leerer Speicher) sehen einmal die Einrichtung – bestehende nie erzwungen
  if (istNeu && !D.einstellungen.einrichtung && seite !== 'einrichtung' && !sessionStorage.getItem('einr-gezeigt-' + PROFIL)) { try { sessionStorage.setItem('einr-gezeigt-' + PROFIL, '1'); } catch (e) { /* */ } location.replace('#/einrichtung/0'); return; }
  const haupt = hauptBereich(seite);
  $$('.nav a').forEach(n => { const an = n.dataset.nav === haupt; n.classList.toggle('aktiv', an); if (an) n.setAttribute('aria-current', 'page'); else n.removeAttribute('aria-current'); });
  document.body.dataset.bereich = haupt || 'neutral';
  if (route.letzte && location.hash !== route.letzte) { scrollPos[route.letzte] = window.scrollY; if (typeof tbEdit !== 'undefined') tbEdit = null; if (typeof anpassDialog !== 'undefined' && anpassDialog && !location.hash.includes(anpassDialog.rid)) anpassDialog = null; }
  if (seite === 'entdecken') { try { localStorage.setItem(FILTER_SPEICHER, JSON.stringify(filterZustand)); } catch (e) { /* */ } }
  const app = $('#app');
  const views = { heute: vHeute, entdecken: vEntdecken, rezept: vRezept, kochen: vKochen, fertig: vFertig, auswahl: vAuswahl, einkauf: vEinkauf, einkaeufe: typeof vEinkaeufe === 'function' ? vEinkaeufe : vEinkauf, vorrat: vVorrat, planen: typeof vPlanen === 'function' ? vPlanen : vTagebuch2, mehr: vMehr, tagebuch: vTagebuch2, einstellungen: vEinstellungen, daten: vDaten, technik: vTechnik, zutat: vZutat, info: vInfo, einrichtung: vEinrichtung, ziele: vZiele, profile: vProfile, produkte: vProdukte, training: vTraining, mobility: vMobility, mentality: vMentality, planung: vPlanung, meinkochbuch: vMeinKochbuch, date: vDate, ablauf: vAblauf, preise: vPreise, jetzt: vJetzt, begleiter: typeof vBegleiter === 'function' ? vBegleiter : vMehr, woche: typeof vWoche === 'function' ? vWoche : vMehr, abend: typeof vAbend === 'function' ? vAbend : vMehr, lieblinge: typeof vLieblinge === 'function' ? vLieblinge : vEntdecken, baukasten: typeof vBaukasten === 'function' ? vBaukasten : vEntdecken, wissen: typeof vWissen === 'function' ? vWissen : vMehr };
  if (typeof nicoKopfAnwenden === 'function') nicoKopfAnwenden();
  // 2.37: im Nico-Modus ersetzt „Deine Gerichte“ das Kochbuch; das ganze Kochbuch bleibt über #/entdecken/alle erreichbar
  const fn = seite === 'entdecken' && a !== 'alle' && typeof nicoAn === 'function' && nicoAn() ? vDeineGerichte : (views[seite] || vEntdecken);
  try {
    app.innerHTML = (KATALOG_PROBLEM ? `<div class="hinweis gefahr" role="alert"><b>Katalog unvollständig:</b> ${esc(KATALOG_PROBLEM.join(', '))} fehlt oder gehört nicht zu dieser Version. Deine eigenen Daten sind nicht betroffen. Bitte mit Internet neu laden; hilft das nicht, unter „Mehr“ nach Updates suchen. <button class="klein" onclick="location.reload()">Neu laden</button></div>` : '') + kopfLeiste(seite, a) + fn(a ? decodeURIComponent(a) : undefined, b);
    if (fn.danach) fn.danach(a ? decodeURIComponent(a) : undefined, b);
  } catch (err) {
    console.error('Ansicht', seite, err);
    app.innerHTML = `<div class="karte warnkarte"><h2>Diese Ansicht konnte nicht aufgebaut werden</h2><p>Deine Eingaben sind gespeichert. Das ist ein Programmfehler in Fitomat, nicht in deinen Daten.</p><p class="klein leise">Fehler: ${esc(String(err && err.message || err))} (Version ${esc(APP_VERSION)})</p><p><a class="knopf" href="#/${esc(haupt || 'entdecken')}">Zur Übersicht</a></p></div>`;
    route.letzte = location.hash; navZaehler();
    return false;
  }
  if (seite !== 'mehr' && typeof meldAnsicht !== 'undefined') meldAnsicht = { hash: location.hash || '#/', titel: (($('#app h1') || {}).textContent || '').trim().slice(0, 60) };   // für „Problem melden“
  if (location.hash !== route.letzte) { route.letzte = location.hash; const zurueck = ['entdecken', 'training', 'produkte', 'vorrat'].includes(seite) ? scrollPos[location.hash] : 0; window.scrollTo(0, zurueck || 0); }   // neue Seite oben beginnen, Neuzeichnen derselben Seite behält die Position
  ungespeichert = false;
  navZaehler(); zeichneTimer(); updateLeiste();
  const ur = document.querySelector('.unterreiter [aria-current="page"]'); if (ur && ur.parentElement.scrollWidth > ur.parentElement.clientWidth) ur.parentElement.scrollLeft = Math.max(0, ur.offsetLeft - 24);   // 2.33: aktive Seite in der Wischleiste sichtbar
  scrollzeilenPruefen();
  setTimeout(bilderVorladen, 1500);
}
/* 2.44.1: wischbare Zeilen – Randschatten nur dort, wo noch etwas kommt */
function scrollzeilenPruefen(wurzel = document) { (wurzel.querySelectorAll ? wurzel : document).querySelectorAll('.scrollzeile').forEach(el => { const l = el.scrollLeft > 2, r = el.scrollLeft + el.clientWidth < el.scrollWidth - 2; el.classList.toggle('mehr-links', l); el.classList.toggle('mehr-rechts', r); }); }
document.addEventListener('scroll', ev => { const el = ev.target; if (el && el.classList && el.classList.contains('scrollzeile')) scrollzeilenPruefen(el.parentNode); }, true);
window.addEventListener('resize', () => scrollzeilenPruefen());
/* Fotos der ausgewählten Rezepte vorab in den Bild-Speicher holen (offline beim Kochen verfügbar) */
const vorgeladen = new Set();
function bilderVorladen() { if (!navigator.onLine) return; D.auswahl.forEach(a => { const r = R[a.rezept]; const b = r && r.meta.bild; if (b && !vorgeladen.has(b)) { vorgeladen.add(b); fetch('bilder/' + b).catch(() => vorgeladen.delete(b)); } }); }
function navZaehler() { const n = D.auswahl.length; const el = $('#nav-auswahl'); if (el) { el.hidden = !n; el.textContent = n; } const teile = []; if (speicherFehler) teile.push('⚠ nicht gespeichert');
  if (PROFIL || profilListe().length > 1) teile.push(profilName(PROFIL));
  const rp = D.restportionen.reduce((s, p) => s + (p.portionen > 0 ? p.portionen : 0), 0); if (rp) teile.push(`${zahlDE(rp, 1)} Restportion${rp === 1 ? '' : 'en'}`);
  $('#kopf-info').textContent = teile.join(' · '); }

/* ---------- Entdecken ---------- */
let filterOffen = false;
function vEntdecken() {
  const f = filterZustand; const e = D.einstellungen;
  const setup = (!e.einrichtung || e.einrichtung === 'bestehend') && !e.person.ziel ? `<div class="hinweis"><b>Passt die App zu dir?</b> In einer kurzen, freiwilligen Einrichtung legst du Ziel, Ernährungsweise, Allergien und Geräte fest. <a href="#/einrichtung/0">Jetzt einrichten</a></div>` : '';
  const zusatz = aktiveFilter(f).filter(([k]) => !k.startsWith('e:') || !SCHNELLFILTER.includes(k.slice(2))).filter(([k]) => k !== 'suche').length + (f.ohneGeraete ? 1 : 0);
  const sec = (titel, inhalt, hilfe) => `<section class="fsec"><h3>${titel}</h3>${hilfe ? `<p class="leise klein">${hilfe}</p>` : ''}<div class="chips-wrap">${inhalt}</div></section>`;
  const chip = (a, v, n, an, extra = '') => `<button class="filterchip" data-a="${a}" data-v="${esc(v)}" aria-pressed="${an}"${extra}>${esc(n)}</button>`;
  const vorhanden = new Set(K.rezepte.flatMap(rezeptKuechen));
  const kuechen = KUECHEN_GRUPPEN.map(([g, gn, subs]) => { const da = subs.filter(([k]) => vorhanden.has(k)); if (!da.length) return ''; return `<div class="kgruppe">${chip('kueche', g, gn + ' (alle)', f.kuechen.includes(g), ' class="filterchip gruppe"').replace('class="filterchip" ', '')}${da.map(([k, n]) => chip('kueche', k, n, f.kuechen.includes(k) || f.kuechen.includes(g))).join('')}</div>`; }).join('');
  const bereiche = BEREICHE.filter(([id]) => K.rezepte.some(r => r.meta.bereich === id || arr(r.meta.bereiche).includes(id)));
  const zeitSel = (k, werte, titel) => `<label class="feld"><span>${titel}</span><select data-f="${k}"><option value="">egal</option>${werte.map(n => `<option value="${n}" ${String(f[k]) === String(n) ? 'selected' : ''}>${n < 90 ? 'bis ' + n + ' Min.' : 'bis ' + n / 60 + ' Std.'}</option>`).join('')}</select></label>`;
  const keineFilter = !aktiveFilter(f).length;
  return `<div class="seitenkopf"><h1>Rezepte</h1><span class="knopfreihe" style="margin:0"><a class="knopf klein" href="#/baukasten">Was hab ich da?</a><a class="knopf haupt klein" href="#/jetzt">Was passt jetzt?</a></span></div>${setup}
  <div class="kb-suche"><label class="such-feld"><span class="sr-only">Rezepte suchen</span>${ico('suche', 'klein')}<input id="kb-suche" type="search" enterkeyhint="search" autocomplete="off" value="${esc(f.suche)}" placeholder="Gericht, Zutat oder Küche – z. B. Hähnchen, Ramen"></label>
    <button class="kb-filterknopf" data-a="filter-panel" aria-expanded="${filterOffen}">${ico('filter', 'klein')} Filter${zusatz ? ` <span class="zaehl">${zusatz}</span>` : ''}</button></div>
  <div class="chips-wrap schnell scrollzeile" role="group" aria-label="Schnellfilter (waagerecht wischen)">${SCHNELLFILTER.map(id => chip('richtung', id, EIGENSCHAFT[id][1], f.richtung.includes(id), EIGENSCHAFT_ERKLAERUNG[id] ? ` title="${esc(EIGENSCHAFT_ERKLAERUNG[id])}"` : '')).join('')}</div>
  ${filterOffen ? `<div class="filterpanel karte" id="kb-filter">
    ${sec('Speisenart', chip('bereich', '', 'alle', !f.bereich) + bereiche.map(([id, n]) => chip('bereich', id, n, f.bereich === id)).join(''))}
    <section class="fsec"><h3>Küche</h3><p class="leise klein">Mehrere gewählt = eine davon genügt.</p>${kuechen}</section>
    <section class="fsec"><h3>Zeit</h3><div class="zeile">${zeitSel('maxAktiv', [10, 15, 20, 30, 45, 60], 'Arbeitszeit')}${zeitSel('maxGesamt', [20, 30, 45, 60, 90, 180, 480], 'Gesamtzeit inkl. Warten')}</div></section>
    ${sec('Merkmale', EIGENSCHAFTEN.filter(([id]) => id !== 'schnell').map(([id, n]) => chip('richtung', id, n, f.richtung.includes(id), EIGENSCHAFT_ERKLAERUNG[id] ? ` title="${esc(EIGENSCHAFT_ERKLAERUNG[id])}"` : '')).join(''), 'Alle gewählten Merkmale müssen zutreffen.')}
    <section class="fsec"><h3>Geräte</h3><label><input type="checkbox" data-f="ohneGeraete" ${f.ohneGeraete ? 'checked' : ''}> auch Rezepte zeigen, für die laut Einstellungen ein Gerät fehlt</label></section>
    <p class="leise klein">Persönliche Ausschlüsse (Allergien, Ernährungsweise, „esse ich nie“) gelten immer zusätzlich. Proteinreich: ${esc(EIGENSCHAFT_ERKLAERUNG.proteinreich)}. Günstig: ${esc(EIGENSCHAFT_ERKLAERUNG.guenstig)}.</p>
    <div class="knopfreihe"><button class="haupt" data-a="filter-panel">Treffer anzeigen</button><button class="still" data-a="filter-reset">Alles zurücksetzen</button></div></div>` : ''}
  ${keineFilter ? `<div class="sammlungen scrollzeile" role="group" aria-label="Mein Kochbuch und Sammlungen (waagerecht wischen)">${meinKochbuchKachelnHtml()}<a class="sammlung" href="#/date"><b>Date: Menü für zwei</b><span>${K.rezepte.filter(r => r.meta.date_gang).length} Rezepte</span></a>${SAMMLUNGEN.map(([id, n, s]) => { const tmp = Object.assign({ bereich: '', kuechen: [], richtung: [], maxGesamt: '', maxAktiv: '', suche: '' }, s); const zahl = K.rezepte.filter(r0 => { const r = R[r0.id]; return !ausgeschlossen(r).length && filterPasst(r, rezeptInfo(r), tmp); }).length; return zahl ? `<button class="sammlung" data-a="sammlung" data-v="${id}"><b>${esc(n)}</b><span>${zahl} Rezepte</span></button>` : ''; }).join('')}</div>` : ''}
  <div id="kb-ergebnis">${kbErgebnisHtml()}</div>`;
}
/* 2.44.1: Rezeptliste schrittweise – erst 30 Karten, dann „Mehr anzeigen (n)“ bzw. automatisch beim Scrollen.
   Gefiltert und sortiert wird auf den Daten; gezeichnet werden nur die sichtbaren Karten. */
const KB_SCHRITT = 30; let kbListe = [], kbGezeigt = 0, kbBeobachter = null;
function kbKartenHtml(n) {
  const von = kbGezeigt, bis = Math.min(kbListe.length, von + n); let h = '';
  const n5 = kbListe.filter(x => x._stufe === 5).length;
  for (let i = von; i < bis; i++) { const x = kbListe[i];
    if (x._stufe === 5 && (i === 0 || kbListe[i - 1]._stufe !== 5)) h += `<p class="kb-trenner leise klein" role="separator">${i === 0 ? 'Mit passender Zutat' : 'Weitere mit passender Zutat'} (${n5})</p>`;
    h += rezeptKarte(x.r, x.b, x.ger); }
  kbGezeigt = bis; return h;
}
const kbMehrHtml = () => kbGezeigt < kbListe.length ? `<div class="knopfreihe kb-mehr"><button data-a="kb-mehr">Mehr anzeigen (${kbListe.length - kbGezeigt})</button></div>` : '';
function kbMehr() {
  const g = $('#kb-karten'); if (!g || kbGezeigt >= kbListe.length) return;
  g.insertAdjacentHTML('beforeend', kbKartenHtml(KB_SCHRITT)); const m = $('.kb-mehr'); if (m) m.outerHTML = kbMehrHtml(); kbNachladenBeobachten();
}
// Nachladen beim Scrollen: sobald der Knopf in die Nähe kommt (Knopf bleibt für Tastatur/Screenreader)
function kbNachladenBeobachten() {
  if (kbBeobachter) kbBeobachter.disconnect(); const m = $('.kb-mehr'); if (!m || typeof IntersectionObserver !== 'function') return;
  kbBeobachter = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) kbMehr(); }, { rootMargin: '600px 0px' }); kbBeobachter.observe(m);
}
function kbErgebnisHtml() {
  const f = filterZustand;
  // Persönliche Ausschlüsse gelten immer; die gewählten Filter kommen zusätzlich dazu
  const alle = K.rezepte.map(r0 => { const r = R[r0.id]; return { r, b: bewerte(r, f), aus: ausgeschlossen(r), ger: geraeteFehlen(r) }; });
  alle.forEach(x => { x.info = x.b.info; });
  const persoenlichOk = x => !x.aus.length && (f.ohneGeraete || !(x.ger && x.ger.length));
  const kandidaten = alle.filter(persoenlichOk);
  const liste = kandidaten.filter(x => filterPasst(x.r, x.info, f));
  const filterOhnePersoenlich = alle.filter(x => filterPasst(x.r, x.info, f));
  const persoenlichAus = filterOhnePersoenlich.filter(x => x.aus.length).length;
  const geraeteAus = filterOhnePersoenlich.filter(x => !x.aus.length && x.ger && x.ger.length).length;
  // 2.44.1: Suche nach Relevanzstufen (Titel vor Kategorie vor Zutat), innerhalb der Stufe Favoriten/gekocht, dann kürzerer Titel
  const ep = f.richtung.includes('eiweiss_preis') && typeof rezeptEiweissPreis === 'function';   // 2.46: „Günstig“ – nach € je 100 g Eiweiß
  const sortiert = f.suche ? rezeptSucheSortieren(liste, f.suche, x => x.r)
    : ep ? liste.sort((x, y) => rezeptEiweissPreis(x.r).pro100 - rezeptEiweissPreis(y.r).pro100 || x.r.titel.localeCompare(y.r.titel, 'de'))
    : D.vorrat.length || f.richtung.length ? liste.sort((x, y) => y.b.punkte - x.b.punkte) : liste.sort((x, y) => BEREICHE.findIndex(b => b[0] === x.r.meta.bereich) - BEREICHE.findIndex(b => b[0] === y.r.meta.bereich));
  // 2.42.1 (A1): Gründe gruppiert – „12 brauchen einen Mixer [Hab ich]“, „8 enthalten Schwein“
  const ausGruende = (() => { if (!persoenlichAus && (!geraeteAus || f.ohneGeraete)) return ''; const ger = {}, hart = {};
    filterOhnePersoenlich.forEach(x => { if (x.aus.length) { const g = ausschlussGrund(x.r); hart[g] = (hart[g] || 0) + 1; } else if (!f.ohneGeraete && x.ger && x.ger.length) x.ger.forEach(gg => { ger[gg] = (ger[gg] || 0) + 1; }); });
    const zeilen = [...Object.entries(ger).sort((a, b) => b[1] - a[1]).map(([g, n]) => `<li>${n} ${n === 1 ? 'braucht' : 'brauchen'} ${esc(GERAET_ARTIKEL[g] || GERAETE[g] || g)} <button class="klein still" data-a="geraet-hab-ich" data-v="${esc(g)}">Hab ich</button></li>`),
      ...Object.entries(hart).sort((a, b) => b[1] - a[1]).map(([g, n]) => `<li>${n} ${esc(g)}</li>`)];
    // 2.44.1: eine leise Zeile statt Satz + Aufklapper; Einzelheiten erst beim Antippen
    const n = persoenlichAus + (f.ohneGeraete ? 0 : geraeteAus);
    return zeilen.length ? `<details class="aus-gruende leise klein"><summary>${n} weitere ausgeblendet · warum?</summary><ul>${zeilen.join('')}</ul><p class="leise">Persönliche Ausschlüsse${geraeteAus && !f.ohneGeraete ? ' und fehlende Geräte' : ''} gelten immer zusätzlich zu den Filtern. Ändern unter <a href="#/einstellungen">Mahlzeiten, Nico-Modus, Küche</a>.</p></details>` : ''; })();
  const epHinweis = ep ? (preise().length ? `<p class="leise klein">sortiert nach € je 100 g Eiweiß (deine Preise) – nur Rezepte, bei denen jede Zutat einen Preis hat${sortiert.length ? '' : '. Fehlen Preise, unter <a href="#/preise">Einkauf › Preise</a> eintragen'}.</p>` : '<p class="hinweis klein">„Günstig“ rechnet mit deinen eigenen Preisen – noch keine hinterlegt. Unter <a href="#/preise">Einkauf › Preise</a> eintragen oder einen Preis-Code einlesen.</p>') : '';
  return `${filterKopfHtml(f, sortiert.length, persoenlichAus, geraeteAus)}${ausGruende}${epHinweis}${D.vorrat.length && sortiert.length && !f.suche && !ep ? '<p class="leise klein">sortiert nach Vorrat und Wunsch</p>' : ''}
  ${sortiert.length ? (kbListe = sortiert, kbGezeigt = 0, setTimeout(kbNachladenBeobachten, 0), `<div class="raster karten" id="kb-karten">${kbKartenHtml(KB_SCHRITT)}</div>${kbMehrHtml()}`) : (f.suche && aktiveFilter(f).length === 1 ? `<div class="leer">${ico('leer')}<p><b>Kein Rezept zu „${esc(f.suche)}“.</b></p><p class="klein">Andere Schreibweise oder eine Zutat versuchen (z. B. „Huhn“, „Linsen“).</p></div>` : lockerungenHtml(f, kandidaten))}`;
}
function filterMerken() { try { localStorage.setItem(FILTER_SPEICHER, JSON.stringify(filterZustand)); } catch (e) { /* */ } }
function rezeptKarte(r, b, ger) {
  const inAuswahl = D.auswahl.some(a => a.rezept === r.id);
  const np = r.naehrwerte.pro_portion; const i = b.info;
  const gruende = b.gruende.filter(([k, t]) => !/^aktiv |^vorkochbar|^zuletzt|^heute gekocht/.test(t)).slice(0, 1);
  const zk = zeitKurz(r); const pp = arr(r.meta.kategorien).includes('mini_protein') && typeof portionsPreisText === 'function' ? portionsPreisText(r) : '';
  if (pp) gruende.unshift(['akzent', pp + ' (deine Preise)']);
  if (filterZustand.richtung.includes('eiweiss_preis') && typeof rezeptEiweissPreis === 'function') { const x = rezeptEiweissPreis(r); if (x) { if (pp) gruende.shift(); gruende.unshift(['akzent', eiweissPreisText(x)]); } }
  return `<article class="rezeptkarte"><a class="rk" href="#/rezept/${esc(r.id)}">${bildHtml(r)}
    <h3>${esc(r.titel)}</h3>
    <span class="meta">${zk ? `<span>${ico('uhr', 'klein')} ${esc(zk)}</span>` : ''}${np.kcal != null ? `<span>${zahlDE(np.kcal)} kcal · ${zahlDE(np.protein)} g Protein <span class="leise">je Portion</span></span>` : ''}<span>${esc([BEREICH_NAME[r.meta.bereich] || '', ...rezeptKuechen(r).map(k => KUECHE_NAME[k])].filter(Boolean).join(' · '))}</span>${r.angepasst ? '<span class="chip akzent">angepasst</span>' : ''}</span>
    ${gruende.length || (ger && ger.length) ? `<span class="chips gruende">${gruende.map(([k, t]) => `<span class="chip ${k}">${esc(t)}</span>`).join('')}${ger && ger.length ? `<span class="chip warn">Gerät fehlt: ${esc(ger.map(g => GERAETE[g] || g).join(', '))}</span>` : ''}</span>` : ''}</a>
    <button class="merken" data-a="auswahl-toggle" data-v="${esc(r.id)}" aria-pressed="${inAuswahl}" aria-label="${inAuswahl ? 'Aus der Auswahl entfernen' : 'Zur Auswahl hinzufügen'}">${inAuswahl ? ico('haken', 'klein') + ' Ausgewählt' : ico('plus', 'klein') + ' Auswahl'}</button></article>`;
}
const pruefText = p => p === 'quellen_geprueft' ? 'quellengeprüft, nicht erprobt' : 'Entwurf, nicht erprobt';

/* ---------- Rezept ---------- */
const portionenWahl = {};
// 2.48: Snacks (und Rezepte „zum Teilen“) mit der Profilangabe „Snacks für 2“ standardmäßig für 2 Portionen
const istSnackTeilen = r => !!r && (r.meta.bereich === 'snack' || arr(r.meta.tags).includes('zum_teilen'));
function standardPortionen(r) { const a = D.auswahl.find(x => x.rezept === r.id); if (a) return a.jetzt + a.vorkochen; const sp = Number(D.einstellungen.snack_portionen) || 0; return portionenWahl[r.id] || (sp && istSnackTeilen(r) ? sp : 0) || Number(r.meta.portionen) || D.einstellungen.portionen || 2; }
function zutatenListe(r, p, mitStatus = true, anpassbar = false) {
  const f = faktor(r, p);
  return `<ul class="zliste">${r.zutaten.map((z, zi) => {
    const menge = z.menge != null ? `${fmtMenge(z.menge * f, z.einheit)} ${esc(z.einheit)}` : esc([z.menge_text, z.einheit].filter(Boolean).join(' '));
    let status = '';
    if (mitStatus && z.zutat) {
      if (z.bedarf === 'grundvorrat') { const gv = D.einstellungen.grundvorrat; status = gv && gv.includes(z.zutat) ? '<span class="status-ja">Grundvorrat</span>' : '<span class="status-nein">Grundvorrat?</span>'; }
      else if (D.vorrat.length) { const v = vorratMenge(z.zutat); status = v.vorhanden ? `<span class="status-ja">${v.unbekannt ? 'im Vorrat' : (z.menge != null && (vi => vi.ok && vi.menge < z.menge * f)(vorratIn(z.zutat, z.einheit)) ? 'zu wenig' : 'im Vorrat')}</span>` : '<span class="status-nein">fehlt</span>'; }
    }
    const fz = f * (z._m || 1);   // Alltagsmaße gelten für das Original – bei anderer Menge als solche kennzeichnen
    const zus = quellKuerzelWeg([z.alltagsmass && z.alltagsmass !== z.menge_text ? (Math.abs(fz - 1) > 0.01 ? `im Original ${z.alltagsmass}` : z.alltagsmass) : '', z.zustand, z.vorbereitung, z.bedarf === 'optional' ? 'optional' : '', z.ersatz && z.ersatz !== '–' ? 'Ersatz: ' + z.ersatz : ''].filter(Boolean).join(' · '));
    const name = z.zutat && Z[z.zutat] ? `<a href="#/zutat/${esc(z.zutat)}">${esc(z.text)}</a>` : esc(z.text);
    const geaendert = z._oel ? ` <span class="chip akzent" title="Bevorzugtes Öl aus deinen Einstellungen">dein Öl, statt ${esc(z._oel.original)}</span>` : z._oel_hinweis ? ` <span class="chip" title="Bevorzugtes Öl nicht eingesetzt">${esc(z._oel_hinweis)}</span>` : z._ersatz ?` <span class="chip akzent" title="Ersatz in deiner Variante">statt ${esc(z._ersatz.original)}</span>${z.naehr_status !== 'berechnet' ? ' <span class="ug">Nährwerte unbekannt</span>' : ''}` : z._m && Math.abs(z._m - 1) > 1e-9 ? ` <span class="chip akzent" title="Original: ${esc(fmtMenge(z._orig * f, z.einheit) + ' ' + z.einheit)}">geändert</span>` : '';
    const knopf = anpassbar && z.menge != null ? `<button class="zeilen-knopf" data-a="anp-start" data-r="${esc(r.id)}" data-i="${zi}" aria-label="Menge von ${esc(z.text)} ändern und Rezept anpassen">${ico('stift', 'klein')}</button>` : '';
    return `<li><span class="menge">${menge}</span><span>${name}${geaendert}</span><span>${status}${knopf}</span>${zus ? `<span class="zus">${esc(zus).replace(/\s*\((?:Vorschlag, )?ungeprüft\)/g, ' <span class="ug">ungeprüft</span>')}</span>` : ''}</li>`;
  }).join('')}</ul>`;
}
function vorratEinheit(zid) { const v = D.vorrat.find(x => x.zutat === zid && x.menge != null && x.menge !== ''); return v ? v.einheit : null; }
function naehrBox(r, portionen) {
  const n = r.naehrwerte, p = n.pro_portion;
  const st = { vollstaendig: 'alle Zutaten berechnet', ohne_kleinstmengen: 'ohne Kleinstmengen/Abschmecken', unvollstaendig: 'unvollständig' }[n.status];
  return `<div class="naehr"><div><b>${zahlDE(p.kcal)}</b><span>kcal</span></div><div><b>${zahlDE(p.protein, 1)}</b><span>g Eiweiß</span></div><div><b>${zahlDE(p.kh, 1)}</b><span>g Kohlenh.</span></div><div><b>${zahlDE(p.fett, 1)}</b><span>g Fett</span></div></div>
  <p class="leise klein">pro Portion · Zucker ${zahlDE(p.zucker, 1)} g · Ballaststoffe ${zahlDE(p.ballaststoffe, 1)} g · Salz ${zahlDE(p.salz, 2)} g · <b>${esc(st)}</b>. Schätzung aus allgemeinen BLS-4.0-Werten, nicht aus deinen Packungen.</p>
  <details class="klein"><summary>Wie berechnet?</summary><ul>
    ${n.verwendet.map(v => `<li>${esc(v)}</li>`).join('')}
    ${n.kleinstmengen.length ? `<li>Nicht berechnet (Kleinstmengen/Abschmecken): ${esc(n.kleinstmengen.join(', '))}</li>` : ''}
    ${n.nicht_berechnet.length ? `<li><b>Ohne Werte:</b> ${esc(n.nicht_berechnet.join(', '))}</li>` : ''}
    ${n.ohne.length ? `<li>Nicht enthalten: ${esc(n.ohne.join(', '))}</li>` : ''}
    ${n.mit_optional.length ? `<li>Enthalten, obwohl optional: ${esc(n.mit_optional.join(', '))}</li>` : ''}
    ${n.annahmen.length ? `<li>Annahmen: ${esc(n.annahmen.join('; '))}</li>` : ''}
    ${r.angepasst ? '<li><b>Angepasste Mengen:</b> Beiträge der geänderten Zutaten mit den übernommenen (gerundeten) Mengen neu berechnet; die Liste oben zeigt die Originalmengen.</li>' : ''}
    <li>Summe ÷ ${esc(zahlDE(Number(r.meta.portionen), 1))} Portionen. Genauer wird es, wenn du das fertige Gericht wiegst.</li></ul></details>`;
}
function vorkochBox(r) {
  const m = r.meta;
  const kuehl = m.vorkochen_kuehlschrank === 'ja' ? `Kühlschrank: ja, höchstens ${esc(m.kuehl_max_tage || 2)} Tage ${m.kuehl_beleg ? inline(String(m.kuehl_beleg)) : '(allgemeine BfR-Grenze)'}` : m.vorkochen_kuehlschrank === 'nein' ? 'Kühlschrank: nicht geeignet – frisch essen' : 'Kühlschrank: Eignung nicht belegt';
  const tk = m.vorkochen_tiefkuehl === 'ja' ? `Tiefkühler: ja${m.tk_max_monate ? `, ${esc(m.tk_max_monate)} Monate ${inline(String(m.tk_beleg || ''))}` : ', Dauer nicht belegt'}` : m.vorkochen_tiefkuehl === 'nein' ? 'Tiefkühler: nicht geeignet' : 'Tiefkühler: Eignung und Dauer unbekannt';
  return `<ul class="klein"><li>${kuehl}</li><li>${tk}</li>${m.portionen_pro_durchgang ? `<li>Pfanne/Topf fasst ca. ${esc(m.portionen_pro_durchgang)} Portionen pro Durchgang – mehr Portionen brauchen mehr Durchgänge.</li>` : ''}</ul>`;
}
function schrittFelder(mdText, f, r) {
  const zeilen = mdText.split('\n'); const felder = []; let i = 0;
  while (i < zeilen.length && /^- \*\*[^*]+:\*\*/.test(zeilen[i])) { const m = zeilen[i].match(/^- \*\*([^*]+):\*\*\s*(.*)$/); felder.push([m[1], m[2]]); i++; }
  const rest = zeilen.slice(i).join('\n');
  // Reihenfolge: Zutaten (Mengen) zuerst, dann Zeit/Geräte; „Fertig, wenn“ als eigener, gut sichtbarer Kasten
  const rang = k => k === 'Zutaten' ? 0 : /^Zeit/.test(k) ? 1 : 2;
  const fw = felder.find(([k]) => /^Fertig/.test(k));
  const sicht = felder.filter(([k]) => !/^Fertig/.test(k)).sort((a, b) => rang(a[0]) - rang(b[0]));
  const dl = sicht.length ? `<dl class="felder">${sicht.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${inline(k === 'Zutaten' ? skaliereZutatenText(r, v, f) : v)}</dd>`).join('')}</dl>` : '';
  const fertig = fw ? `<div class="fertig-wenn"><b>${esc(fw[0])}</b> ${inline(fw[1])}</div>` : '';
  return { dl, rest, felder, fertig };
}
const ZUB_NAME = { one_pot: 'One-Pot', one_pan: 'One-Pan', blech: 'Blechgericht', reiskocher: 'Reiskocher-Gericht' };
/* 2.48 (B0): Kasten „Reiskocher-Regeln“ auf Rezeptseiten der Alles-in-den-Reiskocher-Gerichte (Belege wie in den Reiskocher-Rezepten: BfR) */
const REISKOCHER_REGELN = ['Reis waschen ([[Quellenverzeichnis#^q-bfr-arsen-reis|BfR]]).',
  'Wasser bis zur Markierung auffüllen, dann so viel abnehmen, wie Sauce bzw. Sojasauce hinzukommt.',
  'Fleisch oder Fisch **obenauf** legen, Stücke höchstens 2 cm.',
  'Nach dem Programm prüfen, ob das Fleisch durch ist: kein Rosa, mind. 72 °C Kerntemperatur ([[Quellenverzeichnis#^q-bfr-vorkochen|BfR: 70 °C für 2 Min.]]). Sonst 10 Min. nachgaren.',
  'Reste nicht stundenlang warmhalten, sondern schnell abkühlen; im Kühlschrank 1–2 Tage ([[Quellenverzeichnis#^q-rk-bfr-toxine|BfR]], [[Quellenverzeichnis#^q-bfr-bacillus|Bacillus cereus]]).'];
function reiskocherRegelnHtml(r) { return typeof istAllesReiskocher === 'function' && istAllesReiskocher(r) ? `<div class="callout c-tip reiskocher-regeln"><div class="ct">Reiskocher-Regeln</div><div class="cb"><ol>${REISKOCHER_REGELN.map(t => `<li>${inline(t)}</li>`).join('')}</ol></div></div>` : ''; }
/* ---------- 2.42 (B1): Kochanleitung „Kurz | Ausführlich“ ----------
   Wahl gilt geräteweit (localStorage); ohne Wahl: „Ausführlich“, solange das Rezept nie gekocht wurde, sonst „Kurz“.
   Kochmodus nutzt immer die ausführlichen Schritte. Geräteabhängige Hinweise (Reiskocher, Eierkocher) und BfR-Sicherheitshinweise. */
const ANL_SCHLUESSEL = 'fitomat.anleitung';
function anleitungWahl() { try { return localStorage.getItem(ANL_SCHLUESSEL); } catch (e) { return null; } }
function rezeptGekocht(r) { return arr(D.tagebuch).some(e => e.rezept === r.id && (e.kochprotokoll || ['kochen', 'fertig'].includes(e.quelle))) || arr(D.restportionen).some(p => p.rezept === r.id); }
function anleitungModus(r) { const w = anleitungWahl(); if (w === 'kurz' || w === 'ausfuehrlich') return w; return rezeptGekocht(r) ? 'kurz' : 'ausfuehrlich'; }
const hatGeraet = g => arr(D.einstellungen.geraete).includes(g);
const BFR_VORKOCHEN = 'https://www.bfr.bund.de/fragen-und-antworten/thema/vorkochen-fuer-mehrere-tage/';
const BFR_BACILLUS = 'https://www.bfr.bund.de/en/food-safety/assessment-of-microbial-risks-in-foods/bacteria/bacillus-cereus/';
const rezeptHatReis = r => arr(r.zutaten).some(z => /^zut-reis/.test(z.zutat || '') && !/gekocht/.test(z.zutat || ''));
const rezeptHatEierKochen = r => arr(r.schritte).some(s => /\bEier?\b[^.]*\b(hart|wachsweich|kochen|gekocht)\b/i.test(s.titel + ' ' + s.md) && !/Rührei|Spiegelei|Omelett|verquirl|Pfannkuchen|Teig/i.test(s.titel));
function schrittGeraetHinweis(s, r) {
  const t = s.titel + ' ' + s.md; const h = [];
  if (hatGeraet('reiskocher') && rezeptHatReis(r) && /\bReis\b/.test(t) && /(koch|gar|quell|köchel)/i.test(t) && !/Reiskocher/.test(t)) h.push('Mit deinem Reiskocher: Reis waschen, Wassermenge laut Gerät, ca. 20–25 Min. – dann die Topfanleitung in diesem Schritt überspringen.');
  if (hatGeraet('eierkocher') && /\bEier?\b[^.]*\b(hart|wachsweich|kochen|gekocht)\b/i.test(t) && !/Rührei|Spiegelei|Omelett|verquirl|Eierkocher/i.test(t)) h.push('Mit deinem Eierkocher: Eier hart (Eigelb fest) laut Gerät garen – statt im Topf.');
  return h.length ? `<p class="hinweis klein geraet-hinweis">${h.map(esc).join('<br>')}</p>` : '';
}
function sicherheitHinweisHtml(r) {
  const text = arr(r.schritte).map(s => s.titel + ' ' + s.md).join(' '); const teile = [];
  const gefluegelHack = arr(r.zutaten).some(z => { const zz = Z[z.zutat]; return zz && (zz.tier_herkunft === 'gefluegel' || /hack|hähnchen|pute|geflügel/i.test(zz.name)) && !/aufschnitt|gekocht|wurst/i.test(zz.name); });
  if (gefluegelHack && !/70\s*°C/.test(text)) teile.push(`Geflügel und Hackfleisch vollständig durchgaren – im Kern mind. 70 °C für 2 Minuten (<a href="${BFR_VORKOCHEN}" target="_blank" rel="noopener">BfR</a>).`);
  if (rezeptHatReis(r) && !/abkühl|Kühlschrank/i.test(text)) teile.push(`Gekochten Reis nicht stundenlang warm stehen lassen: rasch abkühlen und in den Kühlschrank (höchstens 7 °C) oder heiß halten (mind. 60 °C) – wegen Bacillus cereus (<a href="${BFR_BACILLUS}" target="_blank" rel="noopener">BfR</a>).`);
  return teile.length ? `<div class="callout c-danger sicher-hinweis"><div class="ct">Sicher garen</div><div class="cb">${teile.map(t => `<p>${t}</p>`).join('')}</div></div>` : '';
}
function zeitKnoepfe(sf, titel) {
  const zeit = (sf.felder.find(x => x[0].startsWith('Zeit')) || [])[1] || ''; const mz = zeit.match(/(\d+)(?:\s*[–-]\s*(\d+))?\s*Min/); if (!mz) return '';
  return `<div class="knopfreihe zeit-knoepfe"><button class="klein" data-a="timer" data-min="${mz[1]}" data-name="${esc(titel)}">⏱ ${mz[1]} Min.</button>${mz[2] ? `<button class="klein" data-a="timer" data-min="${mz[2]}" data-name="${esc(titel)}">⏱ ${mz[2]} Min.</button>` : ''}</div>`;
}
function kurzAnleitungHtml(r) {
  const k = arr(r.kurz); if (!k.length) return '<p class="leise klein">Für dieses Rezept gibt es noch keine Kurzfassung – siehe „Ausführlich“.</p>';
  const gh = []; if (hatGeraet('reiskocher') && rezeptHatReis(r)) gh.push('Reis im Reiskocher (Wassermenge laut Gerät, ca. 20–25 Min.).'); if (hatGeraet('eierkocher') && rezeptHatEierKochen(r)) gh.push('Eier im Eierkocher hart garen.');
  return `<ol class="kurz-liste">${k.map(z => `<li>${inline(z)}</li>`).join('')}</ol>${gh.length ? `<p class="hinweis klein geraet-hinweis">Mit deinen Geräten: ${gh.map(esc).join(' ')}</p>` : ''}${r.kurz_art === 'auto' ? '<p class="leise klein">Kurzfassung automatisch aus den Schritten erzeugt – Mengen stehen in der Zutatenliste.</p>' : ''}`;
}
document.addEventListener('click', ev => { const b = ev.target.closest('[data-a="anl-modus"]'); if (!b) return; try { localStorage.setItem(ANL_SCHLUESSEL, b.dataset.v); } catch (e) { /* ohne Speicher: nur für diese Ansicht */ anlModusFluechtig = b.dataset.v; } route(); });
let anlModusFluechtig = null;
/* 2.44 (B1): Varianten als eigene Rezepte – Verweis in beide Richtungen (Feld `variante_von` im Rezept) */
function variantenVerweisHtml(r) {
  const vonId = r.meta.variante_von, von = vonId && R[vonId];
  const kinder = K.rezepte.filter(x => x.meta && x.meta.variante_von === r.id && R[x.id]);
  const a = x => `<a href="#/rezept/${esc(x.id)}">${esc(x.titel)}</a>`;
  return (von ? `<p class="klein variante-verweis">Variante von ${a(von)}</p>` : '') + (kinder.length ? `<p class="klein variante-verweis">${kinder.length === 1 ? 'Variante' : 'Varianten'} als eigenes Rezept: ${kinder.map(a).join(' · ')}</p>` : '');
}
function vRezept(id) {
  const r = R[id]; if (!r) return '<p class="leer">Rezept nicht gefunden.</p>';
  zuletztMerken(r.id);
  const m = r.meta, p = standardPortionen(r), f = faktor(r, p), info = rezeptInfo(r), aus = ausgeschlossen(r), ger = geraeteFehlen(r);
  const fort = D.fortschritt[r.id];
  const inAuswahl = D.auswahl.some(a => a.rezept === r.id);
  const quelle = m.herkunft_quelle ? inline(String(m.herkunft_quelle)) : '';
  const schritte = r.schritte.map((s, ix) => { const an = anleitung(s.md); const sf = schrittFelder(an.text, f, r); return `<div class="schritt"><span class="nr" aria-hidden="true">${s.nr != null ? s.nr : '·'}</span><div><h3>${inline(s.titel)}</h3>${sf.dl}${zeitKnoepfe(sf, s.titel)}${schrittGeraetHinweis(s, r)}${sf.fertig}${md(sf.rest)}${belegeHtml(an)}</div></div>`; }).join('');
  const anlModus = anlModusFluechtig || anleitungModus(r);
  const anlUmschalter = `<div class="segment klein anl-umschalter" role="group" aria-label="Kochanleitung">${[['kurz', 'Kurz'], ['ausfuehrlich', 'Ausführlich']].map(([k, n]) => `<button type="button" data-a="anl-modus" data-v="${k}" aria-pressed="${anlModus === k}">${n}</button>`).join('')}</div>`;
  const ein = einleitungTeile(r), ab = abschnitteTeile(r);
  const mdAnl = t => { const an = anleitung(t); return md(an.text) + belegeHtml(an); };
  const pr = rezeptPruefung(r);
  const geraeteText = `${esc(arr(m.geraete_noetig).map(g => GERAETE[g] || g).join(', ') || '–')}${arr(m.geraete_optional).length ? ` <span class="leise">· optional: ${esc(arr(m.geraete_optional).map(g => GERAETE[g] || g).join(', '))}</span>` : ''}`;
  return `<article class="rezept">
  <p class="klein"><a class="knopf still klein" href="#/entdecken">${ico('zurueck', 'klein')} Kochbuch</a></p>
  ${bildHtml(r, 'hero')}
  <div class="rezept-kopf" style="margin-top:14px"><span class="ueber">${esc(BEREICH_NAME[m.bereich] || '')}${rezeptKuechen(r).length ? ' · ' + esc(rezeptKuechen(r).map(k => KUECHE_NAME[k]).join(', ')) : ''}</span><h1>${esc(r.titel)}</h1>
  <div class="eckdaten">${zeitDetailHtml(r)}${info.schwierigkeit ? `<span>${ico('flamme', 'klein')} Schwierigkeit ${info.schwierigkeit} von 5</span>` : ''}</div>
  <div class="chips">${info.veg ? (() => { const vg = istVegan(r); const ohne = vg ? info.veganOhne : info.vegOhne; return `<span class="chip gut" title="${esc(ohne.length ? 'Nur ohne die optionalen Zutaten: ' + ohne.join(', ') : 'abgeleitet aus den notwendigen Zutaten')}">${vg ? 'vegan' : 'vegetarisch'}${ohne.length ? ' ohne ' + esc(ohne.join(', ')) : ''}</span>${info.vegUnklar.length ? `<span class="chip warn" title="Bei diesen Zutaten hängt es vom Produkt ab (z. B. tierisches Lab) – Etikett prüfen">${esc(info.vegUnklar.join(', '))}: Etikett prüfen</span>` : ''}`; })() : ''}${istProteinreich(r) ? `<span class="chip gut" title="${esc(EIGENSCHAFT_ERKLAERUNG.proteinreich)}">proteinreich</span>` : ''}${m.kosten_klasse ? `<span class="chip" title="${esc(EIGENSCHAFT_ERKLAERUNG.guenstig)}">Kosten: ${esc({ guenstig: 'eher günstig', mittel: 'mittel', hoeher: 'eher höher' }[m.kosten_klasse] || m.kosten_klasse)} (Schätzung)</span>` : ''}${info.pruefen.length ? `<span class="chip warn">prüfen: ${esc(info.pruefen.map(z => z.name).join(', '))}</span>` : ''}${arr(m.zubereitung).map(z => ZUB_NAME[z] ? `<span class="chip info">${ZUB_NAME[z]}</span>` : '').join('')}</div>
  ${m.zubereitung_hinweis ? `<p class="leise klein" style="margin:.3em 0 0">${esc(m.zubereitung_hinweis)}</p>` : ''}
  ${(() => { const x = typeof rezeptEiweissPreis === 'function' ? rezeptEiweissPreis(r) : null; const pt = !x && typeof portionsPreisText === 'function' ? portionsPreisText(r) : ''; return x ? `<p class="klein" style="margin:.3em 0 0"><b>${esc(euro(x.pro100))} je 100 g Eiweiß</b> · ${esc(euro(x.portion))} je Portion <span class="leise">(deine Preise, Warenwert)</span></p>` : pt ? `<p class="klein leise" style="margin:.3em 0 0">${esc(pt)} (deine Preise)</p>` : ''; })()}
  ${variantenVerweisHtml(r)}
  <details class="herkunft-kurz"><summary><span class="chip">${pruefText(m.pruefstand)}</span> Herkunft und offene Punkte</summary>
    ${herkunftHtml(r)}<p class="klein">${m.herkunft === 'eigene_kombination' ? esc(m.herkunft_notiz || 'Eigene Kombination, Nährwerte aus BLS/Etikett berechnet') : esc({ original_benannter_koch: 'Original eines benannten Kochs, angepasst', angepasste_variante: 'angepasste Variante', restaurantstil: 'Restaurantstil', eigener_entwurf: 'eigener quellenbasierter Entwurf' }[m.herkunftstyp] || '')}${m.koch ? ' · ' + esc(m.koch) : ''}${quelle ? '<br>' + quelle : ''}</p>
    ${ein.herkunft.map(t => md(t)).join('')}
    <p class="leise klein">„Quellengeprüft“ heißt: auf Grundlage gelesener Quellen geschrieben – nicht, dass das Rezept in dieser Form schon gekocht wurde. Mit <span class="ug">ungeprüft</span> markierte Angaben sind eigene Vorschläge ohne direkt gelesene Quelle.</p></details></div>
  ${persoenlichLeisteHtml(r)}
  ${rueckmeldungHinweisHtml(r)}
  ${lernBlockHtml(r)}
  ${ein.ueberblick.length ? `<div class="ueberblick">${md(ein.ueberblick.join('\n\n'))}</div>` : ''}
  ${vortagHinweisHtml(r)}
  ${aus.length ? `<div class="hinweis gefahr">Passt nicht zu deinem Profil: ${esc(aus.join(', '))}</div>` : ''}
  ${pr.warn.length ? `<div class="hinweis warn"><b>Allergene:</b> ${esc(pr.warn.join(' · '))}. Die App kann Verträglichkeit nicht garantieren.</div>` : ''}
  ${ger && ger.length ? `<div class="hinweis warn">Laut deinen Einstellungen fehlt: ${esc(ger.map(g => GERAETE[g] || g).join(', '))}</div>` : ''}
  ${(() => { const h = (D.einstellungen.rezept_geraetehinweise || {})[r.id]; return h ? `<div class="hinweis klein"><b>Für dein Gerät</b> <span class="leise">(privat, aus deinem Profil)</span>: ${[h.programm ? 'Programm ' + esc(h.programm) : '', h.reis_g ? esc(h.reis_g) + ' g Reis' : '', h.fluessigkeit_ml ? esc(h.fluessigkeit_ml) + ' ml Flüssigkeit' : ''].filter(Boolean).join(' · ')}${h.hinweis ? `<br>${esc(h.hinweis)}` : ''}</div>` : ''; })()}
  ${ein.sicherheit.map(t => md(t)).join('')}${ab.sicherheit.map(a => `<div class="callout c-danger"><div class="ct">${inline(a.titel)}</div><div class="cb">${mdAnl(a.md)}</div></div>`).join('')}
  ${reiskocherRegelnHtml(r)}
  ${fort ? `<div class="hinweis">Kochfortschritt gespeichert: Schritt ${fort.schritt + 1} von ${r.schritte.length} (${esc(fort.portionen)} Portionen). <a href="#/kochen/${esc(r.id)}">Weiter kochen</a> · <button class="klein" data-a="fortschritt-weg" data-v="${esc(r.id)}">verwerfen</button></div>` : ''}
  <div class="zweispaltig"><div class="seite">
    <div class="karte"><div class="zeile" style="justify-content:space-between"><strong>Portionen</strong>
      <span class="stepper"><button data-a="port" data-v="-1" data-r="${esc(r.id)}" aria-label="weniger">−</button><output>${zahlDE(p, 1)}</output><button data-a="port" data-v="1" data-r="${esc(r.id)}" aria-label="mehr">+</button></span></div>
      <p class="leise klein">${f !== 1 ? `Rezept ist für ${esc(m.portionen)} Portionen geschrieben; Mengen sind ×${zahlDE(f, 2)} umgerechnet.` : `Originalrezept für ${esc(m.portionen)} Portionen.`}</p>
      ${(() => { const h = mengenHinweise(r, f * (r.angepasst ? Number(m.portionen) / (Number(m.portionen_original) || Number(m.portionen)) : 1), p); return h.length ? `<ul class="hinweis klein mengen-hinweise">${h.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''; })()}
      <h2 style="margin-top:.6em">Zutaten</h2>${anpassungBannerHtml(r)}${anpassPanelHtml(r)}${zutatenListe(r, p, true, !anpassDialog)}<p class="leise klein">${ico('stift', 'klein')} bei einer Zutat: Menge ändern (z. B. ganze Packung) und das Rezept anpassen.</p>
      <p class="klein"><b>Geräte:</b> ${geraeteText}</p>${ein.geraete.length || geraeteHinweise(r) ? `<details class="klein"><summary>Hinweise zu den Geräten</summary>${ein.geraete.map(t => mdAnl(t)).join('')}${geraeteHinweise(r)}</details>` : ''}
      <div class="knopfreihe"><a class="knopf haupt" href="#/kochen/${esc(r.id)}">${ico('flamme', 'klein')} Kochen starten</a><button data-a="auswahl-toggle" data-v="${esc(r.id)}">${inAuswahl ? ico('haken', 'klein') + ' In der Auswahl' : ico('plus', 'klein') + ' Zur Auswahl'}</button><button class="still" data-a="tb-rezept" data-v="${esc(r.id)}" data-p="1">Als gegessen buchen</button></div>
    </div>
    <div class="karte"><h3 style="margin-top:0">Nährwerte</h3>${naehrBox(r, p)}</div>
    ${passtDazuHtml(r)}
    <div class="karte"><h3 style="margin-top:0">Aufbewahren</h3>${vorkochBox(r)}${ab.aufbewahren ? `<details class="klein"><summary>Abkühlen, Lagern, Aufwärmen im Detail</summary>${mdAnl(ab.aufbewahren.md)}</details>` : ''}</div>
  </div><div>
    <div class="anl-kopf"><h2>${anlModus === 'kurz' ? 'Kurzanleitung' : 'Schritt für Schritt'}</h2>${anlUmschalter}</div>
    ${anlModus === 'kurz' ? kurzAnleitungHtml(r) + sicherheitHinweisHtml(r) : `${ab.ablauf ? `<details class="callout c-abstract"><summary>Ablauf auf einen Blick</summary><div class="cb">${mdAnl(ab.ablauf.md)}</div></details>` : ''}${r.angepasst ? '<p class="hinweis klein">Mengen in den Schritten sind umgerechnet, soweit sie eindeutig einer Zutat zugeordnet werden können. Stück- und Alltagsangaben im Fließtext (z. B. „2 Zehen“) beziehen sich auf das Original – maßgeblich ist die Zutatenliste. Garzeiten und Temperaturen gelten unverändert; nach den Erkennungsmerkmalen garen.</p>' : ''}<div class="schritt-liste">${schritte}</div>${sicherheitHinweisHtml(r)}`}
    ${ab.hinweise.map(a => `<details class="abschnitt-zu"><summary>${inline(a.titel)}</summary>${mdAnl(a.md)}</details>`).join('')}
    ${ein.sonst.map(t => md(t)).join('')}
    <details class="abschnitt-zu hintergrund"><summary>Quellen und Hintergrund</summary>
      ${ab.hintergrund.map(a => `<h3>${inline(a.titel)}</h3>${md(a.md)}`).join('')}
      <p class="leise klein">Kennzeichnung im Rezepttext: verlinkte Quelle = direkt gelesen · „abgeleitet“ = aus einer Quelle erklärt · „ungeprüft“ = eigener Vorschlag ohne direkt gelesene Quelle.</p></details>
  </div></div></article>`;
}

function geraeteHinweise(r, alsDetails = false) {
  const h = D.einstellungen.geraete_hinweise || {};
  const ids = [...new Set([...arr(r.meta.geraete_noetig), ...arr(r.meta.geraete_optional), ...arr(r.meta.geraete)])].filter(g => h[g]);
  if (!ids.length) return '';
  const liste = `<ul class="klein">${ids.map(g => `<li><b>${esc(GERAETE[g] || g)}:</b> ${esc(h[g])}</li>`).join('')}</ul>`;
  return alsDetails ? `<details class="callout c-info"><summary>Deine Geräte (lokale Einstellungen)</summary><div class="cb">${liste}</div></details>` : `<div class="hinweis"><b>Deine Geräte</b> (nur auf diesem Gerät gespeichert)${liste}</div>`;
}

/* ---------- Kochmodus ---------- */
let wakeLock = null;
function vKochen(id) {
  const r = R[id]; if (!r) return '<p class="leer">Rezept nicht gefunden.</p>';
  let fort = D.fortschritt[r.id];
  if (!fort) { fort = { schritt: 0, portionen: standardPortionen(r), start: new Date().toISOString() }; D.fortschritt[r.id] = fort; speichern(); }
  const i = Math.min(fort.schritt, r.schritte.length - 1), s = r.schritte[i], f = faktor(r, fort.portionen);
  const an = anleitung(s.md); const sf = schrittFelder(an.text, f, r);
  const zeit = (sf.felder.find(x => x[0].startsWith('Zeit')) || [])[1] || '';
  const mz = zeit.match(/(\d+)(?:\s*[–-]\s*(\d+))?\s*Min/);
  const letzter = i === r.schritte.length - 1;
  return `<div class="koch"><div class="koch-kopf"><a class="knopf still klein" href="#/rezept/${esc(r.id)}">${ico('zurueck', 'klein')} Pause – zum Rezept</a><button class="klein" data-a="kochen-abbrechen" data-v="${esc(r.id)}">✕ Kochen abbrechen</button></div>
  <p class="leise klein">${esc(r.titel)} · ${esc(zahlDE(Number(fort.portionen), 1))} Portionen · Fortschritt wird gespeichert; Abbrechen bucht nichts und zieht keine Zutaten ab${f !== 1 || r.angepasst ? ' · Mengen im Schritt umgerechnet' : ''}${r.angepasst ? ` · <b>angepasst:</b> ${esc(r.angepasst.beschreibung || '')} – maßgeblich ist die Zutatenliste` : ''}
    <span class="kochfarbe" role="group" aria-label="Darstellung im Kochmodus">${[['hell', 'Hell'], ['dunkel', 'Dunkel'], ['system', 'System']].map(([k, n]) => `<button class="klein" data-a="kochfarbe" data-v="${k}" aria-pressed="${((D.einstellungen.kochmodus_farbe || 'hell') === k)}">${n}</button>`).join('')}</span></p>
  <div class="fortschritt"><i style="width:${Math.round(100 * (i + 1) / r.schritte.length)}%"></i></div>
  <p class="leise klein">Schritt ${i + 1} von ${r.schritte.length} · ${esc(s.phase || '')}</p>
  <h1>${s.nr != null ? s.nr + ' · ' : ''}${inline(s.titel)}</h1>
  ${sf.dl}
  ${(() => { /* Mengenhinweise: alle im ersten Schritt, danach nur bei Schritten mit Zeitangabe */
    const fg = f * (r.angepasst ? Number(r.meta.portionen) / (Number(r.meta.portionen_original) || Number(r.meta.portionen)) : 1); if (Math.abs(fg - 1) < 0.2) return '';
    const teile = i === 0 ? mengenHinweise(r, fg, Number(fort.portionen)) : (zeit ? [`Die Zeitangabe gilt für die Originalmenge (${zahlDE(Number(r.meta.portionen_original || r.meta.portionen), 1)} Port.) – nach den Garzeichen richten, nicht hochrechnen.`] : []);
    return teile.length ? `<p class="hinweis klein">${teile.map(esc).join(' ')}</p>` : ''; })()}
  ${mz ? `<div class="knopfreihe"><button data-a="timer" data-min="${mz[1]}" data-name="${esc(s.titel)}">⏱ Timer ${mz[1]} Min.</button>${mz[2] ? `<button data-a="timer" data-min="${mz[2]}" data-name="${esc(s.titel)}">⏱ ${mz[2]} Min.</button>` : ''}<span class="leise klein">Zeiten sind Orientierung – entscheidend ist „Fertig, wenn“.</span></div>` : ''}
  ${sf.fertig}
  ${md(sf.rest)}
  ${belegeHtml(an)}
  ${geraeteHinweise(r, true)}
  <details class="klein"><summary>Alle Zutaten (${esc(fort.portionen)} Portionen)</summary>${zutatenListe(r, fort.portionen, false)}</details>
  <div style="height:80px"></div></div>
  <div class="kochnav"><button data-a="schritt" data-v="-1" ${i === 0 ? 'disabled' : ''}>← Zurück</button>${letzter ? `<button class="haupt" data-a="fertig" data-v="${esc(r.id)}">Fertig gekocht ✓</button>` : `<button class="haupt" data-a="schritt" data-v="1">Weiter →</button>`}</div>`;
}
vKochen.danach = async () => { try { if ('wakeLock' in navigator && !wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); } } catch (e) { /* nicht unterstützt */ } window.scrollTo(0, 0); };

/* ---------- Nach dem Kochen ---------- */
function vFertig(id) {
  const r = R[id]; if (!r) return '<p class="leer">Rezept nicht gefunden.</p>';
  const fort = D.fortschritt[r.id] || { portionen: standardPortionen(r) };
  const a = D.auswahl.find(x => x.rezept === r.id);
  const gekocht = fort.portionen, jetzt = a ? Math.min(a.jetzt, gekocht) : Math.min(1, gekocht);
  const f = faktor(r, gekocht);
  const abzug = r.zutaten.filter(z => z.zutat && z.menge != null && /^(g|ml)$/.test(z.einheit)).map(z => {
    const v = vorratMenge(z.zutat); return { z, menge: Math.round(z.menge * f), v };
  }).filter(x => x.v.vorhanden);
  return `<h1>Fertig: ${esc(r.titel)}</h1>
  <p class="leise">Drei getrennte Dinge: was <b>gekocht</b> wurde, was vom <b>Vorrat</b> abgeht und was du <b>isst</b>. Nichts passiert ohne „Speichern“.</p>
  <form id="fertig-form" class="karte">
    <div class="zeile"><label class="feld"><span>Gekochte Portionen</span><input type="number" name="gekocht" min="1" max="40" value="${gekocht}"></label>
    <label class="feld"><span>Davon jetzt gegessen</span><input type="number" name="gegessen" min="0" max="40" step="0.5" value="${jetzt}"></label>
    <label class="feld"><span>Rest aufbewahren in</span><select name="lager"><option value="kuehlschrank">Kühlschrank</option><option value="tiefkuehler">Tiefkühler</option></select></label></div>
    <p class="leise klein" id="rest-info"></p>
    <h3>Vom Vorrat abziehen (Vorschlag)</h3>
    ${abzug.length ? `<p class="leise klein">Nur Zutaten, die im Vorrat stehen. Mengen anpassen oder Haken entfernen.</p><ul class="zliste">${abzug.map((x, ix) => `<li><span class="menge"><input type="number" name="abzug-${ix}" value="${x.menge}" min="0" style="width:5.5em"></span><span>${esc(Z[x.z.zutat].name)} <span class="leise klein">(${esc(x.z.einheit)}; im Vorrat: ${x.v.unbekannt ? 'Menge unbekannt' : zahlDE(x.v.menge) + ' ' + esc(vorratEinheit(x.z.zutat) || '')})</span></span><span><input type="checkbox" name="abzug-an-${ix}" checked aria-label="abziehen"></span></li>`).join('')}</ul>` : '<p class="leise klein">Keine passenden Vorratseinträge – nichts abzuziehen.</p>'}
    <details class="rueckmeldung" open><summary><b>Kurze Rückmeldung</b> <span class="leise klein">– optional, alles darf leer bleiben</span></summary>
    ${(() => { const sel = (name, titel, liste) => `<label class="feld"><span>${titel}</span><select name="${name}"><option value="">–</option>${liste.map(([k, t]) => `<option value="${k}">${esc(t)}</option>`).join('')}</select></label>`;
      const dauer = fort.start ? Math.round((Date.now() - new Date(fort.start)) / 60000) : ''; const dauerOk = dauer && dauer > 0 && dauer < 600;
      return `<div class="zeile">${sel('nochmal', 'Wieder kochen?', [['ja', 'ja'], ['vielleicht', 'vielleicht'], ['nein', 'nein']])}${sel('geschmack', 'Geschmack', RM_GESCHMACK)}${sel('konsistenz', 'Konsistenz', RM_KONSISTENZ)}</div>
      <div class="zeile">${sel('portion', 'Portionsgröße', RM_PORTION)}${sel('schwierigkeit', 'Schwierigkeit', RM_SCHWER)}<label class="feld"><span>Tatsächliche Dauer (Min.)</span><input type="number" name="dauer" min="1" max="600" inputmode="numeric" value="${dauerOk ? dauer : ''}" style="width:6em"><small>${dauerOk ? 'seit Kochstart gemessen – bei Pausen anpassen' : ''}</small></label></div>
      <fieldset class="rm-probleme"><legend>Probleme (freiwillig, mehrere möglich)</legend><div class="wahl">${RM_PROBLEME.map(([k, t]) => `<label class="wahl-chip"><input type="checkbox" name="problem" value="${k}"> ${esc(t)}</label>`).join('')}</div>
        <label class="feld"><span>Was lief schief? (frei)</span><input name="problem_text" maxlength="200" placeholder="z. B. Sauce zu früh reduziert"></label></fieldset>
      <label class="feld"><span>Nächstes Mal ändern</span><input name="aenderung" maxlength="200" placeholder="z. B. weniger Honig, mehr Gemüse"></label>
      <label class="feld"><span>Notiz</span><textarea name="notiz" rows="2"></textarea></label>
      <p class="leise klein">Die Rückmeldung bleibt bei diesem Kochprotokoll. Das Rezept wird nicht automatisch geändert, und eine schlechte Bewertung wird nicht zur allgemeinen Abneigung. Beim nächsten Öffnen des Rezepts erscheint ein kurzer Hinweis.</p>`; })()}</details>
    ${a ? '<label><input type="checkbox" name="ausAuswahl" checked> aus der Auswahl entfernen</label>' : ''}
    <div class="knopfreihe"><button type="submit" class="haupt">Speichern</button><a class="knopf" href="#/kochen/${esc(r.id)}">Zurück zum Kochen</a></div>
  </form>`;
}
function restGrenze(r, lager) {
  const m = r.meta;
  if (lager === 'tiefkuehler') return m.vorkochen_tiefkuehl === 'ja' && m.tk_max_monate ? { bis: plusTage(heute(), Math.round(m.tk_max_monate * 30)), beleg: 'Rezeptangabe' } : { bis: null, beleg: 'Tiefkühl-Dauer nicht belegt – nicht verlängern, regelmäßig prüfen' };
  if (m.vorkochen_kuehlschrank === 'nein') return { bis: heute(), beleg: 'laut Rezept nicht zum Aufbewahren geeignet' };
  const t = m.vorkochen_kuehlschrank === 'ja' && m.kuehl_max_tage ? Number(m.kuehl_max_tage) : 2;
  return { bis: plusTage(heute(), t), beleg: m.vorkochen_kuehlschrank === 'ja' && m.kuehl_max_tage ? 'Rezeptangabe (BfR)' : 'allgemeine BfR-Grenze 2–3 Tage, vorsichtig 2' };
}
vFertig.danach = (id) => {
  const r = R[id]; const form = $('#fertig-form'); if (!form) return;
  const info = () => { const g = Number(form.gekocht.value) || 0, e = Number(form.gegessen.value) || 0, rest = Math.max(0, g - e); const gr = restGrenze(r, form.lager.value); $('#rest-info').textContent = rest ? `${zahlDE(rest, 1)} Restportion${rest === 1 ? '' : 'en'} → ${LAGER[form.lager.value]}, ${gr.bis ? 'verbrauchen bis ' + datumDE(gr.bis) : 'Datum offen'} (${gr.beleg}).` : 'Keine Restportionen.'; };
  form.addEventListener('input', info); info();
  form.addEventListener('submit', ev => {
    ev.preventDefault();
    const g = Number(form.gekocht.value) || 0, e = Math.min(g, Number(form.gegessen.value) || 0), lager = form.lager.value;
    const fort = D.fortschritt[r.id] || {};
    const f = faktor(r, fort.portionen || g);
    const abzug = r.zutaten.filter(z => z.zutat && z.menge != null && /^(g|ml)$/.test(z.einheit)).filter(z => vorratMenge(z.zutat).vorhanden);
    aendere('Gespeichert: gekocht, Vorrat, Gegessen', d => {
      const kid = uid('koc');
      const abgezogen = [];
      abzug.forEach((z, ix) => { if (!form['abzug-an-' + ix] || !form['abzug-an-' + ix].checked) return; let rest = Number(form['abzug-' + ix].value) || 0; abgezogen.push({ zutat: z.zutat, menge: rest, einheit: z.einheit });
        for (const v of d.vorrat.filter(v => v.zutat === z.zutat && v.menge != null && v.menge !== '' && v.einheit === z.einheit).sort((a, b) => (b.geoeffnet ? 1 : 0) - (a.geoeffnet ? 1 : 0))) { const nimm = Math.min(rest, Number(v.menge)); v.menge = Math.round((Number(v.menge) - nimm) * 10) / 10; rest -= nimm; if (rest <= 0) break; }
        d.vorrat = d.vorrat.filter(v => !(v.zutat === z.zutat && v.menge !== null && v.menge !== '' && Number(v.menge) <= 0)); });
      d.kochprotokolle.push({ id: kid, rezept: r.id, rezept_version: r.meta.version || 1, datum: heute(), portionen_gekocht: g, portionen_direkt_gegessen: e, vorrat_abzug: abgezogen.length ? 'bestaetigt' : 'keiner', abgezogen, nochmal: form.nochmal.value, geschmack: form.geschmack.value, konsistenz: form.konsistenz.value, portion: form.portion.value, schwierigkeit: form.schwierigkeit.value, dauer_min: Number(form.dauer.value) || null, probleme: [...form.querySelectorAll('input[name="problem"]:checked')].map(x => x.value), problem_text: (form.problem_text ? form.problem_text.value.trim() : ''), aenderung: form.aenderung.value.trim(), notiz: form.notiz.value, variante: r.angepasst && r.angepasst.variante ? r.angepasst.variante : null, naehr_pro_portion: r.naehrwerte.pro_portion, naehr_status: r.naehrwerte.status, angepasst: r.angepasst ? { mengen: r.angepasst.mengen, portionen: r.angepasst.portionen, beschreibung: r.angepasst.beschreibung } : null });
      if (e > 0) { const ein = rezeptEintrag(r, e, 'frisch', { kochprotokoll: kid }); ein.datum = heute(); d.tagebuch.push(ein); }
      if (g - e > 0) { const gr = restGrenze(r, lager); d.restportionen.push({ id: uid('rest'), kochprotokoll: kid, rezept: r.id, rezept_version: r.meta.version || 1, titel: r.titel, portionen: g - e, lagerort: lager, gekocht_am: heute(), verbrauchen_bis: gr.bis, grenze_beleg: gr.beleg, naehr_pro_portion: r.naehrwerte.pro_portion, mikro_pro_portion: r.naehrwerte.mikro_pro_portion || null, status: r.naehrwerte.status }); }
      delete d.fortschritt[r.id];
      if (d.anpassungen) delete d.anpassungen[r.id];   // Anpassung galt nur für diesen Kochvorgang; Varianten bleiben
      delete portionenWahl[r.id];
      if (form.ausAuswahl && form.ausAuswahl.checked) d.auswahl = d.auswahl.filter(a => a.rezept !== r.id);
    }, { neuZeichnen: false });
    location.hash = '#/vorrat';
  });
};
const mal = (n, f) => Object.fromEntries(Object.entries(n || {}).map(([k, v]) => [k, v == null ? null : Math.round(v * f * 10) / 10]));

/* ---------- Auswahl (mehrere Gerichte) ---------- */
function vAuswahl() {
  if (!D.auswahl.length) return `<h1>Gerichte</h1>${planTabs('auswahl')}<p class="leer">Noch nichts ausgewählt. Im <a href="#/entdecken">Kochbuch</a> Gerichte mit „+ Auswahl“ hinzufügen – zum Beispiel zwei Gerichte mit mehreren Portionen für die nächsten Tage.</p>`;
  let aktiv = 0, gesamt = 0, warnungen = [];
  const tage = Number(D.planung.tage) || 0;
  const zaehl = {};
  const zeilen = D.auswahl.map((a, ix) => {
    const r = R[a.rezept]; if (!r) return '';
    const p = a.jetzt + a.vorkochen, info = rezeptInfo(r), m = r.meta;
    const durchg = m.portionen_pro_durchgang ? Math.ceil(p / m.portionen_pro_durchgang) : null;
    aktiv += info.aktiv || 0; gesamt = Math.max(gesamt, info.gesamt || 0);
    if (durchg && durchg > 1) warnungen.push(`${r.titel}: ${durchg} Durchgänge in Pfanne/Topf – aktive Zeit steigt (nicht genau berechnet).`);
    if (m.skalierung_max_portionen && p > m.skalierung_max_portionen) warnungen.push(`${r.titel}: mehr als ${m.skalierung_max_portionen} Portionen überschreiten die Gerätegrenze.`);
    if (a.vorkochen > 0) { const gr = restGrenze(r, 'kuehlschrank'); const t = tageBis(gr.bis); if (m.vorkochen_kuehlschrank === 'nein') warnungen.push(`${r.titel}: nicht zum Vorkochen geeignet.`); else if (tage && tage > t) warnungen.push(`${r.titel}: gekocht hält im Kühlschrank bis ${datumDE(gr.bis)} (${gr.beleg}) – für ${tage} Tage reicht das nicht. Später frisch kochen oder einfrieren (Dauer nicht belegt).`); }
    new Set(r.zutaten.filter(z => z.zutat && z.bedarf !== 'grundvorrat').map(z => z.zutat)).forEach(z => { zaehl[z] = (zaehl[z] || 0) + 1; });
    const np = r.naehrwerte.pro_portion;
    return `<div class="karte"><div class="zeile" style="justify-content:space-between"><a href="#/rezept/${esc(r.id)}"><strong>${esc(r.titel)}</strong></a><button class="klein" data-a="auswahl-weg" data-v="${ix}">entfernen</button></div>
      ${a.zu && R[a.zu] ? `<p class="leise klein" style="margin:0">Ergänzung zu <a href="#/rezept/${esc(a.zu)}">${esc(kurztitel(R[a.zu].titel))}</a></p>` : ''}${r.angepasst ? `<p class="klein" style="margin:0"><span class="chip akzent">angepasst</span> ${esc(r.angepasst.beschreibung || '')}</p>` : ''}
      <div class="zeile"><span class="stepper">jetzt <button data-a="aw" data-ix="${ix}" data-k="jetzt" data-v="-1">−</button><output>${zahlDE(a.jetzt, 1)}</output><button data-a="aw" data-ix="${ix}" data-k="jetzt" data-v="1">+</button></span>
      <span class="stepper">vorkochen <button data-a="aw" data-ix="${ix}" data-k="vorkochen" data-v="-1">−</button><output>${a.vorkochen}</output><button data-a="aw" data-ix="${ix}" data-k="vorkochen" data-v="1">+</button></span></div>
      <p class="leise klein">aktiv ${info.aktiv || '?'} Min. · gesamt ${info.gesamt || '?'} Min. · ${np.kcal != null ? `≈ ${zahlDE(np.kcal)} kcal, ${zahlDE(np.protein)} g Eiweiß pro Portion` : 'Nährwerte unvollständig'} · Vorkochen: ${m.vorkochen_kuehlschrank === 'ja' ? `Kühlschrank ${m.kuehl_max_tage || 2} Tage` : m.vorkochen_kuehlschrank === 'nein' ? 'nein' : 'nicht belegt'}</p></div>`;
  }).join('');
  const gemeinsam = Object.entries(zaehl).filter(([, n]) => n > 1).map(([z]) => Z[z].name);
  return `<h1>Gerichte</h1>${planTabs('auswahl')}
  <p class="leise">Kein Wochenplan: Wähle Gerichte und Portionen für „jetzt“ und „vorkochen“. Die Einkaufsliste fasst alles zusammen.</p>
  ${zeilen}
  <div class="karte"><label class="feld"><span>Wie viele Tage möchtest du damit versorgt sein? (optional)</span><input type="number" min="0" max="14" data-a="tage" value="${esc(D.planung.tage)}" style="width:6em"></label>
  <ul class="klein"><li>Summe aktive Arbeit ca. <b>${aktiv} Min.</b> (nacheinander; manches läuft parallel). Längste Gesamtzeit: ${gesamt} Min.</li>
  ${gemeinsam.length ? `<li>Gemeinsame Zutaten: ${esc(gemeinsam.join(', '))} – eine Packung reicht eher für beide.</li>` : ''}
  <li><b>Einkaufsreichweite ≠ Lagerdauer:</b> Rohe Zutaten halten je nach Packungsdatum; fertig Gekochtes hält nur so lange wie unten angegeben.</li>
  ${warnungen.map(w => `<li class="status-nein">${esc(w)}</li>`).join('')}</ul>
  ${kostenHtml(D.auswahl.filter(a => R[a.rezept]).map(a => ({ rezept: a.rezept, portionen: a.jetzt + a.vorkochen })), (D.wochenplan && D.wochenplan.einst || {}).budget ?? '', 'beide', true)}
  <div class="knopfreihe"><a class="knopf haupt" href="#/einkauf">🛒 Einkaufsliste</a>${D.auswahl.filter(a => R[a.rezept]).length >= 2 ? '<a class="knopf" href="#/ablauf">Gemeinsamer Kochablauf</a>' : ''}</div></div>`;
}

/* ---------- Einkaufsliste ---------- */
function einkaufsPosten() {
  const posten = {};
  for (const a of D.auswahl) {
    const r = R[a.rezept]; if (!r) continue; const f = faktor(r, a.jetzt + a.vorkochen);
    for (const z of r.zutaten) {
      if (!z.zutat && /^Wasser/i.test(z.text)) continue;
      const key = (z.zutat || z.text) + '|' + (z.menge != null ? z.einheit : 'text');
      const p = posten[key] || (posten[key] = { key, zutat: z.zutat, name: z.zutat && Z[z.zutat] ? Z[z.zutat].name : z.text, einheit: z.einheit, menge: 0, texte: [], bedarf: 'optional', rezepte: [] });
      if (z.menge != null) p.menge += z.menge * f; else p.texte.push([z.menge_text, z.einheit].filter(Boolean).join(' '));
      const rang = { notwendig: 3, grundvorrat: 2, optional: 1 };
      if ((rang[z.bedarf] || 3) > (rang[p.bedarf] || 0)) p.bedarf = z.bedarf || 'notwendig';
      if (!p.rezepte.includes(r.titel)) p.rezepte.push(r.titel);
    }
  }
  return Object.values(posten).map(p => {
    if (p.zutat) { const v = vorratMenge(p.zutat);
      p.vorrat = v; p.fehlt = p.menge;
      // 2.48.3 (C1): Vorrat in die Rezepteinheit umrechnen (Stück ↔ g, ml ↔ g); „prüfen“ nur ohne Umrechnungsweg
      const vi = v.vorhanden && !v.unbekannt && p.menge > 0 ? vorratIn(p.zutat, p.einheit) : null;
      if (vi && vi.ok) vorratVerrechnen(p, vi);
      if (v.vorhanden && v.reicht) p.fehlt = 0;
      else if (v.vorhanden && !(vi && vi.ok)) p.pruefen = true; }
    else p.fehlt = p.menge;
    return p;
  });
}
/* ---------- Praktische Kaufeinheiten (zusätzlich zur präzisen Rezeptmenge) ----------
   Nur mit belegter Grundlage (USDA FoodData Central, SR Legacy – Portionsgewichte, abgerufen 2026-11-17) oder eigenem Stückgewicht.
   Schwankende Größen → Spanne bzw. „abwiegen“; keine Umrechnung zwischen Einheiten ohne Grundlage. */
const STUECK_BELEG = {
  'zut-ei': { min: 44, max: 56, wort: ['Ei', 'Eier'], basis: 'ohne Schale', quelle: 'USDA SR Legacy 171287: Ei ohne Schale M 44 g, L 50 g, XL 56 g' },
  'zut-banane': { min: 101, max: 136, mittel: 118, wort: ['Banane', 'Bananen'], basis: 'ohne Schale', quelle: 'USDA SR Legacy 173944: Banane ohne Schale klein 101 g, mittel 118 g, groß 136 g' },
  'zut-zwiebel': { min: 70, max: 150, wort: ['Zwiebel', 'Zwiebeln'], quelle: 'USDA SR Legacy 170000: klein 70 g, mittel 110 g, groß 150 g' },
  'zut-knoblauch': { min: 3, max: 3, wort: ['Zehe', 'Zehen'], quelle: 'USDA SR Legacy 169230: 1 Zehe ca. 3 g – Zehen schwanken stark' },
  'zut-salatgurke': { min: 301, max: 301, wort: ['Gurke', 'Gurken'], basis: 'mit Schale', quelle: 'USDA SR Legacy 168409 (FoodData Central): 1 Gurke mit Schale (21 cm) 301 g – deutsche Salatgurken sind oft größer, einmal abwiegen' }
};
const EI_TEIL = { 'zut-eigelb': { je: 17, rest: 'zut-eiweiss', restJe: 33, wort: 'Eigelb', restWort: 'Eiweiß' }, 'zut-eiweiss': { je: 33, rest: 'zut-eigelb', restJe: 17, wort: 'Eiweiß', restWort: 'Eigelb' } };
const EI_TEIL_QUELLE = 'USDA SR Legacy 172184/172183: großes Ei – Eigelb 17 g, Eiweiß 33 g';
const ZITRUS = { 'zut-zitrone': { saft: 48, frucht: [58, 84], wort: ['Zitrone', 'Zitronen'], quelle: 'USDA SR Legacy 167747/167746: Saft je Zitrone 48 g, Frucht ohne Schale 58–84 g' }, 'zut-limette': { saft: 44, frucht: [67, 67], wort: ['Limette', 'Limetten'], quelle: 'USDA SR Legacy 168156/168155: Saft je Limette 44 g, Frucht 67 g' } };
const frischKraut = id => { const z = Z[id]; return !!z && z.kategorie === 'gewuerz_kraut' && /petersil|koriander$|basilikum|schnittlauch|minze|dill|kerbel|estragon|salbei|thymian|rosmarin|majoran|oregano frisch|zitronenmelisse/i.test(id + ' ' + z.name) && !/saat|gemahlen|getrocknet|pulver|wurzel/i.test(id + ' ' + z.name); };
// Zutaten, die üblicherweise stückweise gekauft werden (nur dort ist ein eigenes Stückgewicht sinnvoll)
const stueckware = id => { const z = Z[id]; if (!z || !['gemuese', 'obst', 'ei'].includes(z.kategorie)) return false; const n = id + ' ' + z.name;
  return (id === 'zut-ei' || /zwiebel|schalotte|knoblauch|karotte|möhre|paprika|zucchini|aubergine|gurke|tomate|kartoffel|süßkartoffel|apfel|birne|banane|avocado|mango|lauch|porree|fenchel|kohlrabi|brokkoli|blumenkohl|kürbis|rote bete|pastinake|sellerieknolle|ingwer|chili|peperoni|pfirsich|nektarine|orange|grapefruit|kiwi/i.test(n)) && !/dose|passiert|tiefgek|getrocknet|mark|saft|püree|pulver|stück(e)? aus|konserve|eingelegt|cherry/i.test(n); };
function eigenesStueck(zid) { const s = (D.stueckgewichte || {})[zid]; return s && s.g > 0 ? s : null; }
/* 2.48.3 (C1): Vorrat in die Einheit des Bedarfs umrechnen. Stück ↔ g/ml über dein Stückgewicht, sonst das belegte Stückgewicht
   (Mittelwert der Spanne, Basis wie im Rezept – Ei und Banane ohne Schale), sonst die Packungsgröße des Produkts am Vorratseintrag;
   ml ↔ g nur über eine belegte Dichte. Gibt es für einen Eintrag keinen Weg, ist das Ergebnis nicht verrechenbar (→ „Menge prüfen“). */
const einhNorm = e => { const s = String(e == null || e === '' ? 'g' : e).trim().toLowerCase(); return /^(stk|st\.?|stück|stueck)$/.test(s) ? 'stk' : s; };
function stueckGewicht(zid, v) {
  const eig = eigenesStueck(zid), sb = STUECK_BELEG[zid];
  if (eig) return { g: eig.g, quelle: 'dein Stückgewicht', basis: sb && sb.basis, eigen: true };
  if (sb) return { g: sb.mittel || (sb.min + sb.max) / 2, quelle: sb.quelle.split(':')[0], basis: sb.basis, spanne: sb.min !== sb.max };
  const ref = v && (v.produkt || v.lebensmittel); const l = ref && ((D.lebensmittel || []).find(x => x.id === ref) || arr(K.produkte).find(x => x.id === ref));
  const pk = l ? Number(String(l.packung == null ? '' : l.packung).replace(',', '.')) : 0; const pe = l && einhNorm(l.packung_einheit);
  return pk > 0 && /^(g|ml)$/.test(pe) ? { g: pk, e: pe, quelle: 'Packungsgröße ' + [l.marke, l.name].filter(Boolean).join(' '), packung: true } : null;
}
function inEinheit(menge, von, nach, zid, v) {
  const fakt = { kg: ['g', 1000], l: ['ml', 1000] }; von = einhNorm(von); nach = einhNorm(nach);
  if (fakt[von]) { menge *= fakt[von][1]; von = fakt[von][0]; }
  let teil = 1; if (fakt[nach]) { teil = fakt[nach][1]; nach = fakt[nach][0]; }
  if (von === nach) return { menge: menge / teil };
  const info = {}; const d = Number((Z[zid] || {}).dichte);
  const gm = (m, a, b) => { if (a === b) return m; if (!(d > 0) || !/^(g|ml)$/.test(a) || !/^(g|ml)$/.test(b)) return null; info.dichte = d; return a === 'ml' ? m * d : m / d; };
  if (von === 'stk' || nach === 'stk') { const s = stueckGewicht(zid, v); if (!s) return null; info.sg = s; const se = s.e || 'g';
    if (von === 'stk') { info.stk = menge; const m = gm(menge * s.g, se, nach); return m == null ? null : Object.assign(info, { menge: m / teil }); }
    const m = gm(menge, von, se); return m == null ? null : Object.assign(info, { menge: m / s.g }); }
  const m = gm(menge, von, nach); return m == null ? null : Object.assign(info, { menge: m / teil });
}
// Vorrat einer Zutat in der Einheit `einheit`: { ok, menge, stk (Stück im Vorrat), sg (Stückgewicht), text („10 Stück ≈ 500 g“) }
function vorratIn(zid, einheit) {
  const v = vorratMenge(zid); if (!v.vorhanden || v.unbekannt) return { ok: false, v };
  let menge = 0, stk = 0, sg = null, um = false; const orig = {};
  for (const x of D.vorrat) {
    if (x.zutat !== zid || x.menge == null || x.menge === '') continue; if (x.verbrauchsdatum && tageBis(x.verbrauchsdatum) < 0) continue;
    const r = inEinheit(Number(x.menge), x.einheit, einheit, zid, x); if (!r) return { ok: false, v, ohneWeg: true };
    menge += r.menge; const oe = einhNorm(x.einheit); orig[oe] = (orig[oe] || 0) + Number(x.menge);
    if (r.stk != null) { stk += r.stk; sg = sg || r.sg; } if (oe !== einhNorm(einheit)) um = true; if (r.sg && !sg) sg = r.sg;
  }
  const eT = e => e === 'stk' ? 'Stück' : e;
  const text = um ? `${Object.entries(orig).map(([e, m]) => zahlDE(m) + ' ' + eT(e)).join(' + ')} ≈ ${zahlDE(Math.round(menge * 10) / 10)} ${eT(einhNorm(einheit))}` : '';
  const basis = sg ? `${sg.eigen ? 'dein Stückgewicht ' + zahlDE(sg.g) + ' g' + (sg.basis ? ' – Rezepte rechnen ' + sg.basis + ', bitte so gewogen' : '') : sg.packung ? sg.quelle : 'je Stück ca. ' + zahlDE(Math.round(sg.g)) + ' g' + (sg.basis ? ' ' + sg.basis : '') + ', ' + sg.quelle}` : '';
  return { ok: true, menge, stk, sg, umgerechnet: um, text, basis, v };
}
// Bedarf gegen umgerechneten Vorrat: fehlt = Bedarf − Vorrat. Liegt der Vorrat in Stück vor und fehlt weniger als ein Viertel Stück
// (geschätztes Stückgewicht; mit eigenem Stückgewicht ein Zehntel), gilt es als „knapp, reicht vermutlich“ statt als Kaufposten.
function vorratVerrechnen(p, vi) {
  p.fehlt = Math.max(0, p.menge - vi.menge); if (vi.umgerechnet) p.umrechnung = vi;
  if (p.fehlt > 0 && vi.stk > 0 && vi.sg && einhNorm(p.einheit) !== 'stk') {
    if (p.fehlt < (vi.sg.eigen ? 0.1 : 0.25) * vi.sg.g) { p.knapp = p.fehlt; p.fehlt = 0; }
    else p.fehltStk = Math.ceil(p.fehlt / vi.sg.g - 1e-9); }
  return p;
}
// Rezepte zur Resteverwertung: enthalten die Zutat, sind nicht schon ausgewählt; wenige Zutaten zuerst
function resteRezepte(zid, n = 3) {
  const drin = new Set(D.auswahl.map(a => a.rezept));
  return K.rezepte.map(r => R[r.id] || r).filter(r => !drin.has(r.id) && !ausgeschlossen(r).length && r.zutaten.some(z => z.zutat === zid && z.menge != null)).sort((a, b) => a.zutaten.length - b.zutaten.length).slice(0, n);
}
const resteLinks = l => l.map(r => `<a href="#/rezept/${esc(r.id)}">${esc(kurztitel(r.titel))}</a>`).join(', ');
// Zitrusfrüchte: Saft, Scheiben/Spalten und Abrieb aus denselben Früchten planen (über alle ausgewählten Rezepte)
function zitrusPlan(zid) {
  const c = ZITRUS[zid]; if (!c) return null; let saft = 0, stueckG = 0, abrieb = 0, offen = 0;
  for (const a of D.auswahl) { const r = R[a.rezept]; if (!r) continue; const f = faktor(r, a.jetzt + a.vorkochen);
    r.zutaten.filter(z => z.zutat === zid).forEach(z => { const t = (z.text || '') + ' ' + (z.zustand || '');
      if (z.menge == null) { offen++; return; } const m = z.menge * f;
      if (z.einheit === 'ml' || /saft/i.test(t)) saft += m; else if (/abrieb|schale/i.test(t) && z.einheit === 'g') abrieb += m; else if (z.einheit === 'g') stueckG += m; else offen++; }); }
  const ausSaft = saft ? Math.ceil(saft / c.saft - 0.05) : 0; const ausStueckMin = stueckG ? Math.ceil(stueckG / c.frucht[1]) : 0; const ausStueckMax = stueckG ? Math.ceil(stueckG / c.frucht[0]) : 0;
  const min = Math.max(ausSaft + ausStueckMin, abrieb || offen ? 1 : 0), max = Math.max(ausSaft + ausStueckMax, abrieb || offen ? 1 : 0);
  return { saft, stueckG, abrieb, offen, min, max, c };
}
function kaufHinweis(p, alle) {
  const h = []; const zid = p.zutat; const f = p.fehlt; if (!(f > 0) && !p.texte.length) return '';
  // 1) Bruchteile von Stück/Schote/Stängel → ganze Einheiten kaufen
  if (['Stück', 'Schote', 'Stängel', 'Zweig', 'Blatt'].includes(p.einheit) && f > 0 && Math.abs(f - Math.round(f)) > 0.01) h.push(`kaufen: ${Math.ceil(f)} ${esc(p.einheit)} (Rezept braucht ${fmtMenge(f, p.einheit)} – Rest bleibt übrig)`);
  // 2) Eigelb/Eiweiß → ganze Eier, mit Resteverwertung des anderen Teils
  if (zid && EI_TEIL[zid] && p.einheit === 'g' && f > 0) { const t = EI_TEIL[zid]; const n = Math.ceil(f / t.je - 0.05); const rr = resteRezepte(t.rest);
    h.push(`≈ ${n} ${n === 1 ? 'Ei' : 'Eier'} für ${fmtMenge(f, 'g')} g ${t.wort} (je großes Ei ca. ${t.je} g; bei kleineren Eiern eher eins mehr – ${esc(EI_TEIL_QUELLE)}). Übrig: ca. ${n * t.restJe} g ${t.restWort}${rr.length ? ` – passt z. B. zu ${resteLinks(rr)}` : ' – im Katalog gibt es dafür noch kein weiteres passendes Rezept'}.${alle.some(x => x.zutat === 'zut-ei') ? ' Zusammen mit dem Posten „Ei“ einkaufen.' : ''}`); }
  // 3) Stückgewicht: eigenes (Vorrang) oder belegtes → Spanne
  const eig = zid && eigenesStueck(zid); const sb = zid && STUECK_BELEG[zid];
  if ((eig || sb) && p.einheit === 'g' && f > 0) {
    const [lo, hi] = eig ? [eig.g, eig.g] : [sb.min, sb.max]; const a = Math.ceil(f / hi - 0.05), b = Math.ceil(f / lo - 0.05); const w = sb ? sb.wort : ['Stück', 'Stück'];
    h.push(`≈ ${a === b ? a : a + '–' + b} ${b === 1 ? w[0] : w[1]} ${eig ? `(dein Stückgewicht ${zahlDE(eig.g)} g)` : `(${esc(sb.quelle)})`} – bei Bedarf abwiegen`);
  }
  // 4) Zitrusfrüchte: einmal pro Frucht planen (Saft + Abrieb + Scheiben aus denselben Früchten)
  if (zid && ZITRUS[zid] && alle.find(x => x.zutat === zid) === p) { const z = zitrusPlan(zid);
    if (z && z.max) { const teile = [z.saft ? `Saft ${fmtMenge(z.saft, 'ml')} ml/g` : '', z.stueckG ? `Scheiben/Spalten ${fmtMenge(z.stueckG, 'g')} g` : '', z.abrieb ? `Abrieb ${fmtMenge(z.abrieb, 'g')} g (Schale derselben Frucht, unbehandelt kaufen)` : '', z.offen ? 'ohne Mengenangabe zum Servieren' : ''].filter(Boolean);
      h.push(`${esc(z.c.wort[1])} insgesamt: ca. ${z.min === z.max ? z.min : z.min + '–' + z.max} Stück für ${teile.join(', ')} – nicht doppelt kaufen (${esc(z.c.quelle)}; Saftmenge schwankt, lieber eine mehr).`); } }
  // 5) Frische Kräuter in kleinen Mengen → kleinste Kaufeinheit, Rest einplanen
  if (zid && frischKraut(zid) && p.einheit === 'g' && f > 0 && f < 40) { const rr = resteRezepte(zid); h.push(`kleinste Kaufeinheit (Bund oder Topf) – Gewicht je Bund ist nicht belegt, also abwiegen oder schätzen.${rr.length ? ` Rest z. B. für ${resteLinks(rr)}.` : ''}`); }
  // 6) Gleiche Zutat in anderen Einheiten: nicht zusammenrechnen
  if (zid) { const andere = alle.filter(x => x !== p && x.zutat === zid && x.einheit !== p.einheit && !(ZITRUS[zid])); if (andere.length && alle.find(x => x.zutat === zid) === p) h.push(`auch als ${andere.map(x => x.menge ? fmtMenge(x.fehlt, x.einheit) + ' ' + esc(x.einheit || '') : esc(x.texte.join(', '))).join(' und ')} – ohne belegte Umrechnung nicht zusammengerechnet`); }
  // Eigenes Stückgewicht eintragen (Obst, Gemüse, Eier in g) – wird ab dann für die Spanne verwendet
  const stkFeld = zid && p.einheit === 'g' && f > 0 && stueckware(zid) && !ZITRUS[zid]
    ? `<details class="stk-eigen"><summary>${eig ? `eigenes Stückgewicht: ${zahlDE(eig.g)} g – ändern` : 'eigenes Stückgewicht eintragen'}</summary><label class="feld"><span>1 Stück wiegt (g)</span><input type="number" inputmode="decimal" min="1" max="5000" data-stk-g="${esc(zid)}" value="${eig ? esc(eig.g) : ''}" style="width:6em"></label> <button type="button" class="klein" data-a="stk-speichern" data-v="${esc(zid)}">Speichern</button>${eig ? ` <button type="button" class="klein still" data-a="stk-weg" data-v="${esc(zid)}">entfernen</button>` : ''}<p class="leise klein">Einmal abwiegen genügt${sb && sb.basis === 'ohne Schale' ? ' – ohne Schale wiegen, so rechnen die Rezepte' : ''}. Gilt nur auf diesem Gerät.</p></details>` : '';
  return h.length || stkFeld ? `<br><span class="kaufhinweis klein">${h.map(x => `<span>${x}</span>`).join('')}${stkFeld}</span>` : '';
}
/* 2.38: Warengruppen zuklappbar mit Anzahl. Ganz abgehakte Gruppen klappen von selbst zu (außer man öffnet sie wieder); Zustand gilt für die Sitzung. */
const ekZu = new Set();
function ekGruppenHtml(liste, zeile, pre) {
  // 2.39: abgehakte Artikel ans Gruppenende (Reihenfolge sonst unverändert)
  return LADEN.map((n, ix) => { const g = liste.filter(p => (p.zutat ? ladenbereich(p.zutat) : 10) === ix).sort((a, b) => (D.einkauf.abgehakt[a.key] ? 1 : 0) - (D.einkauf.abgehakt[b.key] ? 1 : 0)); if (!g.length) return '';
    const erl = g.filter(p => D.einkauf.abgehakt[p.key]).length; const id = pre + ix; const zu = ekZu.has(id) || (erl === g.length && !ekZu.has('auf:' + id));
    return `<details class="ek-gruppe" data-ek-gruppe="${esc(id)}"${zu ? '' : ' open'}><summary><span class="ek-gname">${esc(n)}</span><span class="ek-anzahl">${erl ? `${erl} von ${g.length} ✓` : g.length}</span></summary><ul>${g.map(zeile).join('')}</ul></details>`; }).join('');
}
document.addEventListener('toggle', ev => { const d = ev.target; if (!d.dataset || !d.dataset.ekGruppe) return; const id = d.dataset.ekGruppe;
  if (d.open) { ekZu.delete(id); ekZu.add('auf:' + id); } else { ekZu.add(id); ekZu.delete('auf:' + id); } }, true);
// Abschnitte „Vorrat“ und „Preise“ am Ende von Einkauf (früher eigene Reiter bzw. Segment)
function einkaufAbschnitteHtml() {
  const rest = D.restportionen.filter(p => p.portionen > 0).length; const nPreise = typeof preise === 'function' ? arr(preise()).length : arr(D.preise).length;
  return `<section class="karte ek-abschnitt" aria-label="Vorrat"><a class="ek-weiter" href="#/vorrat"><span><b>Vorrat</b><br><span class="leise klein">${D.vorrat.length} ${D.vorrat.length === 1 ? 'Lebensmittel' : 'Lebensmittel'}${rest ? ` · ${rest} ${rest === 1 ? 'Restportion' : 'Restportionen'}` : ''} · Was kann ich damit kochen?</span></span>${ico('weiter', 'klein')}</a></section>
    <section class="karte ek-abschnitt" aria-label="Preise"><a class="ek-weiter" href="#/preise"><span><b>Preise</b><br><span class="leise klein">${nPreise ? nPreise + ' gespeichert' : 'noch keine'} · eintragen, einfügen, Verlauf</span></span>${ico('weiter', 'klein')}</a></section>
    <section class="karte ek-abschnitt" aria-label="Einkäufe"><a class="ek-weiter" href="#/einkaeufe"><span><b>Einkäufe</b><br><span class="leise klein">${arr(D.einkaeufe).length ? arr(D.einkaeufe).length + ' abgeschlossen' : 'noch keine'} · Auswertung, Für Claude teilen</span></span>${ico('weiter', 'klein')}</a></section>`;
}
function vEinkauf() {
  if (typeof ekModusAn === 'function' && ekModusAn()) return ekModusHtml();   // 2.45.1: Einkaufsmodus im Laden
  const ausPlan = typeof planEinkaufHtml === 'function' ? planEinkaufHtml() : '';
  if (!D.auswahl.length) return `<h1>Einkauf</h1>${typeof nachkaufenHtml === 'function' ? nachkaufenHtml() : ''}${ausPlan}<p class="leise klein">Gerichte, die du unter <a href="#/auswahl">Planen › Gerichte</a> auswählst, erscheinen hier zusätzlich.</p>${einkaufAbschnitteHtml()}`;
  const posten = einkaufsPosten(); const gv = D.einstellungen.grundvorrat;
  const grund = posten.filter(p => p.bedarf === 'grundvorrat' && !(gv && gv.includes(p.zutat)) && !(p.vorrat && p.vorrat.vorhanden));
  const bestaetigt = D.einkauf.bestaetigt;
  const kaufen = posten.filter(p => (p.bedarf === 'notwendig' || (p.bedarf === 'grundvorrat' && grund.includes(p) && bestaetigt[p.key] === 'fehlt')) && !(p.vorrat && p.vorrat.vorhanden && !p.pruefen && p.fehlt <= 0));
  const optional = posten.filter(p => p.bedarf === 'optional' && !(p.vorrat && p.vorrat.vorhanden && !p.pruefen && p.fehlt <= 0));
  const da = posten.filter(p => p.vorrat && p.vorrat.vorhanden && !p.pruefen && p.fehlt <= 0);
  const zeile = p => { const k = D.einkauf.abgehakt[p.key]; const menge = p.menge ? `${fmtMenge(p.fehlt, p.einheit)} ${esc(p.einheit)}` : ''; const txt = p.texte.length ? esc(p.texte.join(' + ')) : '';
    return `<li class="${k ? 'erledigt' : ''}"><input type="checkbox" data-a="abhaken" data-v="${esc(p.key)}" ${k ? 'checked' : ''} aria-label="${esc(p.name)} abhaken"><span>${esc(p.name)}<br><span class="leise klein">${esc(p.rezepte.join(', '))}${p.pruefen ? ' · im Vorrat, Menge prüfen' : ''}${p.vorrat && p.vorrat.vorhanden && p.fehlt < p.menge && !p.pruefen ? ` · ${fmtMenge(p.menge - p.fehlt, p.einheit)} ${esc(p.einheit)} schon da` : ''}${typeof ekVorratText === 'function' && ekVorratText(p) ? '<br>' + ekVorratText(p) : ''}</span>${packungsText(p)}${kaufHinweis(p, posten)}</span><span class="ekmenge">${menge}${menge && txt ? ' + ' : ''}${txt}</span></li>`; };
  const gruppiert = (liste, pre) => ekGruppenHtml(liste, zeile, pre);
  const abgehakt = kaufen.concat(optional).filter(p => D.einkauf.abgehakt[p.key]).length;
  return `<h1>Einkauf</h1>${typeof nachkaufenHtml === 'function' ? nachkaufenHtml() : ''}${ausPlan}<h2>Aus deinen Gerichten</h2><p class="leise">Aus ${D.auswahl.length} Gericht(en), inklusive Vorkoch-Portionen. Vorrat ist abgezogen, wo Einheit und Menge bekannt sind.</p>${einkaufKostenHtml(kaufen.concat(optional))}
  ${grund.length ? `<div class="karte"><h3 style="margin-top:0">Grundzutaten – kurz bestätigen</h3><p class="leise klein">${gv ? 'Nicht in deinem Grundvorrat:' : 'Dein Grundvorrat ist noch nicht erfasst – nichts wird als vorhanden angenommen.'}</p>
    <ul class="ek">${grund.map(p => `<li><span>${esc(p.name)} <span class="leise klein">${p.menge ? fmtMenge(p.menge, p.einheit) + ' ' + esc(p.einheit) : esc(p.texte.join(', '))}</span></span><span class="ekmenge"><button class="klein filterchip" data-a="gv" data-k="${esc(p.key)}" data-v="da" aria-pressed="${bestaetigt[p.key] === 'da'}">habe ich</button> <button class="klein filterchip" data-a="gv" data-k="${esc(p.key)}" data-v="fehlt" aria-pressed="${bestaetigt[p.key] === 'fehlt'}">kaufen</button></span></li>`).join('')}</ul>
    <p class="leise klein"><a href="#/einstellungen">Grundvorrat dauerhaft festlegen</a></p></div>` : ''}
  <div class="karte ek"><h2 style="margin-top:0">Notwendig</h2>${gruppiert(kaufen, 'aw-n') || '<p class="leise">Alles Notwendige ist da.</p>'}</div>
  ${optional.length ? `<div class="karte ek"><h2 style="margin-top:0">Optionale Extras</h2>${gruppiert(optional, 'aw-o')}</div>` : ''}
  ${da.length ? `<details class="karte"><summary>Schon im Vorrat (${da.length})</summary><ul class="klein">${da.map(p => `<li>${esc(p.name)}</li>`).join('')}</ul></details>` : ''}
  <div class="knopfreihe"><button class="${D.tagebuch.some(x => x.geplant && x.datum >= heute()) ? '' : 'haupt'}" data-a="einkauf-bestaetigen" ${abgehakt ? '' : 'disabled'}>Gekauft (${abgehakt}) → in den Vorrat</button><button data-a="liste-kopieren">Liste kopieren</button></div>
  <p class="leise klein">Erst „Gekauft“ verändert den Vorrat. Abgehakte Mengen werden als neue Vorratseinträge angelegt (Datum und Lagerort kannst du im Vorrat ergänzen).</p>
  ${einkaufAbschnitteHtml()}`;
}

/* ---------- Vorrat & Restportionen ---------- */
function vVorrat() {
  const rest = D.restportionen.filter(p => p.portionen > 0).sort((a, b) => (a.verbrauchen_bis || '9').localeCompare(b.verbrauchen_bis || '9'));
  const gruppen = Object.keys(LAGER).map(l => { const g = D.vorrat.filter(v => (v.lagerort || 'vorratsschrank') === l); return g.length ? `<h3>${LAGER[l]}</h3><ul class="zliste">${g.map(vorratZeile).join('')}</ul>` : ''; }).join('');
  return `<h1>Vorrat</h1>${planTabs('vorrat')}
  <div class="karte"><h2 style="margin-top:0">Fertige Restportionen</h2>
  ${rest.length ? `<ul class="zliste">${rest.map(p => { const t = p.verbrauchen_bis ? tageBis(p.verbrauchen_bis) : null; const st = t == null ? '<span class="chip warn">Dauer offen</span>' : t < 0 ? '<span class="chip gefahr">Grenze überschritten – nicht mehr essen</span>' : t === 0 ? '<span class="chip warn">heute verbrauchen</span>' : `<span class="chip">bis ${datumDE(p.verbrauchen_bis)}</span>`;
    return `<li><span class="menge">${zahlDE(p.portionen, 1)} ×</span><span><a href="#/rezept/${esc(p.rezept)}">${esc(p.titel)}</a><br><span class="leise klein">${LAGER[p.lagerort]} · gekocht ${datumDE(p.gekocht_am)} · ${esc(p.grenze_beleg)}</span></span><span>${st}</span>
    <span class="zus"><button class="klein haupt" data-a="rest-essen" data-v="${esc(p.id)}">1 Portion gegessen</button> <button class="klein" data-a="rest-weg" data-v="${esc(p.id)}">verworfen</button>${p.lagerort === 'kuehlschrank' ? ` <button class="klein" data-a="rest-tk" data-v="${esc(p.id)}">eingefroren</button>` : ''}</span></li>`; }).join('')}</ul>
  <p class="leise klein">Aufwärmen: überall mind. 70 °C für 2 Minuten (BfR).</p>` : '<p class="leise">Keine. Restportionen entstehen nach „Fertig gekocht“.</p>'}</div>
  <div class="karte"><h2 style="margin-top:0">Lebensmittel</h2>
  <form id="vorrat-form" class="zeile">
    <label class="feld" style="flex:2 1 180px"><span>Zutat</span><input name="zutat" list="zutaten-liste" required placeholder="z. B. Brokkoli"></label>
    <label class="feld" style="flex:1 1 80px"><span>Menge (leer = unbekannt)</span><input name="menge" type="number" min="0" step="any"></label>
    <label class="feld" style="flex:0 1 90px"><span>Einheit</span><select name="einheit"><option>g</option><option>ml</option><option>Stück</option></select></label>
    <details style="flex-basis:100%"><summary class="leise">Details</summary><div class="zeile">
      <label class="feld"><span>Lagerort</span><select name="lagerort"><option value="">automatisch</option>${Object.entries(LAGER).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>
      <label class="feld"><span>MHD</span><input type="date" name="mhd"></label>
      <label class="feld"><span>Verbrauchsdatum</span><input type="date" name="verbrauchsdatum"></label>
      <label class="feld"><span>Priorität</span><select name="prioritaet"><option value="normal">normal</option><option value="bald">bald verbrauchen</option><option value="dringend">dringend</option></select></label>
      <label><input type="checkbox" name="geoeffnet"> geöffnet</label></div></details>
    <button class="haupt" type="submit">Hinzufügen</button>
  </form>
  <datalist id="zutaten-liste">${K.zutaten.map(z => `<option value="${esc(z.name)}">`).join('')}</datalist>
  ${gruppen || '<p class="leise">Noch leer. Der Vorrat hilft bei Vorschlägen und kürzt die Einkaufsliste – er ist aber keine Pflicht.</p>'}
  <p class="leise klein">MHD ist kein Wegwerfdatum (nach Ablauf prüfen). Nach dem Verbrauchsdatum nicht mehr verwenden.</p></div>
  ${vorratRezepteHtml()}`;
}
/* „Was kann ich damit kochen?“ – Rezepte zu Vorratszutaten; persönliche Ausschlüsse gelten immer */
let vorratFokus = null;
function vorratRezepte(zid) {
  return K.rezepte.map(r0 => R[r0.id]).filter(r => r && !ausgeschlossen(r).length && (zid ? r.zutaten.some(z => z.zutat === zid) : r.zutaten.some(z => z.zutat && vorratMenge(z.zutat).vorhanden))).map(r => {
    const notw = r.zutaten.filter(z => z.zutat && z.bedarf === 'notwendig');
    const fehlt = [...new Set(notw.filter(z => !vorratMenge(z.zutat).vorhanden).map(z => Z[z.zutat] ? Z[z.zutat].name : z.text))];
    let menge = '';
    if (zid) {
      const zeilen = r.zutaten.filter(z => z.zutat === zid && z.menge != null && z.menge !== ''); const einh = zeilen.length ? zeilen[0].einheit : null;
      const bedarf = zeilen.filter(z => z.einheit === einh).reduce((s, z) => s + Number(z.menge), 0); const v = vorratMenge(zid);
      if (einh && bedarf > 0) menge = `${zahlDE(bedarf)} ${einh} nötig` + (vorratEinheit(zid) === einh && !v.unbekannt ? (v.menge >= bedarf ? ' – Vorrat reicht' : ` – im Vorrat ${zahlDE(v.menge)} ${einh}`) : '');
    }
    return { r, fehlt, menge };
  }).sort((a, b) => a.fehlt.length - b.fehlt.length || a.r.titel.localeCompare(b.r.titel, 'de'));
}
function vorratRezepteHtml() {
  if (!D.vorrat.length) return '';
  const optionen = [...new Set(D.vorrat.map(v => v.zutat))].filter(id => Z[id]).sort((a, b) => Z[a].name.localeCompare(Z[b].name, 'de'));
  const zid = optionen.includes(vorratFokus) ? vorratFokus : null; const liste = vorratRezepte(zid);
  const zeige = zid ? liste.slice(0, 12) : liste.filter(x => x.fehlt.length <= 2).slice(0, 8);
  return `<div class="karte"><h2 style="margin-top:0">Was kann ich damit kochen?</h2>
    <p class="klein" style="margin:0 0 6px"><a class="knopf haupt klein" href="#/baukasten">Was hab ich da? – einfache Gerichte aus deinem Vorrat</a></p>
    <div class="filterleiste" role="group" aria-label="Zutat aus dem Vorrat wählen"><button class="filterchip" data-a="vorrat-fokus" data-v="" aria-pressed="${!zid}">ganzer Vorrat</button>${optionen.map(id => `<button class="filterchip" data-a="vorrat-fokus" data-v="${esc(id)}" aria-pressed="${zid === id}">${esc(Z[id].name)}</button>`).join('')}</div>
    ${zeige.length ? `<ul class="zliste">${zeige.map(x => `<li><span class="menge">${x.fehlt.length ? x.fehlt.length + ' fehlt' : 'alles da'}</span><span><a href="#/rezept/${esc(x.r.id)}">${esc(x.r.titel)}</a><br><span class="leise klein">${x.fehlt.length ? 'fehlt: ' + esc(x.fehlt.slice(0, 4).join(', ')) + (x.fehlt.length > 4 ? ' …' : '') : 'alles Notwendige im Vorrat'}${x.menge ? ' · ' + esc(x.menge) + ' (Rezept für ' + esc(x.r.meta.portionen || '?') + ' Portionen)' : ''}</span></span></li>`).join('')}</ul>`
      : `<p class="leise">${zid ? 'Kein Rezept mit dieser Zutat, das zu den persönlichen Ausschlüssen passt.' : 'Noch kein Rezept, bei dem höchstens zwei notwendige Zutaten fehlen – eine Zutat oben antippen zeigt alle Rezepte damit.'}</p>`}
    <p class="leise klein">Zählt nur notwendige Zutaten; persönliche Ausschlüsse gelten immer. Grundzutaten wie Salz oder Öl erscheinen als fehlend, wenn sie nicht im Vorrat stehen. Abgelaufene Verbrauchsdaten zählen nicht als vorhanden.</p></div>`;
}
function vorratZeile(v) {
  const z = Z[v.zutat]; const name = z ? z.name : v.zutat; const marken = [];
  if (v.verbrauchsdatum) { const t = tageBis(v.verbrauchsdatum); marken.push(t < 0 ? '<span class="chip gefahr">Verbrauchsdatum überschritten – nicht mehr verwenden</span>' : t <= 2 ? `<span class="chip warn">verbrauchen bis ${datumDE(v.verbrauchsdatum)}</span>` : `<span class="chip">verbr. bis ${datumDE(v.verbrauchsdatum)}</span>`); }
  if (v.mhd) { const t = tageBis(v.mhd); marken.push(t < 0 ? '<span class="chip warn">MHD überschritten – prüfen</span>' : `<span class="chip">MHD ${datumDE(v.mhd)}</span>`); }
  if (v.geoeffnet) marken.push('<span class="chip warn">geöffnet</span>');
  if (v.pruefen_hinweis) marken.push(`<span class="chip warn">${esc(v.pruefen_hinweis)}</span>`);
  if (v.prioritaet && v.prioritaet !== 'normal') marken.push(`<span class="chip akzent">${v.prioritaet === 'bald' ? 'bald verbrauchen' : 'dringend'}</span>`);
  const im = immerDa(v.zutat); const lr = im && immerLeer(v.zutat);
  if (im) marken.push(lr ? `<span class="chip warn">leer – steht auf der Einkaufsliste</span> <button class="klein still" data-a="immer-leer" data-v="${esc(v.zutat)}" data-w="">wieder da</button>` : `<span class="chip">immer im Haus</span> <button class="klein still" data-a="immer-leer" data-v="${esc(v.zutat)}" data-w="1">leer</button>`);
  return `<li><span class="menge">${v.menge != null && v.menge !== '' ? zahlDE(v.menge, 1) + ' ' + esc(v.einheit) : im && !lr ? 'immer' : v.reicht ? 'genug' : '?'}</span><span>${esc(name)}</span><span><button class="klein" data-a="vorrat-weg" data-v="${esc(v.id)}" aria-label="${esc(name)} entfernen">✕</button></span>${marken.length ? `<span class="zus">${marken.join(' ')}</span>` : ''}</li>`;
}
vVorrat.danach = () => {
  const form = $('#vorrat-form'); if (!form) return;
  form.addEventListener('submit', ev => { ev.preventDefault(); const z = ZN[form.zutat.value.trim()]; if (!z) { toast('Unbekannte Zutat – bitte aus der Liste wählen.'); return; }
    aendere(`${z.name} im Vorrat`, d => d.vorrat.push({ id: uid('vor'), zutat: z.id, menge: form.menge.value === '' ? null : Number(form.menge.value), einheit: form.einheit.value, lagerort: form.lagerort.value || lagerortFuer(z.id), mhd: form.mhd.value || null, verbrauchsdatum: form.verbrauchsdatum.value || null, prioritaet: form.prioritaet.value, geoeffnet: form.geoeffnet.checked, erfasst: heute() })); });
};

/* ---------- Tagebuch (Gegessen) ---------- */
function vTagebuch() {
  const tage = [...new Set(D.tagebuch.map(e => e.datum))].sort().reverse();
  const ziele = D.einstellungen.ziele;
  const haeufig = Object.values(D.tagebuch.reduce((acc, e) => { const k = e.rezept || e.titel; acc[k] = acc[k] || { e, n: 0 }; acc[k].n++; return acc; }, {})).sort((a, b) => b.n - a.n).slice(0, 4);
  return `<h1>Gegessen</h1>
  <p class="leise">Einfaches Tagebuch für Kalorien und Makros. Summen gelten immer <b>laut bisherigem Protokoll</b> – fehlende Einträge heißen nicht, dass du nichts gegessen hast.</p>
  ${haeufig.length ? `<div class="karte"><h3 style="margin-top:0">Schnell erneut eintragen</h3><div class="knopfreihe">${haeufig.map(({ e }) => `<button class="klein" data-a="tb-kopie" data-v="${esc(e.id)}">${esc(e.titel)} (${zahlDE(e.portionen, 1)})</button>`).join('')}</div></div>` : ''}
  <details class="karte"><summary>Eigenen Eintrag hinzufügen</summary><form id="tb-form"><div class="zeile">
    <label class="feld" style="flex:2 1 200px"><span>Was?</span><input name="titel" required></label>
    <label class="feld"><span>kcal</span><input name="kcal" type="number" min="0" step="any" style="width:6em"></label><label class="feld"><span>Eiweiß g</span><input name="protein" type="number" min="0" step="any" style="width:6em"></label>
    <label class="feld"><span>KH g</span><input name="kh" type="number" min="0" step="any" style="width:6em"></label><label class="feld"><span>Fett g</span><input name="fett" type="number" min="0" step="any" style="width:6em"></label></div>
    <p class="leise klein">Leere Felder bleiben unbekannt (nicht 0).</p><button class="haupt" type="submit">Eintragen</button></form></details>
  ${tage.length ? tage.map(t => { const s = tagesSumme(t); const ein = D.tagebuch.filter(e => e.datum === t);
    return `<div class="karte"><h3 style="margin-top:0">${datumDE(t)}</h3>
      <p><b>${zahlDE(s.kcal)} kcal</b> · ${zahlDE(s.protein, 1)} g Eiweiß · ${zahlDE(s.kh, 1)} g KH · ${zahlDE(s.fett, 1)} g Fett <span class="leise klein">laut bisherigem Protokoll${s.unvollstaendig ? ', teils unvollständig' : ''}</span></p>
      ${ziele && t === heute() ? `<p class="leise klein">Deine Ziele: ${['kcal', 'protein', 'kh', 'fett'].filter(k => ziele[k]).map(k => `${k === 'kcal' ? 'kcal' : k === 'protein' ? 'Eiweiß' : k === 'kh' ? 'KH' : 'Fett'} noch ${zahlDE(ziele[k] - s[k])}`).join(' · ')} (laut bisherigem Protokoll)</p>` : ''}
      <ul class="zliste">${ein.map(e => `<li><span class="menge">${zahlDE(e.portionen, 1)} ×</span><span>${e.rezept ? `<a href="#/rezept/${esc(e.rezept)}">${esc(e.titel)}</a>` : esc(e.titel)}<br><span class="leise klein">${esc(e.zeit || '')} · ${e.naehr && e.naehr.kcal != null ? zahlDE(e.naehr.kcal) + ' kcal' : 'kcal unbekannt'}${e.quelle === 'restportion' ? ' · Restportion' : ''}</span></span><span><button class="klein" data-a="tb-weg" data-v="${esc(e.id)}" aria-label="löschen">✕</button></span></li>`).join('')}</ul></div>`; }).join('') : '<p class="leer">Noch keine Einträge. Sie entstehen beim „Fertig gekocht“, mit „1 Portion gegessen“ bei Restportionen oder hier von Hand.</p>'}`;
}
vTagebuch.danach = () => { const f = $('#tb-form'); if (!f) return; f.addEventListener('submit', ev => { ev.preventDefault(); const n = k => f[k].value === '' ? null : Number(f[k].value);
  aendere('Eingetragen', d => d.tagebuch.push({ id: uid('mz'), datum: heute(), zeit: new Date().toTimeString().slice(0, 5), quelle: 'sonstiges', titel: f.titel.value, portionen: 1, naehr: { kcal: n('kcal'), protein: n('protein'), kh: n('kh'), fett: n('fett') }, status: ['kcal', 'protein', 'kh', 'fett'].every(k => n(k) != null) ? 'vollstaendig' : 'unvollstaendig' })); }); };

/* ---------- Mehr, Einstellungen, Daten ---------- */
function vMehr() {
  const p = D.einstellungen.person || {}; const z = aktuelleZiele();
  const eintrag = (href, titel, text) => `<li><a href="${href}" style="display:flex;justify-content:space-between;gap:12px;text-decoration:none;color:inherit;padding:4px 0"><span><b>${titel}</b><br><span class="leise klein">${text}</span></span>${ico('weiter')}</a></li>`;
  const fw = farbeWahl();
  // 2.38: eine Seite „Profil & Einstellungen“ (Kopf-Symbol) – alles Persönliche, Küche/Mahlzeiten/Nico-Modus/Orte, Daten und Profile an einem Ort
  const nico = typeof nicoAn === 'function' && nicoAn();
  return `<div class="seitenkopf"><h1>Profil & Einstellungen</h1><span class="chip">${esc(profilName(PROFIL))}</span></div>
  <h2 class="einst-gruppe">Ich</h2>
  <ul class="eintraege">
    ${eintrag('#/ziele', 'Ziele', z ? `${z.herkunft}: ${z.kcal ? zahlDE(z.kcal) + ' kcal' : ''}${z.protein ? ' · ' + zahlDE(z.protein) + ' g Protein' : ''}` : 'keine Ziele – optional')}
    ${typeof vBegleiter === 'function' ? eintrag('#/begleiter', 'Tagesbegleiter', `${(() => { const ph = typeof bgPhase === 'function' ? bgPhase() : null; return ph ? esc(ph.name) + ' · ' : ''; })()}Gewichtstrend, Wochenrückblick, Tag abschließen, Kalender-Erinnerungen`) : ''}
    ${eintrag('#/einrichtung/0', 'Persönliche Angaben', `${p.ziel ? ZIELE[p.ziel][0] : 'nicht eingerichtet'} · Ernährungsweise: ${esc((WEISEN.find(w => w[0] === (D.einstellungen.ernaehrungsweise || 'alles')) || [])[1] || 'Alles')}${(D.einstellungen.allergien || []).length ? ' · Allergien: ' + D.einstellungen.allergien.length : ''}`)}
  </ul>
  <h2 class="einst-gruppe">Essen und Küche</h2>
  <ul class="eintraege">
    ${eintrag('#/einstellungen', 'Mahlzeiten, Nico-Modus, Küche', `${D.einstellungen.mahlzeiten === 'fuenf' ? '5' : '4'} Mahlzeiten am Tag · Nico-Modus ${nico ? 'an' : 'aus'} · Orte · Ausschlüsse · Geräte · Grundvorrat · Anzeige`)}
    ${eintrag('#/produkte', 'Produkte und eigene Mahlzeiten', `${(D.lebensmittel || []).length} Produkt(e) · ${(D.mahlzeiten || []).length} eigene Mahlzeit(en) – mit Etikettwerten, Barcode und Prüfstatus`)}
  </ul>
  <h2 class="einst-gruppe">Daten und Profile</h2>
  <ul class="eintraege">
    ${eintrag('#/daten', 'Daten sichern', `Export, Wiederherstellung, Zwischenstände${D.letzter_export ? ' · letzter Export ' + esc(datumDE(tagVon(D.letzter_export))) : ' · noch nie exportiert'}`)}
    ${eintrag('#/profile', 'Profile auf diesem Gerät', `${profilListe().length} Profil(e) · getrennte Daten, kein Passwortschutz`)}
  </ul>
  <h2 class="einst-gruppe">App</h2>
  <div class="karte farbwahl"><b>Darstellung</b><div class="segment" role="group" aria-label="Darstellung der App">${[['system', 'Wie Gerät'], ['hell', 'Hell'], ['dunkel', 'Dunkel']].map(([k, n]) => `<button data-a="farbe" data-v="${k}" aria-pressed="${fw === k}">${n}</button>`).join('')}</div>
    <p class="leise klein">Gilt für dieses Gerät. „Wie Gerät“ folgt der Hell-/Dunkel-Einstellung von iPhone oder Computer. Den Kochmodus kannst du dort zusätzlich getrennt einstellen.</p>
    <label style="margin-top:6px"><input type="checkbox" data-a="intro-schalter" ${introAn() ? 'checked' : ''}> Start-Animation der Fischtomate</label> <button class="klein still" data-a="intro-zeigen">jetzt ansehen</button></div>
  <ul class="eintraege">
    ${eintrag('#/info', 'Über diese App', 'Prüfstand, Quellen, Techniken, Bildnachweise')}
  </ul>
  <h2 class="einst-gruppe">Wissen</h2>
  <ul class="eintraege">
    ${eintrag('#/wissen', 'Nährstoff-Lexikon', 'Wofür Eiweiß, Vitamine und Mineralstoffe da sind – mit Quellen')}
  </ul>
  <div class="karte"><h3 style="margin-top:0">App weitergeben</h3><p class="leise klein">Teilt nur die öffentliche Adresse – keine Daten, kein Profil. Jede Person richtet die App auf ihrem Gerät selbst ein.</p><div class="knopfreihe"><button data-a="app-teilen">${ico('plus', 'klein')} App teilen</button></div></div>
  ${meldungenHtml()}
  <div class="karte"><h3 style="margin-top:0">App-Version</h3>
    <p>Installiert: <b id="app-version">${esc(APP_VERSION)}</b> <span class="leise klein">· Stand ${esc(buildText(APP_BUILD))}</span></p>
    <p class="leise klein" id="update-status">${updateStatusText()}</p>
    <div class="knopfreihe" id="update-knoepfe">${updateKnoepfe()}</div></div>`;
}
/* ---------- Problem melden (2.30): kurze Notizen beim Testen – nur lokal gespeichert, als Text kopierbar, nichts wird gesendet ---------- */
var meldAnsicht = null, meldText = '';   // var: wird schon in route() gelesen
function meldungenHtml() {
  const l = arr(D.meldungen); const vorher = meldAnsicht ? `${meldAnsicht.titel ? meldAnsicht.titel + ' – ' : ''}${meldAnsicht.hash}` : '';
  return `<details class="karte melden"${meldText ? ' open' : ''}><summary><b>Problem melden</b> <span class="leise klein">${l.length ? l.length + ' Notiz' + (l.length === 1 ? '' : 'en') + ' gespeichert' : 'Notiz beim Testen'}</span></summary>
    <form id="meld-form"><label class="feld"><span>Was ist passiert?</span><textarea name="text" rows="3" maxlength="1000" required placeholder="z. B. Pause-Timer stand nach dem Entsperren auf 0"></textarea></label>
      <label class="feld"><span>Ansicht <span class="leise">(zuletzt geöffnet, änderbar)</span></span><input name="ansicht" value="${esc(vorher)}" maxlength="160"></label>
      <p class="leise klein">Gespeichert werden nur dein Text, die Ansicht, Version ${esc(APP_VERSION)} und die Uhrzeit – nur auf diesem Gerät. Es wird nichts gesendet; zum Weitergeben „Alle als Text kopieren“.</p>
      <button class="haupt" type="submit">Notiz speichern</button></form>
    ${l.length ? `<ul class="eintraege klein meld-liste">${l.slice().reverse().map(m => `<li><span><b>${esc(datumDE(tagVon(m.zeit)))}, ${esc(zeitVon(m.zeit))}</b> · ${esc(m.ansicht || '–')} · ${esc(m.version || '')}<br>${esc(m.text)}</span><button class="still klein" data-a="meld-weg" data-v="${esc(m.id)}" aria-label="Notiz löschen">löschen</button></li>`).join('')}</ul>
    <div class="knopfreihe"><button data-a="meld-kopieren">Alle als Text kopieren</button><button class="still" data-a="meld-alle-weg">Alle löschen</button></div>` : ''}
    ${meldText ? `<label class="feld"><span>Text zum Kopieren (markieren und kopieren)</span><textarea readonly rows="8" id="meld-text">${esc(meldText)}</textarea></label>` : ''}</details>`;
}
function meldungenText() {
  const l = arr(D.meldungen); const geraet = (navigator.userAgent.match(/\(([^)]+)\)/) || [])[1] || '';
  const app = window.matchMedia && matchMedia('(display-mode: standalone)').matches ? 'Home-Bildschirm-App' : 'Browser';
  return `Fitomat – ${l.length} Rückmeldung${l.length === 1 ? '' : 'en'} (kopiert ${datumDE(heute())}, ${zeitVon(new Date().toISOString())})\nGerät: ${geraet} · ${app}\n\n` + l.map((m, i) => `${i + 1}) ${datumDE(tagVon(m.zeit))} ${zeitVon(m.zeit)} · Version ${m.version}${m.build ? ' (Stand ' + m.build + ')' : ''} · Ansicht: ${m.ansicht || '–'}\n   ${String(m.text).replace(/\n/g, '\n   ')}`).join('\n\n');
}
document.addEventListener('submit', ev => { const f = ev.target; if (f.id !== 'meld-form') return; ev.preventDefault(); const text = f.text.value.trim(); if (!text) { toast('Bitte kurz beschreiben, was passiert ist'); return; }
  aendere('Notiz gespeichert – unter „Problem melden“ als Text kopierbar', d => { d.meldungen = arr(d.meldungen); d.meldungen.push({ id: uid('meld'), zeit: new Date().toISOString(), ansicht: f.ansicht.value.trim().slice(0, 160), version: APP_VERSION, build: APP_BUILD, text: text.slice(0, 1000) }); if (d.meldungen.length > 200) d.meldungen = d.meldungen.slice(-200); }); });
document.addEventListener('click', ev => { const b = ev.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a;
  if (a === 'meld-weg') aendere('Notiz gelöscht', d => { d.meldungen = arr(d.meldungen).filter(m => m.id !== b.dataset.v); });
  else if (a === 'meld-alle-weg') { if (!bestaetigt(`Alle ${arr(D.meldungen).length} Notizen löschen? Direkt danach rückgängig machbar.`)) return; meldText = ''; aendere('Alle Notizen gelöscht', d => { d.meldungen = []; }); }
  else if (a === 'meld-kopieren') { const t = meldungenText(); const zeigen = () => { meldText = t; route(); const ta = $('#meld-text'); if (ta) { ta.focus(); ta.select(); } };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(() => { meldText = ''; toast('Kopiert – z. B. in eine Nachricht einfügen'); }, () => { zeigen(); toast('Automatisches Kopieren nicht erlaubt – Text unten markieren'); }); else zeigen(); } });
function vEinstellungen() {
  const e = D.einstellungen;
  const gruppen = ['schwein', 'rind', 'gefluegel', 'fisch', ...new Set(K.zutaten.flatMap(z => z.ausschluss_gruppen || [])), 'alkohol'].filter((v, i, a) => a.indexOf(v) === i);
  const gName = { schwein: 'nichts vom Schwein (auch Gelatine, Schmalz, Brühe)', rind: 'kein Rind', gefluegel: 'kein Geflügel', fisch: 'kein Fisch', meeresfruechte: 'keine Meeresfrüchte', alkohol: 'kein Alkohol (auch keine Getränkevorschläge mit Alkohol)' };
  const geraete = [...new Set(K.rezepte.flatMap(r => [...arr(r.meta.geraete_noetig), ...arr(r.meta.geraete_optional)]))];
  const grund = [...new Set(K.rezepte.flatMap(r => r.zutaten.filter(z => z.bedarf === 'grundvorrat' && z.zutat).map(z => z.zutat)))];
  const z = e.ziele || {};
  return `<p class="zurueck-link klein"><a href="#/mehr">${ico('zurueck', 'klein')} Profil & Einstellungen</a></p><h1>Mahlzeiten, Nico-Modus, Küche</h1>
  <div class="karte farbwahl"><h2 style="margin-top:0">Mahlzeiten am Tag</h2><p class="leise klein">Gilt für Tagebuch, „Heute“ und „Woche füllen“. Vorhandene Einträge behalten ihre Mahlzeit.</p>
    <div class="segment" role="group" aria-label="Mahlzeiten am Tag">${[['vier', '4: Frühstück, Mittag, Abend, Snack'], ['fuenf', '5: + Vormittag und Nachmittag']].map(([k, n]) => `<button type="button" data-a="mahlzeiten-zahl" data-v="${k}" aria-pressed="${(e.mahlzeiten === 'fuenf' ? 'fuenf' : 'vier') === k}">${n}</button>`).join('')}</div></div>
  ${typeof nicoEinstellungenHtml === 'function' ? nicoEinstellungenHtml() : ''}
  ${typeof oelEinstellungHtml === 'function' ? oelEinstellungHtml() : ''}
  ${typeof wasserEinstellungHtml === 'function' ? wasserEinstellungHtml() : ''}
  <form id="einst-form">
  <div class="karte"><h2 style="margin-top:0">Ausschlüsse</h2><p class="leise klein">${e.ausschluesse == null ? 'Noch nicht festgelegt.' : 'Rezepte mit diesen Zutaten werden ausgeblendet; unklare Produkte werden als „prüfen“ markiert.'}</p>
    ${gruppen.map(g => `<label style="display:flex"><input type="checkbox" name="aus" value="${esc(g)}" ${(e.ausschluesse || []).includes(g) ? 'checked' : ''}> ${esc(gName[g] || g)}</label>`).join('')}</div>
  <div class="karte"><h2 style="margin-top:0">Geräte</h2><p class="leise klein">${e.geraete == null ? 'Noch nicht erfasst – Rezepte werden nicht nach Geräten gefiltert.' : 'Rezepte, die ein fehlendes Gerät brauchen, werden ausgeblendet.'}</p>
    <p class="klein"><b>Grundausstattung (immer da):</b> ${esc(GERAETE_IMMER.map(g => GERAETE[g] || g).join(', '))}</p>
    ${ECHTE_GERAETE.filter(g => g !== 'puerierstab' || !ECHTE_GERAETE.includes('mixer')).map(g => `<label style="display:flex"><input type="checkbox" name="ger" value="${esc(g)}" ${(e.geraete || []).includes(g) || (g === 'mixer' && (e.geraete || []).includes('puerierstab')) ? 'checked' : ''}> ${esc(g === 'mixer' ? 'Mixer oder Pürierstab' : GERAETE[g] || g)}</label>`).join('')}
    <label style="display:flex;margin-top:8px"><input type="checkbox" name="ger_erfasst" ${e.geraete != null ? 'checked' : ''}> Geräteliste ist vollständig (Filter aktiv)</label>
    <h3>Hinweise zu deinen Geräten</h3><p class="leise klein">Werden in Rezepten und im Kochmodus angezeigt, z. B. welche Herdstufe zu „mittel“ passt oder welches Programm dein Reiskocher hat. Bleiben nur auf diesem Gerät.</p>
    ${['kochfeld', 'pfanne', 'backofen', 'reiskocher', 'kernthermometer'].map(g => `<label class="feld"><span>${esc(GERAETE[g] || g)}</span><textarea name="hinweis_${g}" rows="2">${esc((e.geraete_hinweise || {})[g] || '')}</textarea></label>`).join('')}</div>
  <div class="karte"><h2 style="margin-top:0">Grundvorrat</h2><p class="leise klein">${e.grundvorrat == null ? 'Noch nicht erfasst – die Einkaufsliste fragt dann kurz nach.' : 'Gilt als vorhanden, ohne Menge.'}</p>
    ${grund.map(g => `<label style="display:flex"><input type="checkbox" name="gv" value="${esc(g)}" ${(e.grundvorrat || []).includes(g) ? 'checked' : ''}> ${esc(Z[g] ? Z[g].name : g)}</label>`).join('')}
    <label style="display:flex;margin-top:8px"><input type="checkbox" name="gv_erfasst" ${e.grundvorrat != null ? 'checked' : ''}> Grundvorrat ist erfasst</label></div>
  <p class="leise klein">Ernährungsweise, Allergien und Abneigungen: <a href="#/einrichtung/3">Persönliche Angaben</a> · Ziele: <a href="#/ziele">Ziele</a></p>
  ${typeof blVorherEinstHtml === 'function' ? blVorherEinstHtml() : ''}
  <div class="karte"><h2 style="margin-top:0">Anzeige</h2>
    <label class="feld"><span>Standard-Portionen</span><input type="number" name="portionen" min="1" max="12" value="${e.portionen}" style="width:6em"></label>
    <label style="display:flex"><input type="checkbox" name="hilfen" ${e.hilfen_offen ? 'checked' : ''}> Anfängerhilfen im Rezept aufgeklappt</label></div>
  <button class="haupt" type="submit">Einstellungen speichern</button></form>`;
}
vEinstellungen.danach = () => { const f = $('#einst-form'); f.addEventListener('submit', ev => { ev.preventDefault();
  const werte = n => $$(`input[name="${n}"]:checked`, f).map(x => x.value);
  aendere('Einstellungen gespeichert', d => { const e = d.einstellungen; e.ausschluesse = werte('aus'); e.geraete = f.ger_erfasst.checked ? [...new Set([...werte('ger'), ...GERAETE_IMMER, ...arr(e.geraete).filter(g => !ECHTE_GERAETE.includes(g))])] : null; e.grundvorrat = f.gv_erfasst.checked ? werte('gv') : null;
    const gh = Object.assign({}, e.geraete_hinweise || {}); ['kochfeld', 'pfanne', 'backofen', 'reiskocher', 'kernthermometer'].forEach(g => { const v = f['hinweis_' + g].value.trim(); if (v) gh[g] = v; else delete gh[g]; }); e.geraete_hinweise = gh;
    e.portionen = Number(f.portionen.value) || 2; e.hilfen_offen = f.hilfen.checked; }); }); };

function exportDaten() { return { art: 'kochschule-export', schema: SCHEMA, app_version: APP_VERSION, katalog_version: K.version, exportiert_am: new Date().toISOString(), daten: D }; }
/* ---------- Teilübertragung: einzelne Bereiche exportieren und gezielt zusammenführen oder ersetzen ----------
   Es gibt keine automatische Synchronisation. Safari und die Home-Bildschirm-App können getrennte Speicher haben. */
const DATEN_BEREICHE = [
  ['einstellungen', 'Profil und Einstellungen', ['einstellungen'], true],
  ['ernaehrung', 'Ernährung: Tagebuch, Tage, eigene Lebensmittel, Mahlzeiten', ['tagebuch', 'tage', 'mahlzeiten', 'lebensmittel', 'standardprodukte'], true],
  ['kochen', 'Kochen: Kochbuch, Varianten, Kochprotokolle, Anpassungen', ['kochbuch', 'varianten', 'kochprotokolle', 'anpassungen', 'fortschritt', 'date'], true],
  ['einkauf', 'Einkauf, Vorrat, Wochenplan, Reste', ['vorrat', 'auswahl', 'planung', 'einkauf', 'einkaeufe', 'restportionen', 'wochenplan', 'stueckgewichte', 'korrekturen'], true],
  ['preise', 'Preise', ['preise', 'preise_einst'], true],
  ['training', 'Training: Pläne, Einheiten, Körpergewicht', ['training'], true],
  ['mobility', 'Mobility', ['mobility'], true],
  ['mentality', 'Mentality: Journal und Check-ins (privat – nur bewusst mitnehmen)', ['mentality'], false]
];
let teilImport = null;   // { obj, wahl: { bereich: 'zusammen' | 'ersetzen' | 'nein' } }
function teilExport(bereiche) { const daten = { schema: D.schema }; DATEN_BEREICHE.filter(b => bereiche.includes(b[0])).forEach(b => b[2].forEach(k => { if (D[k] !== undefined) daten[k] = JSON.parse(JSON.stringify(D[k])); })); return { art: 'fitomat-teilexport', schema: SCHEMA, app_version: APP_VERSION, exportiert_am: new Date().toISOString(), bereiche, daten }; }
// Zusammenführen ohne Datenverlust: Listen über id (sonst datum bzw. Inhalt) vereinigen, Objekte rekursiv; bei Konflikt bleibt der Wert auf diesem Gerät
function datenSchluessel(x) { return x && typeof x === 'object' ? (x.id != null ? 'id:' + x.id : x.datum != null && Object.keys(x).length <= 4 ? 'datum:' + x.datum + ':' + (x.zeit || '') : 'j:' + JSON.stringify(x)) : 'w:' + JSON.stringify(x); }
function zusammenfuehren(alt, neu, st) {
  if (Array.isArray(alt) && Array.isArray(neu)) { const m = new Map(alt.map(x => [datenSchluessel(x), x])); const out = alt.slice();
    neu.forEach(x => { const k = datenSchluessel(x); if (!m.has(k)) { out.push(x); st.neu++; } else if (JSON.stringify(m.get(k)) === JSON.stringify(x)) st.gleich++; else { st.konflikt++; if (x && typeof x === 'object' && !Array.isArray(x)) zusammenfuehren(m.get(k), x, { neu: 0, gleich: 0, konflikt: 0 }); } }); return out; }
  if (alt && neu && typeof alt === 'object' && typeof neu === 'object' && !Array.isArray(alt) && !Array.isArray(neu)) { Object.keys(neu).forEach(k => { if (alt[k] === undefined || alt[k] === null || alt[k] === '') { if (neu[k] !== undefined && neu[k] !== null && neu[k] !== '') { alt[k] = neu[k]; st.neu++; } } else if (typeof alt[k] === 'object' && typeof neu[k] === 'object') alt[k] = zusammenfuehren(alt[k], neu[k], st); else if (JSON.stringify(alt[k]) === JSON.stringify(neu[k])) st.gleich++; else st.konflikt++; }); return alt; }
  if (alt === undefined || alt === null) { st.neu++; return neu; } if (JSON.stringify(alt) !== JSON.stringify(neu)) st.konflikt++; else st.gleich++; return alt;
}
function teilVorschau(obj) { return DATEN_BEREICHE.filter(b => arr(obj.bereiche).includes(b[0])).map(b => { const st = { neu: 0, gleich: 0, konflikt: 0 }; const probe = JSON.parse(JSON.stringify(b[2].reduce((o, k) => (o[k] = D[k], o), {}))); b[2].forEach(k => { if (obj.daten[k] !== undefined) probe[k] = zusammenfuehren(probe[k], JSON.parse(JSON.stringify(obj.daten[k])), st); }); return { b, st, leer: b[2].every(k => obj.daten[k] === undefined) }; }); }
function teilImportHtml() {
  const t = teilImport; if (!t) return ''; const v = teilVorschau(t.obj); const z = t.obj.exportiert_am ? String(t.obj.exportiert_am).slice(0, 16).replace('T', ' ') : '?';
  return `<div class="karte" id="teil-import"><h2 style="margin-top:0">Vorschau: Bereiche übernehmen</h2><p class="leise klein">Teilexport vom ${esc(z)} (App ${esc(t.obj.app_version || '?')}). Noch ist nichts geändert. „Zusammenführen“ ergänzt Fehlendes und behält bei Widersprüchen den Stand dieses Geräts; „Ersetzen“ überschreibt nur diesen Bereich.</p>
    ${v.map(({ b, st, leer: l }) => `<fieldset class="teil-bereich"><legend><b>${esc(b[1])}</b></legend>${l ? '<p class="leise klein">In der Datei leer.</p>' : `<p class="klein">${st.neu} neu · ${st.gleich} gleich · ${st.konflikt ? `<b>${st.konflikt} unterschiedlich</b> (bleiben beim Zusammenführen wie auf diesem Gerät)` : '0 unterschiedlich'}</p>`}
      <div class="chips-wrap">${[['zusammen', 'Zusammenführen'], ['ersetzen', 'Bereich ersetzen'], ['nein', 'Nicht übernehmen']].map(([k, n]) => `<label class="filterchip"><input type="radio" name="teil-${b[0]}" value="${k}" ${(t.wahl[b[0]] || (l ? 'nein' : 'zusammen')) === k ? 'checked' : ''}> ${n}</label>`).join('')}</div></fieldset>`).join('')}
    <div class="knopfreihe"><button class="haupt" data-a="teil-import-ok">Auswahl übernehmen</button><button class="still" data-a="teil-import-ab">Abbrechen</button></div>
    <p class="leise klein">Vorher wird automatisch ein Zwischenstand angelegt; direkt danach ist „Rückgängig“ möglich.</p></div>`;
}
function importiere(obj) {
  if (!obj || typeof obj !== 'object') throw new Error('Keine gültige Datei.');
  if (obj.art === 'kochschule-privat-import') { const e = obj.einstellungen || {}; const pe = obj.person || null; const alt = D.einstellungen.person || {};
    // Person: Alter, Geschlecht, Größe, Alltag, Training und Ziel werden übernommen; das Gewicht nur, wenn noch keins eingetragen ist (es ist eine frühere Angabe, kein neuer Messwert)
    // 2.41: Code nur mit Protein-Angaben (ohne Alter usw.) → kein „undefined“ in der Vorschau
    const zielText = pe ? `${({ aufbau: 'Aufbau', abbau: 'Fettabbau (Diät)', rekomposition: 'Rekomposition', halten: 'Halten' })[pe.ziel] || pe.ziel || '–'}${pe.ziel === 'abbau' && pe.defizit_kcal ? ' −' + pe.defizit_kcal + ' kcal' : ''}${pe.ziel === 'rekomposition' && pe.rekomp_kcal != null ? (Number(pe.rekomp_kcal) ? ' −' + pe.rekomp_kcal + ' kcal' : ' ±0 kcal') : ''}${pe.tempo_pct != null && pe.tempo_pct !== '' ? ', Tempo ' + String(pe.tempo_pct).replace('.', ',') + ' % pro Woche' : ''}` : '';
    const personText = pe && pe.alter == null && pe.ziel ? ` Ziel: ${zielText} (übrige Angaben bleiben).` : pe && pe.alter != null ? ` Person: ${pe.alter} J., ${pe.geschlecht === 'm' ? 'männlich' : pe.geschlecht === 'w' ? 'weiblich' : '–'}, ${pe.groesse} cm, Alltag ${pe.alltag}, ${pe.training_einheiten} × ${pe.training_minuten} Min. ${pe.training_art === 'kraft' ? 'Krafttraining' : pe.training_art}, Ziel ${zielText}. Gewicht: ${alt.gewicht ? `bleibt bei deinem eingetragenen Wert (${alt.gewicht} kg)` : `${pe.gewicht} kg (${pe.gewicht_hinweis || 'frühere Angabe'})`}.` : '';
    const rgh = e.rezept_geraetehinweise || null;
    const mzNeu = arr(obj.mahlzeiten).filter(m => m && m.id && !arr(D.mahlzeiten).some(x => x.id === m.id)); const lmNeu = arr(obj.lebensmittel).filter(l => l && l.id && !arr(D.lebensmittel).some(x => x.id === l.id));
    // Neuere Fassung derselben Vorlage/desselben Produkts (höhere Versionsnummer) ersetzt die alte – gebuchte Einträge bleiben unverändert, eigene Preise am Produkt bleiben erhalten
    const neuer = (alt, neu) => (Number(alt.version) || 1) < (Number(neu.version) || 1);
    // 2.48.2 (B1): ein aus Eintragswerten angelegtes Minimal-Lebensmittel (aus_eintrag) wird durch die mitgelieferte Definition ersetzt
    const mzUpd = arr(obj.mahlzeiten).filter(m => m && m.id && arr(D.mahlzeiten).some(x => x.id === m.id && neuer(x, m))); const lmUpd = arr(obj.lebensmittel).filter(l => l && l.id && arr(D.lebensmittel).some(x => x.id === l.id && (neuer(x, l) || (x.aus_eintrag && !l.aus_eintrag))));
    const abNeu = Object.entries(e.abneigungen || {}).filter(([k]) => (D.einstellungen.abneigungen || {})[k] == null);
    // 2.36: ausdrücklich festgelegte Abneigungen („esse ich nie“) setzen auch einen vorhandenen Wert; Mahlzeitenzahl und Regeln für „Woche füllen“
    const abFest = Object.entries(e.abneigungen_fest || {}).filter(([k, v]) => (D.einstellungen.abneigungen || {})[k] !== v);
    const mzZahl = (e.mahlzeiten === 'fuenf' || e.mahlzeiten === 'vier') && e.mahlzeiten !== (D.einstellungen.mahlzeiten || 'vier') ? e.mahlzeiten : null;
    const wfNeu = e.wf_regeln && typeof e.wf_regeln === 'object' && JSON.stringify(e.wf_regeln) !== JSON.stringify(D.einstellungen.wf_regeln || null) ? e.wf_regeln : null;
    // 2.34: „passt zu“-Mahlzeiten einer Vorlage nur ergänzen, wenn dort noch keine gewählt sind (eigene Änderungen bleiben)
    const mzSlots = arr(obj.mahlzeiten).filter(m => m && m.id && arr(m.slots).length && !mzUpd.includes(m) && arr(D.mahlzeiten).some(x => x.id === m.id && !arr(x.slots).length));
    // 2.34: Preise reisen mit den Vorlagen-Codes (Zeilenformat wie Einkauf › Preise); gleiche Preise werden übersprungen
    const pAb = arr(obj.preise_zeilen).length && typeof preisAbgleich === 'function' ? preisAbgleich(arr(obj.preise_zeilen).join('\n')) : null;
    const pRein = pAb ? [...pAb.neu, ...pAb.aktualisiert.map(x => x.p), ...pAb.aelter, ...pAb.konflikt.map(x => x.p)] : [];
    // 2.39: geplante Einträge (Essensplan) und Vorrat können mitreisen – nur ergänzen (über id), nie überschreiben; Vorrat nur für Zutaten, die noch nicht im Vorrat stehen
    // Plan-Posten verweisen kompakt auf eine Vorlage: { id, datum, mahlzeit, vorlage, f } – die App legt daraus die Einträge an (wie „Woche füllen“)
    const vorlageFuer = id => arr(obj.mahlzeiten).find(m => m && m.id === id) || arr(D.mahlzeiten).find(m => m.id === id);
    const planNeu = arr(obj.plan).filter(x => x && x.id && /^\d{4}-\d{2}-\d{2}$/.test(String(x.datum)) && x.vorlage && vorlageFuer(x.vorlage) && !arr(D.tagebuch).some(y => y.plan_id === x.id));
    // 2.40: Lieblingsliste (Nico-Modus), Modus-Schalter und Unterkunft – nur ergänzen bzw. nur setzen, was auf dem Gerät noch nicht festgelegt ist
    const lbNeu = arr(e.lieblinge).filter(x => x && x.art && x.ref && !arr(D.einstellungen.lieblinge).some(y => y.art === x.art && y.ref === x.ref));
    const neAlt = D.einstellungen.nico || {}; const nicoNeu = e.nico && typeof e.nico === 'object' ? Object.entries(e.nico).filter(([k, v]) => neAlt[k] === undefined && v !== undefined) : [];
    const orteNeu = e.orte && typeof e.orte === 'object' && !(D.einstellungen.orte && D.einstellungen.orte.an) ? e.orte : null;
    // 2.41: bevorzugtes Öl – nur setzen, solange auf dem Gerät noch keins gewählt ist
    const oelNeu = typeof e.oel === 'string' && e.oel && !D.einstellungen.oel && typeof KOCHOELE !== 'undefined' && KOCHOELE.includes(e.oel) ? e.oel : null;
    // 2.45.1: Ein Plan-Code kann geplante (noch nicht gegessene) Einträge eines früheren Plan-Pakets ersetzen: { praefix, datum, mahlzeiten? } – Bestätigtes bleibt immer
    const ersRegeln = arr(obj.plan_ersetzen).filter(r => r && r.praefix && /^\d{4}-\d{2}-\d{2}$/.test(String(r.datum)));
    const planWeg = ersRegeln.length ? arr(D.tagebuch).filter(y => y.geplant && y.plan_id && ersRegeln.some(r => String(y.plan_id).startsWith(r.praefix) && y.datum === r.datum && (!arr(r.mahlzeiten).length || r.mahlzeiten.includes(y.mahlzeit)))) : [];
    const planWartet = arr(obj.plan).filter(x => x && x.id && x.vorlage && !vorlageFuer(x.vorlage) && !arr(D.tagebuch).some(y => y.plan_id === x.id));
    // 2.48.2 (B1): Verweist eine importierte Vorlage (oder ein Plan-Posten über seine Vorlage) auf ein eigenes Lebensmittel, das weder auf dem Gerät
    // noch im Code steht, wird aus den Werten des Eintrags ein Minimal-Lebensmittel angelegt (je 100 g/ml zurückgerechnet, ungeprüft). Ohne Werte: Hinweis „unbekannt“.
    const lmBekannt = id => arr(D.lebensmittel).some(x => x.id === id) || arr(obj.lebensmittel).some(x => x && x.id === id);
    const lmRefs = []; const lmSammle = m => arr(m && m.eintraege).forEach(x => { if (x && x.lebensmittel && !lmBekannt(x.lebensmittel) && !lmRefs.some(r => r.id === x.lebensmittel)) lmRefs.push({ id: x.lebensmittel, e: x }); });
    arr(obj.mahlzeiten).forEach(lmSammle); planNeu.forEach(x => lmSammle(vorlageFuer(x.vorlage)));
    const lmAusEintrag = (id, x) => { const g = Number(x.gramm); const n = x.naehr || {}; if (!(g > 0) || n.kcal == null || !isFinite(Number(n.kcal))) return null; const je100 = {};
      ['kcal', 'protein', 'kh', 'fett', 'ballaststoffe', 'zucker', 'salz'].forEach(k => { je100[k] = n[k] == null || !isFinite(Number(n[k])) ? null : Math.round(Number(n[k]) / g * 1000) / 10; });
      return { id, name: String(x.titel || id), marke: '', bezug: x.einheit === 'ml' ? '100ml' : '100g', bezug_zustand: 'verzehrfertig', naehr: je100, zutat: x.zutat || null, allergene: [], quelle_art: 'eintrag', quelle: 'aus dem Eintrag einer importierten Vorlage zurückgerechnet', pruefstatus: 'ungeprueft', version: 1, erfasst: heute(), aus_eintrag: true }; };
    const lmMin = lmRefs.map(r => lmAusEintrag(r.id, r.e)).filter(Boolean); const lmUnbek = lmRefs.length - lmMin.length;
    // 2.46 (B5): Einkaufsverlauf (z. B. aus „Für Claude teilen“ oder einem Testprofil) – nur ergänzen, über id
    const ekNeu = arr(obj.einkaeufe).filter(x => x && x.id && /^\d{4}-\d{2}-\d{2}$/.test(String(x.datum)) && Array.isArray(x.posten) && !arr(D.einkaeufe).some(y => y.id === x.id));
    const vorratNeu = arr(obj.vorrat).filter(x => x && x.id && x.zutat && !arr(D.vorrat).some(y => y.id === x.id || y.zutat === x.zutat));
    const vorratDa = arr(obj.vorrat).filter(x => x && x.id && x.zutat && !arr(D.vorrat).some(y => y.id === x.id) && arr(D.vorrat).some(y => y.zutat === x.zutat));
    // 2.48.3 (C3): kleine Korrekturen an einem schon importierten Einkauf (Posten-Felder setzen) bzw. Vorrat um eine Menge erhöhen –
    // jede Korrektur-id genau einmal (in D.korrekturen vermerkt), Doppelscan → „nichts Neues“. Bon und andere Posten bleiben unberührt.
    const korPosten = (ek, k) => ek && k.posten ? arr(ek.posten).find(p => (k.posten.ref && p.ref === k.posten.ref) || (k.posten.name && p.name === k.posten.name)) || (k.posten.zutat ? arr(ek.posten).find(p => p.zutat === k.posten.zutat) : null) : null;
    const korNeu = arr(obj.korrekturen).filter(k => k && k.id && !arr(D.korrekturen).some(x => x.id === k.id));
    const korOk = korNeu.filter(k => k.art === 'einkauf_posten' ? !!korPosten(arr(D.einkaeufe).find(x => x.id === k.einkauf), k) && k.setzen && typeof k.setzen === 'object' : k.art === 'vorrat_plus' ? !!k.zutat && Number(k.plus) > 0 : false);
    const korWartet = korNeu.filter(k => !korOk.includes(k));
    // 2.48 (Teil 0.3): Vorlieben – immer im Haus, seltener (bis Datum), gerne gekauft, nur als Topping, Snack-Portionen, Gerät ergänzen (nie ganze Liste ersetzen)
    const E0 = D.einstellungen; const zn = k => (typeof Z !== 'undefined' && Z[k]) ? Z[k].name : k;
    const gerDazu = arr(e.geraete_dazu).filter(g => typeof g === 'string' && !arr(E0.geraete).includes(g));
    const immerNeu = arr(e.immer_da).filter(k => typeof k === 'string' && !arr(E0.immer_da).includes(k));
    const seltenerNeu = e.seltener && typeof e.seltener === 'object' ? Object.entries(e.seltener).filter(([k, v]) => v && /^\d{4}-\d{2}-\d{2}$/.test(String(v.bis)) && JSON.stringify((E0.seltener || {})[k]) !== JSON.stringify(v)) : [];
    const gerneNeu = arr(e.gerne).filter(k => typeof k === 'string' && !arr(E0.gerne).includes(k));
    const toppingNeu = e.nur_topping && typeof e.nur_topping === 'object' ? Object.entries(e.nur_topping).filter(([k, v]) => Number(v) > 0 && (E0.nur_topping || {})[k] !== Number(v)) : [];
    const snackNeu = Number(e.snack_portionen) > 0 && Number(E0.snack_portionen) !== Number(e.snack_portionen) ? Number(e.snack_portionen) : null;
    const tageText = l => { const t = [...new Set(l.map(x => x.datum))].sort(); return t.length ? (t.length === 1 ? datumDE(t[0]) : `${datumDE(t[0])} bis ${datumDE(t[t.length - 1])}`) : ''; };
    // Personenangaben nur melden, wenn sie sich von den gespeicherten unterscheiden (Doppelscan → „nichts Neues“)
    const P_FELDER = ['alter', 'geschlecht', 'groesse', 'alltag', 'training_art', 'training_einheiten', 'training_minuten', 'kraft', 'ziel', 'defizit_kcal', 'rekomp_kcal', 'tempo_pct', 'protein_gkg', 'protein_bezug'];
    const personNeu = !!pe && (P_FELDER.some(k => pe[k] != null && pe[k] !== '' && JSON.stringify(pe[k]) !== JSON.stringify(alt[k])) || (!alt.gewicht && !!pe.gewicht));
    const teile = [mzNeu.length ? `${mzNeu.length} Mahlzeit-${mzNeu.length === 1 ? 'Vorlage' : 'Vorlagen'} (${mzNeu.map(m => m.name).join(', ')})` : '', lmNeu.length ? `${lmNeu.length} eigene${lmNeu.length === 1 ? 's Lebensmittel' : ' Lebensmittel'} (${lmNeu.map(l => l.name).join(', ')})` : '',
      mzUpd.length ? `${mzUpd.length} ${mzUpd.length === 1 ? 'Vorlage' : 'Vorlagen'} aktualisiert (${mzUpd.map(m => m.name).join(', ')}; schon gebuchte Einträge bleiben)` : '', lmUpd.length ? `${lmUpd.length} ${lmUpd.length === 1 ? 'Produkt' : 'Produkte'} aktualisiert (${lmUpd.map(l => l.name).join(', ')}; deine Preise daran bleiben)` : '', abNeu.length ? `Abneigungen: ${abNeu.map(([k, v]) => ((typeof Z !== 'undefined' && Z[k]) ? Z[k].name : k) + ' – ' + ((typeof ABNEIGUNG !== 'undefined' && ABNEIGUNG[v]) || v)).join(', ')} (nur, wo du noch nichts gewählt hast)` : '',
      mzSlots.length ? `Mahlzeit-Zuordnung für ${mzSlots.map(m => m.name).join(', ')}` : '',
      abFest.length ? `festgelegt: ${abFest.map(([k, v]) => ((typeof Z !== 'undefined' && Z[k]) ? Z[k].name : k) + ' – ' + ((typeof ABNEIGUNG !== 'undefined' && ABNEIGUNG[v]) || v)).join(', ')}` : '',
      mzZahl ? `${mzZahl === 'fuenf' ? '5' : '4'} Mahlzeiten am Tag (vorhandene Einträge behalten ihre Mahlzeit)` : '', wfNeu ? 'Regeln für „Woche füllen“' : '',
      pRein.length ? `${pRein.length} ${pRein.length === 1 ? 'Preis' : 'Preise'} (${[...new Set(pRein.map(p => p.haendler))].join(', ')})${pAb.gleich.length ? `, ${pAb.gleich.length} schon vorhanden` : ''}` : '',
      planWeg.length ? (() => { const alle = [...planWeg, ...planNeu]; const tage = [...new Set(alle.map(x => x.datum))].sort(); const haupt = tage.filter(t => planNeu.filter(x => x.datum === t).length >= 2); const rest = tage.filter(t => !haupt.includes(t)); return `ersetzt ${haupt.length} ${haupt.length === 1 ? 'Tag' : 'Tage'} Plan (${tageText(haupt.map(datum => ({ datum })))})${rest.length ? `, dazu ${rest.map(t => datumDE(t)).join(' und ')}` : ''}: ${planWeg.length} geplante Einträge des früheren Plans fallen weg, schon Gegessenes bleibt`; })() : '',
      planNeu.length ? `Plan: ${planNeu.length} ${planNeu.length === 1 ? 'Vorlage' : 'Vorlagen'} ${tageText(planNeu)} eingeplant (als „geplant“ – zählen erst nach dem Bestätigen)` : '',
      vorratNeu.length ? `Vorrat: ${vorratNeu.map(v => ((typeof Z !== 'undefined' && Z[v.zutat]) ? Z[v.zutat].name : v.zutat) + (v.menge == null || v.menge === '' ? (v.reicht ? ' (genug da)' : ' (Menge prüfen)') : ` (${zahlDE(v.menge)} ${v.einheit || 'g'})`)).join(', ')}` : '',
      gerDazu.length ? `Gerät ergänzt: ${gerDazu.map(g => (typeof GERAETE !== 'undefined' && GERAETE[g]) || g).join(', ')}` : '',
      immerNeu.length ? `immer im Haus: ${immerNeu.map(zn).join(', ')} (nie automatisch auf die Einkaufsliste – nur wenn du „leer“ meldest)` : '',
      seltenerNeu.length ? `seltener vorschlagen: ${seltenerNeu.map(([k, v]) => `${zn(k)} bis ${datumDE(v.bis)}${v.grund ? ` (${v.grund})` : ''}`).join(', ')}` : '',
      gerneNeu.length ? `gerne gekauft: ${gerneNeu.map(zn).join(', ')}` : '',
      toppingNeu.length ? `nur als Topping: ${toppingNeu.map(([k, v]) => `${zn(k)} (ca. ${v} g)`).join(', ')}` : '',
      snackNeu ? `Snacks zum Teilen: standardmäßig ${snackNeu} Portionen` : '',
      ekNeu.length ? `${ekNeu.length} ${ekNeu.length === 1 ? 'Einkauf' : 'Einkäufe'} im Verlauf (${tageText(ekNeu)})` : '',
      korOk.length ? `Korrektur: ${korOk.map(k => k.text || (k.art === 'vorrat_plus' ? `Vorrat ${zn(k.zutat)} +${zahlDE(Number(k.plus))} ${k.einheit || 'g'}` : `Einkauf: ${(korPosten(arr(D.einkaeufe).find(x => x.id === k.einkauf), k) || {}).name || 'Posten'} angepasst`)).join('; ')}` : '',
      korWartet.length ? `ACHTUNG: ${korWartet.length} ${korWartet.length === 1 ? 'Korrektur wartet' : 'Korrekturen warten'} auf den zugehörigen Einkauf – erst das Einkaufspaket scannen, dann diesen Code noch einmal` : '',
      lbNeu.length ? `Lieblingsliste: ${lbNeu.length} ${lbNeu.length === 1 ? 'Sache' : 'Sachen'} (${lbNeu.slice(0, 8).map(x => x.name).join(', ')}${lbNeu.length > 8 ? ' …' : ''})` : '',
      nicoNeu.length ? `Nico-Modus: ${nicoNeu.map(([k, v]) => ({ an: v ? 'einschalten' : 'aus', keine_kalten: v ? 'keine kalten Gerichte' : 'kalte Gerichte erlaubt', spass: v ? 'Spaß-Elemente an' : 'Spaß-Elemente aus' }[k] || k)).join(', ')}` : '',
      oelNeu ? `Bevorzugtes Öl: ${(Z[oelNeu] || {}).name || oelNeu}` : '',
      orteNeu ? `Orte: Unterkunft mit ${arr((orteNeu.unterkunft || {}).geraete).map(g => (typeof GERAETE !== 'undefined' && GERAETE[g]) || g).join(', ')}${(orteNeu.unterkunft || {}).kuehlschrank === false ? '' : ', Kühlschrank'}` : '',
      lmMin.length ? `${lmMin.length} ${lmMin.length === 1 ? 'Produkt' : 'Produkte'} aus den Werten der Vorlagen angelegt (${lmMin.map(l => l.name).join(', ')}; ungeprüft – ein späterer Code mit der Produktbeschreibung ersetzt sie)` : '',
      lmUnbek ? `${lmUnbek} ${lmUnbek === 1 ? 'Produkt' : 'Produkte'} unbekannt (ohne Werte – Einkauf zeigt nur den Namen)` : '',
      planWartet.length ? `ACHTUNG: ${planWartet.length} geplante ${planWartet.length === 1 ? 'Mahlzeit wartet' : 'Mahlzeiten warten'} auf ${planWartet.length === 1 ? 'ihre Vorlage' : 'ihre Vorlagen'} – erst die Vorlagen-Codes scannen, dann diesen Code noch einmal` : '',
      e.ausschluesse && JSON.stringify(e.ausschluesse) !== JSON.stringify(D.einstellungen.ausschluesse) ? `Ausschlüsse ${e.ausschluesse.join(', ') || '–'}` : '', e.geraete && JSON.stringify(e.geraete) !== JSON.stringify(D.einstellungen.geraete) ? `${e.geraete.length} Geräte` : '', e.geraete_hinweise && Object.entries(e.geraete_hinweise).some(([k, v]) => JSON.stringify((D.einstellungen.geraete_hinweise || {})[k]) !== JSON.stringify(v)) ? `${Object.keys(e.geraete_hinweise).length} Geräte-Hinweise` : '', rgh && Object.entries(rgh).some(([k, v]) => JSON.stringify((D.einstellungen.rezept_geraetehinweise || {})[k]) !== JSON.stringify(v)) ? `${Object.keys(rgh).length} gerätespezifische Rezepthinweise (werden ergänzt)` : ''].filter(Boolean);
    teile.sort((a, b) => (/^ersetzt /.test(b) ? 1 : 0) - (/^ersetzt /.test(a) ? 1 : 0));   // 2.45.1: Ersetzen zuerst nennen
    const ziel0 = !D.einstellungen.ziele || !D.einstellungen.ziele.modus || D.einstellungen.ziele.modus === 'keine';
    // 2.48: „Vorratsposten schon vorhanden“ ist nur ein Hinweis – allein ist das „nichts Neues“ (Doppelscan)
    // 2.48.2: „x Produkte unbekannt“ ist ebenfalls nur ein Hinweis
    const istHinweis = s => (vorratDa.length && /Vorratsposten schon vorhanden/.test(s)) || / unbekannt \(ohne Werte/.test(s);
    const nurHinweis = teile.length > 0 && teile.every(istHinweis);
    return { nichtsNeu: (!teile.length || nurHinweis) && !personNeu && !(pe && pe.ziel && pe.ziel !== 'keins' && ziel0), text: `Profil-Import: ${teile.join(', ') || (personNeu ? 'Profilangaben' : 'nichts Neues – alles schon übernommen')}.${personNeu ? personText : ''}${personNeu && pe.protein_gkg ? ` Protein: ${String(pe.protein_gkg).replace('.', ',')} g/kg${pe.protein_bezug === 'aktuell' ? ' (aktuelles Körpergewicht)' : ''} – unter „Ziele“ erscheint dann eine Vorschau zum Übernehmen.` : ''} ${korOk.length ? 'Alle anderen Einkaufs-, Vorrats- und Tagebucheinträge' : planNeu.length || vorratNeu.length ? 'Vorhandene Tagebuch- und Vorratseinträge' : 'Vorrat, Tagebuch'}, Trainings, selbst festgelegte und bereits übernommene Ziele bleiben unverändert.`, anwenden: d => { if (e.ausschluesse) d.einstellungen.ausschluesse = e.ausschluesse; if (e.geraete) d.einstellungen.geraete = e.geraete; if (e.geraete_hinweise) d.einstellungen.geraete_hinweise = Object.assign({}, d.einstellungen.geraete_hinweise || {}, e.geraete_hinweise);
      if (rgh) d.einstellungen.rezept_geraetehinweise = Object.assign({}, d.einstellungen.rezept_geraetehinweise || {}, rgh);
      // Vorlagen und eigene Lebensmittel nur ergänzen, nie überschreiben (eigene Änderungen bleiben)
      mzNeu.forEach(m => { d.mahlzeiten = d.mahlzeiten || []; if (!d.mahlzeiten.some(x => x.id === m.id)) d.mahlzeiten.push(JSON.parse(JSON.stringify(m))); });
      lmNeu.forEach(l => { d.lebensmittel = d.lebensmittel || []; if (!d.lebensmittel.some(x => x.id === l.id)) d.lebensmittel.push(JSON.parse(JSON.stringify(l))); });
      lmMin.forEach(l => { d.lebensmittel = d.lebensmittel || []; if (!d.lebensmittel.some(x => x.id === l.id)) d.lebensmittel.push(JSON.parse(JSON.stringify(l))); });
      mzUpd.forEach(m => { const i = arr(d.mahlzeiten).findIndex(x => x.id === m.id); if (i >= 0 && neuer(d.mahlzeiten[i], m)) d.mahlzeiten[i] = JSON.parse(JSON.stringify(m)); });
      mzSlots.forEach(m => { const x = arr(d.mahlzeiten).find(y => y.id === m.id); if (x && !arr(x.slots).length) x.slots = m.slots.slice(); });
      lmUpd.forEach(l => { const i = arr(d.lebensmittel).findIndex(x => x.id === l.id); if (i < 0 || !(neuer(d.lebensmittel[i], l) || (d.lebensmittel[i].aus_eintrag && !l.aus_eintrag))) return; const alt = d.lebensmittel[i]; const n = JSON.parse(JSON.stringify(l));
        if (alt.preis != null && alt.preis !== '') { n.preis = alt.preis; n.preis_datum = alt.preis_datum; if (alt.haendler) n.haendler = alt.haendler; } d.lebensmittel[i] = n; });
      abNeu.forEach(([k, v]) => { d.einstellungen.abneigungen = d.einstellungen.abneigungen || {}; if (d.einstellungen.abneigungen[k] == null) d.einstellungen.abneigungen[k] = v; });
      abFest.forEach(([k, v]) => { d.einstellungen.abneigungen = d.einstellungen.abneigungen || {}; d.einstellungen.abneigungen[k] = v; });
      if (mzZahl) { arr(d.tagebuch).forEach(x => { if (!x.mahlzeit && typeof slotVonZeitVier === 'function') { const [h, mi] = String(x.zeit || '12:00').split(':').map(Number); x.mahlzeit = slotVonZeitVier(h * 60 + (mi || 0)); } }); d.einstellungen.mahlzeiten = mzZahl; }
      if (wfNeu) d.einstellungen.wf_regeln = JSON.parse(JSON.stringify(wfNeu));
      lbNeu.forEach(x => { d.einstellungen.lieblinge = arr(d.einstellungen.lieblinge); if (!d.einstellungen.lieblinge.some(y => y.art === x.art && y.ref === x.ref)) d.einstellungen.lieblinge.push(Object.assign({ id: 'lb-' + Math.random().toString(36).slice(2, 10), seit: heute() }, JSON.parse(JSON.stringify(x)))); });
      if (nicoNeu.length) { d.einstellungen.nico = Object.assign({}, d.einstellungen.nico || {}); nicoNeu.forEach(([k, v]) => { if (d.einstellungen.nico[k] === undefined) d.einstellungen.nico[k] = v; }); }
      if (oelNeu && !d.einstellungen.oel) d.einstellungen.oel = oelNeu;
      if (orteNeu && !(d.einstellungen.orte && d.einstellungen.orte.an)) d.einstellungen.orte =Object.assign({}, d.einstellungen.orte || {}, JSON.parse(JSON.stringify(orteNeu)));
      if (planWeg.length) { const weg = new Set(planWeg.map(y => y.id)); d.tagebuch = arr(d.tagebuch).filter(y => !(weg.has(y.id) && y.geplant)); }
      planNeu.forEach(x => { d.tagebuch = d.tagebuch || []; if (d.tagebuch.some(y => y.plan_id === x.id)) return; const m = arr(d.mahlzeiten).find(y => y.id === x.vorlage) || vorlageFuer(x.vorlage); if (!m || typeof vorlageEinplanen !== 'function') return;
        const vorher = d.tagebuch.length; vorlageEinplanen(d, m, x.datum, x.mahlzeit || null, Number(x.f) || 1); d.tagebuch.slice(vorher).forEach(e => { e.plan_id = x.id; e.quelle_plan = 'import'; }); });
      vorratNeu.forEach(x => { d.vorrat = d.vorrat || []; if (d.vorrat.some(y => y.id === x.id || y.zutat === x.zutat)) return; const n = JSON.parse(JSON.stringify(x)); if (!n.lagerort) n.lagerort = lagerortFuer(n.zutat); if (!n.einheit) n.einheit = 'g'; n.erfasst = n.erfasst || heute(); d.vorrat.push(n); });
      ekNeu.forEach(x => { d.einkaeufe = arr(d.einkaeufe); if (!d.einkaeufe.some(y => y.id === x.id)) d.einkaeufe.push(JSON.parse(JSON.stringify(x))); });
      korOk.forEach(k => { d.korrekturen = arr(d.korrekturen); if (d.korrekturen.some(x => x.id === k.id)) return;
        if (k.art === 'einkauf_posten') { const p = korPosten(arr(d.einkaeufe).find(x => x.id === k.einkauf), k); if (!p) return; Object.entries(k.setzen).forEach(([f, w]) => { if (w === null) delete p[f]; else p[f] = JSON.parse(JSON.stringify(w)); }); }
        else { const ve = einhNorm(k.einheit || 'g'); d.vorrat = arr(d.vorrat);
          const v = d.vorrat.find(x => x.zutat === k.zutat && x.menge != null && x.menge !== '' && einhNorm(x.einheit) === ve && !(x.verbrauchsdatum && tageBis(x.verbrauchsdatum) < 0));
          if (v) v.menge = Math.round((Number(v.menge) + Number(k.plus)) * 10) / 10;
          else d.vorrat.push({ id: 'vor-' + k.id, zutat: k.zutat, menge: Number(k.plus), einheit: k.einheit || 'g', lagerort: lagerortFuer(k.zutat), mhd: null, verbrauchsdatum: null, prioritaet: 'normal', geoeffnet: false, erfasst: heute(), quelle: 'korrektur' }); }
        d.korrekturen.push({ id: k.id, datum: heute() }); });
      const E = d.einstellungen;
      if (gerDazu.length) E.geraete = [...new Set([...arr(E.geraete), ...gerDazu])];
      if (immerNeu.length) E.immer_da = [...new Set([...arr(E.immer_da), ...immerNeu])];
      if (seltenerNeu.length) { E.seltener = Object.assign({}, E.seltener || {}); seltenerNeu.forEach(([k, v]) => { E.seltener[k] = JSON.parse(JSON.stringify(v)); }); }
      if (gerneNeu.length) E.gerne = [...new Set([...arr(E.gerne), ...gerneNeu])];
      if (toppingNeu.length) { E.nur_topping = Object.assign({}, E.nur_topping || {}); toppingNeu.forEach(([k, v]) => { E.nur_topping[k] = Number(v); }); }
      if (snackNeu) E.snack_portionen = snackNeu;
      if (pRein.length) { d.preise = arr(d.preise); pAb.konflikt.forEach(({ alt: a0, p }) => { const x = d.preise.find(y => y.id === a0.id); if (x) { x.ersetzt = p.id; x.ersetzt_am = heute(); } }); pRein.forEach(p => { if (!d.preise.some(y => y.id === p.id)) d.preise.push(p); }); }
      // Standardprofil: Einrichtung nicht erneut erzwingen; berechnete Ziele nur einschalten, wenn noch keine Ziele gewählt waren
      if (d.einstellungen.einrichtung == null) d.einstellungen.einrichtung = 'importiert';
      if (pe && pe.ziel && pe.ziel !== 'keins' && (!d.einstellungen.ziele || !d.einstellungen.ziele.modus || d.einstellungen.ziele.modus === 'keine')) d.einstellungen.ziele = { modus: 'auto' };
      if (pe) { const p = d.einstellungen.person = Object.assign({}, d.einstellungen.person || {}); ['alter', 'geschlecht', 'groesse', 'alltag', 'training_art', 'training_einheiten', 'training_minuten', 'kraft', 'ziel', 'defizit_kcal', 'rekomp_kcal', 'tempo_pct', 'protein_gkg', 'protein_bezug'].forEach(k => { if (pe[k] != null && pe[k] !== '') p[k] = pe[k]; }); if (!p.gewicht && pe.gewicht) p.gewicht = pe.gewicht; } } }; }
  if (obj.art === 'fitomat-trainingsplan') return trainingsplanImport(obj);
  if (obj.art !== 'kochschule-export' || !obj.daten || typeof obj.daten.schema !== 'number') throw new Error('Unbekanntes Format (erwartet: kochschule-export).');
  if (obj.daten.schema > SCHEMA) throw new Error('Die Datei stammt von einer neueren App-Version – bitte zuerst die App aktualisieren (Mehr).');
  const x = aufSchemaBringen(JSON.parse(JSON.stringify(obj.daten))); if (!x) throw new Error('Unbekanntes Datenformat.'); return { text: `Sicherung vom ${String(obj.exportiert_am).slice(0, 16).replace('T', ' ')}: ${x.vorrat.length} Vorrat, ${x.restportionen.length} Restportionen, ${x.tagebuch.length} Tagebucheinträge, ${x.kochprotokolle.length} Kochprotokolle, ${x.auswahl.length} in Auswahl, ${arr((x.training || {}).einheiten).length} Trainingseinheiten, ${arr((x.training || {}).plaene).length} Trainingspläne, ${Object.values(x.varianten || {}).reduce((s, l) => s + arr(l).length, 0)} Rezeptvarianten, ${arr((x.kochbuch || {}).favoriten).length} Favoriten, ${arr(x.preise).length} Preise. Ersetzt alle Daten auf diesem Gerät.${(D.training && D.training.aktiv) || Object.keys(D.fortschritt || {}).length ? ' Achtung: Ein laufendes Training bzw. ein gespeicherter Kochfortschritt auf diesem Gerät wird dabei durch den Stand der Datei ersetzt.' : ''}`, anwenden: d => { Object.keys(d).forEach(k => delete d[k]); Object.assign(d, leer(), x); } };
}
function vDaten() {
  return `<h1>Daten sichern und übertragen</h1>
  <div class="hinweis">Deine Daten liegen <b>nur auf diesem Gerät</b> im Browser. Es gibt <b>keine automatische Synchronisation</b>: iPhone, iPad und Laptop gleichen sich nicht ab. Auf dem iPhone können <b>Safari und die Home-Bildschirm-App getrennte Speicher</b> haben – Daten dann per Datei oder Text übertragen. Ein Export ist zugleich deine Sicherung.</div>
  ${teilImportHtml()}
  ${!(navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches)) ? '<div class="hinweis warn klein"><b>Du nutzt Fitomat im Browser-Tab.</b> Safari auf dem iPhone kann Daten einer Website löschen, wenn sie einige Tage nicht geöffnet wurde (WebKit-Speicherregel). Als App vom Home-Bildschirm wird anders gezählt. Empfehlung: Fitomat über „Teilen → Zum Home-Bildschirm“ hinzufügen und dort nutzen – und regelmäßig sichern.</div>' : ''}
  <div class="karte"><h2 style="margin-top:0">Vollständige Sicherung</h2><p class="leise klein">Letzter Export: ${D.letzter_export ? esc(D.letzter_export.slice(0, 16).replace('T', ' ')) : 'noch nie'}. Enthält alles, auch Mentality-Einträge. Beim Einspielen werden <b>alle</b> Daten auf dem Zielgerät ersetzt.</p>
    <div class="knopfreihe"><button class="haupt" data-a="export">Export-Datei speichern</button><button data-a="export-kopie">Als Text kopieren</button></div></div>
  <div class="karte"><h2 style="margin-top:0">Einzelne Bereiche übertragen</h2><p class="leise klein">Nur die gewählten Bereiche. Auf dem Zielgerät siehst du vor der Übernahme je Bereich, was neu, gleich oder unterschiedlich ist, und wählst Zusammenführen oder Ersetzen. Trainingspläne gehen auch einzeln per QR-Code (Training → Plan → „Auf anderes Gerät übertragen“).</p>
    <div class="teil-wahl">${DATEN_BEREICHE.map(([k, n, , std]) => `<label style="display:flex;gap:6px;align-items:flex-start"><input type="checkbox" name="teil-export" value="${k}" ${std ? 'checked' : ''}> ${esc(n)}</label>`).join('')}</div>
    <div class="knopfreihe"><button data-a="teil-export">Ausgewählte Bereiche als Datei</button><button data-a="teil-export-kopie">… als Text kopieren</button></div></div>
  <div class="karte"><h2 style="margin-top:0">Wiederherstellen / Importieren</h2><p class="leise klein">Vollständige Sicherung, Teilexport oder <code>privat-import.json</code> (aus dem Vault erzeugt) wählen. Vor jeder Änderung siehst du eine Vorschau; danach kannst du rückgängig machen.</p>
    <input type="file" id="import-datei" accept="application/json,.json">
    <details><summary class="leise">oder Text einfügen</summary><textarea id="import-text" rows="4" style="width:100%"></textarea><button data-a="import-text">Text importieren</button></details></div>
  <div class="karte"><h2 style="margin-top:0">Zwischenstände</h2><p class="leise klein">Automatisch angelegt: bei der ersten Änderung des Tages, vor jedem Import, vor „Alles löschen“ und vor einer Wiederherstellung (die letzten 6). Sie liegen im selben Browser-Speicher – wird der Browser-Speicher gelöscht oder die App entfernt, sind sie ebenfalls weg. Nur eine Export-Datei schützt davor.</p>
    ${zwischenstaende().length ? `<ul class="zliste">${zwischenstaende().map((z, ix) => { let n = ''; try { const x = JSON.parse(z.daten); n = `${x.vorrat.length} Vorrat · ${x.tagebuch.length} Tagebuch · ${x.restportionen.filter(p => p.portionen > 0).length} Restportionen`; } catch (e) { n = 'nicht lesbar'; } return `<li><span class="menge klein">${esc(new Date(z.zeit).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }))}</span><span>${esc(z.grund)}<br><span class="leise klein">${esc(n)}</span></span><span><button class="klein" data-a="zs-zurueck" data-v="${ix}">wiederherstellen</button></span></li>`; }).join('')}</ul>` : '<p class="leise">Noch keine.</p>'}</div>
  <div class="karte"><h2 style="margin-top:0">Speicher</h2><p class="leise klein" id="speicher-info">…</p><button data-a="persist">Dauerhaften Speicher anfragen</button></div>
  <div class="karte"><h2 style="margin-top:0">Alles löschen</h2><p class="leise klein">Löscht alle persönlichen Daten auf diesem Gerät. Vorher exportieren.</p><button data-a="alles-loeschen">Alle Daten löschen…</button></div>`;
}
vDaten.danach = async () => {
  const inp = $('#import-datei'); inp.addEventListener('change', async () => { const f = inp.files[0]; if (!f) return; try { importAnwenden(JSON.parse(await f.text())); } catch (e) { toast('Import fehlgeschlagen: ' + e.message); } inp.value = ''; });
  try { const est = navigator.storage && navigator.storage.estimate ? await navigator.storage.estimate() : null; const pers = navigator.storage && navigator.storage.persisted ? await navigator.storage.persisted() : null;
    $('#speicher-info').textContent = `Belegt: ca. ${Math.round(JSON.stringify(D).length / 1024)} KB persönliche Daten. Dauerhafter Speicher: ${pers == null ? 'unbekannt' : pers ? 'ja' : 'nein (Browser darf bei Platzmangel löschen)'}.${est ? '' : ''}`; } catch (e) { /* */ }
};
function teilImportVorbereiten(obj) {
  if (obj.schema > SCHEMA) throw new Error('Die Datei stammt von einer neueren App-Version – bitte zuerst die App aktualisieren (Mehr).');
  if (!obj.daten || typeof obj.daten !== 'object' || !Array.isArray(obj.bereiche)) throw new Error('Teilexport unvollständig.');
  // Ältere Datenformate über dieselben Updates bringen wie beim Laden; danach nur die Bereiche der Datei behalten
  const x = aufSchemaBringen(Object.assign({}, obj.daten, { schema: Number(obj.daten.schema) || Number(obj.schema) || SCHEMA })); if (!x) throw new Error('Unbekanntes Datenformat.');
  const keys = DATEN_BEREICHE.filter(b => obj.bereiche.includes(b[0])).flatMap(b => b[2]); const daten = {}; keys.forEach(k => { if (obj.daten[k] !== undefined) daten[k] = x[k]; });
  teilImport = { obj: Object.assign({}, obj, { daten }), wahl: {} }; location.hash = '#/daten'; route(); setTimeout(() => { const el = $('#teil-import'); if (el) el.scrollIntoView({ block: 'start' }); }, 30);
}
function importAnwenden(obj) { if (obj && obj.art === 'fitomat-teilexport') { teilImportVorbereiten(obj); return; } const plan = importiere(obj); if (plan.nichtsNeu) { toast('Profil-Code: nichts Neues – alles schon übernommen'); return; } frageZeigen(plan.text + '\n\nFortfahren?', () => { zwischenstand('vor Import'); aendere('Import übernommen', plan.anwenden); }, { jaText: 'Ja, übernehmen' }); }
function vInfo() {
  const n = K.rezepte.length;
  return `<h1>Über diese App</h1><div class="karte"><p>Katalog ${esc(K.version)} (${esc(K.erstellt)}) · ${n} Rezepte · ${K.techniken.length} Techniken · ${K.zutaten.length} Zutaten · App ${APP_VERSION}</p>
  <p class="leise klein"><b>Offline:</b> App und alle Rezepttexte sind nach dem ersten Laden ohne Internet nutzbar. Fotos werden gespeichert, sobald du sie einmal angesehen hast; die Fotos der Gerichte in deiner Auswahl lädt die App automatisch vor. Deine Daten liegen nur in diesem Browser – bitte regelmäßig unter Profil → Daten sichern exportieren.</p>
  <p class="leise klein">Alle Rezepte sind <b>Entwürfe</b>: quellenbasiert, aber noch von niemandem in dieser Form gekocht. „Quellengeprüft“ heißt nicht „erprobt“. Nährwerte sind Schätzungen aus allgemeinen BLS-4.0-Werten (Max Rubner-Institut (2025): Bundeslebensmittelschlüssel (BLS), Version 4.0, DOI 10.25826/Data20251217-134202-0; kostenfrei nutzbar). Sicherheitsangaben stammen aus gelesenen Quellen (vor allem BfR); Zeiten sind Orientierung.</p></div>
  <h2>Techniken</h2><div class="raster">${K.techniken.map(t => `<a class="karte rk" href="#/technik/${esc(t.id)}"><h3>${esc(t.titel)}</h3></a>`).join('')}</div>
  <h2>Produktdaten</h2><p class="leise klein">Die Online-Produktsuche und Barcode-Abfrage nutzen <a href="https://de.openfoodfacts.org" target="_blank" rel="noopener">Open Food Facts</a> – Daten unter der <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener">Open Database License (ODbL)</a>, Inhalte unter der Database Contents License. Gesendet werden nur Suchbegriff bzw. Barcode. Übernommene Produkte werden nur in deinem Profil auf diesem Gerät gespeichert. Kuratierte Markenprodukte im Katalog stammen aus Hersteller- und Händlerangaben (je Produkt mit Quelle und Datum).</p>
  <h2>Bildnachweise</h2><p class="leise klein">Die Fotos sind <b>Beispielfotos</b> freier Lizenz von Wikimedia Commons, auf 800 px verkleinert. Sie zeigen ein ähnliches Gericht, nicht das Ergebnis dieses Rezepts. Rezepte ohne passendes freies Foto zeigen eine gestaltete Tellergrafik.</p>
  <ul class="klein">${K.rezepte.filter(r => r.meta.bild).map(r => `<li><a href="#/rezept/${esc(r.id)}">${esc(kurztitel(r.titel))}</a>: ${bildNachweisHtml(r.meta)}</li>`).join('') || '<li class="leise">keine</li>'}</ul>`;
}
// Herkunfts- und Quellenabschnitte eingeklappt: Nutzertext zuerst, Belege bleiben einen Tipp entfernt erreichbar
// 2.28: Quellenverweise im Nutzertext werden gesammelt und als nummerierte „Belege“ am Ende gezeigt; Sicherheitsaussagen behalten ihren Beleg sichtbar in dieser Liste
function mdHintergrund(text) { const belege = []; const ohne = s => s.replace(/\s*\[\[((?:Quellenverzeichnis|Mobility – Grundlagen)#[^\]|]+)(?:\|[^\]]+)?\]\]/g, (m0, z) => { if (!belege.includes(z)) belege.push(z); return ''; });
  const html = String(text || '').split(/(?=^## )/m).map(t => { const m = t.match(/^## (Herkunft[^\n]*|Quellen[^\n]*|Daten|Quellenlage[^\n]*)[ \t]*\r?\n/); return m ? `<details class="abschnitt-zu"><summary>${esc(m[1].trim())}</summary>${md(t.slice(m[0].length))}</details>` : md(ohne(t)); }).join('');
  return html + (belege.length ? `<p class="anl-belege">Belege im Text: ${belege.map((z, i) => linkHtml(z, String(i + 1))).join(' · ')}</p>` : ''); }
function vTechnik(id) { const t = T[id]; if (!t) return '<p class="leer">Technik nicht gefunden.</p>'; return `<p class="leise klein"><a href="javascript:history.back()">← zurück</a></p><h1>${esc(t.titel)}</h1>${mdHintergrund(t.md.replace(/^# .*\n/, ''))}`; }
function vZutat(id) { const z = Z[id]; if (!z) return '<p class="leer">Zutat nicht gefunden.</p>'; const v = vorratMenge(id);
  return `<p class="leise klein"><a href="javascript:history.back()">← zurück</a></p><h1>${esc(z.name)}</h1>${v.vorhanden ? `<p class="chip gut">im Vorrat${v.unbekannt ? '' : ': ' + zahlDE(v.menge) + ' ' + esc(vorratEinheit(id) || '')}</p>` : ''}${z.pruef_hinweis ? `<div class="hinweis warn">Prüfen: ${inline(z.pruef_hinweis)}</div>` : ''}${md(z.md.replace(/^# .*\n/, ''))}
  <h2>In Rezepten</h2><ul>${K.rezepte.filter(r => r.zutaten.some(x => x.zutat === id)).map(r => `<li><a href="#/rezept/${esc(r.id)}">${esc(r.titel)}</a></li>`).join('') || '<li class="leise">–</li>'}</ul>`; }

/* ---------- Timer ---------- */
let timer = []; try { timer = JSON.parse(localStorage.getItem(TIMER_SPEICHER)) || []; } catch (e) { timer = []; }
function timerSpeichern() { try { localStorage.setItem(TIMER_SPEICHER, JSON.stringify(timer)); } catch (e) { /* */ } }
let audioCtx;
function piep() { try { audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); const o = audioCtx.createOscillator(), g = audioCtx.createGain(); o.frequency.value = 880; o.connect(g); g.connect(audioCtx.destination); g.gain.value = .15; o.start(); o.stop(audioCtx.currentTime + .4); } catch (e) { /* */ } if (navigator.vibrate) navigator.vibrate([300, 150, 300]); }
function zeichneTimer() {
  if (typeof trTimerAufraeumen === 'function') trTimerAufraeumen();   // verwaiste Trainings-Pausen (verworfene/beendete Einheit, korrigierter Satz) aus dem Zustand entfernen
  const el = $('#timerleiste'); if (!timer.length) { el.hidden = true; el.innerHTML = ''; timerPlatz(); return; }
  el.hidden = false;
  // Restzeit immer aus dem gespeicherten Endzeitpunkt – App-Wechsel oder ein pausierter Browser verfälschen den Countdown nicht
  el.innerHTML = timer.map(t => { const rest = t.pausiert != null ? t.pausiert : Math.max(0, Math.round((t.ende - Date.now()) / 1000)); const fertig = rest === 0 && t.pausiert == null;
    if (fertig && !t.gemeldet) { t.gemeldet = true; timerSpeichern(); if (t.ton !== false) piep(); }
    const zeit = fertig ? 'fertig!' : `${Math.floor(rest / 60)}:${String(rest % 60).padStart(2, '0')}${t.pausiert != null ? ' (angehalten)' : ''}`;
    if (t.art === 'pause') return `<span class="timer pausetimer ${fertig ? 'fertig' : ''}"><span><b>Pause ${zeit}</b>${t.naechstes ? `<br><small>danach: ${esc(t.naechstes)}</small>` : ''}</span>
      ${fertig ? '' : `<button class="klein" data-a="timer-plus" data-v="${esc(t.id)}" data-s="30">+30</button><button class="klein" data-a="timer-plus" data-v="${esc(t.id)}" data-s="60">+60</button><button class="klein" data-a="timer-halt" data-v="${esc(t.id)}" aria-label="${t.pausiert != null ? 'fortsetzen' : 'anhalten'}">${t.pausiert != null ? '▶' : 'Ⅱ'}</button>`}<button class="klein" data-a="timer-weg" data-v="${esc(t.id)}">${fertig ? 'OK' : 'überspringen'}</button></span>`;
    return `<span class="timer ${fertig ? 'fertig' : ''}">${esc(t.name.slice(0, 28))} · ${zeit}<button class="klein" data-a="timer-weg" data-v="${esc(t.id)}" aria-label="Timer beenden">✕</button></span>`; }).join('');
  timerPlatz();
}
// Inhalt bekommt unten so viel Platz, wie die Timerleiste hoch ist – sonst verdeckt sie Knöpfe wie „Einheit beenden“
function timerPlatz() { const el = $('#timerleiste'); const h = el && !el.hidden ? el.offsetHeight : 0; document.documentElement.style.setProperty('--timer-h', h + 'px'); }
setInterval(zeichneTimer, 1000);

/* ---------- Aktionen ---------- */
document.addEventListener('click', ev => {
  const b = ev.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a, v = b.dataset.v;
  if (b.tagName === 'INPUT' && b.type === 'checkbox' && a !== 'abhaken') return;
  const f = filterZustand;
  switch (a) {
    case 'undo': rueckgaengig(); break;
    case 'kochfarbe': aendere(null, d => { d.einstellungen.kochmodus_farbe = v; }); break;
    case 'farbe': farbeSetzen(v); route(); break;
    case 'intro-zeigen': try { sessionStorage.removeItem('fitomat-intro'); localStorage.removeItem(INTRO_AUS); } catch (e) { /* */ } logoIntro(); break;
    case 'update-jetzt': updateAnwenden(); break;
    case 'stk-speichern': { const inp = document.querySelector(`[data-stk-g="${CSS.escape(v)}"]`); const g = Number(String(inp && inp.value || '').replace(',', '.'));
      if (!(g >= 1 && g <= 5000)) { feldHinweis(inp, 'Bitte ein Gewicht zwischen 1 und 5000 g eintragen.'); return; }
      aendere(`Stückgewicht für ${Z[v] ? Z[v].name : 'Zutat'} gespeichert`, d => { (d.stueckgewichte = d.stueckgewichte || {})[v] = { g, datum: heute() }; }); break; }
    case 'hilfen-umschalten': aendere(null, d => { d.einstellungen.hilfen_offen = !d.einstellungen.hilfen_offen; }); toast(D.einstellungen.hilfen_offen ? 'Anfängerhilfen werden aufgeklappt angezeigt' : 'Kompakte Ansicht – Hilfen bleiben antippbar'); break;
    case 'stk-weg': aendere('Eigenes Stückgewicht entfernt', d => { if (d.stueckgewichte) delete d.stueckgewichte[v]; }); break;
    case 'update-suchen': updateSuchen(true); break;
    case 'bereich': f.bereich = v; route(); break;
    case 'kb-mehr': kbMehr(); break;
    case 'filter-panel': filterOffen = !filterOffen; route(); if (!filterOffen) { const k = $('#kb-ergebnis'); if (k) k.scrollIntoView({ block: 'start' }); } break;
    case 'sammlung': { const s = SAMMLUNGEN.find(x => x[0] === v); if (s) { Object.assign(f, { bereich: '', kuechen: [], richtung: [], maxGesamt: '', maxAktiv: '', suche: '' }, JSON.parse(JSON.stringify(s[2]))); route(); } break; }
    case 'richtung': f.richtung = f.richtung.includes(v) ? f.richtung.filter(x => x !== v) : [...f.richtung, v]; route(); break;
    case 'auswahl-toggle': { ev.preventDefault(); const r = R[v]; const drin = D.auswahl.some(x => x.rezept === v);
      aendere(drin ? 'Aus Auswahl entfernt' : `${r.titel} in der Auswahl`, d => { if (drin) d.auswahl = d.auswahl.filter(x => x.rezept !== v); else d.auswahl.push({ rezept: v, jetzt: Math.min(Number(r.meta.portionen) || 2, d.einstellungen.portionen || 2), vorkochen: 0 }); }); break; }
    case 'auswahl-weg': aendere('Entfernt', d => d.auswahl.splice(Number(v), 1)); break;
    case 'aw': aendere(null, d => { const x = d.auswahl[Number(b.dataset.ix)]; x[b.dataset.k] = Math.max(b.dataset.k === 'jetzt' ? 0 : 0, x[b.dataset.k] + Number(v)); if (x.jetzt + x.vorkochen < 1) x.jetzt = 1; }); break;
    case 'port': { const r = R[b.dataset.r]; const a2 = D.auswahl.find(x => x.rezept === r.id); const neu = Math.max(1, standardPortionen(r) + Number(v));
      if (a2) aendere(null, () => { const diff = neu - (a2.jetzt + a2.vorkochen); a2.jetzt = Math.max(1, a2.jetzt + diff); }); else { portionenWahl[r.id] = neu; route(); } break; }
    case 'schritt': { const id = location.hash.split('/')[2]; const r = R[decodeURIComponent(id)]; const fo = D.fortschritt[r.id]; fo.schritt = Math.max(0, Math.min(r.schritte.length - 1, fo.schritt + Number(v))); fo.aktualisiert = new Date().toISOString(); speichern(); route(); window.scrollTo(0, 0); break; }
    case 'fertig': location.hash = '#/fertig/' + encodeURIComponent(v); break;
    case 'fortschritt-weg': aendere('Kochvorgang abgebrochen – nichts gebucht, keine Zutaten abgezogen', d => { delete d.fortschritt[v]; }); break;
    case 'kochen-abbrechen': aendere('Kochvorgang abgebrochen – nichts gebucht, keine Zutaten abgezogen', d => { delete d.fortschritt[v]; }, { neuZeichnen: false }); location.hash = '#/rezept/' + encodeURIComponent(v); break;
    case 'timer': { const min = Number(b.dataset.min); if (b.dataset.quelle) timer = timer.filter(t => t.quelle !== b.dataset.quelle); timer.push({ id: uid('t'), name: b.dataset.name || 'Timer', quelle: b.dataset.quelle || '', ende: Date.now() + min * 60000 }); timerSpeichern(); zeichneTimer(); toast(`Timer ${min} Min. läuft (nur bei geöffneter App zuverlässig)`); break; }
    case 'timer-weg': timer = timer.filter(t => t.id !== v); timerSpeichern(); zeichneTimer(); break;
    // Verlängern (+) oder Verkürzen (−); nie unter „jetzt“
    case 'timer-plus': { const t = timer.find(x => x.id === v); if (t) { const s = Number(b.dataset.s) || 30; if (t.pausiert != null) t.pausiert = Math.max(0, t.pausiert + s); else t.ende = Math.max(Date.now(), Math.max(t.ende, s > 0 ? Date.now() : t.ende) + s * 1000); t.gemeldet = false; timerSpeichern(); zeichneTimer(); if (location.hash.startsWith('#/training/fuehrung')) route(); } break; }
    case 'timer-halt': { const t = timer.find(x => x.id === v); if (t) { if (t.pausiert != null) { t.ende = Date.now() + t.pausiert * 1000; t.pausiert = null; } else t.pausiert = Math.max(0, Math.round((t.ende - Date.now()) / 1000)); timerSpeichern(); zeichneTimer(); } break; }
    case 'abhaken': aendere(null, d => { if (b.checked) d.einkauf.abgehakt[v] = true; else delete d.einkauf.abgehakt[v]; }); break;
    case 'gv': aendere(null, d => { d.einkauf.bestaetigt[b.dataset.k] = v; }); break;
    case 'einkauf-bestaetigen': { const posten = einkaufsPosten().filter(p => D.einkauf.abgehakt[p.key]);
      aendere(`${posten.length} Posten in den Vorrat übernommen`, d => { posten.forEach(p => { const pk = packungsInfo(p); if (p.zutat) d.vorrat.push({ id: uid('vor'), zutat: p.zutat, produkt: pk ? pk.l.id : undefined, menge: p.menge ? Math.round(pk ? pk.n * pk.l.packung : p.fehlt) : null, einheit: p.menge ? p.einheit : 'g', lagerort: lagerortFuer(p.zutat), mhd: null, verbrauchsdatum: null, prioritaet: 'normal', geoeffnet: false, erfasst: heute() }); delete d.einkauf.abgehakt[p.key]; }); }); break; }
    case 'liste-kopieren': { const t = einkaufsPosten().filter(p => p.bedarf !== 'grundvorrat' && !(p.vorrat && p.vorrat.vorhanden && !p.pruefen && p.fehlt <= 0)).map(p => `- ${p.name}: ${p.menge ? fmtMenge(p.fehlt, p.einheit) + ' ' + p.einheit : p.texte.join(' + ')}`).join('\n');
      navigator.clipboard ? navigator.clipboard.writeText('Einkaufsliste\n' + t).then(() => toast('Kopiert'), () => toast('Kopieren nicht erlaubt')) : toast('Kopieren nicht unterstützt'); break; }
    case 'tage': break;
    case 'vorrat-fokus': vorratFokus = v || null; route(); break;
    case 'vorrat-weg': aendere('Aus dem Vorrat entfernt', d => { d.vorrat = d.vorrat.filter(x => x.id !== v); }); break;
    case 'immer-leer': { const an = !!b.dataset.w; aendere(an ? `${(Z[v] || {}).name || v} leer – steht jetzt auf der Einkaufsliste, wenn ein Rezept es braucht` : `${(Z[v] || {}).name || v} wieder da`, d => { d.einstellungen.immer_leer = Object.assign({}, d.einstellungen.immer_leer || {}); if (an) d.einstellungen.immer_leer[v] = heute(); else delete d.einstellungen.immer_leer[v]; }); break; }
    case 'rest-essen': { const p = D.restportionen.find(x => x.id === v); if (p.verbrauchen_bis && tageBis(p.verbrauchen_bis) < 0 && !bestaetigt('Die Aufbewahrungsgrenze ist überschritten. Trotzdem als gegessen eintragen?')) break;
      const menge = Math.min(Number(b.dataset.p) || 1, p.portionen); aendere(`${zahlDE(menge, 2)} Restportion gegessen und eingetragen – Zutaten wurden beim Kochen schon abgezogen`, d => { const q = d.restportionen.find(x => x.id === v); q.portionen = Math.max(0, Math.round((q.portionen - menge) * 100) / 100); d.tagebuch.push({ id: uid('mz'), datum: (location.hash.startsWith('#/tagebuch') && typeof tbDatum === 'string' && tbDatum && tbDatum <= heute()) ? tbDatum : heute(), zeit: new Date().toTimeString().slice(0, 5), quelle: 'restportion', mahlzeit: typeof neuerEintragSlot === 'function' ? neuerEintragSlot() : undefined, restportion: q.id, rezept: q.rezept, titel: q.titel, portionen: menge, einheit: 'Portion', naehr: mal(q.naehr_pro_portion, menge), mikro: q.mikro_pro_portion ? JSON.parse(JSON.stringify(q.mikro_pro_portion)) : null, status: q.status }); if (menge !== 1 && d.tagebuch[d.tagebuch.length - 1].mikro) { const e = d.tagebuch[d.tagebuch.length - 1]; e.mikro = Object.fromEntries(Object.entries(e.mikro).map(([k, x]) => [k, { w: x.w == null ? null : Math.round(x.w * menge * 1000) / 1000, abdeckung: x.abdeckung }])); } }); break; }
    case 'rest-weg': aendere('Restportion als verworfen markiert', d => { const q = d.restportionen.find(x => x.id === v); q.verworfen = q.portionen; q.portionen = 0; }); break;
    case 'rest-tk': aendere('Als eingefroren markiert', d => { const q = d.restportionen.find(x => x.id === v); const r = R[q.rezept]; q.lagerort = 'tiefkuehler'; q.eingefroren_am = heute(); const gr = r ? restGrenze(r, 'tiefkuehler') : { bis: null, beleg: 'Tiefkühl-Dauer nicht belegt' }; q.verbrauchen_bis = gr.bis; q.grenze_beleg = gr.beleg; }); break;
    case 'tb-weg': { const e0 = D.tagebuch.find(x => x.id === v); const rp = e0 && e0.restportion ? D.restportionen.find(x => x.id === e0.restportion) : null;
      aendere(rp ? 'Eintrag gelöscht – Restportion zurückgelegt' : 'Eintrag gelöscht', d => { d.tagebuch = d.tagebuch.filter(x => x.id !== v); if (rp) { const q = d.restportionen.find(x => x.id === rp.id); if (q && !q.verworfen) q.portionen = Math.round((q.portionen + (e0.portionen || 1)) * 100) / 100; } }); break; }
    case 'tb-kopie': { const ziel = (location.hash.startsWith('#/tagebuch') && typeof tbDatum === 'string' && tbDatum) ? tbDatum : heute(); aendere(ziel === heute() ? 'Erneut eingetragen (heute)' : 'Erneut eingetragen (' + datumDE(ziel) + ')', d => { const e = d.tagebuch.find(x => x.id === v); const n2 = JSON.parse(JSON.stringify(e)); Object.assign(n2, { id: uid('mz'), datum: ziel, zeit: new Date().toTimeString().slice(0, 5), quelle: 'kopie', mahlzeit: typeof neuerEintragSlot === 'function' ? neuerEintragSlot() : e.mahlzeit }); delete n2.restportion; delete n2.kochprotokoll; delete n2.geplant; delete n2.gegessen_am; d.tagebuch.push(n2); }); break; }
    case 'teil-export': case 'teil-export-kopie': { const w = [...document.querySelectorAll('input[name="teil-export"]:checked')].map(x => x.value); if (!w.length) { toast('Bitte mindestens einen Bereich wählen'); return; }
      const obj = teilExport(w); const txt = JSON.stringify(obj, null, 1);
      if (a === 'teil-export') { const url = URL.createObjectURL(new Blob([txt], { type: 'application/json' })); const l = document.createElement('a'); l.href = url; l.download = `fitomat-bereiche-${heute()}.json`; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000); toast(`Teilexport erstellt (${w.length} Bereiche)`); }
      else (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject(new Error('keine Zwischenablage'))).then(() => toast('Teilexport kopiert – auf dem anderen Gerät unter „Text einfügen“ importieren'), e => toast('Kopieren nicht möglich: ' + e.message));
      break; }
    case 'teil-import-ab': teilImport = null; route(); break;
    case 'teil-import-ok': { const t = teilImport; if (!t) return; const wahl = {}; DATEN_BEREICHE.forEach(b => { const el = document.querySelector(`input[name="teil-${b[0]}"]:checked`); if (el) wahl[b[0]] = el.value; });
      const aktiv = Object.entries(wahl).filter(([, w]) => w !== 'nein'); if (!aktiv.length) { toast('Nichts ausgewählt'); return; }
      if (aktiv.some(([k, w]) => w === 'ersetzen') && !bestaetigt(`Bereich ersetzen: ${aktiv.filter(([, w]) => w === 'ersetzen').map(([k]) => DATEN_BEREICHE.find(b => b[0] === k)[1]).join(', ')}. Die bisherigen Daten dieses Bereichs auf diesem Gerät werden überschrieben (direkt danach rückgängig machbar).`)) return;
      zwischenstand('vor Teilimport');
      aendere(`Übernommen: ${aktiv.length} Bereich${aktiv.length === 1 ? '' : 'e'}`, d => { aktiv.forEach(([k, w]) => { const b = DATEN_BEREICHE.find(x => x[0] === k); b[2].forEach(key => { const neu = t.obj.daten[key]; if (neu === undefined) return; const kopie = JSON.parse(JSON.stringify(neu)); if (w === 'ersetzen') d[key] = kopie; else { const aktivVorher = key === 'training' && d.training ? d.training.aktiv : undefined; d[key] = zusammenfuehren(d[key], kopie, { neu: 0, gleich: 0, konflikt: 0 }); if (key === 'training') d.training.aktiv = aktivVorher || null; } }); }); });
      teilImport = null; route(); break; }
    case 'export': { const blob = new Blob([JSON.stringify(exportDaten(), null, 1)], { type: 'application/json' }); const url = URL.createObjectURL(blob); const l = document.createElement('a'); l.href = url; l.download = `fitomat-sicherung-${heute()}.json`; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000); aendere('Export erstellt', d => { d.letzter_export = new Date().toISOString(); }); break; }
    case 'export-kopie': navigator.clipboard && navigator.clipboard.writeText(JSON.stringify(exportDaten())).then(() => { aendere('Export als Text kopiert', d => { d.letzter_export = new Date().toISOString(); }); }, () => toast('Kopieren nicht erlaubt')); break;
    case 'import-text': try { importAnwenden(JSON.parse($('#import-text').value)); } catch (e) { toast('Import fehlgeschlagen: ' + e.message); } break;
    case 'persist': navigator.storage && navigator.storage.persist ? navigator.storage.persist().then(ok => { toast(ok ? 'Dauerhafter Speicher gewährt' : 'Browser hat abgelehnt – regelmäßig exportieren'); route(); }) : toast('Nicht unterstützt'); break;
    case 'zs-zurueck': { const z = zwischenstaende()[Number(v)]; if (z && bestaetigt('Diesen Zwischenstand wiederherstellen? Der aktuelle Stand wird vorher ebenfalls als Zwischenstand gesichert.')) { let alt; try { alt = aufSchemaBringen(JSON.parse(z.daten)); } catch (e) { alt = null; } if (!alt) { toast('Dieser Zwischenstand passt nicht zu dieser App-Version.'); break; } zwischenstand('vor Wiederherstellung'); aendere('Zwischenstand wiederhergestellt', d => { Object.keys(d).forEach(k => delete d[k]); Object.assign(d, leer(), alt); }); } break; }
    case 'alles-loeschen': if (bestaetigt('Wirklich alle persönlichen Daten auf diesem Gerät löschen? Vorher wird ein Zwischenstand angelegt (unter „Zwischenstände“ wiederherstellbar, solange der Browser-Speicher nicht gelöscht wird).')) zwischenstand('vor Alles löschen'), aendere('Alle Daten gelöscht', d => { const n = leer(); Object.keys(d).forEach(k => delete d[k]); Object.assign(d, n); }); break;
  }
});
document.addEventListener('change', ev => {
  const el = ev.target;
  if (el.dataset && el.dataset.f) { filterZustand[el.dataset.f] = el.type === 'checkbox' ? el.checked : el.value; route(); }
  if (el.dataset && el.dataset.a === 'tage') aendere(null, d => { d.planung.tage = el.value; });
});
// Kochbuch-Suche: nur die Trefferliste neu zeichnen, damit Tastatur und Fokus bleiben
document.addEventListener('input', ev => { const el = ev.target; if (el.id === 'kb-suche') { filterZustand.suche = el.value; clearTimeout(el._t); el._t = setTimeout(() => { filterMerken(); const k = $('#kb-ergebnis'); if (k) k.innerHTML = kbErgebnisHtml(); const sm = $('.sammlungen'); if (sm) sm.hidden = !!filterZustand.suche; }, 200); } });
window.addEventListener('hashchange', () => { route(); if (!location.hash.startsWith('#/kochen') && wakeLock) { wakeLock.release(); wakeLock = null; } });
window.addEventListener('storage', e => { if (e.key === SPEICHER) { D = laden(); route(); } });
document.addEventListener('visibilitychange', async () => { if (document.visibilityState === 'visible' && location.hash.startsWith('#/kochen') && !wakeLock && 'wakeLock' in navigator) { try { wakeLock = await navigator.wakeLock.request('screen'); } catch (e) { /* */ } } });

/* ---------- App-Updates ----------
   Beim Öffnen und bei jeder Rückkehr in die App (mit Internet) wird nach einer veröffentlichten Version gesucht.
   Eine gefundene Version lädt im Hintergrund und wartet; gewechselt wird nur nach Tippen auf „Jetzt aktualisieren“
   (oder beim nächsten kompletten Neustart der App). Während des Kochens wird der Hinweis nicht gezeigt. */
const SW_OK = 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1');
const UP = { reg: null, wartend: null, neu: null, geprueft: null, fehler: false, sucht: false, wechsel: false };
let ungespeichert = false;
function buildText(b) { const m = String(b || '').match(/^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)$/); return m ? `${m[3]}.${m[2]}.${m[1]} ${m[4]}:${m[5]}` : String(b || '–'); }
function updateStatusText() {
  if (!SW_OK) return 'Automatische Updates und Offline-Nutzung sind in diesem Browser nicht verfügbar.';
  if (UP.wartend && !UP.still) return `Update verfügbar${UP.neu && UP.neu.version ? ': Version ' + esc(UP.neu.version) : ''}${UP.neu && UP.neu.build ? ' (' + esc(buildText(UP.neu.build)) + ')' : ''}. Deine Daten bleiben erhalten.`;
  if (!navigator.onLine) return 'Offline – du nutzt die installierte Version. Nach Updates wird gesucht, sobald wieder Internet da ist.';
  if (UP.sucht) return 'Suche nach Updates …';
  if (UP.fehler) return 'Update-Suche gerade nicht möglich – die installierte Version funktioniert weiter.';
  return UP.geprueft ? `Aktuell. Zuletzt geprüft ${UP.geprueft.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}.` : 'Noch nicht geprüft.';
}
function updateKnoepfe() { if (!SW_OK) return ''; return UP.wartend && !UP.still ? '<button class="haupt" data-a="update-jetzt">Jetzt aktualisieren</button>' : '<button data-a="update-suchen">Nach Updates suchen</button>'; }
function updateLeiste() {
  const el = $('#update'); if (!el) return;
  const seite = (location.hash.replace(/^#\/?/, '') || 'heute').split('/')[0];
  const zeigen = !!UP.wartend && !UP.still && seite !== 'kochen' && seite !== 'fertig' && !(D.training && D.training.aktiv);   // nie mitten im Kochen oder Training
  if (zeigen && el.hidden) el.innerHTML = '<span>Update verfügbar</span><button class="haupt" data-a="update-jetzt">Jetzt aktualisieren</button>';
  el.hidden = !zeigen;
  const st = $('#update-status'); if (st) st.innerHTML = updateStatusText();
  const kn = $('#update-knoepfe'); if (kn) kn.innerHTML = updateKnoepfe();
}
function wartendPruefen() {
  const w = UP.reg && UP.reg.waiting;
  if (!w || !navigator.serviceWorker.controller) return;
  if (w !== UP.wartend) {
    UP.wartend = w; UP.neu = null;
    // Läuft der Code dieser Version schon (Umstieg vom alten Verfahren), still aktivieren – kein Hinweis, kein Neuladen
    const ch = new MessageChannel(); ch.port1.onmessage = e => { UP.neu = e.data; if (e.data && e.data.build === APP_BUILD) { UP.still = true; w.postMessage({ typ: 'aktivieren' }); } updateLeiste(); };
    w.postMessage({ typ: 'version' }, [ch.port2]);
  }
  updateLeiste();
}
let letzteSuche = 0;
async function updateSuchen(manuell = false) {
  if (!UP.reg) return;
  if (!manuell && Date.now() - letzteSuche < 60000) return;
  if (!navigator.onLine) { updateLeiste(); if (manuell) toast('Offline – die installierte Version läuft weiter.'); return; }
  letzteSuche = Date.now(); UP.sucht = true; updateLeiste();
  try { await UP.reg.update(); UP.fehler = false; UP.geprueft = new Date(); } catch (e) { UP.fehler = true; }
  UP.sucht = false;
  // Eine gefundene Version lädt noch – „installed“ meldet sich über updatefound/statechange
  wartendPruefen(); updateLeiste();
  if (manuell && !UP.wartend && !UP.reg.installing) toast(UP.fehler ? 'Gerade keine Verbindung zum Update-Server.' : 'Du hast die aktuelle Version.');
}
function updateAnwenden() {
  if (!UP.wartend || UP.still) return;
  if (ungespeichert && !bestaetigt('Auf dieser Seite gibt es noch nicht gespeicherte Eingaben. Sie gehen beim Aktualisieren verloren.\n\nTrotzdem jetzt aktualisieren?')) return;
  UP.wechsel = true;
  UP.wartend.postMessage({ typ: 'aktivieren' });
  setTimeout(() => { if (UP.wechsel) location.reload(); }, 4000);   // falls controllerchange ausbleibt
}
// Nur möglich ohne Offline-Speicher (erster Besuch) während eine Veröffentlichung noch hochgeladen wird
if (K.version && K.version !== APP_BUILD) setTimeout(() => toast('App und Katalog stammen gerade aus verschiedenen Ständen (Update wird hochgeladen). Bitte in ein paar Minuten neu laden – deine Daten bleiben erhalten.'), 1500);
if (SW_OK) {
  const hatteSteuerung = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').then(reg => {
    UP.reg = reg; wartendPruefen();
    const beobachte = n => { if (n) n.addEventListener('statechange', () => { if (n.state === 'installed') wartendPruefen(); }); };
    beobachte(reg.installing); reg.addEventListener('updatefound', () => beobachte(reg.installing));
    updateSuchen();
  }).catch(e => console.warn('SW', e));
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (UP.wechsel) { UP.wechsel = false; location.reload(); return; }
    if (UP.still) { UP.still = false; UP.wartend = null; UP.neu = null; updateLeiste(); return; }
    // in einem anderen Tab aktualisiert: diese Seite läuft noch mit der alten Version
    if (hatteSteuerung) { UP.wartend = null; updateLeiste(); toast('Neue App-Version ist aktiv. Bitte neu laden, sobald es passt – deine Daten bleiben erhalten.'); }
  });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') updateSuchen(); });
  window.addEventListener('online', () => updateSuchen());
  window.addEventListener('offline', updateLeiste);
  setInterval(() => { if (document.visibilityState === 'visible') updateSuchen(); }, 30 * 60000);
}
// Ungespeicherte Eingaben merken (Formulare; Filter und Haken speichern sofort und zählen nicht)
document.addEventListener('input', ev => { const el = ev.target; if (el.closest && el.closest('#app') && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) && !(el.dataset && (el.dataset.f || el.dataset.a)) && el.type !== 'file') ungespeichert = true; });
if (migriert) { speichern(); setTimeout(() => toast(`Datenformat aktualisiert – deine Daten sind übernommen (Sicherung unter Mehr › Daten sichern › Zwischenstände).`), 300); }
if (ladeProblem) setTimeout(() => toast(ladeProblem), 500);
window.KS = { D: () => D, exportDaten, importiere, einkaufsPosten, bewerte, R, Z };
/* Privates Profil per Link-Fragment (#/profil-import/…), z. B. aus einem privaten QR-Code am Laptop: Der Teil nach „#“ wird nicht an den Server
   gesendet und sofort aus der Adresse entfernt. Danach erscheint die übliche Vorschau – übernommen wird erst nach „Ja“. */
function profilImportAusAdresse() {
  const h = location.hash; if (!h.startsWith('#/profil-import/')) return false; const code = h.slice('#/profil-import/'.length);
  try { history.replaceState(null, '', location.pathname + location.search + '#/mehr'); } catch (e) { location.hash = '#/mehr'; }
  (async () => { try { if (!('DecompressionStream' in window)) throw new Error('Dieser Browser kann den Code nicht entpacken (iPhone ab iOS 16.4)');
    const b = code.replace(/-/g, '+').replace(/_/g, '/'); const bin = Uint8Array.from(atob(b + '==='.slice((b.length + 3) % 4)), c => c.charCodeAt(0));
    const obj = JSON.parse(await new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text());
    if (!obj || obj.art !== 'kochschule-privat-import') throw new Error('kein Profil-Code'); route(); setTimeout(() => importAnwenden(obj), 200);
  } catch (e) { route(); setTimeout(() => toast('Profil-Code nicht lesbar: ' + e.message), 300); } })();
  return true;
}
window.addEventListener('hashchange', () => { if (location.hash.startsWith('#/profil-import/')) profilImportAusAdresse(); });
// 2.33: Home-Bildschirm-Apps, die noch mit der alten Startadresse (#/entdecken) installiert sind, starten jetzt auf „Heute“ –
// nur beim Kaltstart der installierten App (neue Sitzung), nicht beim Neuladen mitten in der Nutzung.
try { const standalone = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  if (standalone && !sessionStorage.getItem('fitomat-start') && (location.hash === '#/entdecken' || location.hash === '')) history.replaceState(null, '', location.pathname + location.search + '#/heute');
  sessionStorage.setItem('fitomat-start', '1'); } catch (e) { /* privates Fenster */ }
try { if (typeof kraftMigration === 'function') kraftMigration(); } catch (e) { console.error('kraftMigration', e); }
try { if (typeof slotMigration === 'function') slotMigration(); } catch (e) { console.error('slotMigration', e); }
try { geraeteMigration2421(); } catch (e) { console.error('geraeteMigration2421', e); }
if (!profilImportAusAdresse()) route();
// Sobald persönliche Daten vorhanden sind, einmalig dauerhaften Speicher anfragen (der Browser entscheidet; kein Versprechen)
try { if (!istNeu && navigator.storage && navigator.storage.persisted && navigator.storage.persist) navigator.storage.persisted().then(p => { if (!p) navigator.storage.persist().catch(() => {}); }).catch(() => {}); } catch (e) { /* */ }
requestAnimationFrame(() => setTimeout(logoIntro, 60));
