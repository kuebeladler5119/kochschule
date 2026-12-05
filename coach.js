/* Fitomat-Build 202612051405 */
/* Fitomat 2.43 – Trainings-Coach (lokal, regelbasiert, ohne KI):
   – Wochenvolumen je Muskel (bestätigt + noch geplant), Karte „Diese Woche je Muskel“
   – „Noch Zeit?“: Zusatzübung für die größte Lücke, mit Ausschlüssen und kurzer Begründung
   – Planprüfung „Meinen Plan verbessern“ (Änderungen nur in einer Kopie) und Ausgleich der Planvorschläge
   Grundlage: „60 Training/Trainingswissenschaft – Grundlagen“ (Abschnitte 13.3–13.4, Regeln 1, 9, 14). Zielbereich 10–20 direkte
   Wochensätze für Fortgeschrittene (Einsteiger 6–10), indirekte Sätze × 0,5; Schwerpunkt hebt die Untergrenze um 4 (Produktentscheidung). */

// Studien als DOI-Links (Einträge mit Datum in der Vault-Notiz „Trainingswissenschaft – Grundlagen“, Quellenliste)
const TR_QUELLEN = {
  'singer-2024': ['Singer 2024', '10.3389/fspor.2024.1429789'], 'schoenfeld-2016': ['Schoenfeld 2016', '10.1519/JSC.0000000000001272'],
  'grgic-2018': ['Grgic 2018', '10.1007/s40279-017-0788-x'], 'desalles-2009': ['de Salles 2009', '10.2165/11315230-000000000-00000'],
  'schoenfeld-2017': ['Schoenfeld 2017', '10.1080/02640414.2016.1210197'], 'pelland-2026': ['Pelland 2025/2026', '10.1007/s40279-025-02344-w'],
  'robinson-2024': ['Robinson 2024', '10.1007/s40279-024-02069-2']
};
function trQuellenHtml(keys) { return arr(keys).map(k => { const q = TR_QUELLEN[k]; return q ? `<a class="q" href="https://doi.org/${q[1]}" target="_blank" rel="noopener">${esc(q[0])} ↗</a>` : ''; }).filter(Boolean).join(' '); }

/* ---------- Ziele und Wochenstand ---------- */
const ZIEL_MUSKELN = ['brust', 'latissimus', 'oberer_ruecken', 'seitliche_schulter', 'hintere_schulter', 'bizeps', 'trizeps', 'quadrizeps', 'beinbeuger', 'gesaess', 'waden', 'rumpf'];
const BEIN_MUSKELN = ['quadrizeps', 'beinbeuger', 'gesaess', 'waden', 'adduktoren'];
const volZahl = n => zahlDE(n, n % 1 ? 1 : 0);
function volZiel(m) {
  const c = trDaten().einrichtung || {}; const ein = c.erfahrung === 'einsteiger'; const basis = ein ? 6 : 10; const bis = ein ? 10 : 20;
  const fokus = arr(c.schwerpunkte).some(g => GRUPPE_MUSKELN(g).includes(m)); return { von: fokus ? Math.min(bis, basis + 4) : basis, bis, fokus };
}
const routineKurz = n => String(n || '').replace(/^\s*(mo|di|mi|do|fr|sa|so)\s*[–-]\s*/i, '').replace(/\s*\([^)]*\)\s*$/, '').trim();
function wochenRahmen() { const h = heute(); const wt = (new Date(h + 'T12:00:00').getDay() + 6) % 7; return { h, wt, mo: plusTage(h, -wt), so: plusTage(h, 6 - wt) }; }
// Kernsätze einer Routine-Zeile (optionale Übungen und optionale Einzelsätze zählen nicht als geplant)
const kernSaetze = x => x.optional ? 0 : Math.max(0, (Number(x.saetze) || 0) - (Number(x.saetze_optional) || 0));
/* Wochenstand je Muskel: d/i = bestätigt (direkt / mitbeteiligt × 0,5), gd/gi = noch geplant, heute = bestätigte direkte Sätze heute.
   Geplant: offene Arbeitssätze der laufenden Einheit + Einheiten des aktiven Plans, die in dieser Woche noch anstehen. */
