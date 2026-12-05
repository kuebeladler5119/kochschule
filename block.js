/* Fitomat-Build 202612051235 */
/* Fitomat 2.47 – Trainingsblock (lokal, regelbasiert, ohne KI, ohne Server):
   A Block mit Wochen (Wiedereinstieg / Aufbau / Erholung), Wechselplätze mit Rotation, Satzschemata „Top-Satz + Back-off“ und
     „Einzelsatz bis zum Versagen“, Übungen nur in bestimmten Wochen, Wochenmodus 5/4/3 Tage.
   C Schalter „5 · 4 · 3 Tage · Erholung“ nur für die laufende Woche (Rückgängig), verpasster Tag nachholen.
   D Lasten = Referenz × Prozent der Woche (auf 2,5 kg bzw. den kleineren Gerätschritt gerundet), Feiertage, Kalenderdatei.
   D2 Morgendrink, Kreatin-Haken, Zeile „vor dem Training“, Schonfrist für kcal-Empfehlungen.
   Der Plan selbst (Übungen, Referenzgewichte) ist privat und kommt nur per Import/QR – hier steht nur die allgemeine Logik.
   Technik: Für den aktiven Block-Plan werden Einheiten (Wochentage) und Übungslisten der Routinen für die laufende Woche
   zusammengestellt (blSync, aus trDaten aufgerufen). So funktionieren Übersicht, Start, Dauer, Wochensätze und Kalender unverändert. */

// Studien und Quellen (DOIs per Crossref geprüft am 05.12.2026; Webseite am 05.12.2026 gelesen)
const BL_QUELLEN = {
  pelland: ['Pelland et al. 2025/2026, Sports Med 56(2):481–505', 'https://doi.org/10.1007/s40279-025-02344-w'],
  remmert: ['Remmert et al. 2025, SportRxiv (Preprint) – Volumen je Einheit', 'https://doi.org/10.51224/srxiv.537'],
  robinson: ['Robinson et al. 2024, Sports Med 54(9):2209–2231', 'https://doi.org/10.1007/s40279-024-02069-2'],
  refalo: ['Refalo et al. 2024, J Sports Sci 42(1):85–101', 'https://doi.org/10.1080/02640414.2024.2321021'],
  hermann: ['Hermann, … Schoenfeld 2025, Med Sci Sports Exerc 57(9):2021–2031', 'https://doi.org/10.1249/mss.0000000000003728'],
  ogasawara: ['Ogasawara et al. 2013, Eur J Appl Physiol 113(4):975–985', 'https://doi.org/10.1007/s00421-012-2511-9'],
  halonen: ['Halonen et al. 2024, Scand J Med Sci Sports 34(10):e14739', 'https://doi.org/10.1111/sms.14739'],
  coleman: ['Coleman et al. 2024, PeerJ 12:e16777', 'https://doi.org/10.7717/peerj.16777'],
  kreider: ['Kreider et al. 2017, ISSN-Position Kreatin, JISSN 14:18', 'https://doi.org/10.1186/s12970-017-0173-z'],
  guest: ['Guest et al. 2021, ISSN-Position Koffein, JISSN 18:1', 'https://doi.org/10.1186/s12970-020-00383-4'],
  acsm: ['ACSM 2007, Fluid Replacement, MSSE 39(2):377–390', 'https://doi.org/10.1249/mss.0b013e31802ca597'],
  tan: ['Tan et al. 2023, Nutrients 15(11):2493', 'https://doi.org/10.3390/nu15112493'],
  zitrone: ['Cleveland Clinic 2024, Lemon water (Ernährungsfachkraft)', 'https://health.clevelandclinic.org/benefits-of-lemon-water']
};
const blQuellen = keys => arr(keys).map(k => { const q = BL_QUELLEN[k]; return q ? `<a class="q" href="${q[1]}" target="_blank" rel="noopener">${esc(q[0])} ↗</a>` : ''; }).filter(Boolean).join(' ');

/* ---------- Kalender des Blocks ---------- */
const BL_TAGE = ['mo', 'di', 'mi', 'do', 'fr', 'sa', 'so'];
const BL_TAGNAME = { mo: 'Mo', di: 'Di', mi: 'Mi', do: 'Do', fr: 'Fr', sa: 'Sa', so: 'So' };
const BL_ART = { wiedereinstieg: 'Wiedereinstieg', aufbau: 'Aufbau', erholung: 'Erholung' };
const blWt = tag => (new Date(tag + 'T12:00:00').getDay() + 6) % 7;
const blMontag = tag => plusTage(tag, -blWt(tag));
const blTagKey = tag => BL_TAGE[blWt(tag)];
const blTageZw = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 86400000);
// Aktiver Block-Plan – liest D direkt (wird auch innerhalb von trDaten gebraucht)
function blPlan() { const t = D && D.training; return t ? arr(t.plaene).find(p => p.aktiv && p.block && p.block.start) || null : null; }
const blMax = p => Math.max(0, ...arr(p.block.wochen).map(w => Number(w.nr) || 0));
const blNr = (p, tag) => Math.floor(blTageZw(blMontag(p.block.start), blMontag(tag)) / 7) + 1;
function blDef(p, nr) { const w = arr(p.block.wochen).find(x => Number(x.nr) === nr); if (w) return w; return nr > blMax(p) ? { nr, art: 'aufbau', modus: 5, last_pct: 100, nach_block: true } : (arr(p.block.wochen)[0] || { nr, art: 'aufbau', modus: 5 }); }
const blOv = (p, nr) => ((p.block.override || {})[nr]) || {};
const blIstErholung = (p, nr) => blOv(p, nr).modus === 'erholung' || blDef(p, nr).art === 'erholung';
// Aufbauwochen zählen (für Rotation und „gerade/ungerade Aufbauwoche“): nur Wochen mit Art „aufbau“, Rotation nicht abgeschaltet, nicht auf Erholung gestellt
function blZaehler(p, nr) {
  let k = 0, zaehlt = false;
  for (let n = 1; n <= nr; n++) { const d = blDef(p, n); const z = d.art === 'aufbau' && d.rotation !== false && !blIstErholung(p, n); if (z) k++; if (n === nr) zaehlt = z; }
  return { k, zaehlt };
}
function blWoche(p, tag) {
  const nr0 = blNr(p, tag); const vor = nr0 < 1; const nr = Math.max(1, nr0); const max = blMax(p);
  const def = blDef(p, nr); const ov = blOv(p, nr); const erholung = blIstErholung(p, nr);
  const modus = typeof ov.modus === 'number' ? ov.modus : Number(def.modus) || 5; const { k, zaehlt } = blZaehler(p, nr);
  const mo = plusTage(blMontag(p.block.start), (nr - 1) * 7);
  let tage = ov.tage ? ov.tage : (typeof ov.modus === 'number' || !def.tage) ? arr((p.block.modi || {})[modus]) : def.tage;
  tage = arr(tage).filter(x => { const d = plusTage(mo, BL_TAGE.indexOf(x.tag)); return !arr(p.block.frei).includes(d) && d >= p.block.start; });
  return { nr, vor, nach: nr > max, max, def, ov, art: erholung ? 'erholung' : def.art, modus, erholung, k, aufbauNr: zaehlt ? k : 0,
    buchstabe: 'abc'[k > 0 ? (k - 1) % 3 : 0], mo, tage, last_pct: erholung ? null : (def.last_pct != null ? Number(def.last_pct) : null) };
}
const blWocheNr = (p, nr) => blWoche(p, plusTage(blMontag(p.block.start), (Math.max(1, nr) - 1) * 7));
function blPasst(nw, W) {
  if (nw == null || nw === '') return true;
  if (nw === 'gerade') return W.aufbauNr > 0 && W.aufbauNr % 2 === 0;
  if (nw === 'ungerade') return W.aufbauNr > 0 && W.aufbauNr % 2 === 1;
  if (Array.isArray(nw)) return nw.map(Number).includes(W.nr);
  if (typeof nw === 'object' && Array.isArray(nw.aufbau)) return nw.aufbau.map(Number).includes(W.aufbauNr);
  return false;
}

