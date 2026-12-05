/* Fitomat-Build 202612051235 */
/* Kochschule – Modul „Ernährung & Profil“ (ab v2.0)
   Profile auf einem Gerät, Ersteinrichtung, nachvollziehbare Ziele, Tagebuch, eigene Lebensmittel, Bilder.
   Wird VOR app.js geladen; nutzt deren Funktionen (D, aendere, esc, md …) erst zur Laufzeit. Keine Server, keine KI. */
'use strict';

/* ---------- Symbole ---------- */
const ico = (n, k = '') => `<svg class="ico ${k}" aria-hidden="true"><use href="#i-${n}"/></svg>`;

/* ---------- Profile auf demselben Gerät ----------
   Jedes Profil hat eigene Speicherschlüssel. Ein Profilwechsel ist KEIN Passwortschutz. */
const PROFILE_SPEICHER = 'kochschule.profile.v1';
const AKTIV_SPEICHER = 'kochschule.aktivesProfil.v1';
function profilListe() {
  try { const l = JSON.parse(localStorage.getItem(PROFILE_SPEICHER)); if (Array.isArray(l) && l.length) return l; } catch (e) { /* */ }
  return [{ id: '', name: 'Hauptprofil' }];
}
function aktivesProfilId() { try { const a = localStorage.getItem(AKTIV_SPEICHER) || ''; return profilListe().some(p => p.id === a) ? a : ''; } catch (e) { return ''; } }
function profilName(id) { const p = profilListe().find(x => x.id === id); return p ? p.name : (id ? 'Profil „' + id + '“' : 'Hauptprofil'); }

/* ---------- Ernährungsweise, Allergene, Abneigungen ---------- */
const ALLERGENE = [['gluten', 'Gluten (Weizen, Roggen, Gerste, Hafer)'], ['krebstiere', 'Krebstiere'], ['ei', 'Eier'], ['fisch', 'Fisch'], ['erdnuss', 'Erdnüsse'], ['soja', 'Soja'], ['milch', 'Milch (inkl. Laktose)'], ['schalenfruechte', 'Schalenfrüchte (Nüsse)'], ['sellerie', 'Sellerie'], ['senf', 'Senf'], ['sesam', 'Sesam'], ['sulfite', 'Sulfite'], ['lupinen', 'Lupinen'], ['weichtiere', 'Weichtiere']];
const ALLERGEN_NAME = Object.fromEntries(ALLERGENE);
const WEISEN = [['alles', 'Alles', ''], ['ohne_schwein', 'Ohne Schwein', 'auch keine Gelatine, kein Schmalz'], ['pescetarisch', 'Pescetarisch', 'Fisch ja, kein Fleisch'], ['vegetarisch', 'Vegetarisch', 'kein Fleisch, kein Fisch'], ['vegan', 'Vegan', 'nichts Tierisches']];
const ABNEIGUNG = { 1: 'mag ich nicht so', 2: 'meide ich', 3: 'esse ich nie' };
function effektiveAusschluesse() {
  const e = D.einstellungen; const s = new Set(e.ausschluesse || []);
  const w = e.ernaehrungsweise;
  if (w === 'ohne_schwein') s.add('schwein');
  if (w === 'pescetarisch' || w === 'vegetarisch' || w === 'vegan') ['schwein', 'rind', 'gefluegel', 'gemischt'].forEach(x => s.add(x));
  if (w === 'vegetarisch' || w === 'vegan') s.add('fisch');
  return [...s];
}
/* Prüft eine Zutat gegen Profil: hart = darf nicht vorkommen; warn = Etikett prüfen; malus = Abwertung */
function zutatPruefung(z) {
  const e = D.einstellungen; const r = { hart: [], warn: [], malus: 0 };
  if (!z) return r;
  const aus = effektiveAusschluesse(); const gruppen = [z.tier_herkunft, ...(z.ausschluss_gruppen || [])];
  if (gruppen.some(g => aus.includes(g))) r.hart.push(z.name);
  if (e.ernaehrungsweise === 'vegan' && (z.vegan === false || ['milch', 'ei'].includes(z.kategorie))) r.hart.push(z.name + ' (nicht vegan)');
  for (const a of (e.allergien || [])) {
    if ((z.allergene || []).includes(a)) { const an = ALLERGEN_NAME[a] || a; r.hart.push(an.toLowerCase().startsWith(z.name.toLowerCase()) ? `${z.name} (Allergen)` : `${z.name} (${an})`); }
    else if ((z.allergene_moeglich || []).includes(a)) r.warn.push(`${z.name}: kann ${ALLERGEN_NAME[a] || a} enthalten – Etikett prüfen`);
  }
  const ab = (e.abneigungen || {})[z.id];
  if (ab === 3) r.hart.push(z.name + ' (isst du nie)'); else if (ab === 2) r.malus += 25; else if (ab === 1) r.malus += 8;
  return r;
}
function rezeptPruefung(r) {
  const erg = { hart: [], warn: [], malus: 0, abneigung: [] };
  for (const zr of r.zutaten) {
    const z = Z[zr.zutat]; if (!z) continue;
    const p = zutatPruefung(z);
    // Ausschluss über Ersatz nur, wenn die Zutat optional ist und ein Ersatz genannt ist
    if (p.hart.length && !(zr.bedarf === 'optional')) erg.hart.push(...p.hart);
    erg.warn.push(...p.warn); erg.malus += p.malus;
    const ab = (D.einstellungen.abneigungen || {})[z.id]; if (ab && ab < 3) erg.abneigung.push(z.name);
  }
  erg.hart = [...new Set(erg.hart)]; erg.warn = [...new Set(erg.warn)];
  return erg;
}

/* ---------- Ziele (Methode: Vault-Notiz „Ernährungsziele – Methode“) ---------- */
const PAL_ALLTAG = { sitzend: [1.4, 'überwiegend sitzend (Büro), sonst wenig Bewegung'], gemischt: [1.6, 'sitzend, aber zeitweise gehend oder stehend'], stehend: [1.8, 'überwiegend gehend oder stehend (z. B. Verkauf, Handwerk)'], schwer: [2.0, 'körperlich schwere Arbeit'] };
const TRAINING = { keins: [0, 'kein regelmäßiger Sport'], wenig: [0.15, '1–3 Einheiten pro Woche (30–60 Min.)'], regelmaessig: [0.3, '4–5 Einheiten pro Woche (30–60 Min.)'], viel: [null, 'mehr als 5 Einheiten oder Leistungssport'] };
const ZIELE = { aufbau: ['Muskelaufbau', 0.10], rekomposition: ['Muskelaufbau mit etwas Fettverlust (Rekomposition)', 0], halten: ['Gewicht halten', 0], abbau: ['Fettabbau', -0.10], keins: ['Nur kochen, kein Ziel', null] };
const rund = (x, s) => Math.round(x / s) * s;
function zielBerechnung(p0 = D.einstellungen.person || {}) {
  const gw = gewichtAktuell(p0); const p = gw.kg ? Object.assign({}, p0, { gewicht: gw.kg }) : p0;
  const grund = [];
  if (!p.ziel || p.ziel === 'keins') grund.push('kein Ernährungsziel gewählt');
  if (!p.alter) grund.push('Alter fehlt (die DGE-Formel braucht es).'); else if (!(p.alter >= 19)) grund.push('Die automatische Formel gilt nur für Erwachsene ab 19 Jahren.');
  if (p.geschlecht !== 'w' && p.geschlecht !== 'm') grund.push('Die DGE-Formel unterscheidet Frauen und Männer – ohne diese Angabe bitte Ziele manuell eintragen.');
  if (!(p.gewicht > 30 && p.gewicht < 300)) grund.push('Körpergewicht fehlt.');
  if (p.besonders) grund.push('Bei Schwangerschaft, Stillzeit oder Erkrankungen rechnet die App nicht automatisch – bitte manuell und ggf. mit Fachberatung.');
  if (p.training === 'viel') grund.push('Für sehr viel Training bzw. Leistungssport gibt es hier keine Standardformel – bitte manuell.');
  if (!p.alltag) grund.push('Alltagsaktivität fehlt.');
  if (grund.length) return { ok: false, grund };
  const ree = (0.047 * p.gewicht + (p.geschlecht === 'm' ? 1.009 : 0) - 0.01452 * p.alter + 3.21) * 239;
  const palA = PAL_ALLTAG[p.alltag][0]; const tr = trainingAngaben(p);
  if (tr.art === 'leistung') return { ok: false, grund: ['Für Leistungssport bzw. sehr viel Training gibt es hier keine Standardformel – bitte manuell.'] };
  // Training einmal und passend zur Art anrechnen: Kraft netto nach Compendium 2024 (Code 02054, 3,5 MET), Ausdauer/anstrengender Sport als DGE-PAL-Zuschlag
  let trKcal = 0, palT = 0, trText = 'kein regelmäßiges Training';
  if (tr.art === 'kraft' && tr.n > 0) { trKcal = (3.5 - 1) * p.gewicht * (tr.min / 60) * tr.n / 7; trText = `Krafttraining ${zahlDE(tr.n, 1)} × ${tr.min} Min./Woche: (3,5 − 1) MET × ${p.gewicht} kg × ${zahlDE(tr.min / 60, 2)} h × ${zahlDE(tr.n, 1)} ÷ 7 ≈ +${Math.round(trKcal)} kcal/Tag (Compendium 2024, Code 02054; Ruheanteil abgezogen)`; }
  else if (tr.art === 'ausdauer' && tr.n > 0) { palT = tr.n >= 4 ? 0.3 : 0.15; trKcal = ree * palT; trText = `Ausdauer/anstrengender Sport ${zahlDE(tr.n, 1)}×/Woche: +${palT.toLocaleString('de-DE')} PAL ≈ +${Math.round(trKcal)} kcal/Tag (DGE-Zuschlag${tr.n < 4 ? ', anteilig – eigene Festlegung' : ''})`; }
  else if ((tr.art === 'kraft' || tr.art === 'ausdauer') && !(tr.n > 0)) trText = 'Trainingsart angegeben, aber ohne Einheiten pro Woche – deshalb nicht angerechnet. Bitte unter „Angaben ändern“ ergänzen';
  else if (tr.art === 'unklar') { const alsKraft = (3.5 - 1) * p.gewicht * (tr.min / 60) * tr.n / 7; const alsAusd = ree * (tr.n >= 4 ? 0.3 : 0.15); trText = `Trainingsart unbekannt (ältere Angabe ohne Art) – deshalb NICHT angerechnet. Als Krafttraining wären es etwa +${Math.round(alsKraft)} kcal/Tag, als Ausdauer etwa +${Math.round(alsAusd)} kcal/Tag. Bitte unter „Angaben ändern“ Art, Einheiten und Minuten eintragen`; }
  const alltagKcal = ree * palA; const gesamt = alltagKcal + trKcal; const pal = Math.round(gesamt / ree * 100) / 100;
  const zf = ZIELE[p.ziel][1]; const abbauKcal = p.ziel === 'abbau' && p.defizit_kcal ? Number(p.defizit_kcal) : null; const abbauStufe = p.ziel === 'abbau' && !abbauKcal ? (p.defizit || 0.10) : null;
  // 2.37 Rekomposition: Energie etwa beim Erhaltungsbedarf, wählbar 0 bis −250 kcal
  const rekompKcal = p.ziel === 'rekomposition' ? Math.max(0, Math.min(250, Number(p.rekomp_kcal) || 0)) : 0;
  const kcal = p.ziel === 'abbau' ? rund(abbauKcal ? gesamt - abbauKcal : gesamt * (1 - abbauStufe), 50) : p.ziel === 'rekomposition' ? rund(gesamt - rekompKcal, 50) : rund(gesamt * (1 + zf), 50);
  let bezug = p.gewicht, bezugText = 'aktuelles Körpergewicht';
  if (p.groesse > 120 && p.protein_bezug !== 'aktuell') { const bmi = p.gewicht / Math.pow(p.groesse / 100, 2); if (bmi > 25) { bezug = 25 * Math.pow(p.groesse / 100, 2); bezugText = `Gewicht bei BMI 25 (${Math.round(bezug)} kg), weil die DGE bei Übergewicht das Normalgewicht zugrunde legt${istKraft(p) ? ' – für die ISSN-Spanne hier ebenso vorsichtig übernommen (eigene Festlegung)' : ''}`; } }
  const bmiWert = p.groesse > 120 ? p.gewicht / Math.pow(p.groesse / 100, 2) : null;
  let gkg, protQuelle;
  if (p.ziel === 'rekomposition') { gkg = 1.8; protQuelle = 'Rekomposition: 1,8–2,0 g/kg (eigene Festlegung im oberen Teil der ISSN-Spanne 1,4–2,0 g/kg für Trainierende; Konzept Rekomposition: Barakat et al. 2020, Strength and Conditioning Journal 42(5):7–21). Gerechnet wird mit dem unteren Wert 1,8' + (istKraft(p) ? '' : ' – Rekomposition setzt regelmäßiges Krafttraining voraus'); }
  else if (istKraft(p) && p.ziel === 'aufbau') { gkg = 1.6; protQuelle = 'ISSN: 1,4–2,0 g/kg für Trainierende (Aufbau: 1,6)'; }
  else if (istKraft(p) && p.ziel === 'abbau') { gkg = 2.0; protQuelle = 'ISSN: 1,4–2,0 g/kg, im Defizit oberes Ende (2,0)'; }
  else if (istKraft(p)) { gkg = 1.4; protQuelle = 'ISSN: 1,4–2,0 g/kg für Trainierende (Erhalt: 1,4)'; }
  else { gkg = p.alter >= 65 ? 1.0 : 0.8; protQuelle = p.alter >= 65 ? 'DGE: 1,0 g/kg ab 65 Jahren (Schätzwert)' : 'DGE: 0,8 g/kg (Breitensport braucht laut DGE keine erhöhte Zufuhr)'; }
  // Eigene Wahl (nur bei Krafttraining angeboten): überschreibt den Standardfaktor, Rechenweg bleibt sichtbar
  const eigenGkg = (istKraft(p) || p.ziel === 'rekomposition') && Number(p.protein_gkg) >= 1.2 && Number(p.protein_gkg) <= 3 ? Number(p.protein_gkg) : null;
  if (eigenGkg) { protQuelle = `eigene Wahl ${zahlDE(eigenGkg, 1)} g/kg (Standard wäre ${zahlDE(gkg, 1)}). Einordnung: Der Muskelzuwachs flacht in Studien ab etwa 1,6 g/kg ab (Morton 2018, obere Grenze des Vertrauensbereichs ≈ 2,2); im Defizit liegen höhere Werte im untersuchten, unbedenklichen Bereich für Gesunde`; gkg = eigenGkg; }
  const protein = rund(gkg * bezug, 5);
  const fettAnteil = pal >= 1.7 ? 0.35 : 0.30;
  const fett = rund(kcal * fettAnteil / 9, 5);
  const kh = Math.max(0, rund((kcal - protein * 4 - fett * 9) / 4, 5));
  const khAnteil = Math.round(kh * 4 / kcal * 100);
  const schritte = [
    `Ruheenergieverbrauch (DGE-Formel, ${p.geschlecht === 'm' ? 'Männer' : 'Frauen'}): (0,047 × ${p.gewicht} kg${p.geschlecht === 'm' ? ' + 1,009' : ''} − 0,01452 × ${p.alter} J. + 3,21) × 239 ≈ ${Math.round(ree)} kcal`,
    `Alltag ohne Sport: PAL ${palA.toLocaleString('de-DE')} (${PAL_ALLTAG[p.alltag][1]}) → ${Math.round(ree)} × ${palA.toLocaleString('de-DE')} ≈ ${Math.round(alltagKcal)} kcal`,
    `Training: ${trText}.${tr.alt ? ' Hinweis: aus älteren Angaben übernommen (Einheiten/Minuten geschätzt) – bitte unter „Angaben ändern“ prüfen.' : ''} Training wird nur einmal angerechnet.`,
    `Geschätzter Erhaltungsbedarf ≈ ${Math.round(alltagKcal)} + ${Math.round(trKcal)} ≈ ${Math.round(gesamt)} kcal (entspricht PAL ${pal.toLocaleString('de-DE')}). Schon ±0,1 PAL verschieben das um etwa ±${Math.round(ree * 0.1)} kcal – realistisch ist eher eine Spanne von ${rund(gesamt - ree * 0.15, 50).toLocaleString('de-DE')} bis ${rund(gesamt + ree * 0.15, 50).toLocaleString('de-DE')} kcal.`,
    ...(p.alltag === 'sitzend' && trKcal > 0 ? [`Warum andere Rechner oft höher liegen: Viele setzen bei Büroarbeit mit Sport pauschal PAL 1,6 an. Mit PAL 1,6 plus demselben Training wären es ≈ ${Math.round(ree * 1.6 + trKcal)} kcal – das Training stünde dann zum Teil doppelt drin (einmal im PAL, einmal als Zuschlag). Hier zählt es nur einmal.`] : []),
    ...(() => { const pl = typeof trDaten === 'function' ? arr(trDaten().plaene).find(x => x.aktiv) : null; const n = pl ? pl.einheiten.length : 0; return pl && tr.art === 'kraft' && n && n !== tr.n ? [`Abgleich: Dein aktiver Trainingsplan „${pl.name}“ hat ${n} Einheiten pro Woche, gerechnet wird mit ${zahlDE(tr.n, 1)} (unter „Angaben ändern“ anpassen).`] : []; })(),
    p.ziel === 'rekomposition' ? `Ziel „Rekomposition“ (Muskelaufbau mit etwas Fettverlust): Energie etwa beim Erhaltungsbedarf${rekompKcal ? `, −${rekompKcal} kcal (selbst gewählt)` : ''} – Muskelaufbau bei gleichzeitigem Fettverlust ist auch bei Trainierten beschrieben (Barakat et al. 2020); Voraussetzung sind Krafttraining und viel Protein.` : p.ziel === 'halten' ? 'Ziel „Gewicht halten“: keine Anpassung.' : p.ziel === 'aufbau' ? 'Ziel „Muskelaufbau“: +10 % (unteres Ende der Spanne 10–20 % aus einer Übersichtsarbeit zur Aufbauphase).' : abbauKcal ? `Ziel „Fettabbau“: −${abbauKcal} kcal (selbst gewähltes kleines Defizit).` : `Ziel „Fettabbau“: −${Math.round(abbauStufe * 100)} % (vorsichtiger Startwert, eigener Vorschlag).`,
    `Energieziel ≈ ${kcal.toLocaleString('de-DE')} kcal (auf 50 gerundet – genauer lässt es sich nicht schätzen). Das ist ein berechneter Startwert; der tatsächliche Bedarf zeigt sich erst am Gewichtsverlauf.`,
    `Protein: ${gkg.toLocaleString('de-DE')} g/kg × ${Math.round(bezug)} kg (${bezugText}) ≈ ${protein} g – ${protQuelle}.`,
    `Fett: ${Math.round(fettAnteil * 100)} % der Energie (DGE-Richtwert${fettAnteil > 0.3 ? ' für körperlich Aktive' : ''}) ≈ ${fett} g.`,
    `Kohlenhydrate: Rest der Energie ≈ ${kh} g (${khAnteil} % der Energie).`,
    'Ballaststoffe: mindestens 30 g (DGE-Richtwert für Erwachsene).',
    ...(bmiWert && bmiWert >= 30 ? ['Grenze: Bei deutlichem Übergewicht (BMI ≥ 30) schätzen Formeln für den Energiebedarf erfahrungsgemäß ungenauer; der Verlauf des Körpergewichts über einige Wochen ist der bessere Maßstab. Ärztliche oder ernährungsfachliche Begleitung ist sinnvoll (Hinweis, ungeprüft).'] : [])
  ];
  schritte.unshift(`Gewicht: ${zahlDE(p.gewicht, 1)} kg (${gw.quelle || 'Profilangabe'}).`);
  return { ok: true, ree, pal, gesamt, alltagKcal, trKcal, kcal, protein, fett, kh, ballaststoffe: 30, khAnteil, schritte, tr, gewicht: p.gewicht, gewichtQuelle: gw.quelle };
}
/* Trainingsangaben; ältere Profile (nur Stufe „wenig/regelmäßig“) werden mit Annahmen übersetzt und als solche gekennzeichnet */
// 2.36: Krafttraining für den Proteinbedarf folgt aus der Trainingsart (überwiegend Kraft = ja); das Häkchen gibt es nur noch
// zusätzlich für Ausdauer-Sportler, die auch regelmäßig Kraft trainieren. Behebt: Auswahl „Krafttraining“ ohne Häkchen → 0,8 g/kg.
function istKraft(p) { return !!p && (p.kraft === true || (p.training_art === 'kraft' && p.kraft_nein !== true)); }
function trainingAngaben(p) {
  if (p.training_art) return { art: p.training_art, n: Number(p.training_einheiten) || 0, min: Number(p.training_minuten) || 60, alt: false };
  const t = p.training || 'keins'; if (t === 'keins') return { art: 'keins', n: 0, min: 0, alt: false }; if (t === 'viel') return { art: 'leistung', n: 6, min: 60, alt: true };
  // Ohne Kraft-Häkchen ist die Art unbekannt – früher wurde dann „Ausdauer“ (+0,15/+0,3 PAL) angenommen, was den Bedarf deutlich erhöhen kann
  return { art: p.kraft ? 'kraft' : 'unklar', n: t === 'wenig' ? 2 : 4.5, min: 60, alt: true };
}
/* Wirksame Ziele: berechnet, manuell oder keine */
/* 2.28: Berechnete Ziele werden beim Übernehmen festgehalten (Erhaltung, Alltag, Training, Ziel, Makros, Gewicht, Datum).
   Ändern sich Gewicht, Angaben oder Formel, zeigt „Ziele“ eine Vorschau – überschrieben wird nur nach Bestätigung. */
function zielSchnappschuss(b, alt) { const s = { datum: heute(), kcal: b.kcal, protein: b.protein, fett: b.fett, kh: b.kh, ballaststoffe: b.ballaststoffe, erhaltung: Math.round(b.gesamt), alltag: Math.round(b.alltagKcal), training: Math.round(b.trKcal), ruhe: Math.round(b.ree), gewicht: b.gewicht, gewicht_quelle: b.gewichtQuelle };
  // 2.45: übernommene Nachsteuerung aus dem Wochenrückblick bleibt bei einer Neuberechnung erhalten (geht in die Kohlenhydrate)
  const n = alt && Number(alt.nachgesteuert) || 0; if (n) Object.assign(s, { kcal: s.kcal + n, kh: Math.max(0, s.kh + Math.round(n / 4)), nachgesteuert: n, nachgesteuert_am: alt.nachgesteuert_am }); return s; }
/* 2.41 (A): „Verteilung anpassen“ – kcal berechnet oder eigen, Protein g/kg (Bezug wählbar) oder Gramm, Fett % oder Gramm, KH = Rest.
   Optional Trainings-/Ruhetag: an gewählten Wochentagen +kcal, sonst −kcal; die Differenz geht in die Kohlenhydrate. */
