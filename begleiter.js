/* Fitomat-Build 202612051447 */
/* Fitomat 2.45 – Tagesbegleiter (lokal, regelbasiert, ohne KI, ohne Server):
   – Phase und Zieltempo (A), Gewichtstrend statt Tageswert (B), „Jetzt“-Karte auf Heute (C), Abend-Check (D),
     Wochenrückblick mit annehmbaren Anpassungen (E), Kalender-Erinnerungen als .ics (F).
   Grundsätze: ruhig statt aufdringlich (keine roten Ampeln für einzelne Tage, keine Serien), jede Empfehlung mit „warum“ und Quelle,
   nie automatisch übernommen (immer „Übernehmen / Behalten“, Rückgängig über die Meldung). Alle Rechnungen deterministisch. */

// Studien (Angaben aus der Studienliste des Auftrags 2.45 vom 04.12.2026; Links als DOI bzw. PubMed Central)
const BG_QUELLEN = {
  iraki2019: ['Iraki et al. 2019, Sports 7(7):154', 'https://doi.org/10.3390/sports7070154'],
  helms2014: ['Helms, Aragon, Fitschen 2014, JISSN 11:20', 'https://doi.org/10.1186/1550-2783-11-20'],
  // 2.46: Rekomposition (Angaben per Crossref geprüft am 05.12.2026)
  barakat2020: ['Barakat et al. 2020, Strength Cond J 42(5):7–21', 'https://doi.org/10.1519/SSC.0000000000000584'],
  roberts2020: ['Roberts et al. 2020, J Hum Kinet 71:79–108', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7052702/'],
  schoenfeld2018: ['Schoenfeld & Aragon 2018, JISSN 15:10', 'https://doi.org/10.1186/s12970-018-0215-1'],
  nedeltcheva2010: ['Nedeltcheva et al. 2010, Ann Intern Med 153(7):435–441', 'https://doi.org/10.7326/0003-4819-153-7-201010050-00006']
};
const bgQuellen = keys => arr(keys).map(k => { const q = BG_QUELLEN[k]; return q ? `<a class="q" href="${q[1]}" target="_blank" rel="noopener">${esc(q[0])} ↗</a>` : ''; }).filter(Boolean).join(' ');

/* ---------- Uhr (für Tests einstellbar) ---------- */
let bgTestZeit = null;   // 'HH:MM' – nur für Tests; sonst echte Uhrzeit
function bgJetzt() { const n = new Date(); if (bgTestZeit) { const [h, m] = String(bgTestZeit).split(':').map(Number); n.setHours(h, m || 0, 0, 0); } return n; }
const bgMin = d => d.getHours() * 60 + d.getMinutes();
const bgUhr = m => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(Math.round(m) % 60).padStart(2, '0')}`;
const bgMinAus = s => { const m = /^(\d{1,2}):(\d{2})/.exec(String(s || '')); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
const bgWt = tag => WT_KEY[new Date(tag + 'T12:00:00').getDay()];
const bgVz = (x, st = 2) => (x > 0 ? '+' : x < 0 ? '−' : '±') + zahlDE(Math.abs(x), st);

/* ===================== A – Phase und Zieltempo ===================== */
// Tempo in % Körpergewicht pro Woche (Betrag; die Richtung ergibt sich aus der Phase). tol = Spielraum, in dem die Woche „im Ziel“ ist.
const BG_PHASE = {
  aufbau: { name: 'Aufbau', std: 0.25, min: 0.1, max: 0.5, vz: 1, tol: 0.15, quellen: ['iraki2019'], warum: 'Im Aufbau etwa 0,25–0,5 % Körpergewicht pro Woche (Anfänger eher oben, Erfahrene konservativer); Überschuss etwa 10–20 %. Wochenmittel aus mehreren Wiegungen statt Einzelwerten.' },
  abbau: { name: 'Diät', std: 0.5, min: 0.25, max: 1.0, vz: -1, tol: 0.15, quellen: ['helms2014', 'roberts2020'], warum: 'In der Diät etwa 0,5–1 % pro Woche für den Muskelerhalt; neuere Übersicht: ≤ 0,5 % pro Woche ist eher günstiger für die fettfreie Masse. Standard daher 0,5 %.' },
  rekomposition: { name: 'Rekomposition', std: 0, min: 0, max: 0.25, vz: -1, tol: 0.1, quellen: ['barakat2020', 'iraki2019'], warum: 'Rekomposition: Gewicht etwa stabil (±0,1 % pro Woche) bzw. ganz leicht fallend; Hauptkriterium sind Kraft und Trainingsvolumen, nicht die Waage.' },
  halten: { name: 'Halten', std: 0, min: 0, max: 0, vz: 0, tol: 0.1, quellen: [], warum: 'Halten: Trend flach (±0,1 % pro Woche).' }
};
const BG_PHASEN = ['aufbau', 'abbau', 'rekomposition', 'halten'];
function bgPhase(p0) {
  const p = p0 || (D.einstellungen.person || {}); const ph = BG_PHASE[p.ziel]; if (!ph) return null;
  const roh = p.tempo_pct === '' || p.tempo_pct == null ? ph.std : Math.abs(Number(p.tempo_pct));
  const t = Math.min(ph.max, Math.max(ph.min, isFinite(roh) ? roh : ph.std)); const pct = ph.vz * t;
  const tr = bgTrend(); const kg = (tr && tr.trend) || (typeof gewichtAktuell === 'function' ? gewichtAktuell(p).kg : null) || Number(p.gewicht) || null;
  return Object.assign({}, ph, { ziel: p.ziel, tempo: t, pct, kg, kgWoche: kg ? pct / 100 * kg : null });
}
function bgPhaseText(ph) {
  if (!ph) return '';
  if (!ph.pct) return `Ziel: Gewicht etwa halten (±${zahlDE(ph.tol, 1)} %${ph.kg ? ` ≈ ±${zahlDE(ph.tol / 100 * ph.kg, 2)} kg` : ''} pro Woche)${ph.ziel === 'rekomposition' ? ' – Maßstab sind Kraft und Trainingsvolumen' : ''}`;
  return `Ziel: ${bgVz(ph.kgWoche || 0)} kg pro Woche (${zahlDE(ph.tempo, 2)} % von ${zahlDE(ph.kg, 0)} kg)${ph.ziel === 'rekomposition' ? ' – Maßstab bleiben Kraft und Trainingsvolumen' : ''}`;
}
function bgPhaseFormHtml() {
  const p = D.einstellungen.person || {}; const akt = BG_PHASE[p.ziel] ? p.ziel : null; const ph = bgPhase();
  const tempoOpt = z => { const d = BG_PHASE[z]; if (!d || d.max === 0) return ''; const st = []; for (let x = d.min; x <= d.max + 1e-9; x = Math.round((x + 0.05) * 100) / 100) st.push(x);
    const wahl = z === p.ziel && p.tempo_pct != null && p.tempo_pct !== '' ? Math.abs(Number(p.tempo_pct)) : d.std;
    return `<label class="feld bg-tempo" data-phase="${z}"${z === akt ? '' : ' hidden'}><span>Tempo</span><select name="bg_tempo_${z}">${st.map(x => `<option value="${x}" ${Math.abs(x - wahl) < 1e-6 ? 'selected' : ''}>${x ? `${d.vz < 0 ? '−' : '+'}${zahlDE(x, 2)} % pro Woche` : 'flach (±0,1 %)'}${Math.abs(x - d.std) < 1e-6 ? ' – Standard' : ''}</option>`).join('')}</select></label>`; };
  return `<details class="karte bg-phase" aria-label="Phase und Zieltempo"${akt ? '' : ' open'}><summary><b>Phase und Zieltempo</b> <span class="klein">${ph ? `${esc(ph.name)} · ${esc(bgPhaseText(ph).replace(/^Ziel: /, ''))}` : '<span class="leise">noch nicht gewählt</span>'}</span></summary>
    <form id="bg-phase-form"><div class="chips-wrap" role="radiogroup" aria-label="Phase">${BG_PHASEN.map(z => `<label class="filterchip"><input type="radio" name="bg_ziel" value="${z}" ${z === akt ? 'checked' : ''}> ${BG_PHASE[z].name}</label>`).join('')}</div>
    ${BG_PHASEN.map(tempoOpt).join('')}
    <p class="klein bg-phase-text" id="bg-phase-text">${ph ? esc(bgPhaseText(ph)) : 'Noch keine Phase gewählt.'}</p>
    <details class="klein"><summary>Warum dieses Tempo?</summary>${BG_PHASEN.map(z => `<p><b>${BG_PHASE[z].name}:</b> ${esc(BG_PHASE[z].warum)} ${bgQuellen(BG_PHASE[z].quellen)}</p>`).join('')}<p class="leise">Das Tempo dient dem Vergleich mit deinem Gewichtstrend und dem Wochenrückblick. Die kcal-Ziele ändern sich dadurch nicht automatisch.</p></details>
    <div class="knopfreihe"><button type="submit" class="klein">Phase speichern</button></div></form></details>`;
}
function bgPhaseFormLesen(f) {
  const z = (f.querySelector('[name="bg_ziel"]:checked') || {}).value; if (!BG_PHASE[z]) return null;
  const s = f.querySelector(`[name="bg_tempo_${z}"]`); return { ziel: z, tempo_pct: s ? Number(s.value) : 0 };
}
document.addEventListener('change', ev => { const f = ev.target.closest && ev.target.closest('#bg-phase-form'); if (!f) return; const w = bgPhaseFormLesen(f); if (!w) return;
  f.querySelectorAll('.bg-tempo').forEach(l => { l.hidden = l.dataset.phase !== w.ziel; });
  const t = $('#bg-phase-text'); if (t) t.textContent = bgPhaseText(bgPhase(Object.assign({}, D.einstellungen.person || {}, w))); });
document.addEventListener('submit', ev => { if (!ev.target || ev.target.id !== 'bg-phase-form') return; ev.preventDefault(); const w = bgPhaseFormLesen(ev.target); if (!w) { toast('Bitte eine Phase wählen.'); return; }
  aendere(`Phase „${BG_PHASE[w.ziel].name}“ gespeichert – Rückgängig möglich`, d => { const e = d.einstellungen; e.ziele_verlauf = [...arr(e.ziele_verlauf), { zeit: new Date().toISOString(), ziele: JSON.parse(JSON.stringify(e.ziele || {})), ziel: (e.person || {}).ziel || null, tempo_pct: (e.person || {}).tempo_pct ?? null }].slice(-10);
    e.person = Object.assign({}, e.person, { ziel: w.ziel, tempo_pct: w.tempo_pct }); }); });

/* ===================== B – Gewichtstrend ===================== */
// Rechenweg: Trendgewicht = exponentiell geglätteter Mittelwert (α = 0,1 je Tag; bei n Tagen Lücke α_n = 1 − 0,9ⁿ, also zeitgewichtet).
// Wochenveränderung = Steigung der Ausgleichsgeraden durch alle Wiegungen der letzten 14 Tage × 7 (= Trend heute − Trend vor 7 Tagen auf dieser Geraden).
// Grund: Der geglättete Mittelwert hinkt einer Veränderung ca. 9 Tage hinterher und unterschätzt das Tempo in den ersten Wochen; die Gerade nicht.
const BG_ALPHA = 0.1, BG_FENSTER = 14;
function bgGewichte() { const t = typeof trDaten === 'function' ? trDaten() : (D.training || {});
  return arr(t.koerpergewicht).filter(x => Number(x.kg) > 30 && /^\d{4}-\d{2}-\d{2}$/.test(String(x.datum))).map(x => ({ datum: x.datum, kg: Number(x.kg) })).sort((a, b) => a.datum.localeCompare(b.datum)); }
function bgTrendReihe(bis) {
  const out = []; let t = null, d0 = null;
  bgGewichte().filter(x => !bis || x.datum <= bis).forEach(x => { if (t == null) t = x.kg; else { const n = Math.max(1, tageZwischenE(d0, x.datum)); t += (1 - Math.pow(1 - BG_ALPHA, n)) * (x.kg - t); } d0 = x.datum; out.push({ datum: x.datum, kg: x.kg, trend: t }); });
  return out;
}
function bgTempo(bis = heute(), tage = BG_FENSTER) {
  const von = plusTage(bis, -(tage - 1)); const p = bgGewichte().filter(x => x.datum >= von && x.datum <= bis);
  if (p.length < 4) return { ok: false, n: p.length, grund: `${p.length} von mindestens 4 Wiegungen in ${tage} Tagen` };
  const xs = p.map(x => tageZwischenE(von, x.datum)); if (xs[xs.length - 1] - xs[0] < 6) return { ok: false, n: p.length, grund: 'Wiegungen über mindestens 7 Tage nötig' };
  const ys = p.map(x => x.kg); const mx = xs.reduce((a, b) => a + b, 0) / xs.length, my = ys.reduce((a, b) => a + b, 0) / ys.length;
  const sxx = xs.reduce((s, x) => s + (x - mx) ** 2, 0) || 1; const steig = xs.reduce((s, x, i) => s + (x - mx) * (ys[i] - my), 0) / sxx;
  return { ok: true, kgWoche: steig * 7, n: p.length, von, bis };
}
function bgTrend(bis = heute()) { const r = bgTrendReihe(bis); if (!r.length) return null; const l = r[r.length - 1]; return { trend: l.trend, letzter: l, n: r.length, tempo: bgTempo(bis) }; }
// Vergleich Ist-Tempo mit der Phase: abw in % Körpergewicht pro Woche
function bgVergleich(ph, tr) { if (!ph || !tr || !tr.tempo || !tr.tempo.ok) return null; const pctIst = tr.tempo.kgWoche / tr.trend * 100; const abw = pctIst - ph.pct; return { pctIst, abw, imZiel: Math.abs(abw) <= ph.tol + 1e-9 }; }
function bgGewichtZeile(o = {}) {
  const tr = bgTrend(); if (!tr) return ''; const ph = bgPhase(); const v = bgVergleich(ph, tr); const heuteKg = bgGewichte().find(x => x.datum === heute());
  const teile = [`<b>Trend ${zahlDE(tr.trend, 1)} kg</b>`];
  if (tr.tempo.ok) teile.push(`${bgVz(tr.tempo.kgWoche)} kg/Woche`); else teile.push(`<span class="leise">Wochentempo ab 4 Wiegungen in 14 Tagen</span>`);
  if (ph && tr.tempo.ok) teile.push(`Ziel ${ph.pct ? bgVz(ph.kgWoche) : '±' + zahlDE(ph.tol / 100 * tr.trend, 2)}${v && v.imZiel ? ' ✓' : ''}`);
  return `<p class="klein bg-gewicht-zeile" style="margin:0">${teile.join(' · ')}${heuteKg && !o.ohneHeute ? ` <span class="leise">· heute ${zahlDE(heuteKg.kg, 1)} kg</span>` : ''}</p>`;
}
const BG_SCHWANKUNG = 'Tagesschwankungen von 1–2 kg sind normal (Wasser, Salz, Kohlenhydrate).';
const BG_WIEGEN = 'Am besten morgens nach dem Toilettengang, unter gleichen Bedingungen – gern täglich, mindestens 3× pro Woche.';
function bgGewichtFormHtml(tag, titel) {
  const g = bgGewichte(); const l = g[g.length - 1];
  return `<form id="tr-kg" class="hg-form"><input type="hidden" name="datum" value="${tag}"><label class="feld"><span>${esc(titel || 'Gewicht heute (kg)')}</span><input name="kg" type="text" inputmode="decimal" autocomplete="off" placeholder="${l ? esc(String(l.kg).replace('.', ',')) : 'z. B. 82,4'}" required></label><button type="submit">Speichern</button></form>`;
}
// Heute: Gewichtskarte (wenn nicht in „Jetzt“) – gewogen: eine Trendzeile; nicht gewogen: Eingabe + Trendzeile
function bgGewichtKarteHtml(tag) {
  const gewogen = bgGewichte().some(x => x.datum === tag); const zeile = bgGewichtZeile();
  if (gewogen) return `<section class="karte heute-gewicht bg-gewicht" aria-label="Körpergewicht">${zeile}<p class="leise klein" style="margin:2px 0 0">${BG_SCHWANKUNG} <a href="#/begleiter">Verlauf</a></p></section>`;
  return `<section class="karte heute-gewicht" aria-label="Körpergewicht">${bgGewichtFormHtml(tag)}${zeile ? `<div style="margin-top:4px">${zeile}</div>` : ''}</section>`;
}
// Mini-Diagramm: Tageswerte als Punkte, Trendlinie (geglättet)
let bgKurveTage = 28;
function bgKurveHtml(tage = bgKurveTage) {
  const bis = heute(), von = plusTage(bis, -(tage - 1)); const r = bgTrendReihe(bis).filter(x => x.datum >= von);
  const knopf = `<div class="segment klein" role="group" aria-label="Zeitraum">${[[28, '4 Wochen'], [84, '12 Wochen']].map(([k, n]) => `<button type="button" data-a="bg-kurve" data-v="${k}" aria-pressed="${tage === k}">${n}</button>`).join('')}</div>`;
  if (r.length < 2) return `${knopf}<p class="leise klein">Für die Kurve braucht es mindestens zwei Wiegungen in diesem Zeitraum.</p>`;
  const W = 320, H = 120, P = 8; const kgs = r.flatMap(x => [x.kg, x.trend]); let lo = Math.min(...kgs), hi = Math.max(...kgs); if (hi - lo < 1) { const m = (hi + lo) / 2; lo = m - 0.5; hi = m + 0.5; }
  const X = d => P + tageZwischenE(von, d) / Math.max(1, tage - 1) * (W - 2 * P), Y = kg => P + (hi - kg) / (hi - lo) * (H - 2 * P);
  const linie = r.map((x, i) => `${i ? 'L' : 'M'}${X(x.datum).toFixed(1)},${Y(x.trend).toFixed(1)}`).join(' ');
  return `${knopf}<svg class="bg-kurve" viewBox="0 0 ${W} ${H}" role="img" aria-label="Gewichtsverlauf ${tage / 7} Wochen: ${zahlDE(r[0].trend, 1)} kg bis ${zahlDE(r[r.length - 1].trend, 1)} kg (Trend)">
    <line x1="${P}" x2="${W - P}" y1="${Y(hi).toFixed(1)}" y2="${Y(hi).toFixed(1)}" class="bg-raster"/><line x1="${P}" x2="${W - P}" y1="${Y(lo).toFixed(1)}" y2="${Y(lo).toFixed(1)}" class="bg-raster"/>
    ${r.map(x => `<circle cx="${X(x.datum).toFixed(1)}" cy="${Y(x.kg).toFixed(1)}" r="2.6" class="bg-punkt"><title>${esc(datumDE(x.datum))}: ${zahlDE(x.kg, 1)} kg</title></circle>`).join('')}
    <path d="${linie}" class="bg-linie"/></svg>
    <p class="leise klein" style="margin:0">${zahlDE(hi, 1)} kg oben · ${zahlDE(lo, 1)} kg unten · Punkte = Wiegungen, Linie = Trend (geglättet).</p>`;
}
let planenAuswertungOffen = false;   // Umschalten 4/12 Wochen in „Planen › Auswertung“ lässt den Bereich offen
document.addEventListener('click', ev => { const b = ev.target.closest('[data-a="bg-kurve"]'); if (!b) return; bgKurveTage = Number(b.dataset.v) === 84 ? 84 : 28; planenAuswertungOffen = !!b.closest('.planen-auswertung'); route(); });
window.addEventListener('hashchange', () => { planenAuswertungOffen = false; });
function bgGewichtVerlaufHtml() {
  return `<section class="karte bg-verlauf" aria-label="Gewichtsverlauf"><h3 style="margin-top:0">Gewichtsverlauf</h3>${bgGewichtZeile()}${bgKurveHtml()}
    <details class="klein"><summary>Rechenweg</summary><p><b>Trendgewicht:</b> geglätteter Mittelwert aller Wiegungen, je Tag 10 % Gewicht für den neuen Wert (α = 0,1); bei n Tagen Lücke zählt der neue Wert mit 1 − 0,9ⁿ (zeitgewichtet), Lücken brechen also nichts.</p>
      <p><b>Wochenveränderung:</b> Ausgleichsgerade durch alle Wiegungen der letzten 14 Tage (mindestens 4 über mindestens 7 Tage); Steigung × 7 = Trend heute − Trend vor 7 Tagen auf dieser Geraden. Die geglättete Linie allein hinkt ca. 9 Tage hinterher und würde das Tempo anfangs unterschätzen.</p>
      <p><b>Vergleich:</b> Wochenveränderung in % des Trendgewichts gegen das Zieltempo deiner Phase (im Ziel bei höchstens ${zahlDE(0.15, 2)} % Abweichung, bei Rekomposition/Halten ${zahlDE(0.1, 1)} %). ${esc(BG_SCHWANKUNG)}</p></details></section>`;
}

/* ===================== C – „Jetzt“-Karte ===================== */
const bgHauptSlots = () => slotsAktiv().map(([k]) => k).filter(k => k !== 'snack');
const bgVorbei = (slot, m) => (slot === 'fruehstueck' && m >= 630) || (slot === 'vormittag' && m >= 720) || (slot === 'mittag' && m >= 900) || (slot === 'nachmittag' && m >= 1110);
function bgVorlageWerte(m) { return arr(m && m.eintraege).reduce((a, e) => ({ kcal: a.kcal + (Number(e.naehr && e.naehr.kcal) || 0), protein: a.protein + (Number(e.naehr && e.naehr.protein) || 0) }), { kcal: 0, protein: 0 }); }
function bgKg() { const tr = bgTrend(); return (tr && tr.trend) || (typeof gewichtAktuell === 'function' ? gewichtAktuell(D.einstellungen.person || {}).kg : null) || null; }
// Uhrzeit des Trainings: Plan-Eintrag (Uhrzeit) vor typischer Startzeit aus dem Verlauf (Median der letzten 8 Wochen, gleicher Wochentag bzw. alle)
function bgTypischeZeit(tagKey) {
  const t = trDaten(); const ab = plusTage(heute(), -56); const e = t.einheiten.filter(x => x.ende && x.start && tagVon(x.start) >= ab);
  const med = l => { const s = l.slice().sort((a, b) => a - b); return s.length ? s[Math.floor((s.length - 1) / 2)] : null; };
  const gleich = e.filter(x => bgWt(tagVon(x.start)) === tagKey).map(x => bgMin(new Date(x.start)));
  if (gleich.length >= 2) return { min: Math.round(med(gleich) / 5) * 5, quelle: 'verlauf' };
  const alle = e.map(x => bgMin(new Date(x.start))); return alle.length >= 3 ? { min: Math.round(med(alle) / 5) * 5, quelle: 'verlauf' } : null;
}
function bgTrainingAm(tag) {
  const t = trDaten(); const ap = t.plaene.find(p => p.aktiv); if (!ap) return null; const i = ap.einheiten.findIndex(pe => pe.tag === bgWt(tag)); if (i < 0) return null;
  const pe = ap.einheiten[i]; const r = t.routinen.find(x => x.id === pe.routine); if (!r) return null;
  // 2.46: ohne Uhrzeit im Plan und ohne Verlauf dieselbe Ersatzzeit wie Kalender/.ics (18:00), als „ca.“ gekennzeichnet
  const z = bgMinAus(pe.uhrzeit); const zeit = z != null ? { min: z, quelle: 'plan' } : bgTypischeZeit(pe.tag) || { min: 1080, quelle: 'standard' };
  return { plan: ap, pe, i, r, zeit };
}
const bgZeitText = z => `${z.quelle === 'plan' ? '' : 'ca. '}${bgUhr(z.min)}`;
// Quelle für „Eiweiß rund ums Training“: Helms 2014 (Wettkampfdiät) nur in der Diät, sonst Schoenfeld & Aragon 2018
const bgEiweissQuellen = () => ((D.einstellungen.person || {}).ziel === 'abbau' ? ['helms2014', 'schoenfeld2018'] : ['schoenfeld2018']);
function bgTrainingZeile(r) {
  // 2.47: im Trainingsblock Woche, Art und Plangewicht der ersten Übung
  const bz = typeof blTrainingZeile === 'function' ? blTrainingZeile(r) : ''; if (bz) return bz;
  for (const x of arr(r.uebungen)) {
    const h = vergleichbareEinheiten(x.uebung, x.variante, null)[0]; if (!h || !h.saetze.length) continue;
    const top = h.saetze.reduce((a, s) => (Number(s.kg) || 0) > (Number(a.kg) || 0) ? s : a, h.saetze[0]); if (!(Number(top.kg) > 0)) continue;
    let vs = null; try { vs = progressionsVorschlag(x, null); } catch (e) { vs = null; }
    const neu = vs && vs.art === 'steigern' && vs.kg != null ? Number(vs.kg) : vs && vs.art === 'reduzieren' && vs.kg != null ? Number(vs.kg) : vs && ['halten', 'aufbauen'].includes(vs.art) ? Number(top.kg) : null;
    const tg = tageZwischenE(h.datum, heute()); const wann = tg >= 5 && tg <= 9 ? 'letzte Woche' : 'zuletzt';
    return `${wann} ${esc(String(ueb(x.uebung).name).split(' (')[0])} ${zahlDE(Number(top.kg), 2)} kg × ${esc(top.wdh || '?')}${neu != null ? ` → heute ${zahlDE(neu, 2)} kg` : ''}`;
  }
  return `${arr(r.uebungen).length} Übungen · ${esc(routineDauerText(r))}`;
}
function bgKandidatKnopf(c, slot) { return `<button class="klein" data-a="bg-buchen" data-v="${esc(c.id)}"${c.art === 'teil' ? ` data-i="${c.i}"` : ''} data-slot="${esc(slot || '')}"><b>${esc(c.name)}</b> <span class="leise">+${zahlDE(c.protein)} g P · ${zahlDE(c.kcal)} kcal</span></button>`; }
// Vorschlag aus der Jetzt-Karte eintragen (als gegessen, in der passenden Mahlzeit)
document.addEventListener('click', ev => { const b = ev.target.closest('[data-a="bg-buchen"]'); if (!b) return; const m = arr(D.mahlzeiten).find(x => x.id === b.dataset.v); if (!m) return;
  const tag = heute(); const slot = b.dataset.slot || slotVonZeit(); const teile = b.dataset.i != null ? [m.eintraege[Number(b.dataset.i)]].filter(Boolean) : arr(m.eintraege); if (!teile.length) return;
  aendere(`${teile.length === 1 && b.dataset.i != null ? kurztitel(teile[0].titel) : m.name} eingetragen (${SLOT_NAME[slot] || slot})`, d => { teile.forEach(e => d.tagebuch.push(eintragKopie(e, tag, slot))); }); });
function bgKandidaten(restK, restP, n = 2) {
  if (typeof wasFehltKandidaten !== 'function' || !arr(D.mahlzeiten).length) return [];
  let l = []; try { l = wasFehltKandidaten(restK, restP); } catch (e) { l = []; }
  if (typeof nicoAn === 'function' && nicoAn() && typeof nicoVorlagen === 'function') { const ok = new Set(arr(nicoVorlagen()).map(m => m.id)); l = l.filter(c => c.art !== 'mz' || ok.has(c.id)); }
  return l.filter(c => c.protein > 0).slice(0, n);
}
// Zeitpunkt (Minuten) einer bestätigten Mahlzeit heute
function bgEintragMin(e, tag) { if (e.gegessen_am && tagVon(e.gegessen_am) === tag) return bgMin(new Date(e.gegessen_am)); return bgMinAus(e.zeit); }
/* Die Regeln (erste passende gewinnt):
   1 morgens bis 11 Uhr, noch nicht gewogen · 2 Training heute laut Plan in den nächsten 3 h bzw. läuft · 3 nach dem Training, Eiweiß offen ·
   4 nächste Mahlzeit fällig (geplant bzw. Vorschlag) · 5 ab 19 Uhr Eiweiß < 85 % · 6 ab 20 Uhr Abend-Check · 7 sonst nichts.
   Einfacher Modus: nur 2–5, einfacher Text. */
function bgJetztKarte(tag = heute(), jetzt = bgJetzt()) {
  const m = bgMin(jetzt); const nico = typeof nicoAn === 'function' && nicoAn(); const t = trDaten(); const kg = bgKg();
  const s = tagWerte(tag), sp = tagWerte(tag, 'plan'), ziele = aktuelleZiele(tag); const zP = ziele && Number(ziele.protein) > 0 ? Number(ziele.protein) : null, zK = ziele && Number(ziele.kcal) > 0 ? Number(ziele.kcal) : null;
  const karte = (regel, kopf, inhalt, knoepfe = '', klein = '') => ({ regel, html: `<section class="karte bg-jetzt" data-regel="${regel}" aria-label="Jetzt"><p class="bg-jetzt-kopf">${kopf}</p>${inhalt}${klein ? `<p class="leise klein bg-jetzt-klein">${klein}</p>` : ''}${knoepfe ? `<div class="knopfreihe">${knoepfe}</div>` : ''}</section>` });
  const proteinPro = (a, b) => kg ? `${zahlDE(Math.round(a * kg / 5) * 5)}–${zahlDE(Math.round(b * kg / 5) * 5)} g` : `${a === 0.4 ? '35–45' : '40'} g`;
  const gegessen = arr(D.tagebuch).filter(e => e.datum === tag && !e.geplant);
  // 1
  if (!nico && m < 660 && !bgGewichte().some(x => x.datum === tag))
    return Object.assign(karte(1, 'Guten Morgen – Gewicht eintragen?', bgGewichtFormHtml(tag, 'Gewicht (kg)'), '', esc(BG_WIEGEN)), { gewicht: true });
  // 2
  const akt = t.aktiv && t.einheiten.find(e => e.id === t.aktiv);
  if (akt) { const ar = akt.uebungen.flatMap(u => u.saetze.filter(x => x.art === 'arbeit'));
    return Object.assign(karte(2, `${ico('hantel', 'klein')} Training läuft seit ${esc(zeitVon(akt.start))}`, `<p class="bg-jetzt-titel">${esc(akt.name)}</p><p class="leise klein" style="margin:0">${ar.filter(x => x.erledigt).length} von ${ar.length} Arbeitssätzen bestätigt</p>`, `<a class="knopf haupt" href="#/training/${akt.fuehrung ? 'fuehrung' : 'einheit'}">Fortsetzen</a>`), { training: true }); }
  const fertig = t.einheiten.filter(e => e.ende && tagVon(e.start) === tag).sort((a, b) => a.ende.localeCompare(b.ende)).pop();
  // 2.47: gestern Block-Einheit verpasst → nachholen oder auslassen (Freitag: nur Hinweis)
  if (!fertig && !nico && typeof blVerpasstKarte === 'function') { const vk = blVerpasstKarte(tag, karte); if (vk) return vk; }
  const tr = bgTrainingAm(tag);
  if (tr && !fertig) { const z = tr.zeit; const imFenster = z ? m >= z.min - 180 && m <= z.min + 120 : false;
    if (imFenster) { const letzte = Math.max(-1, ...gegessen.map(e => bgEintragMin(e, tag)).filter(x => x != null && x <= m));
      const vorher = (letzte < 0 || m - letzte > 180) && m < z.min ? `Vorher etwas mit ca. ${proteinPro(0.4, 0.5)} Eiweiß (0,4–0,5 g/kg) ${bgQuellen(bgEiweissQuellen())}` : '';
      const kopf = nico ? `Heute Training: ${esc(routineKurz(tr.r.name))} um ${bgZeitText(z)}` : `${bgZeitText(z)} ${esc(routineKurz(tr.r.name))}`;
      return Object.assign(karte(2, `${ico('hantel', 'klein')} ${kopf}`, nico ? '' : `<p class="klein" style="margin:0">${bgTrainingZeile(tr.r)}</p>`, `<button class="haupt" data-a="tr-start" data-v="${esc(tr.pe.routine)}" data-plan="${esc(tr.plan.id)}" data-pe="${tr.i}">Training starten</button>`,
        [vorher && !nico ? vorher : '', !nico && typeof blVorTrainingZeile === 'function' ? blVorTrainingZeile(m, z.min) : '', z.quelle === 'verlauf' ? `Uhrzeit aus deinem Verlauf (übliche Startzeit) – im Plan unter „Tag, Reihenfolge“ festlegbar.` : z.quelle === 'standard' ? `Keine Uhrzeit im Plan – wie im Kalender ca. 18:00 angenommen; im Plan unter „Tag, Reihenfolge“ festlegbar.` : ''].filter(Boolean).join('<br>')), { training: true }); } }
  // 3
  if (fertig) { const ende = bgMin(new Date(fertig.ende)); const danach = gegessen.filter(e => { const x = bgEintragMin(e, tag); return x != null && x >= ende; }).reduce((a, e) => a + (Number(e.naehr && e.naehr.protein) || 0), 0);
    if (m >= ende && m - ende <= 240 && danach < 20 && (!zP || s.protein < zP)) {
      const ziel = kg ? Math.round(0.45 * kg / 5) * 5 : 40; const vl = arr(D.mahlzeiten).map(v => Object.assign({ v }, bgVorlageWerte(v))).filter(x => x.protein >= 20).sort((a, b) => (istShake(b.v) - istShake(a.v)) || Math.abs(a.protein - ziel) - Math.abs(b.protein - ziel))[0];
      return Object.assign(karte(3, `${ico('haken', 'klein')} Nach dem Training`, `<p class="klein" style="margin:0">${vl ? `${esc(vl.v.name)} (${zahlDE(vl.protein)} g Eiweiß)` : 'Eine Mahlzeit'} bzw. nächste Mahlzeit mit ca. ${zahlDE(ziel)} g Eiweiß</p>`,
        `${vl ? `<button class="haupt" data-a="bg-buchen" data-v="${esc(vl.v.id)}" data-slot="${slotVonZeit(bgUhr(m))}">eintragen</button>` : `<a class="knopf haupt" href="#/tagebuch">eintragen</a>`}<a class="knopf" href="#/training/zusammenfassung/${esc(fertig.id)}">Zusammenfassung</a>`, nico ? '' : `0,4–0,5 g/kg je Mahlzeit rund ums Training ${bgQuellen(bgEiweissQuellen())}`), { training: true }); } }
  // 4
  const reihe = SLOTS_ALLE.map(([k]) => k); const jSlot = slotVonZeit(bgUhr(m));
  const plan = arr(D.tagebuch).filter(e => e.datum === tag && e.geplant && !bgVorbei(eintragSlot(e), m));
  const liste = plan.filter(e => eintragSlot(e) === jSlot);
  if (liste.length) { const kc = liste.reduce((a, e) => a + (Number(e.naehr && e.naehr.kcal) || 0), 0), pr = liste.reduce((a, e) => a + (Number(e.naehr && e.naehr.protein) || 0), 0);
    const k4 = karte(4, `Nächste Mahlzeit · ${esc(SLOT_NAME[jSlot])}`, `<div class="hm-text">${mahlzeitKopfHtml(liste)}<span class="leise klein">${zahlDE(kc)} kcal · ${zahlDE(pr)} g Protein · geplant</span></div>`,
      `<button class="hm-ok" data-a="tb-slot-gegessen" data-v="${jSlot}" aria-label="${esc(SLOT_NAME[jSlot])} als gegessen bestätigen">${ico('haken', 'klein')} gegessen</button><a class="knopf" href="#/tagebuch">ändern</a>`);
    k4.html = k4.html.replace('class="karte bg-jetzt"', 'class="karte bg-jetzt heute-mahlzeit"'); return Object.assign(k4, { mahlzeit: true }); }
  const schonGegessen = gegessen.some(e => eintragSlot(e) === jSlot);
  if (!schonGegessen && bgHauptSlots().includes(jSlot) && zK && zP && !(m >= 1140 && zP && s.protein < zP * 0.85)) {
    const offen = slotsAktiv().map(([k]) => k).filter(k => k !== 'snack' && reihe.indexOf(k) >= reihe.indexOf(jSlot) && !arr(D.tagebuch).some(e => e.datum === tag && eintragSlot(e) === k));
    const anteil = 1 / Math.max(1, offen.length); const restK = Math.max(0, (zK - s.kcal - sp.kcal) * anteil), restP = Math.max(0, (zP - s.protein - sp.protein) * anteil);
    const l = restK > 150 ? bgKandidaten(restK, restP) : [];
    if (l.length) return Object.assign(karte(4, `${esc(SLOT_NAME[jSlot])} · noch nichts geplant`, `<p class="klein" style="margin:0">Passt zum Rest des Tages (ca. ${zahlDE(Math.round(restK / 10) * 10)} kcal, ${zahlDE(Math.round(restP))} g Eiweiß):</p><div class="was-fehlt-knoepfe">${l.map(c => bgKandidatKnopf(c, jSlot)).join('')}</div>`, `<a class="knopf klein still" href="#/jetzt">Mehr Ideen</a>`), { mahlzeit: true }); }
  // 5
  if (m >= 1140 && zP && s.protein < zP * 0.85) { const offenP = Math.round(zP - s.protein - sp.protein);
    if (offenP > 0) { const l = bgKandidaten(Math.max(150, (zK || 0) - s.kcal - sp.kcal), offenP);
      return karte(5, nico ? 'Heute fehlt noch Eiweiß' : `Noch ${zahlDE(offenP)} g Eiweiß offen`, l.length ? `<p class="klein" style="margin:0">z. B.</p><div class="was-fehlt-knoepfe">${l.map(c => bgKandidatKnopf(c, slotVonZeit(bgUhr(m)))).join('')}</div>` : '<p class="klein" style="margin:0">z. B. Magerquark, Skyr oder ein Shake.</p>'); } }
  if (nico) return null;
  // 6
  if (m >= 1200) return Object.assign({ regel: 6, html: bgAbendHtml(tag, true) }, { abend: true });
  return null;
}

/* Eiweiß je Mahlzeit (Tagebuch-Kopf): ab ca. 0,3 g/kg ✓, darunter „etwas wenig“ – nur Hinweis, keine Warnfarbe */
function bgEiweissMarke(slot, prot, nurPlan) {
  if (nurPlan || !['fruehstueck', 'mittag', 'abend'].includes(slot)) return ''; const kg = bgKg(); if (!kg) return '';
  return prot >= 0.3 * kg ? ' <span class="bg-pm" title="mindestens ca. 0,3 g Eiweiß je kg Körpergewicht">✓</span>' : ' <span class="bg-pm leise" title="unter ca. 0,3 g Eiweiß je kg Körpergewicht">– etwas wenig</span>';
}

/* ===================== D – Abend-Check ===================== */
const BG_CHECK = { schlaf: [['<6', '< 6 h', 5.5], ['6-7', '6–7 h', 6.5], ['7-8', '7–8 h', 7.5], ['>8', '> 8 h', 8.5]], energie: [['niedrig', 'niedrig'], ['ok', 'ok'], ['gut', 'gut']], hunger: [['wenig', 'wenig'], ['normal', 'normal'], ['viel', 'viel']] };
const BG_CHECK_NAME = { schlaf: 'Schlaf letzte Nacht', energie: 'Energie', hunger: 'Hunger' };
let bgAbendOffen = false;
function bgMorgenZeile(tag) {
  const mo = plusTage(tag, 1); const bp = typeof blPlan === 'function' ? blPlan() : null; const bm = bp ? blMorgenText(bp, tag) : '';
  const tr = bgTrainingAm(mo); const haupt = bgHauptSlots(); const offen = haupt.filter(k => !arr(D.tagebuch).some(e => e.datum === mo && eintragSlot(e) === k));
  return `${bm ? esc(bm) + (tr && tr.zeit ? ` (${bgZeitText(tr.zeit)})` : '') : `Morgen ${tr ? esc(routineKurz(tr.r.name)) + (tr.zeit ? ` (${bgZeitText(tr.zeit)})` : '') : 'kein Training laut Plan'}`} – ${offen.length ? `${offen.length} ${offen.length === 1 ? 'Mahlzeit' : 'Mahlzeiten'} noch nicht geplant <a class="knopf klein" href="#/tagebuch/${mo}">planen</a>` : 'Mahlzeiten geplant ✓'}`;
}
function bgAbendHtml(tag, aufHeute) {
  const td = (D.tage || {})[tag] || {}; const c = td.check || {}; const erledigt = ['schlaf', 'energie', 'hunger'].filter(k => c[k]).length + (td.vollstaendig ? 1 : 0);
  const chip = (f, v, n, an) => `<button type="button" class="filterchip" data-a="bg-check" data-f="${f}" data-v="${esc(v)}" data-tag="${tag}" aria-pressed="${an}">${esc(n)}</button>`;
  const inhalt = `<div class="bg-check"><p class="klein"><b>Essen vollständig eingetragen?</b> ${chip('vollstaendig', '1', 'ja, vollständig', !!td.vollstaendig)} <span class="leise">wichtig für die Schätzung aus dem Verlauf</span></p>
    ${Object.entries(BG_CHECK).map(([f, l]) => `<p class="klein"><b>${BG_CHECK_NAME[f]}:</b> ${l.map(([v, n]) => chip(f, v, n, c[f] === v)).join(' ')}</p>`).join('')}
    <p class="klein bg-morgen">${bgMorgenZeile(tag)}</p><p class="leise klein">Alles freiwillig, je ein Tipp. Keine Bewertung – der Schlaf taucht nur im Wochenrückblick auf.</p></div>`;
  return `<details class="karte bg-abend"${bgAbendOffen || !aufHeute ? ' open' : ''}><summary><b>Tag abschließen</b> <span class="leise klein">${erledigt ? `${erledigt} von 4 eingetragen` : '20 Sekunden, alles freiwillig'}</span></summary>${inhalt}</details>`;
}
document.addEventListener('click', ev => { const b = ev.target.closest('[data-a="bg-check"]'); if (!b) return; const tag = b.dataset.tag || heute(), f = b.dataset.f, v = b.dataset.v; bgAbendOffen = true;
  aendere(null, d => { d.tage = d.tage || {}; const td = d.tage[tag] = Object.assign({}, d.tage[tag]);
    if (f === 'vollstaendig') td.vollstaendig = !td.vollstaendig;
    else { const c = td.check = Object.assign({}, td.check); if (c[f] === v) delete c[f]; else c[f] = v; c.zeit = new Date().toISOString(); } }); });
function vAbend() { const tag = heute(); bgAbendOffen = true; return `<h1>Tag abschließen</h1>${bgAbendHtml(tag, false)}<p class="klein"><a href="#/begleiter">Tagesbegleiter</a> · <a href="#/heute">Heute</a></p>`; }

/* ===================== E – Wochenrückblick ===================== */
function bgKW(tag) {
  const d = new Date(tag + 'T12:00:00'); const wt = (d.getDay() + 6) % 7; const mo = plusTage(tag, -wt); const th = new Date(plusTage(mo, 3) + 'T12:00:00'); const jahr = th.getFullYear();
  const j4 = new Date(jahr, 0, 4, 12); const kw = 1 + Math.round(((th - j4) / 864e5 - 3 + ((j4.getDay() + 6) % 7)) / 7);
  return { key: `${jahr}-W${String(kw).padStart(2, '0')}`, jahr, kw, mo, so: plusTage(mo, 6) };
}
function bgKwAusKey(key) { const m = /^(\d{4})-W(\d{2})$/.exec(String(key || '')); if (!m) return null; const j4 = new Date(Number(m[1]), 0, 4, 12); const mo1 = plusTage(isoLokal(j4), -((j4.getDay() + 6) % 7)); return bgKW(plusTage(mo1, (Number(m[2]) - 1) * 7)); }
const BG_HAUPTMUSTER = ['hueftbeuge', 'kniebeuge', 'horizontal_ziehen', 'horizontal_druecken', 'vertikal_druecken', 'vertikal_ziehen', 'ausfallschritt'];
// Geschätztes 1RM nach Epley: kg × (1 + Wdh/30), nur Sätze mit 1–10 Wdh. (Brzycki kg × 36/(37 − Wdh) liegt in diesem Bereich sehr nahe)
const bgE1rm = s => { const kg = Number(s.kg), w = Number(s.wdh); return kg > 0 && w >= 1 && w <= 10 && (s.sek == null || s.sek === '') ? kg * (1 + w / 30) : null; };
function bgKraft(so) {
  const t = trDaten(); const res = {};
  t.einheiten.filter(e => e.ende && tagVon(e.start) > plusTage(so, -28) && tagVon(e.start) <= so).forEach(e => { const wi = 3 - Math.floor(tageZwischenE(tagVon(e.start), so) / 7);
    e.uebungen.forEach(u => { const info = ueb(u.uebung); if (!BG_HAUPTMUSTER.includes(info.bewegungsmuster)) return;
      const best = Math.max(0, ...u.saetze.filter(s => s.art === 'arbeit' && s.erledigt && !s.nur_seite && s.methode !== 'lang_teil').map(bgE1rm).filter(Boolean)); if (!best) return;
      const k = u.uebung + '|' + (u.variante || ''); const o = res[k] = res[k] || { name: String(info.name).split(' (')[0], w: [null, null, null, null] }; o.w[wi] = Math.max(o.w[wi] || 0, best); }); });
  return Object.values(res).filter(o => o.w.filter(x => x != null).length >= 2).map(o => { const v = o.w.filter(x => x != null);
    return Object.assign(o, { aend: (v[v.length - 1] - v[0]) / v[0] * 100, ruecklaeufig: o.w.every(x => x != null) && o.w[1] < o.w[0] && o.w[2] < o.w[1] && o.w[3] < o.w[2] }); })
    .sort((a, b) => b.w.filter(x => x != null).length - a.w.filter(x => x != null).length || a.name.localeCompare(b.name)).slice(0, 6);
}
function bgWocheWerte(mo) {
  const tage = [...Array(7)].map((_, i) => plusTage(mo, i)); const so = tage[6]; const bis = so < heute() ? so : heute(); const T = D.tage || {};
  const ziele = aktuelleZiele(); const ph = bgPhase(); const tr = bgTrend(bis); const kgRef = (tr && tr.trend) || bgKg();
  const tempo = bgTempo(bis); const wieg = bgGewichte().filter(x => x.datum >= mo && x.datum <= so).length; const pctIst = tempo.ok && kgRef ? tempo.kgWoche / kgRef * 100 : null;
  const mitEin = tage.filter(t => t <= heute() && tagWerte(t).eintraege); const vollT = mitEin.filter(t => (T[t] || {}).vollstaendig);
  const ws = vollT.map(t => tagWerte(t)); const avg = k => ws.length ? ws.reduce((a, x) => a + (Number(x[k]) || 0), 0) / ws.length : null;
  const zP = ziele && Number(ziele.protein) > 0 ? Number(ziele.protein) : null; const tageP90 = zP ? mitEin.filter(t => tagWerte(t).protein >= 0.9 * zP).length : null;
  let kosten = 0, kostenOffen = false; arr(D.tagebuch).filter(e => !e.geplant && tage.includes(e.datum)).forEach(e => { const x = typeof eintragKosten === 'function' ? eintragKosten(e) : { k: null }; if (x.k == null) { if (!e.restportion) kostenOffen = true; return; } kosten += x.k; if (x.offen) kostenOffen = true; });
  // Eiweißverteilung: Mahlzeiten mit ≥ 0,3 g/kg je Tag; schwächste Hauptmahlzeit
  const schwelle = kgRef ? 0.3 * kgRef : null; const haupt = ['fruehstueck', 'mittag', 'abend']; const slotSum = {}; let tageUnter3 = 0;
  mitEin.forEach(t => { const pro = {}; arr(D.tagebuch).filter(e => e.datum === t && !e.geplant).forEach(e => { const k = eintragSlot(e); pro[k] = (pro[k] || 0) + (Number(e.naehr && e.naehr.protein) || 0); });
    if (schwelle && Object.values(pro).filter(p => p >= schwelle).length < 3) tageUnter3++; haupt.forEach(k => { slotSum[k] = (slotSum[k] || 0) + (pro[k] || 0); }); });
  const schwach = mitEin.length ? haupt.map(k => ({ k, p: slotSum[k] / mitEin.length })).sort((a, b) => a.p - b.p)[0] : null;
  // Training
  const t = trDaten(); const ein = t.einheiten.filter(e => e.ende && tagVon(e.start) >= mo && tagVon(e.start) <= so); const ap = t.plaene.find(p => p.aktiv);
  const saetze = ein.reduce((a, e) => a + e.uebungen.reduce((b, u) => b + u.saetze.filter(s => s.art === 'arbeit' && s.erledigt).length, 0), 0);
  const vol = {}; ein.forEach(e => e.uebungen.forEach(u => { const ok = u.saetze.filter(s => s.art === 'arbeit' && s.erledigt).reduce((a, s) => a + satzZaehlt(s), 0); if (ok) volBeitrag(u.uebung, ok).forEach(b => { vol[b.m] = (vol[b.m] || 0) + b.d + b.i; }); }));
  const unter = n => ZIEL_MUSKELN.filter(m => (vol[m] || 0) < n);
  // Erholung
  const checks = tage.map(x => (T[x] || {}).check).filter(Boolean); const schlafL = checks.map(c => (BG_CHECK.schlaf.find(s => s[0] === c.schlaf) || [])[2]).filter(x => x != null);
  const energie = { niedrig: 0, ok: 0, gut: 0 }; checks.forEach(c => { if (energie[c.energie] != null) energie[c.energie]++; });
  return { mo, so, tage, bis, ziele, ph, kgRef, tempo, wieg, pctIst, vollT: vollT.length, mitEin: mitEin.length, avgK: avg('kcal'), avgP: avg('protein'), tageP90, kosten, kostenOffen, tageUnter3, schwach, schwelle,
    einheiten: ein.length, geplant: ap ? ap.einheiten.length : null, saetze, vol, unter10: unter(10), unter8: unter(8), schlaf: schlafL.length ? schlafL.reduce((a, b) => a + b, 0) / schlafL.length : null, schlafN: schlafL.length, energie, checks: checks.length, kraft: bgKraft(so) };
}
const bgDatenOk = w => w.vollT >= 5 && w.wieg >= 4 && w.pctIst != null;
function bgDatenFehlen(w) { return [w.vollT < 5 ? `${5 - w.vollT} ${5 - w.vollT === 1 ? 'vollständiger Tag' : 'vollständige Tage'} (${w.vollT} von mind. 5 als vollständig markiert)` : '', w.wieg < 4 ? `${4 - w.wieg} ${4 - w.wieg === 1 ? 'Wiegung' : 'Wiegungen'} (${w.wieg} von mind. 4)` : '', w.wieg >= 4 && w.pctIst == null ? 'ein Wochentempo (Wiegungen über mind. 7 Tage)' : ''].filter(Boolean); }
// kcal-Schritt: Abweichung (% KG/Woche) × Trendgewicht × 7.700 kcal/kg ÷ 7 Tage, auf 50 gerundet, gedeckelt auf 100–150 kcal
function bgKcalSchritt(abwPct, kg) { const roh = Math.abs(abwPct) / 100 * kg * 7700 / 7; return { roh, schritt: Math.min(150, Math.max(100, Math.round(roh / 50) * 50)) * -Math.sign(abwPct) }; }
function bgEmpfehlungen(kw) {
  const w = bgWocheWerte(kw.mo), v = bgWocheWerte(plusTage(kw.mo, -7)); const ph = w.ph; const ziele = w.ziele; const out = [], info = [];
  const p = D.einstellungen.person || {}; const defizit = p.ziel === 'abbau' || (p.ziel === 'rekomposition' && (Number(p.rekomp_kcal) > 0 || (ph && ph.pct < 0)));
  // 1. Kalorien nachsteuern (zwei Wochen in Folge > 0,15 % KG/Woche neben dem Ziel, gleiche Richtung)
  // 2.47 D2: Kreatin-Start (3 Wochen) bzw. Trainings-Wiedereinstieg (2 Wochen) – Gewichtsanstieg ist vermutlich Wasser, daher keine kcal-Empfehlung
  const schon = typeof blSchonfrist === 'function' ? blSchonfrist(kw) : null;
  if (schon && ph && ziele && Number(ziele.kcal) > 0) out.push({ id: 'schonfrist', titel: 'Keine Kalorienänderung diese Woche', text: schon.text, rechen: schon.grund === 'kreatin' ? 'Kreatin bindet in den ersten Wochen etwas Wasser in der Muskulatur (oft ca. 0,5–1 kg). Darum wertet der Rückblick den Gewichtstrend 3 Wochen ab „Kreatin seit“ nicht für kcal-Vorschläge aus.' : 'Nach einer Trainingspause füllen sich die Glykogen- und Wasserspeicher der Muskulatur wieder. Darum 2 Wochen ab Blockstart kein kcal-Vorschlag aus dem Gewichtstrend.', quellen: [], knopf: null });
  else if (ph && ziele && Number(ziele.kcal) > 0) {
    if (!bgDatenOk(w)) info.push(`Für eine kcal-Empfehlung fehlen: ${bgDatenFehlen(w).join(', ')}.`);
    else { const abw = w.pctIst - ph.pct; const abwV = bgDatenOk(v) ? v.pctIst - ph.pct : null;
      if (Math.abs(abw) > 0.15 && abwV != null && Math.abs(abwV) > 0.15 && Math.sign(abw) === Math.sign(abwV)) {
        const k = bgKcalSchritt(abw, w.kgRef); const vs = typeof verlaufSchaetzung === 'function' ? verlaufSchaetzung() : { ok: false };
        out.push({ id: 'kcal', delta: k.schritt, titel: `Kalorien ${k.schritt > 0 ? '+' : '−'}${Math.abs(k.schritt)} kcal pro Tag`, text: `Trend zwei Wochen in Folge neben dem Ziel: ${bgVz(v.pctIst)} % und ${bgVz(w.pctIst)} % pro Woche (Ziel ${bgVz(ph.pct)} %).`,
          rechen: `Abweichung ${bgVz(abw)} % × ${zahlDE(w.kgRef, 1)} kg × 7.700 kcal/kg ÷ 7 ≈ ${zahlDE(k.roh)} kcal/Tag → als vorsichtiger Schritt ${Math.abs(k.schritt)} kcal (gedeckelt auf 100–150). 7.700 kcal je kg sind eine Näherung.${vs.ok ? ` Schätzung aus dem Verlauf: Erhaltung ≈ ${zahlDE(vs.kcal)} kcal (Ø ${zahlDE(vs.schnitt)} kcal an ${vs.n} vollständigen Tagen).` : ''}`,
          quellen: ph.quellen, knopf: 'Übernehmen' }); }
      else if (Math.abs(abw) > 0.15) info.push(`Gewicht diese Woche ${bgVz(w.pctIst)} % (Ziel ${bgVz(ph.pct)} %) – erst wenn das zwei Wochen in Folge so ist, gibt es einen kcal-Vorschlag.`); } }
  // 2. Training: Muskel 2 Wochen unter 8 Sätzen; Kraft rückläufig + Erholung niedrig
  const ap = trDaten().plaene.find(x => x.aktiv);
  // 2.48 A2: Wochen mit bewusst weniger Sätzen (Block: Wiedereinstieg/Erholung) lösen keinen Lückenalarm aus
  const blWeniger = ap && ap.block && typeof blWenigerWoche === 'function' && (blWenigerWoche(kw.mo, ap) || blWenigerWoche(plusTage(kw.mo, -7), ap));
  const zweiUnter8 = blWeniger ? [] : w.unter8.filter(m => v.unter8.includes(m));
  if (zweiUnter8.length && w.einheiten && v.einheiten && ap) out.push({ id: 'volumen', titel: `${zweiUnter8.length === 1 ? 'Ein Muskel' : zweiUnter8.length + ' Muskeln'} zwei Wochen unter 8 Sätzen`, text: `${zweiUnter8.map(m => MUSKEL_NAME[m]).join(', ')} – „Meinen Plan verbessern“ zeigt passende Ergänzungen (Änderungen nur in einer Kopie).`, quellen: [], link: `#/training/plan/${ap.id}`, knopf: 'Zum Plan' });
  const ruck = w.kraft.filter(o => o.ruecklaeufig); const erholungNiedrig = (w.schlaf != null && w.schlaf < 6) || (w.checks && w.energie.niedrig > w.checks / 2);
  if (ruck.length >= 2 && erholungNiedrig && ap) out.push({ id: 'leicht', titel: 'Leichtere Woche erwägen (vorsichtige Empfehlung)', text: `Kraft bei ${ruck.map(o => o.name).join(', ')} drei Wochen in Folge rückläufig und ${w.schlaf != null && w.schlaf < 6 ? `Schlaf Ø ${zahlDE(w.schlaf, 1)} h` : 'Energie überwiegend niedrig'}. Eine Woche mit 30–50 % weniger Sätzen kann helfen.`, rechen: ap.block ? 'Übernehmen macht diese Woche deines Trainingsblocks zur Erholungswoche: gleiche Übungen und Gewichte, etwa ⅔ der Sätze, RIR 3, kein Satz bis zum Versagen. Der Block bleibt sonst unverändert; zurückstellen über „Standard wiederherstellen“.' : 'Übernehmen legt eine Kopie deines aktiven Plans mit ca. 40 % weniger Sätzen an und aktiviert sie; dein Plan bleibt unverändert und lässt sich danach wieder aktivieren.', quellen: [], knopf: 'Übernehmen' });
  // 3. Eiweißverteilung
  if (w.tageUnter3 >= 3 && w.schwelle && w.schwach) { const slot = w.schwach.k;
    const vl = arr(D.mahlzeiten).filter(m => vorlageSlots(m).includes(slot)).map(m => Object.assign({ m }, bgVorlageWerte(m))).filter(x => x.protein >= w.schwelle).sort((a, b) => b.protein - a.protein)[0];
    out.push({ id: 'eiweiss', slot, vorlage: vl ? vl.m.id : null, titel: `Eiweiß gleichmäßiger verteilen – ${SLOT_NAME[slot]}`, text: `An ${w.tageUnter3} Tagen weniger als 3 Mahlzeiten mit mindestens ${zahlDE(Math.round(w.schwelle))} g Eiweiß (0,3 g/kg); schwächste Mahlzeit: ${SLOT_NAME[slot]} (Ø ${zahlDE(w.schwach.p)} g).${vl ? ` Vorschlag: „${vl.m.name}“ (${zahlDE(vl.protein)} g) morgen zum ${SLOT_NAME[slot]} einplanen.` : ' Eine eiweißreiche Vorlage für diese Mahlzeit fehlt noch.'}`, quellen: ['schoenfeld2018'], knopf: vl ? 'Übernehmen' : null }); }
  // 4. Schlaf im Defizit
  if (defizit && w.schlaf != null && w.schlaf < 6.5) out.push({ id: 'schlaf', titel: 'Schlaf im Defizit', text: `Ø ${zahlDE(w.schlaf, 1)} h laut Abend-Check (${w.schlafN} Nächte). In einer Studie kam bei 5,5 statt 8,5 h Schlafgelegenheit in der Diät ein deutlich kleinerer Teil des Gewichtsverlusts aus Fett und mehr aus fettfreier Masse – nur ein sachlicher Hinweis.`, quellen: ['nedeltcheva2010'], knopf: null });
  return { w, v, out: out.slice(0, 3), info };
}
function bgKcalAnwenden(d, delta) {
  const e = d.einstellungen; const z = e.ziele = Object.assign({}, e.ziele || {}); e.ziele_verlauf = [...arr(e.ziele_verlauf), { zeit: new Date().toISOString(), ziele: JSON.parse(JSON.stringify(d.einstellungen.ziele || {})), grund: 'Wochenrückblick' }].slice(-10);
  if (z.modus === 'auto' && z.festgelegt && z.festgelegt.kcal) { const f = z.festgelegt; const fa = f.fett && f.kcal ? f.fett * 9 / f.kcal : 0.3; const kcal = Number(f.kcal) + delta; const fett = Math.round(kcal * fa / 9 / 5) * 5;
    z.festgelegt = Object.assign({}, f, { kcal, fett, kh: Math.max(0, Math.round((kcal - Number(f.protein) * 4 - fett * 9) / 4 / 5) * 5), nachgesteuert: (Number(f.nachgesteuert) || 0) + delta, nachgesteuert_am: heute() }); }
  else if (z.modus === 'verteilung') { const r = verteilungBerechnen(z.verteilung, null); if (!r.ok) return false; z.verteilung = Object.assign({}, z.verteilung, { kcal_art: 'eigen', kcal: r.basisKcal + delta }); }
  else if (z.modus === 'manuell') { const m = z.manuell || {}; if (!(Number(m.kcal) > 0)) return false; z.manuell = Object.assign({}, m, { kcal: Number(m.kcal) + delta, kh: m.kh != null && m.kh !== '' ? Math.max(0, Number(m.kh) + Math.round(delta / 4)) : m.kh }); }
  else return false;
  z.geaendert_am = heute(); return true;
}
document.addEventListener('click', ev => { const b = ev.target.closest('[data-a="bg-nachsteuerung-weg"]'); if (!b) return;
  aendere('Nachsteuerung entfernt – Rückgängig möglich', d => { const z = d.einstellungen.ziele || {}; const f = z.festgelegt; const n = f && Number(f.nachgesteuert) || 0; if (!n) return;
    d.einstellungen.ziele_verlauf = [...arr(d.einstellungen.ziele_verlauf), { zeit: new Date().toISOString(), ziele: JSON.parse(JSON.stringify(z)) }].slice(-10);
    z.festgelegt = Object.assign({}, f, { kcal: f.kcal - n, kh: Math.max(0, Number(f.kh) - Math.round(n / 4)) }); delete z.festgelegt.nachgesteuert; delete z.festgelegt.nachgesteuert_am; }); });