/* ---------- Übungsliste einer Block-Routine für eine Woche ---------- */
const blKopie = x => JSON.parse(JSON.stringify(x));
const blSchluessel = e => e.uebung + '|' + (e.variante || '');
function blEintraege(r, p, W, opt = {}) {
  const d = W.def || {}; const out = [];
  arr(r.block_vorlage).forEach(x => {
    if (Array.isArray(x.modi) && !x.modi.map(Number).includes(W.modus)) return;
    if (x.nur_wochen != null && !blPasst(x.nur_wochen, W)) return;
    const e = blKopie(x); ['optionen', 'modi', 'nur_wochen', 'wochen_aenderung'].forEach(k => delete e[k]);
    if (x.wechsel && arr(x.optionen).length) { const n = x.optionen.length; const i = W.k > 0 ? (W.k - 1) % n : 0;
      // Felder, die irgendeine Option setzt (Variante, Referenz, je Seite …), nicht von Option a erben
      new Set(x.optionen.flatMap(o => Object.keys(o))).forEach(k => { delete e[k]; }); Object.assign(e, blKopie(x.optionen[i])); e.wechsel = x.wechsel; e.wechsel_opt = 'abcdef'[i]; }
    if (!W.erholung) arr(x.wochen_aenderung).forEach(a => { if (blPasst(a.nur_wochen, W)) { const z = blKopie(a); delete z.nur_wochen; Object.assign(e, z); } });
    if (d.kein_top_backoff && e.schema === 'top_backoff') delete e.schema;
    if (d.saetze_fix) e.saetze = Number(d.saetze_fix);
    if (d.saetze_max && e.schema !== 'top_backoff') e.saetze = Math.min(Number(e.saetze) || 0, Number(d.saetze_max));
    if (W.erholung) { const f = Number(d.saetze_faktor) || 2 / 3; e.saetze = Math.max(1, Math.floor((Number(e.saetze) || 1) * f + 1e-9)); ['einzelsatz_versagen', 'dropsatz', 'letzter_versagen'].forEach(k => delete e[k]); e.ziel_rir = String(d.art === 'erholung' && d.rir ? d.rir : 3); }
    else if (W.art === 'wiedereinstieg' && d.rir) e.ziel_rir = d.rir;
    if (e.einzelsatz_versagen) { e.saetze = 1; e.ziel_rir = '0'; delete e.schema; delete e.saetze_optional; }
    if (e.schema === 'top_backoff' && !(Number(e.saetze) >= 2)) delete e.schema;
    if (Number(e.saetze_optional) >= Number(e.saetze)) delete e.saetze_optional;
    e.block_nr = W.nr; e.block_art = W.art; e.block_start = p.block.start; if (W.last_pct != null) e.block_pct = W.last_pct; else delete e.block_pct;
    // 2.48 A5: Wechsel-Chip erst ab der ersten Aufbauwoche mit Rotation
    if (e.wechsel) { if (W.k > 0) e.wechsel_aktiv = true; else delete e.wechsel_aktiv; }
    // 2.48 A5: Bei Wiedereinstieg bzw. ≤ 77,5 % sind die Arbeitssätze schon submaximal – höchstens 2 Aufwärmsätze (50 % und 75 %), Pause davor 60 s
    if (!W.erholung && (W.art === 'wiedereinstieg' || (W.last_pct != null && W.last_pct <= 77.5)) && Number(e.aufwaerm) > 0) {
      if (Number(e.aufwaerm) > 2 || arr(e.aufwaerm_schema).length > 2) { e.aufwaerm = Math.min(2, Number(e.aufwaerm)); e.aufwaerm_schema = [{ pct: 50, wdh: '8' }, { pct: 75, wdh: '3–5' }].slice(0, e.aufwaerm); }
      e.aufwaerm_kurz = true; } else delete e.aufwaerm_kurz;
    out.push(e);
  });
  // „neu diese Woche“: Wechselübung oder Zusatz, der in der Vorwoche nicht in dieser Routine stand
  if (!opt.ohneNeu && W.nr > 1) { const vorher = new Set(blEintraege(r, p, blWocheNr(p, W.nr - 1), { ohneNeu: true }).map(blSchluessel));
    out.forEach(e => { if ((e.wechsel || arr(r.block_vorlage).some(x => x.nur_wochen != null && x.uebung === e.uebung)) && !vorher.has(blSchluessel(e))) e.neu_diese_woche = true; }); }
  return out;
}
// Für die laufende Woche: Einheiten des Plans und Übungslisten der Block-Routinen zusammenstellen (nur bei Wochen- oder Schalterwechsel)
let blSyncLauf = false, blCache = { p: null, tag: '', ov: null, key: '' };
const BL_SYNC_V = 'r248';   // ändert sich, wenn die Zusammenstellung neue Felder bekommt → Routinen einmal neu aufbauen
function blRoutinenIds(p) { return new Set([...Object.values(p.block.modi || {}).flat(), ...arr(p.block.wochen).flatMap(w => arr(w.tage))].map(x => x.routine)); }
function blSync(t) {
  if (blSyncLauf) return; const p = arr(t.plaene).find(x => x.aktiv && x.block && x.block.start); if (!p) return;
  const tag = heute(); if (blCache.p === p && blCache.tag === tag && blCache.ov === p.block.override && blCache.key === p.block_stand) return;
  blSyncLauf = true;
  try { const W = blWoche(p, tag); const key = [W.nr, W.modus, W.art, JSON.stringify(W.ov), p.block.v || 1, W.vor ? 'vor' : '', BL_SYNC_V].join('|');
    if (p.block_stand !== key || !arr(p.einheiten).length) {
      const uz = p.block.uhrzeiten || {};
      p.einheiten = W.tage.map(x => Object.assign({ routine: x.routine, tag: x.tag }, uz[x.tag] ? { uhrzeit: uz[x.tag] } : {}));
      const ids = blRoutinenIds(p); arr(t.routinen).forEach(r => { if (r.block_vorlage && ids.has(r.id)) r.uebungen = blEintraege(r, p, W); });
      p.block_stand = key; }
    blCache = { p, tag, ov: p.block.override, key: p.block_stand };
  } finally { blSyncLauf = false; }
}

/* ---------- Lasten: Referenz × Prozent der Woche ---------- */
// Gerundet auf 2,5 kg bzw. den kleineren Gerätschritt (z. B. 1,25 kg am Kabel) – z. B. 50 kg × 75 % = 37,5 kg
const blSchritt = x => Math.min(typeof trSchritt === 'function' ? trSchritt(x) : 2.5, 2.5);
const blRund = (kg, x) => { const s = blSchritt(x); return Math.round(Math.round(Number(kg) / s) * s * 100) / 100; };
function blRef(x) {
  if (Number(x.referenz_kg) > 0) return { kg: Number(x.referenz_kg), quelle: 'Referenz' };
  const h = vergleichbareEinheiten(x.uebung, x.variante, null).find(s => s.datum < (x.block_start || '') && s.top > 0); return h ? { kg: h.top, quelle: 'zuletzt vor dem Block' } : null;
}
function blSollKg(x) {
  if (!x || x.block_pct == null || x.block_pct === '') return null; const pct = Number(x.block_pct); const ref = blRef(x); if (!ref) return null;
  const kg = blRund(ref.kg * pct / 100, x);
  // Ab 100 % zählen die eigenen Einträge seit Blockstart (Steigerung wie 2.43)
  const seit = vergleichbareEinheiten(x.uebung, x.variante, null).find(h => h.datum >= (x.block_start || '') && h.top > 0);
  if (pct >= 100 && seit && seit.top >= kg) return null;
  return kg;
}
function blHerkunft(u) { const ref = blRef(u); const pct = Number(u.block_pct);
  return `Plan ${BL_ART[u.block_art] ? BL_ART[u.block_art] + ', ' : ''}${zahlDE(pct, 1)} %${ref ? ` von ${zahlDE(ref.kg, 2)} kg (${ref.quelle})` : ''}${u.gewicht_hinweis ? ' – Referenz bitte prüfen' : ''}`; }