const VERTEILUNG_STANDARD = { kcal_art: 'berechnet', kcal: null, protein_art: 'gkg', gkg: 2.0, bezug: 'aktuell', protein_g: null, fett_art: 'prozent', fett_prozent: 30, fett_g: null, ballaststoffe: 30, trainingstag: { an: false, plus: 200, minus: 200, tage: [1, 2, 4, 5] } };
function verteilungBerechnen(v0, tag) {
  const v = Object.assign({}, VERTEILUNG_STANDARD, v0 || {}); const p = D.einstellungen.person || {}; let b = { ok: false }; if (v.kcal_art !== 'eigen') { try { b = zielBerechnung(); } catch (e) { b = { ok: false }; } }
  const gw = gewichtAktuell(p).kg || Number(p.gewicht) || null; const h = Number(p.groesse) > 120 ? Number(p.groesse) / 100 : null;
  const basisKcal = v.kcal_art === 'eigen' ? Number(v.kcal) || null : (b.ok ? b.kcal : null);
  if (!basisKcal) return { ok: false, grund: v.kcal_art === 'eigen' ? 'Eigene kcal-Zahl fehlt.' : 'Für berechnete kcal fehlen Angaben (Profil › Angaben ändern) – oder eine eigene Zahl eintragen.' };
  const bmi25 = h && gw && gw / (h * h) > 25 ? Math.round(25 * h * h) : null; const bezugKg = v.bezug === 'bmi25' && bmi25 ? bmi25 : gw;
  const protein = v.protein_art === 'gramm' ? Number(v.protein_g) || 0 : bezugKg ? Math.round(Number(v.gkg) * bezugKg / 5) * 5 : 0;
  if (!protein) return { ok: false, grund: v.protein_art === 'gramm' ? 'Protein in Gramm fehlt.' : 'Für g/kg fehlt das Körpergewicht.' };
  const tt = v.trainingstag || {}; let delta = 0, tagArt = null;
  if (tt.an && tag) { const wd = new Date(tag + 'T12:00:00').getDay(); const tr = arr(tt.tage).map(Number).includes(wd); delta = tr ? Number(tt.plus) || 0 : -(Number(tt.minus) || 0); tagArt = tr ? 'Trainingstag' : 'Ruhetag'; }
  const kcal = basisKcal + delta;
  const fett = v.fett_art === 'gramm' ? Number(v.fett_g) || 0 : Math.round(basisKcal * (Number(v.fett_prozent) || 30) / 100 / 9);
  const kh = Math.round((kcal - protein * 4 - fett * 9) / 4);
  return { ok: true, kcal: Math.round(kcal), basisKcal, protein, fett, kh: Math.max(0, kh), khRoh: kh, ballaststoffe: Number(v.ballaststoffe) || 30, bezugKg, bmi25, gkgEff: gw ? Math.round(protein / gw * 10) / 10 : null, fettProzent: Math.round(fett * 9 / kcal * 100), khProzent: Math.round(Math.max(0, kh) * 4 / kcal * 100), tagArt, delta, warnKh: kh < 100 };
}
function aktuelleZiele(tag) {
  const z = D.einstellungen.ziele || {};
  if (z.modus === 'verteilung') { const r = verteilungBerechnen(z.verteilung, tag || null); return r.ok ? { herkunft: 'verteilung', kcal: r.kcal, protein: r.protein, fett: r.fett, kh: r.kh, ballaststoffe: r.ballaststoffe, tagArt: r.tagArt } : null; }
  if (z.modus === 'manuell') { const m = z.manuell || {}; return Object.values(m).some(v => v != null && v !== '') ? Object.assign({ herkunft: 'manuell' }, m) : null; }
  if (z.modus === 'auto' && !z.festgelegt) { const b0 = zielBerechnung(); if (b0.ok) z.festgelegt = zielSchnappschuss(b0); }   // bisherige automatische Ziele einmalig festhalten
  if (z.modus === 'auto') { if (z.festgelegt && z.festgelegt.kcal) { const f = z.festgelegt; return { herkunft: 'berechnet', kcal: f.kcal, protein: f.protein, fett: f.fett, kh: f.kh, ballaststoffe: f.ballaststoffe, stand: f.datum }; }
    const b = zielBerechnung(); return b.ok ? { herkunft: 'berechnet', kcal: b.kcal, protein: b.protein, fett: b.fett, kh: b.kh, ballaststoffe: b.ballaststoffe } : null; }
  return null;
}
// Abweichung der heutigen Berechnung vom übernommenen Stand (für die Vorschau)
function zielAbweichung() { const z = D.einstellungen.ziele || {}; if (z.modus !== 'auto' || !z.festgelegt) return null; const b = zielBerechnung(); if (!b.ok) return null; const f = z.festgelegt;
  if (f.verworfen_kcal === b.kcal) return null;   // genau diese neue Berechnung wurde schon abgelehnt
  const fk = f.kcal - (Number(f.nachgesteuert) || 0);   // 2.45: Nachsteuerung aus dem Wochenrückblick ist keine Abweichung
  return Math.abs(b.kcal - fk) >= 50 || Math.abs(b.protein - f.protein) >= 5 ? { b, f } : null; }
// Gewicht für Berechnungen: neuester ausdrücklich erfasster Wert (Training › Körpergewicht) vor der früheren Profilangabe
function gewichtAktuell(p) { const kg = arr((D.training || {}).koerpergewicht).filter(x => Number(x.kg) > 30).sort((a, b) => b.datum.localeCompare(a.datum))[0];
  if (kg && (!p.gewicht_datum || kg.datum >= p.gewicht_datum)) return { kg: Number(kg.kg), quelle: `zuletzt erfasst am ${datumDE(kg.datum)}` };
  return p.gewicht ? { kg: Number(p.gewicht), quelle: p.gewicht_hinweis || 'Profilangabe' } : { kg: null, quelle: '' }; }

/* ---------- Bilder: Foto mit Nachweis oder gestaltete Alternative ---------- */
function kurztitel(t) { return String(t).split(/ – | mit | und | aus /)[0]; }
/* Nachweis nach den Creative-Commons-Bedingungen: Urheber, Lizenz mit Link, Quelle, Hinweis auf Änderung */
function bildNachweisHtml(m) {
  const a = (url, t) => url && /^https:\/\//.test(url) ? `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(t)}</a>` : esc(t);
  return `Foto: ${esc(m.bild_autor || 'unbekannt')} · ${a(m.bild_lizenz_url, m.bild_lizenz || 'Lizenz unbekannt')} · ${a(m.bild_quelle, 'Wikimedia Commons')} · verkleinert · Beispielfoto aus einer freien Bildsammlung, nicht nach diesem Rezept gekocht${m.bild_hinweis ? ' · ' + esc(m.bild_hinweis) : ''}`;
}
function bildHtml(r, art = 'karte') {
  const m = r.meta || {}; const hero = art === 'hero';
  if (m.bild) {
    const nachweis = `Foto: ${esc(m.bild_autor || 'unbekannt')}${m.bild_lizenz ? ', ' + esc(m.bild_lizenz) : ''}`;
    return `<figure class="bildrahmen ${hero ? 'hero' : ''}" style="margin:0"><img src="bilder/${esc(m.bild)}" alt="Beispielfoto: ${esc(r.titel)}" loading="${hero ? 'eager' : 'lazy'}" decoding="async" onerror="this.parentNode.classList.add('foto-offline'); this.remove()">
      <figcaption class="bildnachweis">${hero ? bildNachweisHtml(m) : nachweis}</figcaption></figure>`;
  }
  // 2.44 (B4): ruhiger Platzhalter – Farbfläche je Bereich, Kategorie-Symbol, Kurztitel. Bewusst keine generierten „Fotos“.
  const sym = ['salat', 'vorspeise'].includes(m.bereich) ? 'blatt' : ['dessert', 'backen', 'snack'].includes(m.bereich) ? 'portion' : m.bereich === 'getraenk' ? 'glas' : 'teller';
  return `<div class="bildrahmen ${hero ? 'hero' : ''} b-${esc(m.bereich || '')}" role="img" aria-label="Kein Foto vorhanden: ${esc(r.titel)}"><div class="teller"><span>${esc(kurztitel(r.titel))}</span><small>${ico(sym, 'klein')} ${esc(BEREICH_NAME[m.bereich] || '')}</small></div></div>`;
}

/* ---------- Ersteinrichtung (überspringbar, jederzeit bearbeitbar) ---------- */
const EINR_SCHRITTE = ['Ziel', 'Körper', 'Aktivität', 'Essen', 'Küche'];
/* 2.42 (E): Geräte – Schnellwahl „Normale Küche“ (Grundausstattung vorab angehakt, man nimmt weg, was fehlt), „Kleine Küche / Unterkunft“,
   „Ich wähle selbst“. Seltenes zugeklappt unter „Weitere Geräte“. Eine schon gespeicherte Auswahl bleibt genau so. */
// 2.42.1: nur echte Geräte sind wählbar; Grundausstattung (Messer, Brett, Schüssel, Sieb, Pfanne, Topf …) gilt immer als vorhanden
const GERAETE_GRUND = ['kochfeld', 'backofen', 'wasserkocher'];
const GERAETE_KLEIN = ['wasserkocher', 'mikrowelle', 'heissluftfritteuse', 'reiskocher'];
function geraeteWahlHtml(e) {
  const gespeichert = Array.isArray(e.geraete) ? e.geraete : null; const echte = ECHTE_GERAETE.filter(g => g !== 'puerierstab');
  const wahl = gespeichert ? 'eigen' : 'normal'; const an = new Set(gespeichert || GERAETE_GRUND); if (an.has('puerierstab')) an.add('mixer');
  const haupt = ['kochfeld', 'backofen', 'mikrowelle', 'wasserkocher']; const weitere = echte.filter(g => !haupt.includes(g)); const weitereAn = weitere.filter(g => an.has(g)).length;
  const chip = g => `<label class="filterchip ger-chip"><input type="checkbox" name="ger" value="${esc(g)}" ${an.has(g) ? 'checked' : ''}> ${esc(g === 'mixer' ? 'Mixer/Pürierstab' : GERAETE[g] || g)}</label>`;
  return `<fieldset class="ger-wahl"><legend>Deine Küche</legend>
    <div class="segment klein ger-schnell" role="radiogroup" aria-label="Schnellwahl Küche">${[['normal', 'Normale Küche'], ['klein', 'Kleine Küche / Unterkunft'], ['eigen', 'Ich wähle selbst']].map(([k, n]) => `<label class="${wahl === k ? 'an' : ''}"><input type="radio" name="ger_wahl" value="${k}" ${wahl === k ? 'checked' : ''}> ${n}</label>`).join('')}</div>
    <p class="leise klein" style="margin:4px 0"><b>Grundausstattung (immer da):</b> Messer, Brett, Schüsseln, Sieb, Pfanne, Topf mit Deckel, Backblech, Reibe … Wähle nur die Geräte – Rezepte, die ein fehlendes Gerät brauchen, werden ausgeblendet.</p>
    <div class="chips-wrap ger-grund">${haupt.map(chip).join('')}</div>
    <details class="ger-weitere"${weitereAn ? ' open' : ''}><summary>Weitere Geräte${weitereAn ? ` (${weitereAn} gewählt)` : ''}</summary><div class="chips-wrap">${weitere.map(chip).join('')}</div></details></fieldset>`;
}
document.addEventListener('change', ev => { const r = ev.target; if (r.name !== 'ger_wahl') return; const f = r.form; if (!f) return;
  const set = r.value === 'normal' ? GERAETE_GRUND : r.value === 'klein' ? GERAETE_KLEIN : null;
  f.querySelectorAll('.ger-schnell label').forEach(l => l.classList.toggle('an', l.contains(r)));
  if (set) f.querySelectorAll('input[name="ger"]').forEach(c => { c.checked = set.includes(c.value); });
  const d = f.querySelector('.ger-weitere'); if (d && r.value === 'klein') d.open = true; });
let einrSchritt = 0;
function vEinrichtung(teil) {
  const e = D.einstellungen; const p = e.person || {};
  if (teil != null && !isNaN(Number(teil))) einrSchritt = Math.max(0, Math.min(EINR_SCHRITTE.length - 1, Number(teil)));
  const s = einrSchritt;
  const radio = (name, wert, titel, unter = '', aktiv) => `<label><input type="radio" name="${name}" value="${esc(wert)}" ${aktiv ? 'checked' : ''}><span>${esc(titel)}${unter ? `<small>${esc(unter)}</small>` : ''}</span></label>`;
  const teile = [
    `<fieldset><legend>Was möchtest du mit der App?</legend><div class="wahl">
      ${radio('ziel', 'aufbau', 'Muskelaufbau', 'mit leichtem Energieüberschuss', p.ziel === 'aufbau')}${radio('ziel', 'rekomposition', 'Muskelaufbau mit etwas Fettverlust', 'Rekomposition: Energie etwa wie Bedarf, viel Protein', p.ziel === 'rekomposition')}${radio('ziel', 'halten', 'Gewicht halten', '', p.ziel === 'halten')}
      ${radio('ziel', 'abbau', 'Fettabbau', 'mit moderatem Defizit', p.ziel === 'abbau')}${radio('ziel', 'keins', 'Nur kochen', 'ohne Ernährungsziele', p.ziel === 'keins' || !p.ziel)}</div>
      <p class="leise klein">Ziele lassen sich jederzeit ändern oder ganz von Hand festlegen. Ohne Ziel funktioniert alles außer dem Zielvergleich.</p></fieldset>`,
    `<fieldset><legend>Angaben für die Berechnung <span class="leise klein">(optional)</span></legend>
      <p class="leise klein">Nur für die Schätzung deines Energiebedarfs nach der DGE-Formel. Die Daten bleiben auf diesem Gerät.</p>
      <div class="zeile"><label class="feld"><span>Alter</span><input type="number" name="alter" min="10" max="110" value="${esc(p.alter || '')}" inputmode="numeric" style="width:6em"></label>
      <label class="feld"><span>Gewicht (kg)</span><input type="number" name="gewicht" min="30" max="300" step="0.1" value="${esc(p.gewicht || '')}" inputmode="decimal" style="width:7em"></label>
      <label class="feld"><span>Größe (cm)</span><input type="number" name="groesse" min="120" max="230" value="${esc(p.groesse || '')}" inputmode="numeric" style="width:7em"><small>für den Protein-Bezug bei BMI > 25</small></label></div>
      <span class="leise klein">Die DGE-Formel rechnet getrennt für</span><div class="wahl" style="margin-top:6px">${radio('geschlecht', 'w', 'Frauen', '', p.geschlecht === 'w')}${radio('geschlecht', 'm', 'Männer', '', p.geschlecht === 'm')}${radio('geschlecht', 'k', 'Keine Angabe', 'dann Ziele von Hand', p.geschlecht === 'k')}</div>
      <label style="margin-top:12px"><input type="checkbox" name="besonders" ${p.besonders ? 'checked' : ''}> Schwanger, stillend oder eine Erkrankung, die die Ernährung betrifft</label>
      <p class="leise klein">Dann rechnet die App nicht automatisch – Rezepte und Tagebuch funktionieren trotzdem.</p></fieldset>`,
    `<fieldset><legend>Alltag – ohne Sport</legend><div class="wahl">${Object.entries(PAL_ALLTAG).map(([k, [, t]]) => radio('alltag', k, t, '', p.alltag === k)).join('')}</div></fieldset>
     <fieldset><legend>Training – getrennt erfasst</legend>${(() => { const tr = trainingAngaben(p); return `<div class="wahl">${[['keins', 'kein regelmäßiges Training', ''], ['kraft', 'überwiegend Krafttraining', 'Gerätetraining, Hanteln, Körpergewicht'], ['ausdauer', 'überwiegend Ausdauer oder anstrengender Sport', 'Laufen, Rad, Mannschaftssport'], ['leistung', 'Leistungssport', 'dann Ziele von Hand']].map(([k, t, u]) => radio('training_art', k, t, u, tr.art === k)).join('')}</div>
      <div class="zeile"><label class="feld"><span>Einheiten pro Woche</span><input type="number" name="training_einheiten" min="0" max="14" step="0.5" inputmode="decimal" value="${esc(tr.alt ? '' : (p.training_einheiten ?? ''))}" placeholder="${tr.alt ? zahlDE(tr.n, 1) : ''}" style="width:6em"></label><label class="feld"><span>Minuten je Einheit</span><input type="number" name="training_minuten" min="10" max="240" step="5" inputmode="numeric" value="${esc(tr.alt ? '' : (p.training_minuten ?? ''))}" placeholder="${tr.alt ? tr.min : '60'}" style="width:6em"></label></div>`; })()}
      <label class="einr-kraft-zusatz" style="margin-top:12px"><input type="checkbox" name="kraft" ${p.kraft && p.training_art !== 'kraft' ? 'checked' : ''}> Zusätzlich regelmäßig Krafttraining <small class="leise">(nur bei Ausdauer wichtig – erhöht den Proteinbedarf; bei „überwiegend Krafttraining“ ist das schon berücksichtigt)</small></label>
      <p class="leise klein">Training wird nur einmal angerechnet: Krafttraining über den Energieumsatz laut Compendium of Physical Activities (Pausen eingerechnet), Ausdauer über den DGE-Zuschlag. Schritte im Alltag gehören zur Alltagsaktivität oben.</p></fieldset>`,
    `<fieldset><legend>Ernährungsweise</legend><div class="wahl">${WEISEN.map(([k, t, u]) => radio('weise', k, t, u, (e.ernaehrungsweise || 'alles') === k)).join('')}</div></fieldset>
     <fieldset><legend>Nico-Modus</legend><label><input type="checkbox" name="nico" ${e.nico && e.nico.an ? 'checked' : ''}> <b>Nico-Modus</b> – ich esse sehr wählerisch und will es einfach</label>
      <p class="leise klein">Du tippst an, was du gern isst („Das esse ich“). Vorschläge kommen dann nur von dieser Liste, auf „Heute“ gibt es große Ein-Tipp-Knöpfe, keine Bewertungen. Jederzeit abschaltbar, ohne Datenverlust.</p></fieldset>
     <fieldset><legend>Allergien und Unverträglichkeiten</legend><p class="leise klein">Werden als <b>harte Filter</b> behandelt. Grundlage sind Zutatenarten; bei gekauften Produkten zählt immer das Etikett – die App garantiert keine Verträglichkeit.</p>
      <div class="wahl">${ALLERGENE.map(([k, t]) => `<label><input type="checkbox" name="allergie" value="${k}" ${(e.allergien || []).includes(k) ? 'checked' : ''}><span>${esc(t)}</span></label>`).join('')}</div></fieldset>
     <fieldset><legend>Abneigungen</legend><p class="leise klein">„esse ich nie“ blendet Rezepte aus, die anderen Stufen sortieren nur nach hinten.</p>
      <div id="abneigungen">${Object.entries(e.abneigungen || {}).map(([zid, st]) => abneigungZeile(zid, st)).join('')}</div>
      <div class="zeile"><label class="feld" style="flex:1 1 180px"><span>Zutat</span><input id="abneigung-neu" list="zutaten-liste-e" placeholder="z. B. Kapern"></label><button type="button" data-a="abneigung-add">Hinzufügen</button></div>
      <datalist id="zutaten-liste-e">${K.zutaten.map(z => `<option value="${esc(z.name)}">`).join('')}</datalist></fieldset>`,
    geraeteWahlHtml(e) + `
     ${einrZielVorschauHtml()}
     <fieldset><legend>Optional</legend><div class="zeile">
      <label class="feld"><span>Budget pro Portion</span><select name="budget"><option value="">egal</option>${['günstig', 'mittel', 'darf mehr kosten'].map(b => `<option ${e.budget === b ? 'selected' : ''}>${b}</option>`).join('')}</select></label>
      <label class="feld"><span>Typische Kochzeit an Werktagen</span><select name="kochzeit"><option value="">egal</option>${[20, 30, 45, 60, 90].map(n => `<option value="${n}" ${String(e.kochzeit) === String(n) ? 'selected' : ''}>bis ${n} Min.</option>`).join('')}</select></label></div></fieldset>`
  ];
  return `<div class="einrichtung"><p class="leise klein">Einrichtung · Schritt ${s + 1} von ${EINR_SCHRITTE.length} · ${esc(EINR_SCHRITTE[s])}</p>
    <div class="schritte-anzeige">${EINR_SCHRITTE.map((_, i) => `<i class="${i <= s ? 'an' : ''}"></i>`).join('')}</div>
    <h1>${s === 0 ? 'Willkommen bei Fitomat' : esc(EINR_SCHRITTE[s])}</h1>
    ${s === 0 ? '<p class="unterzeile">Ein paar kurze Fragen, damit Vorschläge und Ziele zu dir passen. Alles ist optional und später unter Profil änderbar.</p>' : ''}
    <form id="einr-form">${teile[s]}
    <div class="knopfreihe">${s > 0 ? '<button type="button" data-a="einr-zurueck">' + ico('zurueck', 'klein') + ' Zurück</button>' : ''}
      <button type="submit" class="haupt">${s < EINR_SCHRITTE.length - 1 ? 'Weiter' : 'Fertig'}</button>
      <button type="button" class="still" data-a="einr-ueberspringen">Einrichtung überspringen</button></div></form>
    <p class="leise klein">Hinweis: Deine Angaben liegen nur auf diesem Gerät, in diesem Profil. Es gibt kein Konto und keinen Abgleich mit anderen Geräten.</p></div>`;
}
// 2.36: Ziel-Zusammenfassung im letzten Einrichtungsschritt – damit Ausreißer (z. B. 0,8 g/kg Protein bei Krafttraining) sofort auffallen
function einrZielVorschauHtml() {
  const p = D.einstellungen.person || {}; if (!p.ziel || p.ziel === 'keins') return '';
  const b = zielBerechnung(); if (!b.ok) return `<fieldset class="einr-ziele"><legend>Deine Ziele</legend><p class="klein">${esc((b.grund || ['Für eine Berechnung fehlen Angaben.']).join(' '))} Ziele kannst du danach unter Profil › Ziele von Hand festlegen.</p></fieldset>`;
  const gkg = b.gewicht ? Math.round(b.protein / b.gewicht * 10) / 10 : null; const kraft = istKraft(p);
  return `<fieldset class="einr-ziele"><legend>Deine Ziele (Vorschau)</legend><dl class="kosten-liste">
    <dt>Energie</dt><dd><b>${zahlDE(b.kcal)} kcal</b> <span class="leise klein">– ${p.ziel === 'aufbau' ? 'Erhaltung + 10 % für Muskelaufbau' : p.ziel === 'abbau' ? 'Erhaltung minus Defizit' : p.ziel === 'rekomposition' ? 'etwa Erhaltung (Rekomposition)' : 'Erhaltung'}</span></dd>
    <dt>Protein</dt><dd><b>${zahlDE(b.protein)} g</b>${gkg ? ` (${zahlDE(gkg, 1)} g/kg)` : ''} <span class="leise klein">– ${p.ziel === 'rekomposition' ? 'Rekomposition: Spanne 1,8–2,0 g/kg' : kraft ? 'mit Krafttraining (ISSN 1,4–2,0 g/kg)' : 'ohne Krafttraining (DGE 0,8 g/kg)'}</span></dd>
    <dt>Fett</dt><dd><b>${zahlDE(b.fett)} g</b> <span class="leise klein">– 30–35 % der Energie</span></dd>
    <dt>Kohlenhydrate</dt><dd><b>${zahlDE(b.kh)} g</b> <span class="leise klein">– Rest der Energie</span></dd></dl>
    <p class="leise klein">Stimmt etwas nicht (z. B. Protein zu niedrig, obwohl du Kraft trainierst)? Mit „Zurück“ die Angaben prüfen. Den ganzen Rechenweg zeigt danach Profil › Ziele.</p></fieldset>`;
}
// 2.36: Bestehende Profile – Krafttraining war als Art gewählt, aber das Zusatz-Häkchen fehlte → Proteinziel war zu niedrig.
// Einmalig korrigieren (Häkchen setzen, festgehaltenes Auto-Ziel neu rechnen) und sichtbar melden; Rückgängig möglich.
function kraftMigration() {
  const p = D.einstellungen && D.einstellungen.person; if (!p || p.training_art !== 'kraft' || p.kraft === true || p.kraft_nein === true) return;
  const z = D.einstellungen.ziele || {}; const altP = z.modus === 'auto' && z.festgelegt ? z.festgelegt.protein : null;
  aendere(null, d => { const pp = d.einstellungen.person; pp.kraft = true; const zz = d.einstellungen.ziele || {};
    if (zz.modus === 'auto' && zz.festgelegt) { const b = zielBerechnung(); if (b.ok) { zz.festgelegt = zielSchnappschuss(b, zz.festgelegt); d.einstellungen.hinweis_protein = { alt: altP, neu: b.protein, datum: heute() }; } } }, { neuZeichnen: false });
}
function abneigungZeile(zid, st) {
  const z = Z[zid]; if (!z) return '';
  return `<div class="zeile abneigung-zeile" style="align-items:center;margin:6px 0"><span style="flex:1 1 120px">${esc(z.name)}</span><select data-abneigung="${esc(zid)}" aria-label="Stufe für ${esc(z.name)}">${Object.entries(ABNEIGUNG).map(([k, t]) => `<option value="${k}" ${Number(st) === Number(k) ? 'selected' : ''}>${t}</option>`).join('')}</select><button type="button" class="klein" data-a="abneigung-weg" data-v="${esc(zid)}" aria-label="${esc(z.name)} entfernen">✕ entfernen</button></div>`;
}
function einrichtungSpeichern(form, weiter) {
  const fd = new FormData(form); const s = einrSchritt;
  // 2.41.1 (A5): Dino-Auftritt auch, wenn der Nico-Modus hier neu an- bzw. ausgeht (wie beim Schalter in den Einstellungen)
  const nicoVorher = typeof nicoAn === 'function' && nicoAn(); const spassVorher = nicoVorher && typeof spassAn === 'function' && spassAn();
  aendere(null, d => {
    const e = d.einstellungen; const p = e.person = Object.assign({}, e.person || {});
    const zahl = k => { const v = fd.get(k); return v === null || v === '' ? null : Number(v); };
    if (s === 0) { p.ziel = fd.get('ziel') || 'keins'; if (p.ziel !== 'keins' && (!e.ziele || e.ziele.modus === 'keine')) e.ziele = { modus: 'auto' }; if (p.ziel === 'keins') e.ziele = Object.assign({}, e.ziele, { modus: (e.ziele && e.ziele.modus === 'manuell') ? 'manuell' : 'keine' }); }
    if (s === 1) { p.alter = zahl('alter'); p.gewicht = zahl('gewicht'); p.groesse = zahl('groesse'); p.geschlecht = fd.get('geschlecht') || null; p.besonders = !!fd.get('besonders'); }
    if (s === 2) { p.alltag = fd.get('alltag') || null; const alt = trainingAngaben(p); p.training_art = fd.get('training_art') || 'keins'; p.training_einheiten = zahl('training_einheiten') ?? (p.training_art === 'keins' ? 0 : alt.n); p.training_minuten = zahl('training_minuten') ?? (alt.min || 60); p.training = p.training_art === 'keins' ? 'keins' : p.training_art === 'leistung' ? 'viel' : (p.training_einheiten >= 4 ? 'regelmaessig' : 'wenig'); p.kraft = p.training_art === 'kraft' || (p.training_art === 'ausdauer' && !!fd.get('kraft')); delete p.kraft_nein; }
    if (s === 3) { const nn = !!fd.get('nico'); if (nn || (e.nico && e.nico.an)) { e.nico = Object.assign({ bairisch: true, spass: true }, e.nico || {}, { an: nn }); if (nn && !e.nico.seit) e.nico.seit = heute(); }
      e.ernaehrungsweise = fd.get('weise') || 'alles'; e.allergien = fd.getAll('allergie'); $$('[data-abneigung]', form).forEach(sel => { const v = Number(sel.value); if (!e.abneigungen) e.abneigungen = {}; if (v) e.abneigungen[sel.dataset.abneigung] = v; else delete e.abneigungen[sel.dataset.abneigung]; }); }
    if (s === 4) { const g = fd.getAll('ger'); e.geraete = [...new Set([...g, ...GERAETE_IMMER])]; e.geraete_grund_2421 = true; e.budget = fd.get('budget') || null; e.kochzeit = fd.get('kochzeit') || null; }
    if (weiter && s === EINR_SCHRITTE.length - 1) e.einrichtung = 'erledigt';
  }, { neuZeichnen: false });
  if (s === 3 && typeof dinoAuftritt === 'function') { const nachher = nicoAn(); if (nachher !== nicoVorher && (nachher ? spassAn() : spassVorher)) setTimeout(() => dinoAuftritt(nachher), 120); }
  if (weiter && s < EINR_SCHRITTE.length - 1) location.hash = '#/einrichtung/' + (s + 1);
  else if (weiter) { toast('Eingerichtet – du kannst alles unter Profil ändern.'); location.hash = D.einstellungen.nico && D.einstellungen.nico.an && !arr(D.einstellungen.lieblinge).length ? '#/lieblinge' : '#/ziele'; }   // 2.37: im Nico-Modus direkt zur Lieblingsliste
}
vEinrichtung.danach = () => {
  const f = $('#einr-form'); if (!f) return;
  f.addEventListener('submit', ev => { ev.preventDefault(); einrichtungSpeichern(f, true); });
  // Zusatz-Häkchen „Krafttraining“ nur bei Ausdauer zeigen
  const zus = f.querySelector('.einr-kraft-zusatz'); const art = () => (f.querySelector('input[name=training_art]:checked') || {}).value;
  if (zus) { const an = () => { zus.hidden = art() !== 'ausdauer'; }; an(); f.addEventListener('change', ev => { if (ev.target.name === 'training_art') an(); }); }
};