function bgLeichteWocheAnwenden(d) {
  const t = d.training; const ap = arr(t.plaene).find(p => p.aktiv); if (!ap) return null;
  // 2.47: Trainingsblock → diese Woche (sonntags: die kommende) als Erholungswoche, Rückgängig über den Schalter oder den Toast
  if (ap.block && ap.block.start && typeof blNr === 'function') { const h = heute(); const z = new Date(h + 'T12:00:00').getDay() === 0 ? plusTage(h, 1) : h; const nr = Math.max(1, blNr(ap, z));
    const ov = Object.assign({}, ap.block.override); ov[nr] = Object.assign({}, ov[nr], { modus: 'erholung' }); delete ov[nr].tage; ap.block.override = ov; return ap; }
  if (typeof planKopie !== 'function') return null;
  const neu = planKopie(d, ap); neu.name = ap.name.replace(/ \(meine Variante\)$/, '') + ' (leichte Woche)'; neu.leichte_woche_von = ap.id;
  neu.einheiten.forEach(pe => { const r = t.routinen.find(x => x.id === pe.routine); if (r) { r.name = r.name + ' (leicht)'; r.uebungen.forEach(x => { if (Number(x.saetze) > 1) x.saetze = Math.max(1, Math.round(Number(x.saetze) * 0.6)); }); } });
  ap.aktiv = false; neu.aktiv = true; return neu;
}
function bgEntscheidung(d, key, id, wert) { d.wochen = d.wochen || {}; const w = d.wochen[key] = Object.assign({}, d.wochen[key]); w.entscheidungen = Object.assign({}, w.entscheidungen, { [id]: { wert, am: new Date().toISOString() } }); w.gesehen = true; }
document.addEventListener('click', ev => { const b = ev.target.closest('[data-a="bg-empf"]'); if (!b) return; const key = b.dataset.kw, id = b.dataset.id, wahl = b.dataset.v; const kw = bgKwAusKey(key); if (!kw) return;
  const e = bgEmpfehlungen(kw).out.find(x => x.id === id); if (!e) return;
  if (wahl === 'behalten') { aendere('Behalten – nichts geändert', d => bgEntscheidung(d, key, id, 'behalten')); return; }
  if (e.link && id === 'volumen') { aendere(null, d => bgEntscheidung(d, key, id, 'angesehen'), { neuZeichnen: false }); location.hash = e.link; return; }
  if (id === 'kcal') { let ok = false; aendere(`kcal-Ziel ${e.delta > 0 ? '+' : '−'}${Math.abs(e.delta)} kcal übernommen – Rückgängig möglich`, d => { ok = bgKcalAnwenden(d, e.delta); if (ok) bgEntscheidung(d, key, id, 'uebernommen'); }); if (!ok) toast('Ohne kcal-Ziel nicht möglich – unter Ziele festlegen.'); return; }
  if (id === 'leicht') { const imBlock = typeof blPlan === 'function' && blPlan(); aendere(imBlock ? 'Diese Woche als Erholungswoche (⅔ der Sätze, RIR 3) – Rückgängig möglich' : 'Leichte Woche als Kopie aktiviert – dein Plan bleibt unverändert, Rückgängig möglich', d => { if (bgLeichteWocheAnwenden(d)) bgEntscheidung(d, key, id, 'uebernommen'); }); return; }
  if (id === 'eiweiss' && e.vorlage) { const m = arr(D.mahlzeiten).find(x => x.id === e.vorlage); if (!m) return; aendere(`„${m.name}“ für morgen eingeplant – Rückgängig möglich`, d => { vorlageEinplanen(d, m, plusTage(heute(), 1), e.slot, 1); bgEntscheidung(d, key, id, 'uebernommen'); }); }
});
document.addEventListener('click', ev => { const b = ev.target.closest('[data-a="bg-woche-gesehen"]'); if (!b) return; aendere(null, d => { d.wochen = d.wochen || {}; d.wochen[b.dataset.kw] = Object.assign({}, d.wochen[b.dataset.kw], { gesehen: true }); }); });
// Fälliger Rückblick: Sonntag ab 18 Uhr (diese Woche) bzw. Montag (letzte Woche), solange nicht angesehen
function bgWocheFaellig(jetzt = bgJetzt()) { const tag = isoLokal(jetzt); const wd = jetzt.getDay();
  const kw = wd === 0 && jetzt.getHours() >= 18 ? bgKW(tag) : wd === 1 ? bgKW(plusTage(tag, -1)) : null; if (!kw) return null; return ((D.wochen || {})[kw.key] || {}).gesehen ? null : kw; }