function wochenVolumen() {
  const t = trDaten(); const { h, wt, mo, so } = wochenRahmen(); const v = {}; const geplant = [];
  const neu = m => v[m] || (v[m] = { d: 0, i: 0, gd: 0, gi: 0, heute: 0 });
  const add = (id, n, gepl, heuteJa) => volBeitrag(id, n).forEach(b => { const o = neu(b.m); if (gepl) { o.gd += b.d; o.gi += b.i; } else { o.d += b.d; o.i += b.i; if (heuteJa) o.heute += b.d; } });
  const woche = t.einheiten.filter(e => tagVon(e.start) >= mo && tagVon(e.start) <= so && (e.ende || e.id === t.aktiv));
  woche.forEach(e => e.uebungen.forEach(u => {
    const ok = u.saetze.filter(s => s.art === 'arbeit' && s.erledigt).reduce((a, s) => a + satzZaehlt(s), 0); if (ok) add(u.uebung, ok, false, tagVon(e.start) === h);
    if (e.id === t.aktiv && !u.heute_ausgelassen) { const offen = u.saetze.filter(s => s.art === 'arbeit' && trOffen(s) && !s.optional).length; if (offen) add(u.uebung, offen, true); } }));
  const ap = t.plaene.find(p => p.aktiv);
  if (ap && ap.einheiten.length) {
    const tagIdx = k => WOCHENTAGE.findIndex(w => w[0] === k); const heuteDa = new Set(woche.filter(e => tagVon(e.start) === h).map(e => e.routine));
    let anstehend = [];
    if (ap.einheiten.some(pe => pe.tag)) anstehend = ap.einheiten.filter(pe => pe.tag && (tagIdx(pe.tag) > wt || (tagIdx(pe.tag) === wt && !heuteDa.has(pe.routine))));
    else { const schon = woche.filter(e => e.plan === ap.id).length; const rest = Math.max(0, ap.einheiten.length - schon); let i = planNaechste(ap) || 0;
      const akt = t.aktiv && t.einheiten.find(e => e.id === t.aktiv); if (akt && akt.plan === ap.id && akt.plan_eintrag != null) i = (akt.plan_eintrag + 1) % ap.einheiten.length;
      for (let k = 0; k < rest; k++) anstehend.push(ap.einheiten[(i + k) % ap.einheiten.length]); }
    anstehend.forEach(pe => { const r = t.routinen.find(x => x.id === pe.routine); if (!r) return; geplant.push({ name: routineKurz(r.name), tag: pe.tag || '' }); r.uebungen.forEach(x => { const n = kernSaetze(x); if (n) add(x.uebung, n, true); }); });
  }
  return { v, geplant };
}
function volZeilen(v) {
  return ZIEL_MUSKELN.map(m => { const o = v[m] || { d: 0, i: 0, gd: 0, gi: 0, heute: 0 }; const z = volZiel(m); const best = o.d + o.i, gepl = o.gd + o.gi, wert = best + gepl;
    return { m, z, best, gepl, wert, heute: o.heute || 0, luecke: Math.max(0, z.von - wert), drueber: Math.max(0, wert - z.bis) }; })
    .sort((a, b) => b.luecke - a.luecke || a.wert - b.wert);
}
function volZeileHtml(r) {
  const max = 24; const p = x => Math.min(100, x / max * 100).toFixed(1);
  return `<li class="vol-zeile${r.luecke ? ' luecke' : ''}" aria-label="${esc(MUSKEL_NAME[r.m])}: ${volZahl(r.wert)} von ${r.z.von}–${r.z.bis} Sätzen${r.gepl ? `, davon ${volZahl(r.gepl)} noch geplant` : ''}">
    <span class="vol-name">${esc(MUSKEL_NAME[r.m])}</span><span class="vol-spur" aria-hidden="true"><span class="vol-zone" style="left:${p(r.z.von)}%;width:${(p(r.z.bis) - p(r.z.von)).toFixed(1)}%"></span><span class="vol-ist geplant" style="width:${p(r.wert)}%"></span><span class="vol-ist" style="width:${p(r.best)}%"></span></span>
    <span class="vol-zahl">${volZahl(r.wert)} / ${r.z.von}–${r.z.bis}</span></li>`;
}
// Übersicht Training: drei größte Lücken sichtbar, alle Muskeln aufklappbar
function wochenVolumenKarteHtml() {
  const t = trDaten(); const ap = t.plaene.find(p => p.aktiv); const { v } = wochenVolumen(); if (!ap && !Object.keys(v).length) return '';
  // 2.48 A2: Wiedereinstieg/Erholung im Block – bewusst weniger Sätze, kein Lückenalarm
  const weniger = ap && ap.block && typeof blWenigerWoche === 'function' && blWenigerWoche(heute(), ap);
  const z = volZeilen(v); const top = weniger ? [] : z.filter(r => r.luecke).slice(0, 3);
  return `<section class="karte vol-karte"><div class="zeile" style="justify-content:space-between;align-items:baseline"><b>Diese Woche je Muskel</b><span class="leise klein">${weniger ? '' : top.length ? 'größte Lücken' : 'alles im Zielbereich'}</span></div>
    ${weniger ? `<p class="klein bl-weniger" style="margin:4px 0">${esc(BL_WENIGER_TEXT)}</p>` : ''}
    ${top.length ? `<ul class="vol-liste">${top.map(volZeileHtml).join('')}</ul>` : ''}
    <details class="klein"><summary>Alle Muskeln${ap ? ' (bestätigt + noch geplant)' : ''}</summary><ul class="vol-liste">${z.map(volZeileHtml).join('')}</ul>
      <p class="leise">Kräftig = bestätigt, hell = laut Plan noch diese Woche, grün = Zielbereich. Direkte Sätze zählen voll, mitbeteiligte halb. Mehr Wochensätze bringen mehr, mit abnehmendem Zusatznutzen ${trQuellenHtml(['schoenfeld-2017', 'pelland-2026'])}.</p></details></section>`;
}

/* ---------- „Noch Zeit?“-Coach ---------- */
let coachZ = null;   // { ort: 'fuehrung' | 'tabelle', min, gefuehl, andere: { muskel: index }, liste }
const COACH_MIN = [5, 10, 15, 20]; const COACH_GEFUEHL = [['frisch', 'frisch'], ['normal', 'normal'], ['platt', 'platt']];
function coachGeraete() { const c = trDaten().einrichtung || {}; return { ger: arr(c.geraete).length ? c.geraete : ['langhantel', 'kurzhantel', 'kabel', 'maschine', 'klimmzugstange', 'bank', 'koerpergewicht'], nein: arr(c.unerwuenscht) }; }
// Was morgen (bzw. bei flexiblen Plänen als Nächstes) laut Plan ansteht; „schwer“ = mind. 2 direkte Sätze, Beintag sperrt alle Beinmuskeln
function morgenInfo(e) {
  const t = trDaten(); const ap = t.plaene.find(p => p.aktiv); if (!ap || !ap.einheiten.length) return { frei: true, name: '', schwer: new Set(), unbekannt: true };
  const mk = ['so', 'mo', 'di', 'mi', 'do', 'fr', 'sa'][(new Date().getDay() + 1) % 7]; let pe = null, flex = false;
  if (ap.einheiten.some(x => x.tag)) pe = ap.einheiten.find(x => x.tag === mk) || null;
  else { flex = true; const i = e && e.plan === ap.id && e.plan_eintrag != null ? (e.plan_eintrag + 1) % ap.einheiten.length : planNaechste(ap); pe = ap.einheiten[i] || null; }
  if (!pe) return { frei: true, name: '', schwer: new Set() };
  const r = t.routinen.find(x => x.id === pe.routine); if (!r) return { frei: true, name: '', schwer: new Set() };
  const d = {}; r.uebungen.forEach(x => { const n = kernSaetze(x); arr(ueb(x.uebung).muskeln_haupt).forEach(m => { d[m] = (d[m] || 0) + n; }); });
  const schwer = new Set(Object.keys(d).filter(m => d[m] >= 2)); if (['quadrizeps', 'beinbeuger', 'gesaess'].some(m => (d[m] || 0) >= 3)) BEIN_MUSKELN.filter(m => m !== 'waden' || ['Beine', 'Unterkörper'].includes(regionTyp(r.name))).forEach(m => schwer.add(m));   // vor einem Beintag alles; vor z. B. Kreuzheben am Zugtag bleiben Waden frei
  return { frei: false, flex, name: routineKurz(r.name), schwer };
}
function coachKontext(e) {
  const t = trDaten(); const { ger, nein } = coachGeraete(); const grenze = plusTage(heute(), -14); const beschw = new Set();
  t.einheiten.filter(x => tagVon(x.start) >= grenze).forEach(x => x.uebungen.forEach(u => { if (u.beschwerde || arr(u.saetze).some(s => s.beschwerde)) beschw.add(u.uebung); }));
  const imTag = new Set(e ? e.uebungen.map(u => u.uebung) : []);
  return { ger, nein, beschw, imTag, morgen: morgenInfo(e), wv: wochenVolumen() };
}
// Übungen für einen Muskel: wenig ermüdend, schnell aufgebaut (Kabel, Maschine, Kurzhantel-Isolation); bekannte zuerst
function coachKandidaten(m, ctx, gesperrt, platt) {
  const ok = u => arr(u.muskeln_haupt).includes(m) && !ctx.nein.includes(u.id) && !ctx.beschw.has(u.id) && !istTechnik(u) && !istZeit({ uebung: u.id })
    && (u.quelle === 'eigen' || uebVerfuegbar(u, ctx.ger)) && !arr(u.muskeln_haupt).some(x => x !== m && gesperrt.has(x));
  const iso = u => ['isolation', 'rumpf'].includes(u.bewegungsmuster); const schwerFrei = u => arr(u.geraet).includes('langhantel') && !iso(u);
  let l = alleUebungen().filter(u => ok(u) && iso(u)); if (!l.length && !platt) l = alleUebungen().filter(u => ok(u) && !schwerFrei(u) && arr(u.geraet).some(g => ['kabel', 'maschine'].includes(g)));
  const rang = u => (letzteLeistung(u.id) ? 0 : 10) + (arr(u.geraet).some(g => ['kabel', 'maschine'].includes(g)) ? 0 : arr(u.geraet).includes('kurzhantel') ? 1 : 2) + (arr(u.muskeln_haupt).length > 1 ? 1 : 0);
  return l.sort((a, b) => rang(a) - rang(b) || a.name.localeCompare(b.name, 'de'));
}
/* 2.44.1: Startwert aus einer ähnlichen Übung im eigenen Verlauf – gleicher Hauptmuskel, gleiches Gerät, gleiches Bewegungsmuster.
   Vorsichtig: ca. 80 % des schwersten letzten Arbeitssatzes, abgerundet auf den Gewichtsschritt; immer als „bitte prüfen“ gekennzeichnet.
   Gibt es nichts sauber Vergleichbares, bleibt es bei „Gewicht selbst wählen“. */