/* ---------- Profil & Ziele ---------- */
/* 2.41 (A): Ziele kompakt – oben die wirksamen Ziele und der Weg, darunter nur das Formular des gewählten Wegs, Rechenweg aufklappbar.
   Beim Wechsel des Wegs bleiben die Werte der anderen Wege gespeichert (nichts geht verloren). */
let zielWeg = null;   // gerade angezeigter Weg (vor dem Speichern)
const ZIEL_WEGE = [['auto', 'Berechnen', 'nach DGE-Formel'], ['verteilung', 'Verteilung anpassen', 'kcal, Protein, Fett – KH = Rest'], ['manuell', 'Selbst festlegen', 'alle Werte eintippen'], ['keine', 'Keine Ziele', 'nur protokollieren']];
function vZiele() {
  const e = D.einstellungen; const p = e.person || {}; const z = e.ziele || { modus: 'keine' }; const b = zielBerechnung(); const m = z.manuell || {};
  const weg = zielWeg || z.modus || 'keine'; const wirk = aktuelleZiele(heute()); const v = Object.assign({}, VERTEILUNG_STANDARD, z.verteilung || {}); const tt = Object.assign({}, VERTEILUNG_STANDARD.trainingstag, v.trainingstag || {});
  const zahlen = w => w ? [['kcal', 'kcal'], ['protein', 'g Protein'], ['kh', 'g KH'], ['fett', 'g Fett'], ['ballaststoffe', 'g Ballastst.']].map(([k, n]) => `<div><b>${w[k] != null && w[k] !== '' ? zahlDE(w[k]) : '–'}</b><span>${n}</span></div>`).join('') : '';
  const wegName = { berechnet: 'berechnet', manuell: 'selbst festgelegt', verteilung: 'Verteilung angepasst' };
  const vt = verteilungBerechnen(v, heute());
  const radio = (name, val, akt, text) => `<label class="filterchip"><input type="radio" name="${name}" value="${val}" ${akt ? 'checked' : ''}> ${text}</label>`;
  const formVerteilung = `<div class="karte zv-form">
      <fieldset class="zv-feld"><legend>Energie</legend><div class="zv-reihe"><div class="chips-wrap">${radio('v_kcal_art', 'berechnet', v.kcal_art !== 'eigen', `berechnet${b.ok ? ` (${zahlDE(b.kcal)} kcal)` : ''}`)}${radio('v_kcal_art', 'eigen', v.kcal_art === 'eigen', 'eigene Zahl')}</div>
        <label class="feld zv-eigen-kcal"><span class="sr-only">kcal</span><input type="number" name="v_kcal" min="800" max="6000" step="50" value="${esc(v.kcal ?? '')}" inputmode="numeric" style="width:6.5em" aria-label="eigene kcal" placeholder="kcal"></label></div></fieldset>
      <fieldset class="zv-feld"><legend>Protein</legend><div class="zv-reihe"><div class="chips-wrap">${radio('v_protein_art', 'gkg', v.protein_art !== 'gramm', 'g pro kg')}${radio('v_protein_art', 'gramm', v.protein_art === 'gramm', 'feste Gramm')}</div>
        <label class="feld zv-gkg"><span class="sr-only">bezogen auf</span><select name="v_bezug" aria-label="bezogen auf"><option value="aktuell" ${v.bezug !== 'bmi25' ? 'selected' : ''}>aktuelles Gewicht</option><option value="bmi25" ${v.bezug === 'bmi25' ? 'selected' : ''}>Gewicht bei BMI 25</option></select></label>
        <label class="feld zv-gramm"><span class="sr-only">Protein g</span><input type="number" name="v_protein_g" min="20" max="400" step="5" value="${esc(v.protein_g ?? '')}" inputmode="numeric" style="width:6em" aria-label="Protein in Gramm" placeholder="g"></label></div>
        <label class="feld zv-gkg"><span>g/kg: <output id="zv-gkg-wert">${zahlDE(Number(v.gkg), 1)}</output></span><input type="range" name="v_gkg" min="1.2" max="3.0" step="0.1" value="${esc(v.gkg)}"></label></fieldset>
      <fieldset class="zv-feld"><legend>Fett</legend><div class="chips-wrap">${radio('v_fett_art', 'prozent', v.fett_art !== 'gramm', 'Prozent')}${radio('v_fett_art', 'gramm', v.fett_art === 'gramm', 'Gramm')}</div>
        <div class="zeile"><label class="feld zv-prozent"><span>Fett: <output id="zv-fett-wert">${esc(v.fett_prozent)}</output> % der Energie</span><input type="range" name="v_fett_prozent" min="20" max="40" step="1" value="${esc(v.fett_prozent)}"></label>
        <label class="feld zv-fettg"><span>Fett g</span><input type="number" name="v_fett_g" min="20" max="300" step="5" value="${esc(v.fett_g ?? '')}" inputmode="numeric" style="width:6em"></label>
        <label class="feld"><span>Ballaststoffe g</span><input type="number" name="v_ballaststoffe" min="10" max="80" step="1" value="${esc(v.ballaststoffe)}" inputmode="numeric" style="width:5em"></label></div></fieldset>
      <details class="zv-tt"${tt.an ? ' open' : ''}><summary>Trainingstage anders</summary>
        <label><input type="checkbox" name="tt_an" ${tt.an ? 'checked' : ''}> an Trainingstagen mehr, an Ruhetagen weniger (Unterschied geht in die Kohlenhydrate)</label>
        <div class="zeile"><label class="feld"><span>Trainingstag +kcal</span><input type="number" name="tt_plus" min="0" max="800" step="50" value="${esc(tt.plus)}" style="width:6em"></label><label class="feld"><span>Ruhetag −kcal</span><input type="number" name="tt_minus" min="0" max="800" step="50" value="${esc(tt.minus)}" style="width:6em"></label></div>
        <div class="chips-wrap" role="group" aria-label="Trainingstage">${[[1, 'Mo'], [2, 'Di'], [3, 'Mi'], [4, 'Do'], [5, 'Fr'], [6, 'Sa'], [0, 'So']].map(([i, n]) => `<label class="filterchip"><input type="checkbox" name="tt_tag" value="${i}" ${arr(tt.tage).map(Number).includes(i) ? 'checked' : ''}> ${n}</label>`).join('')}</div></details>
      <p class="klein zv-vorschau" id="zv-vorschau" aria-live="polite">${vorschauText(vt)}</p></div>`;
  const formManuell = `<div class="karte"><p class="leise klein" style="margin-top:0">Leere Felder = kein Ziel für diesen Wert.</p>
      <div class="zeile">${[['kcal', 'kcal'], ['protein', 'Protein g'], ['kh', 'Kohlenhydrate g'], ['fett', 'Fett g'], ['ballaststoffe', 'Ballaststoffe g']].map(([k, n]) => `<label class="feld"><span>${n}</span><input type="number" name="m_${k}" min="0" value="${esc(m[k] ?? '')}" inputmode="decimal" style="width:7em"></label>`).join('')}</div>
      <label class="feld"><span>Herkunft (z. B. Trainingsplan, Datum)</span><input name="m_quelle" value="${esc(z.quelle || '')}"></label>
      ${(() => { const s = (Number(m.protein) || 0) * 4 + (Number(m.kh) || 0) * 4 + (Number(m.fett) || 0) * 9; return m.kcal && s ? `<p class="leise klein">P × 4 + KH × 4 + F × 9 = ${zahlDE(s)} kcal${Math.abs(s - m.kcal) > 50 ? ` – weicht ${zahlDE(Math.abs(s - m.kcal))} kcal von deinem kcal-Ziel ab. Mit „Verteilung anpassen“ rechnet die App die KH automatisch.` : ' – passt zum kcal-Ziel.'}</p>` : ''; })()}</div>`;
  const formAuto = `<div class="karte">${b.ok ? `<div class="naehr">${zahlen(b)}</div>` : `<div class="hinweis">Keine automatische Berechnung: ${b.grund.map(esc).join(' ')}</div>`}
      ${p.ziel === 'abbau' ? `<label class="feld"><span>Defizit beim Fettabbau</span><select name="defizit">${[['k200', '−200 kcal (klein)'], ['k250', '−250 kcal (klein)'], ['k300', '−300 kcal (klein)'], ['0.1', '−10 %'], ['0.15', '−15 %'], ['0.2', '−20 %']].map(([vv, t]) => `<option value="${vv}" ${(p.defizit_kcal ? 'k' + p.defizit_kcal : String(p.defizit || 0.1)) === vv ? 'selected' : ''}>${t}</option>`).join('')}</select></label>` : ''}
      ${p.ziel === 'rekomposition' ? `<label class="feld"><span>Energie bei der Rekomposition</span><select name="rekomp">${[0, 100, 150, 200, 250].map(x => `<option value="${x}" ${(Number(p.rekomp_kcal) || 0) === x ? 'selected' : ''}>${x ? '−' + x + ' kcal' : 'Erhaltungsbedarf (±0)'}</option>`).join('')}</select></label>` : ''}
      ${istKraft(p) || p.ziel === 'rekomposition' ? `<div class="zeile"><label class="feld"><span>Protein pro kg</span><select name="protein_gkg"><option value="">Standard (${p.ziel === 'rekomposition' ? '1,8' : p.ziel === 'aufbau' ? '1,6' : p.ziel === 'abbau' ? '2,0' : '1,4'} g/kg)</option>${[1.6, 1.8, 2.0, 2.2, 2.5].map(x => `<option value="${x}" ${Number(p.protein_gkg) === x ? 'selected' : ''}>${zahlDE(x, 1)} g/kg</option>`).join('')}</select></label>
        <label class="feld"><span>Bezogen auf</span><select name="protein_bezug"><option value="">Normalgewicht bei BMI über 25</option><option value="aktuell" ${p.protein_bezug === 'aktuell' ? 'selected' : ''}>aktuelles Körpergewicht</option></select></label></div>` : ''}
      ${b.ok ? `<details class="klein"><summary>Rechenweg</summary><ol>${b.schritte.map(s => `<li>${esc(s)}</li>`).join('')}</ol><p class="leise">Formeln schätzen Durchschnitte – entscheidend ist langfristig der Verlauf deines Körpergewichts (DGE).</p></details>` : ''}
      <details class="klein"><summary>Deine Angaben</summary>${eingabenHtml(p, b)}</details></div>`;
  return `<div class="seitenkopf"><h1>Ziele</h1><a class="knopf klein" href="#/einrichtung/0">Angaben ändern</a></div>
  <section class="karte zv-wirksam" aria-label="Wirksame Ziele"><p class="klein" style="margin:0 0 6px"><b>Gerade wirksam</b>${wirk ? ` · ${esc(wegName[wirk.herkunft] || wirk.herkunft)}${wirk.tagArt ? ` · heute ${esc(wirk.tagArt)}` : ''}` : ' · keine Ziele'}</p>${wirk ? `<div class="naehr">${zahlen(wirk)}</div>` : ''}${z.modus === 'auto' && z.festgelegt && Number(z.festgelegt.nachgesteuert) ? `<p class="klein leise" style="margin:6px 0 0">Enthält ${Number(z.festgelegt.nachgesteuert) > 0 ? '+' : '−'}${zahlDE(Math.abs(Number(z.festgelegt.nachgesteuert)))} kcal Nachsteuerung aus dem Wochenrückblick${z.festgelegt.nachgesteuert_am ? ` (${esc(datumDE(z.festgelegt.nachgesteuert_am))})` : ''}. <button class="klein still" data-a="bg-nachsteuerung-weg">entfernen</button></p>` : ''}</section>
  ${typeof bgPhaseFormHtml === 'function' ? bgPhaseFormHtml() : ''}
  ${trainingRueckfrageHtml(false)}
  ${(() => { const f = (z.modus === 'auto' && z.festgelegt) || null; const ab = f ? zielAbweichung() : null; if (!ab) return '';
    return `<div class="hinweis warn klein"><b>Neue Berechnung:</b> ${zahlDE(ab.b.kcal)} kcal statt ${zahlDE(ab.f.kcal)} kcal, Protein ${ab.b.protein} statt ${ab.f.protein} g${ab.b.gewicht !== ab.f.gewicht ? ` – Gewicht jetzt ${zahlDE(ab.b.gewicht, 1)} kg statt ${zahlDE(ab.f.gewicht, 1)} kg` : ''}.
      <div class="knopfreihe"><button class="haupt klein" data-a="ziel-neu-ok">Neue Werte übernehmen</button><button class="klein" data-a="ziel-neu-nein">Bisherige behalten</button></div></div>`; })()}
  <form id="ziel-form">
  <div class="segment zv-wege" role="radiogroup" aria-label="Weg">${ZIEL_WEGE.map(([k, n, u]) => `<label class="${weg === k ? 'an' : ''}"><input type="radio" name="modus" value="${k}" ${weg === k ? 'checked' : ''} data-a="ziel-weg"><span>${n}<small>${u}</small></span></label>`).join('')}</div>
  ${weg === 'auto' ? formAuto : weg === 'verteilung' ? formVerteilung : weg === 'manuell' ? formManuell : '<p class="leise klein">Ohne Ziele zeigt die App nur, was du gegessen hast.</p>'}
  <div class="knopfreihe"><button type="submit" class="haupt">Speichern</button></div></form>
  <details class="klein"><summary>Schätzung aus deinem Verlauf</summary>${verlaufSchaetzungHtml(b)}</details>
  <p class="leise klein">Schätzungen zur Orientierung – keine medizinische Bewertung. Quellen: DGE (Energie, Protein, Fett, Ballaststoffe), ISSN 2017 (Protein bei Training), Iraki 2019 (Aufbau).</p>`;
}
/* 2.41.1 (A2): Selbst festgelegtes Eiweißziel weicht ≥ 10 % von der Berechnung mit den aktuellen Einstellungen ab (z. B. nach dem Protein-Code)
   → einmaliger Hinweis auf „Heute“. „Behalten“ merkt sich genau diese Kombination; er kommt erst wieder, wenn sich Ziel oder Berechnung ändern. */
// 2.42.1 (A3): gilt für „selbst festgelegt“ UND „berechnet“ (übernommener Stand). Auslöser: ≥ 10 % oder ≥ 15 g Eiweiß bzw. ≥ 150 kcal.
function eigenesZielAbweichung() {
  const z = D.einstellungen.ziele || {}; if (z.modus !== 'manuell' && z.modus !== 'auto') return null;
  const alt = z.modus === 'manuell' ? (z.manuell || {}) : (z.festgelegt || {}); const aP = Number(alt.protein) || null, aK = (Number(alt.kcal) - (z.modus === 'auto' ? Number(alt.nachgesteuert) || 0 : 0)) || null; if (!aP && !aK) return null;
  let b; try { b = zielBerechnung(); } catch (e) { return null; } if (!b || !b.ok) return null;
  const abwP = aP && b.protein > 0 && (Math.abs(b.protein - aP) >= 15 || Math.abs(b.protein - aP) / aP >= 0.1);
  const abwK = z.modus === 'auto' && aK && b.kcal > 0 && (Math.abs(b.kcal - aK) >= 150 || Math.abs(b.kcal - aK) / aK >= 0.1);
  if (!abwP && !abwK) return null; const sig = `${z.modus}|${aK}|${aP}|${b.kcal}|${b.protein}`;
  if ((D.einstellungen.ziel_hinweis_weg || '') === sig) return null; return { modus: z.modus, eig: aP, neu: b.protein, kcalAlt: aK, kcalNeu: b.kcal, abwP, abwK, sig };
}
function eigenesZielHinweisHtml() {
  const a = eigenesZielAbweichung(); if (!a) return '';
  const teile = [a.abwP ? `Eiweiß ${zahlDE(a.neu)} statt ${zahlDE(a.eig)} g` : '', a.abwK ? `${zahlDE(a.kcalNeu)} statt ${zahlDE(a.kcalAlt)} kcal` : ''].filter(Boolean).join(', ');
  const text = a.modus === 'manuell' ? `Dein Eiweißziel ist selbst festgelegt (${zahlDE(a.eig)} g). Mit deinen Einstellungen wären es ${zahlDE(a.neu)} g.` : `Neue Berechnung: ${teile}.`;
  return `<section class="karte ziel-hinweis" aria-label="Ziele"><p class="klein" style="margin:0">${text}</p>
    <div class="knopfreihe" style="margin:6px 0 0"><button class="klein haupt" data-a="ziel-hinweis-ok" data-v="${a.neu}" data-m="${a.modus}">Übernehmen</button><button class="klein" data-a="ziel-hinweis-weg" data-v="${esc(a.sig)}">Behalten</button></div></section>`;
}
document.addEventListener('click', ev => { const b = ev.target.closest('[data-a="ziel-hinweis-ok"], [data-a="ziel-hinweis-weg"]'); if (!b) return;
  if (b.dataset.a === 'ziel-hinweis-weg') { aendere('Bisherige Ziele bleiben', d => { d.einstellungen.ziel_hinweis_weg = b.dataset.v; }); return; }
  if (b.dataset.m === 'auto') { aendere('Neue Zielwerte übernommen – Rückgängig möglich', d => { const e = d.einstellungen; const bb = zielBerechnung(); if (!bb.ok) return; e.ziele_verlauf = [...arr(e.ziele_verlauf), { zeit: new Date().toISOString(), ziele: JSON.parse(JSON.stringify(e.ziele || {})) }].slice(-10); e.ziele.festgelegt = zielSchnappschuss(bb, e.ziele.festgelegt); }, { mitUndo: true }); return; }
  const neu = Number(b.dataset.v); if (!(neu > 0)) return;
  aendere(`Eiweißziel auf ${zahlDE(neu)} g gesetzt – Rückgängig möglich`, d => { const e = d.einstellungen; e.ziele_verlauf = [...arr(e.ziele_verlauf), { zeit: new Date().toISOString(), ziele: JSON.parse(JSON.stringify(e.ziele || {})) }].slice(-10);
    e.ziele = Object.assign({}, e.ziele, { manuell: Object.assign({}, e.ziele.manuell, { protein: neu }), geaendert_am: heute() }); }, { mitUndo: true }); });