function bgWocheKarteHtml(jetzt) { const kw = bgWocheFaellig(jetzt); if (!kw) return '';
  return `<section class="karte bg-woche-karte" aria-label="Wochenrückblick"><p class="klein" style="margin:0"><b>Deine Woche – 1 Minute</b> <span class="leise">KW ${kw.kw} · ${esc(datumDE(kw.mo))} bis ${esc(datumDE(kw.so))}</span></p><div class="knopfreihe" style="margin:6px 0 0"><a class="knopf klein haupt" href="#/woche/${kw.key}">Ansehen</a><button class="klein still" data-a="bg-woche-gesehen" data-kw="${kw.key}">später</button></div></section>`; }
function bgBlock(titel, zeile, details) { return `<details class="bg-block"><summary><b>${titel}</b> <span class="klein">${zeile}</span></summary><div class="klein">${details}</div></details>`; }
function vWoche(key) {
  const kw = bgKwAusKey(key) || (() => { const h = heute(); const wd = new Date(h + 'T12:00:00').getDay(); return bgKW(wd === 0 ? h : plusTage(h, -7)); })();
  const { w, out, info } = bgEmpfehlungen(kw); const ph = w.ph; const ent = ((D.wochen || {})[kw.key] || {}).entscheidungen || {}; const laufend = kw.so >= heute();
  const g = w.pctIst != null ? `${bgVz(w.tempo.kgWoche)} kg (${bgVz(w.pctIst)} %)${ph ? ` · Ziel ${ph.pct ? bgVz(ph.kgWoche) + ' kg' : 'flach'}${Math.abs(w.pctIst - ph.pct) <= ph.tol ? ' ✓' : ''}` : ''}` : `<span class="leise">${esc(w.tempo.grund || 'zu wenige Wiegungen')}</span>`;
  const ern = `${w.vollT} von 7 Tagen vollständig${w.avgK != null ? ` · Ø ${zahlDE(w.avgK)} kcal · Ø ${zahlDE(w.avgP)} g Eiweiß` : ''}${w.tageP90 != null ? ` · Eiweiß ≥ 90 % an ${w.tageP90}/${w.mitEin} Tagen` : ''}`;
  const trn = `${w.einheiten} ${w.einheiten === 1 ? 'Einheit' : 'Einheiten'}${w.geplant != null ? ` (Plan: ${w.geplant})` : ''} · ${w.saetze} Arbeitssätze${w.unter10.length ? ` · ${w.unter10.length} Muskeln unter 10 Sätzen` : ''}`;
  const erh = w.checks ? `${w.schlaf != null ? `Schlaf Ø ${zahlDE(w.schlaf, 1)} h` : ''}${w.checks ? `${w.schlaf != null ? ' · ' : ''}Energie ${w.energie.gut}× gut, ${w.energie.ok}× ok, ${w.energie.niedrig}× niedrig` : ''}` : '<span class="leise">kein Abend-Check eingetragen</span>';
  const kraftTab = w.kraft.length ? `<table class="verlauf-tabelle"><thead><tr><th>Übung</th>${[3, 2, 1, 0].map(k => `<th>${k ? `−${k} Wo.` : 'diese'}</th>`).join('')}</tr></thead><tbody>${w.kraft.map(o => `<tr><td>${esc(o.name)}</td>${o.w.map(x => `<td>${x ? zahlDE(x, 0) : '–'}</td>`).join('')}</tr>`).join('')}</tbody></table><p class="leise">Geschätztes 1RM (kg) nach Epley: Gewicht × (1 + Wdh./30), bester Arbeitssatz mit 1–10 Wdh. je Woche; Brzycki (Gewicht × 36/(37 − Wdh.)) liegt in diesem Bereich sehr nahe. Nur Mehrgelenkübungen.</p>` : '<p class="leise">Noch keine Hauptübung in mindestens zwei der letzten vier Wochen.</p>';
  const empf = out.length ? out.map(e => { const ent0 = ent[e.id];
    return `<li class="bg-empf"><p style="margin:0"><b>${esc(e.titel)}</b></p><p class="klein" style="margin:2px 0">${esc(e.text)}</p>${e.rechen ? `<details class="klein"><summary>Rechenweg</summary><p>${esc(e.rechen)}</p></details>` : ''}${e.quellen && e.quellen.length ? `<p class="leise klein" style="margin:0">Quelle: ${bgQuellen(e.quellen)}</p>` : ''}
      ${ent0 ? `<p class="klein leise">${ent0.wert === 'uebernommen' ? 'Übernommen' : ent0.wert === 'behalten' ? 'Behalten' : 'Angesehen'} am ${esc(datumDE(tagVon(ent0.am)))}</p>` : `<div class="knopfreihe">${e.knopf ? `<button class="klein haupt" data-a="bg-empf" data-kw="${kw.key}" data-id="${e.id}" data-v="ok">${esc(e.knopf)}</button>` : ''}<button class="klein" data-a="bg-empf" data-kw="${kw.key}" data-id="${e.id}" data-v="behalten">${e.knopf ? 'Behalten' : 'Verstanden'}</button></div>`}</li>`; }).join('') : `<li class="bg-empf"><b>Alles im Plan – weiter so.</b></li>`;
  const liste = [...Array(12)].map((_, i) => bgKW(plusTage(kw.mo, -7 * i))).map(k => { const s = (D.wochen || {})[k.key] || {}; const n = Object.keys(s.entscheidungen || {}).length;
    return `<li><a href="#/woche/${k.key}">KW ${k.kw}</a> <span class="leise klein">${esc(datumDE(k.mo))}–${esc(datumDE(k.so))}${n ? ` · ${n} Entscheidung${n === 1 ? '' : 'en'}` : ''}${s.gesehen ? ' · angesehen' : ''}</span></li>`; }).join('');
  return `<p class="klein"><a class="knopf still klein" href="#/begleiter">${ico('zurueck', 'klein')} Tagesbegleiter</a></p><h1>Deine Woche</h1><p class="leise klein">KW ${kw.kw} · ${esc(datumDE(kw.mo))} bis ${esc(datumDE(kw.so))}${laufend ? ' · läuft noch' : ''}</p>
  <section class="karte bg-rueckblick">${bgBlock('Gewicht', g, `${bgGewichtZeile({ ohneHeute: true })}<p>${ph ? esc(bgPhaseText(ph)) : 'Keine Phase gewählt (Ziele).'}</p><p class="leise">${w.wieg} Wiegungen in dieser Woche. Tempo = Ausgleichsgerade der letzten 14 Tage bis ${esc(datumDE(w.bis))}.</p>`)}
    ${bgBlock('Ernährung', ern, `<p>Ø nur über als vollständig markierte Tage (${w.vollT}). Kosten der Woche: ${w.kosten ? `${w.kostenOffen ? 'mind. ' : ''}${eur(w.kosten)}` : '–'}.</p>`)}
    ${bgBlock('Training', trn, `${w.unter10.length ? `<p>Unter 10 Wochensätzen: ${esc(w.unter10.map(m => MUSKEL_NAME[m]).join(', '))}.</p>` : ''}${kraftTab}`)}
    ${bgBlock('Erholung', erh, `<p class="leise">Aus dem Abend-Check (${w.checks} Tage). Keine Bewertung einzelner Tage.</p>`)}</section>
  <h2>Empfehlungen <span class="leise klein">höchstens 3, nichts wird automatisch übernommen</span></h2><ul class="eintraege bg-empf-liste">${empf}</ul>
  ${info.length ? `<p class="leise klein">${info.map(esc).join('<br>')}</p>` : ''}
  <details class="karte klein"><summary>Letzte 12 Wochen</summary><ul class="bg-wochen">${liste}</ul></details>`;
}
vWoche.danach = key => { const kw = bgKwAusKey(key); if (!kw || kw.so >= heute()) { if (kw && !((D.wochen || {})[kw.key] || {}).gesehen && new Date().getDay() === 0) aendere(null, d => { d.wochen = d.wochen || {}; d.wochen[kw.key] = Object.assign({}, d.wochen[kw.key], { gesehen: true }); }, { neuZeichnen: false }); return; }
  const s = (D.wochen || {})[kw.key] || {}; if (s.werte && s.gesehen) return; const w = bgWocheWerte(kw.mo);
  aendere(null, d => { d.wochen = d.wochen || {}; d.wochen[kw.key] = Object.assign({}, d.wochen[kw.key], { gesehen: true, werte: { pct: w.pctIst != null ? Math.round(w.pctIst * 100) / 100 : null, ziel_pct: w.ph ? w.ph.pct : null, vollst: w.vollT, wiegungen: w.wieg, avg_kcal: w.avgK != null ? Math.round(w.avgK) : null, avg_protein: w.avgP != null ? Math.round(w.avgP) : null, einheiten: w.einheiten, saetze: w.saetze, schlaf: w.schlaf, gespeichert: heute() } }); }, { neuZeichnen: false }); };