// Soll je Satz für Top-Satz und Back-off (aus trSoll aufgerufen)
function blSatzSoll(u, s, si, basis) {
  if (s.top) { const v = Number(u.wdh_top_von) || 6, b = Number(u.wdh_top_bis) || 8; return { ziel: `${v}–${b}`, wdh: b }; }
  if (s.backoff) { const vor = u.saetze.slice(0, si).filter(x => x.backoff && x.erledigt && Number(x.kg) > 0).pop(); const top = u.saetze.find(x => x.top);
    const tk = top && top.erledigt && Number(top.kg) > 0 ? Number(top.kg) : basis; const v = Number(u.wdh_von) || 8, b = Number(u.wdh_bis) || 10;
    return { kg: vor ? Number(vor.kg) : tk ? blRund(tk * 0.9, u) : null, herkunft: vor ? 'wie dein letzter Back-off-Satz' : 'Back-off: ca. −10 % vom Top-Satz', ziel: `${v}–${b}`, wdh: b }; }
  return null;
}
// Vorschlag in Wochen mit Planlast (Wiedereinstieg, < 100 %) und in Erholungswochen – keine Steigerung
function blVorschlag(u) {
  if (!u || !u.block_art) return null;
  if (u.block_art === 'erholung') return { art: 'halten', titel: 'Erholungswoche: Gewicht halten, weniger Sätze', begruendung: 'Gleiche Übungen und Gewichte wie zuletzt, etwa ⅔ der Sätze und rund 3 Wiederholungen Reserve – nicht steigern.', daten: '', unsicherheit: 'Eine Erholungswoche hat in einer Studie der Hypertrophie nicht geschadet, der Kraft leicht (Coleman 2024).' };
  if (u.block_pct != null && u.block_pct !== '' && Number(u.block_pct) < 100) { const kg = u.block_kg != null ? Number(u.block_kg) : blSollKg(u);
    return { art: 'block', titel: kg != null ? `Plangewicht ${kgText(kg)} (${zahlDE(Number(u.block_pct), 1)} %) – nicht steigern` : `${zahlDE(Number(u.block_pct), 1)} % deiner alten Last – nicht steigern`,
      begruendung: u.block_art === 'wiedereinstieg' ? 'Wiedereinstieg nach der Pause: bewusst leichter und mit viel Reserve. Muskeln und Kraft kommen nach Pausen schnell zurück; so bleibt vor allem der Muskelkater klein.' : 'Aufbau-Start: noch etwas unter deiner alten Last, danach 100 % und Steigerung nach deinen echten Einträgen.',
      daten: '', unsicherheit: 'Die Prozentwerte sind eine Planvorgabe, keine Studienvorgabe.' }; }
  return null;
}
// Steigerung im Schema Top-Satz + Back-off: Top-Satz erreicht die Obergrenze mit RIR ≥ 1 und alle Back-offs ihre Obergrenze
function blTopBackoffVorschlag(u, l, schritt) {
  const top = l.saetze.find(s => s.top) || l.saetze[0]; const bo = l.saetze.filter(s => s !== top); if (!top || !(Number(top.kg) > 0)) return null;
  const tBis = Number(u.wdh_top_bis) || 8, bBis = Number(u.wdh_bis) || 10;
  const topOk = Number(top.wdh) >= tBis && rirBestaetigt(top) && (top.rir === '4+' || top.rir === '5+' || Number(top.rir) >= 1);
  const boOk = bo.length > 0 && bo.length >= l.geplant - 1 && bo.every(s => Number(s.wdh) >= bBis);
  const daten = sitzungText(l);
  if (topOk && boOk) { const neu = schritt ? Number(top.kg) + schritt : null;
    return { art: 'steigern', kg: neu, titel: neu ? `Steigern: +${zahlDE(schritt, 2)} kg auf ${kgText(neu)} (Top-Satz)` : 'Top-Satz: kleinste Gewichtsstufe erhöhen', begruendung: `Top-Satz ${top.wdh} Wdh. bei ${kgText(Number(top.kg))} mit RIR ${top.rir}, Back-offs ${bo.map(s => s.wdh).join('/')} Wdh. – Ziel erreicht (Top ${tBis}, Back-offs ${bBis}). Back-offs danach wieder ca. 10 % leichter.`, daten, unsicherheit: 'RIR ist eine grobe Selbsteinschätzung (im Mittel etwa ±1 Wiederholung).' }; }
  return { art: 'aufbauen', titel: `Gewicht halten – Top-Satz bis ${tBis}, Back-offs bis ${bBis} Wdh.`, begruendung: `Gesteigert wird, wenn der Top-Satz ${tBis} Wdh. mit mindestens 1 Wdh. Reserve schafft und die Back-offs ${bBis}.${!rirBestaetigt(top) ? ' Beim Top-Satz bitte die RIR antippen.' : ''}`, daten, unsicherheit: '' };
}
// Neue Einheit aus einer Block-Routine: Planlast als Soll, Satzarten markieren, Woche merken
function blEinheitNachbereiten(e, planId) {
  arr(e.uebungen).forEach(u => {
    const kg = blSollKg(u); if (kg != null) { u.soll_kg = kg; u.block_kg = kg; }
    const ar = u.saetze.filter(s => s.art === 'arbeit');
    if (u.schema === 'top_backoff' && ar.length >= 2) { ar[0].top = true; ar.slice(1).forEach(s => { s.backoff = true; }); }
    if ((u.einzelsatz_versagen || u.letzter_versagen) && ar.length) ar[ar.length - 1].versagen = true;
    if (u.einzelsatz_versagen && u.dropsatz) u.plan_notiz = [u.plan_notiz, 'Einzelsatz bis zum Versagen, direkt danach ein Dropsatz (ca. 20–30 % leichter, nochmals bis kurz vor Schluss).'].filter(Boolean).join(' ');
  });
  const p = planId && arr(D.training.plaene).find(x => x.id === planId);
  if (p && p.block) { const W = blWoche(p, heute()); e.block = { plan: p.id, nr: W.nr, art: W.art, modus: W.modus, option: W.buchstabe }; }
}
// Kurzname mit kurzer Variante, z. B. „Bizepscurl am Kabel (gerade Stange)“
const blName = e => { const n = String(ueb(e.uebung).name).split(' (')[0]; const v = String(e.variante || ''); return v && v.length <= 24 && !/offen|Turm|Gerät/i.test(v) ? `${n} (${v})` : n; };
const blSatzZusatz = s => s.top ? ' · Top-Satz' : s.backoff ? ' · Back-off' : s.versagen ? ' · bis zum Versagen' : '';
const blWechselChip = u => (u && u.wechsel && u.wechsel_aktiv ? ' <span class="chip bl-chip" title="Wechselübung – wechselt von Woche zu Woche">diese Woche</span>' : '') + (u && u.neu_diese_woche ? ' <span class="chip neu bl-neu">Neu diese Woche</span>' : '');
const blTagDatum = d => `${BL_TAGNAME[blTagKey(d)]} ${d.slice(8, 10)}.${d.slice(5, 7)}.`;
// 2.48 A2: Wochen mit bewusst weniger Sätzen (Wiedereinstieg, Erholung, vor Blockstart) – dort kein Lückenalarm
const BL_WENIGER_TEXT = 'Diese Woche bewusst weniger Sätze (Wiedereinstieg/Erholung) – kein Lückenalarm.';
function blWenigerWoche(tag = heute(), p = blPlan()) { if (!p || !p.block) return false; const W = blWoche(p, tag); return !!(W.vor || W.art === 'wiedereinstieg' || W.erholung); }
/* 2.48 A1: Wann kommt die Übung (gleiche Variante) das nächste Mal im Block vor – und mit welcher Planlast?
   Für die Zusammenfassung „Nächstes Mal“ in Wochen unter 100 % bzw. in Erholungswochen. null = normale Steigerung nach Einträgen. */