function vorschauText(r) {
  if (!r || !r.ok) return `<span class="chip warn">${esc((r && r.grund) || 'Angaben fehlen')}</span>`;
  return `<b>${zahlDE(r.basisKcal)} kcal</b> = Protein ${zahlDE(r.protein)} g${r.gkgEff ? ` (${zahlDE(r.gkgEff, 1)} g/kg)` : ''} · Fett ${zahlDE(r.fett)} g (${r.fettProzent} %) · <b>KH ${zahlDE(r.kh)} g</b> (Rest, ${r.khProzent} %)` +
    (r.warnKh ? `<br><span class="chip warn">Unter etwa 100 g Kohlenhydrate</span> <span class="leise">– möglich, aber für Training oft knapp. Deine Entscheidung.</span>` : '');
}
function zielFormVerteilung(f) {
  const val = n => { const x = f.querySelector(`[name="${n}"]:checked`) || f.querySelector(`[name="${n}"]`); return x ? x.value : null; };
  const zahl = n => { const x = val(n); return x === '' || x == null ? null : Number(x); };
  return { kcal_art: val('v_kcal_art') || 'berechnet', kcal: zahl('v_kcal'), protein_art: val('v_protein_art') || 'gkg', gkg: zahl('v_gkg') || 2.0, bezug: val('v_bezug') || 'aktuell', protein_g: zahl('v_protein_g'), fett_art: val('v_fett_art') || 'prozent', fett_prozent: zahl('v_fett_prozent') || 30, fett_g: zahl('v_fett_g'), ballaststoffe: zahl('v_ballaststoffe') || 30,
    trainingstag: { an: !!(f.querySelector('[name="tt_an"]') || {}).checked, plus: zahl('tt_plus') ?? 200, minus: zahl('tt_minus') ?? 200, tage: [...f.querySelectorAll('[name="tt_tag"]:checked')].map(x => Number(x.value)) } };
}
function zielFormSichtbarkeit(f) { if (!f.querySelector('.zv-form')) return; const a = n => (f.querySelector(`[name="${n}"]:checked`) || {}).value;
  f.querySelectorAll('.zv-eigen-kcal').forEach(x => { x.hidden = a('v_kcal_art') !== 'eigen'; }); f.querySelectorAll('.zv-gkg').forEach(x => { x.hidden = a('v_protein_art') === 'gramm'; }); f.querySelectorAll('.zv-gramm').forEach(x => { x.hidden = a('v_protein_art') !== 'gramm'; });
  f.querySelectorAll('.zv-prozent').forEach(x => { x.hidden = a('v_fett_art') === 'gramm'; }); f.querySelectorAll('.zv-fettg').forEach(x => { x.hidden = a('v_fett_art') !== 'gramm'; }); }
vZiele.danach = () => { const f = $('#ziel-form'); if (!f) return; zielFormSichtbarkeit(f);
  f.addEventListener('input', () => { if (!f.querySelector('.zv-form')) return; zielFormSichtbarkeit(f); const vv = zielFormVerteilung(f); const o1 = $('#zv-gkg-wert'), o2 = $('#zv-fett-wert'); if (o1) o1.textContent = zahlDE(vv.gkg, 1); if (o2) o2.textContent = vv.fett_prozent; const pv = $('#zv-vorschau'); if (pv) pv.innerHTML = vorschauText(verteilungBerechnen(vv, null)); });
  f.addEventListener('change', ev => { if (ev.target.name === 'modus') { zielWeg = ev.target.value; route(); } });
  f.addEventListener('submit', ev => { ev.preventDefault(); const fd = new FormData(f); const modus = fd.get('modus') || zielWeg || 'keine';
  aendere('Ziele gespeichert – Rückgängig möglich', d => { const e = d.einstellungen; const n = k => { const v = fd.get(k); return v === '' || v == null ? null : Number(v); };
    // Vorherigen Stand im Zielverlauf aufbewahren (nachvollziehbar, wiederherstellbar); Werte der anderen Wege bleiben erhalten
    e.ziele_verlauf = [...arr(e.ziele_verlauf), { zeit: new Date().toISOString(), ziele: JSON.parse(JSON.stringify(e.ziele || {})), defizit: (e.person || {}).defizit ?? null, defizit_kcal: (e.person || {}).defizit_kcal ?? null }].slice(-10);
    const alt = e.ziele || {}; e.ziele = Object.assign({}, alt, { modus, geaendert_am: heute() });
    if (modus === 'manuell') { e.ziele.manuell = { kcal: n('m_kcal'), protein: n('m_protein'), kh: n('m_kh'), fett: n('m_fett'), ballaststoffe: n('m_ballaststoffe') }; e.ziele.quelle = fd.get('m_quelle') || ''; }
    if (modus === 'verteilung') e.ziele.verteilung = zielFormVerteilung(f);
    if (fd.has('protein_gkg')) { const pp = Object.assign({}, e.person); const g = Number(fd.get('protein_gkg')); if (g > 0) pp.protein_gkg = g; else delete pp.protein_gkg; if (fd.get('protein_bezug') === 'aktuell') pp.protein_bezug = 'aktuell'; else delete pp.protein_bezug; e.person = pp; }
    if (fd.has('rekomp')) e.person = Object.assign({}, e.person, { rekomp_kcal: Number(fd.get('rekomp')) || 0 });
    const df = fd.get('defizit'); if (df) { const pp = Object.assign({}, e.person); if (df.startsWith('k')) { pp.defizit_kcal = Number(df.slice(1)); } else { pp.defizit = Number(df); delete pp.defizit_kcal; } e.person = pp; }
    // Speichern mit „Berechnen“ = die heutige Berechnung bewusst übernehmen
    if (modus === 'auto') { const b = zielBerechnung(e.person || {}); if (b.ok) e.ziele.festgelegt = zielSchnappschuss(b, alt.festgelegt); } }, { mitUndo: true }); zielWeg = null; }); };
document.addEventListener('click', ev => { const b = ev.target.closest('[data-a="ziel-neu-ok"], [data-a="ziel-neu-nein"]'); if (!b) return;
  if (b.dataset.a === 'ziel-neu-ok') aendere('Neue Zielwerte übernommen – Rückgängig möglich', d => { const e = d.einstellungen; const bb = zielBerechnung(); if (!bb.ok) return; e.ziele_verlauf = [...arr(e.ziele_verlauf), { zeit: new Date().toISOString(), ziele: JSON.parse(JSON.stringify(e.ziele || {})) }].slice(-10); e.ziele.festgelegt = zielSchnappschuss(bb, e.ziele.festgelegt); });
  else aendere('Bisherige Ziele bleiben – die Vorschau erscheint wieder, wenn sich etwas ändert', d => { const z = d.einstellungen.ziele; const bb = zielBerechnung(); if (bb.ok) z.festgelegt = Object.assign({}, z.festgelegt, { verworfen_kcal: bb.kcal }); }); });
/* Ältere Profile ohne Trainingsart (vor 2.19.0 still als Ausdauer gerechnet): sichtbar nachfragen, nichts ohne Bestätigung ändern */
function trainingRueckfrageHtml(kurz) {
  const e = D.einstellungen || {}; const p = e.person || {}; if ((e.ziele || {}).modus !== 'auto') return '';
  const tr = trainingAngaben(p); if (tr.art !== 'unklar' && !(tr.art !== 'keins' && tr.art !== 'leistung' && !(tr.n > 0))) return '';
  if (tr.art !== 'unklar') return `<div class="hinweis warn klein" role="status"><b>Training ohne Einheiten pro Woche</b> – es wird deshalb nicht angerechnet. <a href="#/einrichtung/2">Einheiten und Minuten eintragen</a></div>`;
  const b = zielBerechnung(p); if (!b.ok) return '';
  const alsAusd = Math.round(b.alltagKcal + b.ree * (tr.n >= 4 ? 0.3 : 0.15)); const alsKraft = Math.round(b.alltagKcal + (3.5 - 1) * p.gewicht * tr.n / 7);
  return `<div class="hinweis warn ${kurz ? 'klein' : ''}" role="status"><b>Bitte Trainingsart bestätigen.</b> Deine Angabe „${esc(TRAINING[p.training] ? TRAINING[p.training][1] : '')}“ hat keine Art. Bis Version 2.18 wurde sie still als Ausdauer gerechnet (Erhalt ≈ ${zahlDE(alsAusd)} kcal). Jetzt wird sie nicht angerechnet (≈ ${zahlDE(Math.round(b.gesamt))} kcal), bis du wählst. Als Krafttraining mit 60 Min. wären es ≈ ${zahlDE(alsKraft)} kcal.
    <div class="knopfreihe" style="margin-top:8px"><button class="klein" data-a="tr-art-bestaetigen" data-v="kraft">Krafttraining</button><button class="klein" data-a="tr-art-bestaetigen" data-v="ausdauer">Ausdauer / anstrengender Sport</button><a class="knopf klein still" href="#/einrichtung/2">Genauer angeben</a></div>
    <span class="leise">Deine Angaben werden erst geändert, wenn du hier tippst. Selbst festgelegte Ziele bleiben unberührt.</span></div>`;
}
/* Gespeicherte Eingaben der Berechnung sichtbar machen – fehlende werden als fehlend gezeigt, nie ergänzt */
function eingabenHtml(p, b) {
  const tr = trainingAngaben(p); const f = v => v == null || v === '' ? '<span class="chip warn">fehlt</span>' : esc(String(v));
  const trText = tr.art === 'keins' ? 'kein regelmäßiges Training' : tr.art === 'unklar' ? `<span class="chip warn">Art unbekannt</span> ältere Angabe „${esc(TRAINING[p.training] ? TRAINING[p.training][1] : p.training)}“` : `${{ kraft: 'Krafttraining', ausdauer: 'Ausdauer/anstrengender Sport', leistung: 'Leistungssport' }[tr.art] || esc(tr.art)}, ${zahlDE(tr.n, 1)} × ${tr.min} Min. pro Woche${tr.alt ? ' <span class="chip warn">aus älterer Angabe geschätzt</span>' : ''}`;
  return `<details class="flaeche klein" ${b.ok && !tr.alt ? '' : 'open'}><summary><b>Deine gespeicherten Angaben</b> <span class="leise">– Grundlage der Rechnung</span></summary>
    <table class="verlauf-tabelle"><tbody>
      <tr><th>Alter</th><td>${f(p.alter)}${p.alter ? ' Jahre' : ''}</td></tr><tr><th>Formel für</th><td>${p.geschlecht === 'm' ? 'Männer' : p.geschlecht === 'w' ? 'Frauen' : f(null)}</td></tr>
      <tr><th>Gewicht</th><td>${f(p.gewicht)}${p.gewicht ? ' kg' : ''}</td></tr><tr><th>Größe</th><td>${f(p.groesse)}${p.groesse ? ' cm' : ''} <span class="leise">(nur für den Protein-Bezug)</span></td></tr>
      <tr><th>Alltag ohne Sport</th><td>${p.alltag ? `PAL ${PAL_ALLTAG[p.alltag][0].toLocaleString('de-DE')} – ${esc(PAL_ALLTAG[p.alltag][1])}` : f(null)}</td></tr>
      <tr><th>Training</th><td>${trText}</td></tr><tr><th>Krafttraining (Protein)</th><td>${istKraft(p) ? 'ja' : 'nein'}${p.training_art === 'kraft' ? ' <span class="leise klein">(aus der Trainingsart)</span>' : ''}</td></tr>
      <tr><th>Ziel</th><td>${p.ziel ? esc(ZIELE[p.ziel] ? ZIELE[p.ziel][0] : p.ziel) : f(null)}${p.ziel === 'abbau' ? ` (${p.defizit_kcal ? '−' + p.defizit_kcal + ' kcal' : '−' + Math.round((p.defizit || 0.1) * 100) + ' %'})` : ''}</td></tr>
    </tbody></table>
    <p class="leise klein">Bürojob mit wenigen Schritten = „überwiegend sitzend“ (PAL 1,4). Sport gehört nur in „Training“, nicht zusätzlich in den Alltag – sonst wird er doppelt gezählt. <a href="#/einrichtung/1">Angaben ändern</a></p></details>`;
}
/* Schätzung aus dem eigenen Verlauf: nur mit ausreichend vollständigen Tagen und Gewichtsmessungen; wird nie automatisch übernommen */
function verlaufSchaetzung() {
  const kg = arr((D.training || {}).koerpergewicht).slice().sort((a, b) => a.datum.localeCompare(b.datum)); if (kg.length < 2) return { ok: false, grund: 'mindestens zwei Gewichtsmessungen im Abstand von 14 Tagen nötig (Training › Körpergewicht)' };
  const ende = kg[kg.length - 1]; const start = [...kg].reverse().find(x => tageZwischenE(x.datum, ende.datum) >= 14); if (!start) return { ok: false, grund: 'Gewichtsmessungen über mindestens 14 Tage nötig' };
  const tage = tageZwischenE(start.datum, ende.datum); const vollst = []; for (let i = 0; i < tage; i++) { const t = plusTage(start.datum, i); if (((D.tage || {})[t] || {}).vollstaendig) { const s = tagWerte(t); if (s.kcal > 0 && !s.fehlend.kcal) vollst.push(s.kcal); } }
  if (vollst.length < tage * 0.8) return { ok: false, grund: `nur ${vollst.length} von ${tage} Tagen als vollständig protokolliert (mindestens 80 % nötig)` };
  // Gewichtstrend als Ausgleichsgerade über ALLE Messungen im Zeitraum (weniger empfindlich für Tagesschwankungen als zwei Einzelwerte)
  const punkte = kg.filter(x => x.datum >= start.datum && x.datum <= ende.datum); if (punkte.length < 4) return { ok: false, grund: `nur ${punkte.length} Gewichtsmessungen im Zeitraum – mindestens 4 nötig (z. B. zweimal pro Woche)` };
  const xs = punkte.map(x => tageZwischenE(start.datum, x.datum)), ys = punkte.map(x => Number(x.kg)); const mx = xs.reduce((a, b) => a + b, 0) / xs.length, my = ys.reduce((a, b) => a + b, 0) / ys.length;
  const steig = xs.reduce((s, x, i) => s + (x - mx) * (ys[i] - my), 0) / (xs.reduce((s, x) => s + (x - mx) ** 2, 0) || 1);   // kg pro Tag
  const schnitt = vollst.reduce((a, b) => a + b, 0) / vollst.length; const diff = steig * tage; const kcal = schnitt - steig * 7700;
  return { ok: true, kcal: rund(kcal, 50), schnitt, diff, tage, n: vollst.length, messungen: punkte.length };
}
const tageZwischenE = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 86400000);
function verlaufSchaetzungHtml(b) {
  const v = verlaufSchaetzung();
  return `<h2>3. Schätzung aus deinem Verlauf</h2>${v.ok ? `<div class="flaeche"><p>Erhaltungsbedarf laut Verlauf ≈ <b>${v.kcal.toLocaleString('de-DE')} kcal</b>${b.ok ? ` (Formel: ${Math.round(b.gesamt).toLocaleString('de-DE')} kcal)` : ''}</p><p class="leise klein">Grundlage: ${v.n} vollständig protokollierte Tage, Ø ${Math.round(v.schnitt)} kcal; Gewichtstrend ${v.diff >= 0 ? '+' : ''}${zahlDE(v.diff, 1)} kg in ${v.tage} Tagen (Ausgleichsgerade über ${v.messungen} Messungen); 1 kg ≈ 7.700 kcal (grobe Näherung). Wasserschwankungen und Protokollfehler verzerren das – die App übernimmt diesen Wert nicht automatisch; bei Bedarf unter „Selbst festlegen“ eintragen.</p>
    ${b.ok && Math.abs(v.kcal - b.gesamt) > 150 ? `<p class="klein"><b>Vorsichtiger Vorschlag:</b> Formel und Verlauf liegen ${zahlDE(Math.round(Math.abs(v.kcal - b.gesamt)))} kcal auseinander. Statt den ganzen Unterschied zu übernehmen, den Erhaltungswert um höchstens ${zahlDE(Math.min(200, Math.round(Math.abs(v.kcal - b.gesamt) / 2 / 50) * 50))} kcal ${v.kcal > b.gesamt ? 'erhöhen' : 'senken'} und 2–3 Wochen weiter beobachten.</p>` : ''}</div>` : `<p class="leise klein">Noch keine Schätzung: ${esc(v.grund)}.</p>`}`;
}

function vProfile() {
  const l = profilListe(); const akt = PROFIL;
  return `<h1>Profile auf diesem Gerät</h1>
  <div class="hinweis"><b>So funktioniert es:</b> Jedes Profil hat eigene Daten auf <b>diesem</b> Gerät. Es gibt kein gemeinsames Konto, keinen automatischen Abgleich zwischen Geräten und keine gegenseitige Sichtbarkeit über Geräte hinweg. Ein Profilwechsel ist <b>kein Passwortschutz</b>. Lokale Speicherung ersetzt keine Sicherung – bitte regelmäßig exportieren.</div>
  <ul class="eintraege">${l.map(p => `<li><span><b>${esc(p.name)}</b>${p.id === akt ? ' <span class="chip gut">aktiv</span>' : ''}</span><span>${p.id === akt ? '' : `<button class="klein" data-a="profil-wechseln" data-v="${esc(p.id)}">Wechseln</button>`}</span>
    <span class="unter"><button class="still klein" data-a="profil-umbenennen" data-v="${esc(p.id)}">Umbenennen</button></span></li>`).join('')}</ul>
  <form id="profil-neu" class="zeile" style="margin-top:12px"><label class="feld" style="flex:1 1 200px"><span>Neues Profil (z. B. für eine Freundin)</span><input name="name" required maxlength="30"></label><button class="haupt" type="submit">${ico('plus', 'klein')} Anlegen</button></form>
  ${PROFIL && !l.some(p => p.id === PROFIL) ? `<p class="leise klein">Du nutzt gerade ein Profil aus der Adresse (?profil=${esc(PROFIL)}), z. B. zum Testen.</p>` : ''}
  ${l.filter(p => p.id && p.id !== akt).length ? `<details class="karte klein"><summary><b>Profil entfernen</b></summary><p class="leise">Löscht die Daten dieses Profils auf diesem Gerät endgültig (nicht rückgängig). Vorher ggf. unter „Daten sichern“ exportieren – dazu das Profil kurz aktivieren.</p>${l.filter(p => p.id && p.id !== akt).map(p => `<button class="klein" data-a="profil-entfernen" data-v="${esc(p.id)}">„${esc(p.name)}“ entfernen</button>`).join(' ')}</details>` : ''}
  <p class="leise klein">Wer den öffentlichen Link zum ersten Mal öffnet, beginnt mit einer eigenen, leeren Einrichtung – deine Angaben liegen nur auf deinem Gerät und sind nicht Teil der App.</p>`;
}
// Profil entfernen: nur ein nicht aktives Zusatzprofil; Hauptprofil nie. Endgültig – deshalb ausdrückliche Rückfrage.
document.addEventListener('click', ev => { const b = ev.target.closest('[data-a="profil-entfernen"]'); if (!b) return; const id = b.dataset.v; const p = profilListe().find(x => x.id === id); if (!p || !id || id === PROFIL) return;
  if (!bestaetigt(`Profil „${p.name}“ mit allen Daten auf diesem Gerät endgültig löschen? Das kann nicht rückgängig gemacht werden.`, { jaText: 'Endgültig löschen' })) return;
  try { const basis = 'kochschule.daten.v1.' + id; [basis, basis + '.zwischenstaende', 'kochschule.timer.v1.' + id, 'kochschule.filter.v1.' + id].forEach(k => localStorage.removeItem(k)); localStorage.setItem(PROFILE_SPEICHER, JSON.stringify(profilListe().filter(x => x.id !== id))); } catch (e) { toast('Entfernen nicht möglich'); return; }
  toast(`Profil „${p.name}“ entfernt`); route(); });
vProfile.danach = () => { const f = $('#profil-neu'); if (!f) return; f.addEventListener('submit', ev => { ev.preventDefault();
  const name = f.name.value.trim(); if (!name) return; const l = profilListe(); const id = 'p-' + Date.now().toString(36);
  l.push({ id, name }); try { localStorage.setItem(PROFILE_SPEICHER, JSON.stringify(l)); localStorage.setItem(AKTIV_SPEICHER, id); } catch (e) { toast('Speichern nicht möglich'); return; }
  location.href = location.pathname + '#/einrichtung/0'; location.reload(); }); };
function profilWechseln(id) { try { localStorage.setItem(AKTIV_SPEICHER, id); } catch (e) { /* */ } location.href = location.pathname + '#/heute'; location.reload(); }

/* ---------- Tagebuch ---------- */
const MAKROS = [['kcal', 'Energie', 'kcal'], ['protein', 'Protein', 'g'], ['kh', 'Kohlenhydrate', 'g'], ['fett', 'Fett', 'g'], ['ballaststoffe', 'Ballaststoffe', 'g']];
let tbDatum = null, tbSuche = '', tbArt = 'alle';
const PLAN_TAGE = 13;   // so weit voraus lässt sich Essen planen (heute + 13 = zwei Wochen)
// art: 'gegessen' (Standard, nur bestätigte Einträge) · 'plan' (nur geplante) · 'alle'
function tagWerte(tag, art = 'gegessen') {
  const s = { kcal: 0, protein: 0, kh: 0, fett: 0, ballaststoffe: 0, zucker: 0, salz: 0, eintraege: 0, fehlend: {} };
  D.tagebuch.filter(e => e.datum === tag && (art === 'alle' || (art === 'plan' ? e.geplant : !e.geplant))).forEach(e => { s.eintraege++; for (const k of ['kcal', 'protein', 'kh', 'fett', 'ballaststoffe', 'zucker', 'salz']) { const v = e.naehr ? e.naehr[k] : null; if (v == null) s.fehlend[k] = (s.fehlend[k] || 0) + 1; else s[k] += v; } });
  return s;
}
/* Mikronährstoffe eines Tages. Je Nährstoff:
   mit/ohne = Einträge mit bzw. ohne Wert; abdeckung = Mittel der Zutatenmengen-Abdeckung (nur Einträge mit Wert);
   minAbd = schlechteste Abdeckung innerhalb eines zusammengesetzten Gerichts; etikett/allgemein = Herkunft der Werte;
   ohneTitel = welche Einträge keinen Wert liefern. „100 % der Einträge“ heißt also nicht „alle Zutaten erfasst“. */
/* Tagesbilanz: Energie als Ring (nur mit Ziel), Makros als Kacheln. „mind.“, wenn Einträge ohne Wert dabei sind.
   Neutral formuliert: kein Lob, keine Schuld – „noch“ bzw. „über dem Ziel“. */