/* ===================== F – Kalender-Erinnerungen (.ics, einmal importieren) ===================== */
const bgIcsText = s => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
function bgIcs(o = {}) {
  const wiege = bgMinAus(o.wiegen || ((D.einstellungen.begleiter || {}).wiegen) || '07:00') ?? 420; const t = trDaten(); const ap = t.plaene.find(p => p.aktiv);
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, ''); const dt = (tag, min) => `${tag.replace(/-/g, '')}T${bgUhr(min).replace(':', '')}00`;
  const naechster = wt => { for (let i = 0; i < 7; i++) { const d = plusTage(heute(), i); if (bgWt(d) === wt) return d; } return heute(); };
  const BY = { mo: 'MO', di: 'TU', mi: 'WE', do: 'TH', fr: 'FR', sa: 'SA', so: 'SU' }; const ev = [];
  const alarm = (min, text) => ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${bgIcsText(text)}`, `TRIGGER:-PT${min}M`, 'END:VALARM'];
  const ereignis = (uid, start, dauer, summary, rrule, desc, vorher) => ev.push(['BEGIN:VEVENT', `UID:${uid}@fitomat`, `DTSTAMP:${stamp}`, `DTSTART:${start}`, `DURATION:PT${dauer}M`, `SUMMARY:${bgIcsText(summary)}`, rrule ? `RRULE:${rrule}` : '', desc ? `DESCRIPTION:${bgIcsText(desc)}` : '', ...alarm(vorher, summary), 'END:VEVENT'].filter(Boolean));
  let ohneZeit = 0;
  const termine = ap && ap.block && ap.block.start && typeof blTermine === 'function' ? blTermine(ap, heute()) : null;
  if (termine) termine.forEach(x => { const r = t.routinen.find(y => y.id === x.routine); if (!r) return; const z = bgMinAus(x.uhrzeit) ?? (bgTypischeZeit(x.tag) || {}).min; const min = z ?? 1080; if (z == null) ohneZeit++;
    const dauer = typeof routineDauer === 'function' ? Math.max(30, routineDauer(r).min || 60) : 60; ereignis(`training-${ap.id}-${x.datum}`, dt(x.datum, min), dauer, `Training: ${routineKurz(r.name)}`, '', 'Fitomat – Trainingsblock (Feiertage frei)', 30); });
  else if (ap) ap.einheiten.forEach((pe, i) => { if (!pe.tag) return; const r = t.routinen.find(x => x.id === pe.routine); if (!r) return; const z = bgMinAus(pe.uhrzeit) ?? (bgTypischeZeit(pe.tag) || {}).min; const min = z ?? 1080; if (z == null) ohneZeit++;
    const dauer = typeof routineDauer === 'function' ? Math.max(30, routineDauer(r).min || 60) : 60; ereignis(`training-${ap.id}-${i}`, dt(naechster(pe.tag), min), dauer, `Training: ${routineKurz(r.name)}`, `FREQ=WEEKLY;BYDAY=${BY[pe.tag]}`, 'Fitomat – Training laut Plan', 30); });
  ereignis('wiegen', dt(heute(), wiege), 5, 'Wiegen (Fitomat)', 'FREQ=DAILY', BG_WIEGEN, 0);
  ereignis('wochenrueckblick', dt(naechster('so'), 19 * 60), 10, 'Wochenrückblick (Fitomat)', 'FREQ=WEEKLY;BYDAY=SU', 'Deine Woche – 1 Minute: Fitomat › Heute', 0);
  const text = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Fitomat//Tagesbegleiter//DE', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Fitomat', ...ev.flat(), 'END:VCALENDAR'].join('\r\n') + '\r\n';
  return { text, n: ev.length, ohneZeit };
}
document.addEventListener('click', ev => { const b = ev.target.closest('[data-a="bg-ics"]'); if (!b) return; const r = bgIcs(); try {
  const url = URL.createObjectURL(new Blob([r.text], { type: 'text/calendar;charset=utf-8' })); const a = document.createElement('a'); a.href = url; a.download = 'fitomat-erinnerungen.ics'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
  toast(`${r.n} Termine als Kalenderdatei erstellt${r.ohneZeit ? ` (${r.ohneZeit} Training ohne Uhrzeit → 18:00)` : ''}`); } catch (e) { toast('Kalenderdatei konnte nicht erstellt werden'); } });
document.addEventListener('change', ev => { const i = ev.target; if (!i.hasAttribute || !i.hasAttribute('data-bg-wiegen')) return; if (bgMinAus(i.value) == null) return; aendere(null, d => { d.einstellungen.begleiter = Object.assign({}, d.einstellungen.begleiter, { wiegen: i.value }); }, { neuZeichnen: false }); });

/* ===================== Seite „Tagesbegleiter“ ===================== */
function vBegleiter() {
  const ph = bgPhase(); const h = heute(); const wd = new Date(h + 'T12:00:00').getDay(); const kwAkt = bgKW(h), kwLetzte = bgKW(plusTage(h, -7)); const ap = trDaten().plaene.find(p => p.aktiv);
  const zeiten = ap ? ap.einheiten.filter(pe => pe.tag).map(pe => { const r = trDaten().routinen.find(x => x.id === pe.routine); const z = bgMinAus(pe.uhrzeit); const tz = z == null ? bgTypischeZeit(pe.tag) : null;
    return `${esc((WOCHENTAGE.find(w => w[0] === pe.tag) || [, pe.tag])[1])} ${r ? esc(routineKurz(r.name)) : ''} ${z != null ? bgUhr(z) : tz ? bgUhr(tz.min) + ' (Verlauf)' : '<span class="leise">ohne Uhrzeit → 18:00</span>'}`; }) : [];
  return `<h1>Tagesbegleiter</h1>
  <section class="karte"><h2 class="karte-titel">Phase</h2><p class="klein" style="margin:0">${ph ? `<b>${esc(ph.name)}</b> · ${esc(bgPhaseText(ph))}` : 'Noch keine Phase gewählt.'} <a href="#/ziele">ändern</a></p></section>
  ${bgGewichtVerlaufHtml()}
  <section class="karte"><h2 class="karte-titel">Wochenrückblick</h2><div class="knopfreihe"><a class="knopf haupt klein" href="#/woche/${wd === 0 ? kwAkt.key : kwLetzte.key}">${wd === 0 ? 'Diese Woche' : `Letzte Woche (KW ${kwLetzte.kw})`}</a>${wd === 0 ? '' : `<a class="knopf klein" href="#/woche/${kwAkt.key}">Laufende Woche</a>`}</div><p class="leise klein">Erscheint sonntags ab 18 Uhr und montags auf „Heute“.</p></section>
  ${bgAbendHtml(h, true)}
  <section class="karte"><h2 class="karte-titel">Erinnerungen im Kalender</h2><p class="klein">Eine Kalenderdatei (.ics) mit deinen Trainingszeiten (wöchentlich), einer täglichen Wiege-Erinnerung und dem Wochenrückblick (So 19:00). Einmal öffnen und in den iPhone-Kalender übernehmen – ohne Server, ohne Push.</p>
    ${zeiten.length ? `<p class="klein leise">${zeiten.join(' · ')}</p>` : '<p class="klein leise">Kein aktiver Plan mit Wochentagen – nur Wiegen und Rückblick.</p>'}
    <label class="feld"><span>Wiegen um</span><input type="time" data-bg-wiegen value="${esc((D.einstellungen.begleiter || {}).wiegen || '07:00')}"></label>
    <div class="knopfreihe"><button class="haupt klein" data-a="bg-ics">Kalenderdatei erstellen</button></div><p class="leise klein">Uhrzeiten der Trainings stellst du im Plan unter „Tag, Reihenfolge“ ein. Neue Datei nach Planänderungen erneut importieren (gleiche Termine werden aktualisiert).</p></section>
  <details class="karte klein"><summary>Grundsätze und Quellen</summary><p>Ruhig statt aufdringlich: eine Karte „Jetzt“, Wochensicht statt Tagesbewertung, keine Serien. Bei Bodybuilding und Diäten ist das Risiko für Ess- und Körperbildstörungen erhöht (${bgQuellen(['helms2014'])}) – die App bleibt sachlich.</p><p>${Object.keys(BG_QUELLEN).map(k => bgQuellen([k])).join(' · ')}</p></details>`;
}