function coachStartwert(u, m) {
  const ger = arr(u.geraet).filter(g => g !== 'koerpergewicht'); if (!ger.length || istZeit({ uebung: u.id })) return null;
  const kand = alleUebungen().filter(x => x.id !== u.id && arr(x.muskeln_haupt).includes(m) && arr(x.geraet).some(g => ger.includes(g)) && (x.bewegungsmuster || '') === (u.bewegungsmuster || '') && !!istEinseitig(x) === !!istEinseitig(u))
    .map(x => ({ x, l: letzteLeistung(x.id) })).filter(o => o.l && o.l.saetze.some(s => Number(s.kg) > 0 && (s.sek == null || s.sek === '')));
  if (!kand.length) return null;
  kand.sort((a, b) => String(b.l.datum).localeCompare(String(a.l.datum))); const o = kand[0];
  const top = Math.max(...o.l.saetze.map(s => Number(s.kg) || 0)); const sw = Number(u.schritt_kg) || (arr(u.geraet).includes('kurzhantel') ? 2 : 2.5);
  const kg = Math.floor(top * 0.8 / sw) * sw; if (!(kg > 0)) return null;
  return { kg: Math.round(kg * 100) / 100, quelle: o.x.name, text: leistungKurz(o.l.saetze) };
}
// Sätze, die in die Zeit passen: Aufbau 1 Min. + je Satz ca. 45 s + Pause (nach dem letzten Satz keine Pause)
function coachSaetze(u, min, gefuehl, luecke) {
  const p = pauseStandard({ uebung: u.id }); const passt = Math.floor((min * 60 - 60 + p) / (45 + p));
  const n = Math.max(1, Math.min(passt, gefuehl === 'platt' ? 2 : gefuehl === 'frisch' ? 4 : 3, Math.max(2, Math.ceil(luecke)))); return { n, pause: p, min: Math.ceil((60 + n * 45 + (n - 1) * p) / 60) };
}
function coachVorschlaege(e, min, gefuehl, andere) {
  const ctx = coachKontext(e); const zeilen = volZeilen(ctx.wv.v); const mo = ctx.morgen;
  const gesperrt = new Set(); const grund = {};
  zeilen.forEach(r => { if (r.heute >= 6 && !(gefuehl === 'frisch' && r.luecke >= 6)) { gesperrt.add(r.m); grund[r.m] = `heute schon ${volZahl(r.heute)} Sätze`; } else if (mo.schwer.has(r.m)) { gesperrt.add(r.m); grund[r.m] = `morgen ${mo.name || 'laut Plan'} dran`; } });
  const offen = zeilen.filter(r => r.luecke > 0 && !gesperrt.has(r.m));
  const regionHeute = new Set(e ? e.uebungen.flatMap(u => arr(ueb(u.uebung).muskeln_haupt)) : []);
  offen.sort((a, b) => b.luecke - a.luecke || (regionHeute.has(b.m) ? 1 : 0) - (regionHeute.has(a.m) ? 1 : 0));
  const morgenText = mo.unbekannt ? '' : mo.frei ? 'morgen frei' : `${mo.flex ? 'als Nächstes' : 'morgen'} ${mo.name}`;
  const warum = r => `${MUSKEL_NAME[r.m]} diese Woche ${volZahl(r.wert)} von ${r.z.von}–${r.z.bis} Sätzen${r.gepl ? ` (davon ${volZahl(r.gepl)} noch geplant)` : ''}; heute ${r.heute ? volZahl(r.heute) + ' direkte Sätze' : 'noch nicht belastet'}${morgenText ? '; ' + morgenText : ''}.`;
  const posten = (r, budget) => { const k = coachKandidaten(r.m, ctx, gesperrt, gefuehl === 'platt'); if (!k.length) return null; const u = k[(andere[r.m] || 0) % k.length]; const s = coachSaetze(u, budget, gefuehl, r.luecke); const l = letzteLeistung(u.id);
    const sv = l && l.saetze.length ? null : coachStartwert(u, r.m);
    return { m: r.m, id: u.id, name: u.name, n: s.n, von: 10, bis: 15, pause: s.pause, min: s.min, alternativen: k.length, start_kg: sv ? sv.kg : null, start_quelle: sv ? sv.quelle : '',
      letzte: l && l.saetze.length ? 'Letztes Mal: ' + leistungKurz(l.saetze) : sv ? `Startwert ${kgText(sv.kg)}, bitte prüfen – abgeleitet aus „${sv.quelle}“ (${sv.text}, ca. 80 %)` : 'Gewicht selbst wählen, 2–3 Wdh. Reserve', warum: warum(r) }; };
  const karten = [];
  if (gefuehl === 'frisch' && min >= 10 && offen.length >= 2) { const a = posten(offen[0], Math.floor(min / 2)), b = posten(offen[1], Math.ceil(min / 2)); if (a && b) karten.push({ teile: [a, b] }); }
  for (const r of offen) { if (karten.length >= 3) break; if (karten.some(k => k.teile.some(x => x.m === r.m))) continue; /* kein Muskel doppelt, auch nicht neben der Kombination */ const p = posten(r, min); if (p) karten.push({ teile: [p] }); }
  const blockiert = zeilen.filter(r => r.luecke > 0 && gesperrt.has(r.m)).map(r => `${MUSKEL_NAME[r.m]} (${grund[r.m] || 'gesperrt'})`);
  const rumpf = (() => { const r = zeilen.find(x => x.m === 'rumpf'); if (!r || gesperrt.has('rumpf')) return null; const k = coachKandidaten('rumpf', ctx, gesperrt, true); if (!k.length) return null; const u = k[0];
    return { m: 'rumpf', id: u.id, name: u.name, n: 2, von: 10, bis: 15, pause: pauseStandard({ uebung: u.id }), min: Math.ceil((60 + 90 + pauseStandard({ uebung: u.id })) / 60), letzte: 'Optional', warum: 'Optional – Rumpf ist wenig ermüdend und stört das morgige Training kaum.' }; })();
  return { karten, blockiert, alleImZiel: !zeilen.some(r => r.luecke > 0), rumpf };
}
function coachKarteHtml(k, i) {
  const kopf = x => `${esc(x.name)} – ${x.n} ${x.n === 1 ? 'Satz' : 'Sätze'} × ${x.von}–${x.bis}, Pause ${x.pause} s`;
  const min = k.teile.reduce((s, x) => s + x.min, 0);
  return `<section class="karte coach-karte"><h3>${k.teile.map(kopf).join('<br>+ ')} · ca. ${min} Min.</h3>
    <p class="klein coach-meta">${k.teile.map(x => esc(x.letzte)).join('<br>')}</p>
    <p class="coach-warum">Warum: ${k.teile.map(x => esc(x.warum)).join(' ')}</p>
    <div class="knopfreihe"><button class="haupt klein" data-a="tr-coach-dazu" data-v="${i}">${k.teile.length > 1 ? 'Beide hinzufügen' : 'Hinzufügen'}</button>${k.teile.length === 1 && k.teile[0].alternativen > 1 ? `<button class="klein" data-a="tr-coach-andere" data-v="${esc(k.teile[0].m)}">Andere Übung</button>` : ''}</div></section>`;
}
function coachInhaltHtml(e, ort) {
  const z = coachZ && coachZ.ort === ort ? coachZ : { ort, min: 10, gefuehl: 'normal', andere: {} };
  const r = coachVorschlaege(e, z.min, z.gefuehl, z.andere || {}); const liste = r.karten.slice(); if (r.rumpf) liste.push({ teile: [r.rumpf], rumpf: true });
  if (coachZ && coachZ.ort === ort) coachZ.liste = liste;
  const chip = (a, v, txt, an) => `<button type="button" class="filterchip" data-a="${a}" data-v="${v}" data-ort="${ort}" aria-pressed="${an}">${txt}</button>`;
  return `<p class="klein" style="margin:.4em 0 .1em"><b>Zeit</b></p><div class="coach-wahl" role="group" aria-label="Zeit">${COACH_MIN.map(m => chip('tr-coach-min', m, m + ' Min.', z.min === m)).join('')}</div>
    <p class="klein" style="margin:.2em 0 .1em"><b>Gefühl</b></p><div class="coach-wahl" role="group" aria-label="Gefühl">${COACH_GEFUEHL.map(([k, n]) => chip('tr-coach-gefuehl', k, n, z.gefuehl === k)).join('')}</div>
    ${r.karten.length ? r.karten.map((k, i) => coachKarteHtml(k, i)).join('')
      : r.alleImZiel ? `<p class="klein">Diese Woche ist alles im Zielbereich – Zusatzsätze bringen hier wenig. Optional: ${r.rumpf ? `<button class="klein" data-a="tr-coach-dazu" data-v="${liste.length - 1}">Bauch/Rumpf 2 Sätze</button>` : 'Bauch/Rumpf 2 Sätze'} oder Feierabend.</p>`
      : `<p class="klein">Die Muskeln mit Lücke sind heute schon belastet oder morgen dran: ${esc(r.blockiert.join(', '))}. Zusatzsätze würden eher die nächste Einheit stören – heute lieber Feierabend.${r.rumpf ? ` Optional: <button class="klein" data-a="tr-coach-dazu" data-v="${liste.length - 1}">Bauch/Rumpf 2 Sätze</button>` : ''}</p>`}
    ${r.karten.length && r.blockiert.length ? `<p class="leise klein">Bewusst nicht vorgeschlagen: ${esc(r.blockiert.join(', '))}.</p>` : ''}
    <details class="klein"><summary>Mehr dazu</summary><p class="leise">Gerechnet wird mit deinen bestätigten Sätzen dieser Woche plus dem, was dein Plan bis Sonntag noch vorsieht. Ziel je Muskel 10–20 direkte Sätze pro Woche (mitbeteiligte zählen halb) ${trQuellenHtml(['schoenfeld-2017', 'pelland-2026'])}. Am Ende einer Einheit eignen sich wenig ermüdende Übungen an Kabel, Maschine oder Kurzhantel; 1–3 Wdh. Reserve reichen ${trQuellenHtml(['robinson-2024'])}. Ausgelassen werden Muskeln mit heute schon 6 Sätzen, Muskeln, die morgen dran sind, Übungen mit Beschwerden der letzten 14 Tage, unerwünschte Übungen und fehlende Geräte.</p></details>`;
}
function coachFuehrungHtml(e) {
  return `<div class="fz"><div class="fz-kopf"><button class="still klein" data-a="tr-coach-zu">‹ zurück</button><span>${esc(e.name)}</span></div>
    <h1>Noch Zeit?</h1>${coachInhaltHtml(e, 'fuehrung')}<div class="knopfreihe"><button class="still" data-a="tr-coach-zu">Zurück</button></div></div>`;
}
document.addEventListener('click', ev => {
  const b = ev.target.closest('[data-a^="tr-coach-"]'); if (!b) return; const a = b.dataset.a; const e = trEinheit();
  const ort = b.dataset.ort || (coachZ && coachZ.ort) || b.dataset.v || 'fuehrung';
  const z = () => coachZ && coachZ.ort === ort ? coachZ : (coachZ = { ort, min: 10, gefuehl: 'normal', andere: {} });
  if (a === 'tr-coach-auf') { coachZ = { ort: b.dataset.v || 'fuehrung', min: 10, gefuehl: 'normal', andere: {} }; route(); window.scrollTo(0, 0); return; }
  if (a === 'tr-coach-zu') { coachZ = null; route(); return; }
  if (a === 'tr-coach-min') { z().min = Number(b.dataset.v); route(); return; }
  if (a === 'tr-coach-gefuehl') { z().gefuehl = b.dataset.v; route(); return; }
  if (a === 'tr-coach-andere') { const c = coachZ || z(); c.andere = c.andere || {}; c.andere[b.dataset.v] = (c.andere[b.dataset.v] || 0) + 1; route(); return; }
  if (a === 'tr-coach-dazu') { if (!e) return; const c = coachZ || z(); const k = arr(c.liste)[Number(b.dataset.v)]; if (!k) return; const wo = c.ort;
    aendere(`${k.teile.map(x => x.name).join(' und ')} angehängt – ${k.teile.map(x => x.n + ' Sätze').join(' + ')}`, () => { const e2 = trEinheit(); const start = e2.uebungen.length;
      k.teile.forEach(x => e2.uebungen.push(Object.assign({ uebung: x.id, wdh_von: x.von, wdh_bis: x.bis, pause_s: x.pause, ziel_rir: '1–2', coach: true }, x.start_kg ? { start_kg: x.start_kg, start_quelle: x.start_quelle } : {}, istEinseitig(ueb(x.id)) ? { je_seite: true } : {}, { saetze: trNeueSaetze({ aufwaerm: 0, saetze: x.n }), notiz: '', beschwerde: false })));
      if (e2.fuehrung && wo === 'fuehrung') { e2.fuehrung.ui = start; e2.fuehrung.si = 0; e2.fuehrung.phase = 'satz'; e2.fuehrung.entwurf = null; } }, { neuZeichnen: false });
    coachZ = null; route(); window.scrollTo(0, 0); }
});
// Tabellenansicht: Coach bleibt offen, solange er benutzt wird
document.addEventListener('toggle', ev => { if (ev.target.id === 'tr-coach-tabelle') { if (ev.target.open) { if (!coachZ || coachZ.ort !== 'tabelle') coachZ = { ort: 'tabelle', min: 10, gefuehl: 'normal', andere: {} }; } else if (coachZ && coachZ.ort === 'tabelle') coachZ = null; } }, true);
window.addEventListener('hashchange', () => { if (coachZ && coachZ.ort === 'fuehrung' && !location.hash.startsWith('#/training/fuehrung')) coachZ = null; });