function bilanzHtml(s, ziele) {
  const z = k => ziele && ziele[k] != null && ziele[k] !== '' ? Number(ziele[k]) : null; const mind = k => s.fehlend[k] ? 'mind. ' : '';
  const zk = z('kcal'); const anteil = zk ? Math.min(1, s.kcal / zk) : 0; const R0 = 52, U = 2 * Math.PI * R0;
  const ring = zk ? `<svg class="bilanz-ring" viewBox="0 0 120 120" role="img" aria-label="${esc(mind('kcal') + zahlDE(s.kcal) + ' von ' + zahlDE(zk) + ' kcal')}"><circle cx="60" cy="60" r="${R0}" class="ring-grund"/><circle cx="60" cy="60" r="${R0}" class="ring-wert${s.kcal > zk ? ' ueber' : ''}" stroke-dasharray="${(anteil * U).toFixed(1)} ${U.toFixed(1)}" transform="rotate(-90 60 60)"/></svg>` : '';
  const rest = zk ? (s.kcal <= zk ? `noch ${zahlDE(zk - s.kcal)} kcal` : `${zahlDE(s.kcal - zk)} kcal über dem Ziel`) : 'kein Energieziel gesetzt';
  const kachel = (k, name, einh) => { const zz = z(k); const p = zz ? Math.min(100, Math.round(s[k] / zz * 100)) : null;
    return `<div class="makro-kachel"><span class="mk-name">${name}</span><span class="mk-wert"><b>${mind(k)}${zahlDE(s[k])}</b><small> ${einh}</small></span><span class="mk-ziel">${zz ? 'von ' + zahlDE(zz) + ' ' + einh : 'kein Ziel'}</span>${p != null ? `<span class="spur mini" aria-hidden="true"><i style="width:${p}%"></i></span>` : ''}</div>`; };
  return `<div class="bilanz${zk ? '' : ' ohne-ziel'}">
    <div class="bilanz-energie">${ring}<div class="bilanz-zahl"><span class="bz-wert">${mind('kcal')}${zahlDE(s.kcal)}</span><span class="bz-einheit">kcal${zk ? ' von ' + zahlDE(zk) : !tbDatum || tbDatum === heute() ? ' heute' : tbDatum > heute() ? ' geplant' : ' an diesem Tag'}</span><span class="bz-rest">${rest}</span></div></div>
    <div class="bilanz-makros">${kachel('protein', 'Protein', 'g')}${kachel('kh', 'KH', 'g')}${kachel('fett', 'Fett', 'g')}</div></div>
    <p class="leise klein bilanz-fuss">Ballaststoffe ${mind('ballaststoffe')}${zahlDE(s.ballaststoffe, 1)}${z('ballaststoffe') ? ' / ' + zahlDE(z('ballaststoffe')) : ''} g${!ziele ? ' · <a href="#/ziele">Ziele festlegen (optional)</a>' : ''}</p>`;
}
/* 2.41 (B1/B4): Karte „Mikros“ – die wichtigsten als Balken gegen die Referenz, umschaltbar Heute ↔ Ø 7 Tage; Tippen öffnet die volle Liste.
   Keine Diagnose-Sprache; „mind.“, wenn Einträge ohne Wert dabei sind. */
const MIKRO_KARTE = ['ballaststoffe', 'vit_d', 'vit_c', 'folat', 'vit_b12', 'calcium', 'magnesium', 'eisen', 'zink', 'iod', 'kalium', 'epa_dha'];
let mikroBlick = 'tag';
function mikroWoche(tag) {
  const tage = [...Array(7)].map((_, i) => plusTage(tag > heute() ? heute() : tag, i - 6)).filter(t => D.tagebuch.some(e => e.datum === t && !e.geplant));
  const out = {}; if (!tage.length) return { n: 0, out };
  MIKRO_KARTE.forEach(k => { if (k === 'ballaststoffe') { const je = tage.map(t => tagWerte(t)); out[k] = { w: je.reduce((s, x) => s + x.ballaststoffe, 0) / tage.length, luecke: je.some(x => x.fehlend.ballaststoffe) }; return; }
    if (!(K.naehrstoffe || {})[k]) return; const je = tage.map(t => tagMikro(t).erg[k]); out[k] = { w: je.reduce((s, x) => s + x.w, 0) / tage.length, luecke: je.some(x => x.ohne || x.abdeckung < 100) }; });
  return { n: tage.length, out };
}
function mikroKarteHtml(tag, kompakt) {
  if (typeof refPerson !== 'function') return ''; const p = refPerson();
  const woche = mikroBlick === 'woche'; const mw = woche ? mikroWoche(tag) : null; const mk = woche ? null : tagMikro(tag); const tw = woche ? null : tagWerte(tag);
  // 2.42.1 (A4): immer sichtbar – ohne gegessene Einträge als eine ruhige Zeile (bei nur Geplantem mit Knopf „Geplantes ansehen“)
  if (!woche && !(tw && tw.eintraege)) { const plan = tagWerte(tag, 'plan'); return `<section class="karte mikro-karte mk-leer${kompakt ? ' kompakt' : ''}" aria-label="Mikronährstoffe"><p class="klein" style="margin:0"><b>Mikros</b> – erscheinen, sobald du etwas als gegessen markierst.${plan && plan.eintraege ? ` <a class="knopf klein still" href="#/tagebuch/${esc(tag)}">Geplantes ansehen</a>` : ''}</p></section>`; }
  const ziele = aktuelleZiele(tag);
  const zeilen = MIKRO_KARTE.map(k => {
    let w, luecke, ref, einh, name;
    if (k === 'ballaststoffe') { w = woche ? (mw.out[k] || {}).w : tw.ballaststoffe; luecke = woche ? (mw.out[k] || {}).luecke : !!tw.fehlend.ballaststoffe; ref = Number(ziele && ziele.ballaststoffe) || 30; einh = 'g'; name = 'Ballaststoffe'; }
    else { if (!(K.naehrstoffe || {})[k]) return ''; const r = refWert(k, p); if (!r) return ''; const m = woche ? mw.out[k] : mk.erg[k]; if (!m) return ''; w = m.w; luecke = woche ? m.luecke : (m.ohne > 0 || m.abdeckung < 100); ref = r.min; einh = K.naehrstoffe[k].einheit; name = K.naehrstoffe[k].name.replace(/ \(.*\)$/, ''); }
    if (w == null) return ''; const pz = ref ? Math.round(w / ref * 100) : 0;
    return `<li class="mk-zeile"><span class="mk-n">${esc(name)}${typeof wissenKnopf === 'function' ? wissenKnopf(k, name) : ''}</span><span class="mk-balken" aria-hidden="true"><i style="width:${Math.min(100, pz)}%"></i></span><span class="mk-w">${luecke ? 'mind. ' : ''}${zahlDE(w, w < 10 ? 1 : 0)} ${esc(einh)}<small> / ${zahlDE(ref, ref < 10 ? 1 : 0)}</small></span></li>`; }).filter(Boolean);
  if (!zeilen.length) return '';
  const vg = !woche ? [...new Set(D.tagebuch.filter(e => e.datum === tag && !e.geplant && e.mikro_vergleich).map(e => `${kurztitel(e.titel)} ≈ ${e.mikro_vergleich}`))] : [];
  return `<section class="karte mikro-karte${kompakt ? ' kompakt' : ''}" aria-label="Mikronährstoffe"><div class="mk-kopf"><h2>Mikros</h2><div class="segment klein" role="group" aria-label="Zeitraum"><button type="button" data-a="mikro-blick" data-v="tag" aria-pressed="${!woche}">${tag === heute() ? 'Heute' : 'Tag'}</button><button type="button" data-a="mikro-blick" data-v="woche" aria-pressed="${woche}">Ø 7 Tage${woche ? ` (${mw.n})` : ''}</button></div></div>
    <ul class="mk-liste">${(kompakt ? zeilen.slice(0, 6) : zeilen).join('')}</ul>
    <p class="leise klein mk-fuss">Balken: Anteil am Referenzwert (DGE/EFSA, bei Spannen der untere Wert). „mind.“: Einträge ohne Wert dabei.${vg.length ? ` ≈ aus Vergleichslebensmittel: ${esc(vg.slice(0, 3).join(', '))}${vg.length > 3 ? ' …' : ''}.` : ''}</p>
    ${kompakt ? `<p class="klein" style="margin:4px 0 0"><a href="#/tagebuch">Alle Mikros im Tagebuch</a></p>` : `<details class="mk-alle"><summary>Alle Nährstoffe und Quellen</summary>${mikroHtml(tag)}</details>`}</section>`;
}
document.addEventListener('click', ev => { const b = ev.target.closest('[data-a="mikro-blick"]'); if (!b) return; mikroBlick = b.dataset.v === 'woche' ? 'woche' : 'tag'; route(); });
function tagMikro(tag) {
  const ein = D.tagebuch.filter(e => e.datum === tag && !e.geplant); const erg = {};
  for (const k of Object.keys(K.naehrstoffe || {})) {
    let w = 0, mit = 0, ohne = 0, abd = 0, minAbd = 100, etikett = 0, allgemein = 0; const ohneTitel = [];
    ein.forEach(e => { const m = e.mikro && e.mikro[k]; if (m && m.w != null) { w += m.w; mit++; const a = m.abdeckung ?? 100; abd += a; minAbd = Math.min(minAbd, a); if (m.quelle === 'etikett') etikett++; else allgemein++; } else { ohne++; ohneTitel.push(kurztitel(e.titel || '')); } });
    erg[k] = { w, mit, ohne, abdeckung: mit ? Math.round(abd / mit) : 0, minAbd: mit ? minAbd : 0, etikett, allgemein, ohneTitel };
  }
  return { erg, n: ein.length };
}
function eintragSkalieren(e, faktor) { const s = v => v == null ? null : Math.round(v * faktor * 10) / 10; e.naehr = Object.fromEntries(Object.entries(e.naehr || {}).map(([k, v]) => [k, s(v)])); if (e.mikro) e.mikro = Object.fromEntries(Object.entries(e.mikro).map(([k, v]) => [k, { w: v.w == null ? null : Math.round(v.w * faktor * 1000) / 1000, abdeckung: v.abdeckung }])); }
function rezeptEintrag(r, portionen, quelle = 'rezept', extra = {}) {
  const pp = r.naehrwerte.pro_portion, mp = r.naehrwerte.mikro_pro_portion || {};
  const e = Object.assign({ id: uid('mz'), datum: tbDatum || heute(), zeit: new Date().toTimeString().slice(0, 5), quelle, mahlzeit: neuerEintragSlot(), rezept: r.id, rezept_version: r.meta.version || 1, titel: r.titel, portionen, einheit: 'Portion', naehr: Object.assign({}, pp), mikro: JSON.parse(JSON.stringify(mp)), status: r.naehrwerte.status }, extra);
  eintragSkalieren(e, portionen); return e;
}
/* Datenquelle eines allgemeinen Werts: BLS 4.0 (Vorrang) oder USDA FoodData Central, wo der BLS keinen passenden Eintrag hat */
const quelleText = code => !code ? 'keine Nährwerte' : /^USDA-/.test(code) ? 'USDA FoodData Central ' + code.slice(5) : /^ETIKETT-/.test(code) ? 'Etikettwert eines konkreten Produkts (Näherung) ' + code.slice(8) : /^DEF-/.test(code) ? 'Definition (z. B. reines Salz)' : 'BLS ' + code;
const istFluessig = z => !!(z && (z.fluessig || z.dichte));
/* Menge in g oder ml; ml wird über die belegte Dichte (sonst Näherung 1 g/ml, gekennzeichnet) in g umgerechnet – Werte gelten je 100 g */
function lebensmittelEintrag(z, menge, einheit = 'g') {
  const code = Object.keys(z.bls || {})[0]; const w = code ? z.bls[code].werte : {};
  const naehr = {}; ['kcal', 'protein', 'kh', 'fett', 'ballaststoffe', 'zucker', 'salz'].forEach(k => { naehr[k] = w[k] == null ? null : w[k] / 100; });
  const mikro = {}; Object.keys(K.naehrstoffe || {}).forEach(k => { mikro[k] = { w: w[k] == null ? null : w[k] / 100, abdeckung: w[k] == null ? 0 : 100 }; });
  const ml = einheit === 'ml'; const d = ml ? (Number(z.dichte) || 1) : 1;
  const e = { id: uid('mz'), datum: tbDatum || heute(), zeit: new Date().toTimeString().slice(0, 5), quelle: 'lebensmittel', mahlzeit: neuerEintragSlot(), zutat: z.id, titel: z.name, gramm: menge, einheit: ml ? 'ml' : 'g', naehr, mikro, status: code ? 'vollstaendig' : 'unvollstaendig', datenquelle: code ? quelleText(code) + ' (allgemeiner Wert)' : 'keine Nährwerte' };
  if (ml) { e.dichte = d; e.dichte_basis = z.dichte ? (z.dichte_quelle || 'belegte Dichte') : 'Näherung 1 g/ml (keine belegte Dichte)'; }
  eintragSkalieren(e, menge * d); return e;
}
/* Oberbegriffe für Markenprodukte (Suchwort → Produktart); nur für die Suche, keine Werteübertragung */
const istProt = p => /protein/i.test(`${p.name} ${p.linie || ''} ${p.variante || ''}`);
const MARKEN_OBERBEGRIFFE = { proteinmilch: p => p.kategorie === 'getraenk' && istProt(p), proteindrink: p => p.kategorie === 'getraenk' && istProt(p), proteinshake: p => p.kategorie === 'getraenk' && istProt(p) || p.kategorie === 'proteinpulver',
  proteinpulver: p => p.kategorie === 'proteinpulver', eiweisspulver: p => p.kategorie === 'proteinpulver', whey: p => p.kategorie === 'proteinpulver', proteinriegel: p => p.kategorie === 'riegel', proteinpudding: p => p.kategorie === 'dessert' && istProt(p),
  hafermilch: p => p.kategorie === 'pflanzendrink' && /hafer/i.test(p.name), sojamilch: p => p.kategorie === 'pflanzendrink' && /soja/i.test(p.name), pflanzenmilch: p => p.kategorie === 'pflanzendrink' };
/* Kuratierte Markenprodukte aus dem Katalog: Werte des konkreten Produkts (Hersteller-/Händlerangabe), nie als allgemeiner Wert */
const markeName = p => `${p.marke ? p.marke + ' ' : ''}${p.name}${p.variante ? ' – ' + p.variante : ''}`;
const PRODUKT = id => (K.produkte || []).find(p => p.id === id);
/* 2.41 (B3): Produkte ohne Mikrodaten → Mikros des Vergleichslebensmittels aus den Produktdaten (Feld „zutat“), gekennzeichnet „≈ aus Vergleichslebensmittel“.
   Nur eindeutig: kein Mischprodukt (Fertiggericht, Riegel, Süßes, Snack, Getränk mit Zusätzen) und kcal sowie Eiweiß je 100 g höchstens 25 % bzw. 3 g auseinander. */
const MISCH_KAT = ['fertiggericht', 'riegel', 'suesses', 'snack', 'dessert', 'sauce', 'suppe', 'proteinpulver'];
function vergleichMikro(naehr, zid, kat, menge) {
  const z = zid && typeof Z !== 'undefined' ? Z[zid] : null; if (!z || MISCH_KAT.includes(kat)) return null;
  const code = Object.keys(z.bls || {})[0]; const w = code ? z.bls[code].werte : null; if (!w || !naehr) return null;
  const nah = (a, b, rel, abs) => a != null && b != null && (Math.abs(a - b) <= abs || Math.abs(a - b) <= rel * Math.max(a, b));
  if (!nah(Number(naehr.kcal), w.kcal, 0.25, 15) || !nah(Number(naehr.protein), w.protein, 0.25, 3)) return null;
  const mikro = {}; Object.keys(K.naehrstoffe || {}).forEach(k => { mikro[k] = { w: w[k] == null ? null : Math.round(w[k] / 100 * menge * 1000) / 1000, abdeckung: w[k] == null ? 0 : 100, vergleich: true }; });
  return { mikro, name: z.name };
}
function markenEintrag(p, menge) {
  const e = eigenerEintrag({ id: p.id, name: markeName(p), naehr: p.naehr || {}, bezug: p.bezug, quelle: { hersteller: 'Herstellerangabe', haendler: 'Händlerangabe', verpackung: 'Verpackungsangabe' }[p.quelle_art] || 'Produktangabe', quelle_datum: p.abgerufen, pruefstatus: 'katalog-' + (p.zuordnung || 'wahrscheinlich') }, menge);
  e.quelle = 'marke'; e.produkt = p.id; delete e.lebensmittel;
  const mk = markenMikro(p); if (mk) { Object.values(mk).forEach(v => { if (v.w != null) v.w = Math.round(v.w * menge * 1000) / 1000; }); e.mikro = mk; }
  else { const vg = vergleichMikro(p.naehr, p.zutat, p.kategorie, menge); if (vg) { e.mikro = vg.mikro; e.mikro_vergleich = vg.name; } }
  return e;
}
/* Mikronährstoffe eines Markenprodukts NUR aus Etikettangaben (z. B. „vitamin_b6_mg|0.29“ je 100 g/ml) – nichts wird ergänzt.
   Nicht angegebene Nährstoffe bleiben unbekannt (w: null). Einheiten werden auf die App-Einheit umgerechnet (z. B. mg → µg). */
function markenMikro(p) {
  const m = p && p.mikro; if (!m || !Object.keys(m).length || !K.naehrstoffe) return null;
  const faktor = (von, nach) => von === nach ? 1 : von === 'mg' && nach === 'µg' ? 1000 : von === 'µg' && nach === 'mg' ? 0.001 : von === 'g' && nach === 'mg' ? 1000 : null;
  const out = {}; Object.keys(K.naehrstoffe).forEach(k => { out[k] = { w: null, abdeckung: 0 }; }); let treffer = 0;
  for (const [schl, wert] of Object.entries(m)) {
    const x = String(schl).match(/^(.+)_(mg|ug|µg|g)$/); if (!x || wert == null || !isFinite(Number(wert))) continue;
    const k = x[1].replace(/^vitamin_/, 'vit_'); if (!K.naehrstoffe[k]) continue;
    const f = faktor(x[2] === 'ug' ? 'µg' : x[2], K.naehrstoffe[k].einheit); if (f == null) continue;
    out[k] = { w: Number(wert) * f / 100, abdeckung: 100, quelle: 'etikett' }; treffer++;
  }
  return treffer ? out : null;
}
// Mengen-Schnellwahl: nur belegte Mengen (Packung, Abtropfgewicht, Herstellerportionen)
function mengenWahlHtml(id, typ, p) {
  const opt = []; const einh = p.bezug === '100ml' ? 'ml' : 'g'; const pe = p.packung_einheit || einh;
  // Packung in ml, Werte je 100 g (oder umgekehrt): Menge wird 1:1 übernommen und so gekennzeichnet
  const packText = pe === einh ? `${zahlDE(p.packung)} ${einh}` : `${zahlDE(p.packung)} ${pe}, als ≈ ${zahlDE(p.packung)} ${einh} gerechnet`;
  // 2.37: Werte für die zubereitete Speise (z. B. Instant-Suppe) → Packungsgewicht ist das Trockengewicht, deshalb keine „Packung“-Schnellwahl
  if (Number(p.packung) > 0 && !/^ZUBEREITET:/.test(p.zubereitung || '')) { opt.push([`Packung (${packText})`, p.packung]); opt.push([`½ Packung`, Math.round(p.packung / 2)]); }
  if (Number(p.abtropf) > 0) opt.push([`abgetropft (${zahlDE(p.abtropf)} g)`, p.abtropf]);
  arr(p.portionen).forEach(x => opt.push([`${x.name} (${zahlDE(x.menge)} ${einh})`, x.menge]));
  // 2.28: zuletzt gebuchte Menge desselben Lebensmittels/Produkts als erste Auswahl
  const roh = String(id).replace(/^(lm|prod|eig|off|std)-/, ''); const letzt = [...arr(D.tagebuch)].reverse().find(e => Number(e.gramm) > 0 && [e.zutat, e.produkt, e.produkt_id, e.code, e.lebensmittel].some(x => x && (x === id || x === roh)));
  if (letzt && !opt.some(o => Number(o[1]) === Number(letzt.gramm))) opt.unshift([`zuletzt (${zahlDE(letzt.gramm)} ${einh})`, letzt.gramm]);
  return opt.length ? `<span class="mengen-wahl">${opt.map(([n, m]) => `<button type="button" class="klein still" data-a="tb-menge-setzen" data-v="${esc(id)}" data-m="${m}">${esc(n)}</button>`).join('')}</span>` : '';
}
/* 2.41.1 (A6): Markenprodukte, deren Zutatenliste etwas enthält, das im Profil als Abneigung steht (z. B. Paprikapulver in Baked Beans),
   werden markiert – nicht ausgeblendet. Wortstamm aus dem Zutatennamen (Gemüsepaprika/Paprikapulver → „paprika“). */
