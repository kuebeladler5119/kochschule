/* Fitomat-Build 202612051447 */
/* Fitomat – Trainingsprotokoll (eigenständig, lokal, ohne Gewichtsautomatik).
   Daten in D.training: uebungen (eigene), routinen, einheiten, aktiv, koerpergewicht.
   Übungsbibliothek aus dem Katalog (K.uebungen), sobald vorhanden. */

function trDaten() {
  if (!D.training) D.training = { uebungen: [], routinen: [], einheiten: [], aktiv: null, koerpergewicht: [] };
  const t = D.training; if (!t.plaene) t.plaene = []; if (!t.einstellungen) t.einstellungen = { auto_pause: true, ton: true };
  // Einmalig (2.27): ältere einseitige Sätze ohne getrennte Seiten kennzeichnen – keine Seite wird nachträglich „bestätigt“
  if (!t.seiten_v) { arr(t.einheiten).forEach(e => arr(e.uebungen).forEach(u => { if (u.je_seite) arr(u.saetze).forEach(s => { if (s.erledigt && !s.seiten && s.art === 'arbeit') s.seiten_gemeinsam = true; }); })); t.seiten_v = 1; }
  // Einmalig (2.28): „je Seite“, das nur aus einem Alias-Namen stammte (z. B. Körpergewichts-Kniebeuge wegen „Chair Pistol Squat“), in Routinen
  // und noch nicht begonnenen Übungen der laufenden Einheit zurücknehmen. Abgeschlossene Einheiten bleiben unverändert.
  if (t.seiten_v < 2 && (K.uebungen || []).length) { const alt = u => /einarmig|einbeinig|einseitig|ausfallschritt|step-up|pistol|seitstütz|kickback|konzentrationscurl|split squat/i.test(String(u.name) + ' ' + arr(u.alias).join(' '));
    const falsch = x => { const u = (K.uebungen || []).find(y => y.id === x.uebung); return u && x.je_seite && alt(u) && !istEinseitig(u, x.variante); }; const geaendert = new Set();
    arr(t.routinen).forEach(r => arr(r.uebungen).forEach(x => { if (falsch(x)) { delete x.je_seite; geaendert.add(ueb(x.uebung).name); } }));
    const akt = t.aktiv && arr(t.einheiten).find(e => e.id === t.aktiv); if (akt) arr(akt.uebungen).forEach(x => { if (falsch(x) && !arr(x.saetze).some(s => s.erledigt)) { delete x.je_seite; geaendert.add(ueb(x.uebung).name); } });
    if (geaendert.size) t.hinweis_seitenlogik = [...geaendert]; t.seiten_v = 2; }
  // 2.47: aktiver Trainingsblock – Wochentage und Übungen der laufenden Woche (block.js)
  if (typeof blSync === 'function') blSync(t);
  return t;
}
/* ---------- Pläne: mehrere Einheiten (Routinen), optional mit Wochentag, oder flexibel „nächste Einheit“ ---------- */
const WOCHENTAGE = [['mo', 'Mo'], ['di', 'Di'], ['mi', 'Mi'], ['do', 'Do'], ['fr', 'Fr'], ['sa', 'Sa'], ['so', 'So']];
const heuteTag = () => ['so', 'mo', 'di', 'mi', 'do', 'fr', 'sa'][new Date().getDay()];
const PLAN_ART = { historisch: 'historische Vorlage (privat importiert)', eigen: 'eigener Plan', beispiel: 'allgemeines Beispiel' };
/* 2.38: Anzeigename eines Plans. Eigene Namen bleiben; bei importierten historischen Vorlagen ohne sprechenden Namen
   wird er aus den Einheiten abgeleitet (z. B. „Push/Pull – 5 Tage“). Nur Anzeige – gespeichert bleibt der Originalname. */
const PLAN_TYPEN = [['Push', /\bpush\b/i], ['Pull', /\bpull\b/i], ['Beine', /\bbeine?\b|\blegs?\b/i], ['Oberkörper', /oberk(ö|oe)rper|\bupper\b/i], ['Unterkörper', /unterk(ö|oe)rper|\blower\b/i], ['Ganzkörper', /ganzk(ö|oe)rper|full ?body/i]];
function trPlanTitel(p, t) {
  const basis = String(p.name || '').replace(/\s*[–-]\s*historische Vorlage\s*$/i, '').trim();
  if (p.art !== 'historisch' && basis === p.name) return p.name;
  const namen = arr(p.einheiten).map(pe => (arr(t && t.routinen).find(r => r.id === pe.routine) || {}).name || '');
  const typen = PLAN_TYPEN.filter(([, re]) => namen.some(n => re.test(n))).map(([n]) => n); const n = arr(p.einheiten).length;
  return typen.length && n ? `${typen.join('/')} – ${n} ${n === 1 ? 'Tag' : 'Tage'}` : (basis || p.name);
}
function planNaechste(p) {
  // Nächste Einheit = die nach der zuletzt abgeschlossenen aus diesem Plan; verpasste Einheiten gelten nicht als erledigt
  const t = trDaten(); const n = p.einheiten.length; if (!n) return null;
  const letzte = t.einheiten.filter(e => e.ende && e.plan === p.id && e.plan_eintrag != null).sort((a, b) => b.start.localeCompare(a.start))[0];
  return letzte ? (letzte.plan_eintrag + 1) % n : 0;
}
function aufwaermText(x) { return arr(x.aufwaerm_schema).map(w => `${w.pct} % × ${w.wdh}`).join(' · '); }
function alleUebungen() { const t = trDaten(); return [...(K.uebungen || []).map(u => Object.assign({ quelle: 'bibliothek' }, u)), ...t.uebungen.map(u => Object.assign({ quelle: 'eigen' }, u))]; }
// 2.43: Index statt Kopie der ganzen Liste je Aufruf (Planvorschläge rufen ueb() zehntausendfach); Bibliothek hat wie bisher Vorrang vor eigenen Übungen
let uebIdx = null, uebIdxQuelle = null;
function ueb(id) { const L = K.uebungen || []; if (uebIdxQuelle !== L) { uebIdx = new Map(); L.forEach(u => { if (!uebIdx.has(u.id)) uebIdx.set(u.id, u); }); uebIdxQuelle = L; }
  const b = uebIdx.get(id); if (b) return Object.assign({ quelle: 'bibliothek' }, b); const e = trDaten().uebungen.find(u => u.id === id); return e ? Object.assign({ quelle: 'eigen' }, e) : { id, name: 'Unbekannte Übung' }; }
const RIR_TEXT = 'RIR = „Wiederholungen in Reserve“: wie viele saubere Wiederholungen du am Ende des Satzes noch geschafft hättest (0 = keine mehr, 2 = noch zwei). Optional – eine grobe Selbsteinschätzung reicht.';
const kgText = v => v == null || v === '' ? '–' : zahlDE(Number(v), 2) + ' kg';

/* Letzte Leistung je Übung (aus abgeschlossenen Einheiten) */
// Gerätevarianten (z. B. anderer Kabelturm) werden getrennt geführt – ihre Gewichte sind nicht vergleichbar
function letzteLeistung(uebungId, ausser, variante) {
  const passt = u => u.uebung === uebungId && (u.variante || '') === (variante || '');
  const e = trDaten().einheiten.filter(x => x.ende && x.id !== ausser && x.uebungen.some(passt)).sort((a, b) => b.start.localeCompare(a.start))[0];
  if (!e) return null; const u = e.uebungen.find(passt);
  return { datum: tagVon(e.start), saetze: u.saetze.filter(s => s.art === 'arbeit' && s.erledigt && !s.nur_seite) };
}
const satzTeil = (w, kg) => `${w || '?'} × ${kgText(kg)}`;
// Kurzform einer Einheit: „3 × 10 × 50 kg“ bei gleichen Sätzen, sonst „10×50, 9×50 kg“
function leistungKurz(l) { const z = l.filter(s => s.sek == null || s.sek === ''); if (!z.length) return l.map(s => sekTeil(s)).join(', ');
  const gleich = z.every(s => String(s.wdh) === String(z[0].wdh) && String(s.kg) === String(z[0].kg)); return gleich ? `${z.length} × ${z[0].wdh || '?'} × ${kgText(z[0].kg)}` : z.map(s => `${s.wdh || '?'}×${s.kg !== '' && s.kg != null ? zahlDE(Number(s.kg), 2) : '–'}`).join(', ') + ' kg'; }
// Zeitübungen: Haltezeit in Sekunden (s.sek), Zusatzgewicht optional
const sekTeil = s => `${s.sek} s${s.kg !== '' && s.kg != null && Number(s.kg) ? ' + ' + kgText(s.kg) : ''}`;
// Einseitige Übungen: beide Seiten bilden EINEN Satz; s.kg/s.wdh enthalten die schwächere Seite (Grundlage für Vorschläge)
/* Satzmethoden (optional, Grundlagen in „60 Training/Satzmethoden – Dropsätze und Teilwiederholungen“). Ein Dropsatz zählt als EIN Satz. */
const METHODEN = [['', 'normal'], ['drop', 'Dropsatz'], ['voll_plus_teil', 'volle Wdh. + Teilwdh. (gedehnt)'], ['lang_teil', 'nur Teilwdh. in gedehnter Position']];
const methodeZusatz = s => s.methode === 'drop' ? ' + Drop ' + arr(s.stufen).filter(x => x && (x.kg !== '' || x.wdh !== '')).map(x => `${x.wdh || '?'} × ${kgText(x.kg)}`).join(', ')
  : s.methode === 'voll_plus_teil' ? ` + ${s.teil_wdh || '?'} Teilwdh. gedehnt` : s.methode === 'lang_teil' ? ' (nur Teilwdh., gedehnt)' : '';
const satzText = s => satzTextBasis(s) + methodeZusatz(s);
/* ---------- Einseitige Übungen (links/rechts) ----------
   s.seiten = { l: { kg, wdh | sek, rir }, r: {…}, gleich?: true } – beide Seiten bilden EINEN Satz.
   s.kg / s.wdh / s.sek / s.rir = schwächere Seite (Grundlage für Vergleich und Vorschläge).
   s.nur_seite = 'l' | 'r': nur eine Seite absolviert → zählt im Wochenvolumen als ½ Satz und nicht für Vorschläge.
   s.seiten_gemeinsam: ältere Eingabe ohne getrennte Seiten – es wird nichts über die einzelnen Seiten behauptet. */
const SEITE_NAME = { l: 'links', r: 'rechts' }; const SEITE_K = { l: 'L', r: 'R' };
const seitenFolge = u => u && u.seite_start === 'r' ? ['r', 'l'] : ['l', 'r'];
const seitWert = v => v !== '' && v != null && !(typeof v === 'number' && isNaN(v));
const satzZaehlt = s => s.nur_seite ? 0.5 : 1;
function seitenLeer() { return { l: { kg: '', wdh: '', rir: '' }, r: { kg: '', wdh: '', rir: '' } }; }
// Zusammenfassung aus den Seiten bilden; false, wenn keine Seite einen Wert hat
function seitenZusammen(s, zeit) {
  const sd = s.seiten; if (!sd) return false; const k = zeit ? 'sek' : 'wdh';
  ['l', 'r'].forEach(x => { sd[x] = sd[x] || { kg: '', [k]: '', rir: '' }; if (zeit && sd[x].wdh != null && sd[x].sek == null) { sd[x].sek = sd[x].wdh; delete sd[x].wdh; } });
  const da = ['l', 'r'].filter(x => seitWert(sd[x][k]));
  if (!da.length) return false;
  let w; if (da.length === 1) { w = da[0]; s.nur_seite = w; } else { delete s.nur_seite; const a = Number(sd.l[k]), b = Number(sd.r[k]); w = a < b ? 'l' : b < a ? 'r' : (Number(sd.l.kg) || 0) <= (Number(sd.r.kg) || 0) ? 'l' : 'r'; }
  s.kg = seitWert(sd[w].kg) ? Number(sd[w].kg) : ''; s[k] = Number(sd[w][k]); if (zeit) s.wdh = ''; else delete s.sek;
  const rirs = da.map(x => sd[x].rir).filter(seitWert); s.rir = seitWert(sd[w].rir) ? sd[w].rir : (rirs[0] ?? '');
  delete s.seiten_gemeinsam; return true;
}
function seiteTeil(x, zeit) { if (!x) return '–'; const z = zeit ? (seitWert(x.sek) ? x.sek + ' s' : '?') + (Number(x.kg) ? ' + ' + kgText(x.kg) : '') : satzTeil(x.wdh, x.kg); return z + (seitWert(x.rir) ? ' (RIR ' + x.rir + ')' : ''); }
function seitenText(s) {
  const sd = s.seiten; const zeit = s.sek != null && s.sek !== '' || (sd && sd.l && sd.l.sek != null);
  if (s.nur_seite) return `nur ${SEITE_NAME[s.nur_seite]}: ${seiteTeil(sd[s.nur_seite], zeit)}`;
  if (sd.gleich) return `${seiteTeil(sd.l, zeit)} je Seite (L = R)`;
  return `L ${seiteTeil(sd.l, zeit)} / R ${seiteTeil(sd.r, zeit)}`;
}
const satzTextBasis = s => s.seiten && s.seiten.l ? seitenText(s) : (s.sek != null && s.sek !== '' ? sekTeil(s) : satzTeil(s.wdh, s.kg)) + (s.rir !== '' && s.rir != null ? ' · RIR ' + s.rir + (s.rir_bestaetigt === false ? '?' : '') : '') + (s.seiten_gemeinsam ? ' je Seite (gemeinsam erfasst)' : '');

/* ---------- Muskelgruppen, Gewichtsangabe, Auswahl ---------- */
const MUSKEL_GRUPPEN = [['brust', 'Brust', ['brust']], ['ruecken', 'Rücken', ['latissimus', 'oberer_ruecken', 'rueckenstrecker']], ['schultern', 'Schultern', ['vordere_schulter', 'seitliche_schulter', 'hintere_schulter']], ['arme', 'Arme', ['bizeps', 'trizeps']], ['beine', 'Beine', ['quadrizeps', 'beinbeuger', 'waden']], ['gesaess', 'Gesäß', ['gesaess']], ['rumpf', 'Rumpf', ['rumpf']]];
function uebGruppen(u) { const m = [...arr(u.muskeln_haupt)]; return MUSKEL_GRUPPEN.filter(([, , l]) => l.some(x => m.includes(x))).map(g => g[0]); }
/* Was die kg-Zahl bedeutet – verhindert Verwechslung von Gesamtgewicht, Gewicht je Hantel und Geräteanzeige */
function gewichtArt(u) { if (u.gewicht_bezug === 'je_seite') return 'kg je Hantel bzw. je Seite'; if (u.gewicht_bezug === 'gesamt') return 'kg gesamt'; const g = arr(u.geraet).map(String); if (g.includes('langhantel')) return 'kg gesamt (mit Stange)'; if (g.includes('kurzhantel')) return 'kg je Hantel'; if (g.includes('maschine') || g.includes('kabel')) return 'kg laut Gerät'; if (g.includes('koerpergewicht') || g.includes('klimmzugstange')) return 'Zusatz-kg'; return 'kg'; }
let trWahl = { q: '', gruppe: '' };
function uebungsWahlListe(ziel) {
  const q = trWahl.q.trim().toLowerCase();
  const l = alleUebungen().filter(u => (!trWahl.gruppe || uebGruppen(u).includes(trWahl.gruppe)) && (!q || (u.name + ' ' + arr(u.alias).join(' ')).toLowerCase().includes(q)));
  return l.length ? `<ul class="eintraege">${l.slice(0, 40).map(u => `<li><span><b>${esc(u.name)}</b><br><span class="leise klein">${esc(uebGruppen(u).map(g => MUSKEL_GRUPPEN.find(x => x[0] === g)[1]).join(', ') || (u.quelle === 'eigen' ? 'eigene Übung' : ''))}${arr(u.geraet).length ? ' · ' + esc(geraetText(u)) : ''}</span></span><span><button class="klein" data-a="tr-wahl" data-v="${esc(u.id)}" data-ziel="${ziel}">${ico('plus', 'klein')} hinzufügen</button></span></li>`).join('')}</ul>` : '<p class="leise klein">Keine passende Übung. <a href="#/training/uebungen">Eigene Übung anlegen</a></p>';
}
function uebungsWahlHtml(ziel) {
  return `<details class="karte tr-wahl"${trWahl.offen === ziel ? ' open' : ''}><summary data-tr-wahl-auf="${ziel}"><b>${ico('plus', 'klein')} Übung hinzufügen</b></summary>
    <label class="feld"><span>Suchen</span><input data-tr-wahl-q="${ziel}" value="${esc(trWahl.q)}" placeholder="z. B. Rudern, Kniebeuge" autocomplete="off"></label>
    <div class="filterleiste" role="group" aria-label="Muskelgruppe"><button class="filterchip" data-a="tr-wahl-gruppe" data-v="" aria-pressed="${!trWahl.gruppe}">Alle</button>${MUSKEL_GRUPPEN.map(([k, n]) => `<button class="filterchip" data-a="tr-wahl-gruppe" data-v="${k}" aria-pressed="${trWahl.gruppe === k}">${n}</button>`).join('')}</div>
    <div id="tr-wahl-liste">${uebungsWahlListe(ziel)}</div></details>`;
}
/* Beispielroutinen: allgemeine, bearbeitbare Beispiele – kein persönlicher Trainingsplan */
const BEISPIEL_ROUTINEN = [
  ['Beispiel: Ganzkörper A', ['ueb-kniebeuge-langhantel', 'ueb-bankdruecken-langhantel', 'ueb-rudern-vorgebeugt-langhantel', 'ueb-plank']],
  ['Beispiel: Ganzkörper B', ['ueb-rumaenisches-kreuzheben', 'ueb-ueberkopfdruecken-stehend', 'ueb-latzug', 'ueb-ausfallschritt']],
  ['Beispiel: Zuhause mit Kurzhanteln', ['ueb-goblet-squat', 'ueb-kurzhantel-bankdruecken', 'ueb-kurzhantel-rudern-einarmig', 'ueb-liegestuetz', 'ueb-plank']]
];
/* Verlauf als kleine Linie: schwerster Arbeitssatz je Einheit */
function verlaufSvg(punkte) {
  if (punkte.length < 2) return '';
  const w = 300, h = 90, p = 8; const ys = punkte.map(x => x.kg); const min = Math.min(...ys), max = Math.max(...ys); const sp = max - min || 1;
  const xy = punkte.map((x, i) => [p + i * (w - 2 * p) / (punkte.length - 1), h - p - (x.kg - min) / sp * (h - 2 * p)]);
  return `<svg class="verlauf" viewBox="0 0 ${w} ${h}" role="img" aria-label="Verlauf schwerster Satz von ${zahlDE(punkte[0].kg, 1)} bis ${zahlDE(punkte[punkte.length - 1].kg, 1)} kg"><polyline points="${xy.map(a => a.join(',')).join(' ')}" fill="none" stroke="var(--akzent)" stroke-width="2.5" stroke-linejoin="round"/>${xy.map(a => `<circle cx="${a[0]}" cy="${a[1]}" r="3.5" fill="var(--akzent)"/>`).join('')}<text x="${p}" y="12" font-size="10" fill="var(--leise)">${zahlDE(max, 1)} kg</text><text x="${p}" y="${h - 1}" font-size="10" fill="var(--leise)">${zahlDE(min, 1)} kg</text></svg>`;
}

/* ---------- Übersicht ---------- */
function vTraining(teil, id) {
  const t = trDaten();
  if (teil === 'einheit') return trEinheitHtml();
  if (teil === 'start') return trStartHtml(id);
  if (teil === 'fuehrung') return trFuehrungHtml();
  if (teil === 'zusammenfassung') return trZusammenfassungHtml(id);
  if (teil === 'routine') return trRoutineHtml(id);
  if (teil === 'uebung') return trUebungHtml(id);
  if (teil === 'uebungen') return trUebungenHtml();
  if (teil === 'gewicht') return trGewichtHtml();
  if (teil === 'plan') return trPlanHtml(id);
  if (teil === 'einrichtung') return trEinrichtungHtml();
  if (teil === 'plaene') return trPlaeneHtml();
  if (teil === 'verlauf') return trVerlaufHtml();
  if (teil === 'cardio') return trCardioHtml();
  const akt = t.aktiv && t.einheiten.find(e => e.id === t.aktiv);
  const fertig = t.einheiten.filter(e => e.ende).sort((a, b) => b.start.localeCompare(a.start)).slice(0, 8);
  const kg = [...t.koerpergewicht].sort((a, b) => b.datum.localeCompare(a.datum))[0];
  const ap = t.plaene.find(p => p.aktiv) || null;
  const rn = rid => (t.routinen.find(r => r.id === rid) || { name: 'Einheit fehlt' }).name;
  const naechste = ap ? planNaechste(ap) : null; const heutig = ap ? ap.einheiten.findIndex(x => x.tag === heuteTag()) : -1;
  const startKnopf = (i, haupt) => { const pe = ap.einheiten[i]; return `<button class="${haupt ? 'haupt' : ''}" data-a="tr-start" data-v="${esc(pe.routine)}" data-plan="${esc(ap.id)}" data-pe="${i}" ${akt ? 'disabled' : ''} aria-label="${esc(rn(pe.routine))} starten">${haupt ? 'Training starten' : '▶'}</button>`; };
  // 2.28: eine Hauptkarte „Heute“ mit der einen wichtigsten Aktion; Plan als ruhige Liste; keine doppelten Start-Listen
  const fokus = !akt && ap ? (heutig >= 0 ? heutig : naechste) : null; const fr = fokus != null ? t.routinen.find(r => r.id === ap.einheiten[fokus].routine) : null;
  const letzteVon = rid => t.einheiten.filter(e => e.ende && e.routine === rid).sort((a, b) => b.start.localeCompare(a.start))[0];
  const heuteKarte = akt ? (() => { const ar = akt.uebungen.flatMap(u => u.saetze.filter(s => s.art === 'arbeit')); return `<section class="tr-heute tr-laeuft"><div><p class="leise klein" style="margin:0">Läuft seit ${esc(new Date(akt.start).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }))} · ${ar.filter(s => s.erledigt).length}/${ar.length} Sätze</p><p class="titel">${esc(akt.name)}</p></div><a class="knopf haupt" href="#/training/${akt.fuehrung ? 'fuehrung' : 'einheit'}">Fortsetzen</a></section>`; })()
    : fr ? `<section class="tr-heute"><p class="leise klein" style="margin:0">${fokus === heutig ? 'Heute laut Plan' : 'Als Nächstes im Plan'}</p><p class="titel">${esc(fr.name)}</p><p class="meta">${fr.uebungen.length} Übungen · ${esc(routineDauerText(fr))}${(() => { const l = letzteVon(fr.id); return l ? ' · zuletzt ' + esc(datumDE(tagVon(l.start))) : ''; })()}</p><div class="knopfreihe">${startKnopf(fokus, true)}<a class="knopf" href="#/training/routine/${esc(fr.id)}">Übungen</a></div></section>`
    : `<section class="tr-heute"><p class="titel">${ap ? 'Plan ohne Einheiten' : 'Noch kein Plan aktiv'}</p><p class="meta">Ein Plan fasst deine Einheiten zusammen – mit Wochentagen oder flexibel in Reihenfolge.</p><div class="knopfreihe"><a class="knopf haupt" href="#/training/plaene">Plan übernehmen oder anlegen</a><button data-a="tr-start" data-v="">Freie Einheit</button></div></section>`;
  const inPlan = new Set(ap ? ap.einheiten.map(pe => pe.routine) : []); const andere = t.routinen.filter(r => !inPlan.has(r.id) && !(r.block_plan && ap && ap.block)); const weitere = t.plaene.filter(p => !p.aktiv && !p.archiviert);
  const planArt = p => p.art === 'historisch' ? 'Original (historische Vorlage)' : /variante/i.test(p.name) ? 'Variante' : (PLAN_ART[p.art] || '');
  const planTitel = p => trPlanTitel(p, t);
  return `<div class="seitenkopf"><h1>Training</h1></div>
  ${t.hinweis_seitenlogik ? `<div class="hinweis klein"><b>Seitenlogik korrigiert:</b> ${esc(t.hinweis_seitenlogik.join(', '))} werden in deinen Routinen wieder beidseitig erfasst (das „je Seite“ stammte aus dem Namen einer einseitigen Variante). Bereits gespeicherte Einheiten sind unverändert. <button class="klein still" data-a="tr-hinweis-ok">Verstanden</button></div>` : ''}
  ${heuteKarte}
  ${typeof blKopfHtml === 'function' ? blKopfHtml(ap) : ''}
  ${trWochenKachelnHtml(t, kg)}
  ${wochenVolumenKarteHtml()}
  ${ap ? `<div class="abschnitt-kopf"><h2 title="${esc(ap.name)}">${esc(planTitel(ap))}</h2><a href="#/training/plan/${esc(ap.id)}">Bearbeiten</a></div><p class="leise klein" style="margin:0 0 6px">${esc(planArt(ap))} · aktiv</p>
    <ul class="plan-zeilen">${ap.einheiten.map((pe, i) => { const r = t.routinen.find(x => x.id === pe.routine); return `<li><span class="tag ${pe.tag && pe.tag === heuteTag() ? 'heute' : ''}">${pe.tag ? esc((WOCHENTAGE.find(w => w[0] === pe.tag) || [])[1] || '') : i + 1}</span><a href="#/training/routine/${esc(pe.routine)}" title="${esc(rn(pe.routine))}">${esc(pe.tag ? routineKurz(rn(pe.routine)) : rn(pe.routine))}<span class="unter">${r ? `${r.uebungen.length} Übungen · ${esc(routineDauerText(r).replace(/\s*\(\+[^)]*\)/, ''))}` : ''}</span></a>${startKnopf(i, false)}</li>`; }).join('')}</ul>
    <p class="leise klein">Verpasst? Einfach die passende als Nächstes starten.</p>` : ''}
  ${weitere.length ? `<div class="abschnitt-kopf"><h2>Weitere Pläne</h2><a href="#/training/plaene">Alle Pläne</a></div><ul class="eintraege">${weitere.map(p => `<li><span><a href="#/training/plan/${esc(p.id)}"><b>${esc(planTitel(p))}</b></a><br><span class="leise klein">${esc(planArt(p))} · ${p.einheiten.length} Einheiten</span></span><span><button class="klein" data-a="tr-plan-aktiv" data-v="${esc(p.id)}">Aktivieren</button></span></li>`).join('')}</ul>` : ''}
  ${andere.length ? `<details class="karte"><summary><b>Weitere Routinen (${andere.length})</b></summary><ul class="eintraege">${andere.map(r => `<li><span><a href="#/training/routine/${esc(r.id)}"><b>${esc(r.name)}</b></a><br><span class="leise klein">${r.uebungen.length} Übungen · ${esc(routineDauerText(r))}</span></span><span><button class="klein" data-a="tr-start" data-v="${esc(r.id)}" ${akt ? 'disabled' : ''} aria-label="${esc(r.name)} starten">▶</button></span></li>`).join('')}</ul></details>` : ''}
  <div class="knopfreihe"><button data-a="tr-routine-neu">${ico('plus', 'klein')} Neue Routine</button><button class="still" data-a="tr-start" data-v="" ${akt ? 'disabled' : ''}>Freie Einheit</button>${!t.routinen.length && (K.uebungen || []).length ? `<button class="still" data-a="tr-beispiele">Beispielroutinen</button>` : ''}</div>
  <div class="abschnitt-kopf"><h2>Letzte Einheiten</h2><a href="#/training/verlauf">Verlauf</a></div>
  ${fertig.length ? `<ul class="eintraege">${fertig.slice(0, 5).map(e => { const n = e.uebungen.reduce((s, u) => s + u.saetze.filter(x => x.art === 'arbeit' && x.erledigt).length, 0); const beschw = e.uebungen.filter(u => u.beschwerde).length;
    return `<li><span><a href="#/training/zusammenfassung/${esc(e.id)}"><b>${esc(e.name)}</b></a><br><span class="leise klein">${esc(datumDE(tagVon(e.start)))} · ${n} Arbeitssätze · ${Math.round((new Date(e.ende) - new Date(e.start)) / 60000)} Min.${beschw ? ` · <span class="chip warn">Beschwerden notiert</span>` : ''}</span></span></li>`; }).join('')}</ul>` : '<p class="leise">Noch keine abgeschlossene Einheit.</p>'}
  <p class="klein">Körpergewicht: ${kg ? `${esc(zahlDE(kg.kg, 1))} kg (${esc(datumDE(kg.datum))})` : 'noch nicht erfasst'} · <a href="#/training/gewicht" title="getrennt von Trainingsgewichten gespeichert">eintragen</a></p>
  <details class="karte klein"><summary><b>Einstellungen: Pausentimer und Vorschläge</b></summary>
    <label><input type="checkbox" data-tr-einst="auto_pause" ${t.einstellungen.auto_pause !== false ? 'checked' : ''}> Tabellenansicht: Pause nach jedem abgeschlossenen Arbeitssatz automatisch starten</label>
    <label><input type="checkbox" data-tr-einst="auto_weiter" ${t.einstellungen.auto_weiter !== false ? 'checked' : ''}> Geführt: nach Ablauf der Pause automatisch zur Ansicht des nächsten Satzes wechseln (sonst mit Bestätigung)</label>
    <label><input type="checkbox" data-tr-einst="vorschlag_vorausfuellen" ${t.einstellungen.vorschlag_vorausfuellen ? 'checked' : ''}> Geführt: Gewichtsvorschläge (Steigern/Senken) automatisch als Sollwert vorausfüllen – die tatsächliche Leistung bestätigst du weiterhin selbst</label>
    <label><input type="checkbox" data-tr-einst="ton" ${t.einstellungen.ton !== false ? 'checked' : ''}> Ton/Vibration am Ende (wenn das Gerät es unterstützt)</label>
    <p class="leise klein">Die Restzeit wird aus dem Startzeitpunkt berechnet und stimmt auch nach einem App-Wechsel. Ein Signal bei geschlossener oder im Hintergrund laufender App ist auf dem iPhone nicht zuverlässig – beim Zurückkehren steht die Pause richtig da. Gewichtsvorschläge entstehen nur aus deinen eigenen bestätigten Sätzen an derselben Übung und Variante; historische Referenzgewichte sind nur Startwerte.</p>
    <p class="klein"><a href="#/training/einrichtung">Einrichtung und Planvorschläge</a> · <a href="#/training/cardio">Cardio</a></p></details>`;
}

/* Wochenüberblick als Kacheln: nur abgeschlossene Einheiten und bestätigte Arbeitssätze zählen (keine offenen/übersprungenen) */
function trWochenKachelnHtml(t, kg) {
  const h = heute(); const wt = (new Date(h + 'T12:00:00').getDay() + 6) % 7; const mo = plusTage(h, -wt); const tage = [...Array(7)].map((_, i) => plusTage(mo, i));
  const woche = t.einheiten.filter(e => e.ende && tagVon(e.start) >= mo && tagVon(e.start) <= h);
  const saetze = woche.reduce((s, e) => s + e.uebungen.reduce((a, u) => a + u.saetze.filter(x => x.art === 'arbeit' && x.erledigt).length, 0), 0);
  const letzte = t.einheiten.filter(e => e.ende).sort((a, b) => b.start.localeCompare(a.start))[0];
  const kgs = [...t.koerpergewicht].sort((a, b) => a.datum.localeCompare(b.datum)).slice(-8);
  const spark = kgs.length >= 2 ? (() => { const v = kgs.map(x => Number(x.kg)); const mi = Math.min(...v), ma = Math.max(...v), sp = ma - mi || 1; return `<svg class="spark" viewBox="0 0 100 28" preserveAspectRatio="none" aria-hidden="true"><polyline fill="none" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke" points="${v.map((x, i) => `${(i / (v.length - 1) * 100).toFixed(1)},${(26 - (x - mi) / sp * 24).toFixed(1)}`).join(' ')}"/></svg>`; })() : '';
  return `<div class="kacheln" aria-label="Diese Woche">
    <div class="kachel"><span class="k-name">Diese Woche</span><span class="k-wert">${woche.length} <small>Einheit${woche.length === 1 ? '' : 'en'}</small></span>
      <span class="wochenpunkte" aria-hidden="true">${tage.map(d => `<i class="${woche.some(e => tagVon(e.start) === d) ? 'an' : ''}${d === h ? ' heute' : ''}"></i>`).join('')}</span><span class="wochentage" aria-hidden="true">${['M', 'D', 'M', 'D', 'F', 'S', 'S'].map(x => `<span>${x}</span>`).join('')}</span></div>
    <div class="kachel"><span class="k-name">Arbeitssätze</span><span class="k-wert">${saetze}</span><span class="k-unter">bestätigt seit Montag</span></div>
    <a class="kachel" href="${letzte ? '#/training/zusammenfassung/' + esc(letzte.id) : '#/training'}"><span class="k-name">Zuletzt</span><span class="k-wert" style="font-size:1.15rem">${letzte ? esc(letzte.name) : '–'}</span><span class="k-unter">${letzte ? esc(datumDE(tagVon(letzte.start))) : 'noch keine Einheit'}</span></a>
    <a class="kachel" href="#/training/gewicht"><span class="k-name">Körpergewicht</span><span class="k-wert">${kg ? esc(zahlDE(kg.kg, 1)) + ' <small>kg</small>' : '–'}</span>${spark ? `<span class="k-unter spark-wrap">${spark}</span>` : `<span class="k-unter">${kg ? esc(datumDE(kg.datum)) : 'noch nicht erfasst'}</span>`}</a></div>`;
}
/* ---------- Routine bearbeiten ---------- */
function trRoutineHtml(id) {
  const r = trDaten().routinen.find(x => x.id === id); if (!r) return '<p class="leer">Routine nicht gefunden.</p>';
  const opt = alleUebungen().map(u => `<option value="${esc(u.id)}">${esc(u.name)}${u.quelle === 'eigen' ? ' (eigene)' : ''}</option>`).join('');
  return `<p class="klein"><a class="knopf still klein" href="#/training">${ico('zurueck', 'klein')} Training</a></p>
  <label class="feld"><span>Name der Routine</span><input data-tr-routine-name="${esc(r.id)}" value="${esc(r.name)}"></label>
  <div id="tr-r-probleme" aria-live="polite">${(() => { const p = routineProbleme(r); return p.length ? `<div class="hinweis warn klein"><b>Gespeicherte Routine ist unvollständig</b> – so lässt sie sich nicht starten:<ul>${p.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>` : ''; })()}</div>
  <p class="leise klein">Pflicht: Arbeitssätze und ${'Wdh. bzw. Sek.'} von/bis. Änderungen werden sofort gespeichert – ungültige Eingaben nicht, das steht dann direkt am Feld.</p>
  ${r.beispiel ? '<p class="hinweis klein">Allgemeines Beispiel, kein persönlicher Trainingsplan. 3 Sätze à 8–12 Wiederholungen entsprechen der allgemeinen Empfehlung für Einsteiger (ACSM); Übungen, Sätze und Pausen bitte an Erfahrung, Geräte und Beschwerden anpassen.</p>' : ''}
  ${r.historisch ? '<p class="hinweis klein"><b>Historische Vorlage:</b> unverändert aus deinen früheren Angaben übernommen. Referenzgewichte sind alte Geräteangaben, keine aktuell geschafften Leistungen. Für Änderungen am besten den Plan als eigene Variante kopieren – die Vorlage bleibt dann erhalten.</p>' : ''}
  <ol class="tr-liste">${r.uebungen.map((x, i) => `<li class="karte"><div class="zeile" style="justify-content:space-between"><b><a href="#/training/uebung/${esc(x.uebung)}">${esc(ueb(x.uebung).name)}</a>${x.variante ? ` <span class="leise klein">· ${esc(x.variante)}</span>` : ''}</b>
      <span>${anleitungsKnopf('tr', x.uebung, x.variante, true)}</span></div>
    <div class="reihen-knoepfe"><button class="still" data-a="tr-r-hoch" data-v="${i}" ${i ? '' : 'disabled'} aria-label="${esc(ueb(x.uebung).name)} nach oben">▲ nach oben</button><button class="still" data-a="tr-r-runter" data-v="${i}" ${i < r.uebungen.length - 1 ? '' : 'disabled'} aria-label="${esc(ueb(x.uebung).name)} nach unten">▼ nach unten</button><button class="still" data-a="tr-r-weg" data-v="${i}">✕ entfernen</button></div>
    <div class="zeile">${[['aufwaerm', 'Aufwärmsätze', 0, 5, 1], ['saetze', 'Arbeitssätze', 1, 10, 1], ...(istZeit(x) ? [['sek_von', 'Sek. von', 5, 600, 5], ['sek_bis', 'Sek. bis', 5, 600, 5]] : [['wdh_von', 'Wdh. von', 1, 50, 1], ['wdh_bis', 'Wdh. bis', 1, 50, 1]]), ['pause_s', 'Pause s (optional)', 0, 600, 15], ['referenz_kg', r.historisch ? 'Startwert kg (historisch, optional)' : 'Startgewicht kg (optional)', 0, 500, 0.25], ['schritt_kg', 'Gewichtsschritt kg (optional)', 0, 50, 0.25]].map(([k, n, mi, ma, st]) => { const fe = zielFehlerAlle(x)[k]; return `<label class="feld"><span>${n}</span><input type="number" inputmode="decimal" min="${mi}" max="${ma}" step="${st}" value="${esc(x[k] ?? '')}" placeholder="${k === 'saetze' && x.saetze_offen ? 'offen' : ''}" data-tr-r-feld="${k}" data-i="${i}" ${fe ? 'aria-invalid="true"' : ''} style="width:5.5em">${feldFehlerHtml(fe)}</label>`; }).join('')}
      <label class="feld"><span>Ziel-RIR</span><input value="${esc(x.ziel_rir ?? '')}" data-tr-r-text="ziel_rir" data-i="${i}" placeholder="z. B. 1–2" style="width:6em"></label>
      <label class="feld" style="flex:1 1 160px"><span>Gerät/Variante</span><input value="${esc(x.variante ?? '')}" data-tr-r-text="variante" data-i="${i}" placeholder="z. B. Kabelturm 1. Stock"></label></div>
    <label><input type="checkbox" data-tr-r-check="je_seite" data-i="${i}" ${x.je_seite ? 'checked' : ''}> einseitig: links und rechts getrennt erfassen (ein Satz = beide Seiten)</label>
    ${x.je_seite ? `<div class="zeile"><label class="feld"><span>Pause zwischen den Seiten s (optional)</span><input type="number" inputmode="numeric" min="0" max="300" step="5" value="${esc(x.seiten_pause_s ?? '')}" placeholder="30" data-tr-r-feld="seiten_pause_s" data-i="${i}" style="width:5.5em">${feldFehlerHtml(zielFehlerAlle(x).seiten_pause_s)}</label>
      <label class="feld"><span>Zuerst</span><select data-tr-r-text="seite_start" data-i="${i}"><option value="l" ${x.seite_start !== 'r' ? 'selected' : ''}>links</option><option value="r" ${x.seite_start === 'r' ? 'selected' : ''}>rechts</option></select></label></div>` : ''}
    <label><input type="checkbox" data-tr-r-check="zeit" data-i="${i}" ${istZeit(x) ? 'checked' : ''}> nach Zeit: Haltezeit in Sekunden statt Wiederholungen</label>
    ${x.saetze_offen ? '<p class="leise klein">Satzanzahl in der Vorlage nicht angegeben – bitte festlegen.</p>' : ''}${x.aufwaerm_schema ? `<p class="leise klein">Aufwärmen (persönliche Regel): ${esc(aufwaermText(x))}</p>` : ''}${x.notiz ? `<p class="leise klein">${esc(x.notiz)}</p>` : ''}</li>`).join('')}</ol>
  <p class="leise klein">Eine andere Variante (z. B. anderer Kabelturm) wird getrennt protokolliert, damit Gewichte nicht vermischt werden. Ändern der Routine verändert keine bereits gespeicherten Einheiten.</p>
  ${uebungsWahlHtml('routine')}
  <p class="klein"><a href="#/training/uebungen">Eigene Übung anlegen</a> (wenn sie in der Liste fehlt)</p>
  <div class="knopfreihe"><button class="haupt" data-a="tr-start" data-v="${esc(r.id)}" ${trDaten().aktiv ? 'disabled' : ''}>Diese Routine starten</button><button class="still" data-a="tr-routine-weg" data-v="${esc(r.id)}">Routine löschen</button></div>`;
}

/* ---------- Progressionsvorschläge (regelbasiert, ohne KI; Regeln: 60 Training/Trainingswissenschaft – Grundlagen, „Regeln für Fitomat“) ----------
   Grundsätze: nur eine Größe ändern; Steigerung nach 1 Einheit mit Obergrenze bei RIR ≥ 1, bei unbekannter RIR nach 2 vergleichbaren Einheiten (2.43);
   nie bei Beschwerden oder unsauberer Ausführung; fehlende RIR = unbekannt; Referenzgewichte sind keine Leistung; nichts automatisch übernehmen. */
const tageZwischen = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 86400000);
function vergleichbareEinheiten(uebungId, variante, ausser) {
  const passt = u => u.uebung === uebungId && (u.variante || '') === (variante || '');
  return trDaten().einheiten.filter(e => e.ende && e.id !== ausser && e.uebungen.some(passt)).sort((a, b) => b.start.localeCompare(a.start))
    // Reine Teilwiederholungs-Sätze sind mit vollen Wiederholungen nicht vergleichbar; bei Dropsatz und „voll + Teilwdh.“ zählt der volle Hauptteil (s.kg/s.wdh)
    // Nur eine Seite absolviert: kein vollständiger Satz – zählt für Vorschläge nicht als geschafft
    .map(e => { const u = e.uebungen.find(passt); const ar = u.saetze.filter(s => s.art === 'arbeit' && s.methode !== 'lang_teil'); const fertig = ar.filter(s => s.erledigt && !s.nur_seite);
      const top = Math.max(0, ...fertig.map(s => Number(s.kg) || 0));
      return { datum: tagVon(e.start), saetze: fertig, geplant: ar.length, top, beschwerde: !!u.beschwerde, qualitaet: u.qualitaet || '', pause_s: u.pause_s, vorschlag: u.vorschlag || null }; });
}
// Ziel erreicht: alle Arbeitssätze mit gleichem Gewicht und Obergrenze geschafft, mit Reserve (RIR ≥ 1).
// Ohne RIR-Angabe ist die Anstrengung unbekannt – dann erst bei mindestens 2 Wdh. über der Obergrenze (Trainingswissenschaft 14.7).
function zielErreicht(h, bis) {
  if (!h.saetze.length || h.saetze.length < h.geplant) return false;
  return h.saetze.every(s => { const ohneRir = !rirBestaetigt(s); return (Number(s.kg) || 0) === h.top && Number(s.wdh) >= bis + (ohneRir ? 2 : 0) && (ohneRir || s.rir === '5+' || s.rir === '4+' || Number(s.rir) >= 1); });
}
// Geführter Modus: RIR mit einem Tipp (4+ fasst „4 oder mehr“ zusammen; ältere Einträge 4 und 5+ bleiben gültig)
const RIR_CHIPS = [0, 1, 2, 3, '4+'];
const rirText = l => { const r = l.map(s => s.rir === '' || s.rir == null ? '?' : s.rir_bestaetigt === false ? s.rir + '?' : s.rir); return r.every(x => x === '?') ? 'RIR nicht eingetragen' : 'RIR ' + r.join('/') + (l.some(s => s.rir_bestaetigt === false) ? ' (x? = nur Ziel, nicht bestätigt)' : ''); };
const sitzungText = h => h.saetze.some(s => s.sek != null && s.sek !== '') ? `${datumDE(h.datum)}: ${h.saetze.map(s => s.sek != null && s.sek !== '' ? sekTeil(s) : (s.wdh || '?') + ' Wdh.').join(', ')}` : `${datumDE(h.datum)}: ${h.saetze.map(s => (s.wdh || '?') + '×' + (s.kg !== '' && s.kg != null ? zahlDE(Number(s.kg), 2) : '–')).join(', ')} kg (${rirText(h.saetze)})${h.saetze.length < h.geplant ? `, ${h.geplant - h.saetze.length} Satz ausgelassen` : ''}`;
function progressionsVorschlag(u, eId) {
  const info = ueb(u.uebung); const hist = vergleichbareEinheiten(u.uebung, u.variante, eId).slice(0, 3);
  const von = Number(u.wdh_von) || null, bis = Number(u.wdh_bis) || von; const eigenerSchritt = Number(u.schritt_kg) || Number(info.schritt_kg) || null; const schritt = eigenerSchritt || Number(info.gewichtsschritt_kg_vorschlag) || null;
  const zeitbasiert = istZeit(u) || /plank|halten|unterarmstütz/i.test(info.name + ' ' + info.id);
  if (zeitbasiert) return { art: 'manuell', titel: 'Zeitbasierte Übung – selbst entscheiden', begruendung: 'Für Halteübungen gibt es hier keine Steigerungsregel. Möglich: etwas länger halten oder eine schwerere Stufe wählen – nur, solange die Ausführung sauber bleibt.', daten: '', unsicherheit: 'Die gelesenen Quellen nennen keine Haltezeiten.' };
  // 2.47: Block-Wochen mit Planlast (Wiedereinstieg, < 100 %) und Erholungswochen – keine Steigerung
  if (typeof blVorschlag === 'function') { const bv = blVorschlag(u); if (bv) return bv; }
  if (!hist.length) return { art: 'start', titel: 'Noch keine eigene Leistung an diesem Gerät', begruendung: u.referenz_kg ? `Die Referenz ${kgText(u.referenz_kg)} ist eine alte Angabe, keine bestätigte Leistung. Mit einem vorsichtigen Satz beginnen und selbst einschätzen.` : 'Gewicht selbst wählen; ab der zweiten vergleichbaren Einheit gibt es Vorschläge.', daten: u.variante ? 'Variante: ' + u.variante : '', unsicherheit: 'Ohne Leistungsdaten keine Empfehlung.' };
  const l = hist[0]; const pause = tageZwischen(l.datum, heute());
  const akt = trDaten().einheiten.find(x => x.id === eId); const ck = (akt && akt.check) || {};
  if (ck.beschwerden === 'ja' || ck.kater === 'stark') return { art: 'halten', titel: 'Heute nicht steigern', begruendung: `Im Kurz-Check ${ck.beschwerden === 'ja' ? 'Beschwerden' : 'starker Muskelkater'} angegeben – Gewicht halten oder leichter; bei Schmerzen die Übung abbrechen.`, daten: 'Kurz-Check dieser Einheit', unsicherheit: '' };
  // Gestufter Wiedereinstieg je Übung (Trainingswissenschaft 14.9): nach 2–3 Wochen kaum Kraftverlust, danach zunehmend; keine belegten Prozentwerte
  // 2.47: Wechselübungen im Block kommen nur alle paar Wochen dran – bis ca. 9 Wochen Abstand gilt das nicht als Trainingspause
  const blockRot = u.block_art === 'aufbau' && pause <= 63; if (blockRot) { /* normal weiter mit Steigerungsregeln */ }
  else if (pause > 84) return { art: 'wiedereinstieg', titel: `Seit ${pause} Tagen nicht trainiert – Arbeitsgewicht neu ermitteln`, begruendung: 'Die alte Leistung ist nur noch eine Referenz. Mit einem sicher machbaren Gewicht beginnen und über einige Einheiten wieder aufbauen; keine Steigerung in dieser Einheit.', daten: 'Zuletzt ' + sitzungText(l), unsicherheit: 'Für die Lastreduktion nach langen Pausen gibt es keine belegten Prozentwerte.' };
  if (!blockRot && pause > 27) return { art: 'wiedereinstieg', titel: `Seit ${pause} Tagen nicht trainiert – etwas leichter einsteigen`, begruendung: 'Etwas weniger Gewicht oder ein Satz weniger als zuletzt; über 2–4 Einheiten zurück zum alten Stand. Keine Steigerung in dieser Einheit.', daten: 'Zuletzt ' + sitzungText(l), unsicherheit: 'Wie viel leichter, ist nicht belegt – nach Gefühl und mit Reserve wählen.' };
  if (!blockRot && pause > 14) return { art: 'wiedereinstieg', titel: `Seit ${pause} Tagen nicht trainiert – alte Last, mehr Reserve`, begruendung: 'Nach 2–4 Wochen Pause geht meist kaum Kraft verloren. Das letzte Gewicht ist ein guter Ausgangspunkt, aber heute mit etwa einer Wiederholung mehr Reserve und ohne Steigerung.', daten: 'Zuletzt ' + sitzungText(l), unsicherheit: 'Studien an Trainierten; einzelne Personen können abweichen.' };
  if (l.beschwerde) return { art: 'beschwerde', titel: 'Nicht steigern – zuletzt Beschwerden notiert', begruendung: 'Last halten oder senken bzw. eine schmerzfreie Alternative wählen. Bei anhaltenden Beschwerden ärztlich oder physiotherapeutisch abklären lassen.', daten: sitzungText(l), unsicherheit: '' };
  if (l.qualitaet === 'unsauber') return { art: 'halten', titel: 'Gewicht halten', begruendung: 'Ausführung zuletzt als unsauber markiert – erst die Technik festigen.', daten: sitzungText(l), unsicherheit: '' };
  if (!von) return { art: 'manuell', titel: 'Kein Wiederholungsbereich hinterlegt', begruendung: 'In der Routine „Wdh. von/bis“ eintragen, dann gibt es Vorschläge.', daten: sitzungText(l), unsicherheit: '' };
  // 2.47: Schema Top-Satz + Back-off eigene Regel (Top-Satz an der Obergrenze mit RIR ≥ 1, Back-offs an ihrer Obergrenze)
  if (u.schema === 'top_backoff' && typeof blTopBackoffVorschlag === 'function') { const tb = blTopBackoffVorschlag(u, l, schritt); if (tb) return tb; }
  const rirUnbekannt = l.saetze.every(s => !rirBestaetigt(s)); const nurZiel = l.saetze.some(s => s.rir_bestaetigt === false);
  const unsicher = (rirUnbekannt ? 'RIR nicht bestätigt – die Anstrengung ist unbekannt; der Vorschlag stützt sich nur auf Gewicht und Wiederholungen.' : 'RIR ist eine grobe Selbsteinschätzung (im Mittel etwa ±1 Wiederholung).') + (nurZiel ? ' Sätze ohne angetippte RIR (nur Zielwert vorbelegt) zählen als unbekannt.' : '');
  // 2.43 doppelte Progression: EINE Einheit reicht, wenn alle Arbeitssätze die Obergrenze mit eingetragener Reserve (RIR ≥ 1) erreichen
  // (ohne RIR-Angabe dort erst bei Obergrenze + 2). Ist die RIR unbekannt („?“), braucht es zwei Einheiten in Folge mit voller Obergrenze.
  const voll = h => h.top > 0 && h.saetze.length && h.saetze.length >= h.geplant && h.saetze.every(s => Number(s.wdh) >= bis && (Number(s.kg) || 0) === h.top);
  const amLimit0 = h => h.saetze.some(s => rirBestaetigt(s) && String(s.rir) === '0');
  const bereit1 = l.top > 0 && zielErreicht(l, bis); const bereit2 = !bereit1 && hist.length >= 2 && voll(hist[0]) && voll(hist[1]) && hist[0].top === hist[1].top && !amLimit0(hist[0]);
  if (bereit1 || bereit2) { const basisH = bereit1 ? [l] : hist.slice(0, 2);
    const neu = schritt ? hist[0].top + schritt : null;
    // Großer Gewichtssprung (> ca. 10 %): erst Wiederholungen über die Obergrenze hinaus aufbauen (Trainingswissenschaft 14.5)
    if (schritt && schritt / hist[0].top > 0.1 && bis < 20) return { art: 'aufbauen', titel: `Erst Wiederholungen bis ${Math.min(20, bis + 3)} aufbauen`, begruendung: `Der nächste Gewichtsschritt (${zahlDE(schritt, 2)} kg) wäre mehr als 10 % von ${kgText(hist[0].top)}. Statt eines großen Sprungs zuerst die Wiederholungen etwas über ${bis} steigern; danach steigern.`, daten: basisH.map(sitzungText).join(' · '), unsicherheit: 'Schwellenwert ist eine Produktregel, keine Studienvorgabe. Kleinere Gewichtsschritte an deinem Gerät in der Routine eintragen.' };
    return { art: 'steigern', kg: neu, titel: neu ? `Steigern: +${zahlDE(schritt, 2)} kg auf ${kgText(neu)}` : 'Kleinste verfügbare Gewichtsstufe erhöhen', begruendung: bereit1 ? `Zuletzt alle Arbeitssätze mit ${bis} Wdh. bei ${kgText(hist[0].top)} und noch Reserve (RIR ≥ 1) – eine solche Einheit reicht. Danach wieder Wiederholungen aufbauen; Sätze und Anstrengung bleiben gleich.` : `In den letzten 2 Einheiten alle Arbeitssätze mit ${bis} Wdh. bei ${kgText(hist[0].top)} – die Reserve war nicht eingetragen, deshalb erst nach zwei Einheiten. Danach wieder Wiederholungen aufbauen.`, daten: basisH.map(sitzungText).join(' · '), unsicherheit: unsicher + (eigenerSchritt ? '' : schritt ? ` Schritt ${zahlDE(schritt, 2)} kg ist ein allgemeiner Vorschlag aus der Übungsbibliothek – an deinem Gerät kann er anders sein (Routine: „Gewichtsschritt“).` : ' Kleinster Gewichtsschritt nicht hinterlegt (Routine: „Gewichtsschritt“).') + (hist[0].vorschlag && hist[0].vorschlag.art === 'steigern' && hist[0].vorschlag.entscheidung === 'beibehalten' ? ' Beim letzten Mal hast du „Beibehalten“ gewählt.' : '') };
  }
  const wdhErreicht = l.saetze.length >= l.geplant && l.saetze.length && l.saetze.every(s => Number(s.wdh) >= bis && (Number(s.kg) || 0) === l.top);
  if (wdhErreicht && !zielErreicht(l, bis)) { const amLimit = l.saetze.some(s => rirBestaetigt(s) && String(s.rir) === '0');
    return { art: 'halten', titel: 'Gewicht halten', begruendung: amLimit ? `Alle Sätze mit ${bis} Wdh., aber mindestens einer mit RIR 0 (am Limit). Weniger RIR ist kein Ziel an sich – erst wenn das Ziel mit etwas Reserve gelingt, steigern.` : `Alle Sätze mit ${bis} Wdh., aber bei mindestens einem stand „?“ (Reserve unbekannt). Gelingt das beim nächsten Mal wieder, wird gesteigert – mit eingetragener Reserve (RIR ≥ 1) schon nach einer Einheit.`, daten: sitzungText(l), unsicherheit: unsicher }; }
  const unter = h => h.saetze.length && h.saetze.some(s => Number(s.wdh) < von);
  if (hist.length >= 2 && unter(hist[0]) && unter(hist[1]) && hist[0].top === hist[1].top) {
    if ((Number(u.pause_s) || 0) < 120) return { art: 'pause', pause_s: 150, titel: 'Pause auf etwa 2–3 Min. verlängern', begruendung: `Zweimal Sätze unter ${von} Wdh. bei gleichem Gewicht. Vor einer Lastsenkung zuerst etwas längere Pausen probieren.`, daten: hist.slice(0, 2).map(sitzungText).join(' · '), unsicherheit: unsicher };
    const neu = schritt ? Math.max(0, hist[0].top - schritt) : null;
    return { art: 'reduzieren', kg: neu, titel: neu != null ? `Last auf ${kgText(neu)} senken` : 'Last um die kleinste Stufe senken', begruendung: `Zweimal Sätze unter ${von} Wdh. trotz ausreichender Pause. Eine Stufe leichter, dann wieder aufbauen. Eine einzelne schwache Einheit wäre noch kein Grund.`, daten: hist.slice(0, 2).map(sitzungText).join(' · '), unsicherheit: unsicher };
  }
  return { art: 'aufbauen', titel: `Gewicht halten, Wiederholungen bis ${bis} aufbauen`, begruendung: `Ziel noch nicht in allen Sätzen erreicht${l.saetze.length < l.geplant ? ' (Sätze ausgelassen)' : ''}. Keine Änderung nötig.`, daten: sitzungText(l), unsicherheit: unsicher };
}
function vorschlagHtml(u, ui, e) {
  const v = progressionsVorschlag(u, e.id); const ent = u.vorschlag && u.vorschlag.entscheidung;
  const aenderbar = ['steigern', 'reduzieren', 'pause'].includes(v.art) && (v.kg != null || v.pause_s);
  return `<details class="vorschlag v-${esc(v.art)}"${ent ? '' : ' open'}><summary><b>Vorschlag:</b> ${esc(v.titel)}${ent ? ` <span class="chip">${esc({ uebernommen: 'übernommen', beibehalten: 'beibehalten', selbst: 'selbst geändert' }[ent] || ent)}</span>` : ''}</summary>
    <p class="klein" style="margin:.3em 0">${esc(v.begruendung)}</p>${v.daten ? `<p class="leise klein" style="margin:.2em 0">Daten: ${esc(v.daten)}</p>` : ''}${v.unsicherheit ? `<p class="leise klein" style="margin:.2em 0">Unsicher: ${esc(v.unsicherheit)}</p>` : ''}
    ${ent ? '' : `<div class="knopfreihe">${aenderbar ? `<button class="klein haupt" data-a="tr-v-ok" data-u="${ui}">Übernehmen</button>` : ''}<button class="klein" data-a="tr-v-nein" data-u="${ui}">Beibehalten</button><button class="klein still" data-a="tr-v-selbst" data-u="${ui}">Selbst ändern</button></div>`}</details>`;
}

/* ---------- Trainingseinrichtung und begründete Planvorschläge (regelbasiert; Regeln 13–18 in „Trainingswissenschaft – Grundlagen“) ----------
   Alles optional; nichts wird automatisch ersetzt – ein Vorschlag wird erst nach Vorschau als neuer, inaktiver Plan angelegt. */
const TR_GERAETE = [['langhantel', 'Langhantel + Rack'], ['kurzhantel', 'Kurzhanteln'], ['kabel', 'Kabelzug'], ['maschine', 'Maschinen'], ['klimmzugstange', 'Klimmzugstange'], ['bank', 'Hantelbank'], ['band', 'Widerstandsband'], ['kettlebell', 'Kettlebell'], ['koerpergewicht', 'Körpergewicht (ohne Geräte)']];
/* Voraussetzungen ohne „Gerät“ im engeren Sinn – aus dem Feld `voraussetzung` der Übungsnotizen (Vault, 60 Training/Übungen).
   Eine Voraussetzung „a|b“ ist erfüllt, wenn a oder b vorhanden ist; eine Hantelbank ersetzt Stuhl und Stufe. */
const TR_VORAUS = [['stuhl', 'stabiler Stuhl oder Box (rutschfest)'], ['stufe', 'stabile Stufe oder Treppe'], ['stab', 'Stab oder Besenstiel'], ['fussfixierung', 'sichere Fußfixierung (Partner oder schweres Möbel)'], ['abroller', 'Bauchroller'], ['gleitflaeche', 'glatter Boden + Handtuch zum Gleiten']];
const VORAUS_ERSATZ = { stuhl: ['stuhl', 'bank'], stufe: ['stufe', 'bank'] };
const vorausErfuellt = (req, ger) => String(req).split('|').some(x => (VORAUS_ERSATZ[x] || [x]).some(y => ger.includes(y)));
const vorausName = req => String(req).split('|').map(x => (TR_VORAUS.find(v => v[0] === x) || TR_GERAETE.find(v => v[0] === x) || [x, x])[1]).join(' oder ');
const istTechnik = u => (u && u.rolle) === 'technik';
const SPLITS = {
  gk: { name: 'Ganzkörper', tage: ['Ganzkörper A', 'Ganzkörper B', 'Ganzkörper C'], slots: { 'Ganzkörper A': ['kniebeuge', 'horizontal_druecken', 'vertikal_ziehen', 'hueftbeuge', 'iso:arme', 'rumpf'], 'Ganzkörper B': ['hueftbeuge', 'vertikal_druecken', 'horizontal_ziehen', 'kniebeuge', 'iso:schultern', 'iso:arme'], 'Ganzkörper C': ['kniebeuge', 'horizontal_druecken', 'horizontal_ziehen', 'hueftbeuge', 'iso:arme', 'rumpf'] },
    plus: 'Jeder Muskel an jedem Trainingstag; ein ausgefallener Tag fällt weniger ins Gewicht.', minus: 'Einheiten werden bei viel Volumen lang; wenig Platz für viele Armübungen.' },
  ou: { name: 'Ober-/Unterkörper', tage: ['Oberkörper A', 'Unterkörper A', 'Oberkörper B', 'Unterkörper B'], slots: { 'Oberkörper A': ['horizontal_druecken', 'vertikal_ziehen', 'vertikal_druecken', 'horizontal_ziehen', 'iso:arme', 'iso:arme'], 'Unterkörper A': ['kniebeuge', 'hueftbeuge', 'kniebeuge', 'rumpf'], 'Oberkörper B': ['vertikal_ziehen', 'horizontal_druecken', 'horizontal_ziehen', 'iso:schultern', 'iso:arme', 'iso:arme'], 'Unterkörper B': ['hueftbeuge', 'kniebeuge', 'hueftbeuge', 'rumpf'] },
    plus: 'Platz für Arme und Schultern; die Muskelgruppen wechseln von Tag zu Tag.', minus:'Fällt ein Tag aus, bekommt eine Körperhälfte in dieser Woche weniger.' },
  ppl: { name: 'Push/Pull/Beine', tage: ['Push', 'Pull', 'Beine'], slots: { Push: ['horizontal_druecken', 'vertikal_druecken', 'horizontal_druecken', 'iso:schultern', 'iso:trizeps'], Pull: ['vertikal_ziehen', 'horizontal_ziehen', 'horizontal_ziehen', 'iso:bizeps'], Beine: ['kniebeuge', 'hueftbeuge', 'kniebeuge', 'rumpf'] },
    plus: 'Viel Volumen pro Muskel in einer Einheit; übersichtlich je Tag.', minus: 'Bei wenigen Tagen wird jeder Muskel selten trainiert; Ausfälle wiegen schwerer.' }
};
// Verfügbare Tage sind nicht gleich nötige Krafttage: Optionen mit allen Tagen und mit weniger Tagen (Rest frei oder Mobility)
function splitOptionen(n) {
  const o = { 1: [['gk', 1]], 2: [['gk', 2]], 3: [['gk', 3], ['ppl', 3]], 4: [['ou', 4], ['gk', 3], ['gk', 4]], 5: [['ou', 5], ['ppl', 5], ['ou', 4], ['gk', 3]], 6: [['ppl', 6], ['ou', 6], ['ou', 4], ['gk', 3]], 7: [['ppl', 6], ['ou', 4], ['gk', 3]] };
  return o[Math.min(7, Math.max(1, n || 3))] || o[3];
}
// Welche Plätze eine Einheit zusätzlich füllen darf (gleiche Körperregion, damit z. B. ein Pull-Tag nie mit Fremdübungen „aufgefüllt“ wird)
const TAG_FUELL = { 'Ganzkörper': ['kniebeuge', 'horizontal_druecken', 'horizontal_ziehen', 'hueftbeuge', 'vertikal_druecken', 'vertikal_ziehen', 'iso:gesaess', 'rumpf'], 'Oberkörper': ['horizontal_druecken', 'vertikal_druecken', 'horizontal_ziehen', 'vertikal_ziehen', 'iso:schultern', 'iso:arme'], 'Unterkörper': ['kniebeuge', 'hueftbeuge', 'iso:gesaess', 'iso:beinbeuger', 'rumpf'], Push: ['horizontal_druecken', 'vertikal_druecken', 'iso:trizeps', 'iso:schultern'], Pull: ['vertikal_ziehen', 'horizontal_ziehen', 'iso:bizeps', 'iso:hintere'], Beine: ['kniebeuge', 'hueftbeuge', 'iso:gesaess', 'iso:beinbeuger', 'rumpf'] };
const TAG_GRUPPEN = { 'Ganzkörper': ['brust', 'ruecken', 'schultern', 'arme', 'beine', 'gesaess', 'rumpf'], 'Oberkörper': ['brust', 'ruecken', 'schultern', 'arme'], 'Unterkörper': ['beine', 'gesaess', 'rumpf'], Push: ['brust', 'schultern', 'arme'], Pull: ['ruecken', 'arme'], Beine: ['beine', 'gesaess', 'rumpf'] };
const FOKUS_SLOT = { gesaess: ['hueftbeuge', 'iso:gesaess', 'kniebeuge'], brust: ['horizontal_druecken'], ruecken: ['horizontal_ziehen', 'vertikal_ziehen'], schultern: ['iso:schultern', 'vertikal_druecken'], arme: ['iso:arme'], beine: ['kniebeuge', 'hueftbeuge', 'iso:beinbeuger'], rumpf: ['rumpf'] };
const tagTyp = name => Object.keys(TAG_FUELL).find(k => String(name).startsWith(k)) || 'Ganzkörper';
// Zeitübungen (Haltezeit statt Wiederholungen); die Quellen nennen keine Haltezeiten – die Sekunden wählst du selbst
const ZEIT_UEBUNGEN = ['ueb-plank', 'ueb-seitstuetz'];
const zeitBereich = id => { const m = String((K.uebungen || []).find(u => u.id === id)?.wdh_bereich_vorschlag || '').match(/(\d+)\s*(?:–\s*(\d+)\s*)?s\b/); return m ? { von: Number(m[1]), bis: Number(m[2] || m[1]) } : null; };
const istZeit = x => !!x && (x.messung ? x.messung === 'zeit' : ZEIT_UEBUNGEN.includes(x.uebung) || !!zeitBereich(x.uebung));
/* Startvorgabe für Halteübungen ohne Spanne in der Bibliothek (Plank, Seitstütz): 20–30 s.
   Abgeleitet aus der ACE-Spanne 20–45 s für Halteübungen (Hollow Hold, Wandsitzen), bewusst am unteren Ende – Vorschlag, ungeprüft. */
const ZEIT_START = { von: 20, bis: 30 };
function zeitStart(id) { const zb = zeitBereich(id); return zb ? { von: zb.von, bis: zb.bis, vorschlag: false } : { von: ZEIT_START.von, bis: ZEIT_START.bis, vorschlag: true }; }
// Neuer Routineneintrag mit passender Messart (Wiederholungen oder Sekunden aus der Bibliothek); einseitige Übungen je Seite
function neuerEintrag(id, extra) {
  const u = ueb(id); const zb = zeitBereich(id); const zeit = ZEIT_UEBUNGEN.includes(id) || !!zb; const von = String(u.wdh_bereich_vorschlag || '').match(/(\d+)\D+(\d+)/); const zs = zeitStart(id);
  return Object.assign({ uebung: id, aufwaerm: zeit ? 0 : 1, saetze: 3 }, zeit ? { messung: 'zeit', sek_von: zs.von, sek_bis: zs.bis, wdh_von: null, wdh_bis: null } : { wdh_von: von ? Number(von[1]) : 8, wdh_bis: von ? Number(von[2]) : 12 }, { pause_s: pauseStandard({ uebung: id }) }, istEinseitig(u, extra && extra.variante) ? { je_seite: true } : {}, extra || {});
}
// Sekundenziel: eigene Angabe, sonst die Spanne aus der Bibliothek (z. B. „20–45 s“), sonst offen
function sekZiel(x) { if (x.sek_von || x.sek_bis) return { von: x.sek_von, bis: x.sek_bis }; const z = zeitBereich(x.uebung); return z || { von: null, bis: null }; }
/* ---------- Gemeinsame Prüfung der Zielangaben (Planer-Entwurf, Routine, Log) ----------
   Regel je Feld: [min, max, Name, Pflicht, ganzzahlig]. Pflicht hängt von der Messart ab: Zeitübung → Sekunden von UND bis,
   sonst Wiederholungen von UND bis (für ein festes Ziel denselben Wert zweimal). Optionale Felder sind in der Oberfläche als „optional“ beschriftet.
   Ungültige Werte werden nie still korrigiert oder durch alte Werte ersetzt. */
const ZIEL_REGEL = { saetze: [1, 10, 'Sätze', true, true], aufwaerm: [0, 5, 'Aufwärmsätze', false, true], wdh_von: [1, 50, 'Wdh. von', true, true], wdh_bis: [1, 50, 'Wdh. bis', true, true], sek_von: [5, 600, 'Sek. von', true, true], sek_bis: [5, 600, 'Sek. bis', true, true], pause_s: [0, 600, 'Pause', false, true], referenz_kg: [0, 500, 'Startgewicht', false, false], schritt_kg: [0, 50, 'Gewichtsschritt', false, false], seiten_pause_s: [0, 300, 'Seitenpause', false, true] };
const zielZahl = roh => { const s = String(roh ?? '').replace(',', '.').trim(); return s === '' ? null : Number(s); };
function zielFeldFehler(feld, roh, x) {
  const r = ZIEL_REGEL[feld]; if (!r) return ''; const zeit = istZeit(x);
  if ((feld.startsWith('sek_') && !zeit) || (feld.startsWith('wdh_') && zeit)) return '';
  const n = zielZahl(roh);
  if (n === null) return r[3] && !(feld === 'saetze' && x.saetze_offen) ? (feld.startsWith('sek_') || feld.startsWith('wdh_') ? 'Pflichtfeld: von und bis ausfüllen (für ein festes Ziel zweimal denselben Wert).' : 'Pflichtfeld.') : '';
  if (!isFinite(n)) return 'Bitte eine Zahl eingeben.';
  if (r[4] && !Number.isInteger(n)) return 'Bitte eine ganze Zahl.';
  if (n < r[0]) return n < 0 ? 'Keine negativen Werte.' : `Mindestens ${r[0]}${feld.startsWith('sek_') ? ' s' : ''}.`;
  if (n > r[1]) return `Höchstens ${r[1]}${feld.startsWith('sek_') ? ' s' : ''}.`;
  return '';
}
// von > bis: Fehler wird am „bis“-Feld angezeigt
function zielPaarFehler(x) { const [a, b] = istZeit(x) ? ['sek_von', 'sek_bis'] : ['wdh_von', 'wdh_bis']; const va = zielZahl(x[a]), vb = zielZahl(x[b]); return va != null && vb != null && isFinite(va) && isFinite(vb) && va > vb ? { feld: b, text: '„von“ ist größer als „bis“.' } : null; }
function zielFehlerAlle(x, felder) {
  const f = {}; (felder || Object.keys(ZIEL_REGEL)).forEach(k => { const t = zielFeldFehler(k, x[k], x); if (t) f[k] = t; });
  const p = zielPaarFehler(x); if (p && !f[p.feld]) f[p.feld] = p.text; return f;
}
// Fehlertext direkt am Feld (unter dem Eingabefeld, per aria-describedby verknüpft)
function feldFehlerZeigen(el, text) {
  if (!el) return; const lab = el.closest('label') || el.parentNode; let k = lab.querySelector('.feld-fehler');
  if (!k) { k = document.createElement('small'); k.className = 'feld-fehler'; k.id = 'ff-' + Math.random().toString(36).slice(2, 8); k.setAttribute('role', 'alert'); lab.appendChild(k); }
  k.textContent = text || ''; k.hidden = !text; if (text) { el.setAttribute('aria-invalid', 'true'); el.setAttribute('aria-describedby', k.id); } else { el.removeAttribute('aria-invalid'); }
}
const feldFehlerHtml = t => t ? `<small class="feld-fehler" role="alert">${esc(t)}</small>` : '';
// Geloggte Satzwerte: leer ist erlaubt (Satz noch offen), sonst Zahl im plausiblen Bereich – ein Satz mit ungültigem Wert wird nicht abgeschlossen
const SATZ_GRENZE = { kg: [0, 1000, false, 'Gewicht'], wdh: [0, 200, true, 'Wiederholungen'], sek: [0, 3600, true, 'Sekunden'] };
function satzFeldFehler(k, roh) {
  const g = SATZ_GRENZE[k]; if (!g || roh === '' || roh == null) return ''; const n = zielZahl(roh);
  if (!isFinite(n)) return 'Bitte eine Zahl eingeben.'; if (g[2] && !Number.isInteger(n)) return 'Bitte eine ganze Zahl.';
  if (n < g[0]) return 'Keine negativen Werte.'; if (n > g[1]) return `Höchstens ${g[1]}.`; return '';
}
function satzFehlerText(s) {
  const l = [['kg', s.kg], ['wdh', s.wdh], ['sek', s.sek]]; const sd = s.seiten || {};
  ['l', 'r'].forEach(x => { if (sd[x]) { l.push(['kg', sd[x].kg], ['wdh', sd[x].wdh], ['sek', sd[x].sek]); } });
  for (const [k, w] of l) { const f = satzFeldFehler(k, w); if (f) return `${SATZ_GRENZE[k][3]}: ${f}`; } return '';
}
// Ziel kurz: „8–12“, „30–45 s“, „Haltezeit“ oder „Wdh. offen“ – nie ein nacktes Fragezeichen
function zielKurz(x) {
  const sp = (a, b) => a && b && a !== b ? a + '–' + b : String(b || a || '');
  if (istZeit(x)) { const z = sekZiel(x); return z.von || z.bis ? sp(z.von, z.bis) + ' s' : 'Haltezeit'; }
  return x.wdh_von || x.wdh_bis ? sp(x.wdh_von, x.wdh_bis) : 'Wdh. offen';
}
// m Tage aus den verfügbaren so wählen, dass die Abstände möglichst gleichmäßig sind (Erholung)
function tageVerteilen(verf, m) {
  const idx = WOCHENTAGE.map(w => w[0]).map((k, i) => verf.includes(k) ? i : -1).filter(i => i >= 0);
  if (m >= idx.length) return idx.map(i => WOCHENTAGE[i][0]);
  let best = null, bestWert = -1;
  const rek = (start, wahl) => { if (wahl.length === m) { let min = 7; for (let i = 0; i < m; i++) { const a = wahl[i], b = wahl[(i + 1) % m]; const gap = m === 1 ? 7 : ((b - a + 7) % 7 || 7); min = Math.min(min, gap); } if (min > bestWert) { bestWert = min; best = wahl.slice(); } return; }
    for (let i = start; i < idx.length; i++) { wahl.push(idx[i]); rek(i + 1, wahl); wahl.pop(); } };
  rek(0, []); return (best || idx.slice(0, m)).map(i => WOCHENTAGE[i][0]);
}
// Verfügbar, wenn die Übung nur Körpergewicht braucht oder eines ihrer Geräte vorhanden ist (Klimmzug braucht die Stange)
// Die Geräteliste einer Übung sind Alternativen; „koerpergewicht“ genügt allein, außer die Übung braucht eine Klimmzugstange
// Spezialgeräte (Stange, Rack, Maschine/Barren, Kabel) neben „koerpergewicht“ sind Voraussetzung, keine Alternative
function uebVerfuegbar(u, ger) {
  if (!arr(u.voraussetzung).every(req => vorausErfuellt(req, ger))) return false;   // notwendige Ausstattung (z. B. Stuhl für Bankdips)
  const roh = arr(u.geraet); const spezial = roh.filter(x => ['klimmzugstange', 'rack', 'maschine', 'kabel'].includes(x));
  const spezialOk = spezial.some(x => x === 'rack' ? ger.includes('langhantel') : ger.includes(x));
  const frei = roh.filter(x => x !== 'bank' && !spezial.includes(x));
  // 2.28: `geraet` sind Alternativen – Spezialgeräte sind nur Pflicht, wenn daneben keine freien Gewichte stehen (Langhantel braucht ihr Rack)
  if (spezial.length && !frei.filter(x => x !== 'koerpergewicht').length) return spezialOk || (frei.includes('koerpergewicht') && !spezial.includes('klimmzugstange'));
  if (roh.includes('langhantel') && roh.includes('rack')) return spezialOk || frei.filter(x => x !== 'langhantel').some(x => ger.includes(x));
  return spezialOk || !frei.length || frei.includes('koerpergewicht') || frei.some(x => ger.includes(x));
}
function slotUebung(slot, ger, nein, schon, versatz, ohneTechnik) {
  const iso = { 'iso:arme': ['bizeps', 'trizeps'], 'iso:bizeps': ['bizeps'], 'iso:trizeps': ['trizeps'], 'iso:schultern': ['seitliche_schulter', 'hintere_schulter'], 'iso:hintere': ['hintere_schulter'], 'iso:gesaess': ['gesaess'], 'iso:beinbeuger': ['beinbeuger'] }[slot];
  const muster = slot === 'kniebeuge' ? ['kniebeuge', 'ausfallschritt'] : [slot];
  // Technik-/Lernübungen (z. B. Hüftbeugen mit Stab) sind für Fortgeschrittene kein vollwertiger Arbeitssatz
  const passt = u => uebVerfuegbar(u, ger) && !nein.includes(u.id) && !(ohneTechnik && istTechnik(u)) && (iso ? u.bewegungsmuster === 'isolation' && arr(u.muskeln_haupt).some(m => iso.includes(m)) : muster.includes(u.bewegungsmuster));
  // Mit vorhandenen Geräten belastbare Varianten zuerst (Körpergewicht nur, wenn sonst nichts passt oder nur Körpergewicht gewählt ist)
  const nurKg = ger.every(g => g === 'koerpergewicht'); const rang = u => nurKg ? 0 : (arr(u.geraet).some(g => g !== 'koerpergewicht' && g !== 'bank' && ger.includes(g === 'rack' ? 'langhantel' : g)) ? 0 : 1);
  const alle = (K.uebungen || []).filter(passt).sort((a, b) => rang(a) - rang(b)); const kand = alle.filter(u => !schon.includes(u.id));
  if (!kand.length) return alle.length ? 'doppelt' : null;
  const beste = kand.filter(u => rang(u) === rang(kand[0])); return beste[versatz % beste.length];
}
function uebEintrag(u, basis, erste, prio) {
  const iso = u.bewegungsmuster === 'isolation' || u.bewegungsmuster === 'rumpf'; const nurKg = arr(u.geraet).every(g => g === 'koerpergewicht' || g === 'bank');
  const zb = zeitBereich(u.id); const zeit = ZEIT_UEBUNGEN.includes(u.id) || !!zb; const von = String(u.wdh_bereich_vorschlag || '').match(/(\d+)\D+(\d+)/);
  // 2.43: immer Bereiche – Mehrgelenk 6–10 Wdh. / 150 s, Isolation und Rumpf 10–15 Wdh. / 90 s; reine Körpergewichtsübungen nach Bibliothek (sonst 8–15) / 120 s
  const x = { uebung: u.id, aufwaerm: erste ? 2 : 0, saetze: basis, wdh_von: zeit ? null : iso ? 10 : nurKg ? (von ? Number(von[1]) : 8) : 6, wdh_bis: zeit ? null : iso ? 15 : nurKg ? (von ? Number(von[2]) : 15) : 10, pause_s: iso ? 90 : nurKg ? 120 : 150, ziel_rir: zeit ? null : '1–3', _iso: iso, _fokus: uebGruppen(u).some(g => prio.includes(g)), _bonus: 0 };
  if (zeit) { const zs = zeitStart(u.id); x.messung = 'zeit'; x.sek_von = zs.von; x.sek_bis = zs.bis; x.aufwaerm = 0; }
  if (istEinseitig(u)) x.je_seite = true;
  return x;
}
const planDauer = x => (x.saetze + (x.aufwaerm || 0)) * 45 + x.saetze * (x.pause_s || 0) + (x.aufwaerm || 0) * 60;
const einheitSek = ue => ue.reduce((s, x) => s + planDauer(x), 0) + 300;
/* Wochenvolumen je Muskel: direkt (Hauptmuskel der Übung) = 1 Satz, indirekt (mitbeteiligt) = 0,5 Satz.
   Regel 9 in „Trainingswissenschaft – Grundlagen“ (Ableitung aus Pelland 2025/2026, ACSM 2026); die Zuordnung Haupt/Neben stammt aus den Übungsnotizen.
   Orientierungswert = KEINE Grenze: Studien zeigen abnehmenden Zusatznutzen etwa ab 18–20 Wochensätzen (trainierte Personen);
   für Einsteiger nennt die Vault-Regel grob 6–10. Er steuert nur, wie viele Schwerpunkt-Zusatzsätze der Vorschlag selbst einplant. */
const VOL_ORIENT = { einsteiger: 10, fortgeschritten: 16, erfahren: 20, '': 16 };
const volOrient = erf => VOL_ORIENT[erf || ''] || 16;
const GRUPPE_MUSKELN = g => (MUSKEL_GRUPPEN.find(x => x[0] === g) || [, , []])[2];
// 2.43: EINE Zählweise für Plan, Wochenstand und Coach – Beitrag einer Übung mit n Sätzen: Hauptmuskel n, mitbeteiligt n × 0,5
function volBeitrag(id, n) { const u = ueb(id); const h = arr(u.muskeln_haupt); return [...h.map(m => ({ m, d: n, i: 0 })), ...arr(u.muskeln_neben).filter(m => !h.includes(m)).map(m => ({ m, d: 0, i: n * 0.5 }))]; }
function planVolumen(einheiten) {
  const v = {}; const neu = m => v[m] || (v[m] = { d: 0, i: 0, q: {} });
  einheiten.forEach(e => e.uebungen.forEach(x => { const s = Number(x.saetze) || 0; if (!s) return; const name = ueb(x.uebung).name;
    volBeitrag(x.uebung, s).forEach(b => { const o = neu(b.m); o.d += b.d; o.i += b.i; if (b.d) o.q[name] = (o.q[name] || 0) + b.d; }); }));
  return v;
}
// Direkte Wochensätze einer Gruppe = Maximum über ihre Muskeln (sonst würden z. B. Bizeps und Trizeps zu „Arme“ addiert)
const gruppeDirekt = (v, g) => Math.max(0, ...GRUPPE_MUSKELN(g).map(m => (v[m] || {}).d || 0));
function volumenHtml(v, erf, kurz) {
  const ms = Object.keys(MUSKEL_NAME).filter(m => v[m] && (v[m].d || v[m].i)); if (!ms.length) return '<p class="leise klein">Noch keine Sätze.</p>';
  const o = volOrient(erf); const z = n => zahlDE(n, n % 1 ? 1 : 0);
  const zeile = ms.filter(m => v[m].d).map(m => `${esc(MUSKEL_NAME[m])} ${z(v[m].d)}${v[m].i ? ` (+${z(v[m].i)})` : ''}`).join(' · ');
  const hoch = ms.filter(m => v[m].d > o);
  return `<p class="klein" style="margin:.3em 0"><b>Wochensätze je Muskel:</b> ${zeile}</p>
    ${hoch.length ? `<p class="hinweis klein" style="margin:.3em 0">${esc(hoch.map(m => MUSKEL_NAME[m]).join(', '))}: mehr als ${o} direkte Wochensätze. In Studien wird der Zusatznutzen oberhalb von etwa 18–20 Sätzen kleiner, die Erholung wichtiger – das ist keine feste Grenze. Prüfe, ob du hier Sätze streichen möchtest.</p>` : ''}
    ${kurz ? '' : `<details class="klein"><summary>Rechenweg</summary><p class="leise">Direkt = Sätze von Übungen, bei denen der Muskel Hauptmuskel ist; in Klammern mitbeteiligte Sätze × 0,5. Orientierungswert für deine Erfahrung: ca. ${o} direkte Sätze pro Woche (keine Grenze).</p><ul>${ms.map(m => `<li><b>${esc(MUSKEL_NAME[m])}</b>: ${Object.entries(v[m].q).map(([n, s]) => `${esc(n)} ${s}`).join(' + ') || '0'} = ${z(v[m].d)} direkt${v[m].i ? ` · mitbeteiligt ${z(v[m].i * 2)} Sätze × 0,5 = ${z(v[m].i)}` : ''}</li>`).join('')}</ul></details>`}`;
}
function planVorschlag(cfg, splitKey, m) {
  const sp = SPLITS[splitKey]; const ger = cfg.geraete && cfg.geraete.length ? cfg.geraete : ['langhantel', 'kurzhantel', 'kabel', 'maschine', 'klimmzugstange', 'koerpergewicht'];
  const nein = arr(cfg.unerwuenscht); const prio = arr(cfg.schwerpunkte); const basis = cfg.erfahrung === 'einsteiger' ? 2 : 3; const ohneTechnik = cfg.erfahrung !== 'einsteiger';
  const verf = arr(cfg.tage); const tagKeys = tageVerteilen(verf, m); const ziel = (Number(cfg.minuten) || 0) * 60;
  const namen = []; for (let i = 0; i < m; i++) namen.push(sp.tage[i % sp.tage.length]);
  const zaehl = {}; const luecken = new Set();
  const einheiten = namen.map((tn, ti) => {
    const schon = []; const ue = []; const typ = tagTyp(tn); const gekuerzt = [];
    const nimm = (slot, vers) => { const u = slotUebung(slot, ger, nein, schon, vers, ohneTechnik);if (!u || u === 'doppelt') return u; schon.push(u.id); const x = uebEintrag(u, basis, !ue.length, prio); ue.push(x); return x; };
    sp.slots[tn].forEach((slot, si) => { if (nimm(slot, Math.floor(ti / sp.tage.length) + si) === null) luecken.add(slot); });
    // Auffüllen auf 4 Übungen nur aus derselben Körperregion und nur, wenn es in die Zeit passt
    for (const slot of TAG_FUELL[typ]) { if (ue.length >= 4) break; const u = slotUebung(slot, ger, nein, schon, ti, ohneTechnik); if (!u || u === 'doppelt') continue;
      const x = uebEintrag(u, basis, !ue.length, prio); if (ziel && ue.length >= 3 && einheitSek(ue) + planDauer(x) > ziel) break; schon.push(u.id); x._fuell = true; ue.push(x); }
    // Schwerpunkt: zuerst +1 Satz auf bis zu zwei passende Übungen, sonst eine Zusatzübung – bis zur Planungsgrenze
    prio.filter(g => TAG_GRUPPEN[typ].includes(g)).forEach(g => {
      const passend = ue.filter(x => uebGruppen(ueb(x.uebung)).includes(g));
      if (passend.length < 2) { for (const slot of FOKUS_SLOT[g] || []) { const u = slotUebung(slot, ger, nein, schon, ti, ohneTechnik); if (!u || u === 'doppelt' || !uebGruppen(u).includes(g)) continue; schon.push(u.id); const x = uebEintrag(u, basis, false, prio); x._extra = true; ue.push(x); passend.push(x); break; } }
      passend.slice(0, 2).forEach(x => { if (x.saetze < 4) { x.saetze++; x._bonus++; } });
    });
    // Zeitrahmen (Pausen werden nie gekürzt): 1. Isolation ohne Schwerpunkt, 2. Mehrgelenk ohne Schwerpunkt über 2 Sätze, 3. Auffüllübungen, 4. Schwerpunkt-Zusatzsätze, 5. hintere Übungen ohne Schwerpunkt
    let bonusWeg = 0; let sek = einheitSek(ue);
    const satzWeg = (filter, text) => { for (let i = ue.length - 1; i >= 0 && sek > ziel; i--) { const x = ue[i]; if (filter(x)) { x.saetze--; if (x._bonus) { x._bonus--; bonusWeg++; } sek -= 45 + x.pause_s; gekuerzt.push(ueb(x.uebung).name + text); } } };
    const uebWeg = (filter) => { for (let i = ue.length - 1; i >= 0 && sek > ziel && ue.length > 3; i--) { const x = ue[i]; if (filter(x)) { ue.splice(i, 1); if (x._bonus) bonusWeg += x._bonus; sek -= planDauer(x); gekuerzt.push(ueb(x.uebung).name + ' entfällt'); } } };
    if (ziel) { satzWeg(x => x._iso && !x._fokus && x.saetze > 2, ' −1 Satz'); satzWeg(x => !x._iso && !x._fokus && x.saetze > 2, ' −1 Satz'); uebWeg(x => x._fuell && !x._fokus);
      satzWeg(x => x._bonus > 0, ' −1 Schwerpunktsatz'); uebWeg(x => !x._fokus); }
    if (ue.length && !ue.some(x => x.aufwaerm)) ue[0].aufwaerm = 2;
    return { name: tn, tag: tagKeys[ti] || '', uebungen: ue, minuten: Math.round(einheitSek(ue) / 60), zuLang: ziel > 0 && einheitSek(ue) > ziel + 120, gekuerzt, bonusWeg };
  });
  // Schwerpunkt-Zusatzsätze nur, solange die Gruppe unter dem Orientierungswert der Erfahrungsstufe liegt (im Entwurf frei erhöhbar)
  const orient = volOrient(cfg.erfahrung); let gekappt = 0;
  prio.forEach(g => { let v = planVolumen(einheiten); for (let ei = einheiten.length - 1; ei >= 0 && gruppeDirekt(v, g) > orient; ei--) for (const x of einheiten[ei].uebungen) { if (x._bonus && gruppeDirekt(v, g) > orient && uebGruppen(ueb(x.uebung)).includes(g)) { x.saetze--; x._bonus--; gekappt++; v = planVolumen(einheiten); } } });
  // Isolationsübungen kürzen, wenn ein Muskel (ohne Schwerpunkt) deutlich über dem Orientierungswert liegt – nie unter 2 Sätze
  let gestrichen = 0; for (let runde = 0; runde < 3; runde++) { const v = planVolumen(einheiten); const hoch = Object.keys(v).filter(m => v[m].d > orient + 4 && !prio.some(g => GRUPPE_MUSKELN(g).includes(m))); if (!hoch.length) break;
    einheiten.forEach(e => e.uebungen.forEach(x => { const u = ueb(x.uebung); if (x._iso && x.saetze > 2 && arr(u.muskeln_haupt).some(m => hoch.includes(m))) { x.saetze--; gestrichen++; } })); }
  // 2.43: Wochenziele je Muskel ausgleichen (Zielbereich, ≥ 2×/Woche, ≤ ca. 9 direkte Sätze je Einheit) – siehe coach.js
  const ausgleich = planAusgleichen(einheiten, { ger, nein, ohneTechnik, ziel, prio, erfahrung: cfg.erfahrung });
  const vol = planVolumen(einheiten); Object.keys(MUSKEL_NAME).forEach(m => { if (vol[m]) zaehl[m] = vol[m].d; });
  const bonusSaetze = einheiten.reduce((s, e) => s + e.uebungen.reduce((a, x) => a + (x._bonus || 0), 0), 0); const extra = einheiten.reduce((s, e) => s + e.uebungen.filter(x => x._extra).length, 0);
  einheiten.forEach(e => { e.minuten = Math.round(einheitSek(e.uebungen) / 60); e.zuLang = ziel > 0 && einheitSek(e.uebungen) > ziel + 120; e.uebungen.forEach(x => { delete x._bonus; delete x._iso; delete x._fokus; delete x._fuell; delete x._extra; }); });
  // Ehrlich prüfen: leere oder zu dünne Einheiten machen den Vorschlag unbrauchbar; Erholung zwischen gleichen Einheiten
  const fehler = []; const hinweise = [];
  einheiten.forEach(e => { const f = !e.uebungen.length ? `${e.name}: keine einzige passende Übung` : e.uebungen.length < 3 ? `${e.name}: nur ${e.uebungen.length} Übung${e.uebungen.length === 1 ? '' : 'en'}` : ''; if (f && !fehler.includes(f)) fehler.push(f); });
  const tagIdx = k => WOCHENTAGE.findIndex(w => w[0] === k);
  for (let i = 0; i < einheiten.length; i++) { const a = einheiten[i], b = einheiten[(i + 1) % einheiten.length]; if (einheiten.length < 2 || !a.tag || !b.tag) continue; const gap = (tagIdx(b.tag) - tagIdx(a.tag) + 7) % 7;
    if (gap === 1 && (splitKey === 'gk' || tagTyp(a.name) === tagTyp(b.name))) { hinweise.push(`${a.name} und ${b.name} liegen direkt hintereinander und belasten dieselben Muskeln – besser mit einem Tag Abstand oder den zweiten Tag leichter.`); break; } }
  hinweise.push(...ausgleich.hinweise);
  if (einheiten.some(e => e.zuLang)) hinweise.push(`Mindestens eine Einheit braucht trotz Kürzungen länger als ${cfg.minuten} Min. – im Entwurf kannst du Übungen entfernen.`);
  const haeufig = {}; einheiten.forEach(e => { const gs = new Set(); e.uebungen.forEach(x => uebGruppen(ueb(x.uebung)).forEach(g => gs.add(g))); gs.forEach(g => { haeufig[g] = (haeufig[g] || 0) + 1; }); });
  const rest = verf.length - m;
  return { key: splitKey, m, tage: tagKeys, name: `${sp.name} an ${m} Tag${m === 1 ? '' : 'en'}`, untertitel: rest > 0 ? `${m} Krafttage von ${verf.length} verfügbaren; ${rest} Tag${rest === 1 ? '' : 'e'} frei für Erholung oder Mobility` : `alle ${m} verfügbaren Tage`,
    // Beschreibung muss zum tatsächlichen Plan passen: fehlende Gruppen benennen statt „jeder Muskel“ zu behaupten
    // 2.43: „mit deiner Ausstattung nicht trainierbar“ nur, wenn es wirklich keine passende Übung gibt; sonst ehrlich „nicht eingeplant“
    plus: (() => { const gn = k => (MUSKEL_GRUPPEN.find(g => g[0] === k) || [])[1]; const fehltAlle = MUSKEL_GRUPPEN.map(g => g[0]).filter(k => !haeufig[k]); const selten = splitKey === 'gk' ? MUSKEL_GRUPPEN.map(g => g[0]).filter(k => haeufig[k] && haeufig[k] < m) : [];
      const machbar = k => (K.uebungen || []).some(u => !nein.includes(u.id) && uebVerfuegbar(u, ger) && arr(u.muskeln_haupt).some(x => GRUPPE_MUSKELN(k).includes(x)));
      const unmoeglich = fehltAlle.filter(k => !machbar(k)), fehlt = fehltAlle.filter(k => machbar(k));
      const t1 = (unmoeglich.length ? ` Mit deiner Ausstattung nicht trainierbar: ${unmoeglich.map(gn).join(', ')}.` : '') + (fehlt.length ? ` Nicht eingeplant (passt nicht in die Zeit): ${fehlt.map(gn).join(', ')}.` : '');
      if (splitKey === 'gk') return t1 || selten.length ? `Mehrere Muskelgruppen an jedem Trainingstag; ein ausgefallener Tag fällt weniger ins Gewicht.${t1}${selten.length ? ` Nicht an jedem Tag: ${selten.map(gn).join(', ')}.` : ''}` : sp.plus;
      return sp.plus + t1; })(),
    minus: sp.minus, einheiten, wochensaetze: zaehl, vol, orient, gestrichen, haeufigkeit: haeufig, luecken: [...luecken], fehler, hinweise, bonusSaetze, extra, gekappt, bonusWeg: einheiten.reduce((s, e) => s + e.bonusWeg, 0) };
}
const PLATZ_NAME = { kniebeuge: 'Kniebeuge/Ausfallschritt', hueftbeuge: 'Hüftstreckung (Gesäß/Beinbeuger)', horizontal_druecken: 'Drücken horizontal (Brust)', vertikal_druecken: 'Drücken über Kopf (Schulter)', horizontal_ziehen: 'Rudern', vertikal_ziehen: 'Ziehen von oben (Latissimus)', rumpf: 'Rumpf', 'iso:arme': 'Arme (Isolation)', 'iso:bizeps': 'Bizeps', 'iso:trizeps': 'Trizeps', 'iso:schultern': 'Schultern (Isolation)', 'iso:hintere': 'hintere Schulter', 'iso:gesaess': 'Gesäß (Isolation)' };
const SLOT_GERAET = { vertikal_ziehen: 'Klimmzugstange oder Kabelzug/Latzug', horizontal_ziehen: 'Widerstandsband, Kurzhanteln, Kabelzug oder Langhantel im Rack (umgekehrtes Rudern)', vertikal_druecken: 'Kurzhanteln oder Langhantel', 'iso:arme': 'Kurzhanteln, Kabel oder Band', 'iso:bizeps': 'Kurzhanteln, Kabel oder Band', 'iso:trizeps': 'Kabel, Kurzhanteln oder Dips am Stuhl', 'iso:schultern': 'Kurzhanteln, Kabel oder Band', 'iso:hintere': 'Kurzhanteln, Kabel oder Maschine', hueftbeuge: 'Kurzhanteln/Langhantel oder eine Bank für Hip Thrusts' };
// Liefert { ok: ausführbare Vorschläge, nicht: verworfene mit Grund }; nie ein Vorschlag mit leeren oder zu dünnen Einheiten
function vorschlagsOptionen(c) {
  const n = arr(c.tage).length; if (!n) return { ok: [], nicht: [] };
  const alle = splitOptionen(n).filter(([, m]) => m <= n).map(([k, m]) => planVorschlag(c, k, m));
  const ok = alle.filter(o => !o.fehler.length); const nicht = alle.filter(o => o.fehler.length);
  if (c.erfahrung === 'einsteiger') ok.sort((a, b) => (a.key === 'gk' ? 0 : 1) - (b.key === 'gk' ? 0 : 1));
  return { ok: ok.slice(0, 4), nicht };
}
/* ---------- Entwurf: Vorschau vor dem Speichern bearbeiten (Übung tauschen, Sätze, Tag, entfernen, hinzufügen) ---------- */
let trPlanEntwurf = null;
function entwurfGeraete() { const c = trDaten().einrichtung || {}; return { ger: arr(c.geraete).length ? c.geraete : ['langhantel', 'kurzhantel', 'kabel', 'maschine', 'klimmzugstange', 'koerpergewicht'], nein: arr(c.unerwuenscht) }; }
function entwurfAlternativen(id, imTag) {
  const u = ueb(id); const { ger, nein } = entwurfGeraete(); const gr = uebGruppen(u);
  const kand = alleUebungen().filter(x => x.id !== id && !arr(imTag).includes(x.id) && !nein.includes(x.id) && (x.quelle === 'eigen' || uebVerfuegbar(x, ger)));
  const gleich = kand.filter(x => x.quelle !== 'eigen' && x.bewegungsmuster && x.bewegungsmuster === u.bewegungsmuster && (u.bewegungsmuster !== 'isolation' || uebGruppen(x).some(g => gr.includes(g))));
  const muskel = kand.filter(x => !gleich.includes(x) && x.quelle !== 'eigen' && uebGruppen(x).some(g => gr.includes(g)));
  const eigen = kand.filter(x => x.quelle === 'eigen');
  // Arbeitsübungen vor Technikübungen, dann alphabetisch
  const n = a => a.sort((p, q) => (istTechnik(p) ? 1 : 0) - (istTechnik(q) ? 1 : 0) || p.name.localeCompare(q.name, 'de'));
  return { gleich: n(gleich), muskel: n(muskel), eigen: n(eigen) };
}
function entwurfPruefen(ew) {
  const p = []; if (!ew.einheiten.length) p.push('Der Plan hat keine Einheit.');
  ew.einheiten.forEach((e, i) => { if (!e.uebungen.length) p.push(`Einheit ${i + 1} (${e.name || 'ohne Namen'}) hat keine Übung – Übung hinzufügen oder Einheit entfernen.`);
    e.uebungen.forEach(x => { const n = ueb(x.uebung).name; const f = zielFehlerAlle(x, ENTWURF_ZAHLEN);
      Object.keys(f).forEach(k => p.push(`Einheit ${i + 1}, ${n}: ${ZIEL_REGEL[k][2]} – ${f[k]}`)); }); });
  const tage = ew.einheiten.map(e => e.tag).filter(Boolean); const doppelt = tage.filter((t, i) => tage.indexOf(t) !== i);
  if (doppelt.length) p.push(`Zwei Einheiten am selben Tag (${[...new Set(doppelt)].map(k => (WOCHENTAGE.find(w => w[0] === k) || [])[1]).join(', ')}) – Tag ändern oder „flexibel“ wählen.`);
  return p;
}
function entwurfWocheHtml(ew) { return volumenHtml(planVolumen(ew.einheiten), (trDaten().einrichtung || {}).erfahrung); }
// Zusammenfassung oben: Zeit je Einheit und Wochensätze – immer aus dem aktuellen Entwurf berechnet
function entwurfSummeHtml(ew) {
  const c = trDaten().einrichtung || {}; const tn = k => (WOCHENTAGE.find(w => w[0] === k) || [])[1] || 'flexibel';
  return `<p class="klein" style="margin:.2em 0"><b>Aktueller Stand:</b> ${ew.einheiten.map(e => { const min = Math.round(einheitSek(e.uebungen) / 60); return `${esc(tn(e.tag))} ${esc(e.name)} ca. ${min} Min.${c.minuten && min * 60 > c.minuten * 60 + 120 ? ' (zu lang)' : ''}`; }).join(' · ') || 'keine Einheit'}</p>${volumenHtml(planVolumen(ew.einheiten), c.erfahrung, true)}`;
}
function entwurfHtml() {
  const ew = trPlanEntwurf; if (!ew) return ''; const c = trDaten().einrichtung || {}; const { ger, nein } = entwurfGeraete(); const probleme = entwurfPruefen(ew);
  const opt = (l, sel) => l.map(x => `<option value="${esc(x.id)}" ${x.id === sel ? 'selected' : ''}>${esc(x.name)}${istTechnik(x) ? ' (Technikübung)' : ''}</option>`).join('');
  const zahl = (te, ei, ui, wert, ext) => { const x = (ew.einheiten[ei] || { uebungen: [] }).uebungen[ui] || {}; const fe = zielFehlerAlle(x, ENTWURF_ZAHLEN)[te];
    return `<input type="number" inputmode="numeric" data-te="${te}" data-e="${ei}" data-u="${ui}" value="${wert == null ? '' : esc(wert)}" ${fe ? 'aria-invalid="true"' : ''} ${ext}>${feldFehlerHtml(fe)}`; };
  return `<section class="karte entwurf" id="tr-entwurf"><h2 style="margin-top:0">Vorschau bearbeiten</h2>
    <p class="leise klein">Noch nichts ist gespeichert. Tausche Übungen, ändere Sätze, Tage und Pausen – erst „Als neuen Plan anlegen“ speichert. Bestehende Pläne bleiben unverändert.</p>
    <div id="te-summe" class="flaeche" aria-live="polite">${entwurfSummeHtml(ew)}</div>
    <label class="feld"><span>Planname</span><input data-te="name" value="${esc(ew.name)}" maxlength="60"></label>
    ${ew.einheiten.map((e, ei) => { const typ = tagTyp(e.name); const imTag = e.uebungen.map(x => x.uebung);
      const dazu = alleUebungen().filter(x => !imTag.includes(x.id) && !nein.includes(x.id) && (x.quelle === 'eigen' || (uebVerfuegbar(x, ger) && uebGruppen(x).some(g => TAG_GRUPPEN[typ].includes(g))))).sort((p, q) => p.name.localeCompare(q.name, 'de'));
      return `<fieldset class="te-einheit"><legend>Einheit ${ei + 1}</legend>
      <div class="zeile"><label class="feld"><span>Name</span><input data-te="e-name" data-e="${ei}" value="${esc(e.name)}" maxlength="40"></label>
        <label class="feld"><span>Tag</span><select data-te="e-tag" data-e="${ei}"><option value="">flexibel</option>${WOCHENTAGE.map(([k, n2]) => `<option value="${k}" ${e.tag === k ? 'selected' : ''}>${n2}${arr(c.tage).includes(k) ? '' : ' (nicht verfügbar)'}</option>`).join('')}</select></label></div>
      <p class="leise klein" data-te-min="${ei}">ca. ${Math.round(einheitSek(e.uebungen) / 60)} Min. · ${e.uebungen.length} Übung${e.uebungen.length === 1 ? '' : 'en'}${c.minuten && einheitSek(e.uebungen) > c.minuten * 60 + 120 ? ` · <b>länger als ${esc(c.minuten)} Min.</b>` : ''}</p>
      <ol class="te-liste">${e.uebungen.map((x, ui) => { const alt = entwurfAlternativen(x.uebung, imTag); const zeit = istZeit(x);
        return `<li class="te-ueb"><div class="te-kopf"><b>${esc(ueb(x.uebung).name)}</b>${anleitungsKnopf('tr', x.uebung, x.variante, true)}</div>
        ${istTechnik(ueb(x.uebung)) ? '<p class="hinweis klein" style="margin:.2em 0">Technikübung: gut zum Lernen und Aufwärmen, für Geübte kaum Muskelaufbaureiz.</p>' : ''}${arr(ueb(x.uebung).voraussetzung).length ? `<p class="leise klein" style="margin:.2em 0">Braucht: ${esc(arr(ueb(x.uebung).voraussetzung).map(vorausName).join(', '))}</p>` : ''}
        ${x._getauscht ? `<p class="leise klein" style="margin:.2em 0">${esc(tauschUnterschied(x._getauscht, x.uebung))}</p>` : ''}
        ${istZeit(x) && zeitStart(x.uebung).vorschlag ? `<p class="leise klein" style="margin:.2em 0">Haltezeit: allgemeiner Startvorschlag ${ZEIT_START.von}–${ZEIT_START.bis} s${x.je_seite ? ' je Seite' : ''} – nicht für dich ermittelt (die Quellen nennen keine Zeit; abgeleitet aus 20–45 s bei ähnlichen Halteübungen). Nur so lange halten, wie die Ausführung sauber bleibt.</p>` : ''}
        <div class="te-felder"><label class="feld"><span>Sätze</span>${zahl('saetze', ei, ui, x.saetze, 'min="1" max="10" step="1"')}</label>
        ${zeit ? `<label class="feld"><span>Sek.${x.je_seite ? ' je Seite' : ''} von</span>${zahl('sek_von', ei, ui, x.sek_von, 'min="5" max="600" step="5"')}</label><label class="feld"><span>bis</span>${zahl('sek_bis', ei, ui, x.sek_bis, 'min="5" max="600" step="5"')}</label>`
          : `<label class="feld"><span>Wdh. von</span>${zahl('wdh_von', ei, ui, x.wdh_von, 'min="1" max="50"')}</label><label class="feld"><span>bis</span>${zahl('wdh_bis', ei, ui, x.wdh_bis, 'min="1" max="50"')}</label>`}
        <label class="feld"><span>Pause s (optional)</span>${zahl('pause_s', ei, ui, x.pause_s, 'min="0" max="600" step="15"')}</label></div>
        <div class="te-aktion"><label class="feld"><span>Tauschen gegen</span><select data-te="tausch" data-e="${ei}" data-u="${ui}"><option value="">${alt.gleich.length + alt.muskel.length + alt.eigen.length ? '– Alternative wählen –' : 'keine weitere Alternative mit deiner Ausstattung'}</option>${alt.gleich.length ? `<optgroup label="Gleiches Bewegungsmuster">${opt(alt.gleich)}</optgroup>` : ''}${alt.muskel.length ? `<optgroup label="Gleiche Muskelgruppe – anderer Schwerpunkt">${opt(alt.muskel)}</optgroup>` : ''}${alt.eigen.length ? `<optgroup label="Eigene Übungen">${opt(alt.eigen)}</optgroup>` : ''}</select></label>
          <label class="wahl-chip"><input type="checkbox" data-te="zeit" data-e="${ei}" data-u="${ui}" ${zeit ? 'checked' : ''}> nach Zeit</label>
          <button class="klein still" data-a="tr-te-weg" data-v="${ei}:${ui}">Entfernen</button></div></li>`; }).join('')}</ol>
      ${e.uebungen.length ? '' : '<p class="hinweis warn klein">Diese Einheit ist leer.</p>'}
      <div class="te-aktion"><label class="feld"><span>Übung hinzufügen</span><select data-te="dazu" data-e="${ei}"><option value="">– wählen –</option>${opt(dazu)}</select></label>
        <button class="klein still" data-a="tr-te-einheit-weg" data-v="${ei}">Einheit entfernen</button></div></fieldset>`; }).join('')}
    <div id="te-woche">${entwurfWocheHtml(ew)}</div>
    ${ew.hinweise && ew.hinweise.length ? `<p class="hinweis klein">${ew.hinweise.map(esc).join('<br>')}</p>` : ''}
    <div id="te-probleme">${probleme.length ? `<div class="hinweis warn klein"><b>Noch nicht speicherbar:</b><br>${probleme.map(esc).join('<br>')}</div>` : ''}</div>
    <div class="knopfreihe"><button class="haupt" data-a="tr-te-anlegen" ${probleme.length ? 'disabled' : ''}>Als neuen Plan anlegen (inaktiv)</button><button data-a="tr-te-verwerfen">Entwurf verwerfen</button></div></section>`;
}
// Zahlenfelder: schon beim Tippen nachrechnen (ohne die Felder neu zu zeichnen) und beim Verlassen noch einmal
const ENTWURF_ZAHLEN = ['saetze', 'wdh_von', 'wdh_bis', 'sek_von', 'sek_bis', 'pause_s'];
/* Sichtbarer Wert = gespeicherter Entwurfswert: nichts wird gerundet, begrenzt oder durch einen alten Wert ersetzt.
   Ein leeres Feld ist leer (null); ungültige Werte bleiben stehen und sperren „Als neuen Plan anlegen“. */
function entwurfZahlUebernehmen(el, x, te, ei) {
  const roh = String(el.value).replace(',', '.').trim(); x[te] = roh === '' ? null : Number(roh);
  if (el.validity && el.validity.badInput) x[te] = NaN;   // z. B. „1e“ – Browser liefert value '' trotz Eingabe
  const f = zielFehlerAlle(x, ENTWURF_ZAHLEN); const li = el.closest('.te-ueb');
  if (li) li.querySelectorAll('input[data-te]').forEach(i2 => { if (ENTWURF_ZAHLEN.includes(i2.dataset.te)) feldFehlerZeigen(i2, f[i2.dataset.te] || ''); });
  entwurfZahlAktualisieren(ei);
}
document.addEventListener('input', ev => { const el = ev.target; const te = el && el.dataset && el.dataset.te; if (!te || !trPlanEntwurf || !ENTWURF_ZAHLEN.includes(te)) return;
  const ei = Number(el.dataset.e); const e = trPlanEntwurf.einheiten[ei]; const x = e && e.uebungen[Number(el.dataset.u)]; if (x) entwurfZahlUebernehmen(el, x, te, ei); });
// Was sich beim Tausch ändert: Bewegungsmuster und Hauptmuskeln aus den Übungsnotizen – „gleichwertig“ ist ein Tausch nur bei gleichem Muster
function tauschUnterschied(vonId, nachId) {
  const a = ueb(vonId), b = ueb(nachId); const mn = l => arr(l).map(m => MUSKEL_NAME[m] || m).join(', ') || '–'; const t = [];
  const muster = { horizontal_druecken: 'Drücken nach vorn', vertikal_druecken: 'Drücken über Kopf', horizontal_ziehen: 'Rudern', vertikal_ziehen: 'Ziehen von oben', kniebeuge: 'Kniebeuge', ausfallschritt: 'Ausfallschritt', hueftbeuge: 'Hüftstreckung', isolation: 'Isolation', rumpf: 'Rumpf' };
  if (a.bewegungsmuster !== b.bewegungsmuster) t.push(`anderes Bewegungsmuster (${muster[b.bewegungsmuster] || b.bewegungsmuster || '?'} statt ${muster[a.bewegungsmuster] || a.bewegungsmuster || '?'})`);
  if (mn(a.muskeln_haupt) !== mn(b.muskeln_haupt)) t.push(`Hauptmuskeln jetzt ${mn(b.muskeln_haupt)} statt ${mn(a.muskeln_haupt)}`);
  if (istTechnik(b)) t.push('Technikübung – kaum Muskelaufbaureiz für Geübte');
  return t.length ? `Getauscht: ${a.name} → ${b.name}. Nicht gleichwertig: ${t.join('; ')}. Das Wochenvolumen oben ist schon angepasst.` : `Getauscht: ${a.name} → ${b.name} (gleiches Muster, gleiche Hauptmuskeln).`;
}
function entwurfNeuZeichnen() { if (typeof zeigerAktiv !== 'undefined' && zeigerAktiv) return nachTipp(entwurfNeuZeichnen); const el = $('#tr-entwurf'); if (!el) { route(); return; } el.outerHTML = entwurfHtml(); }
function entwurfZahlAktualisieren(ei) {
  const ew = trPlanEntwurf; const c = trDaten().einrichtung || {}; const e = ew.einheiten[ei]; const m = $(`[data-te-min="${ei}"]`);
  if (m && e) m.innerHTML = `ca. ${Math.round(einheitSek(e.uebungen) / 60)} Min. · ${e.uebungen.length} Übung${e.uebungen.length === 1 ? '' : 'en'}${c.minuten && einheitSek(e.uebungen) > c.minuten * 60 + 120 ? ` · <b>länger als ${esc(c.minuten)} Min.</b>` : ''}`;
  const w = $('#te-woche'); if (w) w.innerHTML = entwurfWocheHtml(ew); const su = $('#te-summe'); if (su) su.innerHTML = entwurfSummeHtml(ew);
  const p = entwurfPruefen(ew); const pe = $('#te-probleme'); if (pe) pe.innerHTML = p.length ? `<div class="hinweis warn klein"><b>Noch nicht speicherbar:</b><br>${p.map(esc).join('<br>')}</div>` : '';
  const k = $('[data-a="tr-te-anlegen"]'); if (k) k.disabled = p.length > 0;
}
document.addEventListener('change', ev => {
  const el = ev.target; const te = el && el.dataset && el.dataset.te; if (!te || !trPlanEntwurf) return;
  const ew = trPlanEntwurf; const ei = Number(el.dataset.e); const ui = Number(el.dataset.u); const e = ew.einheiten[ei]; const x = e && e.uebungen[ui];
  if (te === 'name') { ew.name = el.value.trim().slice(0, 60) || ew.name; return; }
  if (te === 'e-name' && e) { e.name = el.value.trim().slice(0, 40) || e.name; return; }
  if (te === 'e-tag' && e) { e.tag = el.value; entwurfZahlAktualisieren(ei); return; }
  if (ENTWURF_ZAHLEN.includes(te) && x) { entwurfZahlUebernehmen(el, x, te, ei); return; }
  if (te === 'zeit' && x) { if (el.checked) { const zs = zeitStart(x.uebung); x.messung = 'zeit'; x.sek_von = x.sek_von || zs.von; x.sek_bis = x.sek_bis || zs.bis; } else { x.messung = 'wdh'; if (!x.wdh_von) { x.wdh_von = 8; x.wdh_bis = 12; } } entwurfNeuZeichnen(); return; }
  if (te === 'tausch' && x && el.value) { const u = ueb(el.value); const neu = uebEintrag(u, x.saetze, !!x.aufwaerm, []); neu.saetze = x.saetze; neu.aufwaerm = x.aufwaerm; if (x.pause_s != null) neu.pause_s = x.pause_s; delete neu._iso; delete neu._fokus; delete neu._bonus; neu._getauscht = x._getauscht || x.uebung; e.uebungen[ui] = neu; entwurfNeuZeichnen(); return; }
  if (te === 'dazu' && e && el.value) { const neu = uebEintrag(ueb(el.value), (trDaten().einrichtung || {}).erfahrung === 'einsteiger' ? 2 : 3, !e.uebungen.length, []); delete neu._iso; delete neu._fokus; delete neu._bonus; e.uebungen.push(neu); entwurfNeuZeichnen(); return; }
});
function trEinrichtungHtml() {
  const t = trDaten(); const c = t.einrichtung || {};
  const chk = (name, wert, an, text) => `<label class="wahl-chip"><input type="checkbox" name="${name}" value="${wert}" ${an ? 'checked' : ''}> ${text}</label>`;
  const tage = arr(c.tage); const n = tage.length || Number(c.tage_anzahl) || 0;
  const opts = vorschlagsOptionen(c);
  return `<p class="klein"><a class="knopf still klein" href="#/training">${ico('zurueck', 'klein')} Training</a></p><h1>Trainingseinrichtung</h1>
  <p class="leise klein">Alles ist freiwillig und jederzeit änderbar. Es bleibt nur auf diesem Gerät. Eigene Pläne und Training ohne Vorschläge bleiben möglich – ein Vorschlag ersetzt nie deinen Plan.</p>
  ${entwurfHtml()}
  <form id="tr-einr" class="karte einr-kompakt">
    <div class="einr-kopf"><label class="feld"><span>Ziel</span><select name="ziel">${[['', '–'], ['muskelaufbau', 'Muskelaufbau'], ['kraft', 'Kraft'], ['fitness', 'allgemeine Fitness'], ['kombi', 'Kombination']].map(([v, t2]) => `<option value="${v}" ${c.ziel === v ? 'selected' : ''}>${t2}</option>`).join('')}</select></label>
      <label class="feld"><span>Erfahrung</span><select name="erfahrung">${[['', '–'], ['einsteiger', 'Einsteiger (< 1 Jahr)'], ['fortgeschritten', 'Fortgeschritten'], ['erfahren', 'Erfahren']].map(([v, t2]) => `<option value="${v}" ${c.erfahrung === v ? 'selected' : ''}>${t2}</option>`).join('')}</select></label>
</div>
    <fieldset><legend class="tage-legende"><span>Trainingstage</span><label class="min-feld"><input name="minuten" type="number" min="20" max="180" step="5" inputmode="numeric" value="${esc(c.minuten || '')}" aria-label="Minuten pro Einheit"> Min. pro Einheit</label></legend><div class="tage-zeile">${WOCHENTAGE.map(([k, n2]) => `<label class="tag-chip"><input type="checkbox" name="tage" value="${k}" ${tage.includes(k) ? 'checked' : ''}><span>${esc(n2.slice(0, 2))}</span></label>`).join('')}</div></fieldset>
    <fieldset><legend>Ort und Geräte <select name="ort" aria-label="Ort" class="ort-wahl">${[['', '–'], ['studio', 'Studio'], ['zuhause', 'Zuhause'], ['beides', 'beides']].map(([v, t2]) => `<option value="${v}" ${c.ort === v ? 'selected' : ''}>${t2}</option>`).join('')}</select></legend>
      <div class="chips-wrap kompakt-chips">${TR_GERAETE.map(([k, n2]) => chk('geraete', k, arr(c.geraete).includes(k), n2)).join('')}</div></fieldset>
    <details class="klein mehr-optionen"><summary>Mehr Optionen <span class="leise">(${[arr(c.schwerpunkte).length ? arr(c.schwerpunkte).length + ' Schwerpunkt' + (arr(c.schwerpunkte).length === 1 ? '' : 'e') : 'Schwerpunkte', arr(c.unerwuenscht).length ? arr(c.unerwuenscht).length + ' unerwünscht' : 'unerwünschte Übungen', 'Hilfsmittel, Cardio, Beschwerden'].join(', ')})</span></summary>
    <fieldset><legend>Schwerpunkte <span class="leise klein">(optional: etwas mehr Volumen)</span></legend><div class="chips-wrap kompakt-chips">${MUSKEL_GRUPPEN.map(([k, n2]) => chk('schwerpunkte', k, arr(c.schwerpunkte).includes(k), n2)).join('')}</div></fieldset>
    ${unerwuenschtFeldHtml(arr(c.unerwuenscht))}
      <p class="klein" style="margin:.6em 0 .2em"><b>Außerdem vorhanden?</b> <span class="leise">Manche Körpergewichtsübungen brauchen etwas Sicheres zum Abstützen oder Fixieren.</span></p>
      <div class="chips-wrap">${TR_VORAUS.map(([k, n2]) => chk('geraete', k, arr(c.geraete).includes(k), n2)).join('')}</div>
      ${(() => { const ger = arr(c.geraete); if (!ger.length) return ''; const fehlt = {}; (K.uebungen || []).forEach(u => arr(u.voraussetzung).forEach(req => { if (!vorausErfuellt(req, ger)) (fehlt[req] = fehlt[req] || []).push(u.name); }));
        const z = Object.entries(fehlt).map(([req, l]) => `${vorausName(req)}: ${l.join(', ')}`); return z.length ? `<p class="leise klein">Damit kämen dazu – ${esc(z.join(' · '))}.</p>` : ''; })()}
      <p class="leise klein">Ein Schwerpunkt bedeutet etwas mehr Volumen für diese Gruppe – das ist etwas anderes als stagnierende Leistung oder Beschwerden.</p>
      <fieldset><legend>Cardio</legend><div class="zeile"><label class="feld"><span>Interesse</span><select name="cardio">${[['', '–'], ['nein', 'nein'], ['ja', 'ja']].map(([v, t2]) => `<option value="${v}" ${(c.cardio || '') === v ? 'selected' : ''}>${t2}</option>`).join('')}</select></label><label class="feld"><span>Art</span><input name="cardio_art" value="${esc(c.cardio_art || '')}" placeholder="z. B. Rad, Laufen"></label><label class="feld"><span>Min./Woche</span><input name="cardio_min" type="number" min="0" step="10" value="${esc(c.cardio_min || '')}" style="width:6em"></label></div></fieldset>
      <label class="feld"><span>Einschränkungen oder Beschwerden (nur als Notiz)</span><input name="einschraenkungen" value="${esc(c.einschraenkungen || '')}"></label></details>
    <button class="haupt" type="submit">Speichern und Vorschläge zeigen</button></form>
  ${t.plaene.some(p => p.art === 'historisch') ? '' : `<p class="hinweis klein">Du hast schon einen eigenen Plan als Datei? <a href="#/training/plaene">Training → Pläne → „Eigenen Plan importieren“</a> – danach erscheint er hier als „Deinen gespeicherten Plan verwenden“.</p>`}
  ${t.plaene.filter(p => p.art === 'historisch').map(p => `<section class="karte"><h3 style="margin-top:0">Deinen gespeicherten Plan verwenden: ${esc(p.name)}</h3>
    <p class="klein">${p.einheiten.length} Einheiten${p.einheiten.some(pe => pe.tag) ? ' an ' + esc(p.einheiten.map(pe => (WOCHENTAGE.find(w => w[0] === pe.tag) || [])[1]).filter(Boolean).join(', ')) : ''}. Referenzgewichte sind historische Angaben, keine aktuell bestätigten Leistungen.</p>
    <div class="knopfreihe">${p.aktiv ? '<span class="chip gut">aktiv</span>' : `<button class="haupt klein" data-a="tr-plan-aktiv" data-v="${esc(p.id)}">Diesen Plan verwenden</button>`}<a class="knopf klein" href="#/training/plan/${esc(p.id)}">Ansehen und anpassen</a><button class="klein" data-a="tr-plan-kopie" data-v="${esc(p.id)}">Als eigene Variante kopieren</button></div></section>`).join('')}
  ${(() => { const idx = WOCHENTAGE.map(w => w[0]).map((k, i) => tage.includes(k) ? i : -1).filter(i => i >= 0); let lauf = 1, max = idx.length ? 1 : 0; for (let i = 1; i < idx.length; i++) { lauf = idx[i] === idx[i - 1] + 1 ? lauf + 1 : 1; max = Math.max(max, lauf); }
    return max >= 4 ? `<p class="hinweis klein"><b>${max} Tage am Stück:</b> möglich – die Vorschläge wechseln die Muskelgruppen von Tag zu Tag (z. B. Ober-/Unterkörper), damit derselbe Muskel nicht an zwei Tagen hintereinander schwer belastet wird. Nachteil: kaum ganze Ruhetage in diesem Block; bei ungewöhnlicher Ermüdung oder Beschwerden darf ein Tag ausfallen oder leichter sein – die nächste Einheit bleibt dann einfach die nächste.</p>` : ''; })()}
  ${n ? (() => { const tn = k => (WOCHENTAGE.find(w => w[0] === k) || [])[1] || ''; const gn = k => (MUSKEL_GRUPPEN.find(g => g[0] === k) || [])[1] || k;
    const lu = [...new Set(opts.ok.concat(opts.nicht).flatMap(o => o.luecken))]; const prio = arr(c.schwerpunkte);
    // 2.44.1: Ergebnis kompakt – jeder Vorschlag eine zugeklappte Karte mit einer Zeile Wochensätze; Erklärung aufklappbar
    const vsZeile = o => { const zm = typeof ZIEL_MUSKELN !== 'undefined' ? ZIEL_MUSKELN : Object.keys(MUSKEL_NAME); const d = m => (o.vol[m] || {}).d || 0; const w = zm.map(d);
      const unter = zm.filter(m => d(m) < 8); const zeit = o.einheiten.some(e => arr(e.gekuerzt).length);
      return unter.length ? `${unter.length > 3 ? unter.length + ' Muskeln' : unter.map(m => MUSKEL_NAME[m] || m).join('/')} unter 8${zeit ? ' (Zeit)' : ''}` : `alle Muskeln ${Math.min(...w)}–${Math.max(...w)} Sätze`; };
    return `<h2>Vorschläge für ${n} verfügbare Tag${n === 1 ? '' : 'e'}</h2><details class="klein vs-erklaerung"><summary>Wie entstehen die Vorschläge?</summary><p class="leise klein">Verfügbare Tage sind nicht automatisch nötige Krafttage: Manche Vorschläge nutzen weniger Tage, die übrigen bleiben frei oder für Mobility. Bei gleichem Wochenvolumen sind die Aufteilungen für Muskelaufbau etwa gleichwertig – entscheidend sind Tage, Zeit und was du durchhältst. Übungen nur aus der geprüften Bibliothek (${(K.uebungen || []).length} Übungen). Gespeichert wird erst nach der bearbeitbaren Vorschau.</p></details>
    ${lu.length ? `<div class="hinweis warn klein"><b>Mit deiner Ausstattung nicht abgedeckt:</b> ${esc(lu.map(s => PLATZ_NAME[s] || s).join(', '))}. Die Bibliothek hat dafür keine Übung, die nur mit deinen Geräten geht – es wird keine erfunden.${lu.some(s => SLOT_GERAET[s]) ? ` Möglich wäre es mit: ${esc(lu.filter(s => SLOT_GERAET[s]).map(s => SLOT_GERAET[s]).join('; '))} – kein Kauf nötig, nur als Hinweis.` : ''}</div>` : ''}
    ${arr(c.geraete).length && arr(c.geraete).every(g => g === 'koerpergewicht') && c.erfahrung !== 'einsteiger' ? '<p class="leise klein">Grenze reinen Körpergewichtstrainings: Für Fortgeschrittene steigt der Reiz vor allem über schwerere Varianten (einbeinig, langsamere Bewegung, größerer Bewegungsumfang) – nicht nur über immer mehr Wiederholungen. Ohne Zuggerät bleibt der Rücken (außer Rückenstrecker) untrainiert.</p>' : ''}
    ${opts.ok.length ? '' : '<div class="hinweis warn klein"><b>Kein vollständiger Plan möglich:</b> Mit diesen Angaben hätte jede Aufteilung leere oder zu dünne Einheiten. Mehr Geräte wählen, unerwünschte Übungen reduzieren oder einen eigenen Plan anlegen.</div>'}
    ${opts.ok.map((o, oi) => `<details class="karte vs-karte"><summary><b>${esc(o.name)}</b><span class="vs-zeile">${esc(o.einheiten.map(e => (tn(e.tag) || 'flex').slice(0, 2)).join(' '))} · ${Math.max(...o.einheiten.map(e => e.minuten))} Min. · ${esc(vsZeile(o))}</span></summary>
      <p class="klein leise" style="margin:.4em 0 0">${esc(o.untertitel)}</p>
      <p class="klein">${o.einheiten.map(e => `<b>${esc(tn(e.tag) || 'flexibel')}</b> ${esc(e.name)}`).join(' · ')}${arr(c.tage).filter(k => !o.tage.includes(k)).length ? ` · frei: ${esc(arr(c.tage).filter(k => !o.tage.includes(k)).map(tn).join(', '))}` : ''}</p>
      <p class="klein">+ ${esc(o.plus)}<br>− ${esc(o.minus)}</p>
      <p class="leise klein">Pro Woche trainiert: ${MUSKEL_GRUPPEN.filter(([k]) => o.haeufigkeit[k]).map(([k, n2]) => `${n2} ${o.haeufigkeit[k]}×`).join(' · ') || '–'}</p>
      ${o.einheiten.map(e => `<details class="klein"><summary><b>${esc(e.name)}</b> · ca. ${e.minuten} Min. · ${e.uebungen.length} Übungen</summary><ul class="anl-liste">${e.uebungen.map(x => `<li><span>${esc(ueb(x.uebung).name)}: ${x.saetze} × ${istZeit(x) ? 'Haltezeit (Sek. selbst wählen)' : x.wdh_von + '–' + x.wdh_bis} · Pause ${x.pause_s} s</span>${anleitungsKnopf('tr', x.uebung, x.variante, true)}</li>`).join('')}</ul>${e.gekuerzt.length ? `<p class="leise">Wegen der Zeitvorgabe: ${esc(e.gekuerzt.join(', '))}</p>` : ''}</details>`).join('')}
      ${volumenHtml(o.vol, c.erfahrung)}
      ${prio.length ? `<p class="leise klein">Schwerpunkt ${esc(prio.map(gn).join(', '))}: ${o.bonusSaetze} Zusatzsätze${o.extra ? ` und ${o.extra} Zusatzübung${o.extra === 1 ? '' : 'en'}` : ''} pro Woche; direkt jetzt ${esc(prio.map(g => `${gn(g)} ${gruppeDirekt(o.vol, g)}`).join(', '))} Wochensätze.${o.bonusWeg ? ` ${o.bonusWeg} weitere passten nicht in ${esc(c.minuten)} Min.` : ''}${o.gekappt ? ` ${o.gekappt} weitere nicht eingeplant: Die Gruppe liegt schon über dem Orientierungswert von ca. ${o.orient} direkten Sätzen für deine Erfahrung – darüber bringt mehr in Studien abnehmend Zusatznutzen. Keine feste Grenze, im Entwurf erhöhbar.` : ''}${o.gestrichen ? ` ${o.gestrichen} Isolationssätze gekürzt, weil ein Muskel ohnehin viele Sätze hatte.` : ''}${prio.some(g => !o.haeufigkeit[g]) ? ' Für ' + esc(prio.filter(g => !o.haeufigkeit[g]).map(gn).join(', ')) + ' gibt es mit deiner Ausstattung keine passende Übung.' : ''}</p>` : ''}
      ${o.hinweise.length ? `<p class="hinweis klein">${o.hinweise.map(esc).join('<br>')}</p>` : ''}
      <button class="klein haupt" data-a="tr-vorschlag-entwurf" data-v="${oi}">Ansehen und anpassen</button></details>`).join('')}
    ${opts.nicht.length ? `<details class="karte klein"><summary>Nicht angeboten (${opts.nicht.length})</summary><ul>${opts.nicht.map(o => `<li><b>${esc(o.name)}</b>: ${esc(o.fehler.join('; '))}</li>`).join('')}</ul><p class="leise">Solche Vorschläge hätten leere oder zu dünne Einheiten und werden deshalb nicht als Plan angeboten.</p></details>` : ''}
    ${c.cardio === 'ja' ? `<p class="hinweis klein"><b>Cardio:</b> getrennt protokolliert. Als Ableitung aus Studien: Radfahren stört Kraftzuwächse weniger als Laufen; an Krafttagen am besten nach dem Krafttraining oder mit einigen Stunden Abstand. Trainingskalorien werden nicht automatisch zum Ernährungsbudget addiert – Schätzungen von Uhren und Formeln weichen oft über 20 % ab.</p>` : ''}`; })() : '<p class="leise">Trainingstage wählen, dann erscheinen Vorschläge.</p>'}`;
}

/* ---------- Pläne und Verlauf (Unterreiter im Training) ---------- */
let trImportObj = null; let trImportCode = '';
/* ---------- Plan-Code: private Übergabe ohne Datei ----------
   Kompakter, komprimierter Plan im Link-Fragment (#/plan-import/…) oder als kopierbarer Text „FITOMAT-PLAN1:…“.
   Das Fragment wird vom Browser nie an den Server gesendet; die App entfernt es sofort aus der Adresse und der Verlaufsseite.
   Es wird nichts hochgeladen und nichts gespeichert, bevor du in der Vorschau „Plan übernehmen“ tippst. */
const PLANCODE_PREFIX = 'FITOMAT-PLAN1:';
const AW_ERSTE = [{ pct: 50, wdh: '8–10' }, { pct: 70, wdh: '5' }, { pct: 80, wdh: '1–2' }], AW_WEITERE = [{ pct: 50, wdh: '6–8' }];
function planKompaktErweitern(k) {
  // 2.47: v2 = vollständige Plan-Datei (Trainingsblock mit Wochen, Wechselplätzen, Modi)
  if (k && k.v === 2 && k.o && k.o.art === 'fitomat-trainingsplan') return k.o;
  if (!k || k.v !== 1 || !Array.isArray(k.d)) throw new Error('Unbekannter oder beschädigter Plan-Code.');
  return { art: 'fitomat-trainingsplan', schema: 1, import_id: k.id, unerwuenschte_uebungen: arr(k.x), plan: { name: k.n, art: k.a || 'eigen', hinweis: k.h || (k.a === 'historisch' ? 'Originalplan übernommen. Gewichte sind historische Startwerte, keine bestätigten Leistungen.' : '') },
    einstellungen: { aufwaermen_text: k.w || 'Erste Übung: ca. 50 % × 8–10, 70 % × 5, 80 % × 1–2. Weitere Übungen: ca. 50 % × 6–8. Persönliche Vorgehensweise; Gewichte werden auf die Gewichtsschritte des Geräts gerundet.' }, uebungen: [],
    // Ab 2.27 optional angehängt: Aufwärmsätze (+1), Pause in s, Seitenpause (+1) – ältere Codes ohne diese Felder bleiben gültig
    routinen: k.d.map(([key, name, ex]) => ({ key, name, uebungen: ex.map(([id, s, kg, fl, va, gh, no, wv, wb, aw1, ps, sp1, so]) => { const aw = aw1 ? aw1 - 1 : fl & 2 ? 3 : 1;
      return Object.assign({ uebung: id, aufwaerm: aw }, aw ? { aufwaerm_schema: fl & 2 ? AW_ERSTE : AW_WEITERE } : {}, { saetze: s || null, wdh_von: wv || 10, wdh_bis: wb || wv || 10, pause_s: ps || 150, ziel_rir: 'ca. 1–2' },
      kg ? { referenz_kg: kg } : {}, s ? {} : { saetze_offen: true }, fl & 1 ? { je_seite: true } : {}, fl & 4 ? { optional: true } : {}, va ? { variante: va } : {}, gh ? { gewicht_hinweis: gh } : {}, no ? { notiz: no } : {}, sp1 ? { seiten_pause_s: sp1 - 1 } : {}, so ? { saetze_optional: so } : {}); }) })),
    einheiten: k.d.map(([key]) => ({ routine: key, tag: WOCHENTAGE.some(w => w[0] === key) ? key : '' })) };
}
// Umkehrung (für die lokale Erzeugung eines Codes aus einer Plan-Datei): eigene Übungen werden auf Bibliotheksübungen abgebildet
function planKompakt(obj) {
  if (obj && obj.plan && obj.plan.block) return { v: 2, o: obj };
  const map = trImportZuordnung(obj); const def = id => arr(obj.uebungen).find(u => u.id === id) || {};
  return Object.assign({ v: 1, id: obj.import_id, n: obj.plan.name, a: obj.plan.art, x: arr(obj.unerwuenschte_uebungen) }, obj.plan.hinweis && obj.plan.art !== 'historisch' ? { h: obj.plan.hinweis } : {}, {
    d: obj.routinen.map(r => [r.key, r.name, r.uebungen.map(x => { const d = def(x.uebung); const fl = (x.je_seite ? 1 : 0) | (arr(x.aufwaerm_schema).length > 1 ? 2 : 0) | (x.optional ? 4 : 0); const awStd = fl & 2 ? 3 : 1; const aw = x.aufwaerm == null ? awStd : Number(x.aufwaerm);
      const e = [map[x.uebung] || x.uebung, x.saetze_offen ? 0 : (Number(x.saetze) || 0), x.referenz_kg || 0, fl, x.variante || (map[x.uebung] ? d.bibliothek_variante || '' : ''), x.gewicht_hinweis || '', x.notiz || '', x.wdh_von !== 10 ? x.wdh_von : 0, x.wdh_bis !== x.wdh_von ? x.wdh_bis : 0, aw !== awStd ? aw + 1 : 0, Number(x.pause_s) && Number(x.pause_s) !== 150 ? Number(x.pause_s) : 0, x.seiten_pause_s != null && x.seiten_pause_s !== '' ? Number(x.seiten_pause_s) + 1 : 0, Number(x.saetze_optional) || 0];
      while (e.length > 4 && !e[e.length - 1]) e.pop(); return e; })]) });
}
const b64url = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function planCodeErzeugen(obj) { const daten = new TextEncoder().encode(JSON.stringify(planKompakt(obj))); const z = new Uint8Array(await new Response(new Blob([daten]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()); let s = ''; for (let i = 0; i < z.length; i += 8192) s += String.fromCharCode(...z.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
async function planCodeLesen(text) {
  const t = String(text || '').trim(); if (t.startsWith('{')) { const o = JSON.parse(t); return o.v === 1 || o.v === 2 ? planKompaktErweitern(o) : o; }
  // 2.47: große Pläne kommen in mehreren Teilen (2.<Teil>.<Anzahl>.<Kennung>.<Daten>); Teile werden bis zum letzten nur vorübergehend gemerkt
  const tl = planTeileSammeln(t); if (tl && tl.fehlt) { const e = new Error(`Teil ${tl.da} von ${tl.n} gelesen`); e.teil = tl; throw e; }
  const m = tl ? [null, tl.code] : t.match(/(?:FITOMAT-PLAN1:|plan-import\/)([A-Za-z0-9_-]+)/) || t.match(/^([A-Za-z0-9_-]{40,})$/); if (!m) throw new Error('Kein Plan-Code gefunden.');
  if (!('DecompressionStream' in window)) throw new Error('Dieser Browser kann den Plan-Code nicht entpacken (auf dem iPhone ab iOS 16.4).');
  const b = m[1].replace(/-/g, '+').replace(/_/g, '/'); const bin = Uint8Array.from(atob(b + '==='.slice((b.length + 3) % 4)), c => c.charCodeAt(0));
  const txt = await new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
  trImportCode = m[1]; return planKompaktErweitern(JSON.parse(txt));
}
const PLANTEILE_KEY = 'fitomat-planteile';
const planCodeKennung = s => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h.toString(36); };
// Code in Teile zerlegen, die jeweils sicher in einen QR-Code passen (kleine Codes bleiben ein Teil)
function planCodeTeile(code, max = 1800) { if (code.length <= 2300) return [code]; const n = Math.ceil(code.length / max); const g = Math.ceil(code.length / n); const k = planCodeKennung(code);
  return [...Array(n)].map((_, i) => `2.${i + 1}.${n}.${k}.${code.slice(i * g, (i + 1) * g)}`); }
function planTeileSammeln(text) {
  const re = /(?:^|[\/:\s])2\.(\d+)\.(\d+)\.([a-z0-9]+)\.([A-Za-z0-9_-]+)/g; let m; const neu = [];
  while ((m = re.exec(text))) neu.push({ i: Number(m[1]), n: Number(m[2]), k: m[3], c: m[4] });
  if (!neu.length) return null;
  let s = {}; try { s = JSON.parse(localStorage.getItem(PLANTEILE_KEY) || '{}') || {}; } catch (e) { s = {}; }
  if (s.k !== neu[0].k || !s.t) s = { k: neu[0].k, n: neu[0].n, t: {} };
  neu.filter(x => x.k === s.k && x.i >= 1 && x.i <= s.n).forEach(x => { s.t[x.i] = x.c; });
  const offen = [...Array(s.n)].map((_, i) => i + 1).filter(i => !s.t[i]);
  if (offen.length) { try { localStorage.setItem(PLANTEILE_KEY, JSON.stringify(Object.assign(s, { zeit: Date.now() }))); } catch (e) { /* nur Komfort */ } return { fehlt: true, da: s.n - offen.length, n: s.n, offen }; }
  try { localStorage.removeItem(PLANTEILE_KEY); } catch (e) { /* egal */ }
  const code = [...Array(s.n)].map((_, i) => s.t[i + 1]).join(''); if (planCodeKennung(code) !== s.k) throw new Error('Die Teile passen nicht zusammen – bitte alle Teile neu scannen.');
  return { code };
}
const planTeilText = e => `Plan-Code: ${e.teil.da} von ${e.teil.n} Teilen gelesen – noch Teil ${e.teil.offen.join(' und ')} scannen. Gespeichert wird erst nach der Vorschau.`;
/* ---------- QR-Code (eigene Umsetzung nach ISO/IEC 18004, Byte-Modus, Fehlerkorrektur L/M) – läuft nur lokal, ohne fremde Dienste ---------- */
const QR_ECC = { L: [-1, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30], M: [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28] };
const QR_BLOECKE = { L: [-1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25], M: [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49] };
const QR_FORMAT_BITS = { L: 1, M: 0 };
const qrRohModule = v => { let r = (16 * v + 128) * v + 64; if (v >= 2) { const n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v >= 7) r -= 36; } return r; };
const qrDatenCw = (v, e) => Math.floor(qrRohModule(v) / 8) - QR_ECC[e][v] * QR_BLOECKE[e][v];
const qrMul = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11D); z ^= ((y >>> i) & 1) * x; } return z & 0xFF; };
function qrDivisor(grad) { const r = new Array(grad).fill(0); r[grad - 1] = 1; let root = 1; for (let i = 0; i < grad; i++) { for (let j = 0; j < r.length; j++) { r[j] = qrMul(r[j], root); if (j + 1 < r.length) r[j] ^= r[j + 1]; } root = qrMul(root, 2); } return r; }
function qrRest(daten, div) { const r = new Array(div.length).fill(0); for (const b of daten) { const f = b ^ r.shift(); r.push(0); div.forEach((c, i) => { r[i] ^= qrMul(c, f); }); } return r; }
const qrAusrichtung = v => { if (v === 1) return []; const n = Math.floor(v / 7) + 2; const groesse = v * 4 + 17; const schritt = v === 32 ? 26 : Math.ceil((v * 4 + 4) / (n * 2 - 2)) * 2; const r = [6]; for (let p = groesse - 7; r.length < n; p -= schritt) r.splice(1, 0, p); return r; };
function qrMaske(m, x, y) { switch (m) { case 0: return (x + y) % 2 === 0; case 1: return y % 2 === 0; case 2: return x % 3 === 0; case 3: return (x + y) % 3 === 0; case 4: return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0; case 5: return x * y % 2 + x * y % 3 === 0; case 6: return (x * y % 2 + x * y % 3) % 2 === 0; default: return ((x + y) % 2 + x * y % 3) % 2 === 0; } }
function qrErzeugen(text, stufe = 'L') {
  const bytes = Array.from(new TextEncoder().encode(text)); let v = 1;
  for (; v <= 40; v++) if (4 + (v < 10 ? 8 : 16) + bytes.length * 8 <= qrDatenCw(v, stufe) * 8) break;
  if (v > 40) throw new Error('Zu viele Daten für einen QR-Code.');
  const bits = []; const add = (wert, n) => { for (let i = n - 1; i >= 0; i--) bits.push((wert >>> i) & 1); };
  add(4, 4); add(bytes.length, v < 10 ? 8 : 16); bytes.forEach(b => add(b, 8));
  const kap = qrDatenCw(v, stufe) * 8; add(0, Math.min(4, kap - bits.length)); add(0, (8 - bits.length % 8) % 8);
  for (let p = 0xEC; bits.length < kap; p ^= 0xEC ^ 0x11) add(p, 8);
  const daten = []; for (let i = 0; i < bits.length; i += 8) daten.push(bits.slice(i, i + 8).reduce((a, b) => (a << 1) | b, 0));
  // Fehlerkorrektur je Block, dann verschränken
  const nb = QR_BLOECKE[stufe][v], ecl = QR_ECC[stufe][v], roh = Math.floor(qrRohModule(v) / 8); const kurz = nb - roh % nb, kurzLen = Math.floor(roh / nb); const div = qrDivisor(ecl);
  const bloecke = []; for (let i = 0, k = 0; i < nb; i++) { const d = daten.slice(k, k + kurzLen - ecl + (i < kurz ? 0 : 1)); k += d.length; const e = qrRest(d, div); if (i < kurz) d.push(0); bloecke.push(d.concat(e)); }
  const cw = []; for (let i = 0; i < bloecke[0].length; i++) bloecke.forEach((b, j) => { if (i !== kurzLen - ecl || j >= kurz) cw.push(b[i]); });
  const n = v * 4 + 17; const m = Array.from({ length: n }, () => new Array(n).fill(false)); const fn = Array.from({ length: n }, () => new Array(n).fill(false));
  const setz = (x, y, d) => { m[y][x] = d; fn[y][x] = true; };
  for (let i = 0; i < n; i++) { setz(6, i, i % 2 === 0); setz(i, 6, i % 2 === 0); }
  [[3, 3], [n - 4, 3], [3, n - 4]].forEach(([cx, cy]) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const x = cx + dx, y = cy + dy; if (x >= 0 && x < n && y >= 0 && y < n) { const d = Math.max(Math.abs(dx), Math.abs(dy)); setz(x, y, d !== 2 && d !== 4); } } });
  const ap = qrAusrichtung(v); ap.forEach((a, i) => ap.forEach((b, j) => { if ((i === 0 && j === 0) || (i === 0 && j === ap.length - 1) || (i === ap.length - 1 && j === 0)) return; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) setz(a + dx, b + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1); }));
  const formatBits = maske => { const d = QR_FORMAT_BITS[stufe] << 3 | maske; let r = d; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537); return ((d << 10) | r) ^ 0x5412; };
  const formatSetzen = maske => { const f = formatBits(maske); const g = i => ((f >>> i) & 1) === 1;
    for (let i = 0; i <= 5; i++) setz(8, i, g(i)); setz(8, 7, g(6)); setz(8, 8, g(7)); setz(7, 8, g(8)); for (let i = 9; i < 15; i++) setz(14 - i, 8, g(i));
    for (let i = 0; i < 8; i++) setz(n - 1 - i, 8, g(i)); for (let i = 8; i < 15; i++) setz(8, n - 15 + i, g(i)); setz(8, n - 8, true); };
  formatSetzen(0);
  if (v >= 7) { let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1F25); const vb = v << 12 | r; for (let i = 0; i < 18; i++) { const bit = ((vb >>> i) & 1) === 1; const a = n - 11 + i % 3, b = Math.floor(i / 3); setz(a, b, bit); setz(b, a, bit); } }
  // Datenmodule im Zickzack setzen
  let i = 0; for (let rechts = n - 1; rechts >= 1; rechts -= 2) { if (rechts === 6) rechts = 5; for (let vert = 0; vert < n; vert++) for (let j = 0; j < 2; j++) { const x = rechts - j; const hoch = ((rechts + 1) & 2) === 0; const y = hoch ? n - 1 - vert : vert; if (!fn[y][x] && i < cw.length * 8) { m[y][x] = ((cw[i >>> 3] >>> (7 - (i & 7))) & 1) === 1; i++; } } }
  // Maske mit geringster Strafe wählen (Regeln 1, 2 und 4)
  const strafe = g => { let p = 0; for (let a = 0; a < n; a++) for (const zeile of [true, false]) { let lauf = 1; for (let b = 1; b <= n; b++) { const w = b < n && (zeile ? g[a][b] === g[a][b - 1] : g[b][a] === g[b - 1][a]); if (w) lauf++; else { if (lauf >= 5) p += lauf - 2; lauf = 1; } } }
    for (let y = 0; y < n - 1; y++) for (let x = 0; x < n - 1; x++) { const c = g[y][x]; if (c === g[y][x + 1] && c === g[y + 1][x] && c === g[y + 1][x + 1]) p += 3; }
    const dunkel = g.reduce((s, z) => s + z.filter(Boolean).length, 0); p += Math.floor(Math.abs(dunkel * 20 - n * n * 10) / (n * n)) * 10; return p; };
  let beste = null, bestP = Infinity, bestM = 0;
  for (let mk = 0; mk < 8; mk++) { formatSetzen(mk); const g = m.map((z, y) => z.map((d, x) => fn[y][x] ? d : d !== qrMaske(mk, x, y))); const p = strafe(g); if (p < bestP) { bestP = p; beste = g; bestM = mk; } }
  formatSetzen(bestM); const end = m.map((z, y) => z.map((d, x) => fn[y][x] ? d : d !== qrMaske(bestM, x, y)));
  return { module: end, version: v, maske: bestM, stufe, funktion: fn, codewoerter: cw };
}
// Gegenprobe: Module zurücklesen, entmasken, Blöcke trennen, Reed-Solomon-Syndrome prüfen und Text zurückgewinnen
function qrPruefen(q, stufe) {
  const n = q.module.length, v = q.version; const bits = []; for (let rechts = n - 1; rechts >= 1; rechts -= 2) { if (rechts === 6) rechts = 5; for (let vert = 0; vert < n; vert++) for (let j = 0; j < 2; j++) { const x = rechts - j; const hoch = ((rechts + 1) & 2) === 0; const y = hoch ? n - 1 - vert : vert; if (!q.funktion[y][x]) bits.push(q.module[y][x] !== qrMaske(q.maske, x, y) ? 1 : 0); } }
  const roh = Math.floor(qrRohModule(v) / 8); const cw = []; for (let i = 0; i < roh; i++) cw.push(bits.slice(i * 8, i * 8 + 8).reduce((a, b) => (a << 1) | b, 0));
  const nb = QR_BLOECKE[stufe][v], ecl = QR_ECC[stufe][v]; const kurz = nb - roh % nb, kurzLen = Math.floor(roh / nb); const bl = Array.from({ length: nb }, () => []); let k = 0;
  for (let i = 0; i < kurzLen + 1; i++) for (let j = 0; j < nb; j++) { if (i === kurzLen - ecl && j < kurz) continue; if (k < cw.length) bl[j].push(cw[k++]); }
  const exp = [1]; for (let i = 1; i < 255; i++) exp.push(qrMul(exp[i - 1], 2));
  const syndromOk = bl.every(b => { for (let s = 0; s < ecl; s++) { let r = 0; for (const c of b) r = qrMul(r, exp[s]) ^ c; if (r) return false; } return true; });
  const daten = bl.flatMap(b => b.slice(0, b.length - ecl)); const db = []; daten.forEach(c => { for (let i = 7; i >= 0; i--) db.push((c >>> i) & 1); });
  const lies = (a, l) => db.slice(a, a + l).reduce((x, y) => (x << 1) | y, 0); const len = lies(4, v < 10 ? 8 : 16); const st = 4 + (v < 10 ? 8 : 16); const out = []; for (let i = 0; i < len; i++) out.push(lies(st + i * 8, 8));
  return { syndromOk, modus: lies(0, 4), text: new TextDecoder().decode(new Uint8Array(out)) };
}
function qrSvg(q, rand = 4) { const n = q.module.length; let p = ''; q.module.forEach((z, y) => z.forEach((d, x) => { if (d) p += `M${x + rand},${y + rand}h1v1h-1z`; })); return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n + 2 * rand} ${n + 2 * rand}" shape-rendering="crispEdges" role="img" aria-label="QR-Code"><rect width="100%" height="100%" fill="#fff"/><path d="${p}" fill="#000"/></svg>`; }
// Gespeicherten Plan als Übergabe-Objekt (für QR/Plan-Code) – nur lokal, nichts wird gesendet
function planAlsUebergabe(p) {
  const t = trDaten();
  // 2.47: Trainingsblock vollständig übergeben (Vorlagen statt der gerade gültigen Woche, Wochen, Modi, Feiertage, Uhrzeiten)
  if (p.block && p.block.start && typeof blRoutinenIds === 'function') { const ids = [...blRoutinenIds(p)]; const sch = p.block.schluessel || {};
    const key = id => Object.keys(sch).find(k => sch[k] === id) || ('r' + (ids.indexOf(id) + 1)); const tg = l => arr(l).map(x => ({ tag: x.tag, routine: key(x.routine) }));
    const rs = ids.map(id => t.routinen.find(r => r.id === id)).filter(Boolean); const eig = new Set(rs.flatMap(r => arr(r.block_vorlage || r.uebungen).flatMap(x => [x.uebung, ...arr(x.optionen).map(o => o.uebung)])));
    const modi = {}; Object.entries(p.block.modi || {}).forEach(([m, l]) => { modi[m] = tg(l); });
    return { art: 'fitomat-trainingsplan', schema: 1, import_id: p.import_id || ('plan-' + p.id), plan: { name: p.name, art: p.art || 'eigen', hinweis: p.hinweis || '', schwerpunkte: arr(p.schwerpunkte), bewusst_weniger: arr(p.bewusst_weniger),
      block: { start: p.block.start, nummer: p.block.nummer, frei: arr(p.block.frei), uhrzeiten: Object.assign({}, p.block.uhrzeiten), naechster: p.block.naechster || null, wochen: arr(p.block.wochen).map(w => Object.assign({}, w, w.tage ? { tage: tg(w.tage) } : {})), modi } },
      unerwuenschte_uebungen: arr((t.einrichtung || {}).unerwuenscht), einstellungen: { aufwaermen_text: (t.einstellungen || {}).aufwaermen_text || '', vorher: Object.assign({}, (D.einstellungen || {}).vorher) },
      uebungen: arr(t.uebungen).filter(u => eig.has(u.id)).map(u => JSON.parse(JSON.stringify(u))),
      routinen: rs.map(r => ({ key: key(r.id), name: r.name, uebungen: JSON.parse(JSON.stringify(r.block_vorlage || r.uebungen)) })), einheiten: tg(p.einheiten) }; }
  const rs = p.einheiten.map((pe, i) => ({ pe, r: t.routinen.find(x => x.id === pe.routine), i })).filter(x => x.r);
  return { art: 'fitomat-trainingsplan', import_id: p.import_id || ('plan-' + p.id), plan: { name: p.name, art: p.art || 'eigen' }, unerwuenschte_uebungen: arr((t.einrichtung || {}).unerwuenscht), uebungen: [],
    routinen: rs.map(({ pe, r, i }) => ({ key: pe.tag || ('e' + (i + 1)), name: r.name, uebungen: r.uebungen.map(x => Object.assign({}, x, { referenz_kg: x.referenz_kg || x.start_kg || 0 })) })), einheiten: [] };
}
let trQrAnzeige = null;
const appVomHomeBildschirm = () => !!(navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches));
// Übergabelink: Fragment sofort aus Adresse und Verlauf entfernen, dann Vorschau unter Training → Pläne zeigen (nichts wird automatisch übernommen)
window.addEventListener('hashchange', () => { if (location.hash.startsWith('#/plan-import/')) planImportAusAdresse(); });
planImportAusAdresse();
async function planImportAusAdresse() { const h = location.hash; if (!h.startsWith('#/plan-import/')) return; const code = h.slice('#/plan-import/'.length);
  history.replaceState(null, '', location.pathname + location.search + '#/training/plaene');
  await new Promise(r => document.readyState === 'complete' ? r() : addEventListener('load', r, { once: true }));   // App vollständig geladen
  try { trImportObj = await planCodeLesen('plan-import/' + code); trainingsplanImport(trImportObj); } catch (err) { trImportObj = null; trImportCode = ''; setTimeout(() => toast(err.teil ? planTeilText(err) : 'Plan-Code nicht lesbar: ' + err.message), 500); }
  if (typeof route === 'function') route(); setTimeout(() => { const k = document.getElementById('tr-import'); if (k) k.scrollIntoView({ block: 'start' }); }, 300); }
function trImportVorschauHtml(obj) {
  let plan; try { plan = trainingsplanImport(obj); } catch (err) { return `<p class="hinweis warn klein">${esc(err.message)}</p>`; }
  const ab = arr(obj.einheiten).map(pe => pe.tag); const map = trImportZuordnung(obj);
  return `<div class="karte fz-importvorschau"><h3 style="margin-top:0">Vorschau: ${esc(obj.plan.name)}</h3><p class="klein">${esc(plan.text)}</p>
    ${plan.doppelt ? '' : `<ol class="klein">${obj.routinen.map(r => `<li><b>${esc(r.name)}</b>${ab.length ? '' : ''}<ul>${r.uebungen.map(x => { const id = map[x.uebung] || x.uebung; const nm = (alleUebungen().find(y => y.id === id) || arr(obj.uebungen).find(y => y.id === x.uebung) || { name: id }).name; return `<li>${esc(nm)}${x.variante ? ` <span class="leise">· ${esc(x.variante)}</span>` : ''}: ${x.saetze_offen ? '<b>Sätze offen</b>' : esc(x.saetze) + ' ×'} ${esc(zielKurz(x))}${x.je_seite ? ' je Seite' : ''}${x.referenz_kg ? ` · Startwert ${esc(kgText(x.referenz_kg))}` : ''}${x.optional ? ' · optional' : ''}${x.gewicht_hinweis ? ` <span class="chip warn">prüfen</span>` : ''}</li>`; }).join('')}</ul></li>`).join('')}</ol>`}
    <div class="knopfreihe">${plan.doppelt && !plan.etwasNeu ? '' : `<button class="haupt" data-a="tr-import-ok">${plan.doppelt ? 'Ergänzungen übernehmen' : 'Plan übernehmen'}</button>`}<button class="still" data-a="tr-import-ab">Verwerfen</button></div></div>`;
}
function trPlaeneHtml() {
  const t = trDaten(); const rn = rid => (t.routinen.find(r => r.id === rid) || { name: '?' }).name;
  const zeile = p => `<li><span><b><a href="#/training/plan/${esc(p.id)}">${esc(p.name)}</a></b>${p.aktiv ? ' <span class="chip gut">aktiv</span>' : ''}<br><span class="leise klein">${esc(PLAN_ART[p.art] || '')} · ${p.einheiten.length} Einheiten: ${esc(p.einheiten.map(pe => rn(pe.routine)).join(', '))}</span></span><span><a class="knopf klein" href="#/training/plan/${esc(p.id)}">Öffnen</a></span></li>`;
  const aktiv = t.plaene.filter(p => !p.archiviert), archiv = t.plaene.filter(p => p.archiviert);
  return `<h1>Pläne</h1>
  <h2>Meine Pläne</h2>
  ${aktiv.length ? `<ul class="eintraege">${aktiv.map(zeile).join('')}</ul>` : '<p class="leise">Noch kein Plan. Importiere deinen eigenen Plan, lege einen neuen an oder lass dir einen vorschlagen.</p>'}
  <div class="knopfreihe"><button class="haupt" data-a="tr-plan-neu">${ico('plus', 'klein')} Neuer Plan</button><a class="knopf" href="#/training/einrichtung">Vorschläge nach deinen Angaben</a></div>
  <section class="karte" id="tr-import"><h2 style="margin-top:0">Eigenen Plan übernehmen</h2>
    <p class="klein">Per <b>Übergabe-QR-Code</b> (mit der iPhone-Kamera scannen), per <b>Plan-Code</b> aus der Zwischenablage oder als Datei. Die Übernahme <b>ergänzt</b> nur: vorhandene Pläne, Trainings, Mahlzeiten und Vorräte bleiben unverändert, ein doppelter Import wird erkannt. Vor der Übernahme siehst du eine Vorschau; danach ist Rückgängig möglich. Nichts wird hochgeladen.</p>
    ${trImportObj ? (trImportCode && !appVomHomeBildschirm() ? `<div class="hinweis warn import-wahl"><b>Wo nutzt du Fitomat?</b>
      <p class="klein" style="margin:.4em 0">Du bist gerade im <b>Browser (Safari)</b>. Die App vom Home-Bildschirm hat auf dem iPhone einen <b>eigenen Speicher</b> – was du hier übernimmst, ist dort <b>nicht</b> vorhanden.</p>
      <ol class="klein"><li><b>App vom Home-Bildschirm:</b> <button class="haupt" data-a="tr-code-kopieren">1. Plan-Code kopieren</button><br>2. Fitomat vom Home-Bildschirm öffnen → Training → Pläne → „Plan-Code einfügen“ → Einfügen erlauben → „Plan übernehmen“.</li>
      <li><b>Nur im Browser:</b> unten in der Vorschau „Plan übernehmen“ tippen.</li></ol>
      <details class="klein"><summary>Kopieren klappt nicht?</summary><p>Code markieren und kopieren:</p><textarea readonly rows="3" style="width:100%" onfocus="this.select()">${esc(PLANCODE_PREFIX + trImportCode)}</textarea></details></div>` : '') + trImportVorschauHtml(trImportObj) : ''}
    <div class="knopfreihe"><button class="haupt" data-a="tr-code-einfuegen">Plan-Code einfügen</button></div>
    <details class="klein"><summary>Code von Hand einfügen oder Datei wählen</summary><textarea id="tr-import-text" rows="3" style="width:100%" placeholder="FITOMAT-PLAN1:… oder Inhalt einer Plan-Datei"></textarea><button class="klein" data-a="tr-import-text">Prüfen</button>
      <label class="feld"><span>Plan-Datei wählen</span><input type="file" id="tr-import-datei" accept="application/json,.json,text/plain"></label></details></section>
  ${archiv.length ? `<details class="karte"><summary>Archivierte Pläne (${archiv.length})</summary><ul class="eintraege">${archiv.map(zeile).join('')}</ul></details>` : ''}
  <h2>Einzelne Routinen</h2>
  ${t.routinen.length ? `<ul class="eintraege">${t.routinen.map(r => `<li><span><a href="#/training/routine/${esc(r.id)}">${esc(r.name)}</a><br><span class="leise klein">${r.uebungen.length} Übungen</span></span></li>`).join('')}</ul>` : '<p class="leise">Keine.</p>'}`;
}
/* ---------- Verlauf und Statistik: nur bestätigte Sätze; Varianten/Geräte getrennt; fehlende Angaben = unbekannt ---------- */
let trVZeit = '12w'; const trVVar = {};
const TR_ZEITRAUM = [['4w', '4 Wochen', 28], ['12w', '12 Wochen', 84], ['alle', 'gesamt', 0]];
const trZeitGrenze = () => { const z = TR_ZEITRAUM.find(x => x[0] === trVZeit) || TR_ZEITRAUM[1]; return z[2] ? isoLokal(new Date(Date.now() - z[2] * 864e5)) : '0000'; };
const zeitChips = () => `<div class="fz-chips" role="group" aria-label="Zeitraum">${TR_ZEITRAUM.map(([k, n]) => `<button class="filterchip" data-a="tr-vz-zeit" data-v="${k}" aria-pressed="${trVZeit === k}">${n}</button>`).join('')}</div>`;
// Linien-Diagramm über die Zeit (x = Datum); Werte zusätzlich als Tabelle darunter
function linienSvg(punkte, titel, einheit) {
  if (!punkte.length) return ''; const w = 320, h = 150, pl = 40, pr = 10, pt = 14, pb = 24; const ts = punkte.map(p => new Date(p.datum + 'T12:00:00').getTime()); const t0 = Math.min(...ts), t1 = Math.max(...ts);
  const ys = punkte.map(p => p.y); let min = Math.min(...ys), max = Math.max(...ys); if (min === max) { min -= 1; max += 1; } const sp = max - min;
  const xy = punkte.map((p, i) => [pl + (t1 > t0 ? (ts[i] - t0) / (t1 - t0) : 0.5) * (w - pl - pr), pt + (1 - (p.y - min) / sp) * (h - pt - pb)]);
  const fmt = v => zahlDE(v, 1);
  return `<figure class="diagramm"><figcaption>${esc(titel)}</figcaption><svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(titel)}: von ${fmt(punkte[0].y)} bis ${fmt(punkte[punkte.length - 1].y)} ${esc(einheit)}">
    <line x1="${pl}" y1="${pt}" x2="${pl}" y2="${h - pb}" stroke="var(--linie)"/><line x1="${pl}" y1="${h - pb}" x2="${w - pr}" y2="${h - pb}" stroke="var(--linie)"/>
    <text x="${pl - 4}" y="${pt + 4}" font-size="11" text-anchor="end" fill="var(--leise)">${fmt(max)}</text><text x="${pl - 4}" y="${h - pb}" font-size="11" text-anchor="end" fill="var(--leise)">${fmt(min)}</text>
    <text x="${pl}" y="${h - 6}" font-size="11" fill="var(--leise)">${esc(datumDE(punkte[0].datum))}</text><text x="${w - pr}" y="${h - 6}" font-size="11" text-anchor="end" fill="var(--leise)">${esc(datumDE(punkte[punkte.length - 1].datum))}</text>
    ${xy.length > 1 ? `<polyline points="${xy.map(a => a.map(n => n.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="var(--akzent)" stroke-width="2.5" stroke-linejoin="round"/>` : ''}
    ${xy.map((a, i) => `<circle cx="${a[0].toFixed(1)}" cy="${a[1].toFixed(1)}" r="${punkte[i].hohl ? 4 : 3.5}" fill="${punkte[i].hohl ? 'var(--flaeche)' : 'var(--akzent)'}" stroke="var(--akzent)" stroke-width="2"><title>${esc(datumDE(punkte[i].datum))}: ${fmt(punkte[i].y)} ${esc(einheit)}</title></circle>`).join('')}</svg></figure>`;
}
// Sitzungen einer Übung, getrennt nach Variante; je Sitzung schwerster Satz, Wdh. dabei, Volumen, geschätzte Kraft (nur 1–12 Wdh.)
// Gehaltene Sekunden eines Satzes; bei links/rechts zählt die kürzere Seite (wie beim Abschließen)
const haltSek = x => seitWert(x.sek) ? Number(x.sek) || 0 : x.seiten && x.seiten.l && x.seiten.r ? Math.min(Number(x.seiten.l.sek) || 0, Number(x.seiten.r.sek) || 0) : 0;
function uebungsSitzungen(id) {
  const out = {}; trDaten().einheiten.filter(e => e.ende).sort((a, b) => a.start.localeCompare(b.start)).forEach(e => e.uebungen.filter(u => u.uebung === id).forEach(u => {
    const k = u.variante || '';
    if (istZeit(u)) { const s = u.saetze.filter(x => x.art === 'arbeit' && x.erledigt && haltSek(x) > 0); if (!s.length) return;
      (out[k] = out[k] || []).push({ zeit: true, datum: tagVon(e.start), saetze: s, aufwaerm: u.saetze.filter(x => x.art === 'aufwaerm' && x.erledigt).length, topSek: Math.max(...s.map(haltSek)), summeSek: s.reduce((a, x) => a + haltSek(x), 0), rirFehlt: false, beschwerde: !!u.beschwerde, technik: s.map(x => x.technik).filter(Boolean) }); return; }
    const s = u.saetze.filter(x => x.art === 'arbeit' && x.erledigt && Number(x.wdh) > 0); if (!s.length) return;
    const voll = s.filter(x => !x.nur_seite); const top = [...(voll.length ? voll : s)].sort((a, b) => (Number(b.kg) || 0) - (Number(a.kg) || 0) || Number(b.wdh) - Number(a.wdh))[0];
    const e1 = s.filter(x => Number(x.wdh) <= 12 && Number(x.kg) > 0).map(x => Number(x.kg) * (1 + Number(x.wdh) / 30));
    (out[k] = out[k] || []).push({ datum: tagVon(e.start), saetze: s, aufwaerm: u.saetze.filter(x => x.art === 'aufwaerm' && x.erledigt).length, top, volumen: s.reduce((a, x) => a + (Number(x.kg) || 0) * Number(x.wdh), 0), e1rm: e1.length ? Math.max(...e1) : null, rirFehlt: s.some(x => x.rir === '' || x.rir == null), beschwerde: !!u.beschwerde, technik: s.map(x => x.technik).filter(Boolean) }); }));
  return out;
}
function uebungVerlaufHtml(id) {
  const alle = uebungsSitzungen(id); const vars = Object.keys(alle); if (!vars.length) return '<h2>Verlauf</h2><p class="leise">Noch keine bestätigten Arbeitssätze.</p>';
  const v = vars.includes(trVVar[id]) ? trVVar[id] : vars.sort((a, b) => alle[b][alle[b].length - 1].datum.localeCompare(alle[a][alle[a].length - 1].datum))[0];
  const grenze = trZeitGrenze(); const l = alle[v].filter(s => s.datum >= grenze);
  const erste = l[0], letzte = l[l.length - 1];
  if (l.length ? l[0].zeit : alle[v][0].zeit) return uebungVerlaufZeitHtml(id, vars, v, l);
  const zus = l.length >= 2 ? (() => { const a = erste.top, b = letzte.top; const ka = Number(a.kg) || 0, kb = Number(b.kg) || 0, wa = Number(a.wdh), wb = Number(b.wdh);
    const urteil = kb === ka ? (wb > wa ? 'gleiches Gewicht, mehr Wiederholungen' : wb < wa ? 'gleiches Gewicht, weniger Wiederholungen' : 'gleiches Gewicht und gleiche Wiederholungen') : kb > ka && wb >= wa ? 'mehr Gewicht bei mindestens gleich vielen Wiederholungen' : kb < ka && wb <= wa ? 'weniger Gewicht bei höchstens gleich vielen Wiederholungen' : kb > ka ? 'mehr Gewicht, aber weniger Wiederholungen – nicht eindeutig vergleichbar' : 'weniger Gewicht, aber mehr Wiederholungen – nicht eindeutig vergleichbar';
    return `${l.length} Einheiten im Zeitraum. Schwerster Satz: ${satzText(a)} (${datumDE(erste.datum)}) → ${satzText(b)} (${datumDE(letzte.datum)}): ${urteil}.${l.some(s => s.rirFehlt) ? ' In manchen Sätzen fehlt die RIR – die Anstrengung ist dort unbekannt.' : ''}${l.some(s => s.beschwerde) ? ' In mindestens einer Einheit waren Beschwerden notiert.' : ''}`; })() : l.length ? '1 Einheit im Zeitraum – für einen Vergleich sind mindestens zwei nötig.' : 'Keine Einheit in diesem Zeitraum.';
  return `<h2>Verlauf</h2>
  ${vars.length > 1 ? `<p class="klein" style="margin:0">Variante/Gerät (getrennt geführt, nicht vergleichbar):</p><div class="fz-chips">${vars.map(x => `<button class="filterchip" data-a="tr-vz-var" data-u="${esc(id)}" data-v="${esc(x)}" aria-pressed="${x === v}">${esc(x || 'ohne Angabe')}</button>`).join('')}</div>` : v ? `<p class="leise klein">Variante: ${esc(v)}</p>` : ''}
  ${zeitChips()}<p class="klein">${esc(zus)}</p>
  ${(() => { const e = trDaten().einheiten.filter(x => x.ende && x.uebungen.some(u => u.uebung === id && (u.variante || '') === v && u.saetze.some(s => s.seiten && s.erledigt))).sort((a, b) => b.start.localeCompare(a.start))[0]; if (!e) return '';
    const ss = e.uebungen.find(u => u.uebung === id && (u.variante || '') === v).saetze.filter(s => s.seiten && s.erledigt); const beide = ss.filter(s => !s.nur_seite); const sum = k => beide.reduce((a, s) => a + (Number(s.seiten[k].wdh) || 0) * (Number(s.seiten[k].kg) || 0), 0);
    const diff = beide.filter(s => !s.seiten.gleich && (Number(s.seiten.l.wdh) !== Number(s.seiten.r.wdh) || Number(s.seiten.l.kg) !== Number(s.seiten.r.kg))).length;
    return `<p class="klein">Links/rechts zuletzt (${esc(datumDE(tagVon(e.start)))}): ${ss.map(s => esc(seitenText(s))).join(' · ')}${sum('l') && sum('r') ? ` – Volumen (Gewicht × Wdh.) L ${zahlDE(sum('l'))} kg, R ${zahlDE(sum('r'))} kg` : ''}. ${diff ? `In ${diff} von ${beide.length} Sätzen unterschieden sich die Seiten. ` : beide.length ? 'Beide Seiten gleich. ' : ''}<span class="leise">Kleine Seitenunterschiede sind häufig und allein kein Befund; bei Schmerzen ärztlich abklären lassen.</span></p>`; })()}
  ${l.length ? `${linienSvg(l.map(s => ({ datum: s.datum, y: Number(s.top.kg) || 0, hohl: s.rirFehlt })), 'Gewicht des schwersten Arbeitssatzes (kg)', 'kg')}
    ${linienSvg(l.map(s => ({ datum: s.datum, y: Number(s.top.wdh) || 0 })), 'Wiederholungen in diesem Satz', 'Wdh.')}
    <details class="klein"><summary>Volumen und geschätzte Maximalkraft</summary>
      ${linienSvg(l.map(s => ({ datum: s.datum, y: Math.round(s.volumen) })), 'Volumen: Summe Gewicht × Wiederholungen aller Arbeitssätze (kg)', 'kg')}
      ${l.some(s => s.e1rm) ? linienSvg(l.filter(s => s.e1rm).map(s => ({ datum: s.datum, y: Math.round(s.e1rm * 10) / 10 })), 'Geschätztes 1-Wiederholungs-Maximum (Epley-Formel, nur Sätze mit 1–12 Wdh.)', 'kg') : ''}
      <p class="leise">Volumen hängt stark von Satzzahl und Wiederholungen ab und ist kein direktes Maß für Muskelwachstum. Das geschätzte Maximum ist eine Formelschätzung (Fehler oft mehrere kg, abhängig von Übung und Nähe zum Versagen) – kein gemessener Wert. Hohle Punkte: RIR fehlte.</p></details>
    <table class="mikro verlauf-tabelle"><thead><tr><th>Datum</th><th>Arbeitssätze (Wdh. × kg)</th></tr></thead><tbody>${[...l].reverse().map(s => `<tr><td>${esc(datumDE(s.datum))}${s.aufwaerm ? `<br><span class="leise">+${s.aufwaerm} Aufw.</span>` : ''}</td><td>${s.saetze.map(satzText).map(esc).join('<br>')}${s.technik.length ? `<br><span class="leise">Ausführung: ${esc([...new Set(s.technik)].join('/'))}</span>` : ''}${s.beschwerde ? '<br><span class="chip warn">Beschwerden</span>' : ''}</td></tr>`).join('')}</tbody></table>` : ''}`;
}
/* Verlauf für Halteübungen: längste gehaltene Zeit und Gesamthaltezeit je Einheit; L/R in Sekunden. Nur bestätigte Arbeitssätze. */
function uebungVerlaufZeitHtml(id, vars, v, l) {
  const erste = l[0], letzte = l[l.length - 1];
  const zus = l.length >= 2 ? `${l.length} Einheiten im Zeitraum. Längste Haltezeit: ${erste.topSek} s (${datumDE(erste.datum)}) → ${letzte.topSek} s (${datumDE(letzte.datum)})${letzte.topSek > erste.topSek ? ' – länger gehalten' : letzte.topSek < erste.topSek ? ' – kürzer gehalten' : ' – gleich lang'}. Länger halten ist nur sinnvoll, solange die Ausführung sauber bleibt.` : l.length ? '1 Einheit im Zeitraum – für einen Vergleich sind mindestens zwei nötig.' : 'Keine Einheit in diesem Zeitraum.';
  const lr = (() => { const e = trDaten().einheiten.filter(x => x.ende && x.uebungen.some(u => u.uebung === id && (u.variante || '') === v && u.saetze.some(s => s.seiten && s.erledigt))).sort((a, b) => b.start.localeCompare(a.start))[0]; if (!e) return '';
    const ss = e.uebungen.find(u => u.uebung === id && (u.variante || '') === v).saetze.filter(s => s.seiten && s.erledigt);
    return `<p class="klein">Links/rechts zuletzt (${esc(datumDE(tagVon(e.start)))}): ${ss.map(s => esc(seitenText(s))).join(' · ')}. <span class="leise">Gezählt wird je Satz die kürzere Seite. Kleine Seitenunterschiede sind häufig und allein kein Befund.</span></p>`; })();
  return `<h2>Verlauf</h2>
  ${vars.length > 1 ? `<p class="klein" style="margin:0">Variante/Gerät (getrennt geführt, nicht vergleichbar):</p><div class="fz-chips">${vars.map(x => `<button class="filterchip" data-a="tr-vz-var" data-u="${esc(id)}" data-v="${esc(x)}" aria-pressed="${x === v}">${esc(x || 'ohne Angabe')}</button>`).join('')}</div>` : v ? `<p class="leise klein">Variante: ${esc(v)}</p>` : ''}
  ${zeitChips()}<p class="klein">${esc(zus)}</p>${lr}
  ${l.length ? `${linienSvg(l.map(s => ({ datum: s.datum, y: s.topSek })), 'Längste gehaltene Zeit je Einheit (s)', 's')}
    ${linienSvg(l.map(s => ({ datum: s.datum, y: s.summeSek })), 'Gesamte Haltezeit aller Arbeitssätze (s)', 's')}
    <table class="mikro verlauf-tabelle"><thead><tr><th>Datum</th><th>Arbeitssätze</th></tr></thead><tbody>${[...l].reverse().map(s => `<tr><td>${esc(datumDE(s.datum))}</td><td>${s.saetze.map(x => x.seiten ? esc(seitenText(x)) : `${esc(String(haltSek(x)))} s`).join('<br>')}${s.beschwerde ? '<br><span class="chip warn">Beschwerden</span>' : ''}</td></tr>`).join('')}</tbody></table>` : ''}`;
}
function trVerlaufHtml() {
  const t = trDaten(); const grenze = trZeitGrenze(); const fertig = t.einheiten.filter(e => e.ende && tagVon(e.start) >= grenze).sort((a, b) => b.start.localeCompare(a.start));
  const sets = fertig.flatMap(e => e.uebungen.flatMap(u => u.saetze.filter(s => s.erledigt).map(s => ({ s, u, info: ueb(u.uebung) }))));
  const ar = sets.filter(x => x.s.art === 'arbeit'), aw = sets.filter(x => x.s.art === 'aufwaerm');
  // Wochen = gewählter Zeitraum, aber höchstens seit der ersten Einheit darin (sonst wird „pro Woche“ bei kurzen Verläufen zu niedrig)
  const z = TR_ZEITRAUM.find(x => x[0] === trVZeit); const seitErster = fertig.length ? Math.max(1, (Date.now() - new Date(fertig[fertig.length - 1].start)) / 6048e5) : 1; const wochen = z && z[2] ? Math.min(z[2] / 7, seitErster) : seitErster;
  const direkt = {}, indirekt = {}; ar.forEach(({ info, s }) => { const n = satzZaehlt(s); arr(info.muskeln_haupt).forEach(m => { direkt[m] = (direkt[m] || 0) + n; }); arr(info.muskeln_neben).forEach(m => { indirekt[m] = (indirekt[m] || 0) + n; }); });
  const muskeln = [...new Set([...Object.keys(direkt), ...Object.keys(indirekt)])].sort((a, b) => (direkt[b] || 0) - (direkt[a] || 0));
  const zaehl = (feld, werte) => { const c = {}; werte.forEach(([k]) => { c[k] = 0; }); let unb = 0; ar.forEach(({ s }) => { const v = s[feld]; if (v === '' || v == null) unb++; else c[v] = (c[v] || 0) + 1; }); return { c, unb }; };
  const tech = zaehl('technik', TECHNIK), gef = zaehl('gefuehl', GEFUEHL), rir = zaehl('rir', [0, 1, 2, 3, 4, '4+', '5+'].map(x => [String(x)]));
  const beschw = fertig.reduce((a, e) => a + e.uebungen.filter(u => u.beschwerde).length, 0);
  const verteilung = (o, liste) => `${liste.map(([k, n]) => `${esc(n || k)}: ${o.c[k] || 0}`).join(' · ')} · unbekannt: ${o.unb}`;
  // Je Übung: Einheiten zählen (nicht Einträge – eine Einheit kann dieselbe Übung an zwei Geräten enthalten)
  const jeUebung = {}; t.einheiten.filter(e => e.ende).forEach(e => e.uebungen.forEach(u => { if (!u.saetze.some(x => x.art === 'arbeit' && x.erledigt)) return; const k = u.uebung; const j = (jeUebung[k] = jeUebung[k] || { uebung: k, varianten: new Set(), einheiten: new Set(), n: 0, letzte: '' }); j.einheiten.add(e.id); j.n = j.einheiten.size; j.varianten.add(u.variante || ''); if (e.start > j.letzte) j.letzte = e.start; }));
  const kg = [...t.koerpergewicht].sort((a, b) => a.datum.localeCompare(b.datum)).filter(x => x.datum >= grenze);
  return `<h1>Verlauf und Statistik</h1>${zeitChips()}
  <section class="karte"><h2 style="margin-top:0">Überblick</h2>
    <div class="fz-soll"><div><span>Einheiten</span><b>${fertig.length}</b></div><div><span>pro Woche</span><b>${zahlDE(fertig.length / wochen, 1)}</b></div><div><span>Arbeitssätze</span><b>${ar.length}</b></div><div><span>Aufwärmsätze</span><b>${aw.length}</b></div></div>
    <p class="leise klein">Gezählt werden nur bestätigte Sätze abgeschlossener Einheiten. Übersprungene und offene Sätze zählen nicht.</p></section>
  ${ar.length ? `<section class="karte"><h2 style="margin-top:0">Arbeitssätze je Muskel</h2><div class="tabelle-wrap"><table class="mikro"><thead><tr><th>Muskel</th><th>direkt</th><th>zusätzlich mitbeteiligt</th></tr></thead><tbody>${muskeln.map(m => `<tr><td>${esc(MUSKEL_NAME[m] || m)}</td><td>${zahlDE(direkt[m] || 0, 1)}</td><td class="leise">${zahlDE(indirekt[m] || 0, 1)}</td></tr>`).join('')}</tbody></table></div>
    <p class="leise klein">„Direkt“: Satz einer Übung, bei der der Muskel als Zielmuskel hinterlegt ist. „Mitbeteiligt“: Hilfsmuskel laut Übungsbibliothek – getrennt aufgeführt und nicht addiert. Eigene Übungen ohne Muskelangabe fehlen hier. Einseitig: ein Satz = beide Seiten; nur eine Seite absolviert zählt als ½.</p></section>
  <section class="karte"><h2 style="margin-top:0">Subjektive Angaben (Arbeitssätze)</h2>
    <p class="klein"><b>Ausführung:</b> ${verteilung(tech, TECHNIK)}</p><p class="klein"><b>Zielmuskel gespürt:</b> ${verteilung(gef, GEFUEHL)}</p><p class="klein"><b>RIR eingetragen:</b> ${ar.length - rir.unb} von ${ar.length} Sätzen${ar.length - rir.unb ? ' (' + [0, 1, 2, 3, 4, '4+', '5+'].filter(x => typeof x === 'number' || rir.c[String(x)]).map(x => `${x}: ${rir.c[String(x)] || 0}`).join(' · ') + ')' : ''}</p><p class="klein"><b>Beschwerden notiert:</b> bei ${beschw} Übungseinträgen</p>
    <p class="leise klein">Getrennt von der Leistung ausgewertet. Fehlende Angaben sind „unbekannt“, nicht null. Das Zielmuskelgefühl ist ein subjektiver Eindruck und kein Messwert für Muskelwachstum.</p></section>` : ''}
  <h2>Je Übung</h2>${Object.keys(jeUebung).length ? `<ul class="eintraege">${Object.values(jeUebung).sort((a, b) => b.letzte.localeCompare(a.letzte)).map(x => `<li><span><b><a href="#/training/uebung/${esc(x.uebung)}">${esc(ueb(x.uebung).name)}</a></b><br><span class="leise klein">${x.n} Einheiten · zuletzt ${esc(datumDE(tagVon(x.letzte)))}${x.varianten.size > 1 ? ` · ${x.varianten.size} Varianten getrennt` : ''}</span></span><span><a class="knopf klein" href="#/training/uebung/${esc(x.uebung)}">Grafik</a></span></li>`).join('')}</ul>` : '<p class="leise">Noch keine abgeschlossenen Einheiten.</p>'}
  <h2>Körpergewicht</h2>${kg.length ? linienSvg(kg.map(x => ({ datum: x.datum, y: Number(x.kg) })), 'Körpergewicht (kg)', 'kg') : '<p class="leise">Keine Einträge im Zeitraum.</p>'}<p class="klein"><a href="#/training/gewicht">Eintragen und alle Werte</a></p>
  <h2>Einheiten</h2>${fertig.length ? `<ul class="eintraege">${fertig.slice(0, 40).map(e => { const n = e.uebungen.reduce((s, u) => s + u.saetze.filter(x => x.art === 'arbeit' && x.erledigt).length, 0); return `<li><span><b><a href="#/training/zusammenfassung/${esc(e.id)}">${esc(e.name)}</a></b><br><span class="leise klein">${esc(datumDE(tagVon(e.start)))} · ${n} Arbeitssätze · ${Math.round((new Date(e.ende) - new Date(e.start)) / 60000)} Min.</span></span></li>`; }).join('')}</ul>` : '<p class="leise">Keine Einheiten im Zeitraum.</p>'}`;
}

/* ---------- Mobility und Stretching (Inhalte aus 65 Mobility; persönliche Daten nur lokal) ---------- */
function mobDaten() { if (!D.mobility) D.mobility = { eigene: [], verlauf: [], favoriten: [], einrichtung: {} }; return D.mobility; }
const MOB = () => (K.mobility || { uebungen: [], routinen: [], quellen: {} });
const mobUeb = id => MOB().uebungen.find(u => u.id === id) || { id, name: 'Unbekannte Übung' };
const MOB_HILFSMITTEL = { matte: 'Matte oder Teppich', stuhl: 'stabiler Stuhl', band: 'Widerstandsband', wand: 'freie Wand', stange: 'Stange oder Türrahmen', keins: 'keine' };
const MOB_ZIEL = { beweglichkeit: 'Bewegungsumfang', aktive_kontrolle: 'aktive Kontrolle', vorbereitung: 'Vorbereitung/Aufwärmen', allgemein: 'allgemeine Bewegungsroutine' };
const MOB_KONTEXT = { vor_training: 'vor dem Training', nach_training: 'nach dem Training', eigenstaendig: 'eigenständig', buero: 'Büro/Pause' };
const MOB_ART = { dynamisch: 'dynamisch', aktiv: 'aktive Mobility', statisch: 'statisches Dehnen' };
const MOB_BEREICH = { huefte: 'Hüfte', gesaess: 'Gesäß', oberschenkel_vorne: 'Oberschenkel vorne', oberschenkel_hinten: 'Oberschenkel hinten', adduktoren: 'Adduktoren', waden: 'Waden', sprunggelenk: 'Sprunggelenk', lendenwirbelsaeule: 'unterer Rücken', brustwirbelsaeule: 'Brustwirbelsäule', schulter: 'Schulter', brust: 'Brust', nacken: 'Nacken', handgelenk: 'Handgelenk' };
let mobFilter = { ziel: '', kontext: '' };
document.addEventListener('click', ev => {
  const b = ev.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a, v = b.dataset.v; if (!a.startsWith('mob-')) return;
  const m = mobDaten();
  switch (a) {
    case 'mob-filter': mobFilter[b.dataset.k] = v; route(); break;
    case 'mob-start': aendere(null, d => { mobDaten(); d.mobility.lauf = { id: v, i: 0, start: new Date().toISOString() }; }, { neuZeichnen: false }); location.hash = '#/mobility/lauf'; break;
    case 'mob-schritt': mobTimerStopp(); aendere(null, d => { d.mobility.lauf.i = Math.max(0, d.mobility.lauf.i + Number(v)); }); window.scrollTo(0, 0); break;
    case 'mob-fertig': case 'mob-abbruch': { const l = m.lauf; const r = l && mobRoutine(l.id); const voll = a === 'mob-fertig'; mobTimerStopp();
      const aktivSek = l ? Math.round((Date.now() - new Date(l.start)) / 1000) : 0;
      aendere(voll ? 'Routine abgeschlossen' : 'Routine abgebrochen', d => { const rk = (l && l.rueck) || {};
        if (r && (voll || l.i > 0)) d.mobility.verlauf = [...arr(d.mobility.verlauf), Object.assign({ datum: heute(), id: r.id, name: r.name, vollstaendig: voll, dauer_s: aktivSek }, Object.keys(rk).length ? { rueck: rk } : {})];
        // Rückmeldung je Übung mit gewählter Stufe – Grundlage für Stufenvorschläge (nie automatisch)
        Object.entries(rk).forEach(([id, x]) => { d.mobility.stand = d.mobility.stand || {}; d.mobility.stand[id] = [...arr(d.mobility.stand[id]), { datum: heute(), stufe: x.stufe, urteil: x.urteil }].slice(-12); });
        d.mobility.lauf = null; }, { neuZeichnen: false }); location.hash = '#/mobility'; break; }
    case 'mob-stufe': aendere(null, d => { d.mobility.stufe = Object.assign({}, d.mobility.stufe, { [b.dataset.u]: Number(v) }); if (d.mobility.lauf && d.mobility.lauf.rueck && d.mobility.lauf.rueck[b.dataset.u]) d.mobility.lauf.rueck[b.dataset.u].stufe = Number(v); }); break;
    case 'mob-rueck': aendere(null, d => { const l = d.mobility.lauf; if (!l) return; l.rueck = Object.assign({}, l.rueck, { [b.dataset.u]: { stufe: mobStufeIndex(mobUeb(b.dataset.u)), urteil: v } }); }); break;
    case 'mob-fav': aendere(null, d => { const f = new Set(arr(d.mobility.favoriten)); f.has(v) ? f.delete(v) : f.add(v); d.mobility.favoriten = [...f]; }); break;
    case 'mob-eigen-weg': aendere('Eigene Routine gelöscht – Rückgängig möglich', d => { d.mobility.eigene = arr(d.mobility.eigene).filter(r => r.id !== v); }, { neuZeichnen: false }); location.hash = '#/mobility'; break;
    case 'mob-eigen-speichern': { const c = m.einrichtung || {}; const vs = mobVorschlag(c); if (!vs.uebungen.length) return; const id = uid('mrou');
      aendere('Als eigene Routine gespeichert', d => { d.mobility.eigene = [...arr(d.mobility.eigene), { id, name: 'Meine Routine (' + (MOB_ZIEL[c.ziel] || 'allgemein') + ')', ziel: c.ziel || 'allgemein', kontext: c.kontext || 'eigenstaendig', dauer_min: vs.minuten, runden: vs.runden, bereiche: arr(c.bereiche), uebungen: vs.uebungen.map(u => u.id + '|' + (u.dauer_vorschlag || '')) }]; }, { neuZeichnen: false }); location.hash = '#/mobility/routine/' + id; break; }
  }
});
document.addEventListener('submit', ev => { const f = ev.target; if (f.id !== 'mob-einr') return; ev.preventDefault(); const w = n => [...f.querySelectorAll(`input[name="${n}"]:checked`)].map(x => x.value);
  aendere('Gespeichert', d => { mobDaten(); d.mobility.einrichtung = { ziel: f.ziel.value, minuten: Number(f.minuten.value) || 10, kontext: f.kontext.value, bereiche: w('bereiche'), hilfsmittel: w('hilfsmittel'), umgebung: w('umgebung'), unerwuenscht: [...f.unerwuenscht.selectedOptions].map(o => o.value), beschwerden: f.beschwerden.value.trim() }; }); });
function alleMobRoutinen() { return [...MOB().routinen.map(r => Object.assign({ quelle: 'bibliothek' }, r)), ...arr(mobDaten().eigene).map(r => Object.assign({ quelle: 'eigen' }, r))]; }
function mobRoutine(id) { return alleMobRoutinen().find(r => r.id === id); }
function vMobility(teil, id) {
  const m = mobDaten();
  if (!MOB().uebungen.length) return `<h1>Mobility</h1><p class="leer">Die geprüfte Mobility-Bibliothek wird gerade aufgebaut.</p>`;
  if (teil === 'routine') return mobRoutineHtml(id);
  if (teil === 'uebung') return mobUebungHtml(id);
  if (teil === 'lauf') return mobLaufHtml();
  if (teil === 'plan') return mobPlanHtml();
  if (teil === 'verlauf') return mobVerlaufHtml();
  const l = alleMobRoutinen().filter(r => (!mobFilter.ziel || r.ziel === mobFilter.ziel) && (!mobFilter.kontext || r.kontext === mobFilter.kontext));
  const fav = arr(m.favoriten);
  // 2.38: Routinen zuerst; Filter als zwei kompakte Auswahlfelder; alle Übungen zugeklappt, nach Körperbereich gruppiert, mit Suche
  const wahl = (k, leer, obj, n) => `<label class="feld mob-wahl"><span>${n}</span><select data-a-sel="mob-filter" data-k="${k}"><option value="">${leer}</option>${Object.entries(obj).map(([v, t]) => `<option value="${esc(v)}" ${mobFilter[k] === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
  const ueb = MOB().uebungen; const gruppen = [...Object.keys(MOB_BEREICH), ''];
  const ueZeile = u => `<li data-such="${esc((u.name + ' ' + (MOB_ART[u.art] || '') + ' ' + arr(u.bereiche).map(b => MOB_BEREICH[b] || b).join(' ')).toLowerCase())}"><span><a href="#/mobility/uebung/${esc(u.id)}">${esc(u.name)}</a> <span class="leise klein">· ${esc(MOB_ART[u.art] || '')}${u.dauer_vorschlag ? ' · ' + esc(u.dauer_vorschlag) : ''}</span></span>${anleitungsKnopf('mob', u.id, '', true)}</li>`;
  return `<h1>Mobility</h1>
  <div class="zeile mob-filter">${wahl('ziel', 'alle Ziele', MOB_ZIEL, 'Ziel')}${wahl('kontext', 'jederzeit', MOB_KONTEXT, 'Wann')}</div>
  ${(() => { const sortiert = l.sort((a, b) => (fav.includes(b.id) ? 1 : 0) - (fav.includes(a.id) ? 1 : 0)); const gefiltert = mobFilter.ziel || mobFilter.kontext; const N = gefiltert ? sortiert.length : 6;
    const zeile = r => `<li><span><b><a href="#/mobility/routine/${esc(r.id)}">${esc(r.name)}</a></b>${fav.includes(r.id) ? ' ★' : ''}${r.quelle === 'eigen' ? ' <span class="chip">eigene</span>' : ''}<br><span class="leise klein">${esc(r.dauer_min)} Min. · ${esc(MOB_ZIEL[r.ziel] || '')} · ${esc(MOB_KONTEXT[r.kontext] || '')}</span></span><span><button class="klein" data-a="mob-start" data-v="${esc(r.id)}">Starten</button></span></li>`;
    return `<ul class="eintraege mob-routinen">${sortiert.slice(0, N).map(zeile).join('') || '<li class="leise">Keine Routine für diese Auswahl.</li>'}</ul>${sortiert.length > N ? `<details class="mob-weitere"><summary><b>Weitere Routinen (${sortiert.length - N})</b></summary><ul class="eintraege mob-routinen">${sortiert.slice(N).map(zeile).join('')}</ul></details>` : ''}`; })()}
  <p class="klein"><a href="#/mobility/plan">Eigene Routine nach deinen Angaben zusammenstellen</a></p>
  <details class="karte mob-alle"><summary><b>Alle Übungen (${ueb.length})</b> <span class="leise klein">– nach Körperbereich, mit Anleitung</span></summary>
    <label class="such-feld mob-suche"><span class="sr-only">Übung suchen</span>${ico('suche', 'klein')}<input id="mob-suche" type="search" placeholder="Übung oder Körperbereich suchen" autocomplete="off"></label>
    ${gruppen.map(k => { const l2 = ueb.filter(u => (arr(u.bereiche)[0] || '') === k); return l2.length ? `<section class="mob-gruppe"><h3>${esc(k ? MOB_BEREICH[k] : 'Weitere')} <span class="leise klein">(${l2.length})</span></h3><ul class="anl-liste">${l2.map(ueZeile).join('')}</ul></section>` : ''; }).join('')}
    <p class="leise klein mob-keine" hidden>Keine Übung gefunden.</p></details>
  <p class="leise klein">Dynamisches Aufwärmen, aktive Mobility und statisches Dehnen – kurze Routinen aus geprüften Übungen. Kein Ersatz für Behandlung; keine Garantie für Verletzungsschutz oder Regeneration.</p>`;
}
document.addEventListener('change', ev => { const s = ev.target.closest && ev.target.closest('select[data-a-sel="mob-filter"]'); if (!s) return; mobFilter[s.dataset.k] = s.value; route(); });
document.addEventListener('input', ev => { if (!ev.target || ev.target.id !== 'mob-suche') return; const q = ev.target.value.trim().toLowerCase(); const box = ev.target.closest('.mob-alle'); if (!box) return; let n = 0;
  box.querySelectorAll('.mob-gruppe').forEach(g => { let sichtbar = 0; g.querySelectorAll('li[data-such]').forEach(li => { const an = !q || q.split(/\s+/).every(w => li.dataset.such.includes(w)); li.hidden = !an; if (an) sichtbar++; }); g.hidden = !sichtbar; n += sichtbar; });
  const k = box.querySelector('.mob-keine'); if (k) k.hidden = n > 0; });
function mobRoutineHtml(id) {
  const r = mobRoutine(id); if (!r) return '<p class="leer">Routine nicht gefunden.</p>'; const fav = arr(mobDaten().favoriten).includes(r.id);
  return `<p class="klein"><a class="knopf still klein" href="#/mobility">${ico('zurueck', 'klein')} Mobility</a></p><h1>${esc(r.name)}</h1>
  <p class="leise klein">${esc(r.dauer_min)} Min. · ${esc(MOB_ZIEL[r.ziel] || '')} · ${esc(MOB_KONTEXT[r.kontext] || '')}${Number(r.runden) > 1 ? ` · ${esc(r.runden)} Runden (statisches Dehnen nur in Runde 1)` : ''}</p>
  <div class="knopfreihe"><button class="haupt" data-a="mob-start" data-v="${esc(r.id)}">Routine starten</button><button data-a="mob-fav" data-v="${esc(r.id)}">${fav ? '★ Favorit' : '☆ Als Favorit merken'}</button>${r.quelle === 'eigen' ? `<button class="still" data-a="mob-eigen-weg" data-v="${esc(r.id)}">✕ Löschen</button>` : ''}</div>
  <ol class="tr-liste">${arr(r.uebungen).map(e => { const [uid2, dauer] = String(e).split('|'); const u = mobUeb(uid2.trim()); return `<li class="karte"><div class="zeile" style="justify-content:space-between;align-items:flex-start"><span><b><a href="#/mobility/uebung/${esc(u.id)}">${esc(u.name)}</a></b> <span class="chip">${esc(MOB_ART[u.art] || u.art || '')}</span><br><span class="klein">${esc((dauer || u.dauer_vorschlag || '').trim())}</span></span>${anleitungsKnopf('mob', u.id, '', true)}</div>${u.intensitaet_hinweis ? `<span class="leise klein">${esc(u.intensitaet_hinweis)}</span>` : ''}</li>`; }).join('')}</ol>
  ${r.md ? `<details class="abschnitt-zu"><summary>Wofür, Hinweise und Grenzen</summary>${md(String(r.md).replace(/^\s*# .*\n/, ''))}</details>` : ''}
  <p class="hinweis klein">Deutliches Ziehen ist in Ordnung, Schmerz nicht. Bei Schmerz, Taubheit oder Kribbeln abbrechen. Bei akuten oder ungeklärten Beschwerden ärztlich oder physiotherapeutisch abklären lassen – eine allgemeine Routine ersetzt das nicht.</p>`;
}
function mobUebungHtml(id) {
  const u = mobUeb(id); const q = MOB().quellen || {};
  return `<p class="klein"><a class="knopf still klein" href="javascript:history.back()">${ico('zurueck', 'klein')} zurück</a></p><div class="seitenkopf"><h1>${esc(u.name)}</h1>${anleitungsKnopf('mob', u.id, '')}</div>
  <p class="leise klein">${esc(MOB_ART[u.art] || '')} · ${esc(arr(u.bereiche).map(b => MOB_BEREICH[b] || b).join(', '))} · ${esc(u.dauer_vorschlag || '')} · Hilfsmittel: ${esc(arr(u.hilfsmittel).filter(h => h !== 'keins').map(h => MOB_HILFSMITTEL[h] || h).join(', ') || 'keine')}</p>
  ${MOB_ART_ERKL[u.art] ? `<p class="leise klein">${esc(MOB_ART[u.art])}: ${esc(MOB_ART_ERKL[u.art])}</p>` : ''}${mobStufenHtml(u, false)}
  ${arr((mobDaten().stand || {})[u.id]).length ? `<details class="klein"><summary>Deine Rückmeldungen (${arr(mobDaten().stand[u.id]).length})</summary><ul>${[...arr(mobDaten().stand[u.id])].reverse().map(x => `<li>${esc(datumDE(x.datum))}: Stufe ${esc((mobStufen(u)[x.stufe] || {}).name || '–')} – ${esc((MOB_URTEIL.find(y => y[0] === x.urteil) || ['', x.urteil])[1])}</li>`).join('')}</ul><p class="leise">Eigene Einschätzung, keine Messung.</p></details>` : ''}
  ${u.md ? mdHintergrund(String(u.md).replace(/^\s*# .*\n/, '')) : ''}
  ${u.demo_link ? `<p><a href="${esc(u.demo_link)}" target="_blank" rel="noopener">Demonstration ansehen ↗</a> <span class="leise klein">(${esc(u.demo_link_quelle || 'externe Seite')}${/^\d{4}-\d{2}-\d{2}/.test(String(u.demo_link_geprueft || '')) ? '; geprüft am ' + esc(datumDE(String(u.demo_link_geprueft).slice(0, 10))) : ''})</span></p>` : ''}
  ${arr(u.quellen).length ? `<p class="belege">Quellen: ${arr(u.quellen).map(x => { const k = String(x).replace(/^\^/, ''); const e = q[k]; return e && e.url ? `<a href="${esc(e.url)}" target="_blank" rel="noopener">${esc(String(e.titel).slice(0, 70))}</a>` : esc(e ? e.titel : k); }).join(' · ')}</p>` : ''}`;
}
/* Stufen (leicht / mittel / fortgeschritten) aus der Bibliothek: gewählte Stufe wird gespeichert; Vorschlag zur nächsten Stufe nur
   nach eigenen Rückmeldungen (zweimal hintereinander „zu leicht“ auf derselben Stufe, keine Beschwerden) – nie wegen vergangener Tage. */
const MOB_URTEIL = [['leicht', 'zu leicht'], ['passend', 'passend'], ['schwer', 'zu schwer'], ['schmerz', 'Schmerz/Kribbeln']];
const MOB_ART_ERKL = { dynamisch: 'in ruhiger Bewegung, ohne am Ende zu halten – gut zum Aufwärmen', aktiv: 'die Position aus eigener Muskelkraft erreichen und kontrollieren', statisch: 'ruhig halten und atmen – eher nach dem Training oder separat, nicht direkt vor Kraft- oder Sprungleistung' };
function mobStufen(u) { return arr(u.stufen).map(s => { const m = String(s).match(/^\s*([^:]+):\s*(.*)$/); return m ? { name: m[1].trim(), text: m[2].trim() } : { name: String(s), text: '' }; }); }
function mobStufeIndex(u) { const st = mobStufen(u); if (!st.length) return null; const g = (mobDaten().stufe || {})[u.id]; if (g != null && g < st.length) return g; const mi = st.findIndex(s => /mittel/i.test(s.name)); return mi >= 0 ? mi : 0; }
function mobStufenVorschlag(u) {
  const st = mobStufen(u); if (st.length < 2) return null; const i = mobStufeIndex(u); const h = arr((mobDaten().stand || {})[u.id]).filter(x => x.stufe === i);
  const l2 = h.slice(-2); const letzte = h[h.length - 1];
  if (letzte && letzte.urteil === 'schmerz') return { richtung: -1, text: 'Zuletzt Schmerz oder Kribbeln notiert: heute leichtere Stufe oder die Übung auslassen. Halten Beschwerden an, abklären lassen.' };
  if (letzte && letzte.urteil === 'schwer' && i > 0) return { richtung: -1, text: `Zuletzt „zu schwer“ auf Stufe ${st[i].name} – die leichtere Stufe ist eine gute Wahl.` };
  if (l2.length === 2 && l2.every(x => x.urteil === 'leicht') && i < st.length - 1) return { richtung: 1, text: `Zweimal hintereinander „zu leicht“ auf Stufe ${st[i].name}. Wenn es sich weiter gut anfühlt, kannst du „${st[i + 1].name}“ probieren – du entscheidest.` };
  return null;
}
function mobStufenHtml(u, imLauf) {
  const st = mobStufen(u); if (!st.length) return ''; const i = mobStufeIndex(u); const vs = mobStufenVorschlag(u);
  return `<section class="karte klein mob-stufen"><p style="margin:0"><b>Deine Stufe:</b> ${esc(st[i].name)}${st[i].text ? ` – ${esc(st[i].text)}` : ''}</p>
    <div class="chips-wrap" role="group" aria-label="Stufe wählen">${st.map((s, k) => `<button class="filterchip" data-a="mob-stufe" data-u="${esc(u.id)}" data-v="${k}" aria-pressed="${k === i}">${esc(s.name)}</button>`).join('')}</div>
    ${vs ? `<p class="${vs.richtung < 0 ? 'hinweis warn' : 'hinweis'} klein" style="margin:.4em 0 0">${esc(vs.text)}${vs.richtung ? ` <button class="klein" data-a="mob-stufe" data-u="${esc(u.id)}" data-v="${i + vs.richtung}">${esc(st[i + vs.richtung].name)} wählen</button>` : ''}</p>` : ''}
    ${imLauf ? '' : '<p class="leise" style="margin:.3em 0 0">Die Stufe gilt für alle Routinen mit dieser Übung. Sie steigt nie automatisch.</p>'}</section>`;
}
// Laufansicht: Belege nicht mitten im Schritt (sie stehen gesammelt in der Anleitung)
const inlineOhneBeleg = s => inline(String(s).replace(/\s*\[\[(?:Quellenverzeichnis|Mobility – Grundlagen)#[^\]]+\]\]/g, ''));
/* Geführter Ablauf: Übung für Übung, Zeitangaben aus der Routine; Timer nur als Hilfe */
function mobLaufHtml() {
  const mobLauf = mobDaten().lauf; const r = mobLauf && mobRoutine(mobLauf.id);
  if (!r) return '<p class="leer">Keine Routine aktiv. <a href="#/mobility">Zu den Routinen</a></p>';
  const l = mobFolge(r); const i = Math.min(mobLauf.i, l.length - 1); const [uid2, dauer] = String(l[i].e).split('|'); const u = mobUeb(uid2.trim()); const runden = Math.max(1, Number(r.runden) || 1);
  const dText = String(dauer || u.dauer_vorschlag || ''); const sek = (dText.replace(/\([^)]*\)/g, '').match(/(\d+)\s*(?:–\s*\d+\s*)?s\b/) || [])[1]; const seiten = /je (Seite|Bein|Arm|Fuß)|und (Seite|Arm|Fuß|Bein)/i.test(dText);
  const tKnopf = (txt, name) => `<button class="gross" data-a="timer" data-quelle="mob" data-min="${Number(sek) / 60}" data-name="${esc(name)}">⏱ ${txt}</button>`;
  return `<p class="leise klein">${esc(r.name)} · Schritt ${i + 1} von ${l.length}${runden > 1 ? ` · Runde ${l[i].runde} von ${runden}` : ''}</p><div class="fortschritt"><i style="width:${Math.round(100 * (i + 1) / l.length)}%"></i></div>
  <div class="seitenkopf"><h1>${esc(u.name)}</h1>${anleitungsKnopf('mob', u.id, '')}</div><p class="klein"><b>${esc(dText.trim())}</b> · ${esc(MOB_ART[u.art] || '')}${arr(u.hilfsmittel).includes('matte') ? ' · auf Matte, Teppich oder Handtuch' : ''}</p>${MOB_ART_ERKL[u.art] ? `<p class="leise klein" style="margin-top:-.4em">${esc(MOB_ART[u.art])}: ${esc(MOB_ART_ERKL[u.art])}</p>` : ''}
  ${mobStufenHtml(u, true)}
  ${sek ? `<div class="knopfreihe">${seiten ? tKnopf(`${sek} s links`, u.name + ' links') + tKnopf(`${sek} s rechts`, u.name + ' rechts') : tKnopf(`${sek} s`, u.name)}</div><p class="leise klein">Timer nur als Hilfe; er stoppt bei „Weiter“ und beim Abbrechen. Bei gesperrtem iPhone kann der Ton ausbleiben.</p>` : ''}
  ${(() => { const b = arr(u.anleitung)[0]; return b ? `<section class="karte"><p><b>Start:</b> ${inlineOhneBeleg(String(b.start || ''))}</p><ol class="anl-schritte">${arr(b.schritte).map(x => `<li>${inlineOhneBeleg(String(x))}</li>`).join('')}</ol>${b.intensitaet ? `<p class="klein"><b>Intensität:</b> ${inline(String(b.intensitaet))}</p>` : ''}<p class="leise klein">Fehler, Kontrolle, Varianten und „Dehngefühl oder Schmerz?“ unter „ⓘ Anleitung“.</p></section>` : u.md ? mdHintergrund(String(u.md).replace(/^\s*# .*\n/, '')) : ''; })()}
  <p class="hinweis warn klein">Deutliches Ziehen ist in Ordnung, Schmerz nicht: bei Schmerz, Taubheit oder Kribbeln diese Übung beenden.</p>
  ${(() => { const rk = (mobLauf.rueck || {})[u.id]; return `<div class="klein"><p style="margin:.2em 0"><b>Wie war es?</b> <span class="leise">(freiwillig – für den Stufenvorschlag beim nächsten Mal)</span></p><div class="chips-wrap" role="group" aria-label="Rückmeldung">${MOB_URTEIL.map(([k, n]) => `<button class="filterchip" data-a="mob-rueck" data-u="${esc(u.id)}" data-v="${k}" aria-pressed="${!!rk && rk.urteil === k}">${n}</button>`).join('')}</div></div>`; })()}
  <div style="height:80px"></div>
  <div class="kochnav"><button data-a="mob-schritt" data-v="-1" ${i === 0 ? 'disabled' : ''}>← Zurück</button>${i === l.length - 1 ? '<button class="haupt" data-a="mob-fertig">Fertig ✓</button>' : '<button class="haupt" data-a="mob-schritt" data-v="1">Weiter →</button>'}</div>
  <p><button class="still klein" data-a="mob-abbruch">✕ Routine abbrechen</button></p>`;
}
function mobVerlaufHtml() {
  const v = [...arr(mobDaten().verlauf)].sort((a, b) => b.datum.localeCompare(a.datum));
  return `<h1>Verlauf</h1>${v.length ? `<ul class="eintraege">${v.slice(0, 40).map(x => `<li><span>${esc(datumDE(x.datum))} · <b>${esc(x.name)}</b>${x.vollstaendig ? '' : ' <span class="leise klein">(teilweise)</span>'}${x.dauer_s ? ` <span class="leise klein">· ${Math.max(1, Math.round(x.dauer_s / 60))} Min. von Start bis Ende</span>` : ''}${x.rueck ? `<br><span class="leise klein">${esc(Object.entries(x.rueck).map(([id, y]) => `${mobUeb(id).name}: ${(MOB_URTEIL.find(z => z[0] === y.urteil) || ['', y.urteil])[1]}`).join(' · '))}</span>` : ''}</span></li>`).join('')}</ul>` : '<p class="leise">Noch keine Routine abgeschlossen.</p>'}
  <p class="leise klein">Nur ein Protokoll – daraus wird keine Beweglichkeits-„Messung“ abgeleitet.</p>`;
}
/* Persönliche Routine: aus geprüften Übungen nach Ziel, Bereichen, Zeit, Hilfsmitteln; unerwünschte Übungen ausgeschlossen.
   „Matte“ und „Wand“ sind keine Anschaffung: Boden (Matte, Teppich oder Handtuch) und eine freie Wand gelten als vorhanden, solange du sie nicht abwählst. */
function mobUmgebung(c) { return Array.isArray(c.umgebung) ? c.umgebung : (c.kontext === 'buero' ? ['wand'] : ['matte', 'wand']); }
function mobHmVerfuegbar(c) { return ['keins', ...arr(c.hilfsmittel), ...mobUmgebung(c), ...(c.kontext === 'buero' ? ['stuhl'] : [])]; }   // im Büro ist ein Stuhl da
// Dauer realistisch schätzen: Sätze, Seiten, Richtungen, Haltezeit oder Wiederholungen mit Tempo; plus Wechselzeit
function mobSekunden(u, dauer) {
  const t = String(dauer || u.dauer_vorschlag || ''); const ohneKlammer = t.replace(/\([^)]*\)/g, '');
  const saetze = Number((ohneKlammer.match(/(\d+)(?:\s*–\s*\d+)?\s*×/) || [])[1]) || 1;
  let mult = 1; if (/je (Seite|Bein|Arm|Fuß)/i.test(t)) mult *= 2; if (/je Richtung/i.test(t)) mult *= 2; if (/je Richtung und (Seite|Arm|Fuß|Bein)/i.test(t)) mult *= 2;
  const halt = ohneKlammer.match(/(\d+)(?:\s*–\s*(\d+))?\s*s\b/); const wdh = ohneKlammer.match(/(\d+)(?:\s*–\s*(\d+))?\s*(?:langsame\s+)?(?:Wdh|Kreise)/i);
  const plus = Number((ohneKlammer.match(/\+\s*(\d+)/) || [])[1]) || 0;
  const tempoKl = (t.match(/\(([^)]*)\)/) || [])[1] || ''; const tempoS = (tempoKl.match(/(\d+)\s*s\b/g) || []).reduce((s, x) => s + Number(x.replace(/\D/g, '')), 0);
  const proWdh = tempoS ? Math.max(tempoS, 4) : (/langsam/i.test(t) ? 6 : 4);
  const mitte = m => m[2] ? (Number(m[1]) + Number(m[2])) / 2 : Number(m[1]);
  const kern = halt ? mitte(halt) : wdh ? (mitte(wdh) + plus) * proWdh : 45;
  return Math.round(kern * mult * saetze + (saetze - 1) * 10 + 15);
}
function mobVorschlag(c) {
  const zielArt = c.ziel || 'allgemein';
  const artNach = { vorbereitung: ['dynamisch', 'aktiv'], beweglichkeit: ['statisch', 'aktiv'], aktive_kontrolle: ['aktiv'], allgemein: ['dynamisch', 'aktiv', 'statisch'] }[zielArt];
  const ergaenzArt = { aktive_kontrolle: ['dynamisch'], beweglichkeit: ['dynamisch'] }[zielArt] || [];
  const hm = mobHmVerfuegbar(c); const nein = arr(c.unerwuenscht); const ber = arr(c.bereiche);
  const passt = (u, arten) => arten.includes(u.art) && !nein.includes(u.id) && arr(u.hilfsmittel).every(h => hm.includes(h)) && (!ber.length || arr(u.bereiche).some(b => ber.includes(b)));
  const kand = MOB().uebungen.filter(u => passt(u, artNach)); const kand2 = MOB().uebungen.filter(u => passt(u, ergaenzArt));
  const ziel = (Number(c.minuten) || 10) * 60; const gew = []; let sek = 0; const genutzt = new Set();
  const reihen = ber.length ? ber : [...new Set(kand.concat(kand2).flatMap(u => arr(u.bereiche)))];
  const nimm = (liste, grenze) => { for (let runde = 0; runde < 3 && sek < grenze; runde++) for (const b of reihen) { const u = liste.find(x => !genutzt.has(x.id) && arr(x.bereiche).includes(b)); if (!u) continue; const s = mobSekunden(u); if (sek + s > ziel * 1.1) continue; genutzt.add(u.id); gew.push(u); sek += s; if (sek >= grenze) break; } };
  nimm(kand, ziel);
  // Fehlt ein Bereich oder ist es deutlich zu kurz: ergänzend aus der verwandten Art (z. B. kontrollierte dynamische Übungen), klar gekennzeichnet
  const ergaenzt = []; const fehltHaupt = ber.filter(b => !gew.some(u => arr(u.bereiche).includes(b)));
  const ergaenzen = () => { const vorher = gew.length; nimm(kand2, ziel * 0.75); gew.slice(vorher).forEach(u => ergaenzt.push(u.id)); };
  // Runden: aktive und dynamische Übungen dürfen wiederholt werden; statisches Dehnen nicht (die Dosierung enthält schon 2 Durchgänge)
  const rundenRechnen = () => { const rs = gew.filter(u => u.art !== 'statisch').reduce((s, u) => s + mobSekunden(u), 0); let n = 1, s = sek; while (n < 3 && rs > 0 && s + rs <= ziel * 1.1) { n++; s += rs; } return { n, s }; };
  if (kand2.length && fehltHaupt.length) ergaenzen();   // fehlender Bereich: zuerst abdecken
  let rr = rundenRechnen();
  if (kand2.length && rr.s < ziel * 0.6) { ergaenzen(); rr = rundenRechnen(); }   // auch mit Runden deutlich zu kurz
  if (zielArt === 'vorbereitung') gew.sort((a, b) => (a.art === 'dynamisch' ? 0 : 1) - (b.art === 'dynamisch' ? 0 : 1));
  const runden = rr.n; sek = rr.s;
  return { uebungen: gew, runden, minuten: Math.max(1, Math.round(sek / 60)), fehlend: ber.filter(b => !gew.some(u => arr(u.bereiche).includes(b))), fehltHaupt, ergaenzt, umgebung: mobUmgebung(c) };
}
// Ablauf einer Routine mit Runden: in Runde 2+ nur aktive/dynamische Übungen
function mobFolge(r) {
  const l = arr(r.uebungen); const n = Math.max(1, Number(r.runden) || 1); const out = l.map(e => ({ e, runde: 1 }));
  for (let k = 2; k <= n; k++) l.forEach(e => { const u = mobUeb(String(e).split('|')[0].trim()); if (u.art !== 'statisch') out.push({ e, runde: k }); });
  return out;
}
/* Pausentimer gehören zu einer Einheit (und ggf. einem Satz). Verwaiste Timer werden im ZUSTAND entfernt, nicht nur ausgeblendet:
   – keine aktive Einheit oder andere Einheit → weg (Verwerfen, Beenden, Neuladen nach Abbruch);
   – zugehöriger Satz nicht mehr bestätigt (Korrektur, Rückgängig) → weg.
   Läuft bei jedem Zeichnen der Timer; liefert true, wenn etwas entfernt wurde. */
function trTimerAufraeumen() {
  if (!Array.isArray(timer) || !timer.length) return false; const t = (D && D.training) || {}; const akt = t.aktiv ? arr(t.einheiten).find(e => e.id === t.aktiv) : null;
  const vorher = timer.length;
  timer = timer.filter(x => { if (x.art !== 'pause') return true; if (!akt) return false; if (x.einheit && x.einheit !== akt.id) return false;
    if (x.satz) { const [ui, si] = String(x.satz).split('-').map(Number); const s = akt.uebungen[ui] && akt.uebungen[ui].saetze[si]; if (!s || !s.erledigt) return false; }
    return true; });
  if (timer.length !== vorher) { timerSpeichern(); return true; } return false;
}
const mobTimerStopp = () => { const vorher = timer.length; timer = timer.filter(t => t.quelle !== 'mob'); if (timer.length !== vorher) { timerSpeichern(); zeichneTimer(); } };
function mobPlanHtml() {
  const c = mobDaten().einrichtung || {}; const v = c.ziel ? mobVorschlag(c) : null;
  const chk = (n, w, an, t) => `<label class="wahl-chip"><input type="checkbox" name="${n}" value="${w}" ${an ? 'checked' : ''}> ${t}</label>`;
  return `<h1>Mein Plan</h1><p class="leise klein">Kurze Angaben, daraus wird eine Routine aus geprüften Übungen zusammengestellt. Alles optional und nur auf diesem Gerät.</p>
  <form id="mob-einr" class="karte">
    <div class="zeile"><label class="feld"><span>Ziel</span><select name="ziel">${[['', '–'], ...Object.entries(MOB_ZIEL)].map(([k, n]) => `<option value="${k}" ${c.ziel === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <label class="feld"><span>Minuten</span><input name="minuten" type="number" min="3" max="45" step="1" value="${esc(c.minuten || 10)}" inputmode="numeric" style="width:5em"></label>
      <label class="feld"><span>Wann</span><select name="kontext">${Object.entries(MOB_KONTEXT).map(([k, n]) => `<option value="${k}" ${c.kontext === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>
    <fieldset><legend>Körperbereiche</legend><div class="chips-wrap">${Object.entries(MOB_BEREICH).map(([k, n]) => chk('bereiche', k, arr(c.bereiche).includes(k), n)).join('')}</div></fieldset>
    <fieldset><legend>Platz</legend><div class="chips-wrap">${[['matte', 'Boden zum Hinlegen (Matte, Teppich oder Handtuch)'], ['wand', 'freie Wand oder Türrahmen']].map(([k, n]) => chk('umgebung', k, mobUmgebung(c).includes(k) || arr(c.hilfsmittel).includes(k), n)).join('')}</div>
      <p class="leise klein">Eine Matte ist keine Pflicht – ein Teppich oder Handtuch reicht. Abwählen, wenn du z. B. im Büro nicht auf den Boden kannst.</p></fieldset>
    <fieldset><legend>Hilfsmittel</legend><div class="chips-wrap">${[['band', 'Band'], ['stuhl', 'Stuhl'], ['stange', 'Stange']].map(([k, n]) => chk('hilfsmittel', k, arr(c.hilfsmittel).includes(k), n)).join('')}</div></fieldset>
    <label class="feld"><span>Unerwünschte Übungen</span><select name="unerwuenscht" multiple size="4">${MOB().uebungen.map(u => `<option value="${esc(u.id)}" ${arr(c.unerwuenscht).includes(u.id) ? 'selected' : ''}>${esc(u.name)}</option>`).join('')}</select></label>
    <label class="feld"><span>Einschränkungen oder Beschwerden (nur Notiz)</span><input name="beschwerden" value="${esc(c.beschwerden || '')}"></label>
    <button class="haupt" type="submit">Speichern und Vorschlag zeigen</button></form>
  ${c.beschwerden ? '<p class="hinweis warn klein">Du hast Beschwerden notiert: Die Routine ist allgemein und berücksichtigt sie nicht medizinisch. Bei akuten oder ungeklärten Beschwerden zuerst abklären lassen; Übungen, die schmerzen, weglassen.</p>' : ''}
  ${v ? `<section class="karte"><h2 style="margin-top:0">Vorschlag · ca. ${v.minuten} Min.</h2>${v.runden > 1 ? `<p class="klein"><b>${v.runden} Runden:</b> Die aktiven und dynamischen Übungen gehst du ${v.runden}× durch${v.uebungen.some(u => u.art === 'statisch') ? ', statische Dehnungen nur in Runde 1' : ''}.</p>` : ''}${v.uebungen.length ? `<ol>${v.uebungen.map(u => `<li class="anl-zeile"><span><a href="#/mobility/uebung/${esc(u.id)}">${esc(u.name)}</a> <span class="leise klein">· ${esc(MOB_ART[u.art])}${v.ergaenzt.includes(u.id) ? ' (ergänzend)' : ''} · ${esc(u.dauer_vorschlag || '')} · ca. ${zahlDE(Math.round(mobSekunden(u) / 6) / 10, 1)} Min.${arr(u.hilfsmittel).some(h => h === 'matte') ? ' · auf weicher Unterlage' : ''}</span></span>${anleitungsKnopf('mob', u.id, '', true)}</li>`).join('')}</ol>` : '<p>Mit diesen Angaben passt keine Übung – Bereiche, Platz oder Hilfsmittel erweitern.</p>'}
    ${v.ergaenzt.length ? `<p class="leise klein">Ergänzend: Für ${esc(MOB_ZIEL[c.ziel] || '')} gibt es in der Bibliothek zu wenige passende Übungen, darum kommen kontrollierte dynamische Übungen dazu.</p>` : ''}
    ${v.fehlend.length ? `<p class="leise klein">Für ${esc(v.fehlend.map(b => MOB_BEREICH[b] || b).join(', '))} passte keine Übung zu Ziel, Platz und Hilfsmitteln.</p>` : ''}
    ${v.uebungen.length && v.minuten < (Number(c.minuten) || 10) * 0.7 ? `<p class="leise klein">Kürzer als gewünscht (${v.minuten} statt ${esc(c.minuten || 10)} Min.): Für diese Auswahl gibt es nicht mehr passende Übungen. Weitere Bereiche, Platz oder Hilfsmittel wählen, oder die Routine kürzer lassen – das ist in Ordnung.</p>` : ''}
    <p class="leise klein">Dosierung wie in der Übungsbeschreibung; Dauer geschätzt mit Seitenwechseln. Keine Garantie für mehr Beweglichkeit oder Verletzungsschutz.</p>
    ${v.uebungen.length ? '<button class="klein haupt" data-a="mob-eigen-speichern">Als meine Routine speichern</button>' : ''}</section>` : ''}`;
}

/* ---------- Cardio: getrennt protokolliert, keine Kalorien ins Ernährungsbudget ---------- */
function trCardioHtml() {
  const l = [...arr(trDaten().cardio)].sort((a, b) => b.datum.localeCompare(a.datum));
  const woche = l.filter(x => tageZwischen(x.datum, heute()) < 7).reduce((s, x) => s + (Number(x.minuten) || 0), 0);
  return `<p class="klein"><a class="knopf still klein" href="#/training">${ico('zurueck', 'klein')} Training</a></p><h1>Cardio</h1>
  <form id="tr-cardio" class="karte zeile"><label class="feld"><span>Datum</span><input type="date" name="datum" value="${esc(heute())}"></label><label class="feld"><span>Art</span><input name="art" required placeholder="z. B. Rad, Laufen" style="width:9em"></label><label class="feld"><span>Minuten</span><input name="minuten" type="number" min="1" max="600" inputmode="numeric" required style="width:5em"></label><label class="feld"><span>Intensität</span><select name="intensitaet"><option value="">–</option><option>locker</option><option>mittel</option><option>hart</option></select></label><button class="haupt" type="submit">Eintragen</button></form>
  <p>Letzte 7 Tage: <b>${woche} Min.</b>${trDaten().einrichtung && trDaten().einrichtung.cardio_min ? ` von geplant ${esc(trDaten().einrichtung.cardio_min)} Min.` : ''}</p>
  ${l.length ? `<ul class="eintraege">${l.slice(0, 30).map((x, i) => `<li><span>${esc(datumDE(x.datum))} · <b>${esc(x.art)}</b> ${esc(x.minuten)} Min.${x.intensitaet ? ' · ' + esc(x.intensitaet) : ''}</span><span><button class="still klein" data-a="tr-cardio-weg" data-v="${esc(x.id)}">löschen</button></span></li>`).join('')}</ul>` : '<p class="leise">Noch nichts eingetragen.</p>'}
  <p class="leise klein">Cardio wird getrennt vom Krafttraining gespeichert. Verbrauchte Kalorien werden bewusst nicht geschätzt und nicht zum Ernährungsbudget addiert – Schätzungen weichen oft stark ab.</p>`;
}

/* ---------- Gerät besetzt: Alternativen nach hinterlegter Alternative, Bewegungsmuster, Muskelgruppe ---------- */
/* Passender Ersatz = gleiches Bewegungsmuster bzw. bei Isolation gleicher Hauptmuskel, und mindestens ein gemeinsamer Hauptmuskel.
   Eine gemeinsame Muskelgruppe allein (z. B. „Rücken“ bei Latzug und Kreuzheben) reicht nicht. Freie Auswahl ist davon getrennt. */
const MUSKEL_NAME = { brust: 'Brust', latissimus: 'Latissimus', oberer_ruecken: 'oberer Rücken', rueckenstrecker: 'Rückenstrecker', vordere_schulter: 'vordere Schulter', seitliche_schulter: 'seitliche Schulter', hintere_schulter: 'hintere Schulter', bizeps: 'Bizeps', trizeps: 'Trizeps', quadrizeps: 'Quadrizeps', beinbeuger: 'Beinbeuger', waden: 'Waden', gesaess: 'Gesäß', rumpf: 'Rumpf', adduktoren: 'Adduktoren', unterarme: 'Unterarme' };
/* Gerätenamen: EINE zentrale Zuordnung für Bibliothek, Ersatzvorschläge und Anzeige. „rack“ ist bei Langhantel-Übungen Teil der Langhantel-Station. */
const GERAET_LESBAR = { langhantel: 'Langhantel', rack: 'Rack/Hantelständer', kurzhantel: 'Kurzhanteln', kabel: 'Kabelzug', maschine: 'Maschine', klimmzugstange: 'Klimmzugstange', bank: 'Bank', band: 'Widerstandsband', kettlebell: 'Kettlebell', koerpergewicht: 'Körpergewicht' };
const geraetName = g => GERAET_LESBAR[g] || g;
function ersatzVorschlaege(info, ohne) {
  const ein = trDaten().einrichtung || {}; const ger = arr(ein.geraete); const nein = arr(ein.unerwuenscht);
  const haupt = arr(info.muskeln_haupt); const iso = !info.bewegungsmuster || info.bewegungsmuster === 'isolation';
  const geraete = x => arr(x.geraet).filter(g => g !== 'bank').map(geraetName);
  return alleUebungen().filter(x => x.id !== info.id && !arr(ohne).includes(x.id) && !nein.includes(x.id)).map(x => {
    const gemein = arr(x.muskeln_haupt).filter(m => haupt.includes(m)); const hinterlegt = arr(info.alternativen).includes(x.id);
    const gleichesMuster = !iso && x.bewegungsmuster === info.bewegungsmuster; const gleicheRolle = iso && x.bewegungsmuster === 'isolation' && arr(x.muskeln_haupt)[0] === haupt[0];
    if (!(gemein.length && (gleichesMuster || gleicheRolle)) && !(hinterlegt && gemein.length)) return null;
    const warum = [gleichesMuster ? 'gleiches Bewegungsmuster (' + (PLATZ_NAME[x.bewegungsmuster] || MUSTER_NAME[x.bewegungsmuster] || x.bewegungsmuster) + ')' : gleicheRolle ? 'gleiche Rolle (Isolation)' : 'in der Bibliothek als Alternative hinterlegt', 'Zielmuskel ' + gemein.map(m => MUSKEL_NAME[m] || m).join(', ')];
    const gA = geraete(info), gB = geraete(x); const unterschied = [!gleichesMuster && !gleicheRolle && x.bewegungsmuster !== info.bewegungsmuster ? `anderes Bewegungsmuster (${PLATZ_NAME[x.bewegungsmuster] || MUSTER_NAME[x.bewegungsmuster] || x.bewegungsmuster} statt ${PLATZ_NAME[info.bewegungsmuster] || MUSTER_NAME[info.bewegungsmuster] || info.bewegungsmuster})` : '', gB.join('/') !== gA.join('/') ? `Gerät: ${gB.join('/') || '–'} statt ${gA.join('/') || '–'}` : '', arr(x.muskeln_haupt).filter(m => !haupt.includes(m)).length ? 'zusätzlich ' + arr(x.muskeln_haupt).filter(m => !haupt.includes(m)).map(m => MUSKEL_NAME[m] || m).join(', ') : ''].filter(Boolean);
    const verfuegbar = !ger.length || x.quelle === 'eigen' || uebVerfuegbar(x, ger);
    return { u: x, warum: warum.join(' · '), unterschied: unterschied.join(' · '), verfuegbar, punkte: (hinterlegt ? 1 : 0) + (gleichesMuster || gleicheRolle ? 3 : 0) + gemein.length + (verfuegbar ? 2 : 0) };
  }).filter(Boolean).sort((a, b) => b.punkte - a.punkte).slice(0, 6);
}
function tauschHtml(u, ui, info) {
  /* Ersatzvorschläge sind eine Zusatzhilfe: ein Fehler darin darf die Satzansicht nie blockieren */
  let vs = [];
  try { vs = ersatzVorschlaege(info || {}); } catch (err) { console.error('Ersatzvorschläge', err); return '<p class="leise klein">Alternativen können gerade nicht berechnet werden. Du kannst trotzdem frei eine andere Übung wählen:</p>' + tauschFreiHtml(u, ui); }
  return `${vs.length ? `<p class="klein" style="margin:.4em 0 .2em"><b>Passende Alternativen</b></p><ul class="ersatz-liste">${vs.map(v => `<li><button type="button" class="klein" data-a="tr-tausch" data-u="${ui}" data-v="${esc(v.u.id)}">${esc(v.u.name)}</button><span class="leise klein">${esc(v.warum)}${v.unterschied ? '. Anders: ' + esc(v.unterschied) : ''}${v.verfuegbar ? '' : ' · laut deiner Einrichtung evtl. nicht verfügbar'}</span></li>`).join('')}</ul>` : '<p class="leise klein">Keine passende Alternative in der Bibliothek.</p>'}
    ${tauschFreiHtml(u, ui)}`;
}
function tauschFreiHtml(u, ui) {
  return `<details class="klein"><summary>Andere Übung frei wählen</summary><select data-tr-tausch="${ui}" aria-label="Beliebige andere Übung"><option value="">– beliebige Übung –</option>${alleUebungen().filter(x => x.id !== u.uebung).map(x => `<option value="${esc(x.id)}">${esc(x.name)}${x.quelle === 'eigen' ? ' (eigene)' : ''}</option>`).join('')}</select><p class="leise klein">Bewusst freie Wahl – nicht unbedingt gleichwertig.</p></details>
    <p class="leise klein">Gewichte werden nicht übertragen – jede Übung hat einen eigenen Verlauf. Bereits abgeschlossene Sätze bleiben bei der bisherigen Übung.</p>`;
}
// Tausch: erledigte Sätze bleiben bei der alten Übung; offene Sätze wandern in einen neuen Eintrag direkt dahinter
function trTausche(d, ui, neu) {
  const e = d.training.einheiten.find(x => x.id === d.training.aktiv); const u = e.uebungen[ui]; if (!u || !neu || neu === u.uebung) return;
  const offen = u.saetze.filter(s => !s.erledigt).map(s => Object.assign({}, s, { kg: '', wdh: '', rir: '', erledigt: false }));
  const n = { uebung: neu, ersetzt: u.uebung, wdh_von: u.wdh_von, wdh_bis: u.wdh_bis, pause_s: u.pause_s, ziel_rir: u.ziel_rir, je_seite: ueb(neu).je_seite || false, saetze: offen.length ? offen : [{ art: 'arbeit', kg: '', wdh: '', rir: '', erledigt: false }], notiz: '', beschwerde: false };
  if (u.saetze.some(s => s.erledigt)) { u.saetze = u.saetze.filter(s => s.erledigt); u.ersetzt_durch = neu; e.uebungen.splice(ui + 1, 0, n); }
  else e.uebungen.splice(ui, 1, n);
  return n;
}
/* ---------- Heute weniger Zeit: kürzen nach Reihenfolge, Pausen bleiben ---------- */
let trZeitMin = ''; let trZeitVorschlag = null;
// Einseitige Arbeitssätze: zweimal Arbeitszeit plus Seitenwechsel
const satzSek = (u, s) => (u.je_seite && s.art === 'arbeit' ? 90 + (u.seiten_pause_s != null && u.seiten_pause_s !== '' ? Number(u.seiten_pause_s) : 15) : 45) + (s.art === 'arbeit' ? (Number(u.pause_s) || 90) : 60);
function einheitRestSek(e) { return e.uebungen.reduce((sum, u) => sum + u.saetze.filter(s => !s.erledigt).reduce((a, s) => a + satzSek(u, s), 0), 0); }
function zeitKuerzen(e, minuten) {
  // Kopie der offenen Sätze; zuerst je Übung (von hinten) einen Arbeitssatz streichen, wenn mind. 3 offen; dann ganze Übungen von hinten (die erste bleibt)
  const ziel = minuten * 60; const plan = e.uebungen.map(u => ({ offenA: u.saetze.filter(s => !s.erledigt && s.art === 'arbeit').length, offenW: u.saetze.filter(s => !s.erledigt && s.art === 'aufwaerm').length, weg: 0, ganz: false }));
  const rest = () => plan.reduce((sum, p, i) => p.ganz ? sum : sum + (p.offenA - p.weg) * satzSek(e.uebungen[i], { art: 'arbeit' }) + p.offenW * 105, 0);
  // Zuerst Übungen, die im Plan als optional bzw. „zusätzlich“ markiert sind (von hinten), dann Sätze, dann weitere Übungen
  // Ganz zuerst: im Plan als optional markierte Einzelsätze (z. B. „3. Satz, wenn Zeit ist“) – sie stehen am Ende der Arbeitssätze
  for (let i = plan.length - 1; i >= 0 && rest() > ziel; i--) { const opt = e.uebungen[i].saetze.filter(s => !s.erledigt && s.art === 'arbeit' && s.optional).length; while (plan[i].weg < opt && rest() > ziel) plan[i].weg++; }
  for (let i = plan.length - 1; i >= 1 && rest() > ziel; i--) if (e.uebungen[i].optional && plan[i].offenA + plan[i].offenW > 0) plan[i].ganz = true;
  for (let i = plan.length - 1; i >= 0 && rest() > ziel; i--) if (!plan[i].ganz && plan[i].offenA - plan[i].weg >= 3) plan[i].weg++;
  for (let i = plan.length - 1; i >= 1 && rest() > ziel; i--) if (plan[i].offenA + plan[i].offenW > 0) plan[i].ganz = true;
  return { plan, rest: rest(), passt: rest() <= ziel };
}
function trZeitVorschauHtml(e) {
  const v = trZeitVorschlag; if (!v) return '';
  const aend = v.plan.map((p, i) => p.ganz ? `<li><b>${esc(ueb(e.uebungen[i].uebung).name)}</b>: entfällt heute</li>` : p.weg ? `<li>${esc(ueb(e.uebungen[i].uebung).name)}: ${p.weg} Arbeitssatz weniger</li>` : '').join('');
  return `${aend ? `<ul>${aend}</ul>` : '<p class="klein">Passt ohne Kürzung.</p>'}<p class="leise klein">Danach ca. ${Math.round(v.rest / 60)} Min.${v.passt ? '' : ' – reicht trotzdem nicht ganz; die erste Übung bleibt immer erhalten.'} Pausen werden nicht verkürzt. Zuerst fallen als optional markierte Übungen weg, danach gilt: Reihenfolge der Routine = Priorität.</p>
    ${aend ? '<div class="knopfreihe"><button class="klein haupt" data-a="tr-zeit-ok">So kürzen</button><button class="klein still" data-a="tr-zeit-ab">Abbrechen</button></div>' : ''}`;
}

/* ---------- Privater Plan-Import (Datei liegt nur lokal, nie im öffentlichen Katalog) ----------
   Legt Plan, Routinen und fehlende eigene Übungen an; vorhandene Routinen bleiben unberührt; doppelter Import wird erkannt. */
// Eigene Übungen der Datei auf Bibliotheksübungen abbilden, sobald es sie gibt (dann mit geprüfter Anleitung)
function trImportZuordnung(obj) { const m = {}; arr(obj.uebungen).forEach(u => { if (u.bibliothek && (K.uebungen || []).some(x => x.id === u.bibliothek)) m[u.id] = u.bibliothek; }); return m; }
function trainingsplanImport(obj) {
  if (!obj || obj.art !== 'fitomat-trainingsplan') throw new Error('Das ist keine Fitomat-Plan-Datei (erwartet: art „fitomat-trainingsplan“).');
  if (!obj.plan || !Array.isArray(obj.routinen) || !obj.routinen.length) throw new Error('Trainingsplan-Datei unvollständig.');
  const schon = (trDaten().plaene || []).some(p => p.import_id && p.import_id === obj.import_id);
  const fehlendNein = arr(obj.unerwuenschte_uebungen).filter(x => !arr((trDaten().einrichtung || {}).unerwuenscht).includes(x));
  if (schon) {
    // Ergänzen statt doppelt anlegen: nur offene Satzzahlen („wird vor der Übung abgefragt“) mit der Angabe aus dem neuen Plan füllen – nie eigene Werte überschreiben
    const map0 = trImportZuordnung(obj); const patches = [];
    obj.routinen.forEach(r => { const alt = trDaten().routinen.find(x => x.import_id === obj.import_id && x.name === r.name); if (!alt) return;
      r.uebungen.forEach((x, i) => { const y = alt.uebungen[i]; const id = map0[x.uebung] || x.uebung; if (!y || y.uebung !== id || !(Number(x.saetze) > 0)) return;
        if (y.saetze_offen && !(Number(y.saetze) > 0)) patches.push({ rid: alt.id, i, saetze: Number(x.saetze), saetze_optional: Number(x.saetze_optional) || 0, notiz: x.notiz || '', name: `${r.name}: ${ueb(id).name}` }); }); });
    const teile = [patches.length ? `Satzzahl ergänzt: ${patches.map(p => `${p.name} → ${p.saetze_optional ? `${p.saetze - p.saetze_optional}–${p.saetze}` : p.saetze} Sätze`).join('; ')}` : '', fehlendNein.length ? 'Liste unerwünschter Übungen für Vorschläge ergänzt' : ''].filter(Boolean);
    return { doppelt: true, etwasNeu: fehlendNein.length > 0 || patches.length > 0, text: `„${obj.plan.name}“ wurde bereits importiert – es wird nichts doppelt angelegt.${teile.length ? ' ' + teile.join('. ') + '.' : ''}`, anwenden: d => { const t = d.training;
      if (fehlendNein.length) { t.einrichtung = Object.assign({}, t.einrichtung); t.einrichtung.unerwuenscht = [...new Set([...arr(t.einrichtung.unerwuenscht), ...fehlendNein])]; }
      patches.forEach(p => { const r = t.routinen.find(x => x.id === p.rid); const y = r && r.uebungen[p.i]; if (!y || !y.saetze_offen) return; y.saetze = p.saetze; delete y.saetze_offen; if (p.saetze_optional) y.saetze_optional = p.saetze_optional; if (p.notiz && (!y.notiz || /Satzanzahl wurde nicht angegeben/.test(y.notiz))) y.notiz = p.notiz; }); } };
  }
  const map = trImportZuordnung(obj);
  const neueUeb = arr(obj.uebungen).filter(u => !map[u.id] && !alleUebungen().some(x => x.id === u.id));
  return { text: `${obj.plan.block ? `Trainingsblock ab ${datumDE(obj.plan.block.start)} mit ${arr(obj.plan.block.wochen).length} Wochen (wird aktiv; ${(trDaten().plaene || []).some(p => arr(obj.plan.ersetzt_import_id).includes(p.import_id) && !p.archiviert) ? 'dein bisheriger Plan wird archiviert und bleibt erhalten' : 'der bisher aktive Plan bleibt erhalten'}). ` : ''}${obj.routinen.length} Einheiten, ${obj.routinen.reduce((s, r) => s + r.uebungen.length, 0)} Übungseinträge${Object.keys(map).length ? `, ${Object.keys(map).length} Übungen aus der Bibliothek zugeordnet` : ''}${neueUeb.length ? `, ${neueUeb.length} als eigene Übung angelegt` : ''}. Startgewichte sind historische Angaben – sie werden vorausgefüllt, aber nicht als Leistung gespeichert. Vorhandene Pläne, Trainings, Mahlzeiten und Vorräte bleiben unverändert.`,
    anwenden: d => { const t = d.training || (d.training = { uebungen: [], routinen: [], einheiten: [], aktiv: null, koerpergewicht: [] }); t.plaene = t.plaene || []; t.einstellungen = t.einstellungen || { auto_pause: true, ton: true };
      neueUeb.forEach(u => t.uebungen.push(JSON.parse(JSON.stringify(u))));
      const ids = {}; obj.routinen.forEach(r => { const id = uid('rou'); ids[r.key] = id; t.routinen.push({ id, name: r.name, historisch: obj.plan.art === 'historisch', import_id: obj.import_id, uebungen: JSON.parse(JSON.stringify(r.uebungen)).map(x => { const def = arr(obj.uebungen).find(u => u.id === x.uebung); if (map[x.uebung]) { if (!x.variante && def && def.bibliothek_variante) x.variante = def.bibliothek_variante; x.uebung = map[x.uebung]; } return x; }) }); });
      const neuPlan = { id: uid('plan'), import_id: obj.import_id, name: obj.plan.name, art: obj.plan.art || 'eigen', hinweis: obj.plan.hinweis || '', aktiv: !t.plaene.some(p => p.aktiv), erstellt: heute(), einheiten: arr(obj.einheiten).filter(pe => ids[pe.routine]).map(pe => ({ routine: ids[pe.routine], tag: pe.tag || '' })) };
      t.plaene.push(neuPlan);
      // 2.47: Trainingsblock (Wochen, Wechselplätze, Modi) – der Block wird aktiv, der bisherige Plan bleibt erhalten
      if (obj.plan.block && typeof blImportAnwenden === 'function') blImportAnwenden(d, obj, ids, neuPlan);
      if (obj.einstellungen && obj.einstellungen.aufwaermen_text) t.einstellungen.aufwaermen_text = obj.einstellungen.aufwaermen_text;
      // Persönliche Abneigungen (z. B. Überkopf-Trizeps) für Vorschläge übernehmen, ohne vorhandene Angaben zu löschen
      if (arr(obj.unerwuenschte_uebungen).length) { t.einrichtung = Object.assign({}, t.einrichtung); t.einrichtung.unerwuenscht = [...new Set([...arr(t.einrichtung.unerwuenscht), ...arr(obj.unerwuenschte_uebungen)])]; } } };
}

/* Geschätzte Dauer einer Routine (Modell, keine Messung): 5 Min. allgemeines Aufwärmen; Aufwärmsatz 40 s + 60 s Pause;
   Arbeitssatz 40 s (einseitig 2 × 40 s + Seitenwechsel); eingestellte Pause zwischen den Arbeitssätzen; 2 Min. Geräte-/Übungswechsel.
   Optionale Übungen getrennt. Offene Satzanzahl zählt nicht mit (wird angezeigt). */
function routineDauer(r) {
  // Optionale Einzelsätze (saetze_optional) zählen zur optionalen Zeit, nicht zur Kernzeit
  const ex = (x, nur) => { const alle = Number(x.saetze) || 0; const so = Math.min(Number(x.saetze_optional) || 0, Math.max(0, alle - 1)); if (nur === 'opt') { const satz = x.je_seite ? 80 + (x.seiten_pause_s != null && x.seiten_pause_s !== '' ? Number(x.seiten_pause_s) : 15) : 40; return so * (satz + (Number(x.pause_s) || 120)); } const n = alle - so; const aw = x.aufwaerm == null ? 1 : Number(x.aufwaerm) || 0; const satz = x.je_seite ? 80 + (x.seiten_pause_s != null && x.seiten_pause_s !== '' ? Number(x.seiten_pause_s) : 15) : 40; return aw * 100 + n * satz + Math.max(0, n - 1) * (Number(x.pause_s) || 120) + 120; };
  const l = arr(r.uebungen); const kern = 300 + l.filter(x => !x.optional).reduce((a, x) => a + ex(x), 0); const opt = l.filter(x => x.optional).reduce((a, x) => a + ex(x), 0) + l.reduce((a, x) => a + ex(x, 'opt'), 0);
  return { min: Math.round(kern / 60), optMin: Math.round(opt / 60), offen: l.some(x => x.saetze_offen && !(Number(x.saetze) > 0)) };
}
const routineDauerText = r => { const d = routineDauer(r); return `ca. ${d.min} Min.${d.optMin ? ` (+ ${d.optMin} Min. optional)` : ''}${d.offen ? ' + Übung mit offener Satzanzahl' : ''}`; };

/* ---------- Plan bearbeiten ---------- */
function trPlanHtml(id) {
  const t = trDaten(); const p = t.plaene.find(x => x.id === id); if (!p) return '<p class="leer">Plan nicht gefunden.</p>';
  const rn = rid => (t.routinen.find(r => r.id === rid) || { name: 'Einheit fehlt' }).name;
  return `<p class="klein"><a class="knopf still klein" href="#/training">${ico('zurueck', 'klein')} Training</a></p>
  <label class="feld"><span>Name des Plans</span><input data-tr-plan-name="${esc(p.id)}" value="${esc(p.name)}"></label>
  ${p.hinweis && String(p.hinweis).length > 70 ? `<details class="leise klein plan-hinweis"><summary>${esc(PLAN_ART[p.art] || '')}${p.aktiv ? ' · aktiv' : ''} · Hinweis zum Plan</summary><p>${esc(p.hinweis)}</p></details>` : `<p class="leise klein">${esc(PLAN_ART[p.art] || '')}${p.aktiv ? ' · aktiv' : ''}${p.hinweis ? ' · ' + esc(p.hinweis) : ''}</p>`}
  ${planPruefungHtml(p)}
  ${typeof blPlanTabelleHtml === 'function' ? blPlanTabelleHtml(p) : ''}
  <h2>Einheiten</h2>${p.block ? `<p class="leise klein">Trainingsblock: Die Tage unten gelten für die laufende Woche (${esc(typeof blKurzText === 'function' && p.aktiv ? blKurzText() : '')}). Sie ergeben sich aus dem Block und dem Schalter „5 · 4 · 3 Tage · Erholung“ in der Training-Übersicht; Uhrzeiten bleiben je Wochentag gespeichert.</p>` : ''}
  ${(() => { const rs = p.einheiten.map(pe => t.routinen.find(r => r.id === pe.routine)).filter(Boolean); const ohne = rs.flatMap(r => r.uebungen).filter(x => (x.referenz_kg || x.start_kg) && !vergleichbareEinheiten(x.uebung, x.variante, null).length).length; const offen = rs.flatMap(r => r.uebungen.filter(x => x.saetze_offen && !(Number(x.saetze) > 0)).map(x => r.name + ': ' + ueb(x.uebung).name)); const unklar = rs.flatMap(r => r.uebungen.filter(x => x.gewicht_hinweis && !vergleichbareEinheiten(x.uebung, x.variante, null).length).map(x => r.name.split(' – ')[0] + ': ' + ueb(x.uebung).name));
    return ohne || offen.length || unklar.length ? `<details class="hinweis klein vor-start"><summary><b>Vor dem ersten Training prüfen</b> <span class="leise">(${[ohne ? `${ohne} Startgewichte` : '', offen.length ? `${offen.length} offene Satzzahl${offen.length === 1 ? '' : 'en'}` : '', unklar.length ? `${unklar.length} unklare Gewichtsangabe${unklar.length === 1 ? '' : 'n'}` : ''].filter(Boolean).join(', ')})</span></summary><ul>${ohne ? `<li>${ohne} Startgewichte sind ${p.art === 'historisch' ? 'historische Angaben' : 'Startwerte'}: vorausgefüllt, jederzeit änderbar, nicht als Leistung gespeichert. Gesteigert wird erst nach deinen eigenen bestätigten Einheiten.</li>` : ''}${offen.length ? `<li>Satzanzahl offen: ${esc(offen.join(', '))} – wird vor der Übung abgefragt.</li>` : ''}${unklar.length ? `<li>Gewichtsangabe unklar (gesamt oder je Seite, Kabelübersetzung): ${esc(unklar.join(', '))}.</li>` : ''}</ul></details>` : ''; })()}
  ${p.einheiten.length ? `<p class="leise klein" title="Schätzung aus Sätzen, Pausen, Aufwärmsätzen, Seitenwechsel und ca. 2 Min. Gerätewechsel je Übung, plus 5 Min. allgemeines Aufwärmen">Dauer geschätzt (Sätze, Pausen, Wechsel, Aufwärmen) – keine Messung.</p><ol class="tr-liste plan-einheiten">${p.einheiten.map((pe, i) => `<li class="karte"><div class="zeile" style="justify-content:space-between;align-items:center"><b><a href="#/training/routine/${esc(pe.routine)}">${esc(rn(pe.routine))}</a>${(() => { const r0 = t.routinen.find(r => r.id === pe.routine); return r0 ? `<br><span class="leise klein" style="font-weight:400">${esc(routineDauerText(r0))}</span>` : ''; })()}</b>
      <button class="haupt klein" data-a="tr-start" data-v="${esc(pe.routine)}" data-plan="${esc(p.id)}" data-pe="${i}" ${t.aktiv ? 'disabled' : ''}>▶ Starten</button></div>
      <div class="zeile pe-leiste">
      ${(() => { const r = t.routinen.find(x => x.id === pe.routine); return r && r.uebungen.length ? `<details class="klein pe-uebungen"><summary>Übungen (${r.uebungen.length})</summary><p style="margin:.3em 0"><a href="#/training/routine/${esc(pe.routine)}">Übungen und Startwerte bearbeiten</a></p><ul class="anl-liste">${r.uebungen.map(x => `<li><span>${esc(ueb(x.uebung).name)}${x.variante ? ` <span class="leise">· ${esc(x.variante)}</span>` : ''}</span>${anleitungsKnopf('tr', x.uebung, x.variante, true)}</li>`).join('')}</ul></details>` : `<a class="klein" href="#/training/routine/${esc(pe.routine)}">Übungen und Startwerte</a>`; })()}
      <details class="klein pe-bearb"><summary>${pe.tag ? esc((WOCHENTAGE.find(w => w[0] === pe.tag) || [, ''])[1]) : 'flexibel'}${pe.uhrzeit ? ' ' + esc(pe.uhrzeit) : ''} · Tag, Reihenfolge</summary>
      <div class="zeile"><label class="feld"><span>Wochentag (optional)</span><select data-tr-pe-tag="${i}"><option value="">flexibel</option>${WOCHENTAGE.map(([k, n]) => `<option value="${k}" ${pe.tag === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <label class="feld"><span>Uhrzeit (optional)</span><input type="time" data-tr-pe-zeit="${i}" value="${esc(pe.uhrzeit || '')}"></label></div>
      <div class="reihen-knoepfe"><button class="still" data-a="tr-pe-hoch" data-v="${i}" ${i ? '' : 'disabled'} aria-label="Einheit nach oben">▲ nach oben</button><button class="still" data-a="tr-pe-weg" data-v="${i}">✕ entfernen</button></div></details></div></li>`).join('')}</ol>` : '<p class="leise">Noch keine Einheit im Plan.</p>'}
  <div class="knopfreihe">${p.aktiv ? `<button data-a="tr-plan-inaktiv" data-v="${esc(p.id)}">Deaktivieren</button>` : `<button class="haupt" data-a="tr-plan-aktiv" data-v="${esc(p.id)}">Als aktiven Plan verwenden</button>`}</div>
  <details class="karte plan-mehr"${!p.einheiten.length || (trQrAnzeige && trQrAnzeige.id === p.id) ? ' open' : ''}><summary><b>Plan bearbeiten</b> <span class="leise klein">Einheit hinzufügen, duplizieren, übertragen, archivieren</span></summary>
  <div class="zeile"><label class="feld" style="flex:1 1 200px"><span>Einheit hinzufügen</span><select id="tr-pe-neu"><option value="">– Routine wählen –</option>${t.routinen.map(r => `<option value="${esc(r.id)}">${esc(r.name)}</option>`).join('')}</select></label><button data-a="tr-pe-add" data-v="${esc(p.id)}">hinzufügen</button><button class="still" data-a="tr-pe-neu" data-v="${esc(p.id)}">neue Einheit anlegen</button></div>
  <div class="knopfreihe"><button data-a="tr-plan-kopie" data-v="${esc(p.id)}">Duplizieren (eigene Variante)</button><button data-a="tr-plan-qr" data-v="${esc(p.id)}">Auf anderes Gerät übertragen (QR)</button>${p.archiviert ? `<button data-a="tr-plan-zurueck" data-v="${esc(p.id)}">Aus dem Archiv holen</button>` : `<button data-a="tr-plan-archiv" data-v="${esc(p.id)}">Archivieren</button>`}<button class="still" data-a="tr-plan-weg" data-v="${esc(p.id)}">✕ Plan löschen</button></div>
  ${trQrAnzeige && trQrAnzeige.id === p.id ? `<section class="karte" id="tr-qr"><h2 style="margin-top:0">Auf anderes Gerät übertragen</h2>
    <p class="hinweis warn klein"><b>Privat:</b> Der Code enthält diesen Plan mit Startgewichten. Nur mit dem eigenen Gerät scannen, nicht fotografieren oder teilen.</p>
    ${trQrAnzeige.html ? `<p class="klein">Der Plan ist zu groß für einen Code: alle Teile nacheinander scannen (Reihenfolge egal). Erst nach dem letzten Teil erscheint die Vorschau.</p>${trQrAnzeige.html}` : `<div class="qr-gross">${trQrAnzeige.svg}</div>`}
    <p class="klein">Mit der Kamera des anderen Geräts scannen → Fitomat öffnet sich mit einer Vorschau unter Training → Pläne. Der Plan steht nur im Teil der Adresse nach „#“, der nicht an den Server gesendet wird.</p>
    <div class="knopfreihe"><button class="klein" data-a="tr-qr-kopieren">Plan-Code kopieren</button><button class="klein still" data-a="tr-qr-zu">Ausblenden</button></div></section>` : ''}
  <p class="leise klein">Die Kopie bekommt eigene Einheiten (Routinen); Änderungen daran lassen das Original und alle gespeicherten Trainings unverändert. Beim Löschen eines Plans bleiben Routinen und Trainingsverlauf erhalten.</p></details>`;
}

/* ---------- Einseitig in der Tabelle: je Arbeitssatz eine Zeile links und eine rechts (Reihenfolge wählbar) ---------- */
function gewichtSeiteText(info) {
  if (info.gewicht_bezug === 'gesamt') return 'kg gesamt'; const g = arr(info.geraet).map(String);
  if (g.includes('kurzhantel')) return 'kg der Hantel in der arbeitenden Hand'; if (g.includes('maschine') || g.includes('kabel')) return 'kg laut Gerät, für die eine arbeitende Seite';
  const b = gewichtArt(info); return /je Seite|je Hantel/.test(b) ? 'kg je Seite' : b + ' je Seite';
}
function trSeitenZeileHtml(u, ui, s, si, l) {
  const zeit = istZeit(u); const k = zeit ? 'sek' : 'wdh'; const sd = s.seiten && s.seiten.l ? s.seiten : seitenLeer();
  const nr = u.saetze.filter((x, xi) => x.art === 'arbeit' && xi <= si).length; const vs = l ? l.saetze[nr - 1] : null;
  const vorher = vs ? (vs.seiten && vs.seiten.l ? seitenText(vs) : satzTextBasis(vs)) : '–';
  const ph = (x, f) => vs && vs.seiten && vs.seiten[x] && seitWert(vs.seiten[x][f]) ? vs.seiten[x][f] : f === 'rir' ? '' : trVorher(u, l, si, f);
  const folge = seitenFolge(u);
  return `<tr class="tr-lr-satz ${s.erledigt ? 'erledigt' : ''}"><td><span class="tr-lr-nr">W${nr}</span></td><td class="vorher">${esc(vorher)}</td>
    <td colspan="3"><div class="tr-lr">${folge.map(x => `<div class="tr-lr-z${s.nur_seite && s.nur_seite !== x ? ' leer' : ''}"><b class="tr-lr-k" title="${SEITE_NAME[x]}">${SEITE_K[x]}</b>
      <input type="number" inputmode="decimal" step="0.25" min="0" value="${esc(sd[x].kg ?? '')}" placeholder="${esc(ph(x, 'kg'))}" data-tr-seite="${x}:kg" data-u="${ui}" data-s="${si}" aria-label="${SEITE_NAME[x]}: Gewicht kg">
      <input type="number" inputmode="numeric" step="${zeit ? 5 : 1}" min="0" value="${esc(sd[x][k] ?? '')}" placeholder="${esc(ph(x, k))}" data-tr-seite="${x}:${k}" data-u="${ui}" data-s="${si}" aria-label="${SEITE_NAME[x]}: ${zeit ? 'Sekunden' : 'Wiederholungen'}">
      ${zeit ? '<span class="leise">–</span>' : `<select data-tr-seite="${x}:rir" data-u="${ui}" data-s="${si}" aria-label="${SEITE_NAME[x]}: RIR"><option value=""></option>${[0, 1, 2, 3, 4, '5+'].map(r => `<option ${String(sd[x].rir) === String(r) ? 'selected' : ''}>${r}</option>`).join('')}</select>`}</div>`).join('')}
      <div class="tr-lr-akt"><button class="klein still" data-a="tr-seite-gleich" data-u="${ui}" data-s="${si}">= wie ${SEITE_K[folge[0]]}</button>${s.nur_seite ? `<span class="chip">nur ${SEITE_NAME[s.nur_seite]}</span>` : sd.gleich ? '<span class="leise">L = R</span>' : ''}</div></div></td>
    <td><button class="klein ${s.erledigt ? '' : 'haupt'}" data-a="tr-satz-ok" data-u="${ui}" data-s="${si}" aria-label="Satz ${s.erledigt ? 'wieder öffnen' : 'abschließen (beide Seiten)'}">${s.erledigt ? ico('haken', 'klein') : '<span class="tr-ok-text">fertig</span>'}</button></td></tr>`;
}
// Steuerzeile für einseitige Übungen (Tabelle und geführter Modus): Reihenfolge, Seitenpause, Gewichtsbezug
function seitenSteuerHtml(u, ui, gefuehrt) {
  const [a1, b1] = seitenFolge(u); const sek = Number(u.seiten_pause_s) || 30;
  // 2.35 geführt: Reihenfolge und Erklärung eingeklappt (Seitenwechsel-Knopf steht in der Aktionsleiste)
  if (gefuehrt) return `<details class="fz-optional klein"><summary>Seiten: ${SEITE_NAME[a1]} zuerst, ${sek} s Wechsel <span class="leise">(ändern, Erklärung)</span></summary>
    <p style="margin:.3em 0"><button class="klein still" data-a="tr-seite-start" data-u="${ui}" aria-label="Reihenfolge der Seiten wechseln">${SEITE_NAME[a1]} zuerst ⇄</button></p>
    <p class="leise klein" style="margin:.2em 0 .5em">Gewicht: ${esc(gewichtSeiteText(ueb(u.uebung)))}. Ein Satz = beide Seiten; „⏱ ${SEITE_K[a1]}→${SEITE_K[b1]}“ startet nach ${SEITE_NAME[a1]} ${sek} s Seitenwechsel, die Satzpause${u.pause_s ? ` (${zahlDE(u.pause_s / 60, 1)} Min.)` : ''} folgt nach ${SEITE_NAME[b1]}. Aufwärmsätze gelten für beide Seiten.</p></details>`;
  return `<div class="tr-seiten-steuer klein"><span>Reihenfolge: <button class="klein still" data-a="tr-seite-start" data-u="${ui}" aria-label="Reihenfolge der Seiten wechseln">${SEITE_NAME[a1]} zuerst ⇄</button></span>
    <button class="klein" data-a="tr-seiten-pause" data-u="${ui}">⏱ ${SEITE_NAME[a1]} fertig – ${sek} s Seitenwechsel</button></div>
    <p class="leise klein" style="margin:.2em 0 .5em">Gewicht: ${esc(gewichtSeiteText(ueb(u.uebung)))}. Ein Satz = beide Seiten; die Satzpause${u.pause_s ? ` (${zahlDE(u.pause_s / 60, 1)} Min.)` : ''} folgt nach ${SEITE_NAME[b1]}. Aufwärmsätze gelten für beide Seiten.</p>`;
}

/* ---------- Laufende Einheit ---------- */
function trEinheitHtml() {
  const t = trDaten(); const e = t.aktiv && t.einheiten.find(x => x.id === t.aktiv);
  if (!e) return `<p class="leer">Keine Einheit aktiv. <a href="#/training">Zur Übersicht</a></p>`;
  const opt = alleUebungen().map(u => `<option value="${esc(u.id)}">${esc(u.name)}</option>`).join('');
  return `<div class="seitenkopf"><h1>${esc(e.name)}</h1><span class="leise klein">seit ${esc(new Date(e.start).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }))}</span></div>
  <p class="leise klein">Alles wird sofort gespeichert – du kannst die App schließen und später fortsetzen. ${RIR_TEXT}</p>
  <div class="tr-hilfen">
    <details class="karte klein"><summary><b>Training beenden oder abbrechen</b></summary>
      <div class="knopfreihe"><button class="haupt klein" data-a="tr-ende">${ico('haken', 'klein')} Beenden und speichern</button><button class="klein" data-a="tr-verwerfen">✕ Abbrechen – nichts speichern</button></div>
      <p class="leise klein">„Beenden“ speichert die abgeschlossenen Sätze; offene Sätze zählen nicht. „Abbrechen“ verwirft die ganze Einheit (direkt danach rückgängig machbar). Zum Pausieren einfach die App verlassen – die Einheit bleibt offen.</p></details>
    <details class="karte klein"><summary><b>Kurz-Check</b> <span class="leise">(freiwillig)</span>${e.check && (e.check.beschwerden === 'ja' || e.check.kater === 'stark' || e.check.muede === 'erhoeht') ? ' <span class="chip warn">heute vorsichtiger</span>' : ''}</summary>
      <div class="zeile">${[['muede', 'Müdigkeit', [['', '–'], ['normal', 'normal'], ['erhoeht', 'ungewöhnlich hoch']]], ['kater', 'Muskelkater', [['', '–'], ['nein', 'keiner'], ['leicht', 'leicht'], ['stark', 'stark']]], ['beschwerden', 'Beschwerden', [['', '–'], ['nein', 'keine'], ['ja', 'ja']]]].map(([k, n, o]) => `<label class="feld"><span>${n}</span><select data-tr-check="${k}">${o.map(([v, t]) => `<option value="${v}" ${((e.check || {})[k] || '') === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`).join('')}</div>
      <p class="leise klein">Nur ein Merker für dich – daraus wird keine Erholungs-„Diagnose“ berechnet. Bei Beschwerden oder starkem Muskelkater schlägt die App heute keine Steigerung vor.</p></details>
    <details class="karte klein"><summary><b>Heute weniger Zeit?</b></summary>
      <div class="zeile"><label class="feld"><span>Verfügbare Minuten ab jetzt</span><input type="number" inputmode="numeric" min="5" max="240" step="5" id="tr-zeit-min" value="${esc(trZeitMin || '')}" style="width:6em"></label><button class="klein" data-a="tr-zeit-plan">Vorschlag zeigen</button></div>
      <div id="tr-zeit-vorschau">${trZeitVorschlag ? trZeitVorschauHtml(e) : `<p class="leise klein">Geschätzt verbleibend: ca. ${Math.round(einheitRestSek(e) / 60)} Min. (je Satz ca. 45 s plus eingestellte Pause).</p>`}</div></details>
    <details class="karte klein" id="tr-coach-tabelle"${coachZ && coachZ.ort === 'tabelle' ? ' open' : ''}><summary><b>Noch Zeit?</b> <span class="leise">Zusatzübung vorschlagen</span></summary>${coachInhaltHtml(e, 'tabelle')}</details>
  </div>
  ${e.uebungen.map((u, ui) => { const info = ueb(u.uebung); const l = letzteLeistung(u.uebung, e.id, u.variante);
    return `<section class="karte tr-uebung"><div class="zeile" style="justify-content:space-between;align-items:baseline"><h2 style="margin:0">${esc(info.name)}${typeof blWechselChip === 'function' ? blWechselChip(u) : ''}</h2>${anleitungsKnopf('tr', u.uebung, u.variante)}</div>
      ${u.variante ? `<p class="klein" style="margin:.1em 0">${esc(u.variante)}</p>` : ''}
      <p class="leise klein" style="margin:.2em 0 .6em"><b>${esc(istZeit(u) ? 'Haltezeit in Sekunden; Zusatz-kg nur bei Gewicht' : u.je_seite ? gewichtSeiteText(info) : gewichtArt(info))}</b> · ${istZeit(u) ? `${zielKurz(u) === 'Haltezeit' ? 'Haltezeit selbst wählen' : 'Ziel ' + esc(zielKurz(u))}${u.je_seite ? ' je Seite' : ''} · ` : u.wdh_von ? `Ziel ${u.wdh_von}${u.wdh_bis && u.wdh_bis !== u.wdh_von ? '–' + u.wdh_bis : ''} Wdh.${u.je_seite ? ' je Seite' : ''} · ` : u.je_seite ? 'je Seite · ' : ''}${u.ziel_rir && !istZeit(u) ? `Ziel-RIR ${esc(u.ziel_rir)} · ` : ''}${l ? `Letztes Mal (${esc(datumDE(l.datum))}): ${esc(l.saetze.map(satzText).join(', ') || 'keine Arbeitssätze')}` : 'Noch keine frühere Leistung'}${u.referenz_kg ? ` · Referenz (historisch): ${esc(kgText(u.referenz_kg))}` : ''}${u.ersetzt ? ` · ersetzt ${esc(ueb(u.ersetzt).name)}` : ''}</p>
      ${u.aufwaerm_schema && u.saetze.some(s => s.art === 'aufwaerm') ? `<p class="leise klein" style="margin:-.3em 0 .5em">Aufwärmen (deine Regel): ${esc(aufwaermText(u))} – Gewichte als Vorschlag im Feld, bezogen auf ${l && l.saetze.length ? 'den letzten Arbeitssatz' : u.referenz_kg ? 'das Referenzgewicht' : 'dein Arbeitsgewicht'}.</p>` : ''}
      ${!u.saetze.some(s => s.art === 'arbeit') ? '<p class="hinweis klein">Satzanzahl offen – Arbeitssätze mit „+ Satz“ hinzufügen.</p>' : ''}
      ${vorschlagHtml(u, ui, e)}
      <table class="tr-saetze"><thead><tr><th>Satz</th><th>Vorher</th><th>${istZeit(u) ? 'Zusatz-kg' : 'kg'}</th><th>${istZeit(u) ? 'Sek.' : 'Wdh.'}</th><th>RIR</th><th></th></tr></thead><tbody>
      ${u.saetze.map((s, si) => u.je_seite && s.art === 'arbeit' ? trSeitenZeileHtml(u, ui, s, si, l) : `<tr class="${s.erledigt ? 'erledigt' : ''}"><td><button class="klein still" data-a="tr-satz-art" data-u="${ui}" data-s="${si}" aria-label="Satzart wechseln">${s.art === 'aufwaerm' ? 'A' : 'W' + (u.saetze.filter((x, xi) => x.art === 'arbeit' && xi <= si).length)}</button></td>
        <td class="vorher">${(() => { const idx = u.saetze.filter((x, xi) => x.art === 'arbeit' && xi <= si).length - 1; const vs = s.art === 'arbeit' && l ? l.saetze[idx] : null; return vs ? esc(vs.sek != null && vs.sek !== '' ? vs.sek + ' s' : (vs.kg !== '' && vs.kg != null ? zahlDE(Number(vs.kg), 2) : '–') + '×' + (vs.wdh || '?')) : '–'; })()}</td>
        <td><input type="number" inputmode="decimal" step="0.25" min="0" value="${esc(s.kg ?? '')}" placeholder="${esc(s.art === 'aufwaerm' ? aufwaermVorschlag(u, l, si, 'kg') : trVorher(u, l, si, 'kg'))}" data-tr-satz="kg" data-u="${ui}" data-s="${si}" aria-label="Gewicht kg"></td>
        <td>${istZeit(u) ? `<input type="number" inputmode="numeric" step="5" min="0" value="${esc(s.sek ?? '')}" placeholder="${esc(trVorher(u, l, si, 'sek') || sekZiel(u).bis || sekZiel(u).von || '')}" data-tr-satz="sek" data-u="${ui}" data-s="${si}" aria-label="Haltezeit in Sekunden">` : `<input type="number" inputmode="numeric" step="1" min="0" value="${esc(s.wdh ?? '')}" placeholder="${esc(s.art === 'aufwaerm' ? aufwaermVorschlag(u, l, si, 'wdh') : trVorher(u, l, si, 'wdh'))}" data-tr-satz="wdh" data-u="${ui}" data-s="${si}" aria-label="Wiederholungen">`}</td>
        <td>${istZeit(u) ? '<span class="leise" title="Bei Halteübungen keine RIR-Angabe">–</span>' : `<select data-tr-satz="rir" data-u="${ui}" data-s="${si}" aria-label="RIR"><option value=""></option>${[0, 1, 2, 3, 4, '5+'].map(x => `<option ${String(s.rir) === String(x) ? 'selected' : ''}>${x}</option>`).join('')}</select>`}</td>
        <td><button class="klein ${s.erledigt ? '' : 'haupt'}" data-a="tr-satz-ok" data-u="${ui}" data-s="${si}" aria-label="Satz ${s.erledigt ? 'wieder öffnen' : 'abschließen'}">${s.erledigt ? ico('haken', 'klein') : '<span class="tr-ok-text">fertig</span>'}</button></td></tr>`).join('')}
      </tbody></table>
      ${u.je_seite ? seitenSteuerHtml(u, ui) : ''}
      ${!istZeit(u) && u.saetze.some(s => s.art === 'arbeit') ? `<details class="klein tr-methoden"${u.saetze.some(s => s.methode) ? ' open' : ''}><summary>Satzmethoden (optional): Dropsatz, Teilwiederholungen</summary>
        <p class="leise" style="margin:.3em 0">Normal ist Standard. Sondersätze werden getrennt gespeichert: Vorschläge vergleichen nur die vollen Wiederholungen, reine Teilwiederholungs-Sätze gar nicht. Ein Dropsatz zählt im Wochenvolumen als ein Satz.</p>
        ${u.saetze.map((s, si) => s.art !== 'arbeit' ? '' : `<div class="tr-methode-zeile"><span class="tr-methode-satz">W${u.saetze.filter((x, xi) => x.art === 'arbeit' && xi <= si).length}</span>
          <select data-tr-methode="1" data-u="${ui}" data-s="${si}" aria-label="Satzmethode">${METHODEN.map(([k, n]) => `<option value="${k}" ${(s.methode || '') === k ? 'selected' : ''}>${n}</option>`).join('')}</select>
          ${s.methode === 'drop' ? [0, 1].map(i => { const st = arr(s.stufen)[i] || {}; return `<span class="tr-stufe">Stufe ${i + 2}: <input type="number" inputmode="decimal" step="0.25" min="0" placeholder="kg" value="${esc(st.kg ?? '')}" data-tr-stufe="${i}:kg" data-u="${ui}" data-s="${si}" aria-label="Drop-Stufe ${i + 2} kg"> × <input type="number" inputmode="numeric" min="0" placeholder="Wdh." value="${esc(st.wdh ?? '')}" data-tr-stufe="${i}:wdh" data-u="${ui}" data-s="${si}" aria-label="Drop-Stufe ${i + 2} Wiederholungen"></span>`; }).join('') : ''}
          ${s.methode === 'voll_plus_teil' ? `<span class="tr-stufe">danach <input type="number" inputmode="numeric" min="0" placeholder="Teilwdh." value="${esc(s.teil_wdh ?? '')}" data-tr-teil="1" data-u="${ui}" data-s="${si}" aria-label="Teilwiederholungen"> Teilwdh.</span>` : ''}
          ${s.methode === 'lang_teil' ? '<span class="leise">Wdh.-Feld oben = Teilwiederholungen</span>' : ''}</div>`).join('')}
        <details><summary>Was ist was?</summary><ul class="leise">
          <li><b>Dropsatz:</b> bis nahe ans Versagen, Gewicht sofort reduzieren, ohne Pause weiter. Eine Übersichtsarbeit (6 Studien) fand ähnliches Muskelwachstum wie mit normalen Sätzen, bei teils weniger Zeit – nicht mehr.</li>
          <li><b>Teilwiederholungen gedehnt (Long-Length Partials):</b> nur der Teil der Bewegung, in dem der Muskel lang ist. Wenige, kleine Studien (oft Wade, oft Untrainierte) – Ergebnisse uneinheitlich, kein gesicherter Vorteil.</li>
          <li><b>Volle Wdh. + Teilwdh.:</b> nach den vollen Wiederholungen noch Teilwiederholungen in gedehnter Position anhängen. Eine Studie sah mehr Wachstum, die Zusatzarbeit war aber nicht gleich – ob es an der Methode liegt, ist offen.</li></ul></details></details>` : ''}
      <p class="leise klein" style="margin:.4em 0">A = Aufwärmsatz, W = Arbeitssatz (Kürzel antippen zum Wechseln). Pause: ${pauseAn(u) ? zahlDE(pauseFuer(u, u.saetze.findIndex(s => s.art === 'arbeit')).sek / 60, 1) + ' Min.' + (u.pause_s ? '' : ' (Standard für diese Übungsart)') : 'frei'}${trDaten().einstellungen.auto_pause !== false ? ' – startet nach einem fertigen Arbeitssatz' : ''}. <button class="klein still" data-a="tr-pause-start" data-u="${ui}">Pause jetzt starten</button></p>
      <div class="knopfreihe"><button class="klein" data-a="tr-satz-add" data-u="${ui}">${ico('plus', 'klein')} Satz</button><button class="klein still" data-a="tr-satz-weg" data-u="${ui}" ${u.saetze.length ? '' : 'disabled'}>letzten Satz entfernen</button>
        <details class="klein"><summary>Gerät besetzt / Übung tauschen</summary>${tauschHtml(u, ui, info)}</details></div>
      <div class="zeile"><label class="feld" style="flex:2 1 180px"><span>Notiz</span><input value="${esc(u.notiz || '')}" data-tr-u-feld="notiz" data-u="${ui}" placeholder="z. B. Griff, Sitzeinstellung"></label>
        <label class="feld"><span>Ausführung (freiwillig)</span><select data-tr-u-qual="${ui}"><option value="">–</option>${[['sauber', 'sauber'], ['unsicher', 'unsicher'], ['unsauber', 'unsauber']].map(([k, n]) => `<option value="${k}" ${u.qualitaet === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>
      <label style="margin-top:4px"><input type="checkbox" data-tr-u-beschwerde="${ui}" ${u.beschwerde ? 'checked' : ''}> Schmerzen oder Beschwerden bei dieser Übung</label>
      ${u.beschwerde ? `${u.je_seite ? `<label class="feld"><span>Welche Seite?</span><select data-tr-u-feld="beschwerde_seite" data-u="${ui}">${[['', '–'], ['l', 'links'], ['r', 'rechts'], ['beide', 'beide']].map(([k, n]) => `<option value="${k}" ${(u.beschwerde_seite || '') === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>` : ''}<label class="feld"><span>Was und wo?</span><input value="${esc(u.beschwerde_text || '')}" data-tr-u-feld="beschwerde_text" data-u="${ui}"></label><p class="hinweis warn klein">Bei Schmerzen die Übung nicht „durchziehen“: Satz beenden, leichter oder eine schmerzfreie Alternative wählen. Halten Beschwerden an, ärztlich oder physiotherapeutisch abklären lassen.</p>` : ''}
    </section>`; }).join('')}
  ${uebungsWahlHtml('einheit')}
  <label class="feld"><span>Notiz zur Einheit</span><input value="${esc(e.notiz || '')}" data-tr-e-notiz="1" placeholder="z. B. Schlaf, Energie"></label>
  <div class="knopfreihe"><button class="haupt" data-a="tr-ende">${ico('haken', 'klein')} Einheit beenden</button><button class="still" data-a="tr-verwerfen">Einheit verwerfen</button></div>`;
}

/* ---------- Geführter Modus „Training starten“: ein Satz im Mittelpunkt, Soll und Ist getrennt ----------
   Vorausgefüllte Werte sind Vorgaben. Als Leistung zählt nur, was mit „Satz abschließen“ bestätigt wurde.
   Der Zustand steht in e.fuehrung (gespeichert) – nach App-Wechsel oder Neuladen geht es am selben Satz weiter.
   Pausen nutzen den gemeinsamen Pausentimer (Endzeitpunkt gespeichert); ein Timerablauf erzeugt nie einen Eintrag. */
let trStartWahl = null; let trFUebersicht = false; let trFSperre = 0;
const TECHNIK = [['sauber', 'sauber'], ['unsicher', 'unsicher'], ['unsauber', 'unsauber']];
const GEFUEHL = [['deutlich', 'deutlich'], ['etwas', 'etwas'], ['kaum', 'kaum']];
function trSchritt(u) { const i = ueb(u.uebung); return Number(u.schritt_kg) || Number(i.schritt_kg) || Number(i.gewichtsschritt_kg_vorschlag) || 2.5; }
const trRund = (kg, u) => { const s = trSchritt(u); return Math.round(Math.round(Number(kg) / s) * s * 100) / 100; };
const trOffen = s => !s.erledigt && !s.uebersprungen;
function satzLabel(u, si) { const s = u.saetze[si]; if (!s) return ''; if (s.art === 'aufwaerm') { const k = u.saetze.slice(0, si + 1).filter(x => x.art === 'aufwaerm').length; return `Aufwärmsatz ${k} von ${u.saetze.filter(x => x.art === 'aufwaerm').length}`; } return `Arbeitssatz ${u.saetze.slice(0, si + 1).filter(x => x.art === 'arbeit').length} von ${u.saetze.filter(x => x.art === 'arbeit').length}${typeof blSatzZusatz === 'function' ? blSatzZusatz(s) : ''}${s.optional ? ' (optional – wenn Zeit ist)' : ''}`; }
// Nächster offener Satz ab Position (ui, si); Übungen mit offener Satzanzahl melden sich mit si = -1
function trNaechsterOffen(e, ui, si) {
  for (let i = ui; i < e.uebungen.length; i++) { const u = e.uebungen[i]; if (u.heute_ausgelassen) continue;
    // Offene Satzanzahl wird vor den Aufwärmsätzen erfragt
    if (u.saetze_offen && !u.saetze.some(s => s.art === 'arbeit') && (i > ui || si < 0)) return { ui: i, si: -1 };
    const ab = i === ui ? si : -1; const j = u.saetze.findIndex((s, k) => k > ab && trOffen(s)); if (j >= 0) return { ui: i, si: j }; }
  return null;
}
function trFuehrung(e) {
  const f = e.fuehrung || (e.fuehrung = { ui: 0, si: 0, phase: 'satz' });
  if (f.phase === 'satz') { const u0 = e.uebungen[f.ui]; if (u0 && f.si >= 0 && u0.saetze_offen && !u0.saetze.some(x => x.art === 'arbeit')) f.si = -1;   // erst Satzanzahl klären
    const u = e.uebungen[f.ui]; const s = u && u.saetze[f.si]; const offenFrage = u && f.si === -1 && u.saetze_offen && !u.saetze.some(x => x.art === 'arbeit');
    if (!offenFrage && !(s && trOffen(s))) { const n = trNaechsterOffen(e, 0, -1); if (n) { f.ui = n.ui; f.si = n.si; } else f.phase = 'fertig'; } }
  return f;
}
// Soll-Werte eines Satzes: Herkunft wird immer angezeigt (eigene Leistung, Vorschlag, historischer Startwert)
function trSoll(e, ui, si) {
  const u = e.uebungen[ui]; const s = u.saetze[si] || { art: 'arbeit' }; const info = ueb(u.uebung);
  const hist = vergleichbareEinheiten(u.uebung, u.variante, e.id); const l = hist[0]; const vs = progressionsVorschlag(u, e.id);
  let basis = null, herkunft = '';
  if (u.soll_kg != null && u.soll_kg !== '') { basis = Number(u.soll_kg); herkunft = u.block_kg != null && Number(u.block_kg) === basis && typeof blHerkunft === 'function' ? blHerkunft(u) : 'für heute gewählt'; }
  else if (l && l.top > 0) { basis = l.top; herkunft = `wie zuletzt (${datumDE(l.datum)})${vs.art === 'wiedereinstieg' ? ' – ' + vs.titel : ''}`;
    if (trDaten().einstellungen.vorschlag_vorausfuellen && ['steigern', 'reduzieren'].includes(vs.art) && vs.kg != null) { basis = vs.kg; herkunft = 'Vorschlag, laut deiner Einstellung vorausgefüllt'; } }
  else if (u.start_kg) { basis = Number(u.start_kg); herkunft = u.start_quelle ? `Startwert, bitte prüfen – abgeleitet aus „${u.start_quelle}“ (ca. 80 %)` : 'Startgewicht aus dem Plan'; }
  else if (u.referenz_kg) { basis = Number(u.referenz_kg); herkunft = 'historischer Startwert – noch nie mit der App bestätigt, bitte prüfen'; }
  const von = Number(u.wdh_von) || null, bis = Number(u.wdh_bis) || von; let ziel = von && bis && von !== bis ? `${von}–${bis}` : String(bis || von || ''); let wdh = bis || von || '';
  let kg = basis; let zusatz = '';
  if (s.art === 'arbeit') { const vor = u.saetze.slice(0, si).filter(x => x.art === 'arbeit' && x.erledigt && x.kg !== '' && x.kg != null).pop(); if (vor) { kg = Number(vor.kg); herkunft = 'wie dein letzter Satz heute'; } }
  // 2.47: Top-Satz (eigener Wdh.-Bereich) und Back-off (ca. −10 % vom Top-Satz)
  if (s.art === 'arbeit' && (s.top || s.backoff) && typeof blSatzSoll === 'function') { const b = blSatzSoll(u, s, si, basis); if (b) { if (b.kg != null) kg = b.kg; if (b.herkunft) herkunft = b.herkunft; if (b.ziel) { ziel = b.ziel; wdh = b.wdh; } } }
  if (s.plan_kg != null && s.plan_kg !== '') { kg = Number(s.plan_kg); herkunft = 'in der Pause für diesen Satz geändert'; }
  else if (s.art !== 'arbeit') { const k = u.saetze.slice(0, si + 1).filter(x => x.art === 'aufwaerm').length - 1; const sch = arr(u.aufwaerm_schema)[k];
    if (sch) { kg = basis ? trRund(basis * sch.pct / 100, u) : null; ziel = String(sch.wdh); wdh = Number((String(sch.wdh).match(/\d+/) || [''])[0]) || ''; zusatz = `ca. ${sch.pct} % des Arbeitsgewichts, auf ${zahlDE(trSchritt(u), 2)}-kg-Schritte gerundet`; }
    else { kg = basis ? trRund(basis * 0.5, u) : null; ziel = '6–8'; wdh = 6; zusatz = 'leichter Aufwärmsatz (ca. 50 %)'; } }
  const idx = u.saetze.slice(0, si + 1).filter(x => x.art === s.art).length - 1;
  const letzter = s.art === 'arbeit' && l ? l.saetze[idx] || null : null;
  if (istZeit(u)) { const z = sekZiel(u); ziel = zielKurz(u); wdh = (letzter && Number(letzter.sek)) || Number(z.bis || z.von) || ''; }
  return { kg: kg == null || isNaN(kg) ? '' : kg, wdh, ziel, rir: s.art === 'arbeit' && !istZeit(u) ? (s.versagen ? '0' : u.ziel_rir || '') : '', herkunft: s.art === 'arbeit' ? herkunft : zusatz, letzte: l, letzter, vs, einheit: gewichtArt(info) };
}
function trEntwurf(e, f) {
  const key = f.ui + '-' + f.si; if (f.entwurf && f.entwurf.key === key) return f.entwurf;
  const so = trSoll(e, f.ui, f.si); const ls = so.letzter && so.letzter.seiten && so.letzter.seiten.l && !so.letzter.nur_seite ? so.letzter.seiten : null; const lk = istZeit(e.uebungen[f.ui]) ? 'sek' : 'wdh';
  // Seiten getrennt vorausgewählt, wenn sie sich beim letzten Mal in diesem Satz unterschieden haben
  const getrennt = !!(ls && !ls.gleich && (Number(ls.l[lk]) !== Number(ls.r[lk]) || Number(ls.l.kg) !== Number(ls.r.kg)));
  const sv = (x, f0) => getrennt && seitWert(ls[x][f0]) ? ls[x][f0] : f0 === 'kg' ? so.kg : so.wdh;
  // RIR mit dem Ziel vorbelegen (untere Grenze, z. B. „ca. 1–2“ → 1) – nur Arbeitssätze mit Wiederholungen; ein Tipp ändert es
  const s0 = e.uebungen[f.ui].saetze[f.si] || {}; const zr = s0.art === 'arbeit' && lk === 'wdh' ? (String(so.rir || '').match(/\d+/) || [])[0] : null;
  const rirVor = zr == null ? null : Number(zr) >= 4 ? '4+' : Number(zr);
  return { key, kg: so.kg, wdh: so.wdh, rir: rirVor, rir_vorbelegt: rirVor != null, technik: '', gefuehl: '', beschwerde: false, beschwerde_text: '', beschwerde_seite: '', getrennt, umfang: 'beide', kgL: sv('l', 'kg'), wdhL: sv('l', lk), kgR: sv('r', 'kg'), wdhR: sv('r', lk), rirL: null, rirR: null };
}
// 2.35: Platzhalter wie „(Gerät nicht angegeben)“ aus der Plan-Variante nicht im geführten Satz zeigen (der Hinweis steht darunter)
const varianteText = v => String(v || '').replace(/\s*\((Gerät|Geraet) nicht angegeben\)/gi, '').trim();
// Zahl mit Komma anzeigen (Textfeld mit Zahlentastatur statt type=number, das auf manchen Geräten „12.5“ zeigt)
const kommaZahl = w => w === '' || w == null ? '' : String(w).replace('.', ',');
function stepperHtml(id, label, wert, schritt, einheit) {
  return `<div class="fz-feld"><label for="${id}">${label}${einheit ? ` <span class="leise">(${esc(einheit)})</span>` : ''}</label><div class="fz-stepper"><button type="button" data-a="tr-f-plus" data-feld="${id}" data-d="${-schritt}" aria-label="${label} verringern">−</button><input id="${id}" data-tr-f-feld="${id}" type="text" inputmode="decimal" autocomplete="off" value="${esc(kommaZahl(wert))}"><button type="button" data-a="tr-f-plus" data-feld="${id}" data-d="${schritt}" aria-label="${label} erhöhen">+</button></div></div>`;
}
// 2.34/2.43: RIR direkt unter Gewicht/Wdh. Das Ziel ist vorausgewählt und gilt mit „Satz bestätigen“ als eingetragen;
// anderer Wert = antippen, „?“ = weiß nicht (zählt dann als unbekannt).
function rirWahlHtml(ent, lrModus) {
  const vor = ent.rir_vorbelegt && ent.rir != null && ent.rir !== '';
  return `<p class="klein fz-label fz-rir-label"><b>RIR</b> <span class="leise">${vor ? `Ziel ${esc(ent.rir)} gewählt – anders? antippen` : 'Wdh. in Reserve'}</span></p>
    <div class="fz-chips fz-rir" role="group" aria-label="RIR – Wiederholungen in Reserve">${[['', '?', 'unbekannt'], ...RIR_CHIPS.map(x => [x, x, 'RIR ' + x])].map(([k, n, al]) => { const gleich = String(ent.rir ?? '') === String(k);
      const ziel = vor && gleich; return `<button type="button" class="filterchip${ziel ? ' ziel' : ''}" data-a="tr-f-wert" data-feld="rir" data-v="${esc(k)}" aria-pressed="${gleich}" aria-label="${esc(al)}${ziel ? ' (Ziel, gilt beim Bestätigen)' : ''}">${esc(n)}</button>`; }).join('')}</div>`;
}
const rirBestaetigt = s => s && s.rir !== '' && s.rir != null && s.rir_bestaetigt !== false;
const chipsHtml = (feld, liste, wert, unbekannt) => `<div class="fz-chips" role="group">${unbekannt ? `<button type="button" class="filterchip" data-a="tr-f-wert" data-feld="${feld}" data-v="" aria-pressed="${wert == null || wert === ''}">${unbekannt}</button>` : ''}${liste.map(([k, n]) => `<button type="button" class="filterchip" data-a="tr-f-wert" data-feld="${feld}" data-v="${esc(k)}" aria-pressed="${String(wert) === String(k)}">${esc(n)}</button>`).join('')}</div>`;
/* Routine-Prüfung: dieselben Regeln wie im Planer; ungültige Routinen lassen sich nicht starten */
function routineProbleme(r) {
  const p = []; r.uebungen.forEach(x => { const f = zielFehlerAlle(x); Object.keys(f).forEach(k => p.push(`${ueb(x.uebung).name}: ${ZIEL_REGEL[k][2]} – ${f[k]}`)); }); return p;
}
function routineHinweisAktualisieren(rid) {
  const el = $('#tr-r-probleme'); const r = trDaten().routinen.find(x => x.id === rid); if (!el || !r) return; const p = routineProbleme(r);
  el.innerHTML = p.length ? `<div class="hinweis warn klein"><b>Gespeicherte Routine ist unvollständig</b> – so lässt sie sich nicht starten:<ul>${p.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>` : '';
}
function trStartHtml(rid) {
  const r = trDaten().routinen.find(x => x.id === decodeURIComponent(rid || '')); if (!r) return '<p class="leer">Einheit nicht gefunden. <a href="#/training">Zum Training</a></p>';
  // 2.43: Prüfhinweise nur für Übungen ohne eigene bestätigte Einheit; danach zeigt die Liste „Letztes Mal … · Vorschlag …“
  const histVon = x => vergleichbareEinheiten(x.uebung, x.variante, null); const neuU = r.uebungen.filter(x => !histVon(x).length);
  const ohneVerlauf = neuU.filter(x => x.referenz_kg || x.start_kg);
  const pruefen = [ohneVerlauf.length ? `<li><b>Startwerte:</b> ${ohneVerlauf.length} Gewichte sind ${r.historisch ? 'historische Angaben' : 'Startwerte'} und noch nie mit der App bestätigt. Sie werden vorausgefüllt; du bestätigst oder änderst sie bei jedem Satz. Keine automatische Steigerung vor deiner ersten echten Einheit.</li>` : '',
    ...r.uebungen.filter(x => x.saetze_offen && !(Number(x.saetze) > 0)).map(x => `<li><b>${esc(ueb(x.uebung).name)}:</b> Satzanzahl offen – du legst sie vor dieser Übung fest.</li>`),
    ...neuU.filter(x => x.gewicht_hinweis).map(x => `<li><b>${esc(ueb(x.uebung).name)}:</b> ${esc(x.gewicht_hinweis)}</li>`),
    ...neuU.filter(x => /offen/i.test(x.variante || '')).map(x => `<li><b>${esc(ueb(x.uebung).name)}:</b> Variante „${esc(x.variante)}“ – bei Bedarf in der Routine genauer eintragen.</li>`)].filter(Boolean);
  const startZeile = x => { const h = histVon(x)[0]; const kg = x.start_kg || x.referenz_kg; const bk = typeof blSollKg === 'function' ? blSollKg(x) : null;
    const plan = bk != null ? ` · <b>heute ${esc(kgText(bk))}</b> <span class="leise">(${esc(zahlDE(Number(x.block_pct), 1))} %${x.schema === 'top_backoff' ? ', Back-off ca. −10 %' : ''})</span>` : '';
    if (!h || !h.saetze.length) return plan || (kg ? ` · Start ${esc(kgText(kg))}` : '');
    const vs = progressionsVorschlag(x, null); const vsT = ['steigern', 'reduzieren'].includes(vs.art) && vs.kg != null ? kgText(vs.kg) : vs.art === 'steigern' ? 'steigern' : ['halten', 'aufbauen'].includes(vs.art) ? 'Gewicht halten' : '';
    const wo = Math.round(tageZwischen(h.datum, heute()) / 7);
    return `${plan}<br><span class="leise">Letztes Mal${wo >= 2 ? ` vor ${wo} Wochen` : ''}: ${esc(leistungKurz(h.saetze))}${vsT && !plan ? ` · Vorschlag: <b>${esc(vsT)}</b>` : ''}</span>`; };
  const dau = routineDauer(r); const min = dau.min;   // 2.48 A5: eine gemeinsame Schätzung wie in der Planübersicht
  const fehler = routineProbleme(r);
  const blZ = r.block_vorlage && typeof blKurzText === 'function' ? blKurzText() : '';
  return `<p class="klein"><a class="knopf still klein" href="javascript:history.back()">${ico('zurueck', 'klein')} zurück</a></p><h1>${esc(r.name)}</h1>
  <p class="leise klein">${blZ ? `${esc(blZ)} · ` : ''}${r.uebungen.length} Übungen · ca. ${min} Min.${dau.optMin ? ` (+ ${dau.optMin} Min. optional)` : ''} (grob geschätzt)</p>
  ${fehler.length ? `<div class="hinweis warn klein"><b>Start nicht möglich – Angaben unvollständig:</b><ul>${fehler.map(t => `<li>${esc(t)}</li>`).join('')}</ul><a class="knopf klein" href="#/training/routine/${esc(r.id)}">Routine korrigieren</a></div>` : ''}
  ${pruefen.length ? `<div class="hinweis klein"><b>Vor dem ersten Start prüfen</b><ul>${pruefen.join('')}</ul></div>` : ''}
  <ol class="fz-vorschau">${r.uebungen.map(x => { const n = Number(x.saetze) || 0; const kg = x.start_kg || x.referenz_kg; return `<li><span><b>${esc(ueb(x.uebung).name)}</b>${x.variante ? ` <span class="leise klein">· ${esc(x.variante)}</span>` : ''}${x.optional ? ' <span class="chip">optional</span>' : ''}${typeof blWechselChip === 'function' ? blWechselChip(x) : ''}<br><span class="klein">${x.aufwaerm ? x.aufwaerm + ' Aufwärm + ' : ''}${x.schema === 'top_backoff' && n >= 2 ? `1 Top-Satz × ${esc((x.wdh_top_von || 6) + '–' + (x.wdh_top_bis || 8))} + ${n - 1} Back-off × ` : x.einzelsatz_versagen ? '1 Einzelsatz bis zum Versagen × ' : n ? n + ' × ' : 'Sätze offen × '}${esc(zielKurz(x))}${x.je_seite ? ' je Seite' : ''}${startZeile(x)}${x.ziel_rir && !istZeit(x) ? ` · Ziel-RIR ${esc(x.ziel_rir)}` : ''}</span></span>${anleitungsKnopf('tr', x.uebung, x.variante, true)}</li>`; }).join('')}</ol>
  <button class="haupt fz-ok" data-a="tr-f-start" data-v="${esc(r.id)}" ${fehler.length ? 'disabled' : ''}>▶ Training starten</button>
  <div class="knopfreihe"><a class="knopf still klein" href="#/training/routine/${esc(r.id)}">Übungen und Startwerte bearbeiten</a><button class="still klein" data-a="tr-start-tabelle" data-v="${esc(r.id)}" ${fehler.length ? 'disabled' : ''}>Ohne Führung (Tabelle)</button></div>`;
}
function trFuehrungHtml() {
  const e = trEinheit(); if (!e) return '<p class="leer">Keine Einheit aktiv. <a href="#/training">Zum Training</a></p>';
  const f = trFuehrung(e); const n = e.uebungen.length;
  const ende = `<button class="haupt" data-a="tr-f-ende">${ico('haken', 'klein')} Training beenden</button>`;
  if (e.pausiert) return `<div class="fz"><h1>Training pausiert</h1><p>Seit ${esc(new Date(e.pausiert).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }))}. Alle bestätigten Sätze sind gespeichert.</p><button class="haupt fz-ok" data-a="tr-f-fortsetzen">▶ Training fortsetzen</button><div class="knopfreihe">${ende}</div></div>`;
  if (!n) return `<div class="fz"><h1>${esc(e.name)}</h1><p class="leise">Diese Einheit hat noch keine Übungen.</p><a class="knopf" href="#/training/einheit">Übungen hinzufügen (Tabelle)</a></div>`;
  if (coachZ && coachZ.ort === 'fuehrung') return coachFuehrungHtml(e);
  const uebersicht = trFUebersicht ? `<section class="karte fz-uebersicht"><div class="zeile" style="justify-content:space-between"><h2 style="margin:0">Übersicht</h2><button class="klein" data-a="tr-f-uebersicht">✕ schließen</button></div><ol>${e.uebungen.map((u, i) => { const ar = u.saetze.filter(s => s.art === 'arbeit'); const ok = ar.filter(s => s.erledigt).length; return `<li class="${i === f.ui ? 'aktuell' : ''}"><span><b>${esc(ueb(u.uebung).name)}</b>${u.variante ? ` <span class="leise klein">· ${esc(u.variante)}</span>` : ''}<br><span class="leise klein">${u.heute_ausgelassen ? 'übersprungen' : `${ok} von ${ar.length || '?'} Arbeitssätzen`}</span></span>${u.saetze.some(trOffen) || (u.saetze_offen && !ar.length) ? `<button class="klein" data-a="tr-f-spring" data-u="${i}">hierhin</button>` : ''}</li>`; }).join('')}</ol><a class="klein" href="#/training/einheit">Tabellenansicht aller Sätze</a></section>` : '';
  const weitere = `<details class="fz-mehr"><summary>Weitere Aktionen</summary><div class="fz-aktionen">
    ${f.letzter ? `<button data-a="tr-f-korr">Letzten Satz korrigieren</button>` : ''}
    <button data-a="tr-f-satz-plus">Zusätzlicher Satz</button>
    ${f.phase === 'satz' && e.uebungen[f.ui] && e.uebungen[f.ui].je_seite ? '<button data-a="tr-f-skip-satz">Diesen Satz überspringen (zählt nicht)</button>' : ''}
    <button data-a="tr-f-skip-uebung">Übung überspringen</button>
    <button data-a="tr-coach-auf" data-v="fuehrung">Noch Zeit? Übung vorschlagen</button>
    <button data-a="tr-f-uebersicht">Übersicht aller Übungen</button>
    <a class="knopf" href="#/training/uebung/${esc((e.uebungen[f.ui] || {}).uebung || '')}">Verlauf dieser Übung</a>
    <button data-a="tr-f-pausieren">Training pausieren</button>
    ${ende}<button class="still" data-a="tr-f-verwerfen">✕ Abbrechen – nichts speichern</button></div>
    ${f.phase === 'satz' && e.uebungen[f.ui] ? `<details class="klein"><summary>Übung ersetzen (Gerät besetzt)</summary>${tauschHtml(e.uebungen[f.ui], f.ui, ueb(e.uebungen[f.ui].uebung)).replace(/data-a="tr-tausch"/g, 'data-a="tr-f-tausch"').replace(/data-tr-tausch=/g, 'data-tr-f-tausch=')}</details>` : ''}</details>`;
  if (f.korrektur) { const k = f.korrektur; const u = e.uebungen[k.ui]; const s = u && u.saetze[k.si]; if (s) return `<div class="fz">${uebersicht}<p class="fz-kopf">Korrektur · ${esc(ueb(u.uebung).name)} · ${esc(satzLabel(u, k.si))}</p>
    <h1>Satz korrigieren</h1><p class="leise klein">Bisher: ${esc(satzText(s))}</p>
    ${s.seiten && s.seiten.l ? `<p class="leise klein">Leere Seite = nicht absolviert. Der Satz zählt dann als halber Satz.</p><div class="fz-seiten">${seitenFolge(u).map(x => { const X = x.toUpperCase(); const zk = istZeit(u) ? 'sek' : 'wdh'; return `<div><b>${SEITE_NAME[x][0].toUpperCase() + SEITE_NAME[x].slice(1)}</b>${stepperHtml('fz-k-kg' + X, 'Gewicht', s.seiten[x].kg, trSchritt(u))}${stepperHtml('fz-k-wdh' + X, istZeit(u) ? 'Sekunden' : 'Wdh.', s.seiten[x][zk], istZeit(u) ? 5 : 1)}</div>`; }).join('')}</div>` : s.sek != null && s.sek !== '' ? `${stepperHtml('fz-k-kg', 'Zusatzgewicht', s.kg, trSchritt(u), 'kg')}${stepperHtml('fz-k-wdh', 'Sekunden', s.sek, 5)}` : `${stepperHtml('fz-k-kg', 'Gewicht', s.kg, trSchritt(u), gewichtArt(ueb(u.uebung)))}${stepperHtml('fz-k-wdh', 'Wiederholungen', s.wdh, 1)}`}
    <p class="klein"><b>RIR (tatsächlich)</b></p>${chipsHtml('k-rir', [0, 1, 2, 3, 4, '5+'].map(x => [x, x]), f.korrektur.rir !== undefined ? f.korrektur.rir : s.rir, 'unbekannt')}
    <button class="haupt fz-ok" data-a="tr-f-korr-ok">Korrektur speichern</button><button class="still" data-a="tr-f-korr-ab">abbrechen</button></div>`; }
  if (f.phase === 'fertig') return `<div class="fz">${uebersicht}<h1>Alle Sätze erledigt</h1><p>Gut gemacht. Beende das Training, um die Zusammenfassung und die Vorschläge für das nächste Mal zu sehen.</p>
    <button class="haupt fz-ok" data-a="tr-f-ende">Training beenden & Zusammenfassung</button>
    <button class="fz-ok" data-a="tr-coach-auf" data-v="fuehrung">Noch Zeit? Zusatzübung vorschlagen</button><div class="knopfreihe"><button data-a="tr-f-satz-plus">Zusätzlicher Satz</button>${f.letzter ? '<button data-a="tr-f-korr">Letzten Satz korrigieren</button>' : ''}<button data-a="tr-f-uebersicht">Übersicht</button></div></div>`;
  const u = e.uebungen[f.ui]; const info = ueb(u.uebung);
  const kopf = `<div class="fz-kopf"><a class="still klein" href="#/training" aria-label="Zur Trainingsübersicht – das Training läuft weiter">‹ Training</a><span>Übung ${f.ui + 1} von ${n}</span><button class="still klein" data-a="tr-f-uebersicht">≡ Übersicht</button></div>`;
  if (f.phase === 'pause') { const t = timer.find(x => x.art === 'pause'); const rest = t ? (t.pausiert != null ? t.pausiert : Math.max(0, Math.round((t.ende - Date.now()) / 1000))) : 0; const nx = trNaechsterOffen(e, f.letzter ? f.letzter.ui : f.ui, f.letzter ? f.letzter.si : f.si) || null;
    const lu = f.letzter && e.uebungen[f.letzter.ui]; const ls = lu && lu.saetze[f.letzter.si]; const nu = nx && e.uebungen[nx.ui]; const wechsel = nx && f.letzter && nx.ui !== f.letzter.ui;
    const nso = nx && nx.si >= 0 ? trSoll(e, nx.ui, nx.si) : null; const block = nu && wechsel ? arr(ueb(nu.uebung).anleitung)[anlBlockWahl(arr(ueb(nu.uebung).anleitung), nu.variante).i] : null;
    const pName = t && t.pause_art === 'aufwaerm' ? 'Aufwärmpause' : 'Satzpause';
    return `<div class="fz fz-pause">${uebersicht}<p class="fz-kopf">${pName}${wechsel ? ' und Wechsel zur nächsten Übung' : ''}</p>
      <div class="fz-countdown${rest === 0 ? ' fertig' : ''}" id="fz-countdown" aria-live="off">${rest === 0 ? 'Pause vorbei' : `${Math.floor(rest / 60)}:${String(rest % 60).padStart(2, '0')}`}${t && t.pausiert != null ? '<small>angehalten</small>' : ''}</div>
      ${t && t.warum ? `<p class="fz-warum">${pName} ${minSek(t.basis || 0)} – ${esc(t.warum)} ${trQuellenHtml(t.pause_art === 'aufwaerm' ? [] : ['singer-2024', 'schoenfeld-2016'])}</p>` : ''}
      ${t && t.plus ? `<p class="fz-warum">+${t.plus} s, weil ${esc(t.plus_grund)} <button class="still klein" data-a="tr-f-pause-minus" data-v="${esc(t.id)}">Rückgängig</button></p>` : ''}
      <div class="fz-pausenknoepfe"><button class="haupt" data-a="tr-f-pause-ende">${rest === 0 ? 'Weiter zum nächsten Satz' : 'Pause überspringen – weiter'}</button>${t && rest > 0 ? `<button data-a="timer-plus" data-v="${esc(t.id)}" data-s="-15" aria-label="Pause 15 Sekunden kürzer">−15 s</button><button data-a="timer-plus" data-v="${esc(t.id)}" data-s="30" aria-label="Pause 30 Sekunden länger">+30 s</button><button data-a="timer-plus" data-v="${esc(t.id)}" data-s="60" aria-label="Pause 60 Sekunden länger">+60 s</button><button data-a="timer-halt" data-v="${esc(t.id)}" aria-label="${t.pausiert != null ? 'Pause fortsetzen' : 'Pause anhalten'}">${t.pausiert != null ? '▶' : 'Ⅱ'}</button>` : ''}</div>
      ${ls ? `<p class="klein">✓ ${wechsel ? `<b>${esc(ueb(lu.uebung).name)}</b>, ` : ''}${esc(satzLabel(lu, f.letzter.si))}: ${esc(satzText(ls))} <button class="still klein" data-a="tr-f-korr">korrigieren</button></p>` : ''}
      ${nx ? `<section class="karte fz-naechst"><h2 style="margin:0 0 .2em"><span class="leise klein" style="font-weight:400">Als Nächstes:</span> ${esc(ueb(nu.uebung).name)}</h2>${nu.variante ? `<p class="klein" style="margin:0">${esc(nu.variante)}</p>` : ''}
        <p style="margin:.4em 0">${nx.si >= 0 ? `${esc(satzLabel(nu, nx.si))}: <b>${nso.kg !== '' ? esc(zahlDE(Number(nso.kg), 2)) + ' kg' : istZeit(nu) ? 'Haltezeit' : 'Gewicht selbst wählen'}</b> · ${istZeit(nu) ? (nso.ziel === 'Haltezeit' ? 'selbst wählen' : esc(nso.ziel)) : esc(nso.ziel || 'Wdh. offen') + ' Wdh.'}${nu.je_seite ? ' je Seite' : ''}` : 'Satzanzahl festlegen'}</p>
        ${nx.si >= 0 && !istZeit(nu) ? `<div class="fz-naechst-wert"><span class="klein">Gewicht für diesen Satz:</span><button class="klein" data-a="tr-f-naechst-kg" data-u="${nx.ui}" data-s="${nx.si}" data-d="${-trSchritt(nu)}" aria-label="Nächstes Gewicht ${zahlDE(trSchritt(nu), 2)} kg leichter">−${esc(zahlDE(trSchritt(nu), 2))}</button><button class="klein" data-a="tr-f-naechst-kg" data-u="${nx.ui}" data-s="${nx.si}" data-d="${trSchritt(nu)}" aria-label="Nächstes Gewicht ${zahlDE(trSchritt(nu), 2)} kg schwerer">+${esc(zahlDE(trSchritt(nu), 2))}</button>${nu.saetze[nx.si].plan_kg != null ? '<span class="leise klein">geändert</span>' : ''}</div>` : ''}
        ${block && block.einstellung ? `<details class="klein fz-einst"><summary><b>Einstellung am Gerät</b> <span class="leise">– antippen</span></summary>${inline(String(block.einstellung))}</details>` : ''}${wechsel ? anleitungsKnopf('tr', nu.uebung, nu.variante, true) : ''}</section>` : '<p>Das war der letzte Satz.</p>'}
      ${weitere.replace(/<\/details>\s*$/, `<label class="klein"><input type="checkbox" data-tr-einst="auto_weiter" ${trDaten().einstellungen.auto_weiter !== false ? 'checked' : ''}> Nach Ablauf automatisch zum nächsten Satz wechseln</label></details>`)}</div>`; }
  if (f.si === -1) return `<div class="fz">${uebersicht}${kopf}<h1 class="fz-titel">${esc(info.name)}</h1>${u.variante && varianteText(u.variante) ? `<p class="fz-var">${esc(varianteText(u.variante))}</p>` : ''}
    <div class="hinweis"><b>Satzanzahl offen.</b> In deinem Plan war für diese Übung keine Satzanzahl angegeben. Wie viele Arbeitssätze heute?</div>
    <div class="fz-chips">${[1, 2, 3, 4].map(x => `<button class="filterchip fz-gross" data-a="tr-f-saetze" data-v="${x}">${x}</button>`).join('')}</div>
    <label class="klein"><input type="checkbox" id="fz-saetze-merken" checked> Auch im Plan speichern (sonst nur für heute)</label>${weitere}</div>`;
  if (u.saetze[f.si] && u.saetze[f.si].art === 'aufwaerm') return trFAufwaermHtml(e, f, u, info, uebersicht, kopf, weitere);
  const s = u.saetze[f.si]; const so = trSoll(e, f.ui, f.si); const ent = trEntwurf(e, f); const schritt = trSchritt(u);
  // Einseitig: nur Arbeitssätze werden je Seite erfasst; Aufwärmsätze gelten für beide Seiten
  const lrModus = !!u.je_seite && s.art === 'arbeit'; const lrGetrennt = lrModus && (ent.getrennt || (ent.umfang || 'beide') !== 'beide');
  const vsKurz = s.art === 'arbeit' && u.saetze.filter(x => x.art === 'arbeit').indexOf(s) === 0 && so.vs && so.vs.art !== 'start' ? `<details class="vorschlag v-${esc(so.vs.art)} klein"><summary><b>Vorschlag:</b> ${esc(so.vs.titel)}</summary><p class="klein">${esc(so.vs.begruendung)}</p>${so.vs.daten ? `<p class="leise klein">Daten: ${esc(so.vs.daten)}</p>` : ''}${so.vs.unsicherheit ? `<p class="leise klein">Unsicher: ${esc(so.vs.unsicherheit)}</p>` : ''}${so.vs.kg != null && ['steigern', 'reduzieren'].includes(so.vs.art) ? `<button class="klein" data-a="tr-f-vorschlag" data-v="${esc(so.vs.kg)}">${esc(kgText(so.vs.kg))} für heute übernehmen</button>` : ''}</details>` : '';
  // 2.28: Ziel und letzte vergleichbare Leistung in einer Zeile; Hinweise nur, wenn sie zu dieser Übung gehören
  // 2.43: historische Hinweise nur bis zur ersten eigenen bestätigten Einheit dieser Übung
  const hinw = [so.letzte ? '' : u.gewicht_hinweis, u.plan_notiz && !(so.letzte && /histor/i.test(u.plan_notiz)) ? u.plan_notiz : ''].filter(Boolean);
  const vsZeile = vsKurz && ['steigern', 'reduzieren'].includes(so.vs.art) && so.vs.kg != null ? `<p class="fz-vs klein"><b>Vorschlag:</b> ${esc(so.vs.titel)} <button class="klein" data-a="tr-f-vorschlag" data-v="${esc(so.vs.kg)}">für heute übernehmen</button></p>` : '';
  const punkte = `<div class="fz-satzpunkte" aria-label="${esc(satzLabel(u, f.si))}">${u.saetze.map((x, i) => `<i class="${x.art === 'aufwaerm' ? 'a ' : ''}${x.erledigt ? 'fertig' : i === f.si ? 'jetzt' : ''}"></i>`).join('')}</div>`;
  const zielKg = so.kg !== '' ? zahlDE(Number(so.kg), 2) + ' kg' : istZeit(u) ? '' : 'Gewicht frei';
  // 2.48 A4: Kein Gewicht bekannt (keine Referenz, kein Plangewicht, kein Verlauf) → klare Startregel beim ersten Arbeitssatz, Feld leer mit Fokus
  const ohneKg = s.art === 'arbeit' && so.kg === '' && !istZeit(u) && gewichtArt(info) !== 'Zusatz-kg' && !u.saetze.some(x => x.art === 'arbeit' && x.erledigt);
  const startRegel = ohneKg ? (() => { const zr = String(so.rir || u.ziel_rir || '1–2').replace(/^ca\.\s*/, ''); const wa = u.block_art === 'wiedereinstieg' ? ' (diese Woche: Wiedereinstieg → eher leicht)' : u.block_art === 'erholung' ? ' (diese Woche: Erholung → eher leicht)' : u.neu_diese_woche ? ' (neue Übung → eher leicht beginnen)' : '';
    return `<p class="hinweis klein fz-startregel"><b>Startgewicht wählen:</b> so, dass du <b>${esc(so.ziel || '8–10')} Wdh.</b> mit <b>RIR ${esc(zr)}</b> schaffst${esc(wa)}. Nach dem Satz anpassen.</p>`; })() : '';
  if (ohneKg && !lrGetrennt) setTimeout(() => { const i = document.getElementById('fz-kg'); const a = document.activeElement; if (i && !i.value && a !== i && !(a && a.matches && a.matches('input,textarea,select'))) i.focus({ preventScroll: true }); }, 0);
  return `<div class="fz">${uebersicht}${kopf}
    ${(() => { const vt = u.variante ? varianteText(u.variante) : ''; return vt && (info.name + vt).length <= 26 ? `<h1 class="fz-titel">${esc(info.name)} <span class="fz-var-inline">${esc(vt)}</span></h1>` : `<h1 class="fz-titel">${esc(info.name)}</h1>${vt ? `<p class="fz-var">${esc(vt)}</p>` : ''}`; })()}
    <div class="fz-zeile"><span class="fz-satz">${esc(satzLabel(u, f.si))}${typeof blWechselChip === 'function' ? blWechselChip(u) : ''}</span>${anleitungsKnopf('tr', u.uebung, u.variante)}</div>
    ${punkte}
    <div class="fz-ziel"><span class="leise">Ziel</span><b>${esc([zielKg, istZeit(u) ? (so.ziel || '') : (so.ziel ? '× ' + so.ziel : '')].filter(Boolean).join(' '))}</b><span class="leise">${u.je_seite ? 'je Seite' : ''}${so.rir ? `${u.je_seite ? ' · ' : ''}RIR ${esc(so.rir)}` : ''}</span></div>
    ${s.art !== 'arbeit' ? '' : so.letzter ? `<p class="fz-vorher">Letztes Mal: ${esc(satzText(so.letzter))}</p>` : so.letzte ? `<p class="fz-vorher">${esc(datumDE(so.letzte.datum))}: ${esc(so.letzte.saetze.slice(0, 3).map(satzText).join(', '))}</p>` : ''}${vsZeile}${startRegel}
    <div class="fz-eingabe"><p class="fz-ist">Tatsächlich – bestätigen oder ändern:</p>
      ${lrGetrennt ? `<div class="fz-seiten">${seitenFolge(u).filter(x => (ent.umfang || 'beide') === 'beide' || ent.umfang === x).map(x => { const X = x.toUpperCase(); return `<div><b>${SEITE_NAME[x][0].toUpperCase() + SEITE_NAME[x].slice(1)}</b>${stepperHtml('fz-kg' + X, istZeit(u) ? 'Zusatzgewicht' : 'Gewicht', ent['kg' + X], schritt)}${stepperHtml('fz-wdh' + X, istZeit(u) ? 'Sekunden' : 'Wdh.', ent['wdh' + X], istZeit(u) ? 5 : 1)}${istZeit(u) ? '' : `<p class="klein fz-label"><b>RIR ${SEITE_K[x]}</b></p>${chipsHtml('rir' + X, RIR_CHIPS.map(r => [r, r]), ent['rir' + X], '?')}`}</div>`; }).join('')}</div>`
        : `<div class="fz-paar fz-paar-zwei">${stepperHtml('fz-kg', 'Gewicht', ent.kg, schritt, so.einheit)}${istZeit(u) ? stepperHtml('fz-wdh', u.je_seite ? 'Sekunden je Seite' : 'Sekunden gehalten', ent.wdh, 5) : stepperHtml('fz-wdh', u.je_seite ? 'Wdh. je Seite' : 'Wiederholungen', ent.wdh, 1)}</div>`}
      ${istZeit(u) ? '<p class="leise klein fz-label">Bei Halteübungen gibt es keine RIR-Angabe: Halte nur so lange, wie die Ausführung sauber bleibt. Variante und Zusatzgewicht werden getrennt gespeichert.</p>' : ''}
      ${s.art === 'arbeit' && !istZeit(u) && !lrGetrennt ? rirWahlHtml(ent, lrModus) : ''}
      ${lrModus ? (() => { const um = ent.umfang || 'beide'; const stand = um === 'l' ? 'nur links' : um === 'r' ? 'nur rechts' : ent.getrennt ? 'unterschiedlich' : 'beide gleich';
        // 2.43: Seiten-Optionen in einer Zeile zugeklappt (Standard „beide gleich“); offen, sobald etwas anderes gewählt ist
        return `<details class="fz-seiten-opt"${um !== 'beide' || ent.getrennt ? ' open' : ''}><summary class="klein"><b>Seiten:</b> ${stand} <span class="leise">– ändern</span></summary><p class="klein fz-label"><b>Absolviert</b></p>${chipsHtml('umfang', [['beide', 'beide Seiten'], ['l', 'nur links'], ['r', 'nur rechts']], um)}
        ${um === 'beide' ? `<label class="klein"><input type="checkbox" data-a="tr-f-getrennt" ${ent.getrennt ? 'checked' : ''}> Seiten unterschiedlich (Gewicht, ${istZeit(u) ? 'Sekunden' : 'Wdh. oder RIR'})</label>` : ''}
        ${seitenSteuerHtml(u, f.ui, true)}</details>`; })() : ''}
      <details class="fz-optional fz-mehr-satz"${ent.methode || ent.beschwerde ? ' open' : ''}><summary>Mehr <span class="leise">(Herkunft, Methode, Beschwerden)</span></summary>
      <p class="leise klein fz-herkunft">${esc(so.herkunft || (istZeit(u) ? 'Haltezeit selbst wählen – nur so lange die Ausführung sauber bleibt' : so.kg === '' ? 'Kein Startwert – Gewicht selbst wählen' : ''))} · ${esc(so.einheit)}${/kabel/.test(arr(info.geraet).join()) ? ' · Kabelgewichte nur am selben Turm vergleichen' : ''}</p>
      ${hinw.length ? `<p class="hinweis klein">${hinw.map(esc).join('<br>')}</p>` : ''}${vsKurz}
      ${s.art === 'arbeit' && !istZeit(u) ? `<details class="fz-optional"${ent.methode ? ' open' : ''}><summary>Satzmethode <span class="leise">(optional: Dropsatz, Teilwiederholungen)</span></summary>
        <label class="feld"><span>Methode</span><select id="fz-methode">${METHODEN.map(([k, n]) => `<option value="${k}" ${(ent.methode || '') === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
        ${ent.methode === 'drop' ? `<div class="fz-seiten"><div><b>Stufe 2</b>${stepperHtml('fz-d0kg', 'Gewicht', ent.d0kg ?? '', schritt)}${stepperHtml('fz-d0wdh', 'Wdh.', ent.d0wdh ?? '', 1)}</div><div><b>Stufe 3 (optional)</b>${stepperHtml('fz-d1kg', 'Gewicht', ent.d1kg ?? '', schritt)}${stepperHtml('fz-d1wdh', 'Wdh.', ent.d1wdh ?? '', 1)}</div></div>` : ''}
        ${ent.methode === 'voll_plus_teil' ? stepperHtml('fz-teil', 'Teilwdh. danach (gedehnt)', ent.teil ?? '', 1) : ''}
        ${ent.methode === 'lang_teil' ? '<p class="leise klein">Das Feld „Wiederholungen“ oben zählt dann die Teilwiederholungen. Dieser Satz wird nicht mit vollen Wiederholungen verglichen.</p>' : ''}
        <p class="leise klein">Sondersätze werden getrennt gespeichert; ein Dropsatz zählt als ein Satz.</p></details>` : ''}
      <details class="fz-optional"><summary>Ausführung, Zielmuskel, Beschwerden <span class="leise">(freiwillig)</span></summary>
        <p class="klein fz-label"><b>Ausführung</b></p>${chipsHtml('technik', TECHNIK, ent.technik, '–')}
        <p class="klein fz-label"><b>Zielmuskel gespürt</b> <span class="leise">(subjektiv, kein Wachstumsmaß)</span></p>${chipsHtml('gefuehl', GEFUEHL, ent.gefuehl, '–')}
        <label class="klein fz-label"><input type="checkbox" data-a="tr-f-beschwerde" ${ent.beschwerde ? 'checked' : ''}> Schmerzen oder Beschwerden in diesem Satz</label>
        ${ent.beschwerde ? `${lrModus ? `<p class="klein fz-label"><b>Seite</b></p>${chipsHtml('beschwerde_seite', [['l', 'links'], ['r', 'rechts'], ['beide', 'beide']], ent.beschwerde_seite, '–')}` : ''}<label class="feld"><span>Was und wo?</span><input data-tr-f-feld="beschwerde_text" value="${esc(ent.beschwerde_text || '')}"></label><p class="hinweis warn klein">Nicht durchziehen: Übung beenden, leichter oder eine schmerzfreie Alternative wählen. Halten Beschwerden an, ärztlich oder physiotherapeutisch abklären lassen. Bei Beschwerden schlägt die App keine Steigerung vor.</p>` : ''}</details></details>
    </div>
    <div class="aktionsleiste"><button class="haupt fz-ok" data-a="tr-f-ok" data-k="${esc(ent.key)}">${ico('haken', 'klein')} Satz bestätigen</button>${lrModus ? (() => { const [a1, b1] = seitenFolge(u); const sek = Number(u.seiten_pause_s) || 30; return `<button class="fz-seitenwechsel" data-a="tr-seiten-pause" data-u="${f.ui}" aria-label="${SEITE_NAME[a1]} fertig – ${sek} Sekunden Seitenwechsel, dann ${SEITE_NAME[b1]}">⏱ ${SEITE_K[a1]}→${SEITE_K[b1]}</button>`; })() : `<button class="still" data-a="tr-f-skip-satz" aria-label="Diesen Satz überspringen – zählt nicht">Überspringen</button>`}</div>
    ${weitere}</div>`;
}
/* 2.43: Aufwärmsätze einer Übung als eine Checkliste (je ein Haken, vorausgewählt) – ein Tipp bestätigt alle angehakten;
   abgewählte zählen als ausgelassen. Danach Aufwärmpause (letzter Aufwärmsatz 105 s), dann der erste Arbeitssatz. */
function trFAufwaermHtml(e, f, u, info, uebersicht, kopf, weitere) {
  const ws = u.saetze.map((x, i) => ({ x, i })).filter(o => o.x.art === 'aufwaerm' && trOffen(o.x));
  let rund = '';   // „auf 5-kg-Schritte gerundet“ einmal unten statt in jeder Zeile
  const zeilen = ws.map(o => { const so = trSoll(e, f.ui, o.i); const hk = String(so.herkunft || ''); const m = hk.match(/,?\s*(auf [^,.]*gerundet)/); if (m) rund = m[1]; const kurz = hk.replace(/,?\s*auf [^,.]*gerundet/, '').replace(/ des Arbeitsgewichts/, '');
    return `<label class="fz-aw"><input type="checkbox" data-aw="${o.i}" checked><span><b>${so.kg !== '' ? esc(zahlDE(Number(so.kg), 2)) + ' kg' : 'leicht'} × ${esc(so.ziel)}</b>${kurz ? ` <span class="leise klein">· ${esc(kurz)}</span>` : ''}</span></label>`; }).join('');
  const arbeit = trSoll(e, f.ui, u.saetze.findIndex(x => x.art === 'arbeit'));
  return `<div class="fz">${uebersicht}${kopf}<h1 class="fz-titel">${esc(info.name)}</h1>${u.variante && varianteText(u.variante) ? `<p class="fz-var">${esc(varianteText(u.variante))}</p>` : ''}
    <div class="fz-zeile"><span class="fz-satz">Aufwärmen · ${ws.length} ${ws.length === 1 ? 'Satz' : 'Sätze'}</span>${anleitungsKnopf('tr', u.uebung, u.variante)}</div>
    <div class="fz-aw-liste" role="group" aria-label="Aufwärmsätze">${zeilen}</div>
    <p class="leise klein">% von ${arbeit.kg !== '' ? esc(zahlDE(Number(arbeit.kg), 2)) + ' kg Arbeitsgewicht' : 'deinem Arbeitsgewicht'}${rund ? ', ' + esc(rund) : ''}. Haken weg = ausgelassen.</p>
    <div class="aktionsleiste"><button class="haupt fz-ok" data-a="tr-f-aw-ok" data-k="${f.ui}">${ico('haken', 'klein')} Aufwärmsätze erledigt</button></div>
    ${weitere}</div>`;
}
function trFEntwurfLesen(f) {
  const v = id => { const el = document.getElementById(id); if (!el) return null; const x = String(el.value).replace(',', '.').trim(); return x === '' ? '' : Number(x); };
  const ent = Object.assign({}, f.entwurf || {}); const me = document.getElementById('fz-methode'); if (me) ent.methode = me.value;
  ['kg', 'wdh', 'kgL', 'wdhL', 'kgR', 'wdhR', 'd0kg', 'd0wdh', 'd1kg', 'd1wdh', 'teil'].forEach(k => { const x = v('fz-' + k); if (x !== null) ent[k] = x; });
  const bt = document.querySelector('[data-tr-f-feld="beschwerde_text"]'); if (bt) ent.beschwerde_text = bt.value; return ent;
}
/* 2.43 Pausen (Regeln 1 und 14.14 in „Trainingswissenschaft – Grundlagen“, Abschnitt 13.4):
   Eigene Pause im Plan hat Vorrang, Arbeitssätze aber nie unter 60 s. Ohne Planwert: Isolation/Rumpf 90 s, Mehrgelenk 150 s.
   Aufwärmen: leichte Sätze 60 s, der letzte Aufwärmsatz vor dem ersten Arbeitssatz 105 s (Spanne 90–120 s, Produktentscheidung). */
const istIsoUeb = x => ['isolation', 'rumpf'].includes(ueb(x.uebung || x.id).bewegungsmuster);
const pauseStandard = x => istIsoUeb(x) ? 90 : 150;
const pauseAn = u => !(u.pause_s === 0 || u.pause_s === '0');   // Pause 0 im Plan = „frei“ (Tabellenansicht ohne automatischen Timer)
const minSek = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
function pauseFuer(u, si) {
  const s = (u.saetze || [])[si] || { art: 'arbeit' };
  if (s.art === 'aufwaerm') { const nxt = u.saetze.slice(si + 1).find(trOffen); const letzter = !nxt || nxt.art === 'arbeit';
    if (letzter && u.aufwaerm_kurz) return { sek: 60, art: 'aufwaerm', warum: 'die Arbeitssätze sind diese Woche leicht (Wiedereinstieg bzw. ≤ 77,5 %) – kurz reicht' };   // 2.48 A5
    return letzter ? { sek: 105, art: 'aufwaerm', warum: 'vor dem ersten schweren Satz etwas länger' } : { sek: 60, art: 'aufwaerm', warum: 'leichter Satz – kurz reicht' }; }
  const iso = istIsoUeb(u); const plan = Number(u.pause_s) || 0; const art = iso ? 'Isolation – ab ca. 90 s kaum Zusatznutzen' : 'Grundübung – länger ruhen bringt mehr Wdh.';
  if (plan) return { sek: Math.max(60, plan), art: 'satz', warum: `laut Plan${plan < 60 ? ' (auf 60 s angehoben – Arbeitssätze nie kürzer)' : ''}; ${art}` };
  return { sek: pauseStandard(u), art: 'satz', warum: art };
}
// Nach einem schwachen Arbeitssatz (unter der Wdh.-Untergrenze oder RIR 0) die nächste Pause verlängern – mit Grund und Rückgängig
function pausePlus(u, s) {
  if (s.art !== 'arbeit' || istZeit(u)) return null; const von = Number(u.wdh_von) || 0;
  if (von && s.wdh !== '' && s.wdh != null && Number(s.wdh) < von) return { s: 60, grund: `nur ${s.wdh} von ${zielKurz(u)} Wdh.` };
  if (String(s.rir) === '0' && s.rir_bestaetigt !== false) return { s: 30, grund: 'RIR 0 – am Limit' };
  return null;
}
// Pause starten bzw. ersetzen; nie ein Eintrag durch Timerablauf
function trFPauseStarten(e, u, s) {
  const einst = trDaten().einstellungen; const nx = trNaechsterOffen(e, e.fuehrung.letzter.ui, e.fuehrung.letzter.si);
  const p = pauseFuer(u, u.saetze.indexOf(s)); const plus = pausePlus(u, s); const sek = p.sek + (plus ? plus.s : 0);
  timer = timer.filter(t0 => t0.art !== 'pause'); timer.push(Object.assign({ id: uid('t'), art: 'pause', einheit: e.id, name: p.art === 'aufwaerm' ? 'Aufwärmpause' : 'Satzpause', pause_art: p.art, warum: p.warum, basis: p.sek, naechstes: nx ? (nx.si >= 0 ? satzLabel(e.uebungen[nx.ui], nx.si) + ' · ' : '') + ueb(e.uebungen[nx.ui].uebung).name : 'Training beenden', ton: einst.ton !== false, ende: Date.now() + sek * 1000 }, plus ? { plus: plus.s, plus_grund: plus.grund } : {}));
  timerSpeichern(); zeichneTimer();
}
function trFWeiter(f, e) { const n = trNaechsterOffen(e, f.ui, f.si); if (n) { f.ui = n.ui; f.si = n.si; f.phase = 'satz'; } else f.phase = 'fertig'; f.entwurf = null; }
document.addEventListener('click', ev => {
  const b = ev.target.closest('[data-a^="tr-f-"]'); if (!b) return; const a = b.dataset.a; const e = trEinheit(); if (!e) return; const f = trFuehrung(e);
  if (b.tagName === 'INPUT' && b.type === 'checkbox') { const ent = trFEntwurfLesen(f); ent.key = ent.key || f.ui + '-' + f.si;
    if (a === 'tr-f-getrennt') { trSpeichernStill(() => { f.entwurf = Object.assign(trEntwurf(e, f), ent, { getrennt: b.checked }); }); route(); }
    if (a === 'tr-f-beschwerde') { trSpeichernStill(() => { f.entwurf = Object.assign(trEntwurf(e, f), ent, { beschwerde: b.checked }); }); route(); }
    return; }
  switch (a) {
    case 'tr-f-plus': { const el = document.getElementById(b.dataset.feld); if (!el) return; const alt = Number(String(el.value).replace(',', '.')) || 0; el.value = kommaZahl(Math.max(0, Math.round((alt + Number(b.dataset.d)) * 100) / 100)); el.dispatchEvent(new Event('input', { bubbles: true })); break; }
    case 'tr-f-wert': { const feld = b.dataset.feld; const val = b.dataset.v === '' ? null : b.dataset.v;
      if (feld === 'k-rir') { f.korrektur.rir = val == null ? '' : val; } else trSpeichernStill(() => { f.entwurf = Object.assign(trEntwurf(e, f), trFEntwurfLesen(f), { [feld]: val }, feld === 'rir' ? { rir_vorbelegt: false } : {}); });
      b.parentElement.querySelectorAll('.filterchip').forEach(c => { c.setAttribute('aria-pressed', String(c === b)); c.classList.remove('ziel'); });
      if (feld === 'umfang') route(); break; }
    case 'tr-f-ok': {
      // Doppeltippen und veraltete Ansicht abfangen: nur der aktuelle, noch offene Satz kann bestätigt werden
      if (Date.now() - trFSperre < 1200 || b.dataset.k !== f.ui + '-' + f.si || f.phase !== 'satz') return; const u = e.uebungen[f.ui]; const s = u && u.saetze[f.si]; if (!s || !trOffen(s)) return;
      const ent = Object.assign(trEntwurf(e, f), trFEntwurfLesen(f)); const so = trSoll(e, f.ui, f.si);
      // Einseitig: beide Seiten (gleich oder getrennt) oder nur eine Seite; Aufwärmsätze gemeinsam
      const um = ent.umfang || 'beide'; const getr = !!(ent.getrennt || um !== 'beide'); const leerS = () => ({ kg: '', wdh: '', rir: '' });
      const seiten = u.je_seite && s.art === 'arbeit' ? (() => { const v = X => getr ? { kg: ent['kg' + X], wdh: ent['wdh' + X], rir: ent['rir' + X] ?? '' } : { kg: ent.kg, wdh: ent.wdh, rir: ent.rir ?? '' }; const o = { l: v('L'), r: v('R') }; if (!getr) o.gleich = true; if (um === 'l') o.r = leerS(); if (um === 'r') o.l = leerS(); return o; })() : null;
      const aktivS = seiten ? ['l', 'r'].filter(x => um === 'beide' || um === x) : [];
      const wdh = seiten ? (aktivS.some(x => !seitWert(seiten[x].wdh)) ? '' : Math.min(...aktivS.map(x => Number(seiten[x].wdh)))) : ent.wdh; const kg = seiten ? '' : ent.kg;
      if (wdh === '' || wdh == null || !(Number(wdh) >= 0)) { toast(istZeit(u) ? `Bitte die gehaltenen Sekunden${seiten ? ' je Seite' : ''} eintragen` : `Bitte die tatsächlichen Wiederholungen${seiten ? ' je Seite' : ''} eintragen`); return; }
      { const zk = istZeit(u) ? 'sek' : 'wdh'; const pr = [['kg', kg], [zk, wdh]]; if (seiten) aktivS.forEach(x => pr.push(['kg', seiten[x].kg], [zk, seiten[x].wdh]));
        for (const [k, w] of pr) { const f0 = satzFeldFehler(k, w); if (f0) { toast(`Satz nicht abgeschlossen – ${SATZ_GRENZE[k][3]}: ${f0}`); return; } } }
      trFSperre = Date.now(); b.disabled = true;
      aendere(null, d => { const e2 = trEinheit(); const f2 = e2.fuehrung; const u2 = e2.uebungen[f2.ui]; const s2 = u2.saetze[f2.si];
        Object.assign(s2, { soll: { kg: so.kg, wdh: so.wdh, ziel: so.ziel, rir: so.rir }, kg: kg === '' ? '' : Number(kg), wdh: Number(wdh), rir: ent.rir == null ? '' : ent.rir, erledigt: true, zeit: new Date().toISOString() });
        // 2.43: Der vorbelegte Ziel-RIR gilt mit „Satz bestätigen“ als eingetragen; „?“ bleibt für „weiß nicht“
        if (s2.art === 'arbeit' && s2.rir !== '') { s2.rir_bestaetigt = true; if (ent.rir_vorbelegt) s2.rir_ziel_uebernommen = true; else delete s2.rir_ziel_uebernommen; } else { delete s2.rir_bestaetigt; delete s2.rir_ziel_uebernommen; }
        if (istZeit(u2)) { s2.sek = Number(wdh); s2.wdh = ''; s2.soll.sek = so.wdh; s2.soll.wdh = ''; }
        if (seiten) { s2.seiten = seiten; seitenZusammen(s2, istZeit(u2)); } else { delete s2.seiten; delete s2.nur_seite; }
        delete s2.methode; delete s2.stufen; delete s2.teil_wdh;
        if (ent.methode && !istZeit(u2)) { s2.methode = ent.methode;
          if (ent.methode === 'drop') s2.stufen = [[ent.d0kg, ent.d0wdh], [ent.d1kg, ent.d1wdh]].filter(([k, w]) => (k !== '' && k != null) || (w !== '' && w != null)).map(([k, w]) => ({ kg: k === '' || k == null ? '' : Number(k), wdh: w === '' || w == null ? '' : Number(w) }));
          if (ent.methode === 'voll_plus_teil') s2.teil_wdh = ent.teil === '' || ent.teil == null ? '' : Number(ent.teil); }
        if (ent.technik) s2.technik = ent.technik; if (ent.gefuehl) s2.gefuehl = ent.gefuehl;
        if (ent.beschwerde) { s2.beschwerde = true; s2.beschwerde_text = ent.beschwerde_text || ''; if (ent.beschwerde_seite) { s2.beschwerde_seite = ent.beschwerde_seite; u2.beschwerde_seite = u2.beschwerde_seite && u2.beschwerde_seite !== ent.beschwerde_seite ? 'beide' : ent.beschwerde_seite; } u2.beschwerde = true; u2.beschwerde_text = [u2.beschwerde_text, ent.beschwerde_text].filter(Boolean).join('; '); }
        if (ent.technik === 'unsauber') u2.qualitaet = 'unsauber'; else if (ent.technik && !u2.qualitaet) u2.qualitaet = ent.technik;
        f2.letzter = { ui: f2.ui, si: f2.si }; f2.entwurf = null; f2.phase = 'pause'; }, { neuZeichnen: false });
      trFPauseStarten(trEinheit(), e.uebungen[f.ui], e.uebungen[f.ui].saetze[f.si]); window.scrollTo(0, 0); route(); break; }
    // In der Pause das Gewicht des nächsten Satzes anpassen (nur dieser Satz; Leistung wird erst beim Bestätigen gespeichert)
    case 'tr-f-naechst-kg': { const ui = Number(b.dataset.u), si = Number(b.dataset.s), dd = Number(b.dataset.d); const so = trSoll(e, ui, si);
      trSpeichernStill(() => { const s = e.uebungen[ui].saetze[si]; const basis = s.plan_kg != null ? Number(s.plan_kg) : Number(so.kg) || 0; s.plan_kg = Math.max(0, Math.round((basis + dd) * 100) / 100); if (f.entwurf && f.entwurf.key === ui + '-' + si) f.entwurf = null; }); route(); break; }
    case 'tr-f-aw-ok': { if (Date.now() - trFSperre < 1200 || f.phase !== 'satz' || String(f.ui) !== b.dataset.k) return; const u = e.uebungen[f.ui]; if (!u) return;
      const an = new Set([...document.querySelectorAll('[data-aw]')].filter(x => x.checked).map(x => Number(x.dataset.aw)));
      const offen = u.saetze.map((x, i) => i).filter(i => u.saetze[i].art === 'aufwaerm' && trOffen(u.saetze[i])); const soll = {}; offen.forEach(i => { soll[i] = trSoll(e, f.ui, i); });
      trFSperre = Date.now(); const jetzt = new Date().toISOString(); let letzter = -1;
      aendere(null, () => { offen.forEach(i => { const s = u.saetze[i]; if (an.has(i)) { Object.assign(s, { soll: { kg: soll[i].kg, wdh: soll[i].wdh, ziel: soll[i].ziel }, kg: soll[i].kg === '' ? '' : Number(soll[i].kg), wdh: Number(soll[i].wdh) || '', rir: '', erledigt: true, zeit: jetzt, aus_liste: true }); letzter = i; } else s.uebersprungen = true; });
        if (letzter >= 0) { f.letzter = { ui: f.ui, si: letzter }; f.entwurf = null; f.phase = 'pause'; } else { f.si = offen[offen.length - 1]; trFWeiter(f, e); } }, { neuZeichnen: false });
      if (letzter >= 0) trFPauseStarten(trEinheit(), e.uebungen[f.ui], e.uebungen[f.ui].saetze[letzter]); window.scrollTo(0, 0); route(); break; }
    case 'tr-f-pause-minus': { const t = timer.find(x => x.id === b.dataset.v); if (t && t.plus) { if (t.pausiert != null) t.pausiert = Math.max(0, t.pausiert - t.plus); else t.ende -= t.plus * 1000; delete t.plus; delete t.plus_grund; timerSpeichern(); zeichneTimer(); toast('Verlängerung zurückgenommen'); route(); } break; }
    case 'tr-f-pause-ende': timer = timer.filter(t0 => t0.art !== 'pause'); timerSpeichern(); zeichneTimer(); aendere(null, () => { const l = f.letzter || { ui: f.ui, si: f.si }; f.ui = l.ui; f.si = l.si; trFWeiter(f, e); }, { neuZeichnen: false }); window.scrollTo(0, 0); route(); break;
    case 'tr-f-korr': if (f.letzter) { f.korrektur = { ui: f.letzter.ui, si: f.letzter.si }; route(); window.scrollTo(0, 0); } break;
    case 'tr-f-korr-ab': delete f.korrektur; route(); break;
    case 'tr-f-korr-ok': { const k = f.korrektur; const s = e.uebungen[k.ui].saetze[k.si]; const v = id => { const el = document.getElementById(id); return el && el.value !== '' ? Number(String(el.value).replace(',', '.')) : ''; };
      const uk = e.uebungen[k.ui]; const zk = istZeit(uk) ? 'sek' : 'wdh';
      if (s.seiten && s.seiten.l && !seitWert(v('fz-k-wdhL')) && !seitWert(v('fz-k-wdhR'))) { toast('Mindestens eine Seite braucht einen Wert'); return; }
      aendere('Satz korrigiert', () => { if (s.seiten && s.seiten.l) { const alt = s.seiten; s.seiten = { l: { kg: v('fz-k-kgL'), [zk]: v('fz-k-wdhL'), rir: alt.l.rir ?? '' }, r: { kg: v('fz-k-kgR'), [zk]: v('fz-k-wdhR'), rir: alt.r.rir ?? '' } }; if (k.rir !== undefined) { s.seiten.l.rir = k.rir; s.seiten.r.rir = k.rir; } seitenZusammen(s, zk === 'sek'); } else if (s.sek != null && s.sek !== '') { s.kg = v('fz-k-kg'); s.sek = v('fz-k-wdh'); } else { s.kg = v('fz-k-kg'); s.wdh = v('fz-k-wdh'); } if (k.rir !== undefined) s.rir = k.rir; if (k.rir !== undefined) { if (s.rir !== '') s.rir_bestaetigt = true; else delete s.rir_bestaetigt; } s.korrigiert = new Date().toISOString(); delete f.korrektur; }); break; }
    case 'tr-f-skip-satz': aendere('Satz übersprungen – zählt nicht', () => { const s = e.uebungen[f.ui].saetze[f.si]; if (s && trOffen(s)) s.uebersprungen = true; trFWeiter(f, e); }); break;
    case 'tr-f-satz-plus': aendere('Zusätzlicher Arbeitssatz', () => { const ui0 = f.phase === 'fertig' && f.letzter ? f.letzter.ui : f.ui; const u = e.uebungen[ui0]; u.saetze.push({ art: 'arbeit', kg: '', wdh: '', rir: '', erledigt: false, extra: true }); if (f.phase === 'fertig') { f.ui = ui0; f.si = u.saetze.length - 1; f.phase = 'satz'; } }); break;
    case 'tr-f-skip-uebung': aendere('Übung übersprungen – offene Sätze zählen nicht', () => { const u = e.uebungen[f.ui]; u.saetze.forEach(s => { if (trOffen(s)) s.uebersprungen = true; }); u.heute_ausgelassen = 'übersprungen'; f.si = u.saetze.length; trFWeiter(f, e); }); break;
    case 'tr-f-uebersicht': trFUebersicht = !trFUebersicht; route(); if (trFUebersicht) window.scrollTo(0, 0); break;
    case 'tr-f-spring': { const i = Number(b.dataset.u); trFUebersicht = false; aendere(null, () => { const u = e.uebungen[i]; delete u.heute_ausgelassen; u.saetze.forEach(s => { delete s.uebersprungen; }); const n = trNaechsterOffen(e, i, -1); f.ui = i; f.si = n && n.ui === i ? n.si : u.saetze.findIndex(trOffen); f.phase = 'satz'; f.entwurf = null; }); break; }
    case 'tr-f-pausieren': { const t = timer.find(x => x.art === 'pause'); if (t && t.pausiert == null) { t.pausiert = Math.max(0, Math.round((t.ende - Date.now()) / 1000)); timerSpeichern(); zeichneTimer(); } aendere('Training pausiert – alles gespeichert', () => { e.pausiert = new Date().toISOString(); }); break; }
    case 'tr-f-fortsetzen': { const t = timer.find(x => x.art === 'pause'); if (t && t.pausiert != null) { t.ende = Date.now() + t.pausiert * 1000; t.pausiert = null; timerSpeichern(); zeichneTimer(); } aendere(null, () => { delete e.pausiert; }); break; }
    case 'tr-f-saetze': { const n = Number(b.dataset.v); const merken = ($('#fz-saetze-merken') || {}).checked; aendere(`${n} Arbeitssätze festgelegt${merken ? ' – auch im Plan gespeichert' : ' (nur heute)'}`, d => { const u = e.uebungen[f.ui]; for (let i = 0; i < n; i++) u.saetze.push({ art: 'arbeit', kg: '', wdh: '', rir: '', erledigt: false }); const j = u.saetze.findIndex(trOffen); f.si = j; f.phase = 'satz';
      if (merken && e.routine) { const r = d.training.routinen.find(x => x.id === e.routine); const x = r && r.uebungen.find(y => y.uebung === u.uebung && (y.variante || '') === (u.variante || '') && y.saetze_offen); if (x) { x.saetze = n; delete x.saetze_offen; } } }); break; }
    case 'tr-f-vorschlag': aendere(`Für heute: ${kgText(Number(b.dataset.v))} – du bestätigst jeden Satz selbst`, () => { const u = e.uebungen[f.ui]; u.soll_kg = Number(b.dataset.v); u.vorschlag = { art: 'steigern', entscheidung: 'uebernommen', kg: Number(b.dataset.v), zeit: new Date().toISOString() }; f.entwurf = null; }); break;
    case 'tr-f-tausch': { const v = b.dataset.v; if (!v) return; aendere(`Ersetzt durch ${ueb(v).name} – Gewichte nicht übernommen`, d => { const geteilt = e.uebungen[f.ui].saetze.some(s => s.erledigt); trTausche(d, f.ui, v); const e2 = trEinheit(); const i = geteilt ? f.ui + 1 : f.ui; e2.fuehrung.ui = i; e2.fuehrung.si = e2.uebungen[i].saetze.findIndex(trOffen); e2.fuehrung.phase = 'satz'; e2.fuehrung.entwurf = null; }); break; }
    case 'tr-f-ende': { const offen = e.uebungen.reduce((s, u) => s + u.saetze.filter(x => trOffen(x) && x.art === 'arbeit').length, 0);
      if (offen && !bestaetigt(`${offen} Arbeitssätze sind nicht bestätigt. Trotzdem beenden? Sie werden nicht gezählt.`)) return;
      timer = timer.filter(t0 => !(t0.art === 'pause' && t0.einheit === e.id)); timerSpeichern(); zeichneTimer(); const id = e.id;
      aendere('Training gespeichert', d => { const e2 = trEinheit(); e2.ende = new Date().toISOString(); delete e2.pausiert; if (e2.fuehrung) e2.fuehrung.phase = 'beendet'; d.training.aktiv = null; }, { neuZeichnen: false }); location.hash = '#/training/zusammenfassung/' + id; break; }
    case 'tr-f-verwerfen': if (!bestaetigt('Training abbrechen? Alle Sätze dieser Einheit werden verworfen (direkt danach rückgängig machbar).')) return; timer = timer.filter(t0 => t0.art !== 'pause'); timerSpeichern(); zeichneTimer();
      aendere('Training abgebrochen – nichts gespeichert; Rückgängig möglich', d => { d.training.einheiten = d.training.einheiten.filter(x => x.id !== d.training.aktiv); d.training.aktiv = null; }, { neuZeichnen: false }); location.hash = '#/training'; break;
  }
});
document.addEventListener('change', async ev => { const el = ev.target; if (el.id !== 'tr-import-datei' || !el.files || !el.files[0]) return;
  try { trImportObj = JSON.parse(await el.files[0].text()); trainingsplanImport(trImportObj); } catch (err) { trImportObj = null; toast('Datei nicht lesbar: ' + err.message); } el.value = ''; route(); const k = $('#tr-import'); if (k) k.scrollIntoView({ block: 'start' }); });
document.addEventListener('change', ev => { const el = ev.target; if (el.dataset && el.dataset.trFTausch != null && el.value) { const e = trEinheit(); const f = e && trFuehrung(e); if (!f) return; const v = el.value;
  aendere(`Ersetzt durch ${ueb(v).name} – Gewichte nicht übernommen`, d => { const geteilt = e.uebungen[f.ui].saetze.some(s => s.erledigt); trTausche(d, f.ui, v); const e2 = trEinheit(); const i = geteilt ? f.ui + 1 : f.ui; e2.fuehrung.ui = i; e2.fuehrung.si = e2.uebungen[i].saetze.findIndex(trOffen); e2.fuehrung.phase = 'satz'; e2.fuehrung.entwurf = null; }); } });
// Eingaben im aktuellen Satz sofort als Entwurf sichern (nicht als Leistung) – überstehen Neuladen und App-Wechsel
document.addEventListener('change', ev => { if (ev.target.id !== 'fz-methode') return; const e = trEinheit(); if (!e || !e.fuehrung) return; const f = e.fuehrung;
  trSpeichernStill(() => { f.entwurf = Object.assign(trEntwurf(e, f), trFEntwurfLesen(f), { methode: ev.target.value }); }); route(); });
document.addEventListener('input', ev => { const el = ev.target; const k = el.dataset && el.dataset.trFFeld; if (!k || /^fz-k-/.test(k)) return; const e = trEinheit(); if (!e || !e.fuehrung) return; const f = e.fuehrung;
  trSpeichernStill(() => { const ent = Object.assign(trEntwurf(e, f), trFEntwurfLesen(f)); f.entwurf = ent; }); });
// Sekundentakt: Countdown aktualisieren; nach Ablauf (wenn eingestellt) zur Ansicht des nächsten Satzes – ohne etwas zu buchen
setInterval(() => {
  document.body.classList.toggle('fz-aktiv', location.hash.startsWith('#/training/fuehrung'));
  if (!location.hash.startsWith('#/training/fuehrung')) return; const e = trEinheit(); if (!e || !e.fuehrung || e.fuehrung.phase !== 'pause' || e.pausiert) return;
  const t = timer.find(x => x.art === 'pause'); const rest = t ? (t.pausiert != null ? t.pausiert : Math.max(0, Math.round((t.ende - Date.now()) / 1000))) : 0;
  const el = document.getElementById('fz-countdown');
  if (rest > 0 || (t && t.pausiert != null)) { if (el) el.firstChild.nodeValue = `${Math.floor(rest / 60)}:${String(rest % 60).padStart(2, '0')}`; return; }
  if (trDaten().einstellungen.auto_weiter === false) { if (el && !el.classList.contains('fertig')) route(); return; }
  if (document.querySelector('.anl[open]') || document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;   // nicht mitten in Anleitung oder Eingabe umschalten
  timer = timer.filter(t0 => t0.art !== 'pause'); timerSpeichern(); zeichneTimer();
  aendere(null, () => { const f = e.fuehrung; const l = f.letzter || { ui: f.ui, si: f.si }; f.ui = l.ui; f.si = l.si; trFWeiter(f, e); }, { neuZeichnen: false }); route();
}, 1000);
window.addEventListener('hashchange', () => { document.body.classList.toggle('fz-aktiv', location.hash.startsWith('#/training/fuehrung')); trFUebersicht = false; });
/* Zusammenfassung nach dem Training: bestätigte Sätze, Bestleistungen nur bei vergleichbarer Basis, Beschwerden, Vorschläge fürs nächste Mal */
function trBestleistung(u, e) {
  const frueher = trDaten().einheiten.filter(x => x.ende && x.id !== e.id && x.start < e.start).flatMap(x => x.uebungen.filter(y => y.uebung === u.uebung && (y.variante || '') === (u.variante || '')).flatMap(y => y.saetze.filter(s => s.art === 'arbeit' && s.erledigt)));
  if (!frueher.length) return null;
  const heute = u.saetze.filter(s => s.art === 'arbeit' && s.erledigt && Number(s.wdh) > 0);
  const neu = heute.filter(s => !frueher.some(p => (Number(p.kg) || 0) >= (Number(s.kg) || 0) && (Number(p.wdh) || 0) >= Number(s.wdh)));
  return neu.length ? neu.sort((a, b) => (Number(b.kg) || 0) - (Number(a.kg) || 0) || Number(b.wdh) - Number(a.wdh))[0] : null;
}
function trZusammenfassungHtml(id) {
  const e = trDaten().einheiten.find(x => x.id === id); if (!e) return '<p class="leer">Einheit nicht gefunden.</p>';
  const dauer = e.ende ? Math.round((new Date(e.ende) - new Date(e.start)) / 60000) : null;
  const zeilen = e.uebungen.map(u => { const info = ueb(u.uebung); const ar = u.saetze.filter(s => s.art === 'arbeit' && s.erledigt); const aw = u.saetze.filter(s => s.art === 'aufwaerm' && s.erledigt).length; const ub = u.saetze.filter(s => s.uebersprungen).length;
    const pr = trBestleistung(u, e); let vs = ar.length ? progressionsVorschlag(u, '—') : null;
    // 2.48 A1: In Blockwochen unter 100 % bzw. Erholung zählt die Planlast des nächsten Termins dieser Übung, nicht die der laufenden Woche
    if (vs && u.block_art && (u.block_art === 'erholung' || (u.block_pct != null && u.block_pct !== '' && Number(u.block_pct) < 100)) && typeof blNaechstesMal === 'function') { const nm = blNaechstesMal(u, tagVon(e.start)); if (nm) vs = { titel: nm.titel, begruendung: nm.begruendung, kopf: nm.kopf }; }
    return `<li class="karte"><b>${esc(info.name)}</b>${u.variante ? ` <span class="leise klein">· ${esc(u.variante)}</span>` : ''}${u.ersetzt ? ` <span class="leise klein">(Ersatz für ${esc(ueb(u.ersetzt).name)})</span>` : ''}
      <p class="klein" style="margin:.3em 0">${ar.length ? ar.map(satzText).map(esc).join(' · ') : '<span class="leise">keine bestätigten Arbeitssätze</span>'}${aw ? ` <span class="leise">(+ ${aw} ${aw === 1 ? 'Aufwärmsatz' : 'Aufwärmsätze'})</span>` : ''}${ub ? ` <span class="leise">· ${ub} übersprungen</span>` : ''}</p>
      ${pr ? `<p class="klein chip gut">Bestleistung an dieser Übung/Variante: ${esc(satzText(pr))}</p>` : ''}
      ${u.beschwerde ? `<p class="hinweis warn klein">Beschwerden notiert${u.beschwerde_text ? ': ' + esc(u.beschwerde_text) : ''}. Beim nächsten Mal keine Steigerung.</p>` : ''}
      ${vs ? `<p class="klein tr-naechstes" style="margin:.2em 0"><b>${esc(vs.kopf || 'Nächstes Mal:')}</b> ${esc(vs.titel)}<br><span class="leise">${esc(vs.begruendung)}</span></p>` : ''}</li>`; }).join('');
  return `<p class="klein"><a class="knopf still klein" href="#/training">${ico('zurueck', 'klein')} Training</a></p><h1>Zusammenfassung</h1>
  <p class="leise klein">${esc(e.name)} · ${esc(datumDE(tagVon(e.start)))}${dauer != null ? ` · ${dauer} Min.` : ''} · ${(n => n + (n === 1 ? ' bestätigter Arbeitssatz' : ' bestätigte Arbeitssätze'))(e.uebungen.reduce((s, u) => s + u.saetze.filter(x => x.art === 'arbeit' && x.erledigt).length, 0))}</p>
  <p class="leise klein">Bestleistungen nur im Vergleich mit derselben Übung und Variante und nur, wenn kein früherer Satz mit mindestens gleichem Gewicht und gleich vielen Wiederholungen existiert. Vorschläge beruhen ausschließlich auf deinen bestätigten Sätzen.</p>
  <ol class="tr-liste">${zeilen}</ol>
  <label class="feld"><span>Notiz zur Einheit</span><input value="${esc(e.notiz || '')}" data-tr-z-notiz="${esc(e.id)}" placeholder="z. B. Schlaf, Energie"></label>
  <div class="knopfreihe"><a class="knopf haupt" href="#/training">Fertig</a><a class="knopf" href="#/training/verlauf">Verlauf und Statistik</a></div>`;
}
document.addEventListener('input', ev => { const el = ev.target; if (el.dataset && el.dataset.trZNotiz) trSpeichernStill(() => { const e = trDaten().einheiten.find(x => x.id === el.dataset.trZNotiz); if (e) e.notiz = el.value; }); });

/* ---------- ⓘ Anleitung: Kurzanleitung je Übung und Variante als Fenster über der aktuellen Ansicht.
   Das Fenster liegt außerhalb von #app – Eingaben, Sätze und Timer bleiben unberührt. Keine automatische Ton-/Videowiedergabe. ---------- */
const DEHN_SCHMERZ = () => `<b>Dehngefühl:</b> gleichmäßiges, deutliches Ziehen im gedehnten Bereich – etwa 4–6 auf einer gefühlten Skala von 0 bis 10 –, das beim Lösen der Position rasch nachlässt. Bis zur Schmerzgrenze zu dehnen ist nicht nötig ${linkHtml('Mobility – Grundlagen#^mob-konrad-2024', 'Konrad 2024')} ${linkHtml('Mobility – Grundlagen#^mob-delphi-2025', 'Delphi 2025')}.<br><b>Schmerz – sofort beenden:</b> stechend, einschießend, ausstrahlend oder brennend; Taubheit oder Kribbeln; Beschwerden, die nach dem Lösen bleiben <i>(Abbruchregel der App; Beschreibung Vorschlag, ungeprüft)</i>.`;
function anleitungsKnopf(art, id, variante, klein) { return `<button type="button" class="anl-knopf${klein ? ' anl-klein' : ''}" data-a="anleitung" data-art="${art}" data-id="${esc(id)}" data-var="${esc(variante || '')}" aria-haspopup="dialog"><span aria-hidden="true">ⓘ</span> Anleitung</button>`; }
// Plan-Variante (freier Text) → passender Block. Stichwörter: „Passt zu“ plus Wörter des Blocknamens; Treffer am Wortanfang.
// Gewicht = Wortlänge ÷ Zahl der Blöcke mit diesem Stichwort – unterscheidende Wörter (Seil, einarmig) schlagen gemeinsame (stehend, beidarmig).
const ANL_STOPP = new Set(['oder', 'eine', 'einer', 'einem', 'einen', 'etwa', 'beim', 'dabei', 'sowie', 'grundform', 'variante', 'übung']);
function anlStichwoerter(b) { return [...new Set([...arr(b.passt).map(w => String(w).toLowerCase().trim()), ...String(b.name || '').toLowerCase().split(/[^a-zäöüß0-9-]+/).filter(w => w.length >= 4 && !ANL_STOPP.has(w))].filter(Boolean))]; }
function anlBlockWahl(bl, variante) {
  const v = String(variante || '').toLowerCase(); if (!v || !bl.length) return { i: 0, treffer: !v };
  const sw = bl.map(anlStichwoerter); const haeufig = {}; sw.forEach(l => l.forEach(w => { haeufig[w] = (haeufig[w] || 0) + 1; }));
  const trifft = w => new RegExp('(^|[^a-zäöüß])' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).test(v);
  let best = -1, punkte = 0;
  sw.forEach((l, i) => { const p = l.filter(trifft).reduce((s, w) => s + w.length / haeufig[w], 0); if (p > punkte + 1e-9) { punkte = p; best = i; } });
  return best >= 0 ? { i: best, treffer: true } : { i: 0, treffer: false };
}
let anlZustand = null;
function anleitungInhalt() {
  const { art, id, variante, wahl } = anlZustand; const mob = art === 'mob'; const u = mob ? mobUeb(id) : ueb(id); const bl = arr(u.anleitung);
  const w = wahl != null ? { i: wahl, treffer: true } : anlBlockWahl(bl, variante); const b = bl[w.i];
  // 2.28: Quellenverweise aus dem Fließtext lösen und gesammelt als nummerierte Belege unter der Anleitung zeigen – die Schritte bleiben lesbar
  const belege = []; const ohneBeleg = s => String(s).replace(/\s*\[\[((?:Quellenverzeichnis|Mobility – Grundlagen)#[^\]|]+)(?:\|[^\]]+)?\]\]/g, (m, z) => { if (!belege.includes(z)) belege.push(z); return ''; });
  const inline = s => window.inline(ohneBeleg(s));
  const li = l => arr(l).map(x => `<li>${inline(String(x))}</li>`).join('');
  const zeile = (titel, text) => text ? `<p><b>${titel}:</b> ${inline(String(text))}</p>` : '';
  const quellen = arr(u.quellen).map(x => { const k = String(x).replace(/^\^/, ''); if (mob) { const e = (MOB().quellen || {})[k]; return e ? (e.url ? `<a href="${esc(e.url)}" target="_blank" rel="noopener">${esc(String(e.titel).slice(0, 90))} ↗</a>` : esc(e.titel)) : esc(k); } const q = K.quellen && K.quellen[k]; return q ? linkHtml('Quellenverzeichnis#' + k, String(q.titel || k).slice(0, 90)) : esc(k); });
  let kopf = `<div class="anl-kopf"><div><h2 id="anl-titel">${esc(u.name)}</h2>${b ? `<p class="anl-variante">${esc(b.name)}</p>` : ''}</div><button type="button" class="anl-zu" data-a="anleitung-zu" aria-label="Anleitung schließen">✕</button></div>`;
  if (u.quelle === 'eigen') return kopf + `<div class="anl-inhalt"><p class="hinweis klein">Eigene Übung – dafür gibt es keine geprüfte Anleitung.</p>${u.notiz ? `<p>${esc(u.notiz)}</p>` : ''}${u.link ? `<p><a href="${esc(u.link)}" target="_blank" rel="noopener">Eigener Demonstrationslink ↗</a> <span class="leise klein">(von dir eingetragen, nicht geprüft)</span></p>` : ''}<p class="klein">Bei Schmerz Satz beenden und eine schmerzfreie Alternative wählen.</p></div>`;
  if (!b) return kopf + `<div class="anl-inhalt"><p class="leise">Für diese Übung ist die Kurzanleitung noch nicht fertig.</p>${u.md ? `<details><summary>Ausführliche Beschreibung</summary>${mdHintergrund(String(u.md).replace(/^\s*# .*\n/, ''))}</details>` : ''}</div>`;
  const hinweisVar = variante && !w.treffer ? `<p class="hinweis klein">Für deine Variante „${esc(variante)}“ gibt es keine eigene Anleitung. Angezeigt wird „${esc(b.name)}“ – Griff, Gerät oder Position können abweichen.</p>` : variante && wahl == null ? `<p class="leise klein">Passend zu deiner Variante „${esc(variante)}“.</p>` : '';
  const auswahl = bl.length > 1 ? `<div class="anl-wahl" role="group" aria-label="Variante wählen">${bl.map((x, i) => `<button type="button" class="filterchip" data-a="anleitung-var" data-v="${i}" aria-pressed="${i === w.i}">${esc(x.name)}</button>`).join('')}</div>` : '';
  return kopf + `<div class="anl-inhalt">${hinweisVar}${auswahl}
    ${mob && (b.dauer || b.intensitaet) ? `<div class="anl-dosis">${b.dauer ? `<div><span>Dauer</span><b>${inline(String(b.dauer))}</b></div>` : ''}${b.intensitaet ? `<div><span>Intensität</span><b>${inline(String(b.intensitaet))}</b></div>` : ''}</div>` : ''}
    <h3>Ausgangsposition</h3><p>${inline(String(b.start || ''))}</p>${b.einstellung ? `<p><b>Einstellung:</b> ${inline(String(b.einstellung))}</p>` : ''}
    <h3>Ausführung</h3><ol class="anl-schritte">${li(b.schritte)}</ol>
    ${zeile('Atmung', b.atmung)}${arr(b.wichtig).length ? `<h3>Wichtig</h3><ul>${li(b.wichtig)}</ul>` : ''}
    ${arr(b.fehler).length ? `<h3>Typische Fehler</h3><ul class="anl-fehler">${arr(b.fehler).map(f => `<li><span>${inline(String(f.f))}</span><span><b>Besser:</b> ${inline(String(f.k))}</span></li>`).join('')}</ul>` : ''}
    ${arr(b.kontrolle).length ? `<h3>So prüfst du die Bewegung</h3><ul>${li(b.kontrolle)}</ul>` : ''}
    ${mob ? `<h3>Dehngefühl oder Schmerz?</h3>${b.gefuehl ? `<p>${inline(String(b.gefuehl))}</p>` : ''}<p class="klein">${DEHN_SCHMERZ()}</p>` : ''}
    <div class="hinweis warn klein"><b>Abbrechen:</b> ${arr(b.abbruch).map(x => inline(String(x))).join(' ')}</div>
    ${belege.length ? `<p class="anl-belege">Belege zu dieser Anleitung: ${belege.map((z, i) => linkHtml(z, String(i + 1))).join(' · ')}</p>` : ''}
    ${u.demo_link ? `<p><a href="${esc(u.demo_link)}" target="_blank" rel="noopener">Demonstration ansehen ↗</a> <span class="leise klein">(externe Seite: ${esc(u.demo_link_quelle || 'ohne Angabe')}; öffnet sich in einem neuen Tab, nichts startet automatisch)</span></p>` : ''}
    ${u.md ? `<details class="anl-mehr"><summary>Vertiefung: Varianten, Hintergründe, Sicherheit</summary>${mdHintergrund(String(u.md).replace(/^\s*# .*\n/, ''))}</details>` : ''}
    ${quellen.length ? `<details class="anl-mehr"><summary>Quellen (${quellen.length})</summary><ul class="klein anl-quellen">${quellen.map(q => `<li>${q}</li>`).join('')}</ul><p class="leise klein">Kennzeichnung: Quellenlink = belegt; <i>(abgeleitet)</i> = übertragen; <i>(Vorschlag, ungeprüft)</i> = eigener Vorschlag ohne direkte Quelle.</p></details>` : ''}
    <p><button type="button" class="haupt anl-schliessen" data-a="anleitung-zu">Schließen</button></p></div>`;
}
function anleitungOeffnen(art, id, variante) {
  let dlg = document.getElementById('anleitung');
  if (!dlg) { dlg = document.createElement('dialog'); dlg.id = 'anleitung'; dlg.className = 'anl'; dlg.setAttribute('aria-labelledby', 'anl-titel'); document.body.appendChild(dlg);
    dlg.addEventListener('click', ev => { if (ev.target === dlg) dlg.close(); });   // Tippen neben das Fenster schließt
    dlg.addEventListener('close', () => { document.body.classList.remove('anl-offen'); const z = anlZustand && anlZustand.zurueck; anlZustand = null; if (z && document.contains(z)) z.focus(); }); }
  anlZustand = { art, id, variante: variante || '', wahl: null, zurueck: document.activeElement };
  dlg.innerHTML = anleitungInhalt(); document.body.classList.add('anl-offen');
  if (!dlg.open) { if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', ''); }
  dlg.scrollTop = 0; const zu = dlg.querySelector('.anl-zu'); if (zu) zu.focus({ preventScroll: true });
}
document.addEventListener('click', ev => {
  const b = ev.target.closest('[data-a="anleitung"],[data-a="anleitung-zu"],[data-a="anleitung-var"]'); if (!b) return;
  ev.preventDefault(); ev.stopPropagation(); const dlg = document.getElementById('anleitung');
  if (b.dataset.a === 'anleitung') anleitungOeffnen(b.dataset.art || 'tr', b.dataset.id, b.dataset.var);
  else if (b.dataset.a === 'anleitung-zu') { if (dlg) { if (dlg.close) dlg.close(); else dlg.removeAttribute('open'); } }
  else if (anlZustand && dlg) { anlZustand.wahl = Number(b.dataset.v); const y = dlg.scrollTop; dlg.innerHTML = anleitungInhalt(); dlg.scrollTop = y; const k = dlg.querySelector(`[data-a="anleitung-var"][data-v="${b.dataset.v}"]`); if (k) k.focus({ preventScroll: true }); }
}, true);

/* ---------- Übung: Anleitung und Verlauf ---------- */
function trUebungHtml(id) {
  const u = ueb(id); const t = trDaten();
  const verlauf = t.einheiten.filter(e => e.ende && e.uebungen.some(x => x.uebung === id)).sort((a, b) => b.start.localeCompare(a.start));
  return `<p class="klein"><a class="knopf still klein" href="javascript:history.back()">${ico('zurueck', 'klein')} zurück</a></p>
  <div class="seitenkopf"><h1>${esc(u.name)}</h1>${anleitungsKnopf('tr', id, '')}</div>
  ${arr(u.anleitung).length ? `<p class="leise klein">Kurzanleitung für ${arr(u.anleitung).length > 1 ? arr(u.anleitung).length + ' Varianten' : 'die Grundform'} über „ⓘ Anleitung“; darunter die ausführliche Beschreibung.</p>` : ''}
  ${u.quelle === 'eigen' ? `<p class="leise klein">Eigene Übung${u.geraet ? ' · ' + esc(u.geraet) : ''}${u.schritt_kg ? ' · kleinster Gewichtsschritt ' + esc(zahlDE(u.schritt_kg, 2)) + ' kg' : ''}</p>${u.notiz ? `<p>${esc(u.notiz)}</p>` : ''}${u.link ? `<p><a href="${esc(u.link)}" target="_blank" rel="noopener">Eigener Demonstrationslink</a> <span class="leise klein">(von dir eingetragen, nicht geprüft)</span></p>` : ''}`
    : `${u.md ? mdHintergrund(String(u.md).replace(/^\s*# .*\n/, '')) : '<p class="leise">Anleitung folgt.</p>'}${u.demo_link ? `<p><a href="${esc(u.demo_link)}" target="_blank" rel="noopener">Demonstration ansehen</a> <span class="leise klein">(${esc(u.demo_link_quelle || 'externe Seite')}${/^\d{4}-\d{2}-\d{2}/.test(String(u.demo_link_geprueft || '')) ? '; geprüft am ' + esc(datumDE(String(u.demo_link_geprueft).slice(0, 10))) : ''})</span></p>` : ''}`}
  ${trEinheit() ? `<p class="hinweis klein">Training läuft – <a href="#/training/${trEinheit().fuehrung ? 'fuehrung' : 'einheit'}">zurück zum aktuellen Satz</a> (Eingaben und Timer bleiben erhalten).</p>` : ''}
  ${uebungVerlaufHtml(id)}`;
}
/* Bibliothek: Suche + Filter (Muskelgruppe, Bewegungsmuster, Ausstattung, einseitig). Einseitig = Feld `einseitig` oder am Namen erkennbar. */
const MUSTER_NAME = { horizontal_druecken: 'Drücken nach vorn', vertikal_druecken: 'Drücken über Kopf', horizontal_ziehen: 'Rudern', vertikal_ziehen: 'Ziehen von oben', kniebeuge: 'Kniebeuge', ausfallschritt: 'Ausfallschritt', hueftbeuge: 'Hüftstreckung', isolation: 'Isolation', rumpf: 'Rumpf' };
/* Einseitig: Feld `einseitig` der Übung, sonst Name der Übung oder der GEWÄHLTEN Variante.
   Nicht mehr aus Alias-Namen – dort stehen oft einseitige Varianten (z. B. „Single-Leg Glute Bridge“), die nicht für die Grundform gelten (2.28). */
const EINSEITIG_RE = /einarmig|einbeinig|einseitig|ausfallschritt|step-up|pistol|seitstütz|kickback|konzentrationscurl|split squat|single[- ]leg|single[- ]arm/i;
const istEinseitig = (u, variante) => u.einseitig === true || (u.einseitig !== false && EINSEITIG_RE.test(String(u.name || ''))) || (!!variante && EINSEITIG_RE.test(String(variante)));
let trBib = { q: '', gruppe: '', muster: '', ger: '', seite: '' };
// Geräte lesbar (Zuordnung GERAET_LESBAR oben bei den Ersatzvorschlägen): Alternativen mit „oder“
function geraetText(u) { const g = arr(u.geraet); const mitRack = g.includes('rack') && g.includes('langhantel');
  return g.filter(x => !(x === 'rack' && mitRack)).map(x => x === 'langhantel' && mitRack ? 'Langhantel mit Rack' : (GERAET_LESBAR[x] || x)).join(' oder '); }
function trBibListe() {
  const q = suchNorm(trBib.q).trim(); const ger = arr((trDaten().einrichtung || {}).geraete);
  const l = alleUebungen().filter(u => (!q || suchNorm(u.name + ' ' + arr(u.alias).join(' ')).includes(q)) && (!trBib.gruppe || uebGruppen(u).includes(trBib.gruppe)) && (!trBib.muster || u.bewegungsmuster === trBib.muster)
    && (trBib.ger !== 'meine' || u.quelle === 'eigen' || (ger.length && uebVerfuegbar(u, ger))) && (!trBib.seite || (trBib.seite === 'ein') === istEinseitig(u)));
  return `<p class="leise klein">${l.length} von ${alleUebungen().length} Übungen</p>${l.length ? `<ul class="eintraege">${l.slice(0, 80).map(u => `<li><span><b><a href="#/training/uebung/${esc(u.id)}">${esc(u.name)}</a></b>${u.quelle === 'eigen' ? ' <span class="chip">eigene</span>' : ''}${istTechnik(u) ? ' <span class="chip">Technik</span>' : ''}${istEinseitig(u) ? ' <span class="chip">einseitig</span>' : ''}<br><span class="leise klein">${esc([MUSTER_NAME[u.bewegungsmuster] || '', arr(u.muskeln_haupt).map(m => MUSKEL_NAME[m] || m).join(', '), geraetText(u), arr(u.voraussetzung).length ? 'braucht ' + arr(u.voraussetzung).map(vorausName).join(', ') : ''].filter(Boolean).join(' · '))}</span></span><span>${anleitungsKnopf('tr', u.id, '', true)}</span></li>`).join('')}</ul>` : '<p class="leise">Keine Übung passt zu diesen Filtern.</p>'}`;
}
function trUebungenHtml() {
  const sel = (k, titel, opts) => `<label class="feld"><span>${titel}</span><select data-tr-bib="${k}">${opts.map(([v, t]) => `<option value="${v}" ${trBib[k] === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`;
  return `<p class="klein"><a class="knopf still klein" href="#/training">${ico('zurueck', 'klein')} Training</a></p><h1>Übungen</h1>
  <div class="karte"><label class="feld"><span>Suchen</span><input data-tr-bib="q" value="${esc(trBib.q)}" placeholder="z. B. Rudern, Curl, Wade" autocomplete="off"></label>
    <div class="zeile">${sel('gruppe', 'Muskelgruppe', [['', 'alle'], ...MUSKEL_GRUPPEN.map(([k, n]) => [k, n])])}${sel('muster', 'Bewegung', [['', 'alle'], ...Object.entries(MUSTER_NAME)])}${sel('ger', 'Ausstattung', [['', 'alle'], ['meine', 'nur mit meiner Ausstattung']])}${sel('seite', 'Seiten', [['', 'alle'], ['ein', 'einseitig'], ['beid', 'beidseitig']])}</div></div>
  <div id="tr-bib-liste">${trBibListe()}</div>
  <form id="tr-ueb-neu" class="karte"><h3 style="margin-top:0">Eigene Übung oder Variante anlegen</h3>
    <p class="leise klein">Zum Beispiel „Preacher Curl einarmig, Maschine 2“. Eine eigene Variante wird getrennt protokolliert – Gewichte werden nie mit der Basisübung vermischt.</p><div class="zeile">
    <label class="feld" style="flex:2 1 180px"><span>Name</span><input name="name" required></label>
    <label class="feld"><span>Basiert auf (optional)</span><select name="basis"><option value="">–</option>${(K.uebungen || []).map(u => `<option value="${esc(u.id)}">${esc(u.name)}</option>`).join('')}</select></label>
    <label class="feld"><span>Gerät</span><input name="geraet" placeholder="z. B. Kurzhantel"></label>
    <label class="feld"><span>kleinster Gewichtsschritt (kg)</span><input name="schritt_kg" type="number" step="0.25" min="0" inputmode="decimal" style="width:6em"></label></div>
    <div class="zeile"><label class="feld"><span>Bewegung</span><select name="muster"><option value="">–</option>${Object.entries(MUSTER_NAME).map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select></label>
      <label class="feld"><span>Gewicht gilt</span><select name="gewicht_bezug"><option value="">wie Gerät anzeigt</option><option value="je_seite">je Hantel / je Seite</option><option value="gesamt">gesamt</option></select></label></div>
    <fieldset><legend>Hauptmuskeln</legend><div class="chips-wrap">${Object.entries(MUSKEL_NAME).map(([k, n]) => `<label class="wahl-chip"><input type="checkbox" name="muskeln" value="${k}"> ${n}</label>`).join('')}</div></fieldset>
    <label><input type="checkbox" name="einseitig"> einseitig (links und rechts getrennt erfassen; ein Satz = beide Seiten)</label>
    <label class="feld"><span>Demonstrationslink (optional)</span><input name="link" type="url" placeholder="https://…"></label>
    <label class="feld"><span>Notiz / Ausführungshinweise</span><input name="notiz"></label>
    <button class="haupt klein" type="submit">Speichern</button></form>`;
}
function trGewichtHtml() {
  const l = [...trDaten().koerpergewicht].sort((a, b) => b.datum.localeCompare(a.datum));
  return `<p class="klein"><a class="knopf still klein" href="#/training">${ico('zurueck', 'klein')} Training</a></p><h1>Körpergewicht</h1>
  <form id="tr-kg" class="zeile"><label class="feld"><span>Datum</span><input type="date" name="datum" value="${esc(heute())}"></label><label class="feld"><span>kg</span><input type="number" name="kg" step="0.1" min="20" max="300" inputmode="decimal" required style="width:6em"></label><button class="haupt" type="submit">Eintragen</button></form>
  ${l.length ? `<ul class="eintraege">${l.map(x => `<li><span>${esc(datumDE(x.datum))}</span><span><b>${esc(zahlDE(x.kg, 1))} kg</b> <button class="still klein" data-a="tr-kg-weg" data-v="${esc(x.datum)}">löschen</button></span></li>`).join('')}</ul>` : ''}
  <p class="leise klein">Einzelne Messungen schwanken (Wasser, Mahlzeiten, Tageszeit). Aussagekräftig ist der Verlauf über Wochen, am besten unter gleichen Bedingungen gemessen. Die Ziele im Ernährungsteil ändern sich dadurch nicht automatisch.</p>`;
}

/* Aufwärmsatz-Vorschlag nach der persönlichen Regel (Prozent vom letzten Arbeitsgewicht bzw. Referenz), auf 2,5 kg gerundet */
function aufwaermVorschlag(u, l, si, feld) {
  const sch = arr(u.aufwaerm_schema); const idx = u.saetze.filter((x, xi) => x.art === 'aufwaerm' && xi <= si).length - 1; const w = sch[idx]; if (!w) return '';
  if (feld === 'wdh') return String(w.wdh);
  const basis = l && l.saetze.length ? Math.max(...l.saetze.map(s => Number(s.kg) || 0)) : Number(u.referenz_kg) || 0; if (!basis) return '';
  return String(Math.round(basis * w.pct / 100 / 2.5) * 2.5);
}
/* Wert des passenden Arbeitssatzes der letzten Einheit (für „Vorher“ und als Vorschlag im leeren Feld) */
function trVorher(u, l, si, feld) {
  if (!l || !u.saetze[si] || u.saetze[si].art !== 'arbeit') return '';
  const idx = u.saetze.filter((x, xi) => x.art === 'arbeit' && xi <= si).length - 1; const vs = l.saetze[idx];
  return vs && vs[feld] !== '' && vs[feld] != null ? String(vs[feld]) : '';
}

/* ---------- Ereignisse ---------- */
function trEinheit() { const t = trDaten(); return t.einheiten.find(e => e.id === t.aktiv); }
function trSpeichernStill(fn) { fn(D); speichern(); }   // Eingaben in der Einheit ohne Neuzeichnen (Fokus bleibt)
function trNeueSaetze(x) { const s = []; const n = x.saetze_offen && !(Number(x.saetze) > 0) ? 0 : (Number(x.saetze) || 3); for (let i = 0; i < (Number(x.aufwaerm) || 0); i++) s.push({ art: 'aufwaerm', kg: '', wdh: '', rir: '', erledigt: false }); const opt = Math.min(Math.max(0, Number(x.saetze_optional) || 0), Math.max(0, n - 1)); for (let i = 0; i < n; i++) s.push(Object.assign({ art: 'arbeit', kg: '', wdh: '', rir: '', erledigt: false }, i >= n - opt ? { optional: true } : {})); return s; }
const ROUTINE_FELDER = ['messung', 'sek_von', 'sek_bis', 'wdh_von', 'wdh_bis', 'pause_s', 'je_seite', 'referenz_kg', 'ziel_rir', 'variante', 'aufwaerm_schema', 'schritt_kg', 'saetze_offen', 'gewicht_hinweis', 'start_kg', 'optional', 'seiten_pause_s', 'seite_start', 'nur_lang', 'saetze_optional',
  // 2.47 Trainingsblock
  'schema', 'wdh_top_von', 'wdh_top_bis', 'einzelsatz_versagen', 'dropsatz', 'letzter_versagen', 'wechsel', 'wechsel_opt', 'neu_diese_woche', 'block_nr', 'block_art', 'block_pct', 'block_start',
  // 2.48
  'wechsel_aktiv', 'aufwaerm_kurz'];
// Die Einheit bekommt eine Kopie der Routine – spätere Planänderungen verändern gespeicherte Trainings nicht
function trEinheitAnlegen(d, r, plan, pe, gefuehrt) {
  trDaten(); const id = uid('tre');
  const e = { id, routine: r ? r.id : null, plan, plan_eintrag: plan ? pe : null, name: r ? r.name : 'Freie Einheit', start: new Date().toISOString(), ende: null, notiz: '',
    uebungen: (r ? r.uebungen : []).map(x => Object.assign({ uebung: x.uebung }, Object.fromEntries(ROUTINE_FELDER.filter(k => x[k] != null && x[k] !== '').map(k => [k, JSON.parse(JSON.stringify(x[k]))])), x.notiz ? { plan_notiz: x.notiz } : {}, { saetze: trNeueSaetze(x), notiz: '', beschwerde: false })),
    fuehrung: gefuehrt ? { ui: 0, si: 0, phase: 'satz' } : undefined };
  d.training.einheiten.push(e);
  // 2.47: Planlast der Blockwoche als Soll, Top-Satz/Back-off/Versagen markieren
  if (typeof blEinheitNachbereiten === 'function') blEinheitNachbereiten(e, plan);
  d.training.aktiv = id; return id;
}
function naechsterSatzText(e, ui, si) {
  const u = e.uebungen[ui]; const rest = u.saetze.findIndex((s, i) => i > si && !s.erledigt);
  if (rest >= 0) { const s = u.saetze[rest]; return `${s.art === 'aufwaerm' ? 'Aufwärmsatz' : 'Satz W' + u.saetze.filter((x, xi) => x.art === 'arbeit' && xi <= rest).length} · ${ueb(u.uebung).name}`; }
  const n = e.uebungen.slice(ui + 1).find(x => x.saetze.some(s => !s.erledigt)); return n ? ueb(n.uebung).name : 'Einheit beenden';
}
function planKopie(d, p) {
  const map = {}; const t = d.training;
  const neu = { id: uid('plan'), name: p.name.replace(/ – historische Vorlage$/, '') + ' (meine Variante)', art: 'eigen', aktiv: false, erstellt: heute(), kopie_von: p.id, einheiten: p.einheiten.map(pe => { const r = t.routinen.find(x => x.id === pe.routine); if (!r) return null; const nr = JSON.parse(JSON.stringify(r)); nr.id = uid('rou'); delete nr.historisch; nr.name = r.name; t.routinen.push(nr); map[r.id] = nr.id; return Object.assign({ routine: nr.id, tag: pe.tag || '' }, pe.uhrzeit ? { uhrzeit: pe.uhrzeit } : {}); }).filter(Boolean) };
  t.plaene.push(neu); return neu;
}
document.addEventListener('click', ev => {
  const b = ev.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a, v = b.dataset.v; if (!a.startsWith('tr-')) return;
  const ui = Number(b.dataset.u), si = Number(b.dataset.s);
  switch (a) {
    case 'tr-wahl-gruppe': trWahl.gruppe = v; { const el = $('#tr-wahl-liste'); const z = (b.closest('.tr-wahl').querySelector('[data-tr-wahl-q]') || {}).dataset.trWahlQ; if (el) el.innerHTML = uebungsWahlListe(z); b.parentElement.querySelectorAll('.filterchip').forEach(c => c.setAttribute('aria-pressed', String(c.dataset.v === v))); } break;
    case 'tr-wahl': { const u = ueb(v); const x = neuerEintrag(v);
      trWahl.offen = b.dataset.ziel;
      if (b.dataset.ziel === 'routine') { const rid = location.hash.split('/')[3]; aendere(`${u.name} hinzugefügt`, d => { d.training.routinen.find(r => r.id === rid).uebungen.push(x); }); }
      else aendere(`${u.name} hinzugefügt`, d => { trEinheit().uebungen.push(Object.assign({ uebung: v, wdh_von: x.wdh_von, wdh_bis: x.wdh_bis, pause_s: x.pause_s }, x.messung ? { messung: x.messung, sek_von: x.sek_von, sek_bis: x.sek_bis } : {}, x.je_seite ? { je_seite: true } : {}, { saetze: trNeueSaetze(x), notiz: '', beschwerde: false })); });
      break; }
    case 'tr-beispiele': { const vorhanden = new Set(trDaten().routinen.map(r => r.name)); const neu = BEISPIEL_ROUTINEN.filter(([n, l]) => !vorhanden.has(n) && l.every(id => (K.uebungen || []).some(u => u.id === id)));
      if (!neu.length) { toast('Beispielroutinen sind schon da'); return; }
      aendere(`${neu.length} Beispielroutinen übernommen – bitte an dich anpassen`, d => { neu.forEach(([n, l]) => d.training.routinen.push({ id: uid('rou'), name: n, beispiel: true, uebungen: l.map(id => ({ uebung: id, aufwaerm: id === 'ueb-plank' ? 0 : 1, saetze: 3, wdh_von: id === 'ueb-plank' ? null : 8, wdh_bis: id === 'ueb-plank' ? null : 12, pause_s: 120 })) })); }); break; }
    case 'tr-routine-neu': { const id = uid('rou'); aendere(null, d => { trDaten(); d.training.routinen.push({ id, name: 'Neue Routine', uebungen: [] }); }, { neuZeichnen: false }); location.hash = '#/training/routine/' + id; break; }
    case 'tr-routine-weg': { const r = trDaten().routinen.find(x => x.id === v); if (!r || !bestaetigt(`Routine „${r.name}“ löschen? Bisherige Einheiten bleiben erhalten.`)) return; aendere('Routine gelöscht', d => { d.training.routinen = d.training.routinen.filter(x => x.id !== v); }, { neuZeichnen: false }); location.hash = '#/training'; break; }
    case 'tr-r-add': { const sel = $('#tr-r-neu'); if (!sel || !sel.value) { toast('Bitte eine Übung wählen'); return; }
      aendere(null, d => { d.training.routinen.find(x => x.id === v).uebungen.push(neuerEintrag(sel.value)); }); break; }
    case 'tr-r-weg': { const rid = location.hash.split('/')[3]; aendere(null, d => { d.training.routinen.find(x => x.id === rid).uebungen.splice(Number(v), 1); }); break; }
    case 'tr-r-hoch': { const rid = location.hash.split('/')[3]; const i = Number(v); aendere(null, d => { const l = d.training.routinen.find(x => x.id === rid).uebungen; [l[i - 1], l[i]] = [l[i], l[i - 1]]; }); break; }
    case 'tr-start': { if (trDaten().aktiv) { toast('Es läuft schon eine Einheit'); return; } const plan = b.dataset.plan || null; const pe = b.dataset.pe != null ? Number(b.dataset.pe) : null;
      // Mit Routine: zuerst die kurze Vorschau, dann geführt starten. Freie Einheit ohne Routine: Tabellenansicht.
      if (v) { trStartWahl = { rid: v, plan, pe }; location.hash = '#/training/start/' + encodeURIComponent(v); break; }
      aendere(null, d => { trEinheitAnlegen(d, null, null, null, false); }, { neuZeichnen: false }); location.hash = '#/training/einheit'; break; }
    case 'tr-start-tabelle': case 'tr-f-start': { if (trDaten().aktiv) { toast('Es läuft schon eine Einheit'); return; } const r = trDaten().routinen.find(x => x.id === v); if (!r) return;
      if (routineProbleme(r).length) { location.hash = '#/training/start/' + encodeURIComponent(v); route(); return; } const w = trStartWahl && trStartWahl.rid === v ? trStartWahl : { plan: null, pe: null };
      aendere(null, d => { trEinheitAnlegen(d, r, w.plan, w.pe, a === 'tr-f-start'); }, { neuZeichnen: false }); trStartWahl = null;
      location.hash = a === 'tr-f-start' ? '#/training/fuehrung' : '#/training/einheit'; break; }
    case 'tr-hinweis-ok': aendere(null, d => { delete d.training.hinweis_seitenlogik; }); break;
    case 'tr-vz-zeit': trVZeit = v; route(); break;
    case 'tr-vz-var': trVVar[b.dataset.u] = v; route(); break;
    case 'tr-tausch': { if (!v) return; aendere(`Ersetzt durch ${ueb(v).name} – Gewichte nicht übernommen`, d => { trTausche(d, ui, v); }); break; }
    case 'tr-satz-ok': { const e = trEinheit(); const u = e.uebungen[ui]; const s = u.saetze[si]; const fertig = !s.erledigt;
      if (fertig && u.je_seite && s.art === 'arbeit') { const zeit = istZeit(u); const k = zeit ? 'sek' : 'wdh'; const sd = s.seiten && s.seiten.l ? JSON.parse(JSON.stringify(s.seiten)) : seitenLeer();
        const l0 = letzteLeistung(u.uebung, e.id, u.variante); const vsx = l0 && l0.saetze[u.saetze.filter((x, xi) => x.art === 'arbeit' && xi <= si).length - 1];
        const da = ['l', 'r'].filter(x => seitWert(sd[x][k]));
        if (!da.length) { // beide leer: Werte vom letzten Mal (wie bei beidseitigen Übungen), sonst nachfragen
          const vor = x => vsx && vsx.seiten && vsx.seiten[x] && seitWert(vsx.seiten[x][k]) ? vsx.seiten[x] : vsx && seitWert(vsx[k]) ? { kg: vsx.kg, [k]: vsx[k] } : null;
          if (!vor('l') || !vor('r')) { toast(`Bitte zuerst ${zeit ? 'die Sekunden' : 'die Wiederholungen'} je Seite eintragen`); return; }
          ['l', 'r'].forEach(x => { sd[x].kg = vor(x).kg ?? ''; sd[x][k] = Number(vor(x)[k]); }); }
        else if (da.length === 1) { const x = da[0];
          if (!bestaetigt(`Nur ${SEITE_NAME[x]} eingetragen. Satz als „nur ${SEITE_NAME[x]}“ speichern?\nEr zählt dann als halber Satz und nicht für Vorschläge. Für gleiche Werte auf beiden Seiten vorher „= wie ${SEITE_K[x]}“ tippen.`, { jaText: `Nur ${SEITE_NAME[x]} speichern` })) return; }
        ['l', 'r'].forEach(x => { if (seitWert(sd[x][k]) && !seitWert(sd[x].kg)) { const vk = trVorher(u, l0, si, 'kg'); if (vk !== '') sd[x].kg = Number(vk); } });
        const probe = { seiten: sd }; const sf = satzFehlerText(probe); if (sf) { toast('Satz nicht abgeschlossen – ' + sf); return; }
        aendere(null, () => { const s2 = trEinheit().uebungen[ui].saetze[si]; s2.seiten = sd; seitenZusammen(s2, zeit); s2.erledigt = true; s2.zeit = new Date().toISOString(); });
        const einst = trDaten().einstellungen;
        if (pauseAn(u) && einst.auto_pause !== false) { timer = timer.filter(t0 => t0.art !== 'pause'); timer.push({ id: uid('t'), art: 'pause', einheit: trEinheit().id, satz: ui + '-' + si, name: 'Pause ' + ueb(u.uebung).name, naechstes: naechsterSatzText(trEinheit(), ui, si), ton: einst.ton !== false, ende: Date.now() + pauseFuer(u, si).sek * 1000 }); timerSpeichern(); zeichneTimer(); }
        break; }
      if (fertig) { const sf = satzFehlerText(s); if (sf) { toast('Satz nicht abgeschlossen – ' + sf); return; } }
      if (fertig && s.art === 'arbeit' && istZeit(u) && (s.sek === '' || s.sek == null)) { const vs0 = trVorher(u, letzteLeistung(u.uebung, e.id, u.variante), si, 'sek'); if (vs0 === '') { toast('Bitte zuerst die gehaltenen Sekunden eintragen'); return; } s.sek = Number(vs0); }
      else if (fertig && s.art === 'arbeit' && !istZeit(u) && (s.wdh === '' || s.wdh == null)) { const l0 = letzteLeistung(u.uebung, e.id, u.variante); const vw = trVorher(u, l0, si, 'wdh'); if (vw === '') { toast('Bitte zuerst die Wiederholungen eintragen'); return; } s.wdh = Number(vw); if (s.kg === '' || s.kg == null) { const vk = trVorher(u, l0, si, 'kg'); if (vk !== '') s.kg = Number(vk); } }
      aendere(null, d => { const s2 = trEinheit().uebungen[ui].saetze[si]; s2.erledigt = fertig; s2.zeit = fertig ? new Date().toISOString() : null; });
      // Pause nur nach Arbeitssätzen und nur, wenn eingeschaltet; spätere Sätze werden nie automatisch abgeschlossen
      const einst = trDaten().einstellungen;
      if (fertig && s.art === 'arbeit' && pauseAn(u) && einst.auto_pause !== false) { const p0 = pauseFuer(u, si), pl = pausePlus(u, s); timer = timer.filter(t0 => t0.art !== 'pause'); timer.push(Object.assign({ id: uid('t'), art: 'pause', einheit: trEinheit().id, satz: ui + '-' + si, name: 'Pause ' + ueb(u.uebung).name, naechstes: naechsterSatzText(trEinheit(), ui, si), ton: einst.ton !== false, ende: Date.now() + (p0.sek + (pl ? pl.s : 0)) * 1000 }, pl ? { plus: pl.s, plus_grund: pl.grund } : {})); timerSpeichern(); zeichneTimer(); if (pl) toast(`Pause +${pl.s} s, weil ${pl.grund}`); }
      break; }
    case 'tr-vorschlag-entwurf': { const vs = vorschlagsOptionen(trDaten().einrichtung || {}).ok[Number(v)]; if (!vs) return;
      trPlanEntwurf = { name: vs.name + ' – Vorschlag', key: vs.key, hinweise: vs.hinweise.slice(), einheiten: vs.einheiten.map(e => ({ name: e.name, tag: e.tag, uebungen: JSON.parse(JSON.stringify(e.uebungen)) })) };
      route(); setTimeout(() => { const el = $('#tr-entwurf'); if (el) el.scrollIntoView({ block: 'start' }); }, 30); break; }
    case 'tr-te-weg': { if (!trPlanEntwurf) return; const [ei, ui] = String(v).split(':').map(Number); const e = trPlanEntwurf.einheiten[ei]; if (e) e.uebungen.splice(ui, 1); if (e && e.uebungen.length && !e.uebungen.some(x => x.aufwaerm)) e.uebungen[0].aufwaerm = 2; entwurfNeuZeichnen(); break; }
    case 'tr-te-einheit-weg': { if (!trPlanEntwurf) return; const e = trPlanEntwurf.einheiten[Number(v)]; if (e && e.uebungen.length && !bestaetigt(`Einheit „${e.name}“ aus dem Entwurf entfernen?`)) return; trPlanEntwurf.einheiten.splice(Number(v), 1); entwurfNeuZeichnen(); break; }
    case 'tr-te-verwerfen': if (trPlanEntwurf && !bestaetigt('Entwurf verwerfen? Gespeichert war noch nichts.')) return; trPlanEntwurf = null; route(); break;
    case 'tr-te-anlegen': { const ew = trPlanEntwurf; if (!ew) return; const p0 = entwurfPruefen(ew); if (p0.length) { toast(p0[0]); return; }
      if (!bestaetigt(`Plan „${ew.name}“ mit ${ew.einheiten.length} Einheit${ew.einheiten.length === 1 ? '' : 'en'} als neuen, inaktiven Plan anlegen? Bestehende Pläne und Routinen bleiben unverändert.`)) return; let pid;
      const sauber = x => { const y = JSON.parse(JSON.stringify(x)); Object.keys(y).forEach(k => { if (k[0] === '_') delete y[k]; }); if (y.messung !== 'zeit') { delete y.sek_von; delete y.sek_bis; if (y.messung === 'wdh') delete y.messung; } else { y.wdh_von = null; y.wdh_bis = null; } return y; };
      aendere('Plan angelegt (inaktiv) – unten aktivierbar', d => { trDaten(); const ids = ew.einheiten.map(e => { const id = uid('rou'); d.training.routinen.push({ id, name: e.name, uebungen: e.uebungen.map(sauber) }); return id; }); pid = uid('plan'); d.training.plaene.push({ id: pid, name: ew.name, art: 'eigen', hinweis: 'aus Planvorschlag erstellt ' + heute(), aktiv: false, erstellt: heute(), einheiten: ids.map((r, i) => ({ routine: r, tag: ew.einheiten[i].tag || '' })) }); }, { neuZeichnen: false });
      trPlanEntwurf = null; location.hash = '#/training/plan/' + pid; break; }
    case 'tr-cardio-weg': aendere('Eintrag gelöscht', d => { d.training.cardio = arr(d.training.cardio).filter(x => x.id !== v); }); break;
    case 'tr-zeit-plan': { const m = Number(($('#tr-zeit-min') || {}).value); if (!(m > 0)) { toast('Bitte verfügbare Minuten eintragen'); return; } trZeitMin = m; trZeitVorschlag = zeitKuerzen(trEinheit(), m); const el = $('#tr-zeit-vorschau'); if (el) el.innerHTML = trZeitVorschauHtml(trEinheit()); break; }
    case 'tr-zeit-ab': trZeitVorschlag = null; route(); break;
    case 'tr-zeit-ok': { const v = trZeitVorschlag; if (!v) return; trZeitVorschlag = null;
      aendere('Einheit für heute gekürzt – Plan bleibt unverändert', d => { trEinheit().uebungen.forEach((u, i) => { const p = v.plan[i]; if (p.ganz) { u.saetze = u.saetze.filter(s => s.erledigt); u.heute_ausgelassen = 'Zeit'; return; } for (let k = 0; k < p.weg; k++) { const idx = u.saetze.map((s, j) => (!s.erledigt && s.art === 'arbeit') ? j : -1).filter(j => j >= 0).pop(); if (idx != null) u.saetze.splice(idx, 1); } if (p.weg) u.gekuerzt = p.weg; }); }); break; }
    case 'tr-v-ok': { const e = trEinheit(); const u = e.uebungen[ui]; const vs = progressionsVorschlag(u, e.id);
      aendere(vs.kg != null ? `Vorschlag übernommen: ${kgText(vs.kg)} für die offenen Arbeitssätze dieser Einheit` : 'Vorschlag übernommen', d => { const u2 = trEinheit().uebungen[ui]; if (vs.kg != null) u2.saetze.forEach(s => { if (s.art === 'arbeit' && !s.erledigt) s.kg = vs.kg; }); if (vs.pause_s) u2.pause_s = vs.pause_s; u2.vorschlag = { art: vs.art, entscheidung: 'uebernommen', kg: vs.kg ?? null, zeit: new Date().toISOString() }; }); break; }
    case 'tr-v-nein': case 'tr-v-selbst': { const e = trEinheit(); const vs = progressionsVorschlag(e.uebungen[ui], e.id); aendere(null, d => { trEinheit().uebungen[ui].vorschlag = { art: vs.art, entscheidung: a === 'tr-v-nein' ? 'beibehalten' : 'selbst', zeit: new Date().toISOString() }; }); break; }
    case 'tr-pause-start': { const e = trEinheit(); const u = e.uebungen[ui]; const einst = trDaten().einstellungen; timer = timer.filter(t0 => t0.art !== 'pause'); timer.push({ id: uid('t'), art: 'pause', einheit: e.id, name: 'Pause', naechstes: naechsterSatzText(e, ui, -1), ton: einst.ton !== false, ende: Date.now() + pauseFuer(u, u.saetze.findIndex(s => s.art === 'arbeit')).sek * 1000 }); timerSpeichern(); zeichneTimer(); break; }
    case 'tr-r-runter': { const rid = location.hash.split('/')[3]; const i = Number(v); aendere(null, d => { const l = d.training.routinen.find(x => x.id === rid).uebungen; [l[i + 1], l[i]] = [l[i], l[i + 1]]; }); break; }
    case 'tr-plan-neu': { const id = uid('plan'); aendere(null, d => { trDaten(); d.training.plaene.push({ id, name: 'Neuer Plan', art: 'eigen', aktiv: !d.training.plaene.some(p => p.aktiv), erstellt: heute(), einheiten: [] }); }, { neuZeichnen: false }); location.hash = '#/training/plan/' + id; break; }
    case 'tr-plan-aktiv': aendere('Plan aktiv', d => { d.training.plaene.forEach(p => { p.aktiv = p.id === v; }); }); break;
    case 'tr-plan-kopie': { const p = trDaten().plaene.find(x => x.id === v); if (!p) return; let neu; aendere('Kopie angelegt – das Original bleibt unverändert', d => { neu = planKopie(d, p); }, { neuZeichnen: false }); if (neu) location.hash = '#/training/plan/' + neu.id; break; }
    case 'tr-plan-inaktiv': aendere('Plan deaktiviert – er bleibt gespeichert', d => { d.training.plaene.forEach(p => { if (p.id === v) p.aktiv = false; }); }); break;
    case 'tr-import-text': { const tx = ($('#tr-import-text') || {}).value || ''; (async () => { try { trImportCode = ''; trImportObj = await planCodeLesen(tx); trainingsplanImport(trImportObj); } catch (err) { trImportObj = null; toast('Nicht lesbar: ' + err.message); } route(); })(); break; }
    case 'tr-code-einfuegen': (async () => { let tx = ''; try { tx = await navigator.clipboard.readText(); } catch (err) { toast('Kein Zugriff auf die Zwischenablage – Code bitte unten von Hand einfügen'); const d = $('#tr-import details'); if (d) d.open = true; return; }
      try { trImportCode = ''; trImportObj = await planCodeLesen(tx); trainingsplanImport(trImportObj); } catch (err) { trImportObj = null; toast(err.teil ? planTeilText(err) : 'In der Zwischenablage ist kein gültiger Plan-Code'); } route(); })(); break;
    case 'tr-code-kopieren': (async () => { try { await navigator.clipboard.writeText(PLANCODE_PREFIX + trImportCode); toast('Plan-Code kopiert – jetzt Fitomat vom Home-Bildschirm öffnen'); } catch (err) { toast('Kopieren nicht möglich'); } })(); break;
    case 'tr-import-ab': trImportObj = null; trImportCode = ''; route(); break;
    case 'tr-import-ok': { const obj = trImportObj; if (!obj) return; let plan; try { plan = trainingsplanImport(obj); } catch (err) { toast(err.message); return; } trImportObj = null; trImportCode = ''; zwischenstand('vor Plan-Import');
      aendere(plan.doppelt ? 'Ergänzungen übernommen' : `„${obj.plan.name}“ importiert – Rückgängig möglich`, plan.anwenden, { neuZeichnen: false });
      const p = trDaten().plaene.find(x => x.import_id === obj.import_id); location.hash = p ? '#/training/plan/' + p.id : '#/training/plaene'; route(); break; }
    case 'tr-plan-qr': { const p = trDaten().plaene.find(x => x.id === v); if (!p) return; (async () => { try { const code = await planCodeErzeugen(planAlsUebergabe(p)); const teile = planCodeTeile(code);
      const svgs = teile.map(c => { const url = location.origin + location.pathname + '#/plan-import/' + c; const q = qrErzeugen(url, 'L'); const pr = qrPruefen(q, 'L'); if (!pr.syndromOk || pr.text !== url) throw new Error('Gegenprobe fehlgeschlagen'); return qrSvg(q); });
      trQrAnzeige = { id: p.id, svg: svgs[0], html: svgs.length > 1 ? svgs.map((s, i) => `<p class="klein" style="margin:12px 0 0"><b>Teil ${i + 1} von ${svgs.length}</b></p><div class="qr-gross">${s}</div>`).join('') : '', code }; route(); setTimeout(() => { const k = $('#tr-qr'); if (k) k.scrollIntoView({ block: 'start' }); }, 100); } catch (err) { toast('QR-Code nicht möglich: ' + err.message); } })(); break; }
    case 'tr-qr-zu': trQrAnzeige = null; route(); break;
    case 'tr-qr-kopieren': (async () => { try { await navigator.clipboard.writeText(PLANCODE_PREFIX + trQrAnzeige.code); toast('Plan-Code kopiert'); } catch (err) { toast('Kopieren nicht möglich'); } })(); break;
    case 'tr-plan-archiv': aendere('Plan archiviert – unter „Archivierte Pläne“', d => { const p = d.training.plaene.find(x => x.id === v); if (p) { p.archiviert = true; p.aktiv = false; } }); break;
    case 'tr-plan-zurueck': aendere('Plan wieder in „Meine Pläne“', d => { const p = d.training.plaene.find(x => x.id === v); if (p) delete p.archiviert; }); break;
    case 'tr-plan-weg': { const p = trDaten().plaene.find(x => x.id === v); if (!p) return; aendere('Plan gelöscht – Routinen und Trainings bleiben; Rückgängig möglich', d => { d.training.plaene = d.training.plaene.filter(x => x.id !== v); }, { neuZeichnen: false }); location.hash = '#/training'; break; }
    case 'tr-pe-hoch': { const pid = location.hash.split('/')[3]; const i = Number(v); aendere(null, d => { const l = d.training.plaene.find(x => x.id === pid).einheiten; [l[i - 1], l[i]] = [l[i], l[i - 1]]; }); break; }
    case 'tr-pe-weg': { const pid = location.hash.split('/')[3]; aendere(null, d => { d.training.plaene.find(x => x.id === pid).einheiten.splice(Number(v), 1); }); break; }
    case 'tr-pe-add': { const sel = $('#tr-pe-neu'); if (!sel || !sel.value) { toast('Bitte eine Routine wählen'); return; } aendere(null, d => { d.training.plaene.find(x => x.id === v).einheiten.push({ routine: sel.value, tag: '' }); }); break; }
    case 'tr-pe-neu': { const rid = uid('rou'); aendere(null, d => { d.training.routinen.push({ id: rid, name: 'Neue Einheit', uebungen: [] }); d.training.plaene.find(x => x.id === v).einheiten.push({ routine: rid, tag: '' }); }, { neuZeichnen: false }); location.hash = '#/training/routine/' + rid; break; }
    case 'tr-satz-add': aendere(null, d => { const l = trEinheit().uebungen[ui].saetze; const vor = l[l.length - 1]; l.push({ art: 'arbeit', kg: vor ? vor.kg : '', wdh: '', rir: '', erledigt: false }); }); break;
    case 'tr-satz-weg': { const l0 = trEinheit().uebungen[ui].saetze; const letzt = l0[l0.length - 1]; if (!letzt) return;
      if (letzt.erledigt && !bestaetigt(`Letzten Satz (${satzText(letzt)}) entfernen? Er ist schon bestätigt. Direkt danach rückgängig machbar.`)) return;
      aendere('Satz entfernt', d => { trEinheit().uebungen[ui].saetze.pop(); }); break; }
    case 'tr-seite-gleich': { const u = trEinheit().uebungen[ui]; const [a1, b1] = seitenFolge(u);
      aendere(`Werte ${SEITE_NAME[a1]} für ${SEITE_NAME[b1]} übernommen`, () => { const s = trEinheit().uebungen[ui].saetze[si]; if (!s.seiten || !s.seiten.l) s.seiten = seitenLeer(); s.seiten[b1] = Object.assign({}, s.seiten[a1]); s.seiten.gleich = true; if (s.erledigt) { seitenZusammen(s, istZeit(u)); s.korrigiert = new Date().toISOString(); } }); break; }
    case 'tr-seite-start': aendere(null, d => { const u = trEinheit().uebungen[ui]; u.seite_start = u.seite_start === 'r' ? 'l' : 'r';
      const r = trEinheit().routine && d.training.routinen.find(x => x.id === trEinheit().routine); const x = r && r.uebungen.find(y => y.uebung === u.uebung && (y.variante || '') === (u.variante || '')); if (x) x.seite_start = u.seite_start; }); break;
    case 'tr-seiten-pause': { const e = trEinheit(); const u = e.uebungen[ui]; const sek = Number(u.seiten_pause_s) || 30; const [a1, b1] = seitenFolge(u);
      timer = timer.filter(t0 => t0.art !== 'pause'); timer.push({ id: uid('t'), art: 'pause', einheit: e.id, name: 'Seitenwechsel', naechstes: `${SEITE_NAME[b1]} · ${ueb(u.uebung).name}`, ton: trDaten().einstellungen.ton !== false, ende: Date.now() + sek * 1000 }); timerSpeichern(); zeichneTimer(); toast(`${SEITE_NAME[a1][0].toUpperCase() + SEITE_NAME[a1].slice(1)} fertig – ${sek} s, dann ${SEITE_NAME[b1]}`); break; }
    case 'tr-satz-art': aendere(null, d => { const s = trEinheit().uebungen[ui].saetze[si]; s.art = s.art === 'aufwaerm' ? 'arbeit' : 'aufwaerm'; }); break;
    case 'tr-e-add': { const sel = $('#tr-e-neu'); if (!sel || !sel.value) { toast('Bitte eine Übung wählen'); return; } aendere(null, d => { trEinheit().uebungen.push({ uebung: sel.value, pause_s: 120, saetze: trNeueSaetze({ aufwaerm: 1, saetze: 3 }), notiz: '', beschwerde: false }); }); break; }
    case 'tr-ende': { const e = trEinheit(); const offen = e.uebungen.reduce((s, u) => s + u.saetze.filter(x => !x.erledigt && x.art === 'arbeit').length, 0);
      if (offen && !bestaetigt(`${offen} Arbeitssätze sind nicht als fertig markiert. Trotzdem beenden? (Sie werden nicht gezählt.)`)) return;
      aendere('Einheit gespeichert', d => { trEinheit().ende = new Date().toISOString(); d.training.aktiv = null; }, { neuZeichnen: false }); location.hash = '#/training'; break; }
    case 'tr-verwerfen': if (!bestaetigt('Training verwerfen? Alle Sätze dieser Einheit werden nicht gespeichert (direkt danach rückgängig machbar).')) return; timer = timer.filter(t0 => t0.art !== 'pause'); timerSpeichern(); zeichneTimer(); aendere('Training abgebrochen – nichts gespeichert; Rückgängig möglich', d => { d.training.einheiten = d.training.einheiten.filter(x => x.id !== d.training.aktiv); d.training.aktiv = null; }, { neuZeichnen: false }); location.hash = '#/training'; break;
    case 'tr-kg-weg': aendere('Eintrag gelöscht', d => { d.training.koerpergewicht = d.training.koerpergewicht.filter(x => x.datum !== v); }); break;
  }
});
document.addEventListener('input', ev => {
  const el = ev.target; const d = el.dataset || {};
  if (d.trStufe) { const [i, feld] = d.trStufe.split(':'); trSpeichernStill(() => { const s = trEinheit().uebungen[Number(d.u)].saetze[Number(d.s)]; s.stufen = arr(s.stufen); while (s.stufen.length <= Number(i)) s.stufen.push({ kg: '', wdh: '' }); s.stufen[Number(i)][feld] = el.value === '' ? '' : Number(String(el.value).replace(',', '.')); }); return; }
  if (d.trTeil) { trSpeichernStill(() => { const s = trEinheit().uebungen[Number(d.u)].saetze[Number(d.s)]; s.teil_wdh = el.value === '' ? '' : Number(el.value); }); return; }
  if (d.trBib === 'q') { trBib.q = el.value; const li = $('#tr-bib-liste'); if (li) li.innerHTML = trBibListe(); return; }
  if (d.trWahlQ) { trWahl.q = el.value; const li = $('#tr-wahl-liste'); if (li) li.innerHTML = uebungsWahlListe(d.trWahlQ); return; }
  if (d.trSeite) { const [x, f] = d.trSeite.split(':'); const bad = el.validity && el.validity.badInput;
    trSpeichernStill(() => { const u = trEinheit().uebungen[Number(d.u)]; const s = u.saetze[Number(d.s)]; if (!s.seiten || !s.seiten.l) s.seiten = seitenLeer(); delete s.seiten.gleich;
      s.seiten[x][f] = bad ? NaN : el.value === '' ? '' : (f === 'rir' ? el.value : Number(String(el.value).replace(',', '.')));
      if (s.erledigt) { if (!seitenZusammen(s, istZeit(u))) s.erledigt = false; s.korrigiert = new Date().toISOString(); } });
    if (f !== 'rir') feldFehlerZeigen(el, bad ? 'Bitte eine Zahl eingeben.' : satzFeldFehler(f, el.value)); return; }
  if (d.trSatz) { const bad = el.validity && el.validity.badInput; trSpeichernStill(() => { const s = trEinheit().uebungen[Number(d.u)].saetze[Number(d.s)]; s[d.trSatz] = bad ? NaN : el.value === '' ? '' : (d.trSatz === 'rir' ? el.value : Number(String(el.value).replace(',', '.'))); }); if (d.trSatz !== 'rir') feldFehlerZeigen(el, bad ? 'Bitte eine Zahl eingeben.' : satzFeldFehler(d.trSatz, el.value)); }
  else if (d.trUFeld) trSpeichernStill(() => { trEinheit().uebungen[Number(d.u)][d.trUFeld] = el.value; });
  else if (d.trENotiz) trSpeichernStill(() => { trEinheit().notiz = el.value; });
  else if (d.trRoutineName) trSpeichernStill(() => { trDaten().routinen.find(x => x.id === d.trRoutineName).name = el.value || 'Routine'; });
  else if (d.trRFeld) {
    /* Routine ist gespeichert: nur gültige Werte übernehmen. Ungültige bleiben sichtbar stehen, am Feld steht, was gespeichert bleibt. */
    const rid = location.hash.split('/')[3]; const x = trDaten().routinen.find(r => r.id === rid).uebungen[Number(d.i)]; const k = d.trRFeld;
    const roh = el.validity && el.validity.badInput ? NaN : el.value; const probe = Object.assign({}, x, { [k]: zielZahl(roh) });
    const f = zielFehlerAlle(probe); const li = el.closest('li');
    if (f[k]) { const alt = x[k] == null || x[k] === '' ? 'leer' : zahlDE(x[k], 2); feldFehlerZeigen(el, `${f[k]} Nicht gespeichert – gespeichert bleibt: ${alt}.`); routineHinweisAktualisieren(rid); return; }
    trSpeichernStill(() => { x[k] = zielZahl(roh); if (k === 'saetze' && x.saetze > 0) delete x.saetze_offen; });
    if (li) li.querySelectorAll('input[data-tr-r-feld]').forEach(i2 => feldFehlerZeigen(i2, zielFehlerAlle(x)[i2.dataset.trRFeld] || ''));
    routineHinweisAktualisieren(rid);
  }
  else if (d.trRText) { const rid = location.hash.split('/')[3]; trSpeichernStill(() => { trDaten().routinen.find(r => r.id === rid).uebungen[Number(d.i)][d.trRText] = el.value.trim() || null; }); }
  else if (d.trPlanName) trSpeichernStill(() => { trDaten().plaene.find(x => x.id === d.trPlanName).name = el.value || 'Plan'; });
});
document.addEventListener('change', ev => {
  const el = ev.target; const d = el.dataset || {};
  if (d.trBib && d.trBib !== 'q') { trBib[d.trBib] = el.value; const neu = () => { const li = $('#tr-bib-liste'); if (li) li.innerHTML = trBibListe(); }; if (typeof nachTipp === 'function') nachTipp(neu); else neu(); return; }
  if (d.trMethode) { aendere(null, () => { const s = trEinheit().uebungen[Number(d.u)].saetze[Number(d.s)]; if (el.value) s.methode = el.value; else { delete s.methode; delete s.stufen; delete s.teil_wdh; } }); return; }
  if (d.trRCheck === 'zeit') { const rid = location.hash.split('/')[3]; aendere(null, () => { const x = trDaten().routinen.find(r => r.id === rid).uebungen[Number(d.i)]; x.messung = el.checked ? 'zeit' : 'wdh'; }); return; }
  if (d.trRCheck) { const rid = location.hash.split('/')[3]; trSpeichernStill(() => { trDaten().routinen.find(r => r.id === rid).uebungen[Number(d.i)][d.trRCheck] = el.checked; }); return; }
  if (d.trPeTag != null) { const pid = location.hash.split('/')[3]; trSpeichernStill(() => { trDaten().plaene.find(x => x.id === pid).einheiten[Number(d.trPeTag)].tag = el.value; }); return; }
  if (d.trPeZeit != null) { const pid = location.hash.split('/')[3]; const v = /^\d{2}:\d{2}$/.test(el.value) ? el.value : ''; trSpeichernStill(() => { const pl = trDaten().plaene.find(x => x.id === pid); const pe = pl.einheiten[Number(d.trPeZeit)]; if (v) pe.uhrzeit = v; else delete pe.uhrzeit;
      // 2.47: im Trainingsblock gilt die Uhrzeit je Wochentag für alle Blockwochen
      if (pl.block && pe.tag) { const uz = pl.block.uhrzeiten = Object.assign({}, pl.block.uhrzeiten); if (v) uz[pe.tag] = v; else delete uz[pe.tag]; } }); return; }
  if (d.trEinst) { trSpeichernStill(() => { trDaten().einstellungen[d.trEinst] = el.checked; }); return; }
  if (d.trCheck) { aendere(null, () => { const e = trEinheit(); e.check = Object.assign({}, e.check || {}, { [d.trCheck]: el.value }); }); return; }
  if (d.trUQual != null) { trSpeichernStill(() => { trEinheit().uebungen[Number(d.trUQual)].qualitaet = el.value; }); return; }
  if (d.trUBeschwerde != null) aendere(null, () => { trEinheit().uebungen[Number(d.trUBeschwerde)].beschwerde = el.checked; });
  else if (d.trTausch != null && el.value) aendere('Übung getauscht – Gewichte nicht übernommen', dd => { trTausche(dd, Number(d.trTausch), el.value); }, { undo: true });
});
document.addEventListener('submit', ev => {
  const f = ev.target;
  if (f.id === 'tr-ueb-neu') { ev.preventDefault(); const name = f.name.value.trim(); if (!name) return;
    const basis = f.basis.value ? ueb(f.basis.value) : null; const muskeln = [...f.querySelectorAll('input[name="muskeln"]:checked')].map(x => x.value);
    aendere('Eigene Übung gespeichert – eigener Verlauf, getrennt von der Basisübung', d => { trDaten(); d.training.uebungen.push({ id: uid('uebe'), name, geraet: f.geraet.value.trim() || null, schritt_kg: f.schritt_kg.value === '' ? null : Number(f.schritt_kg.value), link: /^https:\/\//.test(f.link.value) ? f.link.value : null, notiz: f.notiz.value.trim() || null,
      basis: basis ? basis.id : null, bewegungsmuster: f.muster.value || (basis && basis.bewegungsmuster) || null, muskeln_haupt: muskeln.length ? muskeln : basis ? arr(basis.muskeln_haupt) : [], muskeln_neben: muskeln.length ? [] : basis ? arr(basis.muskeln_neben) : [],
      einseitig: !!f.einseitig.checked, gewicht_bezug: f.gewicht_bezug.value || null }); }); }
  if (f.id === 'tr-einr') { ev.preventDefault(); trPlanEntwurf = null; const werte = n => [...f.querySelectorAll(`input[name="${n}"]:checked`)].map(x => x.value);
    aendere('Einrichtung gespeichert', d => { trDaten(); d.training.einrichtung = { ziel: f.ziel.value, erfahrung: f.erfahrung.value, minuten: f.minuten.value === '' ? '' : Number(f.minuten.value), tage: werte('tage'), ort: f.ort.value, geraete: werte('geraete'), schwerpunkte: werte('schwerpunkte'), unerwuenscht: [...f.querySelectorAll('input[name="unerwuenscht"]')].map(o => o.value), cardio: f.cardio.value, cardio_art: f.cardio_art.value.trim(), cardio_min: f.cardio_min.value === '' ? '' : Number(f.cardio_min.value), einschraenkungen: f.einschraenkungen.value.trim(), geaendert: heute() }; }); return; }
  if (f.id === 'tr-cardio') { ev.preventDefault(); const m = Number(f.minuten.value); if (!(m > 0)) return;
    aendere('Cardio eingetragen', d => { trDaten(); (d.training.cardio = d.training.cardio || []).push({ id: uid('car'), datum: f.datum.value || heute(), art: f.art.value.trim().slice(0, 40), minuten: m, intensitaet: f.intensitaet.value }); }); return; }
  if (f.id === 'tr-kg') { ev.preventDefault(); const kg = Number(String(f.kg.value).replace(',', '.')); if (!(kg > 20)) return;
    aendere('Körpergewicht eingetragen', d => { trDaten(); d.training.koerpergewicht = d.training.koerpergewicht.filter(x => x.datum !== f.datum.value); d.training.koerpergewicht.push({ datum: f.datum.value || heute(), kg }); });
    // Auswirkung auf berechnete Ziele nur anzeigen – übernommen wird erst unter „Ziele“
    if (typeof zielAbweichung === 'function') { const ab = zielAbweichung(); if (ab) setTimeout(() => toast(`Mit ${zahlDE(kg, 1)} kg ergäbe die Berechnung ${zahlDE(ab.b.kcal)} statt ${zahlDE(ab.f.kcal)} kcal – unter Ziele prüfen und ggf. übernehmen.`), 1500); } }
});

/* 2.33 Startseite „Heute“: Trainingsteil aus dem aktiven Plan.
   oben = an Trainingstagen (läuft / heute laut Plan / flexibler Plan); unten = Ruhetag mit Mobility oder Hinweis ohne Plan. */
function heuteTrainingInfo() {
  const t = trDaten(); const akt = t.aktiv && t.einheiten.find(e => e.id === t.aktiv);
  const rn = rid => (t.routinen.find(r => r.id === rid) || { name: 'Einheit' }).name;
  const uhr = iso => new Date(iso).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  const mobility = `<a class="knopf" href="#/mobility">${ico('dehnen', 'klein')} Mobility-Routine</a>`;
  if (akt) { const ar = akt.uebungen.flatMap(u => u.saetze.filter(s => s.art === 'arbeit'));
    return { oben: `<section class="karte heute-training laeuft" aria-label="Training"><p class="ht-kopf">${ico('hantel', 'klein')} Training läuft seit ${esc(uhr(akt.start))}</p><p class="ht-titel">${esc(akt.name)}</p><p class="leise klein" style="margin:0">${ar.filter(s => s.erledigt).length} von ${ar.length} Arbeitssätzen bestätigt</p><div class="knopfreihe"><a class="knopf haupt" href="#/training/${akt.fuehrung ? 'fuehrung' : 'einheit'}">Fortsetzen</a></div></section>`, unten: '' }; }
  const heuteFertig = t.einheiten.filter(e => e.ende && tagVon(e.start) === heute());
  if (heuteFertig.length) { const e = heuteFertig[heuteFertig.length - 1];
    return { oben: `<section class="karte heute-training fertig" aria-label="Training"><p class="ht-kopf">${ico('haken', 'klein')} Heute trainiert</p><p class="ht-titel">${esc(e.name)}</p><p class="leise klein" style="margin:0">${esc(uhr(e.start))}–${esc(uhr(e.ende))} Uhr</p><div class="knopfreihe"><a class="knopf" href="#/training/zusammenfassung/${esc(e.id)}">Zusammenfassung</a></div></section>`, unten: '' }; }
  const ap = t.plaene.find(p => p.aktiv) || null;
  if (!ap || !ap.einheiten.length) return { oben: '', unten: `<section class="karte heute-ruhe" aria-label="Training"><p class="ht-kopf">${ico('hantel', 'klein')} Training</p><p class="klein" style="margin:0">${ap ? 'Der aktive Plan hat noch keine Einheiten.' : 'Noch kein Trainingsplan aktiv.'}</p><div class="knopfreihe"><a class="knopf" href="#/training">Zum Training</a>${mobility}</div></section>` };
  const mitTagen = ap.einheiten.some(pe => pe.tag); const heutig = ap.einheiten.findIndex(pe => pe.tag === heuteTag());
  const karte = (i, kopf) => { const pe = ap.einheiten[i]; const r = t.routinen.find(x => x.id === pe.routine); if (!r) return '';
    return `<section class="karte heute-training" aria-label="Training"><p class="ht-kopf">${ico('hantel', 'klein')} ${kopf}</p><p class="ht-titel">${esc(r.name)}</p>${typeof blTrainingZeile === 'function' && blTrainingZeile(r) ? `<p class="klein" style="margin:0">${blTrainingZeile(r)}</p>` : ''}<p class="leise klein" style="margin:0">${r.uebungen.length} Übungen · ${esc(routineDauerText(r))}</p>
      <div class="knopfreihe"><button class="haupt" data-a="tr-start" data-v="${esc(pe.routine)}" data-plan="${esc(ap.id)}" data-pe="${i}">Training starten</button><a class="knopf" href="#/training/routine/${esc(pe.routine)}">Übungen</a></div></section>`; };
  if (heutig >= 0) return { oben: karte(heutig, 'Heute laut Plan'), unten: '' };
  if (!mitTagen) { const n = planNaechste(ap); return { oben: n != null ? karte(n, 'Als Nächstes im Plan (ohne feste Tage)') : '', unten: '' }; }
  const TAGE = ['mo', 'di', 'mi', 'do', 'fr', 'sa', 'so']; const TAGNAME = { mo: 'Montag', di: 'Dienstag', mi: 'Mittwoch', do: 'Donnerstag', fr: 'Freitag', sa: 'Samstag', so: 'Sonntag' };
  const ab = TAGE.indexOf(heuteTag()); let naechst = null;
  for (let k = 1; k <= 7 && !naechst; k++) { const tg = TAGE[(ab + k) % 7]; const pe = ap.einheiten.find(x => x.tag === tg); if (pe) naechst = { tg, name: rn(pe.routine) }; }
  return { oben: '', unten: `<section class="karte heute-ruhe" aria-label="Ruhetag"><p class="ht-kopf">${ico('ruhe', 'klein')} Ruhetag</p><p class="klein" style="margin:0">Heute steht kein Krafttraining im Plan.${naechst ? ` Nächstes: ${esc(TAGNAME[naechst.tg])} – ${esc(naechst.name)}.` : ''} Lust auf ein paar Minuten Beweglichkeit?</p><div class="knopfreihe">${mobility}</div></section>` };
}