function blNaechstesMal(u, ab) {
  if (!u || !u.block_art) return null; const p = blPlan(); if (!p) return null;
  const key = blSchluessel(u); const rs = arr(D.training.routinen);
  for (const t of blTermine(p, plusTage(ab, 1))) {
    const r = rs.find(x => x.id === t.routine); if (!r || !r.block_vorlage) continue;
    const W = blWoche(p, t.datum); const x = blEintraege(r, p, W, { ohneNeu: true }).find(e => blSchluessel(e) === key); if (!x) continue;
    const kopf = `Nächstes Mal (${blTagDatum(t.datum)}, W${W.nr}):`;
    if (W.erholung) return { kopf, titel: 'Erholungswoche – Gewicht halten, etwa ⅔ der Sätze', begruendung: 'Laut Block. Nicht steigern.' };
    const pct = x.block_pct != null && x.block_pct !== '' ? Number(x.block_pct) : 100; const ref = blRef(x);
    if (pct < 100) { const kg = ref ? blRund(ref.kg * pct / 100, x) : null;
      return { kopf, titel: kg != null ? `${kgText(kg)} (${zahlDE(pct, 1)} %) – laut Plan` : `${zahlDE(pct, 1)} %-Woche – kein Referenzgewicht: wie heute bzw. nach RIR wählen, nicht steigern`,
        begruendung: `Planvorgabe des Blocks (Woche ${W.nr}: ${BL_ART[W.art] || W.art}) – die Last steigt von Woche zu Woche nach Plan, nicht nach deinen Wiederholungen.` }; }
    if (!ref) return null; const kg = blRund(ref.kg, x);
    const seit = vergleichbareEinheiten(x.uebung, x.variante, null).find(h => h.datum >= (x.block_start || '') && h.top > 0); if (seit && seit.top >= kg) return null;
    return { kopf, titel: `100 % = ${kgText(kg)}, danach Steigerung nach deinen Einträgen`, begruendung: 'Ab 100 % schlägt die App die Steigerung nach deinen echten Wiederholungen und der RIR vor.' };
  }
  return null;
}
/* 2.48 A5: Moduswechsel mitten in der Woche – schon trainierte Einheiten (Push/Pull/Beine …) fallen weg,
   die übrigen Einheiten des neuen Modus verteilen sich auf die freien Tage ab heute (Feiertage bleiben frei). null = kein Umbau nötig. */
function blModusTage(p, nr, modus, tag = heute()) {
  const W = blWocheNr(p, nr); const so = plusTage(W.mo, 6); if (tag < W.mo || tag > so) return null;
  const liste = arr((p.block.modi || {})[modus]).slice().sort((a, b) => BL_TAGE.indexOf(a.tag) - BL_TAGE.indexOf(b.tag)); if (!liste.length) return null;
  const t = D.training; const rs = arr(t.routinen); const rname = rid => (rs.find(r => r.id === rid) || {}).name || '';
  const fertig = arr(t.einheiten).filter(e => e.ende && tagVon(e.start) >= W.mo && tagVon(e.start) <= so && e.uebungen.some(u => u.saetze.some(s => s.erledigt))); if (!fertig.length) return null;
  const typ = n => typeof regionTyp === 'function' ? regionTyp(n) : n; const rest = fertig.map(e => typ(e.name || rname(e.routine)));
  const offen = []; const weg = [];
  liste.forEach(x => { const i = rest.indexOf(typ(rname(x.routine))); if (i >= 0) { rest.splice(i, 1); weg.push(x); } else offen.push(x); });
  const heuteFertig = fertig.some(e => tagVon(e.start) === tag); const frei = [];
  for (let d = heuteFertig ? plusTage(tag, 1) : tag; d <= so; d = plusTage(d, 1)) if (!arr(p.block.frei).includes(d)) frei.push(d);
  const belegt = new Set(); const neu = []; const fehlt = [];
  offen.forEach(x => { const wunsch = plusTage(W.mo, BL_TAGE.indexOf(x.tag)); const d = frei.find(y => y >= wunsch && !belegt.has(y)) || frei.find(y => !belegt.has(y));
    if (d) { belegt.add(d); neu.push({ tag: blTagKey(d), routine: x.routine }); } else fehlt.push(x); });
  // Schon trainierte Tage bleiben in der Wochenliste (so stimmen Übersicht und Kalender)
  const schon = fertig.filter(e => e.routine && rs.some(r => r.id === e.routine)).map(e => ({ tag: blTagKey(tagVon(e.start)), routine: e.routine }));
  const tage = [...schon, ...neu].filter((x, i, a) => a.findIndex(y => y.tag === x.tag) === i).sort((a, b) => BL_TAGE.indexOf(a.tag) - BL_TAGE.indexOf(b.tag));
  return { tage, neu, weg, fehlt, fertig: fertig.map(e => routineKurz(e.name || rname(e.routine))) };
}