/* ---------- Plan prüfen und verbessern (eigener bzw. importierter Plan) ----------
   Gleiche Zählweise wie oben. Vorschläge einzeln annehmbar; angenommen wird immer in eine Kopie „… (verbessert)“ –
   das Original (z. B. die historische Vorlage) bleibt unverändert. Ist der Plan selbst schon diese Kopie, wird direkt geändert. */
const TAG_REGION = { Push: ['brust', 'seitliche_schulter', 'vordere_schulter', 'trizeps', 'rumpf'], Pull: ['latissimus', 'oberer_ruecken', 'hintere_schulter', 'bizeps', 'rueckenstrecker', 'rumpf'],
  Beine: [...BEIN_MUSKELN, 'rumpf'], 'Unterkörper': [...BEIN_MUSKELN, 'rumpf'], 'Oberkörper': ['brust', 'latissimus', 'oberer_ruecken', 'seitliche_schulter', 'hintere_schulter', 'vordere_schulter', 'bizeps', 'trizeps', 'rumpf'] };
const regionTyp = name => (PLAN_TYPEN.find(([, re]) => re.test(String(name))) || ['Ganzkörper'])[0];
const regionPasst = (name, m) => { const r = TAG_REGION[regionTyp(name)]; return !r || r.includes(m) || m === 'waden'; };   // Waden: kurz und erholungsarm – an jedem Tag möglich
function isoFuer(m, ger, nein, ohne) {
  const l = (K.uebungen || []).filter(u => arr(u.muskeln_haupt)[0] === m && ['isolation', 'rumpf'].includes(u.bewegungsmuster) && !nein.includes(u.id) && !arr(ohne).includes(u.id) && !istTechnik(u) && !istZeit({ uebung: u.id }) && uebVerfuegbar(u, ger));
  const rang = u => (arr(u.muskeln_haupt).length > 1 ? 2 : 0) + (arr(u.geraet).some(g => ['kabel', 'maschine'].includes(g)) ? 0 : 1);
  return l.sort((a, b) => rang(a) - rang(b) || a.name.localeCompare(b.name, 'de'))[0] || null;
}
function planVerbesserungen(p) {
  const t = trDaten(); const { ger, nein } = coachGeraete();
  // 2.48 A2: Block-Pläne immer mit der Aufbauwoche im Standardmodus 5 Tage, Option a bewerten (nicht mit Wiedereinstieg/Erholung)
  const blA = p.block && p.block.start && typeof blModusAuswertung === 'function' ? blModusAuswertung(p, 5) : null;
  const rs = blA ? blA.rs.map((x, i) => ({ pe: { tag: x.tag }, i, r: { id: x.rid, name: x.name, uebungen: x.uebungen } })) : p.einheiten.map((pe, i) => ({ pe, i, r: t.routinen.find(x => x.id === pe.routine) })).filter(o => o.r);
  if (blA) { const erg = planVerbesserungenAus(p, rs, ger, nein); erg.liste.forEach(s => { s.knopf = ''; s.block = true; }); erg.block = true; return erg; }
  return planVerbesserungenAus(p, rs, ger, nein);
}
function planVerbesserungenAus(p, rs, ger, nein) {
  if (!rs.length) return { v: {}, liste: [] };
  const v = planVolumen(rs.map(o => ({ uebungen: o.r.uebungen.filter(x => !x.optional).map(x => Object.assign({}, x, { saetze: kernSaetze(x) })) })));
  const tagN = o => o.pe.tag ? (WOCHENTAGE.find(w => w[0] === o.pe.tag) || [])[1] : routineKurz(o.r.name); const liste = [];
  const weniger = arr(p.bewusst_weniger); // 2.47: bewusst weniger trainierte Muskeln (z. B. Beine 1×/Woche) lösen keinen Lückenalarm aus
  ZIEL_MUSKELN.forEach(m => { const o = v[m] || { d: 0, i: 0 }; const wert = o.d + o.i; const z = volZiel(m);
    if (wert < z.von && !weniger.includes(m)) { let fehlt = Math.ceil(z.von - wert); const aend = []; const tr = [];
      rs.forEach(ro => ro.r.uebungen.forEach((x, xi) => { if (!x.optional && arr(ueb(x.uebung).muskeln_haupt).includes(m) && (istIsoUeb(x) || !arr(ueb(x.uebung).geraet).includes('langhantel'))) tr.push({ ro, xi, x, iso: istIsoUeb(x) }); }));
      tr.sort((a, b) => (b.iso ? 1 : 0) - (a.iso ? 1 : 0) || (Number(a.x.saetze) || 0) - (Number(b.x.saetze) || 0));
      for (const x of tr) { if (fehlt <= 0) break; const n = Math.min(fehlt, 2, 5 - (Number(x.x.saetze) || 0)); if (n > 0) { aend.push({ typ: 'satz', rid: x.ro.r.id, xi: x.xi, uebung: x.x.uebung, n, tag: tagN(x.ro) }); fehlt -= n; } }
      if (fehlt > 0) { const u = isoFuer(m, ger, nein); const orte = rs.filter(ro => regionPasst(ro.r.name, m)).sort((a, b) => (tr.some(x => x.ro === a) ? 1 : 0) - (tr.some(x => x.ro === b) ? 1 : 0) || a.r.uebungen.length - b.r.uebungen.length);
        for (const ort of orte.slice(0, 2)) { if (!u || fehlt <= 0) break; const n = Math.min(4, Math.max(2, fehlt)); aend.push({ typ: 'neu', rid: ort.r.id, uebung: u.id, n, tag: tagN(ort) }); fehlt -= n; } }
      if (aend.length) liste.push({ id: 'm-' + m, knopf: 'übernehmen', text: `${MUSKEL_NAME[m]} ${volZahl(wert)} Sätze/Woche – unter ${z.von}.`, vorschlag: aend.map(a => a.typ === 'satz' ? `+${a.n} ${a.n === 1 ? 'Satz' : 'Sätze'} ${ueb(a.uebung).name} am ${a.tag}` : `${ueb(a.uebung).name} ${a.n} Sätze am ${a.tag} dazu`).join(', ') + (fehlt > 0 ? ` (danach noch ${fehlt} unter ${z.von})` : ''), aend, min: Math.round(aend.reduce((s, a) => s + a.n * (45 + pauseStandard({ uebung: a.uebung })), 0) / 60) });
      else liste.push({ id: 'm-' + m, text: `${MUSKEL_NAME[m]} ${volZahl(wert)} Sätze/Woche – unter ${z.von}.`, vorschlag: 'Mit deiner Ausstattung gibt es dafür keine passende Isolationsübung in der Bibliothek.', aend: [] });
    } else if (o.d > z.bis) { const x = rs.flatMap(ro => ro.r.uebungen.map((x, xi) => ({ ro, xi, x }))).find(y => istIsoUeb(y.x) && arr(ueb(y.x.uebung).muskeln_haupt).includes(m) && (Number(y.x.saetze) || 0) > 2);
      liste.push({ id: 'm-' + m, knopf: x ? 'übernehmen' : '', text: `${MUSKEL_NAME[m]} ${volZahl(o.d)} direkte Sätze/Woche – über ${z.bis}.`, vorschlag: x ? `−1 Satz ${ueb(x.x.uebung).name} am ${tagN(x.ro)} (mehr bringt hier kaum noch etwas, kostet aber Erholung)` : 'Keine einfache Kürzung möglich – bei Bedarf selbst einen Satz streichen.', aend: x ? [{ typ: 'satz', rid: x.ro.r.id, xi: x.xi, uebung: x.x.uebung, n: -1, tag: tagN(x.ro) }] : [] }); } });
  const fest = rs.flatMap(ro => ro.r.uebungen.filter(x => !istZeit(x) && Number(x.wdh_von) && Number(x.wdh_von) === Number(x.wdh_bis)));
  if (fest.length) { const w = Number(fest[0].wdh_bis); liste.push({ id: 'bereich', knopf: 'in Kopie ändern', text: `Fester Wert ${w} bei ${fest.length} Übungen.`, vorschlag: `Mit einem Bereich ${Math.max(1, w - 2)}–${w + 2} kann die App sauber steigern (erst Wdh., dann Gewicht).`, aend: [{ typ: 'bereich' }] }); }
  return { v, liste };
}
const planVerbessertVon = (t, p) => t.plaene.find(x => x.kopie_von === p.id && x.verbessert && !x.archiviert);
function planPruefungHtml(p) {
  const t = trDaten(); const pv = planVerbesserungen(p); const { v, liste } = pv; if (!Object.keys(v).length) return '';
  const kopie = p.verbessert ? p : planVerbessertVon(t, p); const ang = new Set(arr(kopie && kopie.verbessert_angenommen));
  const zeilen = ZIEL_MUSKELN.map(m => { const o = v[m] || { d: 0, i: 0 }; const z = volZiel(m); const wert = o.d + o.i; return { m, z, best: wert, gepl: 0, wert, luecke: arr(p.bewusst_weniger).includes(m) ? 0 : Math.max(0, z.von - wert) }; }).sort((a, b) => b.luecke - a.luecke || a.wert - b.wert);
  // 2.44.1: zugeklappt nur die 3 größten Lücken (wie die Übersicht); „Meinen Plan verbessern“ als eigene zugeklappte Karte, je Vorschlag eine Zeile
  // 2.48 A2: Block-Plan – gerechnet mit der Aufbauwoche (5 Tage, Option a); in Wiedereinstieg/Erholung statt der Lücken ein ruhiger Satz
  const weniger = pv.block && p.aktiv && typeof blWenigerWoche === 'function' && blWenigerWoche(heute(), p);
  const top = weniger ? [] : zeilen.filter(z => z.luecke > 0).slice(0, 3);
  return `<section class="karte vol-karte plan-vol"><div class="zeile" style="justify-content:space-between;align-items:baseline"><b>Wochensätze je Muskel</b><span class="leise klein">${weniger ? '' : top.length ? 'größte Lücken' : 'alles im Zielbereich'}${pv.block ? `${weniger ? '' : ' · '}Aufbauwoche, 5 Tage` : ''}</span></div>
    ${weniger ? `<p class="klein bl-weniger" style="margin:4px 0">${esc(BL_WENIGER_TEXT)}</p>` : ''}
    ${top.length ? `<ul class="vol-liste">${top.map(volZeileHtml).join('')}</ul>` : ''}
    <details class="klein"><summary>Alle ${zeilen.length} Muskeln${pv.block ? ' (Aufbauwoche, 5 Tage, Option a)' : ''}</summary><ul class="vol-liste">${zeilen.map(volZeileHtml).join('')}</ul>
      <p class="leise klein">Direkte Sätze zählen voll, mitbeteiligte halb; Ziel 10–20 je Muskel und Woche ${trQuellenHtml(['schoenfeld-2017', 'pelland-2026'])}.${pv.block ? ' Beim Trainingsblock zählt die Aufbauwoche im Standardmodus – Wiedereinstieg und Erholung haben bewusst weniger Sätze.' : ''}</p></details></section>
    ${liste.length ? `<details class="karte plan-verbessern"><summary><b>Meinen Plan verbessern</b> <span class="leise klein">${liste.length} ${pv.block ? 'Hinweis' + (liste.length === 1 ? '' : 'e') + ' zum Aufbau' : `Vorschl${liste.length === 1 ? 'ag' : 'äge'}`}</span></summary>
      <ul class="eintraege pv-zeilen">${liste.map(s => `<li><span><b>${esc(s.text)}</b> <span class="klein leise">${esc(s.vorschlag)}${s.min ? ` · ca. +${s.min} Min./Woche` : ''}</span></span><span>${ang.has(s.id) ? '<span class="chip gut">übernommen</span>' : s.knopf && s.aend.length ? `<button class="klein" data-a="tr-pv-ok" data-v="${esc(p.id)}" data-s="${esc(s.id)}">${esc(s.knopf === 'in Kopie ändern' ? s.knopf : 'übernehmen')}</button>` : ''}</span></li>`).join('')}</ul>
      <p class="leise klein">${pv.block ? 'Nur als Hinweis, ohne „übernehmen“: Eine verbesserte Kopie wäre ein normaler Plan ohne Block (Wochen, Prozente, Wechselplätze). Änderungen am Block bitte über einen neuen Plan-Code.' : p.verbessert ? 'Änderungen gehen direkt in diesen Plan (Kopie des Originals); Rückgängig ist direkt danach möglich.' : `Übernommene Vorschläge landen in einer Kopie „${esc(routineKurz(p.name))} (verbessert)“ – dieser Plan bleibt unverändert.`}${kopie && kopie !== p ? ` <a href="#/training/plan/${esc(kopie.id)}">Kopie ansehen</a>` : ''}</p></details>` : ''}`;
}
function planVerbesserungAnwenden(d, p, s) {
  const t = d.training; let ziel = p.verbessert ? p : planVerbessertVon(t, p); const neu = !ziel;
  if (!ziel) { ziel = planKopie(d, p); ziel.name = routineKurz(p.name.replace(/ – historische Vorlage$/, '')) + ' (verbessert)'; ziel.verbessert = true; }
  // Routinen der Kopie über die Position im Plan zuordnen (Fallback: gleicher Name)
  const rKopie = rid => { if (ziel === p) return t.routinen.find(r => r.id === rid); const i = p.einheiten.findIndex(pe => pe.routine === rid); const orig = t.routinen.find(r => r.id === rid);
    const pe = ziel.einheiten[i]; const r = pe && t.routinen.find(x => x.id === pe.routine); return r && orig && r.name === orig.name ? r : ziel.einheiten.map(x => t.routinen.find(y => y.id === x.routine)).find(y => y && orig && y.name === orig.name); };
  s.aend.forEach(a => {
    if (a.typ === 'bereich') { ziel.einheiten.forEach(pe => { const r = t.routinen.find(x => x.id === pe.routine); if (r) r.uebungen.forEach(x => { if (!istZeit(x) && Number(x.wdh_von) && Number(x.wdh_von) === Number(x.wdh_bis)) { const w = Number(x.wdh_bis); x.wdh_von = Math.max(1, w - 2); x.wdh_bis = w + 2; } }); }); return; }
    const r = rKopie(a.rid); if (!r) return;
    if (a.typ === 'satz') { const x = r.uebungen[a.xi] && r.uebungen[a.xi].uebung === a.uebung ? r.uebungen[a.xi] : r.uebungen.find(y => y.uebung === a.uebung); if (x) { x.saetze = Math.max(1, (Number(x.saetze) || 0) + a.n); delete x.saetze_offen; } }
    if (a.typ === 'neu') r.uebungen.push(Object.assign(neuerEintrag(a.uebung), { aufwaerm: 0, saetze: a.n, wdh_von: 10, wdh_bis: 15, pause_s: pauseStandard({ uebung: a.uebung }), ziel_rir: '1–2' })); });
  ziel.verbessert_angenommen = [...new Set([...arr(ziel.verbessert_angenommen), s.id])];
  return { ziel, neu };
}
document.addEventListener('click', ev => {
  const b = ev.target.closest('[data-a="tr-pv-ok"]'); if (!b) return; const p = trDaten().plaene.find(x => x.id === b.dataset.v); if (!p) return;
  const s = planVerbesserungen(p).liste.find(x => x.id === b.dataset.s); if (!s || !s.aend.length) return; let erg = null;
  aendere(p.verbessert ? 'Plan geändert – Rückgängig möglich' : `In „${routineKurz(p.name)} (verbessert)“ übernommen – Original unverändert`, d => { const p2 = d.training.plaene.find(x => x.id === p.id); erg = planVerbesserungAnwenden(d, p2, s); });
});