function abneigungsStaemme() {
  const ab = (D.einstellungen || {}).abneigungen || {}; const st = new Map();
  Object.entries(ab).forEach(([zid, v]) => { const z = Z[zid]; if (!z || !(Number(v) > 0)) return;
    [z.name, ...arr(z.aliases)].forEach(n => String(n).toLowerCase().split(/[^a-zäöüß]+/).forEach(w => { const s = w.replace(/^(gemüse|frische?)/, '').replace(/(pulver|flocken|mark|saft|stücke?|streifen|edelsüß|rosenscharf|geräuchert)$/, ''); if (s.length >= 5 && !/^(gekocht|getrocknet|roh|gemahlen)/.test(s)) { const alt = st.get(s); if (!alt || Number(v) > alt.v) st.set(s, { v: Number(v), name: z.name }); } })); });
  return st;
}
function produktAbneigung(p) {
  const t = String((p && p.zutaten) || '').toLowerCase(); if (!t) return null; let best = null;
  abneigungsStaemme().forEach((x, s) => { if (t.includes(s) && (!best || x.v > best.v)) best = { stamm: s, v: x.v, name: x.name }; });
  return best;
}
const abneigungChip = p => { const a = produktAbneigung(p); return a ? ` <span class="chip warn" title="${esc(ABNEIGUNG[a.v] || '')}: ${esc(a.name)}">enthält ${esc(a.stamm.charAt(0).toUpperCase() + a.stamm.slice(1))} – ${esc((ABNEIGUNG[a.v] || 'Abneigung').toLowerCase())}</span>` : ''; };
/* Wie sicher passen die Werte zu genau dieser Variante (Geschmack, Fettstufe, Packung)? */
const ZUORDNUNG = { belegt: ['Variante belegt', 'gut'], wahrscheinlich: ['Variante nicht bestätigt', 'warn'], naeherung: ['Näherung', 'warn'] };
function markeDetailsHtml(p) {
  const n = p.naehr || {}; const einh = p.bezug === '100ml' ? 'ml' : 'g';
  const zeile = (lab, v, e) => `${lab} ${v == null ? '<span class="leise">?</span>' : zahlDE(v, 1) + ' ' + e}`;
  return `${p.abweichung ? `<p class="hinweis klein"><b>Abweichung zwischen Quellen:</b> ${esc(p.abweichung)}</p>` : ''}<p class="klein">Je 100 ${einh}: ${[zeile('Fett', n.fett, 'g'), zeile('davon gesättigt', n.gesfs, 'g'), zeile('Kohlenhydrate', n.kh, 'g'), zeile('davon Zucker', n.zucker, 'g'), zeile('Ballaststoffe', n.ballaststoffe, 'g'), zeile('Salz', n.salz, 'g')].join(' · ')}. Fehlende Angaben = unbekannt, nicht 0.</p>
    ${p.zuordnung_hinweis ? `<p class="klein"><b>Zuordnung:</b> ${esc(p.zuordnung_hinweis)}</p>` : ''}
    ${p.zubereitung ? `<p class="klein">${esc(p.zubereitung)}</p>` : ''}
    ${p.gtin ? `<p class="klein">Barcode ${esc(p.gtin)}</p>` : ''}
    ${p.zutaten ? `<p class="klein"><b>Zutaten:</b> ${esc(p.zutaten)}</p>` : ''}
    <p class="klein"><b>Allergene:</b> ${arr(p.allergene).length ? esc(arr(p.allergene).map(a => (typeof ALLERGEN_NAME !== 'undefined' && ALLERGEN_NAME[a]) || a).join(', ')) : 'keine Angabe – Packung beachten'}</p>
    <p class="klein"><b>Quelle:</b> ${p.quelle ? `<a href="${esc(p.quelle)}" target="_blank" rel="noopener">${esc(p.quelle.replace(/^https?:\/\/(www\.)?/, '').split(/[/?]/)[0])}</a>` : 'nicht angegeben'}${p.abgerufen ? `, abgerufen ${esc(datumDE(p.abgerufen))}` : ''}. ${esc(p.pruefstatus || '')}</p>
    ${arr(p.aenderungen).length ? `<p class="klein"><b>Korrekturen:</b> ${arr(p.aenderungen).map(esc).join('<br>')}</p>` : ''}
    <p class="leise klein">Markenprodukte sind Momentaufnahmen. Rezepturen ändern sich – im Zweifel gilt das Etikett. Bereits gebuchte Mahlzeiten behalten ihre damaligen Werte.</p>`;
}
function eigenerEintrag(l, gramm) {
  const naehr = {}; ['kcal', 'protein', 'kh', 'fett', 'ballaststoffe', 'zucker', 'salz'].forEach(k => { naehr[k] = l.naehr[k] == null ? null : l.naehr[k] / 100; });
  const e = { id: uid('mz'), datum: tbDatum || heute(), zeit: new Date().toTimeString().slice(0, 5), quelle: 'eigen', lebensmittel: l.id, titel: l.name + (l.marke ? ' (' + l.marke + ')' : ''), gramm, einheit: l.bezug === '100ml' ? 'ml' : 'g', naehr, mikro: null, status: Object.values(l.naehr).some(v => v == null) ? 'unvollstaendig' : 'vollstaendig', datenquelle: (l.quelle || 'eigene Angabe') + (l.quelle_datum ? ', Stand ' + l.quelle_datum : ''), mahlzeit: neuerEintragSlot(), produkt_version: l.version || 1, produkt_pruefstatus: l.pruefstatus || 'ungeprueft' };
  eintragSkalieren(e, gramm);
  // 2.41 (B3): eigene Produkte mit Zutat (z. B. ja! Magerquark → Magerquark) bekommen Mikros des Vergleichslebensmittels, gekennzeichnet
  if (!e.mikro && l.zutat) { const vg = vergleichMikro(l.naehr, l.zutat, l.kategorie, Number(gramm) * (e.einheit === 'ml' ? 1 : 1)); if (vg) { e.mikro = vg.mikro; e.mikro_vergleich = vg.name; } }
  return e;
}
/* Rest des Tages: Gegessenes + noch Geplantes gegen die Ziele (nur Anzeige, nichts wird gebucht) */
function planRestHtml(s, sp, ziele, tag) {
  const zk = ziele && ziele.kcal ? Number(ziele.kcal) : null, zp = ziele && ziele.protein ? Number(ziele.protein) : null;
  const gk = s.kcal + sp.kcal, gp = s.protein + sp.protein;
  // 2.38: kompakt – geplant (noch nicht bestätigt) und Tagessumme mit Plan gegen das Ziel
  // 2.39: eine Aussage statt doppelter Zahlen – „Geplant: … (noch nicht bestätigt) → mit Plan: Ziel erreicht“ bzw. was fehlt oder zu viel ist (±10 % kcal gelten als erreicht)
  const teile = []; if (zk) { if (gk < zk * 0.9) teile.push(`noch ${zahlDE(zk - gk)} kcal bis zum Ziel`); else if (gk > zk * 1.1) teile.push(`${zahlDE(gk - zk)} kcal über dem Ziel`); }
  if (zp && gp < zp) teile.push(`${zahlDE(zp - gp)} g Protein fehlen`);
  const fazit = zk || zp ? (teile.length ? `<span class="chip warn">${teile.join(' · ')}</span>` : '<b>Ziel erreicht</b>') : (s.kcal || s.protein ? `<b>${zahlDE(gk)} kcal · ${zahlDE(gp)} g Protein</b>` : '');
  return `<div class="plan-rest"><p class="klein" style="margin:0"><b>Geplant:</b> ${zahlDE(sp.kcal)} kcal · ${zahlDE(sp.protein)} g Protein (noch nicht bestätigt)${fazit ? ` → mit Plan: ${fazit}` : ''}</p>
    <div class="knopfreihe" style="margin:6px 0 0"><button class="klein" data-a="tb-tag-gegessen" data-v="${esc(tag)}" title="${sp.eintraege} ${sp.eintraege === 1 ? 'Eintrag' : 'Einträge'}">${ico('haken', 'klein')} Alles Geplante als gegessen bestätigen</button></div></div>`;
}
/* Wochenübersicht: heute + 6 Tage. Vergangenes/heute = gegessen (+ Rest-Plan), Zukunft = Plan */
function wochenPlanHtml(ziele) {
  const zk = ziele && ziele.kcal ? Number(ziele.kcal) : null, zp = ziele && ziele.protein ? Number(ziele.protein) : null;
  const tage = [...Array(7)].map((_, i) => plusTage(heute(), i));
  const zeilen = tage.map(t => { const g = tagWerte(t), p = tagWerte(t, 'plan'); const k = g.kcal + p.kcal, pr = g.protein + p.protein; const leer = !g.eintraege && !p.eintraege;
    const name = t === heute() ? 'Heute' : new Date(t + 'T12:00:00').toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' });
    const pAnteil = zp ? Math.min(100, Math.round(pr / zp * 100)) : 0;
    return `<tr class="${t === tbDatum ? 'aktiv' : ''}" data-tag-zeile="${t}"><th><a href="#/tagebuch/${t}">${esc(name)}</a></th>
      <td>${leer ? '<span class="leise">–</span>' : `${zahlDE(k)}${zk ? `<small class="leise"> / ${zahlDE(zk)}</small>` : ''}`}</td>
      <td>${leer ? '<span class="leise">–</span>' : `${zahlDE(pr)}${zp ? `<small class="leise"> / ${zahlDE(zp)}</small>` : ''}`}${zp && !leer ? `<span class="spur mini" aria-hidden="true"><i style="width:${pAnteil}%"></i></span>` : ''}</td>
      <td class="klein">${leer || typeof tagKosten !== 'function' ? '<span class="leise">–</span>' : kostenText(tagKosten(t))}</td>
      <td class="klein wp-status">${leer ? `<a href="#/tagebuch/${t}">leer</a>` : p.eintraege ? `<span class="chip plan" title="${p.eintraege} geplante Einträge">geplant</span>` : '<span class="chip ok">gegessen</span>'}</td></tr>`; }).join('');
  return `<h2>Diese Woche</h2>
  <p class="leise klein" style="margin-top:-4px">Gegessen + geplant je Tag · Tag antippen öffnet ihn im Tagebuch · <a href="#/ziele">Ziele anpassen</a></p>
  <div class="tabelle-wrap"><table class="verlauf-tabelle wochenplan-tabelle"><thead><tr><th>Tag</th><th>kcal</th><th>Prot. (g)</th><th>€</th><th><span class="sr-only">Status</span></th></tr></thead><tbody>${zeilen}</tbody></table></div>`;
}
// 2.33: Tagebuch-Bilanz wie auf „Heute“ (ein Ring kcal + Proteinbalken); alte Kachel-Bilanz bleibt als Rückfall
const tbBilanz = (s, ziele) => typeof heuteBilanzHtml === 'function' ? heuteBilanzHtml(s, { eintraege: 0 }, ziele, { tagebuch: true }) : bilanzHtml(s, ziele);
let tbTagStand = null;   // an welchem Kalendertag tbDatum zuletzt gesetzt wurde
function vTagebuch2(datum) {
  // Über Nacht offen gelassen (iPhone-App wird nur fortgesetzt): ohne Datum in der Adresse wieder auf den neuen Tag springen
  if (!datum && tbTagStand && tbTagStand !== heute()) tbDatum = null;
  if (datum && /^\d{4}-\d\d-\d\d$/.test(datum)) tbDatum = datum; if (!tbDatum) tbDatum = heute(); tbTagStand = heute();
  const tag = tbDatum, s = tagWerte(tag), sp = tagWerte(tag, 'plan'), ziele = aktuelleZiele(tag), info = (D.tage || {})[tag] || {};
  const zukunft = tag > heute(), grenze = plusTage(heute(), PLAN_TAGE);
  const ein = D.tagebuch.filter(e => e.datum === tag).sort((a, b) => (a.zeit || '').localeCompare(b.zeit || ''));
  const zeileBalken = ([k, n, einh]) => { const z = ziele && ziele[k] != null && ziele[k] !== '' ? Number(ziele[k]) : null; const w = s[k]; const pct = z ? Math.min(100, Math.round(w / z * 100)) : 0;
    return `<div class="zeile2"><span>${n}</span><span class="spur">${z ? `<i class="${w >= z ? 'voll' : ''}" style="width:${pct}%"></i>` : ''}</span><span class="wert"><b>${zahlDE(w, einh === 'kcal' ? 0 : 1)}</b>${z ? ` / ${zahlDE(z)}` : ''} ${einh}${z && w >= z ? `<span class="ziel-info">${w - z >= (einh === 'kcal' ? 10 : 1) ? zahlDE(w - z, einh === 'kcal' ? 0 : 1) + ' ' + einh + ' über dem eingestellten Ziel' : 'eingestelltes Ziel erreicht'}</span>` : z ? `<span class="ziel-info">noch ${zahlDE(z - w, einh === 'kcal' ? 0 : 1)} ${einh} bis zum eingestellten Ziel</span>` : ''}${s.fehlend[k] ? ` <span class="chip warn" title="${s.fehlend[k]} Einträge ohne Wert">${s.fehlend[k]}× ?</span>` : ''}</span></div>`; };
  const rest = D.restportionen.filter(p => p.portionen > 0);
  // 2.38: Tagebuch zeigt nur den gewählten Tag. Grundlage/Vollständigkeit und „Ganzen Tag übertragen“ im „…“-Menü am Tageskopf;
  // „Essen hinzufügen“ ist aufklappbar (offen, solange der Tag leer ist oder gesucht wird). Woche, Woche füllen, Auswertung → „Planen“.
  const addOffen = tbAddOffen === tag || !ein.length || !!tbSuche || (typeof tbKorb !== 'undefined' && arr(tbKorb).length > 0);
  const tagMenue = aktionsMenue('Weitere Aktionen für diesen Tag', [
    ein.length ? { a: 'tb-kopie-vorschau', v: '', text: 'Ganzen Tag auf andere Tage übertragen …' } : null,
    zukunft ? null : { a: 'tb-voll-umschalten', v: tag, text: info.vollstaendig ? 'Markierung „vollständig“ entfernen' : 'Tag als vollständig protokolliert markieren' },
    { a: 'tb-grundlage', v: tag, text: tbGrundlage ? 'Grundlage ausblenden' : 'Grundlage und Vollständigkeit' },
    { a: 'tb-zu-planen', v: tag, text: 'Auswertung Woche/Monat und Planen' }]);
  return `<div class="tagnav"><button class="klein" data-a="tb-tag" data-v="-1" aria-label="Vortag">${ico('zurueck', 'klein')}</button>
    <strong>${tag === heute() ? 'Heute' : tag === plusTage(heute(), 1) ? 'Morgen · ' + datumDE(tag) : datumDE(tag)}${zukunft ? ' <span class="chip plan">Plan</span>' : ''}${info.vollstaendig ? ' <span class="chip ok" title="Tag vollständig protokolliert">vollständig</span>' : ''}</strong>
    <span class="tagnav-r"><button class="klein" data-a="tb-tag" data-v="1" aria-label="Nächster Tag" ${tag >= grenze ? 'disabled' : ''}>${ico('weiter', 'klein')}</button>${tagMenue}</span></div>
  ${tag !== heute() ? `<p class="tagnav-heute"><button class="still klein" data-a="tb-heute">Zurück zu heute</button></p>` : ''}
  ${tag === heute() ? trainingRueckfrageHtml(true) : ''}
  <div class="flaeche tb-kompakt${zukunft ? ' ist-plan' : ''}">${zukunft ? `<p class="plan-kopf">${ico('uhr', 'klein')} Geplant – zählt erst, wenn du es am Tag als gegessen bestätigst.</p>${tbBilanz(sp, ziele)}` : tbBilanz(s, ziele)}
    ${!zukunft && sp.eintraege ? planRestHtml(s, sp, ziele, tag) : ''}
    ${tbGrundlage ? `<p class="leise klein tb-grundlage" style="margin:6px 0 0">Laut protokollierten Einträgen (${s.eintraege}). ${ziele ? `Ziele: ${esc(ziele.herkunft)}.` : '<a href="#/ziele">Ziele festlegen</a> (optional).'} Fehlende Einträge heißen nicht, dass nichts gegessen wurde.${zukunft ? '' : ` <label style="margin-top:6px"><input type="checkbox" data-a="tb-vollstaendig" ${info.vollstaendig ? 'checked' : ''}> Tag vollständig protokolliert</label>`}</p>` : ''}</div>
  ${tag >= heute() && typeof wasFehltHtml === 'function' ? (w => w ? `<details class="tb-fehlt"><summary>Was fehlt noch?</summary>${w}</details>` : '')(wasFehltHtml(tag, zukunft ? { kcal: 0, protein: 0 } : s, sp, ziele)) : ''}
  <h2 class="sr-only">${zukunft ? 'Plan' : 'Mahlzeiten'}</h2>${kopierVorschauHtml(ein)}${eintraegeHtml(ein, tag)}
  <details class="tb-add" id="tb-add"${addOffen ? ' open' : ''}><summary><h2 id="tb-hinzufuegen">${zukunft ? `Essen für ${datumDE(tag)} planen` : 'Essen hinzufügen'}</h2></summary>
  ${tag === heute() ? `<label class="klein heute-planen"><input type="checkbox" data-a="tb-heute-planen" ${heutePlanenAn(D) ? 'checked' : ''}> Heute planen – Neues wird als geplant eingetragen und zählt erst nach „✓ gegessen“</label>` : ''}
  <div class="zeile"><label class="such-feld" style="flex:1 1 220px"><span class="sr-only">Suchen: Lebensmittel, Marke, Barcode, Rezept</span>${ico('suche', 'klein')}<input id="tb-suche" type="search" enterkeyhint="search" value="${esc(tbSuche)}" placeholder="Lebensmittel, Marke, Barcode oder Rezept" autocomplete="off"></label><button class="klein scan-knopf" data-a="scan-start" aria-label="Barcode mit der Kamera scannen">📷 Scannen</button></div>
  ${slotWahlHtml()}
  ${typeof ersetzenHinweisHtml === 'function' ? ersetzenHinweisHtml(tag) : ''}
  <details class="tb-schnell-ein"><summary>⚡ Schnelleintrag – nur kcal (Schätzung)</summary><form id="tb-schnelleintrag" class="zeile" style="align-items:flex-end">
    <label class="feld"><span>kcal</span><input name="kcal" type="number" min="1" max="5000" inputmode="numeric" required style="width:6em"></label>
    <label class="feld" style="flex:1 1 140px"><span>Titel (optional)</span><input name="titel" placeholder="Essen auswärts"></label>
    <label class="feld"><span>Eiweiß g</span><input name="protein" type="number" min="0" inputmode="decimal" style="width:5em"></label><label class="feld"><span>Fett g</span><input name="fett" type="number" min="0" inputmode="decimal" style="width:5em"></label><label class="feld"><span>KH g</span><input name="kh" type="number" min="0" inputmode="decimal" style="width:5em"></label>
    <button class="haupt klein" type="submit">Eintragen</button></form><p class="leise klein" style="margin:2px 0 0">Wird als „Schätzung“ markiert. Leere Felder bleiben unbekannt. Für Döner, Pizza, Burger … einfach oben suchen – dort gibt es Schätzwerte mit Portionen.</p></details>
  <div id="tb-schnell"${tbSuche.trim() ? ' hidden' : ''}>${typeof schnellStartHtml === 'function' ? schnellStartHtml(tag) : ''}</div>
  <div id="tb-standard">${standardListeHtml()}</div>
  <div id="tb-korb">${korbHtml()}</div>
  <div id="tb-treffer">${tbTreffer()}</div>
  <div id="tb-online">${offOnlineHtml()}</div>
  ${typeof vorlagenKachelnHtml === 'function' ? vorlagenKachelnHtml() : ''}
  ${rest.length && !zukunft ? `<h4>Restportionen</h4><div class="schnellwahl">${rest.map(p => `<button class="klein" data-a="rest-essen" data-v="${esc(p.id)}" data-p="1">${ico('portion', 'klein')} ${esc(kurztitel(p.titel))} · 1 Portion</button>${p.portionen >= 0.5 ? `<button class="klein still" data-a="rest-essen" data-v="${esc(p.id)}" data-p="0.5" aria-label="halbe Portion ${esc(kurztitel(p.titel))}">½</button>` : ''}`).join('')}</div>` : ''}
  ${schnellwahlHtml()}
  <details class="klein"><summary>Freier Eintrag oder eigenes Lebensmittel anlegen</summary>${tbFormulare()}</details>
  </details>
  ${!zukunft ? mikroKarteHtml(tag) : ''}
  <div class="aktionsleiste tb-leiste"><button class="haupt gross-plus" data-a="tb-fokus">${ico('plus')} ${zukunft ? 'Essen planen' : heutePlanenAn(D) && tag === heute() ? 'Essen für heute planen' : 'Essen hinzufügen'}</button></div>`;
}
let tbAddOffen = null, tbGrundlage = false;   // 2.38: „Essen hinzufügen“ für diesen Tag offen? Grundlage eingeblendet?
document.addEventListener('click', ev => { const z = ev.target.closest('tr[data-tag-zeile]'); if (!z || ev.target.closest('a, button')) return; location.hash = '#/tagebuch/' + z.dataset.tagZeile; });
document.addEventListener('toggle', ev => { if (ev.target.id === 'tb-add') tbAddOffen = ev.target.open ? tbDatum : null; }, true);
/* ---------- 2.38 Planen: Woche (7 Zeilen), Woche füllen, Kochplan/Gerichte, Auswertung (zugeklappt) ---------- */
function letzte7Html(tag) {
  const ziele = aktuelleZiele(); const tage7 = [...Array(7)].map((_, i) => plusTage(tag > heute() ? heute() : tag, i - 6));
  const w7 = tage7.map(t => ({ t, s: tagWerte(t), voll: ((D.tage || {})[t] || {}).vollstaendig }));
  const mitDaten = w7.filter(x => x.s.eintraege); const maxK = Math.max(1, ...w7.map(x => x.s.kcal), ziele && ziele.kcal ? Number(ziele.kcal) : 0);
  return `<h3>Letzte 7 Tage</h3>
  <div class="woche" role="img" aria-label="Energie der letzten 7 Tage">${w7.map(x => `<div><i class="${x.voll ? '' : 'unv'}" style="height:${Math.round(x.s.kcal / maxK * 100)}%" title="${datumDE(x.t)}: ${zahlDE(x.s.kcal)} kcal${x.voll ? '' : ' (nicht als vollständig markiert)'}"></i>${new Date(x.t + 'T12:00:00').toLocaleDateString('de-DE', { weekday: 'short' })}</div>`).join('')}</div>
  <p class="leise klein">${mitDaten.length ? `Ø ${zahlDE(mitDaten.reduce((a, x) => a + x.s.kcal, 0) / mitDaten.length)} kcal · ${zahlDE(mitDaten.reduce((a, x) => a + x.s.protein, 0) / mitDaten.length)} g Protein an ${mitDaten.length} Tagen mit Einträgen (davon ${w7.filter(x => x.voll && x.s.eintraege).length} als vollständig markiert). Schraffiert = nicht als vollständig markiert.` : 'Noch keine Einträge in diesen 7 Tagen.'}</p>`;
}
function vPlanen() {
  const ziele = aktuelleZiele(); const tag = tbDatum && tbDatum <= heute() ? tbDatum : heute(); const nAusw = D.auswahl.length;
  return `<h1>Planen</h1>
  ${wochenPlanHtml(ziele)}
  ${typeof wocheFuellenHtml === 'function' ? wocheFuellenHtml() : ''}
  <section class="karte planen-kochen" aria-label="Kochen für mehrere Tage"><h2 class="karte-titel">Kochen für mehrere Tage</h2>
    <a class="ek-weiter" href="#/auswahl"><span><b>Gerichte</b>${nAusw ? ` <b class="zaehl">${nAusw}</b>` : ''}<br><span class="leise klein">Rezepte für „jetzt“ und „vorkochen“ – landen in der Einkaufsliste</span></span>${ico('weiter', 'klein')}</a>
    <a class="ek-weiter" href="#/planung"><span><b>Mehrere Tage planen</b><br><span class="leise klein">Gerichte, Kochtermine und Portionen vorschlagen lassen</span></span>${ico('weiter', 'klein')}</a></section>
  <details class="flaeche planen-auswertung"${typeof bgKurveTage !== 'undefined' && planenAuswertungOffen ? ' open' : ''}><summary><b>Auswertung</b> <span class="leise klein">– Gewicht, Wochenrückblick, letzte 7 Tage, Mikronährstoffe</span></summary>
    ${typeof bgGewichtVerlaufHtml === 'function' ? `${bgGewichtVerlaufHtml()}<p class="klein"><a class="knopf klein" href="#/woche/${bgKW(plusTage(heute(), new Date().getDay() === 0 ? 0 : -7)).key}">Wochenrückblick</a> <a class="knopf klein still" href="#/begleiter">Tagesbegleiter</a></p>` : ''}
    <h3>Woche / Monat</h3>${typeof auswertungZeitraumHtml === 'function' ? auswertungZeitraumHtml(tag) : ''}
    ${letzte7Html(tag)}
    <h3>Auswertung über mehrere Tage</h3>${auswertungHtml(tag)}
    <h3>Mikronährstoffe <span class="leise klein">– ${tag === heute() ? 'heute' : esc(datumDE(tag))}: protokolliert, Referenzwert, Abdeckung</span></h3>${mikroHtml(tag)}</details>`;
}
/* Häufige Suchen ohne allgemeinen BLS-Eintrag → verwandte Einträge als Hinweis (bewusst keine Gleichsetzung) */
const TB_VERWANDT = { skyr: ['Magerquark', 'Joghurt, fettarm', 'Hüttenkäse'], proteinriegel: ['Müsliriegel'], proteinpudding: ['Joghurt, fettarm'], 'griechischer joghurt': ['Joghurt, fettarm'], tofu: [], seitan: [], wrap: ['Weizentortilla'], toast: ['Toastbrot'], semmel: ['Brötchen'], schrippe: ['Brötchen'], bratkartoffeln: ['Kartoffeln, gekocht'], pommes: ['Pommes frites, aus dem Ofen'], cappuccino: ['Kaffee', 'Fettarme Milch'], latte: ['Kaffee', 'Fettarme Milch'], energy: ['Cola'] };
/* Trefferbewertung Lebensmittelsuche (kleiner = besser, 99 = kein Treffer).
   Name vor Alias; Wortanfang vor Wortinnerem; ein Treffer nur auf ein Beiwort im Alias (z. B. „mageres Rindfleisch“ bei „mager“) ist schwach
   und wird ausgeblendet, sobald es passende Treffer gibt. Mehrere Wörter müssen alle vorkommen (Reihenfolge egal). */