/* ---------- Anzeige: Kopfzeile, Wiedereinstieg, Vorschau, Schalter ---------- */
function blKurz(p, W) { return W.vor ? `Block startet ${datumDE(p.block.start)}` : `Woche ${W.nr}${W.nach ? '' : ` von ${W.max}`} · ${BL_ART[W.art] || W.art}${W.art === 'aufbau' && W.k > 0 && !W.nach ? ` · Option ${W.buchstabe}` : W.nach ? ' · Block beendet' : ''}`; }
function blKurzText() { const p = blPlan(); return p ? blKurz(p, blWoche(p, heute())) : ''; }
function blWiedereinstiegText(p, W) {
  const anz = arr(p.block.wochen).filter(w => w.art === 'wiedereinstieg').length; const i = arr(p.block.wochen).filter(w => w.art === 'wiedereinstieg' && Number(w.nr) <= W.nr).length;
  const d = W.def; const saetze = d.saetze_fix ? `${d.saetze_fix} Sätze` : d.saetze_max ? `${d.saetze_max} Sätze, Anker 3` : 'volle Sätze';
  return d.hinweis || `Woche ${i} von ${anz} Wiedereinstieg: ${zahlDE(Number(d.last_pct) || 0, 1)} % deiner alten Gewichte, ${saetze}, viel Reserve. Muskeln und Kraft kommen nach Pausen schnell zurück – wir vermeiden vor allem starken Muskelkater.`;
}
function blWiedereinstiegHtml(p, W) {
  if (W.vor || W.art !== 'wiedereinstieg' || ((p.block.gesehen || {})[W.nr])) return '';
  return `<section class="karte bl-wieder" aria-label="Wiedereinstieg"><p class="klein" style="margin:0">${esc(blWiedereinstiegText(p, W))}</p><p class="leise klein" style="margin:4px 0 0">${blQuellen(['ogasawara', 'halonen'])}</p><div class="knopfreihe" style="margin:6px 0 0"><button class="klein" data-a="bl-gesehen" data-v="${W.nr}">Verstanden</button></div></section>`;
}
function blMorgenText(p, tag = heute()) {
  const mo = plusTage(tag, 1); const W = blWoche(p, mo); const pe = W.tage.find(x => x.tag === blTagKey(mo)); if (!pe) return '';
  const r = arr(D.training.routinen).find(x => x.id === pe.routine); if (!r || !r.block_vorlage) return '';
  const l = blEintraege(r, p, W); const neu = l.filter(e => e.neu_diese_woche).map(blName);
  const extra = l.filter(e => e.einzelsatz_versagen).map(e => blName(e) + ' als Einzelsatz bis zum Versagen');
  const teile = [neu.length ? 'neu diese Woche ' + neu.join(', ') : '', ...extra].filter(Boolean);
  return `Morgen ${routineKurz(r.name)}: ${teile.length ? teile.join(' · ') : W.art === 'wiedereinstieg' ? `Wiedereinstieg, ${zahlDE(W.last_pct || 0, 1)} %` : W.erholung ? 'Erholung, ⅔ der Sätze' : 'gleiche Übungen wie letzte Woche'}`;
}
function blKopfHtml(ap) {
  if (!ap || !ap.block) return ''; const W = blWoche(ap, heute()); const ov = W.ov;
  const std = W.def.modus || 5; const aktiv = ov.modus === 'erholung' ? 'erholung' : String(W.modus);
  const chip = (v, n) => `<button type="button" class="filterchip" data-a="bl-modus" data-v="${v}" data-nr="${W.nr}" aria-pressed="${aktiv === String(v)}">${n}</button>`;
  const morgen = blMorgenText(ap); const ende = W.nach || (W.nr === W.max && blWt(heute()) >= 4);
  return `<section class="karte bl-kopf" aria-label="Trainingsblock"><p class="bl-zeile"><b>${esc(blKurz(ap, W))}</b>${W.vor ? ` · Woche 1: ${esc(BL_ART[blDef(ap, 1).art] || '')}` : ''}</p>
    ${W.vor ? '' : `<div class="bl-modus" role="group" aria-label="Diese Woche">${chip(5, '5 Tage')}${chip(4, '4 Tage')}${chip(3, '3 Tage')}${chip('erholung', 'Erholung')}</div>
    <p class="leise klein" style="margin:2px 0 0">Gilt nur für diese Woche (ab ${esc(datumDE(W.mo))}). Standard laut Block: ${std} Tage${blDef(ap, W.nr).art === 'erholung' ? ', Erholung' : ''}.${ov.modus != null || ov.tage ? ` <button class="klein still" data-a="bl-modus" data-v="" data-nr="${W.nr}">Standard wiederherstellen</button>` : ''}</p>`}
    ${morgen ? `<p class="klein bl-morgen" style="margin:6px 0 0">${esc(morgen)}</p>` : ''}
    ${ende && ap.block.naechster ? `<div class="hinweis klein" style="margin-top:6px"><b>Neuen Block starten?</b> ${esc(ap.block.naechster.hinweis || 'Gleicher Aufbau mit leicht getauschten Ankern.')} <div class="knopfreihe" style="margin:4px 0 0"><button class="klein" data-a="bl-neu" data-v="${esc(ap.id)}">Block ${(Number(ap.block.nummer) || 1) + 1} anlegen</button></div></div>` : ''}
    <details class="klein"><summary>Wie der Block funktioniert</summary><p>Grundaufbau bleibt, 1–2 Übungen wechseln je Aufbauwoche (Option a, b, c). Anker: ein schwerer Top-Satz (6–8 Wdh.) und Back-off-Sätze mit ca. 10 % weniger. Gewichte im Wiedereinstieg = alte Referenz × Prozent der Woche; ab 100 % steigert die App nach deinen Einträgen.</p>
      <p class="leise">Mehr Wochensätze bringen mehr, mit abnehmendem Zusatznutzen ${blQuellen(['pelland'])}; je Einheit und Muskel bis etwa 11 Sätze sinnvoll ${blQuellen(['remmert'])}. Nahe ans Versagen ist günstig ${blQuellen(['robinson'])}, 1–2 Wdh. Reserve wirken ähnlich ${blQuellen(['refalo'])}; Einzelsätze bis zum Versagen sind eine zeitsparende Option ${blQuellen(['hermann'])}. Nach Pausen kehren Kraft und Muskelgröße schnell zurück ${blQuellen(['ogasawara', 'halonen'])}. Erholungswoche nur nach Bedarf bzw. am Blockende ${blQuellen(['coleman'])}.</p></details></section>
    ${blWiedereinstiegHtml(ap, W)}`;
}
// Kurzzeile für die Jetzt-Karte (Regel 2) und den Heute-Trainingsblock
function blTrainingZeile(r) {
  const p = blPlan(); if (!p || !r || !r.block_vorlage) return ''; const W = blWoche(p, heute());
  const x = arr(r.uebungen)[0]; const kg = x ? blSollKg(x) : null; const name = x ? String(ueb(x.uebung).name).split(' (')[0] : '';
  return `${esc(blKurz(p, W))}${kg != null ? ` · ${esc(name)} ${zahlDE(kg, 2)} kg (${zahlDE(Number(x.block_pct), 1)} %)` : ''}`;
}

/* ---------- Verpasster Tag (Jetzt-Karte) ---------- */
function blVerschieben(p, gestern, heuteT) {
  const W = blWoche(p, gestern); const so = plusTage(W.mo, 6); const frei = d => arr(p.block.frei).includes(d);
  const datum = x => plusTage(W.mo, BL_TAGE.indexOf(x.tag)); const l = W.tage.slice().sort((a, b) => BL_TAGE.indexOf(a.tag) - BL_TAGE.indexOf(b.tag));
  const neu = [], weg = []; let next = heuteT;
  l.forEach(x => { if (datum(x) < gestern) { neu.push(x); return; } while (next <= so && frei(next)) next = plusTage(next, 1); if (next > so) { weg.push(x); return; } neu.push({ tag: blTagKey(next), routine: x.routine }); next = plusTage(next, 1); });
  return { W, neu, weg };
}
function blVerpasst(tag = heute()) {
  const p = blPlan(); if (!p) return null; const gestern = plusTage(tag, -1); if (gestern < p.block.start || blMontag(gestern) !== blMontag(tag)) return null;
  const Wg = blWoche(p, gestern); const pe = Wg.tage.find(x => x.tag === blTagKey(gestern)); if (!pe) return null;
  const t = D.training; if (arr(t.einheiten).some(e => tagVon(e.start) === gestern || tagVon(e.start) === tag)) return null;
  if (arr(Wg.ov.verpasst_ok).includes(gestern) || Wg.ov.verpasst === gestern) return null;
  const r = arr(t.routinen).find(x => x.id === pe.routine); const heuteR = Wg.tage.find(x => x.tag === blTagKey(tag)); const hr = heuteR && arr(t.routinen).find(x => x.id === heuteR.routine);
  return { p, gestern, name: r ? routineKurz(r.name) : 'Einheit', heuteName: hr ? routineKurz(hr.name) : '', freitag: blTagKey(gestern) === 'fr' || !Wg.tage.some(x => BL_TAGE.indexOf(x.tag) > blWt(gestern)) && !hr };
}
function blVerpasstKarte(tag, karte) {
  const v = blVerpasst(tag); if (!v) return null;
  if (v.freitag) return Object.assign(karte(2, `Gestern ${esc(v.name)} verpasst`, '<p class="klein" style="margin:0">Kein Nachholen nötig – nächste Woche geht es normal weiter. Ein ausgelassener Tag kostet kaum etwas.</p>', `<button class="klein" data-a="bl-verpasst-ok" data-v="${v.gestern}">Verstanden</button>`), { training: true });
  return Object.assign(karte(2, `Gestern ${esc(v.name)} verpasst – heute nachholen${v.heuteName ? ` und ${esc(v.heuteName)} schieben` : ''}?`, '<p class="klein" style="margin:0">Die übrigen Einheiten dieser Woche rücken je einen Tag nach (Feiertage bleiben frei).</p>',
    `<button class="haupt" data-a="bl-nachholen" data-v="${v.gestern}">Nachholen</button><button class="klein" data-a="bl-verpasst-ok" data-v="${v.gestern}">Nein, auslassen</button>`), { training: true });
}

/* ---------- Kalender (.ics): einzelne Termine je Datum, Feiertage frei ---------- */
function blTermine(p, ab = heute()) {
  const out = []; const bis = Math.max(blMax(p), blNr(p, ab));
  for (let nr = Math.max(1, blNr(p, ab)); nr <= bis; nr++) { const W = blWocheNr(p, nr);
    W.tage.forEach(x => { const datum = plusTage(W.mo, BL_TAGE.indexOf(x.tag)); if (datum >= ab) out.push({ datum, tag: x.tag, routine: x.routine, uhrzeit: (p.block.uhrzeiten || {})[x.tag] || '' }); }); }
  return out.sort((a, b) => a.datum.localeCompare(b.datum));
}