/* ---------- Planvorschläge ausgleichen (aus planVorschlag aufgerufen) ----------
   Nach den Zeit- und Schwerpunktregeln: jeder Zielmuskel möglichst im Zielbereich (Einsteiger ab 6, sonst ab 10 direkten Sätzen, Schwerpunkt +4),
   an ≥ 2 Tagen, höchstens ca. 9 direkte Sätze je Einheit und Muskel, ohne die Zeitvorgabe zu sprengen. Was nicht passt, wird ehrlich als Hinweis genannt. */
function planAusgleichen(einheiten, o) {
  const ein = o.erfahrung === 'einsteiger'; const prio = arr(o.prio); const untergrenze = ein ? 6 : 8; const hinweise = [];
  const zielVon = m => (ein ? 6 : 10) + (prio.some(g => GRUPPE_MUSKELN(g).includes(m)) ? 4 : 0); const obergrenze = ein ? 12 : 20;
  const limit = o.ziel ? o.ziel + 120 : Infinity; const hat = (x, m) => arr(ueb(x.uebung).muskeln_haupt).includes(m);
  const direktIn = (e, m) => e.uebungen.reduce((s, x) => s + (hat(x, m) ? x.saetze : 0), 0);
  const zeitFrei = (e, plus) => einheitSek(e.uebungen) + plus <= limit;
  const regionOk = (e, m) => { const r = TAG_REGION[tagTyp(e.name)]; return !r || r.includes(m) || m === 'waden'; };   // Waden: kurz und erholungsarm – an jedem Tag möglich
  // Zwei Stufen: erst jeden Muskel auf die Untergrenze (8 bzw. 6), dann Richtung Ziel (10 bzw. 6, Schwerpunkt +4).
  // Platz schaffen nimmt nur Sätze von Muskeln, die danach noch über der jeweiligen Stufe liegen – so kein Hin und Her.
  // (Stufe 0 vorab bis 2 Sätze unter der Untergrenze: Reicht die Zeit nicht für alle, fehlt es dann gleichmäßig statt bei einem Muskel ganz.)
  for (const stufe of [0, 1, 2]) { const machbar = new Set(); const platz = {}; const boden = stufe === 0 ? untergrenze - 2 : untergrenze;
    const soll = m => stufe < 2 ? Math.min(boden, zielVon(m)) : zielVon(m);
    const spender = n => stufe < 2 ? boden + 1 : zielVon(n);
    const zm = y => arr(ueb(y.uebung).muskeln_haupt).filter(n => ZIEL_MUSKELN.includes(n));   // Nicht-Zielmuskeln (z. B. Unterarme, vordere Schulter) blockieren nicht
  for (let runde = 0; runde < 80; runde++) {
    const v = planVolumen(einheiten); const d = m => (v[m] || {}).d || 0;
    const knapp = ZIEL_MUSKELN.filter(m => d(m) < soll(m) && !machbar.has(m)).sort((a, b) => d(a) - d(b)); if (!knapp.length) break; const m = knapp[0]; let erledigt = false;
    // a) vorhandene Isolationsübung für den Muskel: +1 Satz
    for (const e of einheiten.filter(e => regionOk(e, m)).sort((a, b) => direktIn(a, m) - direktIn(b, m))) { const x = e.uebungen.find(y => hat(y, m) && istIsoUeb(y) && y.saetze < 4);
      if (x && direktIn(e, m) < 9 && zeitFrei(e, 45 + x.pause_s)) { x.saetze++; erledigt = true; break; } }
    // b) neue Isolationsübung an einem passenden Tag, bevorzugt dort, wo der Muskel noch nicht dran ist (Häufigkeit)
    if (!erledigt) { const orte = einheiten.filter(e => regionOk(e, m)).sort((a, b) => (direktIn(a, m) ? 1 : 0) - (direktIn(b, m) ? 1 : 0) || einheitSek(a.uebungen) - einheitSek(b.uebungen));
      for (const e of orte) { const u = isoFuer(m, o.ger, o.nein, e.uebungen.map(x => x.uebung)); if (!u) continue; const x = uebEintrag(u, 2, !e.uebungen.length, prio); x.saetze = 2; x._ausgleich = true;
        if (direktIn(e, m) < 8 && zeitFrei(e, planDauer(x))) { e.uebungen.push(x); erledigt = true; break; } } }
    // c) Platz schaffen: in einem passenden Tag einen Satz einer Übung (> 2 Sätze) abziehen, deren Muskeln danach noch über der Stufe liegen – größter Überschuss zuerst
    platz[m] = platz[m] || 0;
    if (!erledigt && platz[m] < 6 && (isoFuer(m, o.ger, o.nein) || einheiten.some(e => e.uebungen.some(y => hat(y, m) && istIsoUeb(y))))) { platz[m]++;
      const orteC = einheiten.filter(e => regionOk(e, m) && (e.uebungen.some(y => hat(y, m) && istIsoUeb(y) && y.saetze < 4 && direktIn(e, m) < 9) || (direktIn(e, m) < 8 && isoFuer(m, o.ger, o.nein, e.uebungen.map(x => x.uebung)))));
      const rest = y => Math.min(99, ...zm(y).map(n => d(n) - spender(n)));
      // erst einen Satz abziehen (Übung > 2 Sätze); sonst eine ganze kleine Übung (≤ 2 Sätze, nicht die erste) streichen, wenn ihre Muskeln danach noch über der Stufe liegen
      const kand = orteC.flatMap(e => e.uebungen.filter(y => y.saetze > 2 && !hat(y, m) && zm(y).every(n => d(n) - 1 >= spender(n)))).sort((a, b) => rest(b) - rest(a));
      const wegK = kand.length ? [] : orteC.flatMap(e => e.uebungen.length > 4 ? e.uebungen.slice(1).filter(y => y.saetze <= 2 && !hat(y, m) && zm(y).every(n => d(n) - y.saetze >= spender(n))).map(y => ({ e, y })) : []).sort((a, b) => rest(b.y) - rest(a.y));
      if (kand.length) { kand[0].saetze--; erledigt = true; } else if (wegK.length) { wegK[0].e.uebungen.splice(wegK[0].e.uebungen.indexOf(wegK[0].y), 1); erledigt = true; } }
    if (!erledigt) machbar.add(m);
  } }
  // Über der Obergrenze: Isolationssätze kürzen (nie unter 2)
  for (let runde = 0; runde < 20; runde++) { const v = planVolumen(einheiten); const hoch = ZIEL_MUSKELN.find(m => ((v[m] || {}).d || 0) > obergrenze); if (!hoch) break;
    const x = einheiten.flatMap(e => e.uebungen).find(y => istIsoUeb(y) && hat(y, hoch) && y.saetze > 2); if (!x) break; x.saetze--; }
  const v = planVolumen(einheiten); const tage = m => einheiten.filter(e => direktIn(e, m) > 0).length;
  const unter = ZIEL_MUSKELN.filter(m => ((v[m] || {}).d || 0) < untergrenze); const ueber = ZIEL_MUSKELN.filter(m => ((v[m] || {}).d || 0) > obergrenze);
  const selten = ZIEL_MUSKELN.filter(m => tage(m) === 1 && einheiten.filter(e => regionOk(e, m)).length >= 2);
  if (unter.length) hinweise.push(`Unter ${untergrenze} direkten Wochensätzen (passt nicht in Tage/Zeit oder keine passende Übung): ${unter.map(m => `${MUSKEL_NAME[m]} ${volZahl((v[m] || {}).d || 0)}`).join(', ')}. Mehr Zeit oder ein weiterer Tag würde helfen.`);
  if (ueber.length) hinweise.push(`Über ${obergrenze} direkten Wochensätzen: ${ueber.map(m => `${MUSKEL_NAME[m]} ${volZahl(v[m].d)}`).join(', ')} – darüber bringt mehr kaum Zusatznutzen.`);
  if (selten.length) hinweise.push(`Nur an einem Tag pro Woche: ${selten.map(m => MUSKEL_NAME[m]).join(', ')}.`);
  einheiten.forEach(e => e.uebungen.forEach(x => { delete x._ausgleich; }));
  return { hinweise };
}