const RE_ESC = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// Suchfelder einmal vorbereiten (normalisiert, Wortteile, Originalwörter) – sonst kostet jede Eingabe bei ~900 Einträgen spürbar Zeit
const SUCH_FELD_CACHE = new Map();
function suchFeld(o) {
  let f = SUCH_FELD_CACHE.get(o); if (f) return f;
  const s = suchNorm(o); const orig = String(o).split(/[\s,()–-]+/).filter(Boolean);
  f = { o: String(o), ol: String(o).toLowerCase(), s, sk: s.replace(/,/g, ''), tok: s.split(/[^a-z0-9]+/).filter(Boolean), teile: s.split(/[\s,]+/).filter(Boolean), orig: orig.map(w => [w, suchNorm(w)]) };
  SUCH_FELD_CACHE.set(o, f); return f;
}
function suchBewertung(name, aliases, qn, roh) {
  const worte = qn.split(/[\s,]+/).filter(Boolean);
  const umlaut = roh && /[äöüß]/.test(roh) ? roh : '';   // „öl“ soll nicht zuerst „Oliven“ treffen
  let best = 99;
  const pruefe = (o, alias) => {
    if (!o) return; const f = suchFeld(o); const s = f.s; let p;
    if (s === qn || f.sk === qn) p = 0;
    else if (s.startsWith(qn + ',') || s.startsWith(qn + ' ')) p = 0.5;
    else if (s.startsWith(qn)) p = 1;
    else if (worte.length > 1 && worte.every(w => f.tok.some(t => t.startsWith(w)))) p = 1.5;
    else if (worte.length === 1 && f.tok.some(t => t.startsWith(qn))) p = 2;
    else if (worte.length === 1 && f.teile.some(x => x.length > qn.length && x.endsWith(qn))) p = 2.5;   // Grundwort eines zusammengesetzten Worts, z. B. „Rapsöl“ bei „öl“
    else if (qn.length >= 4 && worte.every(w => s.includes(w))) p = 3;   // sonstiges Wortinneres
    else return;
    // Trifft ein einzelnes Suchwort nur ein klein geschriebenes Beiwort („mageres“, „gekocht“), ist das kein passender Name
    if (worte.length === 1 && p > 0) { const w = f.orig.find(x => x[1].startsWith(worte[0])); if (w && /^[a-zäöüß]/.test(w[0])) p = Math.max(p, 2) + 2; }
    if (umlaut && !f.ol.includes(umlaut)) p += 2;
    if (alias) p += p >= 2 ? 2 : 0.3;
    if (p < best) best = p;
  };
  pruefe(name, false); const al = arr(aliases); for (let i = 0; i < al.length; i++) pruefe(al[i], true);
  return best;
}
// Vorsichtige Tippfehlertoleranz: höchstens 1 Fehler (ab 5 Zeichen) bzw. 2 (ab 9 Zeichen), Vertauschung zählt als 1
function tippAbstand(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1; const d = []; for (let i = 0; i <= a.length; i++) { d[i] = [i]; } for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) { let zeileMin = 99; for (let j = 1; j <= b.length; j++) { const k = a[i - 1] === b[j - 1] ? 0 : 1; d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + k); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1); zeileMin = Math.min(zeileMin, d[i][j]); } if (zeileMin > max) return max + 1; }
  return d[a.length][b.length];
}
function tippVorschlaege(qn) {
  const max = qn.length >= 9 ? 2 : qn.length >= 5 ? 1 : 0; if (!max) return [];
  return K.zutaten.filter(z => Object.keys(z.bls || {}).length).map(z => { const kand = [z.name, ...arr(z.aliases)].flatMap(n => { const s = suchNorm(n); return [s, s.split(/[\s,]+/)[0]]; }); return [z, Math.min(...kand.map(s => tippAbstand(qn, s.slice(0, qn.length + max), max)))]; })
    .filter(([, d]) => d <= max).sort((a, b) => a[1] - b[1] || a[0].name.length - b[0].name.length).slice(0, 4).map(([z]) => z);
}
/* 2.41 (C1): kompletter BLS 4.0 (Max Rubner-Institut, CC BY 4.0) als Nachlade-Datei – erst bei der ersten Suche geladen,
   danach vom Service Worker offline gespeichert. Die kuratierten Lebensmittel stehen vorn, BLS-Treffer danach (mit Mikros). */
let BLS = null, blsLaedt = null, blsFehler = null, blsLadezeit = null, tbWenig = false;
const BLS_SYNONYME = { 'gummibärchen': 'fruchtgummi', 'gummibaerchen': 'fruchtgummi', 'gummibärchen haribo': 'fruchtgummi', 'weißbier': 'weizenbier', 'weissbier': 'weizenbier', 'harzer': 'sauermilchkäse', 'harzer käse': 'sauermilchkäse', 'harzer kaese': 'sauermilchkäse', 'nutella': 'nuss-nougat-creme', 'leberwurst geflügel': 'geflügelleberwurst', 'geflügel leberwurst': 'geflügelleberwurst', 'obatzda': 'obazda', 'obatzter': 'obazda', 'ramen': 'nudelsuppe', 'instant ramen': 'nudelsuppe' };
function blsLaden() {
  if (BLS || blsLaedt) return blsLaedt; const t0 = performance.now(); blsFehler = null;
  blsLaedt = fetch('data/bls-4.0.json').then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then(j => {
    const kuratiert = new Set(K.zutaten.flatMap(z => Object.keys(z.bls || {})));
    const l = j.d.filter(r => !kuratiert.has(r[0])).map(r => { const werte = {}; j.felder.forEach((f, i) => { werte[f] = r[i + 2]; });
      const z = { id: 'bls:' + r[0], name: r[1], bls: { [r[0]]: { name: r[1], werte } }, aliases: [], aus_bls: true, fluessig: /^[NP]/.test(r[0]) }; if (typeof Z !== 'undefined' && !Z[z.id]) Z[z.id] = z; return z; });
    BLS = l; blsLadezeit = Math.round(performance.now() - t0);
    const el = document.getElementById('tb-treffer'); if (el && tbSuche.trim().length >= 2) { el.innerHTML = tbTreffer(); if (typeof offOnlineZeichnen === 'function') offOnlineZeichnen(); }
  }).catch(e => { blsFehler = e.message; blsLaedt = null; const el = document.getElementById('tb-treffer'); if (el && tbSuche.trim().length >= 2) el.innerHTML = tbTreffer(); });
  return blsLaedt;
}
// Einträge aus früheren Sitzungen (zutat „bls:…“) brauchen die Datei nicht – Werte stehen im Eintrag; der Name kommt aus dem Eintrag
// Gespeicherte Verweise auf BLS-Lebensmittel (Standard, Merkliste, Preise, eigene Mahlzeiten) → Datei gleich im Hintergrund nachladen.
// Gebuchte Tagebuch-Einträge brauchen sie nicht (Werte sind eingefroren).
setTimeout(() => { try { if (typeof D === 'undefined') return; const s = JSON.stringify(Object.keys(D).filter(k => k !== 'tagebuch').map(k => D[k])); if (s.includes('"bls:')) blsLaden().then(() => { const fokus = document.activeElement; if (BLS && typeof route === 'function' && !(fokus && fokus.matches('input, textarea, select'))) route(); }); } catch (e) { /* ohne Netz: beim nächsten Start */ } }, 800);
/* 2.41.1 (A1): eine Rangliste über kuratierte und BLS-Lebensmittel:
   1. exakter Name, 2. Grundlebensmittel vor Gerichten (BLS-Gruppen X/Y/D, „mit …“, -torte/-knödel …), 3. Treffer nur über Alias bzw. Synonym,
   4. Suchwort nur Anfang eines längeren Alias-Worts (Weißwurst → Weißwurstsenf, Apfel → Apfelrotkohl) – erscheint gar nicht.
   Innerhalb einer Stufe: ganzes Wort vor Grundwort (Koch|schinken ist ein Schinken) vor Bestimmungswort (Schinken|wurst ist eine Wurst). */