/* ---------- Planprüfung je Modus (5/4/3) und Dauer ---------- */
function blModusAuswertung(p, modus, nrBasis) {
  const W0 = blWocheNr(p, nrBasis || (arr(p.block.wochen).find(w => w.art === 'aufbau' && w.rotation !== false && Number(w.modus) === 5) || { nr: 5 }).nr);
  const W = Object.assign({}, W0, { modus, tage: arr((p.block.modi || {})[modus]), erholung: false, art: 'aufbau', last_pct: 100, def: Object.assign({}, W0.def, { saetze_fix: null, saetze_max: null, kein_top_backoff: false }) });
  const rs = W.tage.map(x => { const r = arr(D.training.routinen).find(y => y.id === x.routine); return r ? { tag: x.tag, rid: r.id, name: r.name, uebungen: blEintraege(r, p, W, { ohneNeu: true }) } : null; }).filter(Boolean);
  const v = planVolumen(rs.map(r => ({ uebungen: r.uebungen.filter(x => !x.optional).map(x => Object.assign({}, x, { saetze: kernSaetze(x) })) })));
  return { W, rs: rs.map(r => Object.assign(r, { dauer: routineDauer(r) })), v };
}
function blPlanTabelleHtml(p) {
  if (!p || !p.block) return ''; const modi = [5, 4, 3].filter(m => arr((p.block.modi || {})[m]).length); const a = modi.map(m => blModusAuswertung(p, m));
  const weniger = arr(p.bewusst_weniger);
  const zeile = m => `<tr><td>${esc(MUSKEL_NAME[m])}${weniger.includes(m) ? ' <span class="leise">(bewusst weniger)</span>' : ''}</td>${a.map(x => { const o = x.v[m] || { d: 0, i: 0 }; return `<td>${volZahl(o.d + o.i)}</td>`; }).join('')}</tr>`;
  return `<details class="karte klein bl-tabelle"><summary><b>Block: Wochensätze und Dauer je Modus</b> <span class="leise">Aufbauwoche, Option a</span></summary>
    <table class="verlauf-tabelle"><thead><tr><th>Muskel</th>${modi.map(m => `<th>${m} Tage</th>`).join('')}</tr></thead><tbody>${ZIEL_MUSKELN.map(zeile).join('')}</tbody></table>
    <p class="leise">Direkte Sätze voll, mitbeteiligte halb; optionale Übungen zählen nicht.${arr(p.schwerpunkte).length ? ` Schwerpunkt dieses Plans: ${esc(arr(p.schwerpunkte).map(g => (MUSKEL_GRUPPEN.find(x => x[0] === g) || [, g])[1]).join(', '))}.` : ''}${weniger.length ? ` Bewusst weniger: ${esc(weniger.map(m => MUSKEL_NAME[m]).join(', '))} (Beine 1×/Woche reichen dir) – dafür kein Lückenalarm.` : ''}</p>
    <table class="verlauf-tabelle"><thead><tr><th>Modus</th><th>Einheit</th><th>Dauer</th></tr></thead><tbody>${a.map((x, i) => x.rs.map(r => `<tr><td>${modi[i]} Tage</td><td>${esc(BL_TAGNAME[r.tag] || '')} ${esc(routineKurz(r.name))}</td><td>ca. ${r.dauer.min} Min.${r.dauer.optMin ? ` (+${r.dauer.optMin})` : ''}</td></tr>`).join('')).join('')}</tbody></table>
    <p class="leise">Schätzung wie in der Planansicht (Sätze, Pausen, Aufwärmen, Gerätewechsel, 5 Min. allgemeines Aufwärmen).</p></details>`;
}

/* ---------- Neuer Block (nur auf Wunsch) ---------- */
function blNeuerBlock(d, p) {
  const t = d.training; const nb = p.block.naechster || {}; const map = {};
  blRoutinenIds(p).forEach(rid => { const r = t.routinen.find(x => x.id === rid); if (!r) return; const n = blKopie(r); n.id = uid('rou'); delete n.import_id; t.routinen.push(n); map[rid] = n.id; });
  const sch = {}; Object.entries(p.block.schluessel || {}).forEach(([k, rid]) => { sch[k] = map[rid] || rid; });
  arr(nb.tausch).forEach(tx => { const r = t.routinen.find(x => x.id === sch[tx.routine]); if (!r || !arr(r.block_vorlage).length) return; const l = r.block_vorlage; const anker = l[0];
    const felder = ['uebung', 'variante', 'referenz_kg', 'je_seite', 'gewicht_hinweis', 'seiten_pause_s'];
    const nimm = o => Object.fromEntries(felder.filter(k => o[k] != null).map(k => [k, o[k]])); const alt = nimm(anker);
    const w = tx.wechsel ? l.find(x => x.wechsel === tx.wechsel) : null;
    if (tx.anker) { felder.forEach(k => delete anker[k]); Object.assign(anker, tx.anker); if (w) w.optionen = [Object.assign({}, w.optionen[0] || {}, alt, { saetze: w.optionen[0] ? w.optionen[0].saetze : 2 }), ...arr(w.optionen)]; }
    else if (w && w.optionen && w.optionen[0]) { const o = w.optionen[0]; const neu = nimm(o); felder.forEach(k => delete anker[k]); Object.assign(anker, neu); felder.forEach(k => delete o[k]); Object.assign(o, alt); } });
  const remap = l => arr(l).map(x => Object.assign({}, x, { routine: map[x.routine] || x.routine }));
  const modi = {}; Object.entries(p.block.modi || {}).forEach(([m, l]) => { modi[m] = remap(l); });
  const h = heute(); const start = plusTage(blMontag(h), blWt(h) === 0 ? 1 : 7);
  const nummer = (Number(p.block.nummer) || 1) + 1;
  const neu = { id: uid('plan'), name: `${String(p.name).replace(/\s*–\s*Block \d+.*$/, '')} – Block ${nummer}`, art: 'eigen', aktiv: true, erstellt: h, einheiten: [], schwerpunkte: arr(p.schwerpunkte), bewusst_weniger: arr(p.bewusst_weniger), kopie_von: p.id,
    // Standard für den Folgeblock: 8 Aufbauwochen (5 Tage, Steigerung nach Einträgen, ohne Prozentvorgabe) + 1 Erholungswoche
    block: { start, nummer, v: 1, wochen: blKopie(nb.wochen || [...[...Array(8)].map((_, i) => ({ nr: i + 1, art: 'aufbau', modus: 5 })), { nr: 9, art: 'erholung', modus: 5, saetze_faktor: 0.6667, rir: '3' }]), modi, frei: [], override: {}, uhrzeiten: Object.assign({}, p.block.uhrzeiten), schluessel: sch } };
  t.plaene.forEach(x => { x.aktiv = false; }); p.archiviert = true; t.plaene.push(neu); return neu;
}

/* ---------- Import (aus trainingsplanImport aufgerufen) ---------- */
function blImportAnwenden(d, obj, ids, plan) {
  const b = obj.plan && obj.plan.block; if (!b) return; const t = d.training;
  const map = l => arr(l).filter(x => ids[x.routine]).map(x => ({ tag: x.tag, routine: ids[x.routine] }));
  const modi = {}; Object.entries(obj.plan.modi || b.modi || {}).forEach(([m, l]) => { modi[m] = map(l); });
  plan.block = { start: b.start, nummer: Number(b.nummer) || 1, v: 1, wochen: arr(b.wochen).map(w => Object.assign({}, w, w.tage ? { tage: map(w.tage) } : {})), modi, frei: arr(b.frei), override: {}, uhrzeiten: Object.assign({}, b.uhrzeiten), schluessel: Object.assign({}, ids), naechster: b.naechster || null };
  if (obj.plan.schwerpunkte) plan.schwerpunkte = arr(obj.plan.schwerpunkte); if (obj.plan.bewusst_weniger) plan.bewusst_weniger = arr(obj.plan.bewusst_weniger);
  // Neuer Block wird aktiv; der bisher aktive Plan bleibt erhalten (archiviert, jederzeit wieder aktivierbar)
  const ersetzt = arr(obj.plan.ersetzt_import_id); t.plaene.forEach(p => { if (p !== plan && p.aktiv) { p.aktiv = false; if (ersetzt.includes(p.import_id)) p.archiviert = true; } }); plan.aktiv = true;
  t.routinen.forEach(r => { if (Object.values(ids).includes(r.id)) { const def = arr(obj.routinen).find(x => ids[x.key] === r.id); if (def && def.block_plan !== false) { r.block_vorlage = blKopie(r.uebungen); r.block_plan = true; } } });
  if (obj.einstellungen && obj.einstellungen.vorher) d.einstellungen.vorher = Object.assign({}, obj.einstellungen.vorher, d.einstellungen.vorher);
}