/* ---------- Unerwünschte Übungen: Suchfeld mit Chips (Einrichtung) ----------
   Ersetzt die lange Mehrfachauswahl. Ausgewählte Übungen stehen als versteckte Felder name="unerwuenscht" im Formular. */
const unerwNorm = s => String(s || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss');
const unerwChipHtml = id => `<span class="chip unerw-chip">${esc(ueb(id).name || id)} <button type="button" class="still klein" data-unerw-weg="${esc(id)}" aria-label="${esc(ueb(id).name || id)} entfernen">✕</button><input type="hidden" name="unerwuenscht" value="${esc(id)}"></span>`;
function unerwuenschtFeldHtml(sel) {
  return `<fieldset class="unerw"><legend>Unerwünschte Übungen <span class="leise klein">(kommen nie in Vorschläge)</span></legend>
    <div class="unerw-chips">${arr(sel).map(unerwChipHtml).join('') || '<span class="leise klein unerw-leer">keine</span>'}</div>
    <input type="search" data-unerw-q placeholder="Übung suchen, z. B. Kreuzheben" autocomplete="off" style="width:100%">
    <div class="unerw-treffer"></div></fieldset>`;
}
function unerwTrefferZeigen(inp) {
  const fs = inp.closest('.unerw'); if (!fs) return; const q = unerwNorm(inp.value.trim()); const box = fs.querySelector('.unerw-treffer');
  const schon = [...fs.querySelectorAll('input[name="unerwuenscht"]')].map(i => i.value);
  const l = q.length < 2 ? [] : (K.uebungen || []).filter(u => !schon.includes(u.id) && unerwNorm(u.name).includes(q)).slice(0, 6);
  box.innerHTML = l.map(u => `<button type="button" class="klein" data-unerw-dazu="${esc(u.id)}">+ ${esc(u.name)}</button>`).join('') || (q.length >= 2 ? '<span class="leise klein">Keine Übung gefunden.</span>' : '');
}
document.addEventListener('input', ev => { if (ev.target.matches && ev.target.matches('[data-unerw-q]')) unerwTrefferZeigen(ev.target); });
document.addEventListener('click', ev => {
  const d = ev.target.closest('[data-unerw-dazu]'), w = ev.target.closest('[data-unerw-weg]'); if (!d && !w) return; ev.preventDefault();
  const fs = (d || w).closest('.unerw'); const chips = fs.querySelector('.unerw-chips');
  if (d) { const leer = chips.querySelector('.unerw-leer'); if (leer) leer.remove(); chips.insertAdjacentHTML('beforeend', unerwChipHtml(d.dataset.unerwDazu)); const q = fs.querySelector('[data-unerw-q]'); q.value = ''; unerwTrefferZeigen(q); q.focus(); }
  else { w.closest('.unerw-chip').remove(); if (!chips.children.length) chips.innerHTML = '<span class="leise klein unerw-leer">keine</span>'; }
});document.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target.matches && ev.target.matches('[data-unerw-q]')) { ev.preventDefault(); const b = ev.target.closest('.unerw').querySelector('[data-unerw-dazu]'); if (b) b.click(); } });