const GERICHT_WORT = /(^|[\s,(])(mit|gefüllt\w*|überbacken|paniert|in aspik)\b|(torte|knödel|roulade|auflauf|pastete|presskopf|sülze|salat|suppe|eintopf|strudel|kuchen|pizza)\b/i;
const istGericht = z => { const c = Object.keys(z.bls || {})[0] || ''; return (z.aus_bls && /^[XYD]/.test(c)) || z.kategorie === 'fertiggericht' || GERICHT_WORT.test(z.name); };
function lmTreffer(varianten) {
  const [haupt] = varianten; const qk = haupt.qn.replace(/\s+/g, ''); const einWort = !/\s/.test(haupt.qn);
  const wortTyp = n => { if (!einWort) return 1; const tok = suchFeld(n).tok; if (tok.includes(qk)) return 0; if (tok.some(t => t.endsWith(qk))) return 1; return 2; };
  const quelle = [...K.zutaten.filter(z => Object.keys(z.bls || {}).length), ...(BLS || [])];
  const l = [];
  for (const z of quelle) {
    let pn = 99, pa = 99, ps = 99;
    varianten.forEach(v => { const n = suchBewertung(z.name, [], v.qn, v.roh); const a = arr(z.aliases).length ? suchBewertung('', z.aliases, v.qn, v.roh) : 99; if (v.syn) ps = Math.min(ps, n, a); else { pn = Math.min(pn, n); pa = Math.min(pa, a); } });
    if (pn >= 99 && pa >= 99 && ps >= 99) continue;
    const kompAlias = pn >= 99 && ps >= 99 && einWort && arr(z.aliases).some(a => suchFeld(a).tok.some(t => t.startsWith(qk) && t.length > qk.length + 2) && !suchFeld(a).tok.includes(qk));
    const b = pn < 99 ? (istGericht(z) ? 1 : 0) : kompAlias ? 3 : pa < 99 ? 2 : 2.5;
    l.push({ z, b, p: Math.min(pn, pa, ps), ex: pn === 0 ? 0 : 1, wt: pn < 99 ? wortTyp(z.name) : 2 });
  }
  const w = suchNorm((varianten.find(v => v.syn) || haupt).roh).split(/[\s,]+/)[0]; const pos = z => { const i = suchFeld(z.name).s.indexOf(w); return i < 0 ? 99 : i; };
  return l.sort((a, c) => a.ex - c.ex || a.b - c.b || a.wt - c.wt || a.p - c.p || pos(a.z) - pos(c.z) || (a.z.aus_bls ? 1 : 0) - (c.z.aus_bls ? 1 : 0) || a.z.name.length - c.z.name.length);
}
function tbTreffer() {
  const q = tbSuche.trim().toLowerCase(); if (q.length < 2) return '';
  if (!BLS && !blsLaedt && !blsFehler) blsLaden();
  const qn = suchNorm(q).replace(/\s+/g, ' ').trim();
  const roh = q.replace(/\s+/g, ' ').trim();
  // 2.34: englische Begriffe zusätzlich auf Deutsch suchen (chicken → Hähnchen …); bester Rang aus beiden Varianten
  const q2 = typeof suchUebersetzt === 'function' ? suchUebersetzt(roh) : null; const qn2 = q2 ? suchNorm(q2).replace(/\s+/g, ' ').trim() : null;
  // 2.41: Alltagsnamen ohne eigenen BLS-Namen (Gummibärchen → Fruchtgummi, Harzer → Sauermilchkäse …)
  const q3 = BLS_SYNONYME[roh] || null; const qn3 = q3 ? suchNorm(q3).replace(/\s+/g, ' ').trim() : null;
  const sb = (n, al) => Math.min(suchBewertung(n, al, qn, roh), qn2 ? suchBewertung(n, al, qn2, q2) : 99, qn3 ? suchBewertung(n, al, qn3, q3) + 0.2 : 99);
  const rang = n => sb(n, []);
  const lmAlle = lmTreffer([{ qn, roh }, ...(qn2 ? [{ qn: qn2, roh: q2 }] : []), ...(qn3 ? [{ qn: qn3, roh: q3, syn: true }] : [])]);
  const lmDazu = [];   // „passt dazu“-Treffer (b 3) werden nicht gezeigt – Alias-Wortteile sind keine verlässliche Beilagen-Angabe
  const lmOk = lmAlle.filter(x => x.b < 3); const stark = lmOk.some(x => x.p < 3 && x.b < 2);
  const zt = lmOk.filter(x => !stark || x.p < 3.5 || x.b < 2).slice(0, 10).map(x => x.z);
  const eg = (D.lebensmittel || []).map(l => [l, sb(l.name + (l.marke ? ' ' + l.marke : ''), [l.gtin || ''])]).filter(([, p]) => p < 99).sort((a, b) => a[1] - b[1]).slice(0, 6).map(([l]) => l);
  const art = MARKEN_OBERBEGRIFFE[qn]; const ober = p => art && art(p) ? 2.5 : 99;   // z. B. „Proteinmilch“ → Protein-Milchgetränke
  const mk = (K.produkte || []).map(p => [p, Math.min(sb(p.name, [markeName(p), (p.marke || '') + ' ' + p.name, p.linie || '', p.gtin || '']), sb(markeName(p), []), ober(p))]).filter(([, s]) => s < 99).sort((a, b) => a[1] - b[1] || markeName(a[0]).length - markeName(b[0]).length).slice(0, 10).map(([p]) => p);
  const rz = K.rezepte.map(r => [r, rang(r.titel)]).filter(([, p]) => p < 99).sort((a, b) => a[1] - b[1]).slice(0, 5).map(([r]) => r);
  const mz = (D.mahlzeiten || []).filter(m => rang(m.name) < 99).slice(0, 4);
  // 2.36: Rezepte, die nicht zur Ernährungsweise/zu Allergien passen, ans Ende und gekennzeichnet (eintragen bleibt möglich – z. B. bei Einladungen)
  const rzAus = r => (typeof ausgeschlossen === 'function' ? arr(ausgeschlossen(r)) : []);
  rz.sort((a, b) => (rzAus(a).length ? 1 : 0) - (rzAus(b).length ? 1 : 0));
  const weiseName = ((WEISEN.find(w => w[0] === D.einstellungen.ernaehrungsweise) || [])[1] || '').toLowerCase();
  const rzHinweis = r => { const a = rzAus(r); return a.length ? `<br><span class="chip warn">passt nicht ${weiseName && weiseName !== 'alles' ? 'zu ' + esc(weiseName) : 'zu deinen Einstellungen'} (${esc(a.slice(0, 2).join(', '))})</span>` : ''; };
  // „Gericht aus Zutaten zusammenstellen“, wenn kein Rezept genau passt und im Namen Zutaten erkannt werden
  const gv = roh.length >= 3 && typeof gerichtVorschlag === 'function' ? gerichtVorschlag(roh) : [];
  const gerichtKarte = gv.length && !rz.some(r => rang(r.titel) <= 1) && (gv.filter(p => !/^Vorschlag/.test(p.grund)).length >= 2 || gv.some(p => p.rolle === 'sauce'))
    ? `<div class="karte gericht-karte"><p class="klein" style="margin:0"><b>${rz.length ? 'Lieber selbst zusammenstellen?' : `Kein Rezept „${esc(roh)}“?`}</b> Als Gericht aus einzelnen Zutaten zusammenstellen – Mengen danach frei änderbar, als Vorlage speicherbar.</p><div class="knopfreihe" style="margin:6px 0 0"><button class="klein" data-a="tb-gericht" data-v="${esc(roh)}">${ico('plus', 'klein')} Gericht aus Zutaten zusammenstellen</button></div>${q2 ? `<p class="leise klein" style="margin:4px 0 0">Gesucht auch als „${esc(q2)}“.</p>` : ''}</div>` : (q2 ? `<p class="leise klein">Gesucht auch als „${esc(q2)}“.</p>` : '');
  const rzKnopf = r => `<button class="klein" data-a="tb-rezept-zutaten" data-v="${esc(r.id)}" data-p="1" title="Zutaten einzeln eintragen – Mengen anpassbar">als Zutaten</button>`;
  const bl = [];   // 2.41.1: BLS-Treffer stehen in derselben Rangliste wie die kuratierten (zt)
  // 2.42 (F2): Fast Food / Restaurant als Schätzwerte mit typischen Portionen (data/auswaerts.js); Schwein nur ohne Ausschluss „Schwein“
  const ohneSchwein = typeof effektiveAusschluesse === 'function' && effektiveAusschluesse().includes('schwein');
  const aw = typeof AUSWAERTS === 'undefined' ? [] : AUSWAERTS.filter(x => !(x.schwein && ohneSchwein)).map(x => [x, sb(x.name, x.aliases)]).filter(([, p]) => p < 3.5).sort((a, b) => a[1] - b[1]).slice(0, 4).map(([x]) => x);
  const blsHinweis = !BLS ? (blsFehler ? `<p class="leise klein">Die vollständige BLS-Datenbank ist gerade nicht erreichbar (${esc(blsFehler)}) – beim nächsten Online-Start wird sie geladen.</p>` : '<p class="leise klein bls-laedt">Weitere Lebensmittel aus dem BLS 4.0 werden geladen …</p>') : '';
  const wenig = zt.length + eg.length + mk.length + bl.length < 3; tbWenig = wenig && qn.length >= 3 && !istBarcode(qn);
  const suchWege = wenig && qn.length >= 3 && !istBarcode(qn) ? `<div class="karte tb-mehr-suchen"><p class="klein" style="margin:0"><b>Wenig gefunden?</b> Online bei Open Food Facts suchen (Ergebnis bleibt nur auf diesem Gerät, Quelle wird genannt) oder den Barcode auf der Packung scannen.</p><div class="knopfreihe" style="margin:6px 0 0"><button class="klein" data-a="off-jetzt">Online suchen</button><button class="klein" data-a="scan-start">📷 Barcode scannen</button></div></div>` : '';
  const awHtml = aw.length ? `<h4 class="tg-titel">Auswärts (Schätzwerte)</h4><ul class="eintraege treffer">${aw.map(x => `<li><span class="tz-name"><b>${esc(x.name)}</b> <span class="chip warn">Schätzung</span><br><span class="leise klein">${zahlDE(x.je100.kcal)} kcal · ${zahlDE(x.je100.protein, 1)} g Eiweiß je 100 g · ${esc(x.hinweis || '')}</span><details class="klein tz-details"><summary>Quellen</summary><p class="klein">Werte: ${esc(x.quelle_werte)}</p><ul class="klein">${x.portionen.map(p => `<li>${esc(p.name)}: ${esc(p.quelle)}</li>`).join('')}</ul></details></span><span class="tz-aktion">${x.portionen.map((p, i) => `<button class="klein${i ? '' : ' haupt'}" data-a="tb-auswaerts" data-v="${esc(x.id)}" data-i="${i}">${esc(p.name)}</button>`).join('')}</span></li>`).join('')}</ul>` : '';
  if (!zt.length && !eg.length && !mz.length && !mk.length && !bl.length && aw.length) return awHtml + blsHinweis;
  if (!zt.length && !eg.length && !mz.length && !mk.length && !bl.length) {
    // Verwandte allgemeine Einträge nur als Hinweis anbieten – keine automatische Gleichsetzung; Tippfehler nur als Rückfrage
    const verw = (TB_VERWANDT[qn] || []).map(n => K.zutaten.find(z => z.name === n && Object.keys(z.bls || {}).length)).filter(Boolean);
    const tipp = verw.length ? [] : tippVorschlaege(qn);
    // Nur über den lokalen Bestand sprechen – ob es das Produkt online gibt, zeigt der Online-Bereich darunter
    const online = qn.length >= 3 || istBarcode(qn);
    return blsHinweis + suchWege + `<div class="hinweis klein"><b>${rz.length ? `Kein einzelnes Lebensmittel oder Produkt „${esc(tbSuche.trim())}“ – aber ${rz.length === 1 ? 'ein passendes Rezept' : 'passende Rezepte'} (unten).` : `In der App-Datenbank und deinen Produkten nichts zu „${esc(tbSuche.trim())}“.`}</b>${online ? (istBarcode(qn) ? ' Die Barcode-Abfrage läuft darunter.' : ' Darunter kannst du bei Open Food Facts suchen.') : ''}${tipp.length ? `<br>Meintest du: ${tipp.map(z => `<button class="klein still" data-a="tb-suche-setzen" data-v="${esc(z.name)}">${esc(z.name)}</button>`).join(' ')}` : ''}${verw.length ? `<br>Ähnlich, aber nicht gleich (Werte weichen ab): ${verw.map(z => `<button class="klein still" data-a="tb-suche-setzen" data-v="${esc(z.name)}">${esc(z.name)}</button>`).join(' ')}` : ''}
      ${online ? '' : '<br>Für die Online-Suche mindestens 3 Zeichen oder einen Barcode eingeben. Oder <a href="#/produkte/neu">Produkt mit den Werten vom Etikett anlegen</a>.'}</div>`
      + gerichtKarte + (rz.length ? `<h4 class="tg-titel">Rezepte mit „${esc(tbSuche.trim())}“</h4><ul class="eintraege treffer">${rz.map(r => `<li><span class="tz-name"><b>${esc(r.titel)}</b><br><span class="leise klein">Rezept</span>${rzHinweis(r)}</span><span class="tz-aktion"><button class="haupt klein" data-a="tb-rezept" data-v="${esc(r.id)}" data-p="1">${ico('plus', 'klein')} 1 Portion</button>${rzKnopf(r)}</span></li>`).join('')}</ul>` : '');
  }
  const gruppe = (titel, inhalt) => inhalt ? `<h4 class="tg-titel">${titel}</h4><ul class="eintraege treffer">${inhalt}</ul>` : '';
  const lmZeile = z => { const c = Object.keys(z.bls)[0]; const sm = startMenge(z); const fl = istFluessig(z); const zust = zustandText(z);
    return `<li><span class="tz-name"><b>${esc(z.name)}</b>${zust ? ` <span class="chip">${esc(zust)}</span>` : ''}${z.wert_hinweis ? ' <span class="chip warn">Näherung</span>' : ''}<br><span class="leise klein">allgemeiner Wert (${/^USDA-/.test(c) ? 'USDA' : 'BLS'}) · ${zahlDE(z.bls[c].werte.kcal)} kcal/100 g${fl ? (z.dichte ? ` · ${zahlDE(z.dichte, 2)} g/ml` : ' · ml ≈ g (Näherung)') : ''}${z.wert_hinweis ? `<br>${esc(z.wert_hinweis)}` : ''}</span>${typeof lmMengenChips === 'function' ? lmMengenChips(z) : ''}${typeof vorratSchalterHtml === 'function' ? vorratSchalterHtml(z.id) : ''}</span>
      <span class="tz-aktion"><label class="feld menge-feld"><span class="sr-only">Menge ${esc(z.name)}</span><input type="number" min="1" value="${sm.m}" data-gramm="${esc(z.id)}" inputmode="decimal"></label>${fl ? `<select data-einheit="${esc(z.id)}" aria-label="Einheit"><option value="ml" ${sm.e === 'ml' ? 'selected' : ''}>ml</option><option value="g" ${sm.e === 'g' ? 'selected' : ''}>g</option></select>` : '<span class="einh">g</span>'}
      <button class="haupt klein" data-a="tb-lm" data-v="${esc(z.id)}">${ico('plus', 'klein')} Eintragen</button><button class="klein" data-a="tb-korb-add" data-t="lm" data-v="${esc(z.id)}">+ Liste</button>${standardKnopf('lm', z.id)}<button class="klein still" data-a="preis-dlg" data-t="lm" data-v="${esc(z.id)}">€ Preis</button></span></li>`; };
  const egZeile = l => `<li><span class="tz-name"><b>${esc(l.name)}</b>${l.marke ? ' · ' + esc(l.marke) : ''}<br><span class="leise klein">eigenes Produkt · ${l.naehr.kcal != null ? zahlDE(l.naehr.kcal) + ' kcal/100 ' + (l.bezug === '100ml' ? 'ml' : 'g') : 'kcal unbekannt'}</span>${typeof vorratSchalterHtml === 'function' ? vorratSchalterHtml(l.zutat) : ''}</span>
      <span class="tz-aktion"><label class="feld menge-feld"><span class="sr-only">Menge ${esc(l.name)}</span><input type="number" min="1" value="${esc(l.portion || 100)}" data-gramm="${esc(l.id)}" inputmode="decimal"></label><span class="einh">${l.bezug === '100ml' ? 'ml' : 'g'}</span><button class="haupt klein" data-a="tb-eigen" data-v="${esc(l.id)}">${ico('plus', 'klein')} Eintragen</button><button class="klein" data-a="tb-korb-add" data-t="eigen" data-v="${esc(l.id)}">+ Liste</button>${standardKnopf('eigen', l.id)}<button class="klein still" data-a="preis-dlg" data-t="eigen" data-v="${esc(l.id)}">€ Preis</button></span></li>`;
  const rzZeile = r => `<li><span class="tz-name"><b>${esc(r.titel)}</b><br><span class="leise klein">Rezept · ${r.naehrwerte.pro_portion.kcal != null ? zahlDE(r.naehrwerte.pro_portion.kcal) + ' kcal/Portion' : 'kcal unbekannt'}</span>${rzHinweis(r)}</span><span class="tz-aktion"><button class="haupt klein" data-a="tb-rezept" data-v="${esc(r.id)}" data-p="1">${ico('plus', 'klein')} 1 Portion</button><button class="klein" data-a="tb-rezept" data-v="${esc(r.id)}" data-p="0.5">½ Portion</button><button class="klein" data-a="tb-korb-add" data-t="rezept" data-v="${esc(r.id)}" data-p="1">+ Liste</button>${rzKnopf(r)}</span></li>`;
  const mzZeile = m => `<li><span class="tz-name"><b>${esc(m.name)}</b><br><span class="leise klein">eigene Mahlzeit · ${m.eintraege.length} Teile</span></span><span class="tz-aktion"><button class="haupt klein" data-a="tb-mz-buchen" data-v="${esc(m.id)}">${ico('plus', 'klein')} Eintragen</button></span></li>`;
  const mkZeile = p => { const einh = p.bezug === '100ml' ? 'ml' : 'g'; const start = (standardFuer('marke', p.id) || {}).menge || (arr(p.portionen)[0] || {}).menge || (Number(p.packung) && p.packung <= 250 ? p.packung : 100);
    // Kompakt: Name, Marke/Variante, Packung, kcal + Eiweiß, knapper Prüfstatus – Quelle, Methodik, Zutaten und Unsicherheiten unter „Details“
    const zu = ZUORDNUNG[p.zuordnung] || ZUORDNUNG.wahrscheinlich;
    return `<li><span class="tz-name"><b>${esc(p.marke ? p.marke + ' ' : '')}${esc(p.name)}</b>${p.variante ? ` · ${esc(p.variante)}` : ''}<br><span class="leise klein">${p.naehr && p.naehr.kcal != null ? zahlDE(p.naehr.kcal) + ' kcal' : 'kcal ?'}${p.naehr && p.naehr.protein != null ? ' · ' + zahlDE(p.naehr.protein, 1) + ' g Eiweiß' : ''} je 100 ${einh}${Number(p.packung) ? ` · Packung ${zahlDE(p.packung)} ${esc(p.packung_einheit || einh)}` : ''}${p.zubereitung && /^Pulver/i.test(p.zubereitung) ? ' · Werte fürs Pulver' : ''}</span>
      <br><span class="chip ${zu[1]}" title="${esc(p.zuordnung_hinweis || '')}">${zu[0]}</span>${abneigungChip(p)}${p.abweichung ? ' <span class="chip warn">Quellen weichen ab</span>' : ''} <span class="leise klein">${p.quelle_art === 'hersteller' ? 'Herstellerangabe' : p.quelle_art === 'verpackung' ? 'Verpackung' : 'Händlerangabe'}${p.abgerufen ? ', ' + esc(datumDE(p.abgerufen)) : ''}</span>${mengenWahlHtml(p.id, 'marke', p)}${typeof vorratSchalterHtml === 'function' ? vorratSchalterHtml(p.zutat) : ''}
      <details class="klein tz-details"><summary>Details</summary>${markeDetailsHtml(p)}</details></span>
      <span class="tz-aktion"><label class="feld menge-feld"><span class="sr-only">Menge ${esc(p.name)}</span><input type="number" min="1" value="${esc(start)}" data-gramm="${esc(p.id)}" inputmode="decimal"></label><span class="einh">${einh}</span><button class="haupt klein" data-a="tb-marke" data-v="${esc(p.id)}">${ico('plus', 'klein')} Eintragen</button><button class="klein" data-a="tb-korb-add" data-t="marke" data-v="${esc(p.id)}">+ Liste</button>${standardKnopf('marke', p.id)}<button class="klein still" data-a="preis-dlg" data-t="marke" data-v="${esc(p.id)}">€ Preis</button></span></li>`; };
  const nurArt = a => tbArt === 'alle' || tbArt === a;
  const artChips = `<div class="chips-wrap tb-arten" role="group" aria-label="Trefferart">${[['alle', 'Alle'], ['lm', `Lebensmittel (${zt.length})`], ['marke', `Marken (${mk.length})`], ['rezept', `Rezepte (${rz.length})`], ['mz', `Mahlzeiten (${mz.length + eg.length})`]].map(([k, n]) => `<button class="filterchip" data-a="tb-art" data-v="${k}" aria-pressed="${tbArt === k}">${n}</button>`).join('')}</div>`;
  const blsZeile = z => lmZeile(z).replace('allgemeiner Wert (BLS)', 'BLS 4.0 – vollständige Datenbank');
  const dazuHtml = lmDazu.length ? `<li class="tz-dazu leise klein">Passt dazu: ${lmDazu.map(z => `<button class="klein still" data-a="tb-suche-setzen" data-v="${esc(z.name)}">${esc(z.name)}</button>`).join(' ')}</li>` : '';
  const lmHtml = zt.map((z, i) => (z.aus_bls ? blsZeile(z) : lmZeile(z)) + (i === 0 ? dazuHtml : '')).join('');
  return gerichtKarte + artChips + awHtml + (nurArt('lm') ? gruppe('Lebensmittel', lmHtml) + blsHinweis : '') + suchWege + (nurArt('marke') ? gruppe('Markenprodukte', mk.map(mkZeile).join('')) : '') + (nurArt('mz') ? gruppe('Eigene Produkte', eg.map(egZeile).join('')) + gruppe('Gespeicherte Mahlzeiten', mz.map(mzZeile).join('')) : '') + (nurArt('rezept') ? gruppe('Rezepte', rz.map(rzZeile).join('')) : '')
    + `<p class="leise klein">Startmengen sind Vorschläge – bitte anpassen. „+ Liste“ sammelt mehrere Lebensmittel (z. B. Magerquark und Haferflocken) und trägt sie gemeinsam ein; danach lässt sich die Mahlzeit speichern.</p>`;
}
/* Praktische Startmenge je Lebensmittelart (Eingabevorschlag, keine Datenangabe) */
function startMenge(z) {
  const n = suchNorm(z.name);
  if (istFluessig(z)) return /essig|\bol\b|ol,|sauce|sirup|honig|mirin|kecap/.test(n) || z.kategorie === 'fett' ? { m: 10, e: 'ml' } : { m: 200, e: 'ml' };
  if (/quark|joghurt|skyr|huttenkase/.test(n)) return { m: 150, e: 'g' };
  if (/flocken|musli|cornflakes|granola|porridge/.test(n)) return { m: 50, e: 'g' };
  if (/nuss|nusse|kerne|samen|mandel|pistazie|cashew|studentenfutter/.test(n)) return { m: 25, e: 'g' };
  if (/kase|gouda|emmentaler|mozzarella|feta|parmesan/.test(n)) return { m: 30, e: 'g' };
  if (/brot|brotchen|toast|brezel|croissant|tortilla|knackebrot|reiswaffel/.test(n)) return { m: 60, e: 'g' };
  if (/butter|margarine|creme|nougat|konfiture|marmelade|aufstrich/.test(n) || z.kategorie === 'fett') return { m: 15, e: 'g' };
  if (/pulver|pfeffer|salz|zimt|kreuzkummel|kurkuma|oregano|muskat|curry|natron/.test(n)) return { m: 2, e: 'g' };
  if (/schokolade|keks|chips|riegel|fruchtgummi/.test(n)) return { m: 30, e: 'g' };
  return { m: 100, e: 'g' };
}
/* Zubereitungszustand sichtbar machen: gekocht/gebraten/abgetropft im Namen, sonst „roh/trocken“, wenn es eine gegarte Variante gibt */
function zustandText(z) {
  const m = z.name.match(/(gekocht|gebraten|gebacken|abgetropft|getrocknet|aus der Dose|aus dem Glas|aus dem Ofen)/i); if (m) return m[1];
  const basis = suchFeld(z.name).s; return K.zutaten.some(x => x !== z && suchFeld(x.name).s.startsWith(basis + ', gekocht')) ? 'roh/trocken' : '';
}
function tbFormulare() {
  const f = (k, n) => `<label class="feld"><span>${n}</span><input type="number" name="${k}" min="0" step="any" inputmode="decimal" style="width:6.5em"></label>`;
  return `<form id="tb-frei"><h4>Freier Eintrag (z. B. auswärts gegessen)</h4><div class="zeile"><label class="feld" style="flex:2 1 200px"><span>Was?</span><input name="titel" required></label>${f('kcal', 'kcal')}${f('protein', 'Protein g')}${f('kh', 'KH g')}${f('fett', 'Fett g')}</div><p class="leise klein">Leere Felder bleiben unbekannt (nicht 0).</p><button class="haupt klein" type="submit">Eintragen</button></form><hr>
  <p class="klein"><a href="#/produkte/neu">Markenprodukt mit allen Angaben anlegen</a> (Barcode, Packung, Allergene, Quelle, Prüfstatus) · <a href="#/produkte">alle Produkte</a></p><form id="tb-lm-neu"><h4>Schnell: eigenes Lebensmittel (Werte laut Etikett)</h4><div class="zeile"><label class="feld" style="flex:2 1 180px"><span>Name</span><input name="name" required></label><label class="feld"><span>Marke</span><input name="marke"></label><label class="feld"><span>Barcode (GTIN)</span><input name="gtin" inputmode="numeric" pattern="[0-9]{8,14}" title="8 bis 14 Ziffern"></label></div>
   <div class="zeile"><label class="feld"><span>Bezug</span><select name="bezug"><option value="100g">je 100 g</option><option value="100ml">je 100 ml</option></select></label>${f('kcal', 'kcal')}${f('protein', 'Protein')}${f('kh', 'Kohlenh.')}${f('zucker', 'davon Zucker')}${f('fett', 'Fett')}${f('ballaststoffe', 'Ballastst.')}${f('salz', 'Salz')}${f('portion', 'übliche Portion g/ml')}</div>
   <label class="feld"><span>Quelle</span><select name="quelle"><option>Etikett</option><option>eigene Schätzung</option></select></label>
   <p class="leise klein">Bleibt nur in deinem Profil auf diesem Gerät – nichts davon gelangt in den öffentlichen Katalog. Spätere Änderungen verändern bereits gebuchte Einträge nicht.</p><button class="haupt klein" type="submit">Speichern</button></form>`;
}
vTagebuch2.danach = () => {
  const s = $('#tb-suche'); if (s) { s.addEventListener('input', () => { tbSuche = s.value; $('#tb-treffer').innerHTML = tbTreffer(); offOnlineSuche(s.value); const sst = $('#tb-schnell'); if (sst) { sst.hidden = !!s.value.trim(); if (!sst.hidden && !sst.innerHTML.trim() && typeof schnellStartHtml === 'function') sst.innerHTML = schnellStartHtml(tbDatum || heute()); } });
    s.addEventListener('keydown', ev => { if (ev.key === 'Enter' && offOnline.status === 'bereit') { ev.preventDefault(); offOnlineSuche(s.value, true); } }); }   // Eingabetaste = online suchen
  if (tbSuche && offOnline.q !== tbSuche.trim()) offOnlineSuche(tbSuche);
  // 2.42 (F1): Schnelleintrag – nur kcal (optional Makros), als Schätzung gekennzeichnet
  const se = $('#tb-schnelleintrag'); if (se) se.addEventListener('submit', ev => { ev.preventDefault(); const n = k => se[k].value === '' ? null : Number(String(se[k].value).replace(',', '.'));
    const kc = n('kcal'); if (!(kc > 0)) return; const titel = se.titel.value.trim() || 'Essen auswärts';
    aendere(`${titel} (${zahlDE(kc)} kcal, Schätzung) eingetragen`, d => d.tagebuch.push({ id: uid('mz'), datum: tbDatum, zeit: new Date().toTimeString().slice(0, 5), quelle: 'schnell', mahlzeit: neuerEintragSlot(), titel, portionen: 1, einheit: 'Portion', naehr: { kcal: kc, protein: n('protein'), kh: n('kh'), fett: n('fett'), ballaststoffe: null }, mikro: null, schaetzung: true, status: 'unvollstaendig', datenquelle: 'eigene Schätzung (Schnelleintrag)' })); });
  const fr = $('#tb-frei'); if (fr) fr.addEventListener('submit', ev => { ev.preventDefault(); const n = k => fr[k].value === '' ? null : Number(fr[k].value);
    aendere('Eingetragen', d => d.tagebuch.push({ id: uid('mz'), datum: tbDatum, zeit: new Date().toTimeString().slice(0, 5), quelle: 'frei', mahlzeit: neuerEintragSlot(), titel: fr.titel.value, portionen: 1, einheit: 'Portion', naehr: { kcal: n('kcal'), protein: n('protein'), kh: n('kh'), fett: n('fett'), ballaststoffe: null }, mikro: null, status: 'unvollstaendig' })); });
  const lm = $('#tb-lm-neu'); if (lm) lm.addEventListener('submit', ev => { ev.preventDefault(); const n = k => lm[k].value === '' ? null : Number(lm[k].value);
    aendere('Lebensmittel gespeichert', d => { (d.lebensmittel = d.lebensmittel || []).push({ id: uid('lm'), name: lm.name.value.trim(), marke: lm.marke.value.trim() || null, gtin: lm.gtin.value.trim() || null, bezug: lm.bezug.value, naehr: { kcal: n('kcal'), protein: n('protein'), kh: n('kh'), zucker: n('zucker'), fett: n('fett'), ballaststoffe: n('ballaststoffe'), salz: n('salz') }, portion: n('portion'), quelle: lm.quelle.value, erfasst: heute(), version: 1 }); });
    tbSuche = lm.name.value; route(); });
};
// Abneigungsstufe sofort speichern (nicht erst beim „Weiter“)
document.addEventListener('change', ev => { const el = ev.target; if (el.dataset && el.dataset.abneigung) { const zid = el.dataset.abneigung; const v = Number(el.value); aendere('Abneigung geändert', d => { d.einstellungen.abneigungen = Object.assign({}, d.einstellungen.abneigungen); if (v) d.einstellungen.abneigungen[zid] = v; else delete d.einstellungen.abneigungen[zid]; }, { neuZeichnen: false }); } });
/* Aktionen dieses Moduls (vor den Aktionen von app.js registriert) */
document.addEventListener('click', ev => {
  const b = ev.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a, v = b.dataset.v;
  switch (a) {
    case 'einr-zurueck': { const f = $('#einr-form'); if (f) einrichtungSpeichern(f, false); location.hash = '#/einrichtung/' + Math.max(0, einrSchritt - 1); break; }
    case 'einr-ueberspringen': aendere('Einrichtung übersprungen – jederzeit unter Profil möglich', d => { d.einstellungen.einrichtung = d.einstellungen.einrichtung || 'uebersprungen'; }, { neuZeichnen: false }); location.hash = '#/heute'; break;
    case 'abneigung-weg': { const z = Z[v]; aendere(`${z ? z.name : 'Abneigung'} entfernt – keine Angabe mehr`, d => { if (d.einstellungen.abneigungen) delete d.einstellungen.abneigungen[v]; }, { neuZeichnen: false }); const row = b.closest('.abneigung-zeile'); if (row) row.remove(); break; }
    case 'abneigung-add': { const i = $('#abneigung-neu'); const z = ZN[(i.value || '').trim()]; if (!z) { toast('Bitte eine Zutat aus der Liste wählen'); break; } const box = $('#abneigungen'); if (!box.querySelector(`[data-abneigung="${z.id}"]`)) { box.insertAdjacentHTML('beforeend', abneigungZeile(z.id, 2)); aendere(`${z.name} als Abneigung gespeichert`, d => { d.einstellungen.abneigungen = Object.assign({}, d.einstellungen.abneigungen, { [z.id]: 2 }); }, { neuZeichnen: false }); } i.value = ''; break; }
    case 'profil-wechseln': profilWechseln(v); break;
    case 'profil-umbenennen': { const l = profilListe(); const p = l.find(x => x.id === v); const n = prompt('Neuer Name', p.name); if (n && n.trim()) { p.name = n.trim().slice(0, 30); try { localStorage.setItem(PROFILE_SPEICHER, JSON.stringify(l)); } catch (e) { /* */ } route(); } break; }
    case 'tb-tag': tbDatum = plusTage(tbDatum || heute(), Number(v)); if (tbDatum > plusTage(heute(), PLAN_TAGE)) tbDatum = plusTage(heute(), PLAN_TAGE); location.hash = '#/tagebuch/' + tbDatum; break;
    case 'tb-heute': tbDatum = heute(); location.hash = '#/tagebuch/' + tbDatum; break;
    case 'tb-gegessen': { const e0 = D.tagebuch.find(x => x.id === v); if (!e0) return; if (e0.datum > heute()) { toast('Erst am Tag selbst als gegessen bestätigen – oder den Eintrag auf heute verschieben (bearbeiten).'); return; }
      aendere(`${kurztitel(e0.titel)} als gegessen bestätigt`, d => { const e = d.tagebuch.find(x => x.id === v); delete e.geplant; e.gegessen_am = new Date().toISOString(); if (e.datum === heute()) e.zeit = new Date().toTimeString().slice(0, 5); }); break; }
    case 'tb-slot-gegessen': case 'tb-tag-gegessen': { const tag = a === 'tb-tag-gegessen' ? v : tbDatum; if (tag > heute()) return;
      const ids = D.tagebuch.filter(e => e.datum === tag && e.geplant && (a === 'tb-tag-gegessen' || eintragSlot(e) === v)).map(e => e.id); if (!ids.length) return;
      aendere(`${ids.length} ${ids.length === 1 ? 'geplanter Eintrag' : 'geplante Einträge'} als gegessen bestätigt`, d => { d.tagebuch.forEach(e => { if (ids.includes(e.id)) { delete e.geplant; e.gegessen_am = new Date().toISOString(); } }); }); break; }
    case 'tb-vollstaendig': aendere(null, d => { d.tage = d.tage || {}; d.tage[tbDatum] = Object.assign({}, d.tage[tbDatum], { vollstaendig: b.checked }); }); break;
    case 'tb-voll-umschalten': { const t = v || tbDatum; const an = !(((D.tage || {})[t] || {}).vollstaendig); aendere(an ? 'Tag als vollständig protokolliert markiert' : 'Markierung „vollständig“ entfernt', d => { d.tage = d.tage || {}; d.tage[t] = Object.assign({}, d.tage[t], { vollstaendig: an }); }); break; }
    case 'tb-grundlage': tbGrundlage = !tbGrundlage; route(); break;
    case 'tb-zu-planen': location.hash = '#/planen'; break;
    case 'tb-rezept': { const r = R[v]; aendere(`${kurztitel(r.titel)} eingetragen`, d => d.tagebuch.push(rezeptEintrag(r, Number(b.dataset.p) || 1))); break; }
    case 'tb-auswaerts': { const x = (typeof AUSWAERTS !== 'undefined' ? AUSWAERTS : []).find(y => y.id === v); const p = x && x.portionen[Number(b.dataset.i) || 0]; if (!p) return;
      const f = p.g / 100; const r = k => x.je100[k] == null ? null : Math.round(x.je100[k] * f * 10) / 10;
      aendere(`${x.name} (${zahlDE(r('kcal'))} kcal, Schätzung) eingetragen`, d => d.tagebuch.push({ id: uid('mz'), datum: tbDatum || heute(), zeit: new Date().toTimeString().slice(0, 5), quelle: 'auswaerts', auswaerts: x.id, mahlzeit: neuerEintragSlot(), titel: `${x.name} – ${p.name}`, gramm: p.g, einheit: 'g', naehr: { kcal: r('kcal'), protein: r('protein'), kh: r('kh'), fett: r('fett'), ballaststoffe: r('ballaststoffe'), zucker: r('zucker'), salz: r('salz') }, mikro: null, schaetzung: true, status: 'vollstaendig', datenquelle: `Schätzwert: ${x.quelle_werte}; Portion: ${p.quelle}` })); break; }
    case 'tb-lm': { const z = Z[v]; const g = Number(String(($(`[data-gramm="${v}"]`) || {}).value || '').replace(',', '.')); if (!(g > 0)) { toast('Bitte eine Menge größer als 0 eingeben'); return; } const einh = ($(`[data-einheit="${v}"]`) || {}).value || 'g'; aendere(`${z.name} eingetragen`, d => d.tagebuch.push(lebensmittelEintrag(z, g, einh))); break; }
    case 'tb-eigen': { const l = (D.lebensmittel || []).find(x => x.id === v); if (!l) return; const g = Number(String(($(`[data-gramm="${v}"]`) || {}).value || '').replace(',', '.')); if (!(g > 0)) { toast('Bitte eine Menge größer als 0 eingeben'); return; } aendere(`${l.name} eingetragen`, d => d.tagebuch.push(eigenerEintrag(l, g))); break; }
    case 'tb-marke': { const p = PRODUKT(v); if (!p) return; const g = Number(String(($(`[data-gramm="${v}"]`) || {}).value || '').replace(',', '.')); if (!(g > 0)) { toast('Bitte eine Menge eingeben'); return; } aendere(`${markeName(p)} eingetragen`, d => d.tagebuch.push(markenEintrag(p, g))); break; }
    case 'tb-menge': { aendere(null, d => { const e = d.tagebuch.find(x => x.id === v); const dir = Number(b.dataset.d);
      if (e.einheit === 'Portion' || !e.einheit) { const alt = e.portionen || 1; let neu = Math.max(0.25, Math.round((alt + dir * 0.25) * 100) / 100); const q = e.restportion ? d.restportionen.find(x => x.id === e.restportion) : null; if (q && neu - alt > q.portionen) neu = alt; if (q) q.portionen = Math.round((q.portionen - (neu - alt)) * 100) / 100; eintragSkalieren(e, neu / alt); e.portionen = neu; }
      else { const alt = e.gramm || 100; const schritt = alt >= 200 ? 25 : 10; const neu = Math.max(5, alt + dir * schritt); eintragSkalieren(e, neu / alt); e.gramm = neu; } }); break; }
  }
});