/* ---------- Aktionen ---------- */
document.addEventListener('click', ev => {
  const b = ev.target.closest('[data-a^="bl-"]'); if (!b) return; const a = b.dataset.a; const p = blPlan();
  if (a === 'bl-modus' && p) { const nr = Number(b.dataset.nr); const v = b.dataset.v;
    // 2.48 A5: mitten in der Woche die schon trainierten Einheiten berücksichtigen
    const mw = /^\d$/.test(v) && nr === blWoche(p, heute()).nr ? blModusTage(p, nr, Number(v)) : null; const rn = rid => routineKurz((arr(D.training.routinen).find(r => r.id === rid) || {}).name || '');
    const text = v === '' ? 'Diese Woche wieder wie im Block geplant' : v === 'erholung' ? 'Diese Woche: Erholung (⅔ der Sätze, RIR 3)' : mw ? `Diese Woche: ${v} Tage – schon trainiert: ${mw.fertig.join(', ')}; noch: ${mw.neu.length ? mw.neu.map(x => `${BL_TAGNAME[x.tag]} ${rn(x.routine)}`).join(', ') : 'nichts mehr'}${mw.fehlt.length ? `; passt nicht mehr: ${mw.fehlt.map(x => rn(x.routine)).join(', ')}` : ''}` : `Diese Woche: ${v} Tage`;
    aendere(`${text} – Rückgängig möglich`, d => { const q = d.training.plaene.find(x => x.id === p.id); const ov = Object.assign({}, q.block.override); const alt = Object.assign({}, ov[nr]);
      delete alt.tage; delete alt.verpasst; if (v === '') delete alt.modus; else alt.modus = v === 'erholung' ? 'erholung' : Number(v); if (mw) alt.tage = mw.tage;
      if (Object.keys(alt).length) ov[nr] = alt; else delete ov[nr]; q.block.override = ov; });
    return; }
  if (a === 'bl-gesehen' && p) { aendere(null, d => { const q = d.training.plaene.find(x => x.id === p.id); q.block.gesehen = Object.assign({}, q.block.gesehen, { [b.dataset.v]: true }); }); return; }
  if (a === 'bl-verpasst-ok' && p) { const nr = blNr(p, b.dataset.v); aendere(null, d => { const q = d.training.plaene.find(x => x.id === p.id); const ov = Object.assign({}, q.block.override); ov[nr] = Object.assign({}, ov[nr], { verpasst_ok: [...arr((ov[nr] || {}).verpasst_ok), b.dataset.v] }); q.block.override = ov; }); return; }
  if (a === 'bl-nachholen' && p) { const g = b.dataset.v; const v = blVerschieben(p, g, heute()); const nr = v.W.nr; const rn = rid => routineKurz((arr(D.training.routinen).find(r => r.id === rid) || {}).name || '');
    aendere(`Nachholen eingeplant – Rest der Woche einen Tag später${v.weg.length ? `; entfällt: ${v.weg.map(x => rn(x.routine)).join(', ')}` : ''} – Rückgängig möglich`, d => { const q = d.training.plaene.find(x => x.id === p.id); const ov = Object.assign({}, q.block.override); ov[nr] = Object.assign({}, ov[nr], { tage: v.neu, verpasst: g }); q.block.override = ov; }); return; }
  if (a === 'bl-neu') { const q0 = arr(D.training.plaene).find(x => x.id === b.dataset.v); if (!q0 || !q0.block) return;
    if (!bestaetigt(`Block ${(Number(q0.block.nummer) || 1) + 1} anlegen und ab ${datumDE(plusTage(blMontag(heute()), blWt(heute()) === 0 ? 1 : 7))} aktivieren? Der bisherige Block bleibt im Archiv.`)) return;
    aendere('Neuer Block angelegt – Rückgängig möglich', d => { const q = d.training.plaene.find(x => x.id === q0.id); blNeuerBlock(d, q); }); return; }
  if (a === 'bl-kreatin') { const tag = heute(); const an = !(((D.tage || {})[tag] || {}).kreatin); const neu = an && blKreatinNeu(tag);
    aendere(neu ? BL_KREATIN_TOAST : null, d => { d.tage = d.tage || {}; const td = d.tage[tag] = Object.assign({}, d.tage[tag]); if (td.kreatin) delete td.kreatin; else td.kreatin = new Date().toISOString(); if (neu) blKreatinSeitSetzen(d, tag); }); return; }
  if (a === 'bl-morgendrink') { const tag = heute(); const m = arr(D.mahlzeiten).find(x => x.id === BL_MD_ID); const neu = !blKreatinHeute(tag) && blKreatinNeu(tag);
    aendere(neu ? 'Morgendrink eingetragen, Kreatin ✓ – ' + BL_KREATIN_TOAST : 'Morgendrink eingetragen, Kreatin ✓', d => { if (neu) blKreatinSeitSetzen(d, tag); if (!m) { d.mahlzeiten = arr(d.mahlzeiten); d.mahlzeiten.push(blMorgendrinkVorlage()); }
      const v = arr(d.mahlzeiten).find(x => x.id === BL_MD_ID); v.eintraege.forEach(e => d.tagebuch.push(eintragKopie(e, tag, 'fruehstueck')));
      d.tage = d.tage || {}; const td = d.tage[tag] = Object.assign({}, d.tage[tag]); td.kreatin = td.kreatin || new Date().toISOString(); if (typeof wasserEinst === 'function' && wasserEinst().an) td.wasser_ml = (Number(td.wasser_ml) || 0) + 500; }); return; }
  if (a === 'bl-md-vorlage') { if (arr(D.mahlzeiten).some(x => x.id === BL_MD_ID)) { toast('Vorlage „Morgendrink“ ist schon da'); return; } aendere('Vorlage „Morgendrink“ angelegt – unter Tagebuch › Vorlagen', d => { d.mahlzeiten = arr(d.mahlzeiten); d.mahlzeiten.push(blMorgendrinkVorlage()); }); return; }
});
document.addEventListener('change', ev => { const i = ev.target; if (!i.dataset || i.dataset.blVorher == null) return; const k = i.dataset.blVorher;
  const wert = i.type === 'checkbox' ? i.checked : /^\d{4}-\d{2}-\d{2}$/.test(i.value) ? i.value : '';
  aendere(null, d => { d.einstellungen.vorher = Object.assign({}, blVorherEinst(), d.einstellungen.vorher, { [k]: wert }); }, { neuZeichnen: false }); });

/* ===================== D2 – Morgendrink, Kreatin, vor dem Training ===================== */
const BL_MD_ID = 'mz-morgendrink';
function blVorherEinst() { return Object.assign({ kreatin: false, kreatin_seit: '', wasser: true, koffein: false }, (D.einstellungen || {}).vorher); }
function blMorgendrinkVorlage() {
  return { id: BL_MD_ID, name: 'Morgendrink', slot: 'fruehstueck', slots: ['fruehstueck'], getraenk: true, erstellt: heute(), version: 1, quelle: 'Fitomat-Vorlage: Wasser, Zitrone, Salz, Kreatin – frei änderbar',
    eintraege: [{ quelle: 'sonstiges', titel: 'Morgendrink: 0,5 l Wasser, Saft ½ Zitrone, 1 Prise Salz, 5 g Kreatin', portionen: 1, einheit: 'Glas', mahlzeit: 'fruehstueck', morgendrink: true, naehr: { kcal: 5, protein: 0, kh: 1, fett: 0 }, status: 'vollstaendig' }] };
}
const blKreatinHeute = tag => !!(((D.tage || {})[tag] || {}).kreatin) || arr(D.tagebuch).some(e => e.datum === tag && e.morgendrink && !e.geplant);
/* 2.48 A3: „Kreatin seit“ setzt sich beim ersten Haken selbst – wenn es leer ist oder die letzte Einnahme (bzw. das Startdatum)
   mehr als 14 Tage zurückliegt. Dann 3 Wochen keine kcal-Empfehlung aus dem Gewichtstrend (blSchonfrist). */
const BL_KREATIN_TOAST = 'Kreatin seit heute – 3 Wochen keine kcal-Empfehlung aus dem Gewichtstrend.';
function blKreatinLetzte(tag) {
  const l = [...Object.keys(D.tage || {}).filter(d => d < tag && (D.tage[d] || {}).kreatin), ...arr(D.tagebuch).filter(e => e.datum < tag && e.morgendrink && !e.geplant).map(e => e.datum)];
  return l.sort().pop() || '';
}
function blKreatinNeu(tag = heute()) {
  const s = blVorherEinst().kreatin_seit; if (!s) return true;
  const letzte = [blKreatinLetzte(tag), s <= tag ? s : ''].sort().pop(); return !letzte || blTageZw(letzte, tag) > 14;
}
function blKreatinSeitSetzen(d, tag) { d.einstellungen = d.einstellungen || {}; d.einstellungen.vorher = Object.assign({}, blVorherEinst(), d.einstellungen.vorher, { kreatin_seit: tag }); }
function blHeuteHtml(tag) {
  const nico = typeof nicoAn === 'function' && nicoAn(); if (nico) return ''; const p = blPlan(); let html = '';
  if (p) { const W = blWoche(p, tag); html += blWiedereinstiegHtml(p, W); }
  const e = blVorherEinst();
  if (e.kreatin) { const ok = blKreatinHeute(tag); const md = arr(D.tagebuch).some(x => x.datum === tag && x.morgendrink && !x.geplant);
    const s = e.kreatin_seit; const frist = s && tag >= s && tag <= plusTage(s, 20) ? ` · <span class="bl-kreatin-seit">seit ${s.slice(8, 10)}.${s.slice(5, 7)}. · Schonfrist bis ${plusTage(s, 20).slice(8, 10)}.${plusTage(s, 20).slice(5, 7)}.</span>` : '';
    html += `<section class="karte heute-kreatin" aria-label="Kreatin"><div class="hw-zeile"><span><b>Kreatin</b> <span class="klein leise">3–5 g, Zeitpunkt egal${frist}</span></span><span class="knopfreihe" style="margin:0"><button class="klein${ok ? '' : ' haupt'}" data-a="bl-kreatin" aria-pressed="${ok}">${ok ? '✓ genommen' : 'Kreatin ✓'}</button>${md ? '' : `<button class="klein still" data-a="bl-morgendrink">Morgendrink</button>`}</span></div></section>`; }
  return html;
}
// Eine Zeile 60–90 Min. vor dem Training (Regel 2 der Jetzt-Karte)
function blVorTrainingZeile(m, zMin) {
  const e = blVorherEinst(); if (zMin == null || m < zMin - 95 || m > zMin - 50) return ''; // 60–90 Min. vorher (mit etwas Spielraum)
  const teile = [];
  if (e.wasser !== false) teile.push(`Jetzt etwa 0,5 l Wasser, gern mit einer Prise Salz ${blQuellen(['acsm'])}`);
  if (e.koffein) teile.push(`ggf. Kaffee 30–60 Min. vorher${zMin >= 17 * 60 ? ' – am Abend eher wenig (≤ 200 mg) oder weglassen, wegen des Schlafs' : ''} ${blQuellen(['guest'])}`);
  return teile.join('<br>');
}
// Schonfrist: nach Kreatin-Start 3 Wochen, nach Trainings-Wiedereinstieg 2 Wochen keine kcal-Empfehlung aus dem Gewichtstrend
function blSchonfrist(kw) {
  const e = blVorherEinst(); const s = e.kreatin_seit;
  if (s && kw.so >= s && kw.mo <= plusTage(s, 20)) return { grund: 'kreatin', text: 'Gewicht steigt vermutlich durch Wasser (Kreatin-Start) – keine Kalorienänderung.' };
  const p = blPlan() || arr((D.training || {}).plaene).find(x => x.block && x.block.start && !x.archiviert);
  if (p && p.block && arr(p.block.wochen).some(w => w.art === 'wiedereinstieg')) { const st = p.block.start; if (kw.so >= st && kw.mo < plusTage(blMontag(st), 14)) return { grund: 'wiedereinstieg', text: 'Gewicht schwankt vermutlich durch Wasser und Glykogen in der Muskulatur (Trainings-Wiedereinstieg) – keine Kalorienänderung.' }; }
  return null;
}
function blVorherEinstHtml() {
  const e = blVorherEinst(); const vl = arr(D.mahlzeiten).some(x => x.id === BL_MD_ID);
  return `<div class="karte bl-vorher"><h2 style="margin-top:0">Morgendrink, Kreatin, vor dem Training</h2><p class="leise klein">Alles ruhig und abschaltbar – keine Hinweisfenster.</p>
    <label><input type="checkbox" data-bl-vorher="kreatin" ${e.kreatin ? 'checked' : ''}> Kreatin-Haken auf „Heute“ (ein Tipp am Tag)</label>
    <label class="feld" style="margin-top:6px"><span>Kreatin seit (Start oder Wiederbeginn)</span><input type="date" data-bl-vorher="kreatin_seit" value="${esc(e.kreatin_seit || '')}"></label>
    <p class="leise klein" style="margin:2px 0 6px">3 Wochen ab diesem Datum gibt der Wochenrückblick keine kcal-Empfehlung aus dem Gewichtstrend (Wasser in der Muskulatur).</p>
    <label><input type="checkbox" data-bl-vorher="wasser" ${e.wasser !== false ? 'checked' : ''}> 60–90 Min. vor dem Training: Zeile „0,5 l Wasser, gern mit einer Prise Salz“</label>
    <label><input type="checkbox" data-bl-vorher="koffein" ${e.koffein ? 'checked' : ''}> Ich trinke vor dem Training Kaffee – Zeitpunkt-Hinweis zeigen</label>
    <div class="knopfreihe">${vl ? '<span class="chip gut">Vorlage „Morgendrink“ vorhanden</span>' : '<button class="klein" data-a="bl-md-vorlage">Vorlage „Morgendrink“ anlegen</button>'}</div>
    <details class="klein"><summary>Wissen und Quellen</summary>
      <p><b>Morgendrink:</b> 400–500 ml Wasser, Saft einer halben Zitrone, optional 1 Prise Salz (ca. 1 g Salz ≈ 0,4 g Natrium), 5 g Kreatin-Monohydrat, ca. 5 kcal. Zitronenwasser hydriert nicht besser als Wasser – der Nutzen ist das Trinken nach der Nacht. Die Säure kann den Zahnschmelz angreifen: danach mit Wasser nachspülen; bei Sodbrennen weglassen ${blQuellen(['zitrone'])}.</p>
      <p><b>Kreatin:</b> 3–5 g täglich, Zeitpunkt egal, auch an trainingsfreien Tagen. Zählt hier nicht als Lebensmittel, nur als Gewohnheit. Am Anfang steigt das Körperwasser (oft 0,5–2 kg) ${blQuellen(['kreider'])}.</p>
      <p><b>Vor dem Training:</b> Etwa 0,5 l Flüssigkeit einige Stunden vorher; Natrium vorab (z. B. ca. 500 mg etwa 90 Min. vorher, v. a. bei Hitze) hält mehr Flüssigkeit im Körper ${blQuellen(['acsm'])}. Für Kraft oder „Pump“ ist das nur plausibel, nicht direkt belegt.</p>
      <p><b>Koffein:</b> 3–6 mg/kg etwa 30–60 Min. vorher verbessern die Leistung; hier wird keine Dosis über 3 mg/kg vorgeschlagen. Training ab 17 Uhr: eher niedrig dosieren (≤ 200 mg) oder weglassen, damit der Schlaf nicht leidet ${blQuellen(['guest'])}.</p>
      <p><b>Rote-Bete-Saft (Nitrat):</b> kleine, uneinheitliche Effekte auf Wiederholungen bei Kniebeugen, keine beim Bankdrücken – nur zur Info, keine Empfehlung ${blQuellen(['tan'])}.</p></details></div>`;
}
