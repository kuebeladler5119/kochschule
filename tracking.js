/* Fitomat-Build 202612051447 */
/* Kochschule – Tagebuch-Erweiterungen: Mahlzeiten, eigene Mahlzeiten, Bearbeiten, Produktdatenbank.
   Wird nach rezepte.js und vor app.js geladen. Alle Daten liegen nur im lokalen Profil. */

/* ---------- Schutz vor Doppelbuchungen: dieselbe Aktion innerhalb von 0,8 s nur einmal ---------- */
const BUCHUNGS_AKTIONEN = new Set(['tb-rezept', 'tb-lm', 'tb-eigen', 'tb-kopie', 'tb-mz-buchen', 'tb-slot-kopie', 'tb-wie-gestern', 'tb-auswaerts', 'bk-einplanen', 'rest-essen', 'auswahl-toggle', 'pd-auswahl', 'pd-menue', 'tr-start', 'tr-satz-add', 'einkauf-bestaetigen', 'anp-ok', 'tr-ende', 'tb-korb-add', 'tb-korb-buchen']);
let letzteAktion = { schluessel: '', zeit: 0 };
document.addEventListener('click', ev => {
  const b = ev.target.closest('[data-a]'); if (!b || !BUCHUNGS_AKTIONEN.has(b.dataset.a)) return;
  const k = b.dataset.a + '|' + (b.dataset.v || '') + '|' + (b.dataset.p || '') + '|' + (b.dataset.u || '');
  const jetzt = performance.now();   // gleichmäßige Uhr: Umstellen der Geräteuhr hebelt die Sperre nicht aus und blockiert nichts
  // Nach „Ja“ in einer Rückfrage wird derselbe Knopf erneut ausgelöst – das ist kein Doppeltippen
  if (frageFreigabe == null && letzteAktion.schluessel === k && jetzt - letzteAktion.zeit < 800) { ev.stopImmediatePropagation(); ev.preventDefault(); return; }
  letzteAktion = { schluessel: k, zeit: jetzt };
}, true);

/* ---------- Mahlzeiten ---------- */
// 2.36: Mahlzeiten je Profil – Standard 4 (Frühstück, Mittag, Abend, Snack) oder 5 (+ Vormittag, Nachmittag); Snack bleibt optional
const SLOTS_ALLE = [['fruehstueck', 'Frühstück'], ['vormittag', 'Vormittag'], ['mittag', 'Mittag'], ['nachmittag', 'Nachmittag'], ['abend', 'Abend'], ['snack', 'Snack']];
const SLOT_NAME = Object.fromEntries(SLOTS_ALLE);
function fuenfMahlzeiten() { return !!(typeof D !== 'undefined' && D && D.einstellungen && D.einstellungen.mahlzeiten === 'fuenf'); }
function slotsAktiv() { return fuenfMahlzeiten() ? SLOTS_ALLE : SLOTS_ALLE.filter(([k]) => k !== 'vormittag' && k !== 'nachmittag'); }
function slotVonZeitVier(t) { return t < 630 ? 'fruehstueck' : t < 900 ? 'mittag' : t < 1050 ? 'snack' : 'abend'; }
function slotVonZeit(z) { const [h, m] = String(z || new Date().toTimeString().slice(0, 5)).split(':').map(Number); const t = h * 60 + (m || 0);
  return fuenfMahlzeiten() ? (t < 570 ? 'fruehstueck' : t < 690 ? 'vormittag' : t < 840 ? 'mittag' : t < 1050 ? 'nachmittag' : 'abend') : slotVonZeitVier(t); }
// Einträge ohne gespeicherte Mahlzeit einmalig nach der bisherigen 4er-Regel festschreiben – so ändert ein Wechsel auf 5 Mahlzeiten nichts Vorhandenes
function slotMigration() { const ohne = arr(D.tagebuch).filter(e => !e.mahlzeit); if (!ohne.length) return;
  aendere(null, d => { d.tagebuch.forEach(e => { if (!e.mahlzeit) { const [h, m] = String(e.zeit || '12:00').split(':').map(Number); e.mahlzeit = slotVonZeitVier(h * 60 + (m || 0)); } }); }, { neuZeichnen: false }); }
let tbSlot = null;   // gewählte Mahlzeit für neue Einträge (null = nach Uhrzeit)
let tbEdit = null;   // Eintrag, der gerade bearbeitet wird
const eintragSlot = e => e.mahlzeit || slotVonZeit(e.zeit);
function neuerEintragSlot() { return tbSlot || (tbDatum && tbDatum !== heute() ? 'mittag' : slotVonZeit()); }
function slotWahlHtml() {
  const akt = neuerEintragSlot();
  return `<div class="filterleiste" role="group" aria-label="Neue Einträge zu">${slotsAktiv().map(([k, n]) => `<button class="filterchip" data-a="tb-slot" data-v="${k}" aria-pressed="${akt === k}">${n}</button>`).join('')}</div>`;
}
/* Einträge eines Tages nach Mahlzeit gruppiert */
function eintraegeHtml(ein, tag) {
  if (!ein.length) return `<div class="leer">${ico('leer')}Noch nichts eingetragen.<br><span class="klein">Einträge entstehen hier, beim „Fertig gekocht“ oder mit einer Restportion.</span></div>`;
  return SLOTS_ALLE.map(([k, n]) => {   // alle Mahlzeiten mit Einträgen zeigen – auch solche, die gerade nicht aktiv sind
    const liste = ein.filter(e => eintragSlot(e) === k); if (!liste.length) return '';
    const kcal = liste.reduce((s, e) => s + (e.naehr && e.naehr.kcal != null ? e.naehr.kcal : 0), 0); const unbek = liste.some(e => !e.naehr || e.naehr.kcal == null);
    const prot = liste.reduce((s, e) => s + (e.naehr && e.naehr.protein != null ? e.naehr.protein : 0), 0); const geplant = liste.filter(e => e.geplant).length;
    // 2.33: kompakter Kopf – Summe rechts, alle Mahlzeit-Aktionen hinter „…“
    return `<section class="mahlzeit${geplant === liste.length ? ' nur-plan' : ''}"><div class="mahlzeit-kopf"><h3>${n}</h3><span class="mk-summe">${unbek ? 'mind. ' : ''}${zahlDE(kcal)} kcal · ${zahlDE(prot)} g P${typeof bgEiweissMarke === 'function' ? bgEiweissMarke(k, prot, false) : ''}</span>${slotMenue(k, geplant, tag)}</div>
      <ul class="eintraege kompakt">${liste.map(eintragZeile).join('')}</ul></section>`;
  }).join('');
}
function mengeText(e) { return e.einheit === 'Portion' || !e.einheit ? zahlDE(e.portionen, 2) + ' P.' : zahlDE(e.gramm) + ' ' + esc(e.einheit); }
function eintragZeile(e) {
  const titel = e.rezept ? `<a href="#/rezept/${esc(e.rezept)}">${esc(e.titel)}</a>` : esc(e.titel);
  if (tbEdit === e.id) {
    const istPortion = e.einheit === 'Portion' || !e.einheit;
    return `<li class="bearbeiten"><span><b>${titel}</b></span><form class="zeile" data-tb-edit="${esc(e.id)}" style="grid-column:1/-1">
      <label class="feld"><span>${istPortion ? 'Portionen' : 'Menge (' + esc(e.einheit) + ')'}</span><input name="menge" type="number" inputmode="decimal" min="0.05" step="any" value="${esc(istPortion ? e.portionen : e.gramm)}" style="width:6em"></label>
      <label class="feld"><span>Mahlzeit</span><select name="slot">${SLOTS_ALLE.filter(([k]) => slotsAktiv().some(x => x[0] === k) || eintragSlot(e) === k).map(([k, n]) => `<option value="${k}" ${eintragSlot(e) === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <label class="feld"><span>Uhrzeit</span><input name="zeit" type="time" value="${esc(e.zeit || '')}"></label>
      <label class="feld"><span>Tag</span><input name="datum" type="date" value="${esc(e.datum)}" max="${plusTage(heute(), PLAN_TAGE)}"></label>
      <span class="knopfreihe"><button class="haupt klein" type="submit">Speichern</button><button class="still klein" type="button" data-a="tb-edit-ab">Abbrechen</button></span></form>
      ${e.titel_lang ? `<p class="leise klein" style="grid-column:1/-1;margin:0">Produkt: ${esc(e.titel_lang)}</p>` : ''}
      <p class="leise klein" style="grid-column:1/-1;margin:0">Nährwerte werden aus den beim Buchen gespeicherten Werten umgerechnet – spätere Rezept- oder Produktänderungen wirken nicht zurück.</p></li>`;
  }
  // 2.33 kompakt: Name, „Menge · Protein“, kcal rechts; „✓“ nur bei Geplantem; alles andere hinter „…“. Hinweise als ein ruhiges Wort.
  // 2.37 A9: im Nico-Modus keine Fachbegriffe – nur sagen, was fehlt (oder nichts, wenn nur Nebenwerte fehlen)
  if (typeof nicoAn === 'function' && nicoAn()) { const fehl = ['kcal', 'protein', 'kh', 'fett'].filter(k => !e.naehr || e.naehr[k] == null); const hw = fehl.length ? `ohne ${fehl.map(k => ({ kcal: 'kcal', protein: 'Protein', kh: 'KH', fett: 'Fett' })[k]).join('/')}` : '';
    return `<li class="ez${e.geplant ? ' geplant' : ''}"><span class="ez-text"><b class="ez-name"${e.titel_lang ? ` title="${esc(e.titel_lang)}"` : ''}>${titel}</b><span class="ez-unter">${esc(e.portion_name || mengeText(e))} · ${e.naehr && e.naehr.protein != null ? zahlDE(e.naehr.protein, 1) + ' g P' : '? g P'}${e.geplant ? ' · <span class="ez-plan">geplant</span>' : ''}${hw ? ` · <span class="ez-warn">${hw}</span>` : ''}</span></span>
    <span class="ez-kcal">${e.naehr && e.naehr.kcal != null ? zahlDE(e.naehr.kcal) : '?'}<small> kcal</small></span>
    ${e.geplant && e.datum <= heute() ? `<button class="ez-ok" data-a="tb-gegessen" data-v="${esc(e.id)}" aria-label="${esc(kurztitel(e.titel || ''))} als gegessen bestätigen">${ico('haken')}</button>` : ''}${eintragMenue(e)}</li>`; }
  const hinweis = e.schaetzung ? 'Schätzung' : e.status === 'unvollstaendig' ? 'Werte unvollständig' : e.produkt_pruefstatus === 'ungeprueft' ? 'Produktwerte ungeprüft' : e.produkt_pruefstatus === 'etikett-fehlt' ? 'Etikett fehlt – allgemeiner Wert' : /^katalog-(wahrscheinlich|naeherung)$/.test(e.produkt_pruefstatus || '') ? 'Variante nicht bestätigt' : '';
  const p = e.naehr && e.naehr.protein != null ? zahlDE(e.naehr.protein, 1) + ' g P' : '? g P';
  return `<li class="ez${e.geplant ? ' geplant' : ''}"><span class="ez-text"><b class="ez-name">${titel}</b><span class="ez-unter">${mengeText(e)} · ${p}${e.geplant ? ' · <span class="ez-plan">geplant</span>' : ''}${e.quelle === 'restportion' ? ' · Restportion' : ''}${hinweis ? ` · <span class="ez-warn">${hinweis}</span>` : ''}</span></span>
    <span class="ez-kcal">${e.naehr && e.naehr.kcal != null ? zahlDE(e.naehr.kcal) : '?'}<small> kcal</small></span>
    ${e.geplant && e.datum <= heute() ? `<button class="ez-ok" data-a="tb-gegessen" data-v="${esc(e.id)}" aria-label="${esc(kurztitel(e.titel || ''))} als gegessen bestätigen">${ico('haken')}</button>` : ''}${eintragMenue(e)}</li>`;
}
/* Schnellwahl: eigene Mahlzeiten und zuletzt gebuchte Einträge */
function schnellwahlHtml() {
  const mz = D.mahlzeiten || [];
  return mz.length ? `<h4>Eigene Mahlzeiten</h4><div class="schnellwahl">${mz.map(m => `<button class="klein" data-a="tb-mz-buchen" data-v="${esc(m.id)}">${esc(m.name)} · ${m.eintraege.length} Teile</button>`).join('')}</div>` : '';
}
/* 2.41 (C4): oben an der Suche – „Wie gestern“ (ganze Mahlzeit des gewählten Slots vom Vortag), „Zuletzt“ und „Häufig“ (je bis 6, ohne Doppelte).
   Ein Tipp kopiert den Eintrag mit seinen gespeicherten Werten; nur sichtbar, solange nicht gesucht wird. */
function schnellStartHtml(tag) {
  if (String(tbSuche || '').trim()) return '';
  const slot = neuerEintragSlot(); const gestern = D.tagebuch.filter(e => e.datum === plusTage(tag, -1) && !e.geplant && eintragSlot(e) === slot);
  const kcalG = gestern.reduce((s, e) => s + (Number(e.naehr && e.naehr.kcal) || 0), 0);
  const schon = D.tagebuch.some(e => e.datum === tag && eintragSlot(e) === slot);
  const schl = e => (e.rezept || e.zutat || e.produkt || e.lebensmittel || e.titel) + '|' + (e.portionen || e.gramm);
  const gegessen = D.tagebuch.filter(e => !e.geplant);
  const gesehen = new Set(); const letzte = [];
  [...gegessen].sort((a, b) => (b.datum + (b.zeit || '')).localeCompare(a.datum + (a.zeit || ''))).forEach(e => { const k = schl(e); if (!gesehen.has(k) && letzte.length < 6) { gesehen.add(k); letzte.push(e); } });
  const haeufig = Object.values(gegessen.reduce((acc, e) => { const k = schl(e); acc[k] = acc[k] || { e, n: 0 }; acc[k].n++; return acc; }, {})).filter(x => x.n >= 2 && !gesehen.has(schl(x.e))).sort((a, b) => b.n - a.n).slice(0, 6);
  const knopf = (e, n) => `<button class="klein" data-a="tb-kopie" data-v="${esc(e.id)}">${esc(kurztitel(e.titel))} · ${esc(e.einheit === 'Portion' ? zahlDE(e.portionen, 1) + ' P.' : mengeText(e))}${n ? ` <span class="leise">${n}×</span>` : ''}</button>`;
  const wg = gestern.length ? `<div class="wie-gestern"><button class="klein" data-a="tb-wie-gestern" data-v="${slot}" title="${esc(gestern.map(e => kurztitel(e.titel || '')).join(', '))}">↺ Wie gestern: ${esc(SLOT_NAME[slot])} · ${gestern.length} ${gestern.length === 1 ? 'Teil' : 'Teile'} · ${zahlDE(kcalG)} kcal</button>${schon ? ' <span class="leise klein">(heute schon etwas eingetragen – wird ergänzt)</span>' : ''}</div>` : '';
  if (!wg && !letzte.length) return '';
  return `<div class="schnell-start">${wg}${letzte.length ? `<h4>Zuletzt</h4><div class="schnellwahl">${letzte.map(e => knopf(e)).join('')}</div>` : ''}${haeufig.length ? `<h4>Häufig</h4><div class="schnellwahl">${haeufig.map(x => knopf(x.e, x.n)).join('')}</div>` : ''}</div>`;
}
/* 2.41 (C4): Mengen-Chips für allgemeine Lebensmittel – nur mit Grundlage: zuletzt gebucht, 100 g/ml, 1 EL = 15 ml (Definition, nur bei Flüssigem),
   Stückgewicht aus STUECK_BELEG (USDA) oder dein eigenes Stückgewicht. Becher/Scheibe gibt es nur bei Produkten mit Packungs- bzw. Portionsangabe. */
function lmMengenChips(z) {
  const fl = istFluessig(z); const opt = [];
  const letzt = [...arr(D.tagebuch)].reverse().find(e => e.zutat === z.id && Number(e.gramm) > 0);
  if (letzt) opt.push([`zuletzt ${zahlDE(letzt.gramm)} ${letzt.einheit === 'ml' ? 'ml' : 'g'}`, letzt.gramm, letzt.einheit === 'ml' ? 'ml' : 'g']);
  const sb = typeof STUECK_BELEG !== 'undefined' && STUECK_BELEG[z.id]; const eig = typeof eigenesStueck === 'function' && eigenesStueck(z.id);
  if (eig) opt.push([`1 Stück (${zahlDE(eig.g)} g, dein Wert)`, eig.g, 'g']);
  else if (sb) { const m = Math.round((sb.min + sb.max) / 2); opt.push([`1 ${sb.wort[0]} (≈ ${zahlDE(m)} g${sb.min !== sb.max ? `, ${sb.min}–${sb.max}` : ''})`, m, 'g']); }
  if (fl) opt.push(['1 EL (15 ml)', 15, 'ml']);
  opt.push([fl ? '100 ml' : '100 g', 100, fl ? 'ml' : 'g']);
  const ges = new Set(); const l = opt.filter(o => { const k = o[1] + o[2]; if (ges.has(k)) return false; ges.add(k); return true; });
  return `<span class="mengen-wahl">${l.map(([n, m, e]) => `<button type="button" class="klein still" data-a="tb-menge-setzen" data-v="${esc(z.id)}" data-m="${m}" data-e="${e}">${esc(n)}</button>`).join('')}</span>`;
}
// Kopie eines Eintrags: Restportions-Verknüpfung entfällt, damit Ändern/Löschen der Kopie keine Restportion verändert
function eintragKopie(e, datum, slot) { const n = JSON.parse(JSON.stringify(e)); delete n.geplant; delete n.gegessen_am; n.id = uid('mz'); n.datum = datum; n.zeit = new Date().toTimeString().slice(0, 5); n.mahlzeit = slot || eintragSlot(e); delete n.kochprotokoll; delete n.restportion; if (n.quelle === 'restportion') n.quelle = 'kopie'; return n; }

/* Meine Standardprodukte: angeheftete Lebensmittel/Produkte mit bevorzugter Menge – ein Tipp legt sie auf die Sammelliste, gebucht wird erst mit „Alle eintragen“ */
function standardFuer(typ, id) { return (D.standardprodukte || []).find(s => s.typ === typ && s.id === id); }
function standardKnopf(typ, id) { const s = standardFuer(typ, id); return `<button class="klein still" data-a="${s ? 'tb-standard-weg' : 'tb-standard-merken'}" data-t="${typ}" data-v="${esc(id)}" aria-label="${s ? 'Aus Standardprodukten entfernen' : 'Als Standardprodukt merken'}" title="${s ? 'Standardprodukt – entfernen' : 'Als Standardprodukt merken (mit dieser Menge)'}">${s ? '★' : '☆'}</button>`; }
function korbEintragDaten(typ, id) {
  if (typ === 'rezept') { const r = R[id]; return r ? { name: kurztitel(r.titel), einheit: 'Portion(en)' } : null; }
  if (typ === 'lm') { const z = Z[id]; return z ? { name: z.name, einheit: istFluessig(z) ? 'ml' : 'g' } : null; }
  if (typ === 'marke') { const p = PRODUKT(id); return p ? { name: markeName(p), einheit: p.bezug === '100ml' ? 'ml' : 'g' } : null; }
  const l = (D.lebensmittel || []).find(x => x.id === id); return l ? { name: l.name, einheit: l.bezug === '100ml' ? 'ml' : 'g' } : null;
}
function standardListeHtml() {
  const l = (D.standardprodukte || []).map(s => Object.assign({}, s, korbEintragDaten(s.typ, s.id) || {})).filter(s => s.name);
  if (!l.length) return '';
  return `<h4>Meine Standardprodukte</h4><div class="schnellwahl">${l.map(s => `<button class="klein" data-a="tb-standard-liste" data-t="${s.typ}" data-v="${esc(s.id)}" title="Auf die Sammelliste – Menge dort änderbar">★ ${esc(kurztitel(s.name))} · ${zahlDE(s.menge)} ${esc(s.einheit)}</button>`).join('')}</div><p class="leise klein" style="margin-top:2px">Tippen legt das Produkt mit deiner üblichen Menge auf die Sammelliste – eingetragen wird erst mit „Alle eintragen“.</p>`;
}
// Nährwerte eines Sammellisten-Postens (Vorschau, identisch zur späteren Buchung)
function korbEintragBerechnen(k) {
  if (k.typ === 'rezept' && R[k.id]) return rezeptEintrag(R[k.id], k.menge);
  if (k.typ === 'lm' && Z[k.id]) return lebensmittelEintrag(Z[k.id], k.menge, k.einheit === 'ml' ? 'ml' : 'g');
  if (k.typ === 'marke' && PRODUKT(k.id)) return markenEintrag(PRODUKT(k.id), k.menge);
  const l = (D.lebensmittel || []).find(x => x.id === k.id); return l ? eigenerEintrag(l, k.menge) : null;
}
/* Sammelliste = Mahlzeiten- und Shake-Baukasten: mehrere Lebensmittel, Produkte oder Rezepte sammeln, Summe sehen, gemeinsam eintragen */
let tbKorb = [];
const korbInfoText = e => e && e.naehr && e.naehr.kcal != null ? `${zahlDE(e.naehr.kcal)} kcal · ${zahlDE(e.naehr.protein || 0, 1)} g Protein` : '';
function korbSummeText(es) { const sum = k => es.reduce((s, e) => s + (e && e.naehr && e.naehr[k] != null ? e.naehr[k] : 0), 0); const luecke = es.some(e => !e || e.status !== 'vollstaendig');
  return `<b>Summe:</b> ${zahlDE(sum('kcal'))} kcal · ${zahlDE(sum('protein'), 1)} g Protein · ${zahlDE(sum('kh'), 1)} g KH · ${zahlDE(sum('fett'), 1)} g Fett${luecke ? ' <span class="leise">(nicht alle Werte vollständig)</span>' : ''}`; }
// 2.36 F: Mengenänderung aktualisiert nur Werte und Summe – die Liste (und das fokussierte Feld) bleibt stehen
function korbWerteAktualisieren() { const es = tbKorb.map(korbEintragBerechnen); es.forEach((e, i) => { const el = document.querySelector(`[data-korb-info="${i}"]`); if (el) el.textContent = korbInfoText(e); }); const s = $('#korb-summe'); if (s) s.innerHTML = korbSummeText(es); }
function korbHtml() {
  if (!tbKorb.length) return '';
  const es = tbKorb.map(korbEintragBerechnen);
  return `<div class="flaeche"><h4 style="margin-top:0">${tbKorbName ? `${esc(tbKorbName)} – ` : ''}Sammelliste (${tbKorb.length}) → ${SLOT_NAME[neuerEintragSlot()]}</h4>
    ${tbKorbName ? '<p class="leise klein" style="margin:0 0 4px">Nährwerte aus den einzelnen Zutaten. Mengen ändern, Unpassendes entfernen, dann eintragen oder als Vorlage merken.</p>' : ''}
    <ul class="eintraege korb-liste">${tbKorb.map((k, i) => `<li><span>${esc(k.name)}${k.grund ? ` <span class="leise klein">· ${esc(k.grund)}</span>` : ''}<br><span class="leise klein" data-korb-info="${i}">${korbInfoText(es[i])}</span></span><span class="zeile" style="gap:6px"><input type="number" min="0.05" step="any" inputmode="decimal" value="${esc(k.menge)}" data-korb="${i}" aria-label="Menge ${esc(k.name)}" style="width:5.5em"> ${esc(k.einheit)}<button class="still klein" data-a="tb-korb-weg" data-v="${i}" aria-label="${esc(k.name)} entfernen">entfernen</button></span></li>`).join('')}</ul>
    <p class="klein" style="margin:.3em 0" id="korb-summe">${korbSummeText(es)}</p>
    <p class="leise klein" style="margin:0 0 .4em">Jeder Posten wird einzeln gerechnet – z. B. Whey-Pulver und die Milch zum Anrühren getrennt. Herstellerangaben „zubereitet mit Milch“ werden nicht zusätzlich addiert.</p>
    <span class="knopfreihe"><button class="haupt klein" data-a="tb-korb-buchen">Alle eintragen (${tbKorb.length})</button><button class="klein" data-a="tb-korb-buchen" data-merken="1">Eintragen und als Mahlzeit merken</button><button class="still klein" data-a="tb-korb-leeren">Liste leeren</button></span></div>`;
}
function korbNeuZeichnen() { if (typeof zeigerAktiv !== 'undefined' && zeigerAktiv) return nachTipp(korbNeuZeichnen); const k = $('#tb-korb'); if (k) k.innerHTML = korbHtml();
  const ad = $('#tb-add'); if (ad && tbKorb.length && !ad.open) { ad.open = true; tbAddOffen = tbDatum; } }   // 2.38: Sammelliste liegt im aufklappbaren „Essen hinzufügen“

/* Tag oder Mahlzeit kopieren – erst Vorschau mit Auswahl, dann bestätigen */
let tbKopieVon = null;   // { slot: '' (ganzer Tag) | Mahlzeit }
function kopierVorschauHtml(ein) {
  if (!tbKopieVon) return '';
  const liste = ein.filter(e => !tbKopieVon.slot || eintragSlot(e) === tbKopieVon.slot); if (!liste.length) return '';
  // Vorschlag: die nächsten 7 Tage nach dem Quelltag (frühestens ab heute), höchstens bis zur Plangrenze
  const ab = tbDatum >= heute() ? plusTage(tbDatum, 1) : heute(); const grenze = plusTage(heute(), PLAN_TAGE);
  const tage = [...Array(7)].map((_, i) => plusTage(ab, i)).filter(t => t <= grenze);
  const tagLabel = t => `${t === heute() ? 'Heute' : new Date(t + 'T12:00:00').toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' })}${D.tagebuch.some(e => e.datum === t) ? ' •' : ''}`;
  return `<div class="flaeche" id="tb-kopie"><h4 style="margin-top:0">${tbKopieVon.slot ? SLOT_NAME[tbKopieVon.slot] : 'Ganzen Tag'} auf andere Tage übertragen</h4>
    <form id="tb-kopie-form"><fieldset class="tage-wahl"><legend class="klein">Zieltage</legend><div class="chips-wrap">${tage.map(t => `<label class="filterchip"><input type="checkbox" name="ziel" value="${t}"> ${esc(tagLabel(t))}</label>`).join('')}</div>
      <div class="knopfreihe" style="margin:6px 0"><button type="button" class="still klein" data-a="tb-kopie-alle">alle</button><button type="button" class="still klein" data-a="tb-kopie-werktage">nur Mo–Fr</button></div>
      <label class="feld"><span>oder anderer Tag</span><input type="date" name="ziel_frei" min="${plusTage(heute(), -60)}" max="${grenze}"></label></fieldset>
    <ul class="eintraege">${liste.map(e => `<li><label><input type="checkbox" name="e" value="${esc(e.id)}" checked> ${esc(e.titel)} · ${mengeText(e)} · ${SLOT_NAME[eintragSlot(e)]}</label><span class="kcal">${e.naehr && e.naehr.kcal != null ? zahlDE(e.naehr.kcal) + ' kcal' : '? kcal'}</span></li>`).join('')}</ul>
    <p class="leise klein" id="tb-kopie-hinweis">• = an dem Tag steht schon etwas; es bleibt erhalten, die Kopien kommen dazu. Künftige Tage werden als <b>Plan</b> eingetragen und zählen erst, wenn du sie am Tag als gegessen bestätigst.</p>
    <p class="leise klein">Kopiert werden die beim Buchen gespeicherten Werte und Mahlzeiten. Restportionen werden dabei nicht erneut abgezogen.</p>
    <span class="knopfreihe"><button class="haupt klein" type="submit">Übertragen</button><button class="still klein" type="button" data-a="tb-kopie-ab">Abbrechen</button></span></form></div>`;
}
function kopierHinweis(ziel, schon) { return schon ? `Am ${ziel === heute() ? 'heutigen Tag' : datumDE(ziel)} ${schon === 1 ? 'steht schon 1 Eintrag – er bleibt' : `stehen schon ${schon} Einträge – sie bleiben`} erhalten, die Kopien kommen dazu.` : `Am ${ziel === heute() ? 'heutigen Tag' : datumDE(ziel)} gibt es noch keine Einträge.`; }

/* ---------- Einkauf: Packungen und Preise aus eigenen Produkten (nur mit Datum, sonst nichts) ---------- */
function packungsInfo(p) {
  if (!p.zutat || !p.menge || !(p.fehlt > 0)) return null;
  const kandidaten = (D.lebensmittel || []).filter(l => l.zutat === p.zutat && l.packung > 0 && l.packung_einheit === p.einheit);
  if (!kandidaten.length) return null;
  const l = kandidaten.sort((a, b) => (b.preis_datum || '').localeCompare(a.preis_datum || ''))[0];
  const n = Math.ceil(p.fehlt / l.packung - 1e-9); const rest = Math.round((n * l.packung - p.fehlt) * 10) / 10;
  return { l, n, rest, kosten: l.preis != null ? Math.round(n * l.preis * 100) / 100 : null };
}
function packungsText(p) {
  const i = packungsInfo(p); if (!i) return '';
  const name = [i.l.marke, i.l.name].filter(Boolean).join(' ');
  return `<br><span class="klein">${i.n} × ${esc(name)} à ${fmtMenge(i.l.packung, i.l.packung_einheit)} ${esc(i.l.packung_einheit)}${i.rest > 0 ? ` · Rest ca. ${fmtMenge(i.rest, i.l.packung_einheit)} ${esc(i.l.packung_einheit)} für den Vorrat` : ''}${i.kosten != null ? ` · ca. ${i.kosten.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} € (Preis vom ${esc(datumDE(i.l.preis_datum))}${i.l.haendler ? ', ' + esc(i.l.haendler) : ''})` : ''}</span>`;
}
function einkaufKostenHtml(liste) {
  const mit = liste.map(packungsInfo).filter(i => i && i.kosten != null);
  if (!mit.length) return '<p class="leise klein">Preise: keine hinterlegt. In deinen <a href="#/produkte">Produkten</a> kannst du Packungsgröße und Preis (mit Datum) eintragen – dann rechnet der Einkauf Packungen und ungefähre Kosten.</p>';
  const summe = mit.reduce((s, i) => s + i.kosten, 0);
  return `<p class="klein">Ungefähre Kosten für ${mit.length} von ${liste.length} Posten: <b>${summe.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €</b> – aus deinen gespeicherten Preisen (mit Datum), ganze Packungen. Für die übrigen Posten ist kein Preis hinterlegt.</p>`;
}

/* ---------- Einkauf aus dem Essensplan (2.30): geplante Tagebuch-Einträge der nächsten Tage → Mengen, Packungen, Kosten ----------
   Nur geplante (noch nicht bestätigte) Einträge ab heute. Rezepte werden in Zutaten zerlegt, Restportionen und freie Einträge brauchen keinen Einkauf.
   Vorrat wird abgezogen, wo Zutat und Einheit passen. Preise: eigenes Produkt (Packung + Preis) vor Preisbestand; unbekannte Preise zählen nie als 0. */
let ekPlanTage = 7;
const PREIS_ALT_TAGE = 60;
/* 2.48.3 (C2): Ersatz aus dem Vorrat – feste kleine Tabelle, keine freien Annahmen.
   Milch wird durch Proteinmilch, fettarme oder laktosefreie Milch gedeckt; Pflanzendrinks nur, wenn das Rezept vegan ist oder sie dort
   ausdrücklich als Ersatz stehen. Nur kleine Mengen (bis 150 ml je Rezept) in Teigen, Shakes, Bowls u. Ä. – wo die Milch den Geschmack
   trägt (Sauce, Milchreis, Pudding, Béchamel, Püree …), wird der Ersatz nur vorgeschlagen und die Milch bleibt auf der Liste. */
const VORRAT_ERSATZ = { 'zut-milch': { durch: ['zut-proteinmilch', 'zut-fettarme-milch', 'zut-laktosefreie-milch-1-5-fett', 'zut-laktosefreie-milch-3-5-fett'],
  pflanze: ['zut-haferdrink', 'zut-haferdrink-angereichert', 'zut-sojadrink', 'zut-sojadrink-angereichert'], pflanzeErlaubt: /hafer|soja|pflanzen/i, max: 150,
  geschmack: /milchreis|sütlaç|béchamel|bechamel|grieß|pudding|panna cotta|brûlée|muhallebi|mishti|gratin|püree|purée|polenta|hünkar|porridge|kakao/i } };
function vorratErsatz(liste) {
  const genutzt = {};
  liste.forEach(p => { const t = VORRAT_ERSATZ[p.zutat]; if (!t || !(p.fehlt > 0) || p.pruefen || !p.anteile) return;
    const geschmack = a => a.komponente === 'sauce' || t.geschmack.test(a.titel) || !(a.menge <= t.max);
    const vorschlag = p.anteile.some(geschmack);
    for (const zid of [...t.durch, ...t.pflanze]) { if (!(p.fehlt > 0)) break;
      const pflanze = t.pflanze.includes(zid);
      let erlaubt = p.anteile.filter(a => !geschmack(a) && (!pflanze || a.vegan || t.pflanzeErlaubt.test(a.ersatz))).reduce((s, a) => s + a.menge, 0)
        - (p.ersatz || []).reduce((s, x) => s + x.menge, 0);
      const vi = vorratIn(zid, p.einheit); if (!vi.ok) continue;
      let eigen = 0; for (const x of liste) { if (x.zutat !== zid || x === p) continue; const r = inEinheit(x.menge - x.fehlt, x.einheit, p.einheit, zid); if (!r) { eigen = Infinity; break; } eigen += r.menge; }
      const deck = Math.min(p.fehlt, erlaubt, vi.menge - eigen - (genutzt[zid] || 0)); if (!(deck > 0)) continue;
      p.fehlt = Math.max(0, p.fehlt - deck); genutzt[zid] = (genutzt[zid] || 0) + deck;
      (p.ersatz = p.ersatz || []).push({ zutat: zid, name: (Z[zid] || {}).name || zid, menge: deck }); }
    if (p.fehlt > 0 && vorschlag && !p.ersatzVorschlag) { const zid = t.durch.find(z => { const vi = vorratIn(z, p.einheit); return vi.ok && vi.menge - (genutzt[z] || 0) > 0; }); if (zid) p.ersatzVorschlag = (Z[zid] || {}).name || zid; }
  });
}
function planEinkauf(n = ekPlanTage) {
  const h = heute(); const tage = new Set([...Array(n)].map((_, i) => plusTage(h, i)));
  const posten = {}; const tageMitPlan = new Set(); let protein = 0, kcal = 0, eintraege = 0, ohneBezug = 0;
  const add = (key, basis, menge, wo) => { const p = posten[key] || (posten[key] = Object.assign({ key, menge: 0, texte: [], rezepte: [], bedarf: 'notwendig' }, basis)); p.menge += menge; if (wo && !p.rezepte.includes(wo)) p.rezepte.push(wo); return p; };
  const zutatPosten = (zid, einheit, menge, wo, extra = {}) => add('plan:z:' + zid + '|' + einheit, Object.assign({ zutat: zid, name: (Z[zid] || {}).name || zid, einheit }, extra), menge, wo);
  D.tagebuch.filter(e => e.geplant && tage.has(e.datum)).forEach(e => {
    eintraege++; tageMitPlan.add(e.datum); if (e.naehr) { protein += Number(e.naehr.protein) || 0; kcal += Number(e.naehr.kcal) || 0; }
    const wo = kurztitel(e.titel || ''); const g = Number(e.gramm) || 0; const einh = e.einheit === 'ml' ? 'ml' : 'g';
    if (e.rezept && R[e.rezept] && !e.restportion) { const r = R[e.rezept]; const f = faktor(r, Number(e.portionen) || 1);
      r.zutaten.forEach(z => { if (!z.zutat || z.menge == null || z.bedarf === 'optional') return; const p = zutatPosten(z.zutat, z.einheit, z.menge * f, kurztitel(r.titel)); if (z.bedarf === 'grundvorrat') p.grundvorrat = true; else p.notwendigFest = true;
        (p.anteile = p.anteile || []).push({ rezept: e.rezept, titel: r.titel, menge: z.menge * f, komponente: z.komponente || '', ersatz: z.ersatz || '', text: z.text || '', vegan: arr((r.meta || {}).kategorien).includes('vegan') }); }); return; }
    if (e.zutat && g) { zutatPosten(e.zutat, einh, g, wo).notwendigFest = true; return; }
    if (e.lebensmittel && g) { const l = (D.lebensmittel || []).find(x => x.id === e.lebensmittel); const lz = lmZutatFuer(l || { id: e.lebensmittel, name: e.titel });
      if (lz) { const p = zutatPosten(lz, einh, g, wo); p.notwendigFest = true; if (!p.lebensmittel) p.lebensmittel = l ? l.id : e.lebensmittel; } // 2.48.2 (B1): unbekanntes Lebensmittel darf nicht abstürzen
      else add('plan:l:' + e.lebensmittel, { lebensmittel: e.lebensmittel, name: l ? [l.name, l.marke ? '(' + l.marke + ')' : ''].filter(Boolean).join(' ') : e.titel, einheit: einh }, g, wo); return; }
    if (e.produkt && g) { const p = arr(K.produkte).find(x => x.id === e.produkt); add('plan:p:' + e.produkt, { produkt: e.produkt, zutat: p && p.zutat ? p.zutat : null, name: p ? [p.marke, p.name].filter(Boolean).join(' ') : e.titel, einheit: einh }, g, wo); return; }
    ohneBezug++;
  });
  const liste = Object.values(posten).map(p => {
    if (p.grundvorrat && !p.notwendigFest) p.bedarf = 'grundvorrat';
    p.fehlt = p.menge;
    // 2.48.3 (C1): Vorrat in die Planeinheit umrechnen (Stück ↔ g über Stückgewicht, ml ↔ g über Dichte) – „prüfen“ nur ohne Umrechnungsweg
    if (p.zutat) { const v = vorratMenge(p.zutat); p.vorrat = v; const vi = v.vorhanden && !v.unbekannt ? vorratIn(p.zutat, p.einheit) : null;
      if (vi && vi.ok) vorratVerrechnen(p, vi); else if (v.vorhanden && v.reicht) p.fehlt = 0; else if (v.vorhanden) p.pruefen = true; }
    return p;
  });
  vorratErsatz(liste);
  liste.forEach(p => {
    p.preis = planPreis(p);
    if (p.preis) { const pr = p.preis; p.packungen = p.fehlt > 0 ? Math.ceil(p.fehlt / pr.packung - 1e-9) : 0; p.kosten = p.packungen * pr.preis; p.verbraucht = p.menge / pr.packung * pr.preis; p.rest = p.packungen * pr.packung - p.fehlt; }
  });
  liste.sort((a, b) => a.name.localeCompare(b.name, 'de'));
  const mit = liste.filter(p => p.preis), ohne = liste.filter(p => !p.preis);
  const zahlen = mit.filter(p => p.fehlt > 0).reduce((s, p) => s + p.kosten, 0), verbraucht = mit.reduce((s, p) => s + p.verbraucht, 0);
  return { n, liste, mit, ohne, zahlen, verbraucht, tage: tageMitPlan.size, protein, kcal, eintraege, ohneBezug, alt: mit.filter(p => p.preis.alt).length };
}
// Preis je Posten: 1) eigenes Produkt mit Packung + Preis, 2) eigenes Produkt derselben Zutat, 3) Preisbestand (D.preise) für die Zutat
// Kandidaten: eigenes Produkt (Packung + Preis am Produkt), Preisbestand für dieses Produkt (ref), für die Zutat, Stückpreise mit Stückgewicht.
// Gerechnet wird der günstigste gültige Preis je Einheit (abgelaufene Angebote zählen nicht); Herkunft und Datum werden angezeigt.
// 2.45.1 (A3): Preise und Packungen auch mit Komma („1,19“); Zutat eines eigenen Produkts ohne Zutatenbezug aus einem Preis
// für genau dieses Produkt (ref) oder einem Preis mit derselben Bezeichnung – dann gilt der Preis der Zutat („Preis der Zutat“)
const ekZahl = v => { const n = Number(String(v == null ? '' : v).trim().replace(',', '.')); return isFinite(n) ? n : NaN; };
function lmZutatFuer(l) { if (!l) return null; if (l.zutat) return l.zutat;
  const voll = [l.marke, l.name].filter(Boolean).join(' ').trim().toLowerCase(), nur = String(l.name || '').trim().toLowerCase(); const pl = arr(D.preise).filter(q => q.zutat && Z[q.zutat]);
  const q = pl.find(x => x.ref === 'lm:' + l.id) || pl.find(x => x.name && [voll, nur].includes(String(x.name).trim().toLowerCase())) || (nur.length > 5 ? pl.find(x => x.name && String(x.name).toLowerCase().includes(nur)) : null);
  return q ? q.zutat : null; }
function planPreis(p, nurHaendler) {
  const ausLm = l => l && ekZahl(l.preis) > 0 && ekZahl(l.packung) > 0 && (l.packung_einheit || 'g') === p.einheit ? { preis: ekZahl(l.preis), packung: ekZahl(l.packung), datum: l.preis_datum || null, haendler: l.haendler || '', name: [l.marke, l.name].filter(Boolean).join(' '), angebot: false } : null;
  const ausP = (q, um) => q ? { preis: Number(q.preis), packung: Number(q.packung), datum: q.datum || null, haendler: { rewe: 'REWE', aldi: 'Aldi Süd', lidl: 'Lidl', esn: 'ESN' }[q.haendler] || q.haendler || '', markt: q.markt || '', name: q.name || '', angebot: !!q.angebot, gueltig_bis: q.gueltig_bis || null, umgerechnet: um || q.umgerechnet || '' } : null;
  const k = [], kEigen = [];
  if (p.lebensmittel) { kEigen.push(ausLm((D.lebensmittel || []).find(l => l.id === p.lebensmittel))); if (typeof preisFuerRef === 'function') kEigen.push(ausP(preisFuerRef('lm:' + p.lebensmittel, p.einheit, p.fehlt))); }
  if (p.produkt && typeof preisFuerRef === 'function') kEigen.push(ausP(preisFuerRef('prod:' + p.produkt, p.einheit, p.fehlt)));
  if (p.zutat) { (D.lebensmittel || []).filter(l => l.zutat === p.zutat && l.id !== p.lebensmittel).forEach(l => k.push(ausLm(l)));
    if (typeof preiseFuer === 'function') preiseFuer(p.zutat, p.einheit).forEach(q => k.push(ausP(q)));
    // Stückpreis (z. B. Eier 10er) für Mengen in Gramm: eigenes Stückgewicht vor belegtem Mittelwert
    if (p.einheit === 'g' && typeof preise === 'function') { const eig = typeof eigenesStueck === 'function' ? eigenesStueck(p.zutat) : null; const sb = typeof STUECK_BELEG !== 'undefined' ? STUECK_BELEG[p.zutat] : null; const sg = eig ? eig.g : sb ? sb.mittel || (sb.min + sb.max) / 2 : null;
      if (sg) preise().filter(q => q.zutat === p.zutat && q.einheit === 'stk' && preisGueltig(q).ok && preisAktuell(q) && Number(q.preis) > 0 && Number(q.packung) > 0).forEach(q => k.push(ausP(Object.assign({}, q, { packung: q.packung * sg }), `${zahlDE(q.packung)} Stück × ca. ${zahlDE(sg)} g ${eig ? '(dein Stückgewicht)' : '(Mittelwert ohne Schale, ' + sb.quelle.split(':')[0] + ')'}`))); } }
  // 2.41 (D1/D2): Mit Menge zählt der Gesamtpreis der nötigen Packungen (kleinste ausreichende Packung), sonst der Preis je Einheit.
  // Geplantes Produkt mit eigenem Preis bleibt gesetzt; ist eine andere Packung derselben Zutat günstiger, wird das als Tausch angeboten.
  const menge = p.fehlt > 0 ? p.fehlt : 0; const sortiere = typeof packSort === 'function' ? packSort(menge) : (a, b) => a.preis / a.packung - b.preis / b.packung;
  const hf = c => c && (!nurHaendler || String(c.haendler).toLowerCase() === nurHaendler);
  const eigen = kEigen.filter(hf).sort(sortiere)[0] || null; const frei = [...kEigen, ...k].filter(hf).sort(sortiere)[0] || null;
  const tauschAn = p.key && D.einkauf && D.einkauf.tausch && D.einkauf.tausch[p.key];
  const gew = eigen && !tauschAn ? eigen : frei; let x = gew ? Object.assign({}, gew) : null; if (!x) return null;
  if ((p.lebensmittel || p.produkt) && !kEigen.includes(gew)) x.vonZutat = true;
  if (eigen && frei && frei !== eigen && menge > 0) { const sp = packGesamt(eigen, menge) - packGesamt(frei, menge);
    if (tauschAn) x.getauscht = { von: eigen.name || p.name, spart: sp };
    else if (sp >= 0.2) x.tausch = { name: frei.name || frei.haendler, haendler: frei.haendler, spart: Math.round(sp * 100) / 100, packung: frei.packung, preis: frei.preis }; }
  x.tage = x.datum ? Math.max(0, -tageBis(x.datum)) : null; x.alt = x.tage == null || x.tage > PREIS_ALT_TAGE; return x;
}
const eur = x => x.toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
// 2.48.3 (C1/C2): kleine Zeile zur Umrechnung bzw. zum Ersatz aus dem Vorrat
function ekVorratText(p) {
  const u = p.umrechnung; const t = [];
  if (u && u.text) t.push(`Vorrat: ${esc(u.text)}${u.basis ? ` <span class="leise">(${esc(u.basis)})</span>` : ''}`);
  if (p.knapp) t.push(`knapp – rechnerisch fehlen ca. ${fmtMenge(p.knapp, p.einheit)} ${esc(p.einheit)}, das liegt im Rahmen des geschätzten Stückgewichts; reicht vermutlich (einmal abwiegen, dann rechnet die Liste genau)`);
  if (p.fehltStk && p.fehlt > 0) t.push(`fehlt noch ca. ${p.fehltStk} Stück (${fmtMenge(p.fehlt, p.einheit)} ${esc(p.einheit)})`);
  if (p.ersatz) t.push(`${esc(p.name)} – gedeckt durch ${esc(p.ersatz.map(x => x.name + (p.ersatz.length > 1 || p.fehlt > 0 ? ' ' + fmtMenge(x.menge, p.einheit) + ' ' + p.einheit : '')).join(' und '))} (Vorrat)`);
  if (p.ersatzVorschlag && p.fehlt > 0) t.push(`Vorschlag: ${esc(p.ersatzVorschlag)} aus dem Vorrat – hier gibt die Milch den Geschmack oder es ist eine größere Menge, deshalb bleibt sie auf der Liste`);
  return t.join('<br>');
}
// Packungsgröße kurz: 2000 g → 2 kg, 1000 ml → 1 l, 500 g → 500 g
const kurzMenge = (m, e) => (e === 'g' || e === 'ml') && m >= 1000 ? zahlDE(m / 1000, 2) + (e === 'g' ? ' kg' : ' l') : e === 'stk' ? zahlDE(m) + ' Stück' : zahlDE(m) + ' ' + e;
function planEinkaufHtml() {
  const e = planEinkauf(); const geplantIrgendwann = D.tagebuch.some(x => x.geplant && x.datum >= heute());
  const chips = `<div class="chips-wrap" role="group" aria-label="Zeitraum">${[3, 7, 14].map(t => `<button class="filterchip klein" data-a="ek-plan-tage" data-v="${t}" aria-pressed="${ekPlanTage === t}">${t === 7 ? 'nächste 7 Tage' : t + ' Tage'}</button>`).join('')}</div>`;
  if (!e.eintraege) return `<section class="karte ek ek-plan"><h2 style="margin-top:0">Einkaufsliste aus deinem Plan</h2>${chips}<p class="leise klein">${geplantIrgendwann ? `In den nächsten ${e.n} Tagen ist nichts geplant.` : 'Noch nichts geplant.'} Plane Essen unter <a href="#/planen">Planen</a> (Woche füllen oder einen Tag antippen) – dann entsteht hier die Einkaufsliste mit Kosten.</p></section>`;
  const offen = e.liste.filter(p => p.fehlt > 0 || p.pruefen); const da = e.liste.filter(p => !(p.fehlt > 0) && !p.pruefen);
  const kaufen = offen.filter(p => p.bedarf !== 'grundvorrat'), grund = offen.filter(p => p.bedarf === 'grundvorrat');
  // 2.39: eine Zeile je Artikel – „☐ Name Menge · Packung · Preis“; Details (Rest, Datum, Händler, Quelle) erst beim Antippen
  const zeile = p => { const k = D.einkauf.abgehakt[p.key]; const pr = p.preis;
    const packName = pr && pr.name && !pr.name.toLowerCase().startsWith(String(p.name).toLowerCase()) && !String(p.name).toLowerCase().includes(pr.name.toLowerCase()) ? pr.name : '';
    const kurz = [p.pruefen ? 'Menge prüfen' : '', p.fehltStk && p.fehlt > 0 ? `noch ca. ${p.fehltStk} Stück` : '', pr && p.packungen > 0 ? `${p.packungen} × ${/^[\d.,]+ Stück/.test(pr.umgerechnet || '') ? pr.umgerechnet.match(/^[\d.,]+ Stück/)[0] : kurzMenge(pr.packung, p.einheit)}` : '', pr && p.packungen > 0 ? eur(p.kosten) : pr ? 'im Vorrat' : 'kein Preis'].filter(Boolean).join(' · ');
    const det = [packName ? esc(packName) : '', (() => { const r = p.rezepte.filter(x => x.toLowerCase() !== String(p.name).toLowerCase()); return r.length ? 'für ' + esc(r.slice(0, 4).join(', ')) + (r.length > 4 ? ' …' : '') : ''; })(),
      p.vorrat && p.vorrat.vorhanden && p.fehlt < p.menge && !p.pruefen && !p.ersatz ? `${fmtMenge(p.menge - p.fehlt, p.einheit)} ${esc(p.einheit)} schon im Vorrat` : '', ekVorratText(p),
      p.pruefen ? (p.vorrat && p.vorrat.unbekannt ? 'im Vorrat, Menge unbekannt – zu Hause prüfen' : 'im Vorrat, aber ohne Umrechnung in ' + esc(p.einheit) + ' (kein Stückgewicht und keine Dichte hinterlegt) – zu Hause prüfen') : '',
      pr && p.rest > 0.5 ? `Rest ca. ${fmtMenge(p.rest, p.einheit)} ${esc(p.einheit)} für den Vorrat` : '', pr && !p.packungen ? `verbraucht ca. ${eur(p.verbraucht)}` : '',
      pr && pr.tausch ? `<button class="klein" data-a="ek-tausch" data-v="${esc(p.key)}">Tauschen: ${esc(pr.tausch.name)}${pr.tausch.haendler ? ' (' + esc(pr.tausch.haendler) + ')' : ''} – spart ${eur(pr.tausch.spart)}</button>` : '',
      pr && pr.getauscht ? `getauscht statt ${esc(pr.getauscht.von)}${pr.getauscht.spart > 0 ? ' – spart ' + eur(pr.getauscht.spart) : ''} <button class="klein still" data-a="ek-tausch-weg" data-v="${esc(p.key)}">zurück</button>` : '',
      pr ? `${pr.vonZutat ? '<span class="chip">Preis der Zutat</span> ' : ''}Preis ${pr.datum ? 'vom ' + esc(datumDE(pr.datum)) : 'ohne Datum'}${pr.markt && (!pr.haendler || pr.markt.startsWith(pr.haendler)) ? ', ' + esc(pr.markt) : (pr.haendler ? ', ' + esc(pr.haendler) : '') + (pr.markt ? ' (' + esc(pr.markt) + ')' : '')}${pr.angebot ? ` <span class="chip">Angebot${pr.gueltig_bis ? ' bis ' + esc(datumDE(pr.gueltig_bis)) : ''}</span>` : ''}${pr.alt ? ' <span class="chip warn">alt</span>' : ''}${pr.umgerechnet ? ' (' + esc(pr.umgerechnet) + ')' : ''}` : 'Kein Preis hinterlegt'].filter(Boolean);
    // Packungsgröße steht schon in der Kurzangabe – aus dem Produktnamen weglassen („Skyr Natur 500 g (ja!)“ → „Skyr Natur (ja!)“)
    const nameKurz = String(p.name).replace(/,?\s+\d[\d.,]*\s?(g|kg|ml|l)\b(,\s*\d+\s*Stück)?(,\s*tiefgekühlt)?(?=\s*\(|$)/i, '');
    return `<li class="ek-zeile${k ? ' erledigt' : ''}"><input type="checkbox" data-a="abhaken" data-v="${esc(p.key)}" ${k ? 'checked' : ''} aria-label="${esc(p.name)} abhaken"><details class="ek-det"><summary><span class="ek-n">${esc(nameKurz)}</span> <span class="ek-m">${fmtMenge(p.menge, p.einheit)} ${esc(p.einheit)}</span><span class="ek-k${pr && pr.angebot ? ' ek-angebot' : ''}"> · ${kurz}</span></summary><p class="leise klein">${det.join('<br>')}</p></details></li>`; };
  const gruppiert = l => typeof ekGruppenHtml === 'function' ? ekGruppenHtml(l, zeile, 'pl') : `<ul>${l.map(zeile).join('')}</ul>`;
  // 2.45.1: „mind.“ an der Summe nur, wenn ein zu kaufender Posten keinen Preis hat (Posten ganz aus dem Vorrat kosten an der Kasse nichts)
  const unvoll = offen.filter(p => !p.preis).length; const unvollV = e.ohne.length;
  const proTag = e.tage ? e.verbraucht / e.tage : null, pro100 = e.protein > 0 ? e.verbraucht / e.protein * 100 : null;
  const abgehakt = offen.filter(p => D.einkauf.abgehakt[p.key]).length;
  document.body.classList.remove('ek-modus');
  return `<section class="karte ek ek-plan"><h2 style="margin-top:0">Einkaufsliste aus deinem Plan</h2>${chips}
    ${kaufen.length ? `<button class="haupt ekm-start" data-a="ekm-an">${ico('korb', 'klein')} Einkaufsmodus</button>` : ''}
    ${ekKasseHtml(e)}
    <p class="leise klein">${e.eintraege} ${e.eintraege === 1 ? 'geplanter Eintrag' : 'geplante Einträge'} an ${e.tage} ${e.tage === 1 ? 'Tag' : 'Tagen'} (ab heute) · ${zahlDE(e.kcal)} kcal · ${zahlDE(e.protein)} g Protein · Vorrat abgezogen</p>
    <div class="ek-kosten">${[['Summe', e.mit.length ? e.zahlen : null, unvoll], ['pro Tag', proTag != null && e.mit.length ? proTag : null, unvollV], ['pro 100 g Protein', pro100 != null && e.mit.length ? pro100 : null, unvollV]].map(([n, w, u]) => `<div><span class="ek-k-name">${n}</span>${w != null && u ? '<span class="ek-mind">mind.</span>' : ''}<b>${w != null ? eur(w) : '?'}</b></div>`).join('')}</div>
    <div class="ek-k-fuss">${unvoll ? `<span class="klein"><b>${unvoll} von ${offen.length}</b> zu kaufenden Posten ohne Preis</span>` : `<span class="klein leise">Alle zu kaufenden Posten mit Preis${unvollV ? ` · ${unvollV} ${unvollV === 1 ? 'Vorratsposten' : 'Vorratsposten'} ohne Preis (z. B. ${esc(kurztitel(e.ohne[0].name))}) – nicht in „pro Tag“` : ''}</span>`}<details class="info-i"><summary aria-label="Erklärung zu Summe, pro Tag und pro 100 g Protein">i</summary><p class="leise klein">„Summe“ = zu bezahlen für ganze Packungen. ${unvoll ? `${unvoll === 1 ? 'Ein Posten ohne Preis fehlt' : 'Posten ohne Preis fehlen'} in den Summen (daher „mind.“). ` : ''}${e.alt ? `${e.alt} ${e.alt === 1 ? 'Preis' : 'Preise'} älter als ${PREIS_ALT_TAGE} Tage oder ohne Datum. ` : ''}„Pro Tag“ und „pro 100 g Protein“ rechnen mit dem verbrauchten Anteil (auch aus Vorrat), nicht mit ganzen Packungen. Preise trägst du bei deinen <a href="#/produkte">Produkten</a> oder unter <a href="#/preise">Preise</a> ein.${e.ohneBezug ? ` ${e.ohneBezug} ${e.ohneBezug === 1 ? 'Eintrag' : 'Einträge'} ohne Zutaten (frei/Restportion) ${e.ohneBezug === 1 ? 'braucht' : 'brauchen'} keinen Einkauf.` : ''}</p></details></div>
    ${ekSparenHtml(e, kaufen)}
    ${kaufen.length ? gruppiert(kaufen) : '<p class="leise">Alles für den Plan ist im Vorrat.</p>'}
    ${grund.length ? `<details><summary>Grundzutaten aus Rezepten (${grund.length}) – meist vorhanden</summary><ul>${grund.map(zeile).join('')}</ul></details>` : ''}
    ${da.length ? `<details><summary>Schon im Vorrat (${da.length})</summary><ul class="klein">${da.map(p => `<li>${esc(p.name)}${p.ersatz ? ' – gedeckt durch ' + esc(p.ersatz.map(x => x.name).join(' und ')) + ' (Vorrat)' : ''} · ${fmtMenge(p.menge, p.einheit)} ${esc(p.einheit)}${ekVorratText(p) ? `<br><span class="leise">${ekVorratText(p)}</span>` : ''}</li>`).join('')}</ul></details>` : ''}
    ${ekPreisAbfrage && abgehakt ? ekPreisAbfrageHtml(offen.filter(p => D.einkauf.abgehakt[p.key])) : `<div class="knopfreihe"><button class="haupt" data-a="ek-plan-gekauft" ${abgehakt ? '' : 'disabled'}>Gekauft (${abgehakt}) → in den Vorrat</button><button data-a="ek-plan-kopieren">Liste kopieren</button></div>`}</section>`;
}
/* 2.41 (D2–D4): Sparen – Tausch-Vorschläge (je Posten antippbar), Budget mit den größten Kostentreibern,
   Hinweis bei deutlich mehr Protein als Ziel (Protein ist meist der teuerste Teil) mit günstigen Energiequellen aus DEINEN Preisen. */
/* 2.45.1 (A5): Kasse vs. Verbrauch – was heute an der Kasse anfällt (ganze Packungen) und welcher Anteil davon im Plan gegessen wird */
function ekKasse(e) { const gekauft = e.mit.filter(p => p.fehlt > 0 && p.packungen > 0);
  const kasse = gekauft.reduce((s, p) => s + p.kosten, 0), gegessen = gekauft.reduce((s, p) => s + p.fehlt / p.preis.packung * p.preis.preis, 0);
  const tage = [...new Set(D.tagebuch.filter(x => x.geplant && x.datum >= heute() && x.datum <= plusTage(heute(), e.n - 1)).map(x => x.datum))].sort();
  return { kasse, gegessen, rest: Math.max(0, kasse - gegessen), bis: tage[tage.length - 1] || null, tage: tage.length }; }
const ekWt = t => ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][new Date(t + 'T12:00:00').getDay()];
function ekKasseHtml(e) { const k = ekKasse(e); if (!(k.kasse > 0)) return '';
  const ohne = e.liste.filter(p => (p.fehlt > 0 || p.pruefen) && !p.preis).length;
  return `<div class="ek-kasse"><p class="ek-kasse-z"><span>An der Kasse:</span> <b>${ohne ? 'mind. ' : 'ca. '}${eur(k.kasse)}</b></p>
    <p class="klein" style="margin:2px 0">Davon isst du bis ${k.bis ? ekWt(k.bis) : '–'}: ca. ${eur(k.gegessen)} · Rest geht in den Vorrat (ca. ${eur(k.rest)})</p>
    <p class="klein leise" style="margin:0">≈ ${eur(k.gegessen / Math.max(1, k.tage))} pro geplantem Tag (+ Vorrat wie Whey). Kasse = ganze Packungen, gegessen = Anteil laut Plan.</p></div>`; }

/* 2.45.1 (A4): Einkaufsmodus für den Laden – große Zeilen, Abgehaktes wandert nach unten „Im Wagen“, Bildschirm bleibt an,
   Hauptnavigation ausgeblendet. Jeder Haken wird sofort gespeichert (localStorage) – funktioniert offline über den Service Worker. */
const EKM_REIHE = [0, 1, 2, 3, 5, 6, 7, 8, 9, 4, 10];   // Obst & Gemüse → Brot → Kühlregal → Fleisch → Trockenware … → TK → Sonstiges/Getränke
const EKM_ERSATZ = { 'zut-erbsen-und-karotten-tiefgefroren': ['zut-spinat-tiefgefroren', 'zut-brokkoli'], 'zut-brokkoli': ['zut-erbsen-und-karotten-tiefgefroren', 'zut-spinat-tiefgefroren'], 'zut-magerquark': ['zut-skyr'], 'zut-skyr': ['zut-magerquark'],
  'zut-haehnchenbrust-roh': ['zut-putenbrust-roh', 'zut-putenbrust'], 'zut-vollkorntoastbrot': ['zut-vollkornbrot'], 'zut-nudeln': ['zut-reis'], 'zut-kartoffel': ['zut-reis', 'zut-nudeln'], 'zut-banane': ['zut-apfel'], 'zut-salatgurke': ['zut-karotte', 'zut-tomate'], 'zut-passierte-tomaten': ['zut-tomaten-gehackt-dose', 'zut-tomaten-stueckig'] };
function ekModusAn() { try { return sessionStorage.getItem('ek-modus') === '1'; } catch (e) { return false; } }
function ekModusSetzen(an) { try { if (an) sessionStorage.setItem('ek-modus', '1'); else sessionStorage.removeItem('ek-modus'); } catch (e) { /* */ } }
let ekmLock = null;
async function ekWach(an) { try { if (an && !ekmLock && 'wakeLock' in navigator && document.visibilityState === 'visible') { ekmLock = await navigator.wakeLock.request('screen'); ekmLock.addEventListener('release', () => { ekmLock = null; }); } else if (!an && ekmLock) { const l = ekmLock; ekmLock = null; await l.release(); } } catch (e) { /* nicht unterstützt – still weglassen */ } }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && ekModusAn() && location.hash.startsWith('#/einkauf')) ekWach(true); });
window.addEventListener('hashchange', () => { if (!location.hash.startsWith('#/einkauf')) { document.body.classList.remove('ek-modus'); ekWach(false); } });
const ekmBereich = p => { if (!p.zutat) return 10; if (/tiefgefroren|tiefgekuehlt|-tk\b/.test(p.zutat)) return 4; if (/passierte|-dose\b|in-tomatensauce|konserv/.test(p.zutat)) return 6; if (/toast|brot|broetchen|baguette/.test(p.zutat)) return 1; return ladenbereich(p.zutat); };
function ekmErsatz(zid) { const ab = (D.einstellungen || {}).abneigungen || {}; return arr(EKM_ERSATZ[zid]).filter(z => Z[z] && !(ab[z] >= 2)).slice(0, 2).map(z => Z[z].name); }
function ekModusHtml() {
  document.body.classList.add('ek-modus'); ekWach(true);
  const e = planEinkauf(); const offen = e.liste.filter(p => (p.fehlt > 0 || p.pruefen) && p.bedarf !== 'grundvorrat');
  const rang = p => EKM_REIHE.indexOf(ekmBereich(p)); const sort = l => l.slice().sort((a, b) => rang(a) - rang(b) || a.name.localeCompare(b.name, 'de'));
  const ab = D.einkauf.abgehakt, nd = D.einkauf.nichtda || {}; const extra = arr(D.einkauf.extra);
  const drin = sort(offen.filter(p => ab[p.key])), noch = sort(offen.filter(p => !ab[p.key]));
  const wert = p => p.preis && p.packungen > 0 ? p.kosten : 0;
  const summe = drin.reduce((s, p) => s + wert(p), 0) + extra.reduce((s, x) => s + (Number(x.preis) || 0), 0);
  const ohne = drin.some(p => !p.preis) || extra.some(x => !(Number(x.preis) > 0));
  const nameKurz = p => String(p.name).replace(/,?\s+\d[\d.,]*\s?(g|kg|ml|l)\b(,\s*\d+\s*Stück)?(,\s*tiefgekühlt)?(?=\s*\(|$)/i, '');
  const info = p => { const pr = p.preis; return [p.pruefen ? 'Menge prüfen' : '', p.fehltStk && p.fehlt > 0 ? `noch ca. ${p.fehltStk} Stück` : '', pr && p.packungen > 0 ? `${p.packungen} × ${/^[\d.,]+ Stück/.test(pr.umgerechnet || '') ? pr.umgerechnet.match(/^[\d.,]+ Stück/)[0] : kurzMenge(pr.packung, p.einheit)}` : `${fmtMenge(p.fehlt, p.einheit)} ${p.einheit}`, pr && p.packungen > 0 ? eur(p.kosten) : 'kein Preis'].filter(Boolean).join(' · '); };
  const zeile = (p, imWagen) => { const fehlt = !imWagen && nd[p.key]; const ers = fehlt && p.zutat ? ekmErsatz(p.zutat) : [];
    return `<li class="ekm-zeile${imWagen ? ' drin' : ''}${fehlt ? ' fehlt' : ''}"><button type="button" class="ekm-tipp" data-a="ekm-tipp" data-v="${esc(p.key)}" aria-pressed="${!!imWagen}"><span class="ekm-haken" aria-hidden="true">${imWagen ? '✓' : ''}</span><span class="ekm-text"><span class="ekm-n">${esc(nameKurz(p))}</span><span class="ekm-i">${esc(info(p))}</span>${fehlt ? `<span class="ekm-i ekm-nd">nicht da${ers.length ? ' – Vorschlag: ' + esc(ers.join(' oder ')) : ''}</span>` : ''}</span></button>${imWagen ? '' : `<button type="button" class="ekm-mehr still" data-a="ekm-nichtda" data-v="${esc(p.key)}" aria-label="${esc(nameKurz(p))}: ${fehlt ? 'doch da' : 'nicht da'}">${fehlt ? 'doch da' : 'nicht da'}</button>`}</li>`; };
  // 2.46 (A4b): spontane Posten mit optionaler Menge und optionalem Preis direkt am Posten – nie Pflicht
  const exZeile = x => `<li class="ekm-zeile drin extra"><span class="ekm-tipp"><span class="ekm-haken" aria-hidden="true">✓</span><span class="ekm-text"><span class="ekm-n">${esc(x.name)} <span class="ekm-spontan">spontan</span></span><span class="ekm-i ekm-ex-felder"><label><span class="sr-only">Menge ${esc(x.name)}</span><input type="text" inputmode="decimal" data-ekx-menge="${esc(x.id)}" value="${x.menge != null ? esc(zahlDE(x.menge)) : ''}" placeholder="Menge" aria-label="Menge (optional)"></label> ${esc(x.einheit || 'g')} · <label><span class="sr-only">Preis ${esc(x.name)}</span><input type="text" inputmode="decimal" data-ekx-preis="${esc(x.id)}" value="${Number(x.preis) > 0 ? esc(zahlDE(Number(x.preis), 2)) : ''}" placeholder="€ (optional)" aria-label="Preis in Euro (optional)"></label></span></span></span><button type="button" class="ekm-mehr still" data-a="ekm-extra-weg" data-v="${esc(x.id)}" aria-label="${esc(x.name)} entfernen">entfernen</button></li>`;
  const bon = D.einkauf.bon && D.einkauf.bon.datum === heute() ? D.einkauf.bon.summe : null;
  const laden = D.einkauf.laden || standardHaendler() || ''; const ladenWahl = [['rewe', 'REWE'], ['lidl', 'Lidl'], ['aldi', 'Aldi']];
  return `<div class="ekm"><div class="ekm-kopf"><div class="ekm-zahlen"><b>Im Wagen: ${drin.length + extra.length} von ${offen.length + extra.length}</b> · ${ohne ? 'mind. ' : 'ca. '}${eur(summe)}<br><span class="klein">Noch offen: ${noch.length}${noch.filter(p => nd[p.key]).length ? ` (davon ${noch.filter(p => nd[p.key]).length} nicht da)` : ''}</span></div><button type="button" class="ekm-fertig" data-a="ekm-aus">Fertig</button></div>
    <form id="ekm-dazu-form" class="ekm-dazu-form" role="search"><label class="feld ekm-q"><span class="sr-only">Spontan dazunehmen: suchen oder frei eingeben</span><input id="ekm-q" name="name" type="search" maxlength="80" placeholder="+ Dazu … (suchen oder frei eingeben)" autocomplete="off" enterkeyhint="done"></label><button type="submit" class="klein">Dazu</button><div id="ekm-treffer" class="ekm-treffer" aria-live="polite"></div></form>
    ${noch.length ? `<ul class="ekm-liste">${noch.map(p => zeile(p, false)).join('')}</ul>` : '<p class="ekm-alles">Alles im Wagen.</p>'}
    ${drin.length || extra.length ? `<h3 class="ekm-h">Im Wagen (${drin.length + extra.length})</h3><ul class="ekm-liste">${drin.map(p => zeile(p, true)).join('')}${extra.map(exZeile).join('')}</ul>` : ''}
    <div class="ekm-ende"><div class="chips-wrap ekm-laden" role="radiogroup" aria-label="Laden (optional)"><span class="klein leise">Laden:</span> ${ladenWahl.map(([k, n]) => `<button type="button" class="filterchip klein" data-a="ekm-laden" data-v="${k}" aria-pressed="${laden === k}">${n}</button>`).join('')}</div><label class="feld"><span>Bon-Summe (optional, €)</span><input id="ekm-bon" type="text" inputmode="decimal" value="${bon != null ? esc(zahlDE(bon, 2)) : ''}" placeholder="vom Kassenbon" style="width:7em"></label>${bon != null ? `<p class="klein">Bon ${eur(bon)} · geschätzt ${ohne ? 'mind. ' : ''}${eur(summe)} · Unterschied ${bon - summe >= 0 ? '+' : '−'}${eur(Math.abs(bon - summe))}</p>` : ''}
    <div class="knopfreihe"><button type="button" class="haupt" data-a="ekm-abschliessen" ${drin.length || extra.length ? '' : 'disabled'}>Einkauf abschließen → in den Vorrat</button><button type="button" data-a="ekm-aus">Fertig (später abschließen)</button></div>
    <p class="leise klein">Haken werden sofort auf diesem Gerät gespeichert – auch ohne Empfang. Beim Abschließen kannst du Kassenpreise korrigieren.</p></div></div>`;
}
document.addEventListener('click', ev => {
  const b = ev.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a, v = b.dataset.v;
  if (a === 'ekm-an') { ekModusSetzen(true); ekPreisAbfrage = false; if (!location.hash.startsWith('#/einkauf')) location.hash = '#/einkauf'; else route(); window.scrollTo(0, 0); }
  else if (a === 'ekm-aus') { ekModusSetzen(false); ekWach(false); route(); window.scrollTo(0, 0); }
  else if (a === 'ekm-tipp') { const y = window.scrollY; aendere(null, d => { if (d.einkauf.abgehakt[v]) delete d.einkauf.abgehakt[v]; else { d.einkauf.abgehakt[v] = true; if (d.einkauf.nichtda) delete d.einkauf.nichtda[v]; } }); window.scrollTo(0, y); }
  else if (a === 'ekm-nichtda') { const y = window.scrollY; aendere(null, d => { d.einkauf.nichtda = Object.assign({}, d.einkauf.nichtda || {}); if (d.einkauf.nichtda[v]) delete d.einkauf.nichtda[v]; else d.einkauf.nichtda[v] = true; }); window.scrollTo(0, y); }
  else if (a === 'ekm-extra-weg') { aendere('Entfernt – Rückgängig möglich', d => { d.einkauf.extra = arr(d.einkauf.extra).filter(x => x.id !== v); }); }
  else if (a === 'ekm-abschliessen') { ekModusSetzen(false); ekWach(false);
    if (!Object.keys(D.einkauf.abgehakt || {}).some(k => D.einkauf.abgehakt[k])) { ekPlanGekauftAnwenden(null); return; }   // 2.46: nur Spontanes im Wagen → direkt übernehmen
    ekPreisAbfrage = true; route(); const el = document.getElementById('ek-preis-form'); if (el) el.scrollIntoView({ block: 'start' }); }
});
/* 2.46 (A4b): Suche im Einkaufsmodus – eigene Produkte, Katalogprodukte, Zutaten (Titeltreffer zuerst, Bewertung wie im Tagebuch); Freitext bleibt möglich.
   Ein Tipp legt den Posten gleich „im Wagen“ und als „spontan“ an; Menge aus der Packung vorbelegt (falls bekannt), Preis nie Pflicht. */
function ekmSuche(q) {
  const roh = String(q || '').trim(); if (roh.length < 2 || typeof suchBewertung !== 'function') return []; const qn = suchNorm(roh); const out = [];
  const add = (art, id, name, aliases, zutat, menge, einheit, extra) => { const s = suchBewertung(name, aliases, qn, roh); if (s < 4) out.push({ art, id, name, zutat: zutat || null, menge: menge || null, einheit: einheit || 'g', s: s + (extra || 0) }); };
  arr(D.lebensmittel).forEach(l => { const pr = typeof preisFuerRef === 'function' ? preisFuerRef('lm:' + l.id, l.einheit === 'ml' ? 'ml' : 'g') : null; add('lm', l.id, [l.marke, l.name].filter(Boolean).join(' '), [l.name], l.zutat || (typeof lmZutatFuer === 'function' ? lmZutatFuer(l) : null), Number(l.packung) || (pr && pr.packung) || null, l.einheit === 'ml' ? 'ml' : 'g', -0.2); });
  arr(K.produkte).forEach(p => add('prod', p.id, [p.marke, p.name].filter(Boolean).join(' '), [p.name], p.zutat, Number(p.packung) || null, p.packung_einheit === 'ml' ? 'ml' : 'g', 0.1));
  K.zutaten.filter(z => z.bls && Object.keys(z.bls).length).forEach(z => { const pr = typeof preisFuer === 'function' ? preisFuer(z.id, z.fluessig ? 'ml' : 'g') : null; add('zut', z.id, z.name, z.aliases, z.id, pr ? pr.packung : null, z.fluessig ? 'ml' : 'g', 0); });
  return out.sort((a, b) => a.s - b.s || a.name.length - b.name.length).slice(0, 6);
}
let ekmTreffer = [];
function ekmTrefferHtml(q) {
  ekmTreffer = ekmSuche(q); const roh = String(q || '').trim(); if (!roh) return '';
  return `<div class="ekm-treffer-l">${ekmTreffer.map((t, i) => `<button type="button" class="ekm-t" data-a="ekm-dazu-wahl" data-v="${i}"><span>${esc(t.name)}</span>${t.menge ? `<span class="leise klein">${esc(zahlDE(t.menge))} ${esc(t.einheit)}</span>` : ''}</button>`).join('')}<button type="button" class="ekm-t still" data-a="ekm-dazu-frei"><span>„${esc(roh)}“ als freien Posten</span></button></div>`;
}
function ekmExtraNeu(o) {
  const name = String(o.name || '').trim().slice(0, 80); if (!name) return; const y = window.scrollY;
  aendere(`„${name}“ im Wagen (spontan)`, d => { d.einkauf.extra = arr(d.einkauf.extra); d.einkauf.extra.push({ id: uid('ekx'), name, zutat: o.zutat || null, ref: o.ref || null, menge: o.menge > 0 ? Math.round(o.menge) : null, einheit: o.einheit || 'g', preis: o.preis > 0 ? Math.round(o.preis * 100) / 100 : null, spontan: true, datum: heute() }); });
  window.scrollTo(0, y);
}
document.addEventListener('input', ev => { if (ev.target.id !== 'ekm-q') return; const t = document.getElementById('ekm-treffer'); if (t) t.innerHTML = ekmTrefferHtml(ev.target.value); });
document.addEventListener('click', ev => {
  const b = ev.target.closest('[data-a="ekm-dazu-wahl"],[data-a="ekm-dazu-frei"],[data-a="ekm-laden"]'); if (!b) return; const a = b.dataset.a;
  if (a === 'ekm-laden') { const v = b.dataset.v; aendere(null, d => { d.einkauf.laden = d.einkauf.laden === v ? null : v; }); return; }
  if (a === 'ekm-dazu-wahl') { const t = ekmTreffer[Number(b.dataset.v)]; if (!t) return; ekmExtraNeu({ name: t.name, zutat: t.zutat, ref: t.art === 'lm' ? 'lm:' + t.id : t.art === 'prod' ? 'prod:' + t.id : null, menge: t.menge, einheit: t.einheit }); return; }
  const q = document.getElementById('ekm-q'); ekmExtraNeu({ name: q ? q.value : '' });
});
document.addEventListener('submit', ev => { if (ev.target.id !== 'ekm-dazu-form') return; ev.preventDefault(); const f = ev.target; const name = String((f.querySelector('#ekm-q') || {}).value || '').trim(); if (!name) return;
  // Freitext: Zutat nur bei eindeutigem Namen bzw. Alias zuordnen (sonst bleibt es ein freier Posten, z. B. Süßigkeiten)
  const zid = Object.keys(Z).find(k => String(Z[k].name).toLowerCase() === name.toLowerCase() || arr(Z[k].aliases).some(x => String(x).toLowerCase() === name.toLowerCase())) || null;
  const pr = f.preis ? dezimal(f.preis.value) : 0; ekmExtraNeu({ name, zutat: zid, preis: pr }); });
document.addEventListener('change', ev => { const el = ev.target; const id = el.dataset && (el.dataset.ekxMenge || el.dataset.ekxPreis); if (!id) return; const n = dezimal(el.value); const feld = el.dataset.ekxMenge ? 'menge' : 'preis';
  aendere(null, d => { const x = arr(d.einkauf.extra).find(y => y.id === id); if (x) x[feld] = n > 0 ? (feld === 'preis' ? Math.round(n * 100) / 100 : Math.round(n)) : null; }); });
document.addEventListener('change', ev => { if (ev.target.id !== 'ekm-bon') return; const n = dezimal(ev.target.value);
  aendere(n > 0 ? `Bon-Summe ${eur(n)} gespeichert` : 'Bon-Summe entfernt', d => { if (n > 0) d.einkauf.bon = { summe: Math.round(n * 100) / 100, datum: heute() }; else delete d.einkauf.bon; }); });

/* ===================== 2.46 (B5): Einkaufsverlauf D.einkaeufe, Auswertung, Lieblinge, „Für Claude teilen“ =====================
   Alles bleibt auf diesem Gerät; geteilt wird nur auf Tippen und nur Lebensmittel, Mengen, Preise und Daten (keine Namen, keine Profil-/Gesundheitsdaten).
   Spontan gekaufte Süßigkeiten bzw. Snacks werden gezählt, aber nicht als „magst du“ gewertet. */
const EK_SUESS = /schoko|bonbon|gummi|keks|cookie|kuchen|riegel|chips|flips|eiscreme|\beis\b|praline|waffel|bueno|kinder|nougat|nutella|\bcola\b|limo|energy|süßigkeit|suessigkeit|snack/i;
const EK_HERKUNFT = { plan: 'Plan', hand: 'von Hand', spontan: 'spontan' };
function ekEinkaeufe() { return arr(D.einkaeufe).filter(x => x && /^\d{4}-\d{2}-\d{2}$/.test(String(x.datum))).slice().sort((a, b) => (b.datum + (b.zeit || '')).localeCompare(a.datum + (a.zeit || ''))); }
const ekPKey = p => p.zutat || p.ref || 'frei:' + String(p.name || '').trim().toLowerCase();
const ekPName = p => (p.zutat && Z[p.zutat] ? Z[p.zutat].name : '') || String(p.name || '?');
const ekSuess = p => EK_SUESS.test(String(p.name || '')) || !!(p.zutat && Z[p.zutat] && EK_SUESS.test(Z[p.zutat].name));
// Summe eines Einkaufs: Bon-Summe, sonst Schätzung aus den Preisen der Posten (Preis je Packung × Packungen); Posten ohne Preis werden gezählt
function ekSumme(e) {
  if (Number(e.bon) > 0) return { wert: Number(e.bon), art: 'bon', offen: 0, ca: !!e.bon_ca };   // 2.48: „ca.“-Bon (ungefähre Angabe)
  let s = 0, offen = 0; arr(e.posten).forEach(p => { const pr = Number(p.preis) || 0; if (pr > 0) s += pr * (Number(p.packungen) || 1); else offen++; });
  return { wert: Math.round(s * 100) / 100, art: 'schaetzung', offen };
}
function ekGegesseneZutaten(tage = 120) { const ab = plusTage(heute(), -tage); const z = {}; arr(D.tagebuch).forEach(e => { if (e.geplant || e.datum < ab || e.datum > heute()) return; const k = eintragZutat(e); if (k) z[k] = (z[k] || 0) + 1; }); return z; }
function ekAuswertung() {
  const l = ekEinkaeufe(); const h = {};
  // 2.48: Posten „für andere“ (z. B. Snacks für die Freundin) zählen zu den Ausgaben, nicht zu deinem Kaufverhalten bzw. „magst du“
  l.forEach(e => { const gesehen = new Set(); arr(e.posten).forEach(p => { if (p.fuer_andere) return; const k = ekPKey(p); const sp = p.herkunft === 'spontan'; if (gesehen.has(k + sp)) return; gesehen.add(k + sp);
    const x = h[k] = h[k] || { key: k, name: ekPName(p), zutat: p.zutat || null, n: 0, spontan: 0, suess: ekSuess(p) }; x.n++; if (sp) x.spontan++; }); });
  const alle = Object.values(h); const gg = ekGegesseneZutaten();
  const haeufig = alle.slice().sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, 'de')).slice(0, 10);
  const spontan = alle.filter(x => x.spontan > 0).sort((a, b) => b.spontan - a.spontan || a.name.localeCompare(b.name, 'de')).slice(0, 8);
  // „magst du“: mindestens 3× gekauft und im Tagebuch als gegessen bestätigt – Süßigkeiten/Snacks, die spontan dazukamen, werden nicht gewertet
  const magst = new Set(alle.filter(x => x.zutat && x.n >= 3 && gg[x.zutat] > 0 && !(x.suess && x.spontan > 0)).map(x => x.zutat));
  arr(D.einstellungen.gerne).forEach(z => magst.add(z));   // 2.48: „gerne gekauft“ (Profil) zählt wie „magst du“
  const wochen = {}, monate = {};
  l.forEach(e => { const s = ekSumme(e); const wk = typeof bgKW === 'function' ? bgKW(e.datum).key : e.datum.slice(0, 7);
    [[wochen, wk], [monate, e.datum.slice(0, 7)]].forEach(([o, k]) => { const x = o[k] = o[k] || { k, summe: 0, bon: 0, n: 0, geschaetzt: false, offen: 0 }; x.summe += s.wert; x.n++; if (s.art === 'bon') { x.bon++; if (s.ca) x.ca = true; } else x.geschaetzt = true; x.offen += s.offen; }); });
  const abgelaufen = arr(D.vorrat).filter(v => (v.verbrauchsdatum && v.verbrauchsdatum < heute()) || (v.mhd && v.mhd < heute())).length;
  const verworfen = arr(D.restportionen).filter(r => Number(r.verworfen) > 0).length;
  return { l, haeufig, spontan, magst, wochen: Object.values(wochen).sort((a, b) => b.k.localeCompare(a.k)).slice(0, 6), monate: Object.values(monate).sort((a, b) => b.k.localeCompare(a.k)).slice(0, 4), abgelaufen, verworfen };
}
let ekMagCache = null;
function ekMagstDu() { const sig = arr(D.einkaeufe).length + '|' + arr(D.tagebuch).length + '|' + heute() + '|' + arr(D.einstellungen.gerne).join(','); if (ekMagCache && ekMagCache.sig === sig && ekMagCache.d === D) return ekMagCache.set; let set = new Set(); try { set = ekAuswertung().magst; } catch (e) { /* */ } ekMagCache = { sig, d: D, set }; return set; }
const ekMagZutat = zid => !!zid && ekMagstDu().has(zid);
const ekMagVorlage = m => { const s = ekMagstDu(); return s.size > 0 && arr(m && m.eintraege).some(e => s.has(eintragZutat(e))); };
const EK_MAG_CHIP = ' <span class="chip ek-mag" title="mindestens 3× gekauft und gegessen">magst du</span>';

// „Für Claude teilen“: Einkaufsverlauf, die 30 häufigsten Tagebucheinträge der letzten 4 Wochen und aktuelle Preise – im Format des Profil-Imports (wieder einlesbar)
function ekFuerClaude() {
  const ab = plusTage(heute(), -27); const ess = {};
  arr(D.tagebuch).filter(e => !e.geplant && e.datum >= ab && e.datum <= heute()).forEach(e => { const z = eintragZutat(e); const k = z || e.lebensmittel || e.produkt || e.rezept || String(e.titel || '').toLowerCase(); if (!k) return;
    const x = ess[k] = ess[k] || { name: z && Z[z] ? Z[z].name : kurztitel(e.titel || ''), zutat: z || null, anzahl: 0, tage: new Set(), menge: 0, einheit: null, portionen: 0 };
    x.anzahl++; x.tage.add(e.datum); if (e.einheit === 'Portion') x.portionen += Number(e.portionen) || 1; else { x.menge += Number(e.gramm) || 0; x.einheit = x.einheit || e.einheit || 'g'; } });
  const haeufig = Object.values(ess).sort((a, b) => b.anzahl - a.anzahl || a.name.localeCompare(b.name, 'de')).slice(0, 30)
    .map(x => ({ name: x.name, zutat: x.zutat, anzahl: x.anzahl, tage: x.tage.size, menge: x.menge ? Math.round(x.menge) : null, einheit: x.menge ? x.einheit : null, portionen: x.portionen || null }));
  // 2.48: Notiz, „ca.“-Bon und je Posten „für andere“, „Vorrat“, Angebot und Notiz reisen mit (nur Lebensmittelangaben, keine Namen)
  const einkaeufe = ekEinkaeufe().map(e => Object.assign({ id: e.id, datum: e.datum, zeit: e.zeit || null, laden: e.laden || null, bon: Number(e.bon) > 0 ? Number(e.bon) : null, geschaetzt: e.geschaetzt ?? null }, e.bon_ca ? { bon_ca: true } : {}, e.notiz ? { notiz: e.notiz } : {}, {
    posten: arr(e.posten).map(p => Object.assign({ name: p.name, zutat: p.zutat || null, ref: p.ref || null, herkunft: p.herkunft || 'plan', packungen: p.packungen ?? null, packung: p.packung ?? null, menge: p.menge ?? null, einheit: p.einheit || 'g', preis: p.preis ?? null, preis_art: p.preis_art || null },
      p.fuer_andere ? { fuer_andere: true } : {}, p.vorrat ? { vorrat: true } : {}, p.angebot ? { angebot: true } : {}, p.pfand ? { pfand: p.pfand } : {}, p.notiz ? { notiz: p.notiz } : {})) }));
  const dz = x => x == null || x === '' ? '' : String(x).replace('.', ',');
  const preise_zeilen = preise().filter(p => !p.ersetzt && preisAktuell(p) && Number(p.preis) > 0 && Number(p.packung) > 0 && (p.zutat || p.ref))
    .map(p => [(Z[p.zutat] || {}).name || '', p.name || '', p.haendler || '', dz(p.preis), dz(p.packung), p.einheit || 'g', p.datum || '', p.quelle || '', p.angebot ? (p.gueltig_bis || '') : '', p.bedingung || '', dz(p.pfand), '', p.ref || ''].map(x => String(x).replace(/;/g, ',')).join('; '));
  return { art: 'kochschule-privat-import', schema: 1, zweck: 'einkaufsstand', erstellt: new Date().toISOString(), app_version: APP_VERSION,
    hinweis: 'Fitomat-Einkaufsstand: nur Lebensmittel, Mengen, Preise und Daten – ohne Namen, Profil- und Gesundheitsdaten. Wieder einlesbar als Profil-Import (ergänzt nur Einkäufe und Preise).',
    zeitraum_gegessen: { von: ab, bis: heute() }, einkaeufe, haeufig_gegessen: haeufig, preise_zeilen };
}
let ekTeilenText = null;
function ekTeilenHtml() {
  return `<section class="karte ek-teilen" aria-label="Für Claude teilen"><h2 class="karte-titel">Für Claude teilen</h2>
    <p class="klein">Teilt bzw. kopiert deinen Einkaufsverlauf, die 30 häufigsten Tagebucheinträge der letzten 4 Wochen und deine Preise als JSON – zum Einfügen in deinen Planungs-Chat. <b>Ohne Namen, ohne Profil- und Gesundheitsdaten</b> (kein Gewicht, keine Ziele, kein Training), nur Lebensmittel, Mengen, Preise und Daten.</p>
    <div class="knopfreihe"><button class="haupt klein" data-a="ek-teilen">Für Claude teilen</button><button class="klein" data-a="ek-teilen-kopieren">Nur kopieren</button></div>
    ${ekTeilenText ? `<details class="klein"${ekTeilenText ? ' open' : ''}><summary>Text anzeigen (${zahlDE(Math.max(1, Math.round(ekTeilenText.length / 1024)))} KB)</summary><textarea readonly rows="6" id="ek-teilen-text" style="width:100%">${esc(ekTeilenText)}</textarea></details>` : ''}
    <p class="leise klein">Nur auf Tippen – nichts wird automatisch gesendet. Die Datei lässt sich wieder einlesen (Daten sichern › Datei bzw. Text): ergänzt nur Einkäufe und Preise.</p></section>`;
}
function vEinkaeufe() {
  const a = ekAuswertung(); const l = a.l;
  const kopf = `<div class="seitenkopf"><h1>Einkäufe</h1><a class="knopf klein still" href="#/einkauf">${ico('zurueck', 'klein')} Einkauf</a></div>`;
  if (!l.length) return `${kopf}<p class="leer">Noch keine abgeschlossenen Einkäufe. Im Einkaufsmodus „Einkauf abschließen → in den Vorrat“ tippen – dann erscheinen sie hier mit Auswertung.</p>${ekTeilenHtml()}`;
  const kw = k => { const m = /^(\d{4})-W(\d{2})$/.exec(k); return m ? `KW ${Number(m[2])}` : k; };
  const monat = k => new Date(k + '-15T12:00:00').toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });
  const betrag = x => `${x.geschaetzt ? (x.bon ? 'ca. ' : 'geschätzt ') : x.ca ? 'ca. ' : ''}${eur(x.summe)}${x.offen ? ` <span class="leise">(+ ${x.offen} ohne Preis)</span>` : ''}`;
  const chip = (x, z) => `<li>${esc(x.name)} <b>${z}×</b>${x.zutat && a.magst.has(x.zutat) ? EK_MAG_CHIP : ''}</li>`;
  const eintrag = e => { const s = ekSumme(e); const n = arr(e.posten).length, sp = arr(e.posten).filter(p => p.herkunft === 'spontan').length;
    return `<li class="ek-verlauf-e"><details><summary><b>${esc(datumDE(e.datum))}</b>${e.zeit ? ' ' + esc(e.zeit) : ''}${e.laden ? ` · ${esc((typeof HAENDLER_KURZ !== 'undefined' && HAENDLER_KURZ[e.laden]) || e.laden)}` : ''} · ${n} Posten${sp ? ` (${sp} spontan)` : ''} · ${s.art === 'bon' ? 'Bon ' + (s.ca ? 'ca. ' : '') + eur(s.wert) : (s.offen ? 'mind. ' : 'ca. ') + eur(s.wert)}</summary>
      ${e.notiz ? `<p class="leise klein" style="margin:4px 0">${esc(e.notiz)}</p>` : ''}
      <ul class="eintraege klein">${arr(e.posten).map(p => `<li><span>${esc(p.name)} <span class="chip">${esc(EK_HERKUNFT[p.herkunft] || 'Plan')}</span>${p.fuer_andere ? ' <span class="chip">für andere</span>' : ''}${p.vorrat ? ' <span class="chip">Vorrat</span>' : ''}${p.angebot ? ' <span class="chip">Angebot</span>' : ''}${p.notiz ? `<br><span class="leise">${esc(p.notiz)}</span>` : ''}</span><span class="leise">${p.menge ? esc(zahlDE(p.menge)) + ' ' + esc(p.einheit || 'g') : ''}${Number(p.preis) > 0 ? ' · ' + eur(Number(p.preis) * (Number(p.packungen) || 1)) : ''}</span></li>`).join('')}</ul>
      ${Number(e.bon) > 0 && e.geschaetzt ? `<p class="leise klein">Bon ${eur(Number(e.bon))} · aus Preisen geschätzt ${eur(Number(e.geschaetzt))}</p>` : ''}
      <div class="knopfreihe"><button class="klein still" data-a="ek-verlauf-weg" data-v="${esc(e.id)}">Aus dem Verlauf entfernen</button></div></details></li>`; };
  return `${kopf}
  <section class="karte ek-auswertung" aria-label="Auswertung"><h2 class="karte-titel">Was du kaufst</h2>
    <p class="leise klein" style="margin-top:0">${l.length} ${l.length === 1 ? 'Einkauf' : 'Einkäufe'} seit ${esc(datumDE(l[l.length - 1].datum))}. „magst du“ = mindestens 3× gekauft und gegessen – das bevorzugen „Woche füllen“, der Baukasten und die Vorschläge.</p>
    <h3 class="klein">Am häufigsten gekauft</h3><ul class="ek-haeufig klein">${a.haeufig.map(x => chip(x, x.n)).join('')}</ul>
    ${a.spontan.length ? `<h3 class="klein">Spontan dazu</h3><ul class="ek-haeufig klein">${a.spontan.map(x => chip(x, x.spontan)).join('')}</ul><p class="leise klein">Nur gezählt, nicht bewertet.</p>` : ''}
    <h3 class="klein">Ausgaben</h3><ul class="eintraege klein">${a.wochen.map(x => `<li><span>${esc(kw(x.k))} <span class="leise">(${x.n} ${x.n === 1 ? 'Einkauf' : 'Einkäufe'})</span></span><span>${betrag(x)}</span></li>`).join('')}</ul>
    <ul class="eintraege klein">${a.monate.map(x => `<li><span>${esc(monat(x.k))}</span><span>${betrag(x)}</span></li>`).join('')}</ul>
    <p class="leise klein">Bon-Summen, wo eingetragen – sonst aus deinen Preisen geschätzt.</p>
    <h3 class="klein">Vorrat</h3><p class="klein" style="margin:0">${a.abgelaufen ? `${a.abgelaufen} ${a.abgelaufen === 1 ? 'Posten' : 'Posten'} im Vorrat über dem Datum` : 'Nichts im Vorrat über dem Datum'}${a.verworfen ? ` · ${a.verworfen} ${a.verworfen === 1 ? 'Restportion' : 'Restportionen'} verworfen` : ''}.</p></section>
  ${ekTeilenHtml()}
  <section class="karte" aria-label="Letzte Einkäufe"><h2 class="karte-titel">Letzte Einkäufe</h2><ul class="ek-verlauf">${l.slice(0, 20).map(eintrag).join('')}</ul></section>`;
}
document.addEventListener('click', async ev => { const b = ev.target.closest('[data-a="ek-teilen"],[data-a="ek-teilen-kopieren"],[data-a="ek-verlauf-weg"]'); if (!b) return;
  if (b.dataset.a === 'ek-verlauf-weg') { const v = b.dataset.v; aendere('Einkauf aus dem Verlauf entfernt – Rückgängig möglich', d => { d.einkaeufe = arr(d.einkaeufe).filter(x => x.id !== v); }); return; }
  const text = JSON.stringify(ekFuerClaude(), null, 1); ekTeilenText = text;
  if (b.dataset.a === 'ek-teilen' && navigator.share) { try { await navigator.share({ title: 'Fitomat – Einkaufsstand', text }); toast('Geteilt'); route(); return; } catch (e) { if (e && e.name === 'AbortError') { route(); return; } } }
  try { await navigator.clipboard.writeText(text); toast('Einkaufsstand kopiert – im Chat einfügen'); } catch (e) { toast('Kopieren nicht möglich – Text unten markieren und kopieren'); }
  route(); });

function guenstigeEnergie() {
  const ab = (D.einstellungen || {}).abneigungen || {}; const l = [];
  preise().filter(q => q.zutat && Z[q.zutat] && (q.einheit || 'g') === 'g' && preisGueltig(q).ok && preisAktuell(q) && Number(q.preis) > 0 && Number(q.packung) > 0 && !(ab[q.zutat] >= 2)).forEach(q => {
    const w = zutatWerte100(q.zutat); if (!w || !(w.kcal > 50)) return; const kh = (w.kh || 0) * 4 / w.kcal, fe = (w.fett || 0) * 9 / w.kcal, pr = (w.protein || 0) * 4 / w.kcal;
    const art = kh >= 0.6 && pr < 0.2 ? 'KH' : fe >= 0.7 ? 'Fett' : null; if (!art) return;
    l.push({ zutat: q.zutat, name: Z[q.zutat].name, art, je1000: q.preis / (q.packung * w.kcal / 100) * 1000 }); });
  const best = {}; l.sort((a, b) => a.je1000 - b.je1000).forEach(x => { if (!best[x.zutat]) best[x.zutat] = x; });
  const v = Object.values(best); return [...v.filter(x => x.art === 'KH').slice(0, 3), ...v.filter(x => x.art === 'Fett').slice(0, 2)];
}
function ekSparenHtml(e, kaufen) {
  const teile = [];
  const tausch = kaufen.filter(p => p.preis && p.preis.tausch && p.fehlt > 0);
  if (tausch.length) teile.push(`<p class="klein" style="margin:0 0 4px"><b>Sparen: ${tausch.length} ${tausch.length === 1 ? 'Tausch' : 'Täusche'} möglich, zusammen ${eur(tausch.reduce((s, p) => s + p.preis.tausch.spart, 0))}</b> <span class="leise">(gleiche Zutat, andere Packung bzw. Marke – laut deinen Preisen)</span></p><ul class="ek-tausch">${tausch.map(p => `<li>${esc(p.name)} → ${esc(p.preis.tausch.name)}${p.preis.tausch.haendler ? ' (' + esc(p.preis.tausch.haendler) + ')' : ''}: <b>−${eur(p.preis.tausch.spart)}</b> <button class="klein" data-a="ek-tausch" data-v="${esc(p.key)}">übernehmen</button></li>`).join('')}</ul>`);
  const b = Number((D.einkauf || {}).budget) || null; const treiber = kaufen.filter(p => p.preis && p.kosten > 0).sort((a, c) => c.kosten - a.kosten).slice(0, 3);
  teile.push(`<div class="ek-budget"><label class="feld"><span>Budget (€)</span><input id="ek-budget" type="number" min="0" step="0.5" inputmode="decimal" value="${b != null ? esc(b) : ''}" placeholder="z. B. 35" style="width:6em"></label>
    <span class="klein">${b != null && e.mit.length ? (e.zahlen <= b ? `Im Budget${e.ohne.length ? ' (soweit Preise bekannt)' : ''}: noch ${eur(b - e.zahlen)} Luft.` : `<b>${eur(e.zahlen - b)} über dem Budget.</b>`) : ''}${treiber.length ? ` Größte Posten: ${treiber.map(p => `${esc(kurztitel(p.name))} ${eur(p.kosten)}`).join(' · ')}` : ''}</span></div>`);
  const z = typeof aktuelleZiele === 'function' ? aktuelleZiele() : null;
  if (z && Number(z.protein) > 0 && e.tage && e.protein > 1.15 * Number(z.protein) * e.tage) {
    const g = guenstigeEnergie(); const ueber = Math.round((e.protein / (Number(z.protein) * e.tage) - 1) * 100);
    teile.push(`<p class="hinweis klein"><b>Protein im Plan ${ueber} % über deinem Ziel.</b> Protein ist meist der teuerste Teil – ein Teil davon ließe sich durch günstigere Kohlenhydrate oder Fett ersetzen${g.length ? `, laut deinen Preisen z. B. ${g.map(x => `${esc(x.name)} (${x.art}, ${eur(x.je1000)} je 1000 kcal)`).join(', ')}` : ''}. Nur ein Hinweis – der Plan bleibt, wie er ist.</p>`);
  }
  return `<div class="ek-sparen">${teile.join('')}</div>`;
}
document.addEventListener('change', ev => { if (ev.target.id !== 'ek-budget') return; const v = String(ev.target.value).replace(',', '.').trim(); const n = Number(v);
  aendere(v && n > 0 ? `Budget ${eur(n)} gespeichert` : 'Budget entfernt', d => { d.einkauf = d.einkauf || {}; if (v && n > 0) d.einkauf.budget = Math.round(n * 100) / 100; else delete d.einkauf.budget; }); });
document.addEventListener('click', ev => {
  const b = ev.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a, v = b.dataset.v;
  if (a === 'ek-tausch') { aendere('Getauscht – Einkaufsliste rechnet mit der günstigeren Packung', d => { d.einkauf.tausch = Object.assign({}, d.einkauf.tausch || {}, { [v]: true }); }); return; }
  if (a === 'ek-tausch-weg') { aendere('Tausch zurückgenommen', d => { if (d.einkauf.tausch) delete d.einkauf.tausch[v]; }); return; }
  if (a === 'ek-plan-tage') { ekPlanTage = Number(v) || 7; route(); }
  else if (a === 'ek-plan-kopieren') { const e = planEinkauf(); const t = e.liste.filter(p => p.fehlt > 0 || p.pruefen).map(p => `- ${p.name}: ${fmtMenge(p.fehlt, p.einheit)} ${p.einheit}${p.packungen ? ` (${p.packungen} Pack.)` : ''}`).join('\n');
    navigator.clipboard ? navigator.clipboard.writeText(`Einkaufsliste – Essensplan ${e.n} Tage\n` + t).then(() => toast('Kopiert'), () => toast('Kopieren nicht erlaubt')) : toast('Kopieren nicht unterstützt'); }
  else if (a === 'ek-plan-gekauft') { if (!planEinkauf().liste.some(p => D.einkauf.abgehakt[p.key])) return; ekPreisAbfrage = true; route(); const el = document.getElementById('ek-preis-form'); if (el) el.scrollIntoView({ block: 'start' }); return; }
  else if (a === 'ek-plan-gekauft-alt') { const posten = planEinkauf().liste.filter(p => D.einkauf.abgehakt[p.key]); if (!posten.length) return;
    const ohneZutat = posten.filter(p => !p.zutat);
    aendere(`${posten.length - ohneZutat.length} Posten in den Vorrat übernommen${ohneZutat.length ? ` · ${ohneZutat.length} ohne Zutatenbezug nur abgehakt` : ''}`, d => { posten.forEach(p => {
      if (p.zutat) d.vorrat.push({ id: uid('vor'), zutat: p.zutat, produkt: p.produkt || p.lebensmittel || undefined, menge: Math.round(p.preis && p.packungen ? p.packungen * p.preis.packung : p.fehlt), einheit: p.einheit, lagerort: typeof lagerortFuer === 'function' ? lagerortFuer(p.zutat) : undefined, mhd: null, verbrauchsdatum: null, prioritaet: 'normal', geoeffnet: false, erfasst: heute(), quelle: 'einkauf-plan' });
      delete d.einkauf.abgehakt[p.key]; }); }); }
});

/* ---------- Mehrtagesauswertung (nur vollständig markierte Tage zählen für Durchschnitte) ---------- */
let tbZeitraum = 30;
function auswertungHtml(tag) {
  const n = tbZeitraum; const bis = tag > heute() ? heute() : tag; const tage = [...Array(n)].map((_, i) => plusTage(bis, i - n + 1));
  const mitEintrag = tage.filter(t => D.tagebuch.some(e => e.datum === t && !e.geplant)); const voll = mitEintrag.filter(t => ((D.tage || {})[t] || {}).vollstaendig);
  const ziele = aktuelleZiele();
  const zeilen = MAKROS.map(([k, name, einh]) => { const werte = voll.map(t => tagWerte(t)); const unvoll = werte.some(s => s.fehlend[k]);
    const avg = werte.length ? werte.reduce((a, s) => a + s[k], 0) / werte.length : null; const z = ziele && ziele[k] != null && ziele[k] !== '' ? Number(ziele[k]) : null;
    return `<tr><td>${name}</td><td>${avg == null ? '–' : (unvoll ? 'mind. ' : '') + zahlDE(avg, einh === 'kcal' ? 0 : 1) + ' ' + einh}</td><td>${z ? zahlDE(z) + ' ' + einh : '–'}</td><td>${avg != null && z ? (avg >= z ? zahlDE(avg - z, einh === 'kcal' ? 0 : 1) + ' ' + einh + ' über dem Ziel' : zahlDE(z - avg, einh === 'kcal' ? 0 : 1) + ' ' + einh + ' unter dem Ziel') : '–'}</td></tr>`; }).join('');
  return `<div class="filterleiste" role="group" aria-label="Zeitraum">${[7, 14, 30].map(x => `<button class="filterchip" data-a="tb-zeitraum" data-v="${x}" aria-pressed="${n === x}">${x} Tage</button>`).join('')}</div>
    <p class="klein">${mitEintrag.length} von ${n} Tagen mit Einträgen, davon <b>${voll.length}</b> als vollständig markiert. Durchschnitte nur über vollständige Tage${voll.length < 3 ? ' – <b>noch zu wenige für eine aussagekräftige Auswertung</b> (mind. 3)' : ''}.</p>
    ${voll.length ? `<div class="tabelle-wrap"><table class="mikro"><thead><tr><th>Ø pro Tag</th><th>protokolliert</th><th>eingestelltes Ziel</th><th>Abstand</th></tr></thead><tbody>${zeilen}</tbody></table></div>` : ''}
    <p class="leise klein">Schätzwerte aus deinem Protokoll. Für Veränderungen des Körpergewichts zählt der Verlauf über Wochen, nicht einzelne Tage.</p>`;
}

/* ---------- Mikronährstoffe mit Referenzwerten (DGE/ÖGE) und EFSA-Höchstmengen ---------- */
function refPerson() { const p = D.einstellungen.person || {}; return p.alter >= 19 && (p.geschlecht === 'm' || p.geschlecht === 'w') && !p.besonders ? p : null; }
const einheitFaktor = (von, nach) => von === nach ? 1 : von === 'mg' && nach === 'µg' ? 1000 : von === 'µg' && nach === 'mg' ? 0.001 : null;
function refWert(k, p) {
  const r = K.referenz && K.referenz.referenz && K.referenz.referenz[k]; if (!r || !p || !K.naehrstoffe[k]) return null;
  const f = einheitFaktor(r.einheit, K.naehrstoffe[k].einheit); if (f == null) return null;
  // 2.41: Anteil der Energie (z. B. Alpha-Linolensäure 0,5 %) – gerechnet mit dem kcal-Ziel, sonst 2.300 kcal (DGE-Beispielwert für Männer, PAL 1,4)
  if (r.energie_prozent) { const zk = Number((aktuelleZiele() || {}).kcal) || 2300; const w = Math.round(zk * r.energie_prozent / 100 / 9 * f * 10) / 10; return { min: w, max: w, art: r.art, hinweis: `${r.hinweis} (${zahlDE(r.energie_prozent, 1)} % von ${zahlDE(zk)} kcal)`, mehrere: false }; }
  const passend = (r.werte || []).filter(w => w.geschlecht === p.geschlecht && p.alter >= w.alter_von && p.alter < w.alter_bis); if (!passend.length) return null;
  const werte = passend.map(w => Math.round(w.wert * f * 100) / 100);
  return { min: Math.min(...werte), max: Math.max(...werte), art: r.art, hinweis: r.hinweis, mehrere: werte.length > 1 };
}
function obergrenzeWert(k) { const o = K.referenz && K.referenz.obergrenze && K.referenz.obergrenze[k]; if (!o || !K.naehrstoffe[k]) return null; const f = einheitFaktor(o.einheit, K.naehrstoffe[k].einheit); return f == null ? null : Object.assign({}, o, { wertApp: o.wert * f }); }
function mikroTrend(tag) {
  const tage = [...Array(7)].map((_, i) => plusTage(tag > heute() ? heute() : tag, i - 6)).filter(t => ((D.tage || {})[t] || {}).vollstaendig && D.tagebuch.some(e => e.datum === t && !e.geplant));
  if (tage.length < 3) return { n: tage.length, werte: null };
  const werte = {}; Object.keys(K.naehrstoffe || {}).forEach(k => { const je = tage.map(t => tagMikro(t).erg[k]); werte[k] = { w: je.reduce((s, x) => s + x.w, 0) / tage.length, unvollstaendig: je.some(x => x.ohne || x.abdeckung < 100) }; });
  return { n: tage.length, werte };
}
function mikroHtml(tag) {
  const mk = tagMikro(tag); const p = refPerson(); const tr = mikroTrend(tag); const fmt = (w, k) => zahlDE(w, w < 10 ? 1 : 0) + ' ' + esc(K.naehrstoffe[k].einheit);
  const ARTEN = { empfehlung: 'Empfehlung', schaetzwert: 'Schätzwert', richtwert: 'Richtwert' };
  if (!mk.n) return '<p class="leise">Noch keine Einträge an diesem Tag.</p>';
  /* Datenlage des Tages in Worten: Einträge ohne Mikrodaten, Rezepte mit Teilabdeckung, Etikett vs. allgemeine Werte */
  const alleK = Object.keys(mk.erg).filter(k => k !== 'gesfs'); const tb = D.tagebuch.filter(e => e.datum === tag && !e.geplant);
  const ohneMikro = tb.filter(e => !e.mikro || !Object.values(e.mikro).some(m => m && m.w != null));
  const rezTeil = tb.filter(e => e.rezept && e.mikro && Object.values(e.mikro).some(m => m && m.w != null && (m.abdeckung ?? 100) < 100));
  const mitEtikett = tb.filter(e => e.mikro && Object.values(e.mikro).some(m => m && m.quelle === 'etikett'));
  const datenlage = `<div class="mikro-datenlage klein"><b>Datenlage heute</b> (${tb.length} ${tb.length === 1 ? 'Eintrag' : 'Einträge'}):<ul>
    <li>${tb.length - ohneMikro.length} mit Mikronährstoffwerten, ${ohneMikro.length} ganz ohne${ohneMikro.length ? ` (${esc(ohneMikro.slice(0, 4).map(e => kurztitel(e.titel || '')).join(', '))}${ohneMikro.length > 4 ? ' …' : ''} – meist Markenprodukte oder eigene Produkte ohne Angaben)` : ''}.</li>
    ${rezTeil.length ? `<li>${rezTeil.length} Gericht${rezTeil.length === 1 ? '' : 'e'} nur teilweise erfasst: Nicht für alle Zutaten gibt es Werte – angezeigt wird dann „mind.“.</li>` : ''}
    ${mitEtikett.length ? `<li>${mitEtikett.length} Markenprodukt${mitEtikett.length === 1 ? '' : 'e'} mit einzelnen Etikettwerten; alle anderen Nährstoffe dieses Produkts sind unbekannt.</li>` : ''}
    <li>Lebensmittel und Rezepte: allgemeine Werte (BLS/USDA, meist roh) – keine Garverluste eingerechnet.</li></ul></div>`;
  const zeilen = alleK.map(k => { const v = mk.erg[k];
    const r = refWert(k, p); const o = obergrenzeWert(k); const mind = v.ohne || v.abdeckung < 100;
    const anteil = r && v.mit ? Math.round(v.w / r.max * 100) : null;   // bei zwei Werten gegen den höheren – nichts schönrechnen
    const ueber = o && v.mit && o.gilt_fuer === 'gesamtzufuhr' && v.w > o.wertApp;
    const wert = v.mit ? (mind ? 'mind. ' : '') + fmt(v.w, k) : 'unbekannt';
    const lage = v.mit ? `Werte aus ${v.mit} von ${v.mit + v.ohne} Einträgen${v.ohne ? ` (ohne Wert: ${esc(v.ohneTitel.slice(0, 3).join(', '))}${v.ohneTitel.length > 3 ? ' …' : ''})` : ''}${v.minAbd < 100 ? `; in mindestens einem Gericht nur ${v.minAbd} % der Zutatenmenge mit Wert` : ''}.${v.etikett ? ` ${v.etikett}× Etikettwert, ${v.allgemein}× allgemeiner Wert.` : ''}` : 'Kein Eintrag dieses Tages liefert hierfür einen Wert – unbekannt, nicht 0.';
    return `<details class="mikro-zeile${v.mit ? '' : ' unbekannt'}"><summary><span class="mz-name">${esc(K.naehrstoffe[k].name)}${wissenKnopf(k, K.naehrstoffe[k].name)}</span><span class="mz-wert">${wert}</span><span class="mz-anteil">${anteil != null ? `<span class="spur mini" aria-hidden="true"><i style="width:${Math.min(100, anteil)}%"></i></span><span>${mind ? '≥ ' : ''}${anteil} %</span>` : '<span class="leise">–</span>'}</span>${ueber && !(typeof nicoAn === 'function' && nicoAn()) ? '<span class="chip warn mz-chip">über EFSA-Höchstmenge laut Protokoll</span>' : ''}</summary>
      <dl class="mz-details"><dt>Referenz pro Tag</dt><dd>${r ? `${r.mehrere ? zahlDE(r.min, 1) + '–' : ''}${fmt(r.max, k)} (${esc(ARTEN[r.art] || r.art)})${anteil != null ? ` – Anteil gegen den ${r.mehrere ? 'höheren ' : ''}Wert` : ''}` : (p ? 'kein Referenzwert hinterlegt' : 'Profilangaben fehlen (Alter, Geschlecht)')}</dd>
      <dt>Ø vollständige Tage</dt><dd>${tr.werte ? (tr.werte[k].unvollstaendig ? 'mind. ' : '') + fmt(tr.werte[k].w, k) + ` (${tr.n} Tage)` : `erst ab 3 vollständigen Tagen (bisher ${tr.n})`}</dd>
      <dt>Datenlage</dt><dd>${lage}</dd>${k === 'vit_d' ? `<dt>Hinweis</dt><dd class="vitd-hinweis">Vitamin D bildet der Körper bei regelmäßigem Aufenthalt im Freien zu etwa 80–90 % selbst in der Haut (Sonnenlicht). Über übliche Lebensmittel kommen bei Erwachsenen nur etwa 2–4 µg am Tag zusammen – ein niedriger Wert hier sagt deshalb wenig über deine Versorgung. Ob eine Ergänzung für dich sinnvoll ist, klärst du am besten mit deiner Hausarztpraxis. <span class="leise">Quelle: DGE, Referenzwerte Vitamin D und „Ausgewählte Fragen und Antworten zu Vitamin D“ (dge.de, abgerufen 2026-12-02).</span></dd>` : ''}${o && o.gilt_fuer !== 'gesamtzufuhr' ? `<dt>Höchstmenge</dt><dd>EFSA-Höchstmenge gilt hier nur für Nahrungsergänzung bzw. eine bestimmte Form – kein Vergleich mit dem Protokoll.</dd>` : ''}</dl></details>`;
  }).join('');
  return `<p class="leise klein"><b>Schätzung</b>, keine Messung. „mind.“ bzw. „≥“ heißt: Es fehlen Werte, die echte Zufuhr ist vermutlich höher. Unbekannt ist nicht 0. Zeile antippen für Referenz, Wochenschnitt und Datenlage.</p>
    ${p ? '' : '<p class="hinweis klein">Für passende Referenzwerte bitte Alter (ab 19) und Geschlecht im <a href="#/einrichtung/1">Profil</a> eintragen. Bei Schwangerschaft, Stillzeit oder Erkrankungen zeigt die App keine Referenzwerte.</p>'}
    ${datenlage}
    <div class="mikro-liste">${zeilen}</div>
    <p class="leise klein">${tr.werte ? `Durchschnitt über ${tr.n} als vollständig markierte Tage der letzten Woche.` : `Durchschnitt erst ab 3 als vollständig markierten Tagen (bisher ${tr.n}).`}
    Referenzwerte: DGE/ÖGE (2025) für gesunde Erwachsene nach Alter und Geschlecht – sie gelten für Bevölkerungsgruppen, der Bedarf einzelner Menschen liegt meist darunter. <b>Eine niedrige protokollierte Zufuhr ist keine Diagnose eines Mangels</b>, und die App empfiehlt keine Nahrungsergänzung. Vitamin D: Schätzwert für fehlende Eigensynthese; über Lebensmittel kommen laut DGE nur wenige µg. Zink: Wert bei mittlerer Phytatzufuhr. Eisen bei Frauen 25–64: je nach Menopause 14–16 mg. Höchstmengen (EFSA) werden nur verglichen, wo sie für die Gesamtzufuhr gelten; bei Magnesium, Folsäure und Niacin betreffen sie nur Nahrungsergänzungen, bei Vitamin A nur vorgeformtes Vitamin A.</p>`;
}

/* ---------- Produktdatenbank ---------- */
const PRODUKT_QUELLEN = [['etikett', 'Etikett (selbst abgelesen)'], ['hersteller', 'Hersteller-Website'], ['openfoodfacts', 'Open Food Facts (Community-Daten)'], ['schaetzung', 'eigene Schätzung']];
const PRODUKT_NAEHR = [['kcal', 'Energie kcal'], ['fett', 'Fett g'], ['gesfs', 'davon gesättigte Fettsäuren g'], ['kh', 'Kohlenhydrate g'], ['zucker', 'davon Zucker g'], ['ballaststoffe', 'Ballaststoffe g'], ['protein', 'Eiweiß g'], ['salz', 'Salz g']];
function gtinPruefziffer(g) {   // GS1-Prüfziffer (EAN-8/12/13/14)
  if (!/^\d{8}$|^\d{12,14}$/.test(g)) return false;
  const z = g.split('').map(Number); const pz = z.pop(); const s = z.reverse().reduce((a, d, i) => a + d * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - s % 10) % 10 === pz;
}
let produktEdit = null;
function vProdukte(id) {
  const l = D.lebensmittel || [];
  if (id === 'starter') return starterHtml();
  if (id && id.startsWith('vorlage-')) { const m = arr(D.mahlzeiten).find(x => x.id === id.slice(8)); return m ? vorlageEditorHtml(m) : '<p class="leer">Vorlage nicht gefunden.</p>'; }
  if (id === 'neu' || (id && l.some(p => p.id === id))) return produktFormular(id === 'neu' ? null : l.find(p => p.id === id));
  const mz = D.mahlzeiten || [];
  return `<div class="seitenkopf"><h1>Produkte</h1><a class="knopf haupt klein" href="#/produkte/neu">${ico('plus', 'klein')} Produkt</a></div>
  <p class="unterzeile">Deine Markenprodukte mit Etikettwerten – getrennt von den allgemeinen BLS-Werten der Zutaten. Bleibt nur in diesem Profil auf diesem Gerät.</p>
  ${l.length ? `<ul class="eintraege">${l.map(p => `<li><span><b><a href="#/produkte/${esc(p.id)}">${esc(p.name)}</a></b>${p.marke ? ' · ' + esc(p.marke) : ''}${p.variante ? ' · ' + esc(p.variante) : ''}<br><span class="leise klein">${p.gtin ? 'GTIN ' + esc(p.gtin) + ' · ' : ''}${p.naehr.kcal != null ? zahlDE(p.naehr.kcal) + ' kcal je ' + (p.bezug === '100ml' ? '100 ml' : '100 g') : 'kcal unbekannt'} · ${esc((PRODUKT_QUELLEN.find(q => q[0] === p.quelle_art) || [, p.quelle || 'Quelle offen'])[1])}${p.quelle_datum ? ' (' + esc(datumDE(p.quelle_datum)) + ')' : ''} · Version ${esc(p.version || 1)}</span></span>
    <span>${p.pruefstatus === 'bestaetigt' ? '<span class="chip gut">Etikett bestätigt</span>' : p.pruefstatus === 'etikett-fehlt' ? '<span class="chip warn">Etikett fehlt</span>' : '<span class="chip warn">ungeprüft</span>'}<br><button class="klein still" data-a="preis-dlg" data-t="eigen" data-v="${esc(p.id)}">€ Preis</button></span></li>`).join('')}</ul>`
    : `<div class="leer">${ico('leer')}Noch keine Produkte.<br><span class="klein">Lege ein Produkt mit den Werten vom Etikett an – das dauert einmal etwa eine Minute.</span></div>`}
  <h2>Eigene Mahlzeiten</h2>
  ${mz.length ? `<ul class="eintraege">${mz.map(m => `<li><span><b>${esc(m.name)}</b><br><span class="leise klein">${esc(m.eintraege.map(e => kurztitel(e.titel)).join(', '))} · ${zahlDE(m.eintraege.reduce((s, e) => s + (e.naehr && e.naehr.kcal || 0), 0))} kcal</span></span><span><a class="knopf still klein" href="#/produkte/vorlage-${esc(m.id)}">bearbeiten</a><button class="still klein" data-a="tb-mz-weg" data-v="${esc(m.id)}">löschen</button></span></li>`).join('')}</ul>` : '<p class="leise klein">Im Tagebuch bei einer Mahlzeit „als eigene Mahlzeit“ wählen – dann buchst du sie künftig mit einer Berührung.</p>'}`;
}
function produktFormular(p) {
  const v = p || Object.assign({ naehr: {}, allergene: [], bezug: '100g', pruefstatus: 'ungeprueft', quelle_art: 'etikett', quelle_datum: heute() }, produktVorbelegung || {});
  const n = (k, lab) => `<label class="feld"><span>${lab}</span><input type="number" name="n_${k}" min="0" step="any" inputmode="decimal" value="${esc(v.naehr[k] ?? '')}" style="width:6.5em"></label>`;
  const t = (k, lab, extra = '') => `<label class="feld" style="flex:1 1 160px"><span>${lab}</span><input name="${k}" value="${esc(v[k] ?? '')}" ${extra}></label>`;
  return `<p class="klein"><a class="knopf still klein" href="#/produkte">${ico('zurueck', 'klein')} Produkte</a></p>
  <h1>${p ? 'Produkt bearbeiten' : 'Neues Produkt'}</h1>
  ${p && (p.versionen || []).length ? `<p class="leise klein">Version ${esc(p.version)} · ${p.versionen.length} frühere Version(en) gespeichert. Bereits gebuchte Mahlzeiten behalten ihre damaligen Werte.</p>` : ''}
  <form id="produkt-form" data-id="${esc(p ? p.id : '')}">
    <fieldset><legend>Produkt</legend><div class="zeile">${t('name', 'Name', 'required')}${t('marke', 'Marke')}${t('variante', 'Variante / Sorte')}${t('haendler', 'Händler')}</div>
      <div class="zeile"><label class="feld"><span>Barcode (GTIN)</span><input name="gtin" value="${esc(v.gtin || '')}" inputmode="numeric" placeholder="8 oder 13 Ziffern" style="width:11em"></label>
        <label class="feld"><span>Nettofüllmenge</span><input name="packung" type="number" min="0" step="any" inputmode="decimal" value="${esc(v.packung ?? '')}" style="width:6em"></label>
        <label class="feld"><span>Einheit</span><select name="packung_einheit">${['g', 'ml', 'Stück'].map(x => `<option ${v.packung_einheit === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
        <label class="feld"><span>Abtropfgewicht g</span><input name="abtropf" type="number" min="0" step="any" inputmode="decimal" value="${esc(v.abtropf ?? '')}" style="width:6em"></label>
        <label class="feld"><span>übliche Portion</span><input name="portion" type="number" min="0" step="any" inputmode="decimal" value="${esc(v.portion ?? '')}" style="width:6em"></label></div>
      <div class="zeile"><label class="feld" style="flex:1 1 200px"><span>Entspricht der Zutat (für Einkauf und Vorrat)</span><input name="zutat_name" list="produkt-zutaten" value="${esc(v.zutat && Z[v.zutat] ? Z[v.zutat].name : '')}" placeholder="z. B. Rinderhackfleisch"></label>
        <datalist id="produkt-zutaten">${K.zutaten.map(z => `<option value="${esc(z.name)}">`).join('')}</datalist>
        <label class="feld"><span>Preis je Packung (€)</span><input name="preis" type="number" min="0" step="0.01" inputmode="decimal" value="${esc(v.preis ?? '')}" style="width:6em"></label>
        <label class="feld"><span>Preis vom</span><input name="preis_datum" type="date" value="${esc(v.preis_datum || '')}"></label>
        <label class="feld"><span>bei</span><select name="preis_haendler"><option value="">– Händler wählen –</option>${HAENDLER_WAHL.map(([k, n2]) => `<option value="${k}" ${k === standardHaendler() ? 'selected' : ''}>${n2}</option>`).join('')}</select></label>
        <label><input type="checkbox" name="preis_angebot"> Angebot</label><label class="feld"><span>gültig bis</span><input name="preis_bis" type="date"></label></div>
      <p class="leise klein">Preis bitte vom Kassenbon oder Regal – mit Datum. Die App rechnet daraus nur Packungen und ungefähre Kosten im Einkauf; Preise ändern sich.</p>
      <p class="leise klein" id="gtin-info"></p>
      <p class="klein"><button type="button" class="klein" data-a="off-suche">Bei Open Food Facts nachsehen</button> <span class="leise">Sendet nur die Barcode-Nummer an die freie Datenbank Open Food Facts. Die Werte dort pflegen Freiwillige – sie werden als <b>ungeprüft</b> übernommen; bitte mit dem Etikett vergleichen.</span></p>
      <div id="off-ergebnis" role="status" aria-live="polite"></div></fieldset>
    <fieldset><legend>Nährwerte laut Quelle</legend>
      <div class="zeile"><label class="feld"><span>Bezugsbasis</span><select name="bezug"><option value="100g" ${v.bezug !== '100ml' ? 'selected' : ''}>je 100 g</option><option value="100ml" ${v.bezug === '100ml' ? 'selected' : ''}>je 100 ml</option></select></label>
        <label class="feld"><span>bezogen auf</span><select name="bezug_zustand">${[['verzehrfertig', 'wie verkauft / verzehrfertig'], ['abgetropft', 'abgetropft'], ['zubereitet', 'zubereitet laut Packung']].map(([k, n2]) => `<option value="${k}" ${v.bezug_zustand === k ? 'selected' : ''}>${n2}</option>`).join('')}</select></label></div>
      <div class="zeile">${PRODUKT_NAEHR.map(([k, lab]) => n(k, lab)).join('')}</div>
      <div class="zeile wie-zutat"><label class="feld" style="flex:1 1 200px"><span>Etikett gerade nicht zur Hand? Vorläufig wie …</span><input name="wie_zutat" list="produkt-zutaten" placeholder="z. B. Magerquark"></label><button type="button" class="klein" data-a="produkt-wie-zutat">Allgemeinen Wert übernehmen</button><input type="hidden" name="etikett_fehlt" value="${v.pruefstatus === 'etikett-fehlt' ? '1' : ''}"></div>
      <p class="leise klein" id="wie-zutat-info">${v.pruefstatus === 'etikett-fehlt' ? 'Werte sind vorläufig allgemeine Werte – markiert als „Etikett fehlt“. Mit dem Etikett ersetzen, sobald möglich.' : ''}</p>
      <p class="leise klein">Leere Felder bleiben <b>unbekannt</b> (nicht 0). Mikronährstoffe stehen meist nicht auf dem Etikett und bleiben dann unbekannt – es werden keine allgemeinen Werte eingesetzt.</p></fieldset>
    <fieldset><legend>Zutaten und Allergene</legend>
      <label class="feld"><span>Zutatenliste (optional, vom Etikett)</span><textarea name="zutaten" rows="3">${esc(v.zutaten || '')}</textarea></label>
      <div class="wahl">${ALLERGENE.map(([k, n2]) => `<label><input type="checkbox" name="allergen" value="${k}" ${(v.allergene || []).includes(k) ? 'checked' : ''}><span>${esc(n2)}</span></label>`).join('')}</div>
      <label class="feld"><span>„Kann Spuren enthalten von …“ (optional)</span><input name="spuren" value="${esc(v.spuren || '')}"></label></fieldset>
    <fieldset><legend>Herkunft der Angaben</legend><div class="zeile">
      <label class="feld"><span>Quelle</span><select name="quelle_art">${PRODUKT_QUELLEN.map(([k, n2]) => `<option value="${k}" ${v.quelle_art === k ? 'selected' : ''}>${n2}</option>`).join('')}</select></label>
      <label class="feld"><span>Datum</span><input type="date" name="quelle_datum" value="${esc(v.quelle_datum || heute())}"></label>
      <label class="feld"><span>Prüfstatus</span><select name="pruefstatus"><option value="ungeprueft" ${v.pruefstatus !== 'bestaetigt' ? 'selected' : ''}>ungeprüft</option><option value="bestaetigt" ${v.pruefstatus === 'bestaetigt' ? 'selected' : ''}>mit Etikett verglichen</option></select></label></div></fieldset>
    <fieldset><legend>Etikettfoto (optional)</legend>
      <label class="feld"><span>Foto vom Etikett als Beleg</span><input type="file" id="etikett-foto" accept="image/*" capture="environment"></label>
      <div id="etikett-vorschau">${v.etikett_foto ? `<img src="${esc(v.etikett_foto)}" alt="Etikettfoto" class="etikett-bild">` : ''}</div>
      <p class="leise klein">Nur ein Beleg auf diesem Gerät: Das Foto wird verkleinert gespeichert, nicht ausgelesen und nirgends hochgeladen. Die Werte oben trägst du selbst ein. ${v.etikett_foto ? '<button type="button" class="klein still" data-a="etikett-weg">Foto entfernen</button>' : ''}</p></fieldset>
    <div class="knopfreihe"><button class="haupt" type="submit">Speichern</button>${p ? `<button class="still" type="button" data-a="produkt-weg" data-v="${esc(p.id)}">Produkt entfernen</button>` : ''}</div>
    <p class="leise klein">Ein Barcode identifiziert nur das Produkt – Nährwerte trägst du vom Etikett ein. Ändern sich Rezeptur oder Etikett, speichere einfach neu: die alte Version bleibt erhalten.</p>
  </form>`;
}
let etikettFoto;   // undefined = unverändert, null = entfernen, Text = neues Foto (verkleinert)
vProdukte.danach = () => {
  const f = $('#produkt-form'); if (!f) return; produktVorbelegung = null; etikettFoto = undefined;
  const fi = $('#etikett-foto'); if (fi) fi.addEventListener('change', () => { const datei = fi.files && fi.files[0]; if (!datei) return; const url = URL.createObjectURL(datei); const img = new Image();
    img.onload = () => { const s = Math.min(1, 700 / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); etikettFoto = c.toDataURL('image/jpeg', 0.6); URL.revokeObjectURL(url); const vs = $('#etikett-vorschau'); if (vs) vs.innerHTML = `<img src="${etikettFoto}" alt="Etikettfoto" class="etikett-bild">`; };
    img.onerror = () => toast('Foto konnte nicht gelesen werden'); img.src = url; });
  const gi = () => { const g = f.gtin.value.trim(); const el = $('#gtin-info'); if (!el) return; if (!g) { el.textContent = ''; return; }
    const dup = (D.lebensmittel || []).find(p => p.gtin === g && p.id !== f.dataset.id);
    el.textContent = (gtinPruefziffer(g) ? 'Prüfziffer stimmt.' : 'Prüfziffer stimmt nicht – bitte Nummer prüfen.') + (dup ? ` Achtung: Diese GTIN ist schon bei „${dup.name}“ gespeichert.` : ''); };
  f.gtin.addEventListener('input', gi); gi();
  f.addEventListener('submit', ev => { ev.preventDefault();
    const zahl = k => f[k].value === '' ? null : Number(f[k].value);
    const neu = { name: f.name.value.trim(), marke: f.marke.value.trim() || null, variante: f.variante.value.trim() || null, haendler: f.haendler.value.trim() || null, gtin: f.gtin.value.trim() || null,
      packung: zahl('packung'), packung_einheit: f.packung_einheit.value, abtropf: zahl('abtropf'), portion: zahl('portion'), bezug: f.bezug.value, bezug_zustand: f.bezug_zustand.value,
      naehr: Object.fromEntries(PRODUKT_NAEHR.map(([k]) => [k, zahl('n_' + k)])), zutaten: f.zutaten.value.trim() || null, allergene: [...f.querySelectorAll('input[name=allergen]:checked')].map(x => x.value), spuren: f.spuren.value.trim() || null,
      quelle_art: f.quelle_art.value, quelle: (PRODUKT_QUELLEN.find(q => q[0] === f.quelle_art.value) || [])[1], quelle_datum: f.quelle_datum.value || heute(), pruefstatus: f.pruefstatus.value,
      zutat: (K.zutaten.find(z => z.name.toLowerCase() === f.zutat_name.value.trim().toLowerCase()) || {}).id || null, preis: zahl('preis'), preis_datum: f.preis_datum.value || null };
    if (f.zutat_name.value.trim() && !neu.zutat) { toast('Zutat nicht gefunden – bitte einen Namen aus der Liste wählen oder das Feld leeren'); return; }
    if (neu.preis != null && !neu.preis_datum) neu.preis_datum = heute();
    if (etikettFoto !== undefined) neu.etikett_foto = etikettFoto;
    if (!neu.name) { toast('Bitte einen Namen eingeben'); return; }
    if (f.etikett_fehlt.value === '1' && neu.pruefstatus !== 'bestaetigt') { neu.pruefstatus = 'etikett-fehlt'; neu.quelle_art = 'schaetzung'; neu.quelle = 'vorläufig allgemeiner Wert – Etikett fehlt'; }
    const id = f.dataset.id; const nid = id || uid('lm');
    // Preis zusätzlich als Eintrag im Preisverlauf (gleiches Produkt, Händler, Angebot) – das Feld am Produkt bleibt die Kurzinfo
    const neuerPreis = neu.preis > 0 && neu.packung > 0 && (!id || (() => { const a = arr(D.lebensmittel).find(x => x.id === id) || {}; return a.preis !== neu.preis || a.preis_datum !== neu.preis_datum; })())
      ? Object.assign(preisEintragNeu({ ref: 'lm:' + nid, zutat: neu.zutat, name: [neu.marke, neu.name].filter(Boolean).join(' ') }, { haendler: f.preis_haendler.value || 'andere', preis: neu.preis, packung: neu.packung, einheit: einheitKurz(neu.packung_einheit), angebot: f.preis_angebot.checked, gueltig_bis: f.preis_bis.value, quelle: 'eigene Erfassung (Produkt)' }), { datum: neu.preis_datum || heute() }) : null;
    if (neuerPreis && !neuerPreis.angebot) neu.haendler = neu.haendler || (f.preis_haendler.value && f.preis_haendler.value !== 'andere' ? haendlerName(f.preis_haendler.value) : null);
    aendere('Produkt gespeichert', d => { d.lebensmittel = d.lebensmittel || [];
      const alt = id ? d.lebensmittel.find(p => p.id === id) : null;
      if (alt) { const kopie = JSON.parse(JSON.stringify(alt)); delete kopie.versionen; alt.versionen = [...(alt.versionen || []), Object.assign(kopie, { ersetzt_am: heute() })]; Object.assign(alt, neu, { version: (alt.version || 1) + 1, geaendert: heute() }); }
      else d.lebensmittel.push(Object.assign({ id: nid, version: 1, erfasst: heute() }, neu));
      if (neuerPreis) { d.preise = arr(d.preise); d.preise.push(neuerPreis); d.preise_einst = Object.assign({}, d.preise_einst, { letzter_haendler: neuerPreis.haendler }); } }, { neuZeichnen: false });
    location.hash = '#/produkte'; });
};

/* Open Food Facts: nur auf Knopfdruck, nur die GTIN wird gesendet; Ergebnis bleibt „ungeprüft“ */
const OFF_ALLERGENE = { 'en:gluten': 'gluten', 'en:crustaceans': 'krebstiere', 'en:eggs': 'ei', 'en:fish': 'fisch', 'en:peanuts': 'erdnuss', 'en:soybeans': 'soja', 'en:milk': 'milch', 'en:nuts': 'schalenfruechte', 'en:celery': 'sellerie', 'en:mustard': 'senf', 'en:sesame-seeds': 'sesam', 'en:sulphur-dioxide-and-sulphites': 'sulfite', 'en:lupin': 'lupinen', 'en:molluscs': 'weichtiere' };
let offTreffer = null;
async function offSuchen() {
  const f = $('#produkt-form'); const el = $('#off-ergebnis'); const g = f.gtin.value.trim();
  if (!gtinPruefziffer(g)) { el.innerHTML = '<p class="hinweis warn klein">Bitte zuerst eine gültige GTIN eingeben.</p>'; return; }
  if (!navigator.onLine) { el.innerHTML = '<p class="hinweis klein">Offline – die Abfrage braucht eine Internetverbindung. Manuelle Eingabe geht immer.</p>'; return; }
  el.innerHTML = '<p class="leise klein" role="status">Frage Open Food Facts … (höchstens 12 s)</p>';
  const ctrl = new AbortController(); const to = setTimeout(() => ctrl.abort(), 12000);
  try {
    const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(g)}.json?fields=product_name,product_name_de,brands,quantity,product_quantity,nutriments,nutrition_data_per,allergens_tags,ingredients_text_de,ingredients_text,last_modified_t`, { cache: 'no-store', signal: ctrl.signal });
    clearTimeout(to);
    if (r.status !== 404 && !r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json();
    if (!j || j.status !== 1 || !j.product) { offTreffer = null; el.innerHTML = '<p class="hinweis klein">Kein Eintrag zu dieser Nummer gefunden. Bitte die Werte vom Etikett eintragen.</p>'; return; }
    const p = j.product, n = p.nutriments || {};
    const w = k => n[k] == null || n[k] === '' ? null : Math.round(Number(n[k]) * 10) / 10;
    offTreffer = { name: p.product_name_de || p.product_name || '', marke: (p.brands || '').split(',')[0].trim(), packung: p.product_quantity ? Number(p.product_quantity) : null, zutaten: p.ingredients_text_de || p.ingredients_text || '',
      allergene: (p.allergens_tags || []).map(t => OFF_ALLERGENE[t]).filter(Boolean),
      naehr: { kcal: w('energy-kcal_100g'), fett: w('fat_100g'), gesfs: w('saturated-fat_100g'), kh: w('carbohydrates_100g'), zucker: w('sugars_100g'), ballaststoffe: w('fiber_100g'), protein: w('proteins_100g'), salz: w('salt_100g') },
      stand: p.last_modified_t ? new Date(p.last_modified_t * 1000).toISOString().slice(0, 10) : null, je100: !p.nutrition_data_per || p.nutrition_data_per === '100g' };
    const t = offTreffer;
    el.innerHTML = `<div class="hinweis klein"><b>Treffer bei Open Food Facts</b> (Community-Daten${t.stand ? ', zuletzt geändert ' + esc(datumDE(t.stand)) : ''}, ungeprüft):<br>${esc(t.name || 'ohne Namen')}${t.marke ? ' · ' + esc(t.marke) : ''}${p.quantity ? ' · ' + esc(p.quantity) : ''}<br>
      je 100 g/ml: ${PRODUKT_NAEHR.map(([k, lab]) => `${esc(lab.replace(/ (g|kcal)$/, ''))} ${t.naehr[k] == null ? '?' : zahlDE(t.naehr[k], 1)}`).join(' · ')}${t.je100 ? '' : '<br><b>Achtung:</b> Werte dort sind je Portion angegeben – nicht übernommen.'}
      ${t.allergene.length ? `<br>Allergene laut Eintrag: ${esc(t.allergene.map(a => ALLERGEN_NAME[a] || a).join(', '))}` : ''}
      <br><button type="button" class="klein" data-a="off-uebernehmen" ${t.je100 ? '' : 'disabled'}>In das Formular übernehmen (als ungeprüft)</button></div>`;
  } catch (e) { clearTimeout(to); el.innerHTML = `<p class="hinweis warn klein">Abfrage fehlgeschlagen (${e.name === 'AbortError' ? 'keine Antwort nach 12 s' : esc(e.message || 'Verbindung')}). <button type="button" class="klein" data-a="off-suche">Erneut versuchen</button> Oder die Werte vom Etikett eintragen.</p>`; }
}
function offUebernehmen() {
  const f = $('#produkt-form'); const t = offTreffer; if (!f || !t) return;
  if (t.name && !f.name.value) f.name.value = t.name; if (t.marke && !f.marke.value) f.marke.value = t.marke; if (t.packung && !f.packung.value) f.packung.value = t.packung; if (t.zutaten && !f.zutaten.value) f.zutaten.value = t.zutaten;
  PRODUKT_NAEHR.forEach(([k]) => { if (t.naehr[k] != null) f['n_' + k].value = t.naehr[k]; });
  t.allergene.forEach(a => { const c = f.querySelector(`input[name=allergen][value="${a}"]`); if (c) c.checked = true; });
  f.quelle_art.value = 'openfoodfacts'; f.quelle_datum.value = t.stand || heute(); f.pruefstatus.value = 'ungeprueft';
  toast('Übernommen – bitte mit dem Etikett vergleichen und dann ggf. „mit Etikett verglichen“ wählen');
}

/* ---------- Online-Produktsuche über Open Food Facts (ODbL) ----------
   Gesendet wird nur der Suchbegriff bzw. die Barcode-Nummer – nie Profil oder Tagebuch.
   Textsuche laut OFF max. 10/Minute und „nicht beim Tippen“: daher erst nach einer Tipp-Pause, gedrosselt, mit Zwischenspeicher und Abbruch alter Anfragen.
   Ausgewählte Produkte werden privat in „Eigene Produkte“ gespeichert (mit Quelle) und nie zurückgesendet oder veröffentlicht. */
const datumJahr = d => { try { return new Date(d + 'T12:00:00').toLocaleDateString('de-DE'); } catch (e) { return d; } };
const OFF_FELDER = 'code,product_name,product_name_de,generic_name_de,brands,quantity,product_quantity,product_quantity_unit,serving_quantity,serving_size,nutrition_data_per,nutrition_data_prepared_per,nutriments,last_modified_t,allergens_tags,ingredients_text_de,countries_tags';
/* Zustände: leer · bereit (Namenssuche wartet auf Knopf) · laedt · ok · fehler (mit Art) · limit (eigene Bremse) · pause (Sperre nach Ablehnung) */
let offOnline = { q: '', status: 'leer', treffer: [], fehler: '', art: '', seq: 0, ctrl: null, timer: null, cache: false, host: 0, sperreBis: { suche: 0, code: 0 }, alt: null };
const offAufrufe = { suche: [], code: [] };
const offCacheName = () => 'kochschule.off.v1.' + PROFIL;   // erst zur Laufzeit (PROFIL kommt aus app.js)
// frisch = jünger als 24 h; alt = beliebiges Alter (nur als gekennzeichneter Ausweg, wenn Open Food Facts nicht antwortet)
function offCache(key, wert, alt) { const OFF_CACHE = offCacheName(); try { const c = JSON.parse(localStorage.getItem(OFF_CACHE) || '{}'); if (wert === undefined) { const e = c[key]; if (alt) return e ? { d: e.d, t: e.t } : null; return e && Date.now() - e.t < 864e5 ? e.d : null; }
  c[key] = { t: Date.now(), d: wert }; Object.keys(c).sort((a, b) => c[b].t - c[a].t).slice(40).forEach(k => delete c[k]); localStorage.setItem(OFF_CACHE, JSON.stringify(c)); } catch (e) { return null; } }
const istBarcode = q => /^\d{8}$|^\d{12,14}$/.test(q);
// OFF-Datensatz → einheitliches Produkt; Auffälligkeiten werden benannt, nie stillschweigend „repariert“
function offNormalisieren(p) {
  const n = p.nutriments || {}; const hinweise = []; const z = k => { const v = n[k + '_100g']; return v === '' || v == null || isNaN(Number(v)) ? null : Math.round(Number(v) * 100) / 100; };
  let kcal = z('energy-kcal'); if (kcal == null) { const kj = z('energy-kj') != null ? z('energy-kj') : z('energy'); if (kj != null) { kcal = Math.round(kj / 4.184); hinweise.push('kcal aus kJ umgerechnet'); } }
  let salz = z('salt'); if (salz == null && z('sodium') != null) { salz = Math.round(z('sodium') * 2.5 * 100) / 100; hinweise.push('Salz aus Natrium berechnet (× 2,5)'); }
  const naehr = { kcal, fett: z('fat'), gesfs: z('saturated-fat'), kh: z('carbohydrates'), zucker: z('sugars'), ballaststoffe: z('fiber'), protein: z('proteins'), salz };
  const fehlt = [['kcal', 'Energie'], ['protein', 'Eiweiß'], ['kh', 'Kohlenhydrate'], ['fett', 'Fett']].filter(([k]) => naehr[k] == null).map(x => x[1]); if (fehlt.length) hinweise.push('fehlt: ' + fehlt.join(', '));
  if (p.nutrition_data_per === 'serving') hinweise.push('Etikettangabe je Portion – Werte je 100 von OFF umgerechnet');
  if (n['energy-kcal_prepared_100g'] != null || n['energy_prepared_100g'] != null) hinweise.push('auch „zubereitet“-Werte vorhanden – verwendet werden die Werte wie verkauft (z. B. Pulver)');
  // Weitere Widersprüche: nur benennen, nichts korrigieren
  const kjAng = z('energy-kj'); if (kcal != null && kjAng != null && !hinweise.includes('kcal aus kJ umgerechnet') && Math.abs(kjAng / 4.184 - kcal) > Math.max(10, kcal * 0.08)) hinweise.push(`kcal (${kcal}) und kJ (${kjAng}) passen nicht zusammen – Etikett prüfen`);
  if (naehr.zucker != null && naehr.kh != null && naehr.zucker > naehr.kh + 0.5) hinweise.push('mehr Zucker als Kohlenhydrate angegeben – Werte widersprüchlich');
  if (naehr.gesfs != null && naehr.fett != null && naehr.gesfs > naehr.fett + 0.5) hinweise.push('mehr gesättigte Fettsäuren als Fett angegeben – Werte widersprüchlich');
  if (['protein', 'kh', 'fett', 'zucker', 'ballaststoffe', 'salz'].some(k => naehr[k] != null && naehr[k] > 100) || (kcal != null && kcal > 900)) hinweise.push('Wert über dem physikalisch Möglichen je 100 g – Daten fehlerhaft, Etikett prüfen');
  if (kcal != null && naehr.protein != null && naehr.protein * 4 > kcal * 1.15 + 5) hinweise.push('mehr Energie aus Eiweiß als angegebene Energie – Werte widersprüchlich, Etikett prüfen');
  else if (kcal != null && naehr.protein != null && naehr.kh != null && naehr.fett != null) { const r = naehr.protein * 4 + naehr.kh * 4 + naehr.fett * 9; if (Math.abs(r - kcal) > Math.max(40, kcal * 0.3)) hinweise.push('Energie passt nicht zu Eiweiß/Kohlenhydraten/Fett – Etikett prüfen'); }
  const menge = String(p.quantity || '').trim(); const ml = /\d\s*(ml|cl|l)\b/i.test(menge) || p.product_quantity_unit === 'ml';
  return { code: String(p.code || ''), name: (p.product_name_de || p.product_name || p.generic_name_de || '').trim(), marke: String(p.brands || '').split(',')[0].trim(), menge, packung: Number(p.product_quantity) || null, packung_einheit: ml ? 'ml' : 'g',
    portion: Number(p.serving_quantity) || null, portion_text: p.serving_size || '', bezug: ml ? '100ml' : '100g', naehr, stand: p.last_modified_t ? new Date(p.last_modified_t * 1000).toISOString().slice(0, 10) : null, hinweise,
    de: arr(p.countries_tags).includes('en:germany'),   // laut OFF in Deutschland verkauft (Community-Angabe)
    allergene: arr(p.allergens_tags).map(t => OFF_ALLERGENE[t]).filter(Boolean), zutaten: p.ingredients_text_de || '' };
}
/* Barcode: automatisch (eine exakte, günstige Abfrage). Name: nur per Knopf – Open Food Facts drosselt die Namenssuche stark
   (Grenze je Internetanschluss, Antwort dann 503 ohne CORS-Freigabe → im Browser nur „Failed to fetch“). Keine automatischen Wiederholungen. */
function offOnlineSuche(q, sofort) {
  clearTimeout(offOnline.timer); const qn = String(q || '').trim(); const seq = ++offOnline.seq;
  if (offOnline.ctrl) { try { offOnline.ctrl.abort(); } catch (e) { /* */ } offOnline.ctrl = null; }   // veraltete Anfrage abbrechen
  offOnline.q = qn; offOnline.treffer = []; offOnline.fehler = ''; offOnline.art = ''; offOnline.alt = null; offOnline.cache = false;
  if (qn.length < 3 && !istBarcode(qn)) { offOnline.status = 'leer'; offOnlineZeichnen(); return; }
  const code = istBarcode(qn); const key = (code ? 'c:' : 'q:') + suchNorm(qn); const c = sofort === 'neu' ? null : offCache(key);
  if (c) { const ct = offCache(key, undefined, true); offOnline.status = 'ok'; offOnline.treffer = c; offOnline.cache = ct ? 'heute ' + new Date(ct.t).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) : true; offOnlineZeichnen(); return; }   // frischer Zwischenspeicher (< 24 h): keine Anfrage; „neu abfragen“ umgeht ihn
  if (!code && !sofort) { offOnline.status = 'bereit'; offOnlineZeichnen(); return; }   // Namenssuche wartet auf den Knopf
  if (!navigator.onLine) { offOnlineFehler('offline', '', key); return; }
  offOnline.timer = setTimeout(() => offOnlineAbfrage(qn, key, code, seq), sofort ? 0 : 400);
}
const OFF_PRUEF_BARCODE = '4337256501569';   // öffentlicher Barcode (ja! Magerquark) nur für die Erreichbarkeitsprüfung
// Bei „Failed to fetch“ genau EINE Prüfung: Ist die Barcode-Schnittstelle erreichbar? Ist das Internet erreichbar (eigene Adresse, 404 erwartet)?
async function offDiagnose(code) {
  const kurz = async (url, opt) => { const ctrl = new AbortController(); const to = setTimeout(() => ctrl.abort(), 6000); try { const r = await fetch(url, Object.assign({ signal: ctrl.signal, cache: 'no-store' }, opt || {})); clearTimeout(to); return r; } catch (e) { clearTimeout(to); return null; } };
  if (!code) { const r = await kurz(`https://world.openfoodfacts.org/api/v2/product/${OFF_PRUEF_BARCODE}.json?fields=code`); if (r && r.ok) return 'abgelehnt'; }
  const n = await kurz(new URL('netzpruefung-' + Date.now() + '.txt', location.href).href); return n && n.status === 404 ? 'blockiert' : 'netz';
}
function offOnlineFehler(art, detail, key) {
  offOnline.ctrl = null; offOnline.status = 'fehler'; offOnline.art = art; offOnline.fehler = detail || '';
  const a = offCache(key, undefined, true); offOnline.alt = a && a.d && a.d.length ? a : null;   // älterer gespeicherter Stand als Ausweg
  if (['abgelehnt', 'grenze', 'server'].includes(art)) { const typ = key.startsWith('c:') ? 'code' : 'suche'; offOnline.sperreBis[typ] = Date.now() + (typ === 'suche' ? 60000 : 20000); }
  offOnlineZeichnen();
}
async function offOnlineAbfrage(qn, key, code, seq) {
  const typ = code ? 'code' : 'suche'; const jetzt = Date.now();
  if (offOnline.sperreBis[typ] > jetzt) { offOnline.status = 'pause'; offOnline.warte = Math.ceil((offOnline.sperreBis[typ] - jetzt) / 1000); offOnlineZeichnen(); return; }
  const liste = offAufrufe[typ]; while (liste.length && jetzt - liste[0] > 60000) liste.shift();
  if (liste.length >= (code ? 12 : 4)) { offOnline.status = 'limit'; offOnline.warte = Math.ceil((60000 - (jetzt - liste[0])) / 1000); offOnlineZeichnen(); return; }   // eigene Bremse, deutlich unter der OFF-Grenze
  liste.push(jetzt); offOnline.status = 'laedt'; offOnlineZeichnen();
  /* Messung 2026-11-13 aus der veröffentlichten App: de.openfoodfacts.org antwortete bei 2 von 4 Namenssuchen nach ~0,15 s ohne CORS-Freigabe
     („Failed to fetch“), world.openfoodfacts.org bei 4 von 4 normal. Deshalb world zuerst; scheitert ein Aufruf schnell (< 3 s),
     genau EIN automatischer Versuch beim anderen Server (zählt zur eigenen Bremse). Beim manuellen Wiederholen wird der Server gewechselt. */
  const hosts = ['world', 'de']; const host = hosts[offOnline.host % 2];
  const urlFuer = h => code ? `https://world.openfoodfacts.org/api/v2/product/${qn}.json?fields=${OFF_FELDER}` : `https://${h}.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(qn)}&search_simple=1&action=process&json=1&page_size=15&fields=${OFF_FELDER}`;
  const ctrl = new AbortController(); offOnline.ctrl = ctrl; const to = setTimeout(() => ctrl.abort(), code ? 12000 : 20000);
  try { const t0 = Date.now(); let r;
    try { r = await fetch(urlFuer(host), { signal: ctrl.signal }); }
    catch (e1) { if (code || e1.name === 'AbortError' || Date.now() - t0 > 3000 || seq !== offOnline.seq || !navigator.onLine) throw e1;
      offAufrufe[typ].push(Date.now()); offOnline.host++; r = await fetch(urlFuer(hosts[offOnline.host % 2]), { signal: ctrl.signal }); }
    clearTimeout(to); if (seq !== offOnline.seq) return;   // alte Antwort darf nichts überschreiben
    if (code && r.status === 404) { offOnline.status = 'ok'; offOnline.treffer = []; offCache(key, []); offOnlineZeichnen(); return; }
    if (r.status === 429) { offOnlineFehler('grenze', '429', key); return; }
    if (!r.ok) { offOnlineFehler('server', String(r.status), key); return; }
    const j = await r.json(); if (seq !== offOnline.seq) return;
    const roh = code ? (j.status === 1 && j.product ? [Object.assign({ code: qn }, j.product)] : []) : arr(j.products);
    const gesehen = new Set(); const treffer = roh.map(offNormalisieren).filter(p => p.name && p.code && !gesehen.has(p.code) && gesehen.add(p.code))   // Dubletten nur über den Barcode
      .map((p, i) => [p, i]).sort((a, b) => (b[0].de - a[0].de) || a[1] - b[1]).map(x => x[0]);   // in Deutschland verkaufte zuerst, sonst Reihenfolge von OFF
    offOnline.ctrl = null; offOnline.status = 'ok'; offOnline.treffer = treffer; offOnline.cache = false; offCache(key, treffer); offOnlineZeichnen();
  } catch (e) { clearTimeout(to); if (seq !== offOnline.seq) return;
    if (e.name === 'AbortError') { offOnlineFehler('zeit', '', key); return; }
    if (!navigator.onLine) { offOnlineFehler('offline', '', key); return; }
    offOnline.status = 'laedt'; offOnlineZeichnen(); const art = await offDiagnose(code); if (seq !== offOnline.seq) return; offOnlineFehler(art, e.message, key); }
}
const OFF_FEHLER_TEXT = {
  offline: ['Kein Internet', 'Dieses Gerät ist gerade offline.'],
  netz: ['Keine Internetverbindung erkennbar', 'Auch die App-Adresse selbst ist gerade nicht erreichbar – Netz bzw. WLAN prüfen.'],
  zeit: ['Keine rechtzeitige Antwort', 'Open Food Facts hat nicht innerhalb der Wartezeit geantwortet (Barcode 12 s, Namenssuche 20 s) – langsame Verbindung oder langsamer Server.'],
  abgelehnt: ['Die Namenssuche von Open Food Facts hat nicht geantwortet', 'Geprüft: Die Barcode-Abfrage bei Open Food Facts funktioniert gerade, nur die Suche nach Namen nicht. Den genauen Grund verrät der Browser nicht. Beobachtet: Der Server antwortet zeitweise ohne die Freigabe, die eine Web-App braucht (CORS) – deshalb versucht die App automatisch einen zweiten Server. Möglich ist auch die Suchgrenze, die Open Food Facts je Internetanschluss setzt (gleiches WLAN, manche Mobilfunknetze oder iCloud Privat-Relay teilen sie), oder eine kurzzeitige Überlastung der Namenssuche. Meist geht es nach 1–2 Minuten wieder.'],
  grenze: ['Zu viele Anfragen', 'Open Food Facts meldet, dass gerade zu viele Anfragen von diesem Internetanschluss kommen (429). Meist geht es nach 1–2 Minuten wieder.'],
  server: ['Serverfehler bei Open Food Facts', 'Open Food Facts hat einen Fehler gemeldet. Das liegt nicht an deinem Gerät.'],
  blockiert: ['Open Food Facts ist von diesem Gerät aus nicht erreichbar', 'Das Internet funktioniert, aber Open Food Facts antwortet nicht. Mögliche Gründe: eine Störung oder Drosselung bei Open Food Facts, ein Inhalts- bzw. Werbeblocker oder ein Firmen-/Schul-WLAN, das die Seite sperrt.']
};
function offOnlineHtml() {
  const o = offOnline; if (o.status === 'leer') return '';
  const kopf = `<h4 class="tg-titel">Online: Open Food Facts${typeof o.cache === 'string' ? ` <span class="leise">(gespeicherter Stand ${/^heute/.test(o.cache) ? 'von ' : 'vom '}${esc(o.cache)} – Community-Daten, kann veraltet sein)</span>` : o.cache ? ' <span class="leise">(gespeicherter Stand)</span>' : ''}</h4>${o.cache ? `<p class="klein" style="margin:0 0 .4rem"><button class="klein still" data-a="off-neu">Neu abfragen</button> <span class="leise">– eine Anfrage, wird nicht automatisch wiederholt</span></p>` : ''}`;
  const fuss = `<p class="leise klein">Produktdaten aus <a href="https://de.openfoodfacts.org" target="_blank" rel="noopener">Open Food Facts</a> (Lizenz <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener">ODbL</a>), von Freiwilligen erfasst – kein garantiert aktuelles Etikett. Gesendet wird nur dein Suchbegriff.</p>`;
  // Zustände klar getrennt: wartet · lädt · Treffer · ohne Treffer · Fehler · offline · Grenze erreicht – nie „gibt es nicht“, solange gesucht wird
  const anlegen = `<p class="klein"><button class="klein" data-a="produkt-neu-vorbelegt">${istBarcode(o.q) ? `Produkt mit Barcode ${esc(o.q)} anlegen` : `Produkt „${esc(o.q)}“ selbst anlegen`}</button> <span class="leise">Werte vom Etikett, optional mit Foto als Beleg.</span></p>`;
  if (o.status === 'bereit' && typeof tbWenig !== 'undefined' && tbWenig) return '';   // 2.41: „Wenig gefunden?“ oben bietet Online-Suche und Scannen schon an
  if (o.status === 'bereit') return kopf + `<p class="klein" role="status"><button class="klein" data-a="off-jetzt">${ico('suche', 'klein')} „${esc(o.q)}“ bei Open Food Facts suchen</button></p><p class="leise klein">Online-Namenssuche nur auf Knopfdruck – Open Food Facts erlaubt nur wenige Suchen pro Minute. Barcodes werden automatisch gesucht und sind genauer.</p>`;
  if (o.status === 'laedt') return kopf + `<p class="leise klein" role="status"><span class="lade-punkt" aria-hidden="true"></span> Suche läuft bei Open Food Facts … (höchstens etwa ${istBarcode(o.q) ? 15 : 25} s)</p>`;
  const altHtml = o.alt ? `<div class="hinweis klein"><b>Gespeicherter Stand vom ${esc(new Date(o.alt.t).toLocaleDateString('de-DE'))}</b> (${o.alt.d.length} Treffer zu „${esc(o.q)}“) – kann veraltet sein. <button class="klein" data-a="off-alt">Anzeigen</button></div>` : '';
  const webLink = istBarcode(o.q) ? '' : ` Oder auf der <a href="https://de.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(o.q)}&search_simple=1&action=process" target="_blank" rel="noopener">Website von Open Food Facts suchen ↗</a> und den Barcode hier eingeben.`;
  const auswege = altHtml + anlegen + (webLink ? `<p class="leise klein">${webLink.trim()}</p>` : '');
  if (o.status === 'limit' || o.status === 'pause') return kopf + `<p class="hinweis klein" role="status"><b>${o.status === 'limit' ? 'Kurz warten' : 'Kurze Pause nach der Ablehnung'}</b> – damit die Grenze von Open Food Facts nicht weiter überschritten wird, sucht die App erst in etwa ${o.warte} s wieder. <button class="klein" data-a="off-jetzt">Erneut versuchen</button></p>` + auswege;
  if (o.status === 'fehler') { const [t, txt] = OFF_FEHLER_TEXT[o.art] || ['Online-Suche fehlgeschlagen', o.fehler]; const sperre = Math.max(0, Math.ceil((o.sperreBis[istBarcode(o.q) ? 'code' : 'suche'] - Date.now()) / 1000));
    // Kurz und mit Handlung zuerst; die technische Erklärung ist ausklappbar
    const kurzText = o.art === 'offline' ? 'Kein Internet – online suchen geht gerade nicht.' : 'Online-Suche gerade nicht möglich.';
    return kopf + `<div class="hinweis warn klein" role="status"><b>${esc(kurzText)}</b> Deine Treffer oben und die Sammelliste bleiben erhalten.
      <div class="knopfreihe" style="margin:.4em 0"><button class="klein" data-a="off-jetzt">${sperre ? `Erneut versuchen (in ${sperre} s)` : 'Erneut versuchen'}</button>${istBarcode(o.q) ? '' : '<button class="klein still" data-a="scan-start">📷 Barcode scannen</button>'}</div>
      <details><summary>Warum?</summary><p style="margin:.3em 0"><b>${esc(t)}.</b> ${esc(txt)}${o.art === 'server' && o.fehler ? ` (HTTP ${esc(o.fehler)})` : o.fehler && o.art !== 'grenze' ? ` (Browser-Meldung: ${esc(String(o.fehler).slice(0, 60))})` : ''}</p><p style="margin:.3em 0">Das heißt nicht, dass es das Produkt nicht gibt. Die App versucht höchstens zwei Server pro Suche und wartet nach einer Ablehnung 60 s, damit die Suchgrenze nicht weiter überschritten wird.</p></details></div>` + auswege; }
  const lokaleCodes = new Set([...(D.lebensmittel || []).map(l => l.gtin), ...(K.produkte || []).map(p => p.gtin)].filter(Boolean));
  const l = o.treffer.filter(p => !lokaleCodes.has(p.code)); const doppelt = o.treffer.length - l.length;
  if (!o.treffer.length) return kopf + `<p class="klein" role="status"><b>Online kein Treffer</b> zu „${esc(o.q)}“.${istBarcode(o.q) ? ' Diese Nummer ist bei Open Food Facts nicht erfasst.' : ' Tipp: Marke und Sorte kombinieren (z. B. „Milbona Skyr“) oder den Barcode verwenden.'}</p>` + anlegen + fuss;
  // Gleiches Produkt aus mehreren Quellen: Abweichungen zeigen, die bekannte (bestätigte/kuratierte) Angabe bleibt maßgeblich
  const vergleich = o.treffer.filter(p => lokaleCodes.has(p.code)).map(p => { const lok = (D.lebensmittel || []).find(x => x.gtin === p.code) || (K.produkte || []).find(x => x.gtin === p.code); if (!lok || !lok.naehr) return '';
    const diff = ['kcal', 'protein'].filter(k => lok.naehr[k] != null && p.naehr[k] != null && Math.abs(lok.naehr[k] - p.naehr[k]) > Math.max(2, lok.naehr[k] * 0.03)); if (!diff.length) return '';
    const lq = lok.quelle_art === 'hersteller' ? 'Herstellerangabe' : lok.pruefstatus === 'bestaetigt' ? 'mit Etikett verglichen' : lok.quelle || 'deine Angabe'; const ld = lok.abgerufen || lok.quelle_datum || '';
    return `<li>${esc(lok.marke ? lok.marke + ' ' : '')}${esc(lok.name)}: ${diff.map(k => `${k === 'kcal' ? 'Energie' : 'Eiweiß'} ${zahlDE(lok.naehr[k], 1)} (${esc(lq)}${ld ? ', ' + esc(datumDE(ld)) : ''}) vs. ${zahlDE(p.naehr[k], 1)} (Open Food Facts${p.stand ? ', ' + esc(datumJahr(p.stand)) : ''})`).join('; ')}</li>`; }).filter(Boolean);
  const vergleichHtml = vergleich.length ? `<div class="hinweis klein"><b>Gleicher Barcode, andere Werte:</b><ul>${vergleich.join('')}</ul>Gerechnet wird mit deiner bzw. der geprüften Angabe oben. Im Zweifel gilt das Etikett deiner Packung.</div>` : '';
  if (!l.length) return kopf + `<p class="leise klein" role="status">${doppelt} Online-Treffer – alle schon oben bei deinen Produkten bzw. den Markenprodukten (gleicher Barcode).</p>` + vergleichHtml + fuss;
  return kopf + `${doppelt ? `<p class="leise klein">${doppelt} Treffer hast du schon (siehe oben, gleicher Barcode).</p>` : ''}${vergleichHtml}<ul class="eintraege treffer">${l.map(p => { const einh = p.bezug === '100ml' ? 'ml' : 'g'; const start = p.portion || (p.packung && p.packung <= 250 ? p.packung : 100);
      const n = p.naehr; const kurzName = p.marke && !p.name.toLowerCase().startsWith(p.marke.toLowerCase()) ? p.marke + ' ' + p.name : p.name;
      return `<li><span class="tz-name"><b>${esc(kurzName)}</b>${p.menge ? ` · ${esc(p.menge)}` : ''}<br><span class="leise klein">${n.kcal != null ? zahlDE(n.kcal) + ' kcal' : 'kcal ?'} · ${n.protein != null ? zahlDE(n.protein, 1) + ' g Eiweiß' : 'Eiweiß ?'} je 100 ${einh}</span>
        <br><span class="chip">Online-Daten, ungeprüft</span>${p.hinweise.length ? ' <span class="chip warn">Etikett prüfen</span>' : ''}${p.de === false ? ' <span class="chip warn">nicht als in Deutschland verkauft erfasst</span>' : ''}
        ${mengenWahlHtml('off-' + p.code, 'off', { packung: p.packung, packung_einheit: p.packung_einheit, bezug: p.bezug, portionen: p.portion ? [{ name: 'Portion laut Angabe', menge: p.portion }] : [] })}
        <details class="klein tz-details"><summary>Details</summary><p class="klein">Je 100 ${einh}: Fett ${n.fett != null ? zahlDE(n.fett, 1) + ' g' : '?'} · Kohlenhydrate ${n.kh != null ? zahlDE(n.kh, 1) + ' g' : '?'} · Zucker ${n.zucker != null ? zahlDE(n.zucker, 1) + ' g' : '?'} · Ballaststoffe ${n.ballaststoffe != null ? zahlDE(n.ballaststoffe, 1) + ' g' : '?'} · Salz ${n.salz != null ? zahlDE(n.salz, 2) + ' g' : '?'}. Fehlende Angaben = unbekannt, nicht 0.</p>
          ${p.hinweise.length ? `<p class="klein"><b>Auffälligkeiten:</b> ${esc(p.hinweise.join(' · '))} <button class="klein" data-a="off-korrigieren" data-v="${esc(p.code)}">Mit Etikett korrigieren</button></p>` : ''}${p.portion_text ? `<p class="klein">Portionsangabe im Eintrag: ${esc(p.portion_text)}</p>` : ''}
          <p class="klein">Barcode ${esc(p.code)}${p.stand ? ' · zuletzt geändert ' + esc(datumJahr(p.stand)) : ''} · <a href="https://de.openfoodfacts.org/produkt/${esc(p.code)}" target="_blank" rel="noopener">Eintrag ansehen</a></p>
          <p class="leise klein">Von Freiwilligen erfasst. Ob Sorte und Rezeptur zu deiner Packung passen, zeigt nur das Etikett.</p></details></span>
        <span class="tz-aktion"><label class="feld menge-feld"><span class="sr-only">Menge</span><input type="number" min="1" value="${esc(start)}" data-gramm="off-${esc(p.code)}" inputmode="decimal"></label><span class="einh">${einh}</span><button class="haupt klein" data-a="off-eintragen" data-v="${esc(p.code)}" ${p.naehr.kcal == null ? 'disabled title="Energie unbekannt"' : ''}>${ico('plus', 'klein')} Eintragen</button><button class="klein" data-a="off-liste" data-v="${esc(p.code)}" ${p.naehr.kcal == null ? 'disabled' : ''}>+ Liste</button><button class="klein still" data-a="off-merken" data-v="${esc(p.code)}" title="Als Standardprodukt merken">☆</button></span></li>`; }).join('')}</ul>
    <p class="klein">Nicht dabei? <button class="klein still" data-a="produkt-neu-vorbelegt">Produkt selbst anlegen</button> oder genauer suchen (Marke, Sorte, Barcode).</p>` + fuss;
}
function offOnlineZeichnen() { const el = document.getElementById('tb-online'); if (el) el.innerHTML = offOnlineHtml(); }
// Externes Produkt privat speichern (gleicher Barcode → vorhandenes Produkt; vom Nutzer bestätigte Werte werden nie überschrieben)
function offProduktUebernehmen(d, p) {
  d.lebensmittel = d.lebensmittel || []; const da = d.lebensmittel.find(l => l.gtin && l.gtin === p.code); const neu = { name: p.name, marke: p.marke || null, gtin: p.code, packung: p.packung, packung_einheit: p.packung_einheit, portion: p.portion, bezug: p.bezug, bezug_zustand: 'verzehrfertig', naehr: p.naehr, zutaten: p.zutaten || null, allergene: p.allergene, quelle_art: 'openfoodfacts', quelle: 'Open Food Facts (Community-Daten)', quelle_datum: p.stand || heute(), pruefstatus: 'ungeprueft', datenhinweise: p.hinweise };
  if (da) { if (da.quelle_art === 'openfoodfacts' && da.pruefstatus !== 'bestaetigt' && (p.stand || '') > (da.quelle_datum || '')) { const k = JSON.parse(JSON.stringify(da)); delete k.versionen; da.versionen = [...(da.versionen || []), Object.assign(k, { ersetzt_am: heute() })]; Object.assign(da, neu, { version: (da.version || 1) + 1, geaendert: heute() }); } return da; }
  const l = Object.assign({ id: uid('lm'), version: 1, erfasst: heute() }, neu); d.lebensmittel.push(l); return l;
}
let produktVorbelegung = null;

/* ---------- Barcode-Scanner: Kamera erst auf Knopfdruck; Erkennung lokal (BarcodeDetector, sonst eigene EAN-/UPC-Erkennung) ---------- */
const EAN_L = ['3211', '2221', '2122', '1411', '1132', '1231', '1114', '1312', '1213', '3112'].map(s => s.split('').map(Number));
const EAN_PARITAET = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
function eanZiffer(w, mitG) { const s = w[0] + w[1] + w[2] + w[3]; if (!s) return null; const n = w.map(x => x * 7 / s); let best = null, bd = 9;
  EAN_L.forEach((p, d) => { const dl = p.reduce((a, x, i) => a + Math.abs(x - n[i]), 0); if (dl < bd) { bd = dl; best = { d, g: false }; } if (mitG) { const gp = [...p].reverse(); const dg = gp.reduce((a, x, i) => a + Math.abs(x - n[i]), 0); if (dg < bd) { bd = dg; best = { d, g: true }; } } });
  return bd < 1.6 ? best : null; }
function eanPruefen(code) { return gtinPruefziffer(code) ? code : null; }
// Läufe (abwechselnd hell/dunkel) einer Bildzeile → EAN-13/UPC-A oder EAN-8
// Begrenzungszeichen (Start/Mitte/Ende) müssen aus Läufen von etwa einer Modulbreite bestehen
const eanGuard = (runs, a, n, m) => { for (let k = a; k < a + n; k++) { if (!(runs[k] > m * 0.4 && runs[k] < m * 2.1)) return false; } return true; };
function eanAusLaeufen(runs, art) {
  const ziffern = art === 13 ? 6 : 4; const laenge = 3 + ziffern * 4 + 5 + ziffern * 4 + 3;   // Läufe ohne Ruhezonen
  for (let i = 1; i + laenge < runs.length; i += 2) {   // runs[i] = dunkel (Startzeichen 1-1-1), davor helle Ruhezone
    const m = (runs[i] + runs[i + 1] + runs[i + 2]) / 3; if (!m || !eanGuard(runs, i, 3, m) || runs[i - 1] < m * 3) continue;
    let j = i + 3, par = '', ziff = [], ok = true;
    for (let k = 0; k < ziffern && ok; k++, j += 4) { const z = eanZiffer(runs.slice(j, j + 4), art === 13); if (!z) ok = false; else { ziff.push(z.d); par += z.g ? 'G' : 'L'; } }
    if (!ok || !eanGuard(runs, j, 5, m)) continue; j += 5;
    for (let k = 0; k < ziffern && ok; k++, j += 4) { const z = eanZiffer(runs.slice(j, j + 4), false); if (!z) ok = false; else ziff.push(z.d); }
    if (!ok || !eanGuard(runs, j, 3, m)) continue; j += 3;
    if (j < runs.length && runs[j] < m * 3) continue;   // helle Ruhezone hinter dem Endzeichen
    if (art === 13) { const erst = EAN_PARITAET.indexOf(par); if (erst < 0) continue; const c = eanPruefen(erst + ziff.join('')); if (c) return c; }
    else if (!par.includes('G')) { const c = eanPruefen(ziff.join('')); if (c) return c; }
  }
  return null;
}
function eanAusBild(img) {   // img: ImageData; mehrere Zeilen um die Mitte, beide Leserichtungen
  const { width: w, height: h, data } = img; const zeilen = [0.5, 0.42, 0.58, 0.35, 0.65, 0.28, 0.72];
  const laeufe = []; for (const f of zeilen) { const y = Math.round(h * f); const roh = new Float32Array(w); for (let x = 0; x < w; x++) { const o = (y * w + x) * 4; roh[x] = data[o] * 0.299 + data[o + 1] * 0.587 + data[o + 2] * 0.114; }
    // senkrecht über 3 Zeilen mitteln (weniger Rauschen)
    const lum = new Float32Array(w); for (let x = 0; x < w; x++) { let s = roh[x], n = 1; for (const dy of [-2, 2]) { const yy = y + dy; if (yy >= 0 && yy < h) { const o = (yy * w + x) * 4; s += data[o] * 0.299 + data[o + 1] * 0.587 + data[o + 2] * 0.114; n++; } } lum[x] = s / n; }
    for (const [teiler, versatz] of [[40, 4], [20, 0]]) { const r = Math.max(4, Math.round(w / teiler)); const bits = new Uint8Array(w); let summe = 0;
      for (let x = 0; x < w; x++) { const a = Math.max(0, x - r), b = Math.min(w - 1, x + r); if (x === 0) { summe = 0; for (let k = a; k <= b; k++) summe += lum[k]; } else { if (x + r < w) summe += lum[x + r]; if (x - r - 1 >= 0) summe -= lum[x - r - 1]; } bits[x] = lum[x] < summe / (b - a + 1) - versatz ? 1 : 0; }
      const runs = []; let farbe = 0, len = 0; for (let x = 0; x < w; x++) { if (bits[x] === farbe) len++; else { runs.push(len); farbe = bits[x]; len = 1; } } runs.push(len); if (farbe === 1) runs.push(0);
      laeufe.push(runs, runs.slice().reverse()); } }   // beginnt und endet hell → auch umgekehrt gültig
  for (const art of [13, 8]) for (const runs of laeufe) { const c = eanAusLaeufen(runs, art); if (c) return c; }   // EAN-13 vor EAN-8
  return null;
}
let scanZustand = null;
async function scannerOeffnen() {
  let dlg = document.getElementById('scanner'); if (!dlg) { dlg = document.createElement('dialog'); dlg.id = 'scanner'; dlg.className = 'anl'; document.body.appendChild(dlg); dlg.addEventListener('close', scannerStoppen); }
  dlg.innerHTML = `<div class="anl-kopf"><div><h2 style="margin:0">Barcode scannen</h2><p class="anl-variante">Kamera auf den Strichcode halten – waagrecht, gut beleuchtet, etwa 10–15 cm Abstand.</p></div><button type="button" class="anl-zu" data-a="scan-zu" aria-label="Scanner schließen">✕</button></div>
    <div class="anl-inhalt"><div class="scan-bild"><video id="scan-video" playsinline muted></video><div class="scan-linie"></div></div><p id="scan-status" class="klein" role="status" aria-live="polite">Kamera wird gestartet …</p>
    <label class="feld"><span>oder Barcode-Nummer eingeben</span><input id="scan-manuell" inputmode="numeric" placeholder="z. B. 4056489216162" autocomplete="off"></label><button class="klein" data-a="scan-manuell">Suchen</button>
    <p class="leise klein">Das Bild wird nur auf diesem Gerät ausgewertet und nirgends hingeschickt. Gesucht wird danach nur die erkannte Nummer.</p></div>`;
  if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
  const st = document.getElementById('scan-status'); scanZustand = { stream: null, timer: null, letzter: '', treffer: 0, fertig: false };
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { st.textContent = 'Dieser Browser erlaubt keinen Kamerazugriff – bitte die Nummer eingeben.'; return; }
  try { scanZustand.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false }); }
  catch (e) { st.textContent = e.name === 'NotAllowedError' ? 'Kamera nicht erlaubt. Du kannst den Zugriff in den Einstellungen erlauben – oder die Nummer unten eingeben.' : 'Kamera nicht verfügbar – bitte die Nummer eingeben.'; return; }
  if (!scanZustand) { scannerStoppen(); return; }
  const v = document.getElementById('scan-video'); v.srcObject = scanZustand.stream; try { await v.play(); } catch (e) { /* */ }
  st.textContent = 'Suche Barcode …'; const cv = document.createElement('canvas'); const ctx = cv.getContext('2d', { willReadFrequently: true });
  let detektor = null; try { if ('BarcodeDetector' in window) { const f = await BarcodeDetector.getSupportedFormats(); if (f.includes('ean_13')) detektor = new BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] }); } } catch (e) { detektor = null; }
  const runde = async () => { if (!scanZustand || scanZustand.fertig) return; let code = null;
    try { if (v.videoWidth) { if (detektor) { const r = await detektor.detect(v); code = r && r[0] ? r[0].rawValue : null; } else { const w = Math.min(960, v.videoWidth); const h = Math.round(v.videoHeight * w / v.videoWidth); cv.width = w; cv.height = h; ctx.drawImage(v, 0, 0, w, h); code = eanAusBild(ctx.getImageData(0, 0, w, h)); } } } catch (e) { code = null; }
    if (code && gtinPruefziffer(code)) { if (code === scanZustand.letzter) scanZustand.treffer++; else { scanZustand.letzter = code; scanZustand.treffer = 1; }
      if (scanZustand.treffer >= 2) { scanZustand.fertig = true; scanErgebnis(code); return; } }   // zweimal gleich gelesen → sicher, nur einmal ausgelöst
    scanZustand.timer = setTimeout(runde, 120); };
  runde();
}
function scannerStoppen() { if (!scanZustand) return; clearTimeout(scanZustand.timer); if (scanZustand.stream) scanZustand.stream.getTracks().forEach(t => t.stop()); scanZustand = null; }
function scanErgebnis(code) {
  scannerStoppen(); const dlg = document.getElementById('scanner'); if (dlg && dlg.open) dlg.close(); if (navigator.vibrate) navigator.vibrate(60);
  if (!location.hash.startsWith('#/tagebuch')) location.hash = '#/tagebuch';
  setTimeout(() => { tbSuche = code; const s = document.getElementById('tb-suche'); if (s) { s.value = code; s.scrollIntoView({ block: 'start' }); } const t = document.getElementById('tb-treffer'); if (t) t.innerHTML = tbTreffer(); offOnlineSuche(code, true); toast('Barcode erkannt: ' + code); }, 150);
}

/* ---------- Ereignisse ---------- */
document.addEventListener('click', ev => {
  const b = ev.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a, v = b.dataset.v;
  switch (a) {
    case 'tb-zeitraum': tbZeitraum = Number(v) || 30; route(); break;
    case 'off-suche': offSuchen(); break;
    case 'off-uebernehmen': offUebernehmen(); break;
    case 'tb-slot': tbSlot = v; route(); break;
    case 'tb-edit': tbEdit = v; route(); break;
    case 'tb-edit-ab': tbEdit = null; route(); break;
    case 'tb-tag': tbKopieVon = null; break;
    case 'tb-fokus': { const ad = $('#tb-add'); if (ad && !ad.open) { ad.open = true; tbAddOffen = tbDatum; } const s = $('#tb-suche'); if (s) { s.scrollIntoView({ block: 'start', behavior: 'smooth' }); setTimeout(() => s.focus(), 250); } break; }
    case 'tb-suche-setzen': { tbSuche = v; const s = $('#tb-suche'); if (s) s.value = v; const t = $('#tb-treffer'); if (t) t.innerHTML = tbTreffer(); offOnlineSuche(v); break; }
    case 'tb-kopie-vorschau': tbKopieVon = { slot: v || '' }; route(); { const p = $('#tb-kopie-form'); if (p) p.scrollIntoView({ block: 'center' }); } break;
    case 'tb-kopie-ab': tbKopieVon = null; route(); break;
    case 'tb-korb-add': { const t = b.dataset.t; const eingabe = Number(String(($(`[data-gramm="${v}"]`) || {}).value || '').replace(',', '.')); let k = null;
      if (t === 'rezept') { const r = R[v]; if (r) k = { name: kurztitel(r.titel), menge: Number(b.dataset.p) || 1, einheit: 'Portion(en)' }; }
      else if (t === 'lm') { const z = Z[v]; if (z) k = { name: z.name, menge: eingabe > 0 ? eingabe : 100, einheit: ($(`[data-einheit="${v}"]`) || {}).value || 'g' }; }
      else if (t === 'marke') { const p = PRODUKT(v); if (p) k = { name: markeName(p), menge: eingabe > 0 ? eingabe : 100, einheit: p.bezug === '100ml' ? 'ml' : 'g' }; }
      else { const l = (D.lebensmittel || []).find(x => x.id === v); if (l) k = { name: l.name, menge: eingabe > 0 ? eingabe : (l.portion || 100), einheit: l.bezug === '100ml' ? 'ml' : 'g' }; }
      if (!k) return; tbKorb.push(Object.assign({ typ: t, id: v }, k)); korbNeuZeichnen(); toast(`${k.name} auf der Sammelliste`); break; }
    case 'off-jetzt': { if (offOnline.status === 'fehler' && !istBarcode(String(tbSuche || '').trim())) offOnline.host++;   // manuell: anderer Server
      offOnlineSuche(tbSuche, true); break; }
    case 'off-neu': offOnlineSuche(tbSuche, 'neu'); break;
    case 'off-alt': { const a = offOnline.alt; if (!a) break; offOnline.status = 'ok'; offOnline.treffer = a.d; offOnline.cache = new Date(a.t).toLocaleDateString('de-DE'); offOnlineZeichnen(); break; }
    case 'tr-art-bestaetigen': { if (!['kraft', 'ausdauer'].includes(v)) break; const tr = trainingAngaben(D.einstellungen.person || {});
      aendere(v === 'kraft' ? 'Als Krafttraining gespeichert – Rückgängig möglich' : 'Als Ausdauer gespeichert – Rückgängig möglich', d => { const pp = Object.assign({}, d.einstellungen.person); pp.training_art = v; pp.training_einheiten = tr.n; pp.training_minuten = tr.min || 60; if (v === 'kraft') pp.kraft = true; d.einstellungen.person = pp; }, { mitUndo: true }); break; }
    case 'off-eintragen': case 'off-liste': case 'off-merken': { const p = offOnline.treffer.find(x => x.code === v); if (!p) return;
      // Sehr unplausible Community-Daten: erst nach ausdrücklicher Bestätigung übernehmen (Werte bleiben unverändert, der Hinweis wird mitgespeichert)
      const krit = arr(p.hinweise).filter(h => /widersprüchlich|fehlerhaft|passen nicht/.test(h)); if (krit.length && !bestaetigt(`Die Online-Daten zu „${p.name || p.code}“ sind widersprüchlich: ${krit.join('; ')}.\n\nTrotzdem übernehmen? Besser: Werte vom Etikett als eigenes Produkt eintragen.`, { jaText: 'Trotzdem übernehmen' })) return; const inp = $(`[data-gramm="off-${v}"]`); const menge = Number(String((inp || {}).value || '').replace(',', '.')) || p.portion || 100; let l;
      if (a === 'off-eintragen') { if (!(menge > 0)) { toast('Bitte eine Menge eingeben'); return; } aendere(`${p.name} eingetragen – Produkt mit Quelle gespeichert`, d => { l = offProduktUebernehmen(d, p); d.tagebuch.push(eigenerEintrag(l, menge)); }); break; }
      aendere(null, d => { l = offProduktUebernehmen(d, p); }, { neuZeichnen: false });
      if (a === 'off-liste') { tbKorb.push({ typ: 'eigen', id: l.id, name: l.name + (l.marke ? ' (' + l.marke + ')' : ''), menge, einheit: l.bezug === '100ml' ? 'ml' : 'g' }); korbNeuZeichnen(); toast(`${l.name} auf der Sammelliste`); }
      else aendere(`${l.name} als Standardprodukt gemerkt – wird nie automatisch gebucht`, d => { d.standardprodukte = (d.standardprodukte || []).filter(s => !(s.typ === 'eigen' && s.id === l.id)); d.standardprodukte.push({ typ: 'eigen', id: l.id, menge, einheit: l.bezug === '100ml' ? 'ml' : 'g' }); }, { neuZeichnen: false });
      { const tr = $('#tb-treffer'); if (tr) tr.innerHTML = tbTreffer(); const sl = $('#tb-standard'); if (sl) sl.innerHTML = standardListeHtml(); offOnlineZeichnen(); } break; }
    case 'produkt-neu-vorbelegt': { const q = offOnline.q || tbSuche; produktVorbelegung = istBarcode(q) ? { gtin: q } : { name: q }; location.hash = '#/produkte/neu'; break; }
    // Aus einer Warnung direkt zur Etikettkorrektur: Online-Werte als Entwurf vorbelegen, du prüfst sie am Etikett; nichts wird still übernommen
    case 'off-korrigieren': { const p = offOnline.treffer.find(x => x.code === v); if (!p) return; produktVorbelegung = { name: p.name || '', marke: p.marke || '', gtin: p.code, bezug: p.bezug || '100g', naehr: Object.assign({}, p.naehr), quelle_art: 'etikett', pruefstatus: 'ungeprueft', notiz: 'Vorbelegt mit Online-Daten (Auffälligkeiten: ' + arr(p.hinweise).join('; ') + ') – bitte jeden Wert mit dem Etikett vergleichen.' }; location.hash = '#/produkte/neu'; break; }
    case 'etikett-weg': etikettFoto = null; { const vs = $('#etikett-vorschau'); if (vs) vs.innerHTML = '<p class="leise klein">Foto wird beim Speichern entfernt.</p>'; } break;
    case 'scan-start': scannerOeffnen(); break;
    case 'scan-zu': { const dl = document.getElementById('scanner'); if (dl && dl.open) dl.close(); scannerStoppen(); break; }
    case 'scan-manuell': { const c = String(($('#scan-manuell') || {}).value || '').replace(/\D/g, ''); if (!gtinPruefziffer(c)) { toast('Bitte eine gültige Barcode-Nummer (8 oder 13 Ziffern) eingeben'); return; } scanErgebnis(c); break; }
    case 'tb-art': tbArt = v || 'alle'; { const t = $('#tb-treffer'); if (t) t.innerHTML = tbTreffer(); } break;
    case 'tb-menge-setzen': { const inp = $(`[data-gramm="${v}"]`); if (inp) { inp.value = b.dataset.m; inp.focus(); } const se = b.dataset.e && $(`[data-einheit="${v}"]`); if (se) se.value = b.dataset.e;
      b.parentElement && b.parentElement.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false')); break; }
    case 'tb-wie-gestern': { const von = plusTage(tbDatum || heute(), -1), nach = tbDatum || heute(); const quelle = D.tagebuch.filter(e => e.datum === von && !e.geplant && eintragSlot(e) === v);
      if (!quelle.length) return; aendere(`${SLOT_NAME[v]} wie gestern eingetragen (${quelle.length} ${quelle.length === 1 ? 'Teil' : 'Teile'})`, d => { quelle.forEach(e => d.tagebuch.push(eintragKopie(e, nach, v))); }); break; }
    case 'tb-standard-merken': { const t = b.dataset.t; const inp = $(`[data-gramm="${v}"]`); const menge = Number(String((inp || {}).value || '').replace(',', '.')) || 100; const ein = ($(`[data-einheit="${v}"]`) || {}).value; const dat = korbEintragDaten(t, v); if (!dat) return;
      aendere(`${dat.name} als Standardprodukt gemerkt (${zahlDE(menge)} ${ein || dat.einheit}) – wird nie automatisch gebucht`, d => { d.standardprodukte = (d.standardprodukte || []).filter(s => !(s.typ === t && s.id === v)); d.standardprodukte.push({ typ: t, id: v, menge, einheit: ein || dat.einheit }); }, { neuZeichnen: false }); { const tr = $('#tb-treffer'); if (tr) tr.innerHTML = tbTreffer(); const sl = $('#tb-standard'); if (sl) sl.innerHTML = standardListeHtml(); } break; }
    case 'tb-standard-weg': { const t = b.dataset.t; aendere('Aus den Standardprodukten entfernt', d => { d.standardprodukte = (d.standardprodukte || []).filter(s => !(s.typ === t && s.id === v)); }, { neuZeichnen: false }); { const tr = $('#tb-treffer'); if (tr) tr.innerHTML = tbTreffer(); const sl = $('#tb-standard'); if (sl) sl.innerHTML = standardListeHtml(); } break; }
    case 'tb-standard-liste': { const s = standardFuer(b.dataset.t, v); const dat = s && korbEintragDaten(s.typ, s.id); if (!dat) return; tbKorb.push({ typ: s.typ, id: s.id, name: dat.name, menge: s.menge, einheit: s.einheit || dat.einheit }); korbNeuZeichnen(); const k = $('#tb-korb'); if (k) k.scrollIntoView({ block: 'nearest' }); toast(`${dat.name} auf der Sammelliste – Menge änderbar`); break; }
    case 'tb-korb-weg': tbKorb.splice(Number(v), 1); korbNeuZeichnen(); break;
    case 'tb-korb-leeren': tbKorb = []; tbKorbName = ''; korbNeuZeichnen(); break;
    case 'tb-korb-buchen': { const liste = tbKorb.filter(k => k.menge > 0); if (!liste.length) { toast('Bitte Mengen größer als 0 eingeben'); return; }
      const name = b.dataset.merken ? (prompt('Name der Mahlzeit (z. B. „Quark-Bowl“ oder „Whey-Shake“):', tbKorbName || '') || '').trim() : ''; if (b.dataset.merken && !name) return; tbKorb = []; tbKorbName = '';
      aendere(`${liste.length} ${liste.length === 1 ? 'Eintrag' : 'Einträge'} eingetragen${name ? ` – als „${name}“ gemerkt` : ''}`, d => { const neu = []; liste.forEach(k => { const e = korbEintragBerechnen(k); if (e) { d.tagebuch.push(e); neu.push(e); } });
        if (name) (d.mahlzeiten = d.mahlzeiten || []).push({ id: uid('mzl'), name: name.slice(0, 40), erstellt: heute(), eintraege: neu.map(e => { const c = JSON.parse(JSON.stringify(e)); delete c.id; delete c.datum; delete c.zeit; return c; }) }); }); break; }
    case 'tb-slot-kopie': { const quelle = D.tagebuch.filter(e => e.datum === tbDatum && eintragSlot(e) === v);
      aendere(`${SLOT_NAME[v]} auf heute kopiert (${quelle.length})`, d => { quelle.forEach(e => d.tagebuch.push(eintragKopie(e, heute(), v))); }); break; }
    case 'tb-slot-merken': { const quelle = D.tagebuch.filter(e => e.datum === tbDatum && eintragSlot(e) === v); const name = (prompt('Name der Mahlzeit (z. B. „Mein Frühstück“):', SLOT_NAME[v]) || '').trim(); if (!name) return;
      aendere('Eigene Mahlzeit gespeichert', d => { (d.mahlzeiten = d.mahlzeiten || []).push({ id: uid('mzv'), name: name.slice(0, 40), slot: v, eintraege: quelle.map(e => { const n = JSON.parse(JSON.stringify(e)); delete n.id; delete n.datum; delete n.kochprotokoll; return n; }), erstellt: heute() }); }); break; }
    case 'tb-mz-buchen': { const m = (D.mahlzeiten || []).find(x => x.id === v); if (!m) return; const slot = tbSlot || m.slot;
      aendere(`${m.name} eingetragen (${m.eintraege.length} Teile)`, d => { m.eintraege.forEach(e => d.tagebuch.push(eintragKopie(e, tbDatum || heute(), slot))); }); break; }
    case 'tb-mz-weg': { const m = (D.mahlzeiten || []).find(x => x.id === v); if (!m || !bestaetigt(`Eigene Mahlzeit „${m.name}“ löschen? Gebuchte Einträge bleiben.`)) return; aendere('Eigene Mahlzeit gelöscht', d => { d.mahlzeiten = d.mahlzeiten.filter(x => x.id !== v); }); break; }
    case 'produkt-weg': { const p = (D.lebensmittel || []).find(x => x.id === v); if (!p || !bestaetigt(`„${p.name}“ aus deinen Produkten entfernen? Gebuchte Einträge behalten ihre Werte; Rückgängig ist möglich.`)) return; aendere('Produkt entfernt', d => { d.lebensmittel = d.lebensmittel.filter(x => x.id !== v); }, { neuZeichnen: false }); location.hash = '#/produkte'; break; }
  }
});
document.addEventListener('input', ev => { const i = ev.target.dataset ? ev.target.dataset.korb : undefined; if (i != null && tbKorb[i]) tbKorb[i].menge = Number(String(ev.target.value).replace(',', '.')) || 0; });
// Summe nach Mengenänderung neu berechnen (beim Verlassen des Felds, damit die Eingabe nicht unterbrochen wird)
document.addEventListener('change', ev => { const i = ev.target.dataset ? ev.target.dataset.korb : undefined; if (i != null && tbKorb[i]) korbWerteAktualisieren(); });
document.addEventListener('click', ev => { const b = ev.target.closest('[data-a="tb-kopie-alle"], [data-a="tb-kopie-werktage"]'); if (!b) return; const f = $('#tb-kopie-form'); if (!f) return;
  f.querySelectorAll('input[name="ziel"]').forEach(x => { const wt = new Date(x.value + 'T12:00:00').getDay(); x.checked = b.dataset.a === 'tb-kopie-alle' ? true : wt >= 1 && wt <= 5; }); });
document.addEventListener('submit', ev => {
  const f = ev.target; if (f.id !== 'tb-kopie-form') return; ev.preventDefault();
  const grenze = plusTage(heute(), PLAN_TAGE);
  const ziele = [...new Set([...f.querySelectorAll('input[name="ziel"]:checked')].map(x => x.value).concat(f.ziel_frei && f.ziel_frei.value ? [f.ziel_frei.value] : []))].filter(t => /^\d{4}-\d\d-\d\d$/.test(t)).sort();
  const ids = [...f.querySelectorAll('input[name="e"]:checked')].map(x => x.value);
  if (!ziele.length) { toast('Bitte mindestens einen Zieltag wählen'); return; }
  if (ziele.some(t => t > grenze)) { toast(`Planen geht bis ${datumDE(grenze)}`); return; }
  if (!ids.length) { toast('Bitte mindestens einen Eintrag auswählen'); return; }
  const knopf = f.querySelector('[type="submit"]'); if (knopf.disabled) return; knopf.disabled = true;
  const quelle = D.tagebuch.filter(e => ids.includes(e.id)); tbKopieVon = null;
  const plan = ziele.filter(t => t > heute()).length;
  aendere(`${quelle.length} ${quelle.length === 1 ? 'Eintrag' : 'Einträge'} auf ${ziele.length === 1 ? (ziele[0] === heute() ? 'heute' : datumDE(ziele[0])) : ziele.length + ' Tage'} übertragen${plan ? ' (als Plan)' : ''}`, d => { ziele.forEach(z => quelle.forEach(e => { const n = eintragKopie(e, z, eintragSlot(e)); n.zeit = e.zeit || n.zeit; d.tagebuch.push(n); })); });
});
document.addEventListener('submit', ev => {
  const f = ev.target; if (!f.dataset || !f.dataset.tbEdit) return; ev.preventDefault();
  const id = f.dataset.tbEdit; const menge = Number(String(f.menge.value).replace(',', '.'));
  if (!(menge > 0)) { toast('Bitte eine Menge größer als 0 eingeben'); return; }
  tbEdit = null;
  aendere('Eintrag geändert', d => { const e = d.tagebuch.find(x => x.id === id); if (!e) return; const istPortion = e.einheit === 'Portion' || !e.einheit; const alt = istPortion ? (e.portionen || 1) : (e.gramm || 100);
    const q = istPortion && e.restportion ? d.restportionen.find(x => x.id === e.restportion) : null; if (q) { const diff = menge - alt; if (diff > q.portionen) { toast('So viel ist von der Restportion nicht mehr übrig'); return; } q.portionen = Math.round((q.portionen - diff) * 100) / 100; }
    eintragSkalieren(e, menge / alt); if (istPortion) e.portionen = menge; else e.gramm = menge; e.mahlzeit = f.slot.value; if (f.zeit.value) e.zeit = f.zeit.value;
    const nd = f.datum && f.datum.value; if (/^\d{4}-\d\d-\d\d$/.test(nd) && nd !== e.datum && nd <= plusTage(heute(), PLAN_TAGE) && !e.restportion) e.datum = nd;   // geplante Einträge bleiben geplant, bis sie bestätigt werden
    e.bearbeitet = new Date().toISOString(); });
});

/* =================== 2.32: Preiserfassung, Kosten je Eintrag, Vorlagen, „Woche füllen“, „Was fehlt heute noch?“ =================== */
const HAENDLER_WAHL = [['rewe', 'REWE'], ['edeka', 'Edeka'], ['aldi', 'Aldi Süd'], ['aldi_nord', 'Aldi Nord'], ['lidl', 'Lidl'], ['kaufland', 'Kaufland'], ['netto', 'Netto'], ['penny', 'Penny'], ['andere', 'Sonstige']];
// 2.36: kein fest vorgewählter Händler – zuletzt genutzter, sonst der häufigste in den eigenen Preisen, sonst keiner
const haendlerName = k => (HAENDLER_WAHL.find(x => x[0] === k) || [k, String(k || '').charAt(0).toUpperCase() + String(k || '').slice(1)])[1];
function haendlerMitPreisen() { return [...new Set(preise().filter(p => !p.ersetzt).map(p => String(p.haendler || '').toLowerCase()).filter(Boolean))]; }
function standardHaendler() { const l = (D.preise_einst || {}).letzter_haendler; if (l) return l; const z = {}; preise().forEach(p => { z[p.haendler] = (z[p.haendler] || 0) + 1; }); return Object.keys(z).sort((a, b) => z[b] - z[a])[0] || ''; }
// Markt je Händler kommt nur aus deinen eigenen (privaten) Preisen – nie aus den App-Dateien
const marktVon = h => { const p = preise().filter(x => x.haendler === h && x.markt).sort((a, b) => String(b.datum).localeCompare(String(a.datum)))[0]; return p ? p.markt : ''; };
const einheitKurz = e => e === 'Stück' || e === 'stk' ? 'stk' : e === 'ml' ? 'ml' : 'g';
function preisZielInfo(t, id) {
  if (t === 'eigen') { const l = arr(D.lebensmittel).find(x => x.id === id); if (!l) return null; return { t, id, ref: 'lm:' + id, zutat: l.zutat || null, name: [l.marke, l.name].filter(Boolean).join(' '), packung: l.packung || '', einheit: einheitKurz(l.packung_einheit || (l.bezug === '100ml' ? 'ml' : 'g')) }; }
  if (t === 'marke') { const p = arr(K.produkte).find(x => x.id === id); if (!p) return null; return { t, id, ref: 'prod:' + id, zutat: p.zutat || null, name: [p.marke, p.name, p.variante].filter(Boolean).join(' '), packung: p.packung || '', einheit: einheitKurz(p.packung_einheit || 'g') }; }
  const z = Z[id]; if (!z) return null; return { t: 'lm', id, ref: null, zutat: id, name: z.name, packung: '', einheit: 'g' };
}
// Preisverlauf: letzter Preis, günstigster der letzten 90 Tage (je Einheit), Angebot, „alt“ ab 60 Tagen
function preisVerlauf(info) {
  const l = preise().filter(p => !p.ersetzt && (info.ref ? p.ref === info.ref : (p.zutat === info.zutat && !p.ref)) && Number(p.preis) > 0 && Number(p.packung) > 0).sort((a, b) => String(b.datum).localeCompare(String(a.datum)));
  if (!l.length) return null; const grenze = plusTage(heute(), -90); const g90 = l.filter(p => String(p.datum) >= grenze).sort((a, b) => a.preis / a.packung - b.preis / b.packung)[0] || null;
  return { letzter: l[0], guenstig90: g90, anzahl: l.length, alt: -tageBis(l[0].datum) > PREIS_ALT_TAGE };
}
const preisKurz = p => `${eur(Number(p.preis))} / ${zahlDE(p.packung)} ${p.einheit === 'stk' ? 'Stück' : esc(p.einheit || 'g')} · ${esc({ rewe: 'REWE', aldi: 'Aldi Süd', lidl: 'Lidl', kaufland: 'Kaufland', esn: 'ESN' }[p.haendler] || p.haendler || '')} · ${esc(datumDE(p.datum))}${p.angebot ? ` <span class="chip warn">Angebot${p.gueltig_bis ? ' bis ' + esc(datumDE(p.gueltig_bis)) : ''}</span>` : ''}`;
function preisVerlaufHtml(info) { const v = preisVerlauf(info); if (!v) return '<p class="leise klein">Noch kein Preis gespeichert.</p>';
  return `<p class="klein" style="margin:.2em 0">Zuletzt: ${preisKurz(v.letzter)}${v.alt ? ' <span class="chip warn">alt</span>' : ''}</p>${v.guenstig90 && v.guenstig90 !== v.letzter ? `<p class="klein" style="margin:.2em 0">Günstigster (90 Tage): ${preisKurz(v.guenstig90)}</p>` : ''}<p class="leise klein" style="margin:.2em 0">${v.anzahl} ${v.anzahl === 1 ? 'Preis' : 'Preise'} gespeichert.</p>`; }
let preisZiel = null;
function preisDlgOeffnen(t, id) {
  const info = preisZielInfo(t, id); if (!info) return; preisZiel = info;
  const h = standardHaendler(); const v = preisVerlauf(info);
  const pack = info.packung || (v ? v.letzter.packung : ''); const einh = v ? v.letzter.einheit || info.einheit : info.einheit;
  let dlg = document.getElementById('preis-dlg'); if (!dlg) { dlg = document.createElement('dialog'); dlg.id = 'preis-dlg'; dlg.className = 'anl'; document.body.appendChild(dlg); }
  dlg.innerHTML = `<div class="anl-kopf"><div><h2 style="margin:0">Preis eintragen</h2><p class="anl-variante">${esc(info.name)}</p></div><button type="button" class="anl-zu" data-a="preis-dlg-zu" aria-label="Schließen">✕</button></div>
    <form id="preis-dlg-form" class="anl-inhalt"><fieldset class="tage-wahl"><legend class="klein">Händler</legend><div class="chips-wrap">${HAENDLER_WAHL.map(([k, n]) => `<label class="filterchip"><input type="radio" name="haendler" value="${k}" required ${k === h ? 'checked' : ''}> ${n}</label>`).join('')}</div>${marktVon(h) ? `<p class="leise klein" id="preis-markt">Markt: ${esc(marktVon(h))}</p>` : ''}</fieldset>
      <div class="zeile"><label class="feld"><span>Preis €</span><input name="preis" type="text" inputmode="decimal" autocomplete="off" required placeholder="z. B. 1,19" style="width:7em"></label>
        <label class="feld"><span>Packung</span><input name="packung" type="text" inputmode="decimal" value="${esc(pack)}" required style="width:6em"></label>
        <label class="feld"><span>Einheit</span><select name="einheit">${[['g', 'g'], ['ml', 'ml'], ['stk', 'Stück']].map(([k, n]) => `<option value="${k}" ${einh === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>
      <p class="klein" id="preis-grund" aria-live="polite"></p>
      <div class="zeile"><label><input type="checkbox" name="angebot"> Angebot</label><label class="feld"><span>gültig bis (optional)</span><input type="date" name="gueltig_bis" min="${heute()}"></label></div>
      <details class="klein"><summary>Bisherige Preise</summary>${preisVerlaufHtml(info)}</details>
      <div class="knopfreihe"><button class="haupt" type="submit">Preis speichern</button><button type="button" class="still" data-a="preis-dlg-zu">Abbrechen</button></div>
      <p class="leise klein">Datum: heute. Gespeichert wird nur auf diesem Gerät, im Export enthalten.</p></form>`;
  if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
  const f = document.getElementById('preis-dlg-form'); const grund = () => { const pr = dezimal(f.preis.value), pk = dezimal(f.packung.value); const e = f.einheit.value; const el = document.getElementById('preis-grund'); if (el) el.textContent = pr > 0 && pk > 0 ? `Grundpreis: ${eur(e === 'stk' ? pr / pk : pr / pk * 1000)} je ${e === 'stk' ? 'Stück' : e === 'ml' ? 'Liter' : 'kg'}` : ''; };
  f.addEventListener('input', grund); setTimeout(() => f.preis.focus(), 50);
  f.addEventListener('change', e => { if (e.target.name !== 'haendler') return; let el = document.getElementById('preis-markt'); const m = marktVon(e.target.value); if (!el) { el = document.createElement('p'); el.id = 'preis-markt'; el.className = 'leise klein'; f.querySelector('fieldset').appendChild(el); } el.textContent = m ? 'Markt: ' + m : ''; });
}
const dezimal = v => { const n = Number(String(v || '').trim().replace(/\s/g, '').replace(',', '.')); return isFinite(n) ? n : NaN; };
function preisEintragNeu(info, o) {   // o: { haendler, preis, packung, einheit, angebot, gueltig_bis, quelle }
  const p = { id: uid('preis'), zutat: info.zutat || null, name: info.name, haendler: o.haendler, preis: Math.round(o.preis * 100) / 100, packung: o.packung, einheit: o.einheit, datum: heute(), quelle: o.quelle || 'eigene Erfassung', angebot: !!o.angebot, gueltig_bis: o.angebot && o.gueltig_bis ? o.gueltig_bis : null, erfasst: heute() };
  if (info.ref) p.ref = info.ref; const m = marktVon(o.haendler); if (m) p.markt = m; return p;
}
document.addEventListener('submit', ev => { if (ev.target.id !== 'preis-dlg-form' || !preisZiel) return; ev.preventDefault(); const f = ev.target;
  const pr = dezimal(f.preis.value), pk = dezimal(f.packung.value); if (!(pr > 0)) { toast('Bitte einen Preis eingeben'); return; } if (!(pk > 0)) { toast('Bitte die Packungsgröße eingeben'); return; }
  const info = preisZiel; const h = (f.querySelector('input[name=haendler]:checked') || {}).value || 'andere';
  const p = preisEintragNeu(info, { haendler: h, preis: pr, packung: pk, einheit: f.einheit.value, angebot: f.angebot.checked, gueltig_bis: f.gueltig_bis.value });
  const dlg = document.getElementById('preis-dlg'); if (dlg && dlg.open) dlg.close(); preisZiel = null;
  aendere(`Preis gespeichert: ${eur(p.preis)} (${p.angebot ? 'Angebot' : 'regulär'}) – Rückgängig möglich`, d => { d.preise = arr(d.preise); d.preise.push(p); d.preise_einst = Object.assign({}, d.preise_einst, { letzter_haendler: h });
    if (info.t === 'eigen') { const l = arr(d.lebensmittel).find(x => x.id === info.id); if (l && !p.angebot) { l.preis = p.preis; l.preis_datum = p.datum; l.haendler = { rewe: 'REWE', aldi: 'Aldi Süd', lidl: 'Lidl', kaufland: 'Kaufland' }[h] || l.haendler; if (!l.packung) { l.packung = p.packung; l.packung_einheit = p.einheit === 'stk' ? 'Stück' : p.einheit; } } } }); });

/* ---------- Kosten je Tagebuch-Eintrag (mit dem günstigsten bekannten Preis bzw. nur einem Händler) ---------- */
function eintragKosten(e, nur) {
  if (!e || e.restportion) return { k: 0, offen: false };
  const einh = e.einheit === 'ml' ? 'ml' : 'g'; const menge = Number(e.gramm) || 0;
  const unit = q => { const pr = planPreis(q, nur); return pr ? pr.preis / pr.packung : null; };
  if (e.rezept && R[e.rezept] && e.einheit === 'Portion') { const r = R[e.rezept]; const f = faktor(r, Number(e.portionen) || 1); let k = 0, offen = false;
    r.zutaten.forEach(z => { if (!z.zutat || z.menge == null || z.bedarf === 'optional' || z.bedarf === 'grundvorrat') return; const u = /^(g|ml)$/.test(z.einheit) ? unit({ zutat: z.zutat, einheit: z.einheit }) : null; if (u == null) offen = true; else k += u * z.menge * f; }); return { k, offen }; }
  if (!menge) return { k: null, offen: true };
  let u = null; if (e.lebensmittel) { const l = arr(D.lebensmittel).find(x => x.id === e.lebensmittel); u = unit({ lebensmittel: e.lebensmittel, zutat: l && l.zutat, einheit: einh }); }
  else if (e.produkt) { const p = arr(K.produkte).find(x => x.id === e.produkt); u = unit({ produkt: e.produkt, zutat: p && p.zutat, einheit: einh }); }
  else if (e.zutat) u = unit({ zutat: e.zutat, einheit: einh });
  return u == null ? { k: null, offen: true } : { k: u * menge, offen: false };
}
function vorlageKosten(m, nur) { let k = 0, offen = 0; arr(m.eintraege).forEach(e => { const x = eintragKosten(e, nur); if (x.k == null || x.offen) offen++; if (x.k != null) k += x.k; }); return { k, offen }; }
const vorlageWerte = m => arr(m.eintraege).reduce((a, e) => ({ kcal: a.kcal + (Number(e.naehr && e.naehr.kcal) || 0), protein: a.protein + (Number(e.naehr && e.naehr.protein) || 0), fett: a.fett + (Number(e.naehr && e.naehr.fett) || 0), ballaststoffe: a.ballaststoffe + (Number(e.naehr && e.naehr.ballaststoffe) || 0) }), { kcal: 0, protein: 0, fett: 0, ballaststoffe: 0 });
function tagKosten(tag) { let k = 0, offen = 0, n = 0; D.tagebuch.filter(e => e.datum === tag).forEach(e => { n++; const x = eintragKosten(e); if (x.k == null || x.offen) offen++; if (x.k != null) k += x.k; }); return { k, offen, n }; }
const kostenText = x => x.offen ? (x.k > 0 ? 'mind. ' + eur(x.k) : '?') : eur(x.k);

/* ---------- Vorlagen als Kacheln (Tippen = eintragen bzw. am Plan-Tag planen; „…“ = bearbeiten/löschen) ---------- */
/* ---------- 2.36 A2: Starter-Vorlagen aus den Mini-Mahlzeiten-Rezepten (gefiltert nach Ernährungsweise, Allergien, Abneigungen ab „meide ich“ und Geräten).
   Übernehmen legt eine Kopie an – danach frei änderbar; Rezeptänderungen wirken nicht nachträglich auf die Kopie ---------- */
function starterRezepte() { if (typeof K === 'undefined' || !K.rezepte) return []; const abn = D.einstellungen.abneigungen || {};
  return K.rezepte.filter(r => arr(r.meta.kategorien).includes('mini_protein') && r.naehrwerte && r.naehrwerte.pro_portion && r.naehrwerte.pro_portion.kcal != null
    && !rezeptPruefung(r).hart.length && !arr(geraeteFehlen(r)).length && !r.zutaten.some(z => Number(abn[z.zutat]) >= 2 && z.bedarf !== 'optional')); }
function starterVorlage(r) { const e = rezeptEintrag(r, 1, 'rezept'); delete e.id; delete e.datum; delete e.zeit; const kat = arr(r.meta.kategorien);
  const slots = arr(r.meta.passt_zu_mahlzeit).filter(s => WF_SLOTS.includes(s)); e.mahlzeit = slots[0] || 'snack';
  return { id: 'mzs-' + r.id, name: r.titel.slice(0, 40), slot: e.mahlzeit, slots: slots.length ? slots : ['vormittag', 'nachmittag', 'snack'], mitnehmen: kat.includes('mitnehmen'), kalt: kat.includes('kalt'), starter: r.id,
    quelle: `Starter-Vorlage aus dem Rezept „${r.titel}“ (Version ${r.meta.version || 1}) – Kopie, frei änderbar`, erstellt: heute(), version: 1, eintraege: [e] }; }
function starterHtml() {
  const l = starterRezepte(); const da = new Set(arr(D.mahlzeiten).map(m => m.id)); const alle = K.rezepte.filter(r => arr(r.meta.kategorien).includes('mini_protein')).length;
  return `<p class="klein"><a class="knopf still klein" href="#/tagebuch">${ico('zurueck', 'klein')} Tagebuch</a></p><h1>Starter-Vorlagen</h1>
  <p class="leise">Mini-Mahlzeiten aus dem Kochbuch (meist 2–10 Min., einige warme Gerichte bis 20 Min.; jeweils mindestens 25 g Protein). Gezeigt werden nur die, die zu deiner Ernährungsweise, deinen Allergien, Abneigungen und Geräten passen${alle > l.length ? ` – ${alle - l.length} weitere passen gerade nicht` : ''}. Übernehmen legt eine <b>Kopie</b> an, die du danach frei ändern kannst.</p>
  ${l.length ? `<form id="starter-form"><ul class="eintraege">${l.map(r => { const np = r.naehrwerte.pro_portion; const kat = arr(r.meta.kategorien); const pp = typeof portionsPreisText === 'function' ? portionsPreisText(r) : '';
    return `<li><label style="display:flex;gap:8px;align-items:flex-start;flex:1"><input type="checkbox" name="starter" value="${esc(r.id)}" ${da.has('mzs-' + r.id) ? 'disabled' : 'checked'}><span><b>${esc(r.titel)}</b>${da.has('mzs-' + r.id) ? ' <span class="chip">schon übernommen</span>' : ''}<br><span class="leise klein">${zahlDE(np.kcal)} kcal · ${zahlDE(np.protein)} g Protein${pp ? ' · ' + esc(pp) : ''}${kat.includes('mitnehmen') ? ' · zum Mitnehmen' : ''}${kat.includes('kalt') ? ' · kalt essbar' : ''} · passt zu ${esc(arr(r.meta.passt_zu_mahlzeit).filter(s => SLOT_NAME[s]).map(s => SLOT_NAME[s]).join(', ') || 'Snack')}</span></span></label><a class="knopf still klein" href="#/rezept/${esc(r.id)}">Rezept</a></li>`; }).join('')}</ul>
    <div class="knopfreihe"><button class="haupt" type="submit">Ausgewählte übernehmen</button><a class="knopf still" href="#/tagebuch">Abbrechen</a></div></form>` : '<p class="leer">Gerade passt keine Mini-Mahlzeit zu deinen Einstellungen (Ernährungsweise, Allergien, Abneigungen, Geräte).</p>'}`;
}
document.addEventListener('submit', ev => { const f = ev.target; if (f.id !== 'starter-form') return; ev.preventDefault();
  const ids = [...f.querySelectorAll('input[name=starter]:checked:not(:disabled)')].map(x => x.value); const neu = ids.map(id => K.rezepte.find(r => r.id === id)).filter(Boolean).map(starterVorlage);
  if (!neu.length) { toast('Nichts ausgewählt'); return; }
  aendere(`${neu.length} Starter-${neu.length === 1 ? 'Vorlage' : 'Vorlagen'} übernommen`, d => { d.mahlzeiten = arr(d.mahlzeiten); neu.forEach(m => { if (!d.mahlzeiten.some(x => x.id === m.id)) d.mahlzeiten.push(m); }); }, { neuZeichnen: false });
  location.hash = '#/tagebuch'; });
function vorlagenKachelnHtml() {
  const l = arr(D.mahlzeiten); if (!l.length) return starterRezepte().length && !(typeof nicoAn === 'function' && nicoAn()) ? `<h4>Deine Vorlagen</h4><p class="leise klein">Noch keine. Vorlagen trägst du mit einem Tipp ein, und „Woche füllen“ plant damit.</p><p><a class="knopf klein" href="#/produkte/starter">Mit Starter-Vorlagen beginnen</a></p>` : '';
  return `<h4>Deine Vorlagen</h4><div class="vorlagen-kacheln">${l.map(m => { const w = vorlageWerte(m); const c = vorlageKosten(m);
    return `<div class="vk"><button class="vk-haupt" data-a="tb-mz-buchen" data-v="${esc(m.id)}"><b>${esc(m.name)}</b><span class="vk-zahlen">${zahlDE(w.kcal)} kcal · ${zahlDE(w.protein)} g P · ${kostenText(c)}</span></button>
      ${aktionsMenue(`Aktionen für Vorlage ${m.name}`, [{ a: 'vk-bearbeiten', v: m.id, text: 'Bearbeiten' }, { a: 'tb-mz-weg', v: m.id, text: 'Löschen', gefahr: true }])}</div>`; }).join('')}</div>
    <p class="leise klein">€ je Portion mit dem günstigsten gespeicherten Preis; „mind.“ = für einzelne Teile fehlt ein Preis.${!(typeof nicoAn === 'function' && nicoAn()) && starterRezepte().some(r => !l.some(m => m.id === 'mzs-' + r.id)) ? ' · <a href="#/produkte/starter">Weitere Starter-Vorlagen</a>' : ''}</p>`;
}
/* ---------- Vorlage bearbeiten: Mengen ändern, Teil tauschen oder entfernen. Version + 1; gebuchte Einträge bleiben, wie sie sind ---------- */
function vorlageEditorHtml(m) {
  const eig = arr(D.lebensmittel);
  return `<p class="klein"><a class="knopf still klein" href="#/tagebuch">${ico('zurueck', 'klein')} Tagebuch</a></p><h1>Vorlage bearbeiten</h1>
  <p class="leise klein">Version ${esc(m.version || 1)}. Änderungen gelten nur für künftige Buchungen – schon eingetragene Mahlzeiten behalten ihre Werte.</p>
  <form id="vorlage-form" data-id="${esc(m.id)}"><label class="feld"><span>Name</span><input name="name" value="${esc(m.name)}" maxlength="40" required></label>
    <fieldset class="tage-wahl"><legend class="klein">Passt zu (für „Woche füllen“)</legend><div class="chips-wrap">${slotsAktiv().map(([k, n]) => `<label class="filterchip"><input type="checkbox" name="slots" value="${k}" ${vorlageSlots(m).includes(k) ? 'checked' : ''}> ${n}</label>`).join('')}</div></fieldset>
    ${hatBecher(m) ? '<p class="leise klein">Enthält Teile in ganzen Bechern – „Woche füllen“ skaliert diese Vorlage nicht; die Menge wählst du hier in Becher-Stufen.</p>' : `<label class="klein"><input type="checkbox" name="menge_fest" ${mengeFest(m) ? 'checked' : ''}> Menge fest – „Woche füllen“ skaliert diese Vorlage nie (z. B. Frühstück immer gleich)</label>`}
    <ul class="eintraege">${arr(m.eintraege).map((e, i) => { const portion = e.einheit === 'Portion'; const menge = portion ? e.portionen : e.gramm;
      return `<li><span><b>${esc(kurztitel(e.titel))}</b><br><span class="leise klein">${zahlDE(e.naehr && e.naehr.kcal || 0)} kcal · ${zahlDE(e.naehr && e.naehr.protein || 0, 1)} g P</span>
        ${portion ? '' : `<br><label class="feld"><span>Tauschen gegen</span><select name="tausch-${i}"><option value="">– unverändert –</option>${eig.filter(l => l.id !== e.lebensmittel && (l.bezug === '100ml' ? 'ml' : 'g') === (e.einheit === 'ml' ? 'ml' : 'g')).map(l => `<option value="${esc(l.id)}">${esc([l.marke, l.name].filter(Boolean).join(' '))}</option>`).join('')}</select></label>`}</span>
        <span class="tz-aktion"><label class="feld menge-feld"><span class="sr-only">Menge</span>${becherStufen(e).length ? `<select name="menge-${i}">${[...new Set([...becherStufen(e), Number(menge)])].sort((x, y) => x - y).map(g => `<option value="${g}" ${g === Number(menge) ? 'selected' : ''}>${g} (${zahlDE(g / e.becher_g, 1)} Becher)</option>`).join('')}</select>` : `<input name="menge-${i}" type="text" inputmode="decimal" value="${esc(menge)}" style="width:5em">`}</label><span class="einh">${portion ? 'Port.' : esc(e.einheit || 'g')}</span><label class="klein"><input type="checkbox" name="weg-${i}"> entfernen</label></span></li>`; }).join('')}</ul>
    <div class="knopfreihe"><button class="haupt" type="submit">Speichern</button><a class="knopf still" href="#/tagebuch">Abbrechen</a></div></form>`;
}
document.addEventListener('submit', ev => { const f = ev.target; if (f.id !== 'vorlage-form') return; ev.preventDefault(); const id = f.dataset.id; const m0 = arr(D.mahlzeiten).find(x => x.id === id); if (!m0) return;
  const neu = []; let fehler = '';
  m0.eintraege.forEach((e0, i) => { if (f['weg-' + i] && f['weg-' + i].checked) return; let e = JSON.parse(JSON.stringify(e0)); const portion = e.einheit === 'Portion'; const alt = portion ? (Number(e.portionen) || 1) : (Number(e.gramm) || 0);
    const menge = dezimal(f['menge-' + i].value); if (!(menge > 0)) { fehler = 'Bitte nur Mengen größer als 0 eingeben'; return; }
    const tausch = f['tausch-' + i] && f['tausch-' + i].value; if (tausch) { const l = arr(D.lebensmittel).find(x => x.id === tausch); if (l) { const n = eigenerEintrag(l, menge); delete n.id; delete n.datum; delete n.zeit; n.mahlzeit = e.mahlzeit; e = n; neu.push(e); return; } }
    if (alt && menge !== alt) { eintragSkalieren(e, menge / alt); if (portion) e.portionen = menge; else e.gramm = menge; } neu.push(e); });
  if (fehler) { toast(fehler); return; } if (!neu.length) { toast('Eine Vorlage braucht mindestens einen Teil – zum Löschen „…“ › löschen'); return; }
  aendere('Vorlage gespeichert – gebuchte Einträge bleiben unverändert', d => { const m = arr(d.mahlzeiten).find(x => x.id === id); const k = JSON.parse(JSON.stringify(m)); delete k.versionen;
    m.versionen = [...arr(m.versionen), Object.assign(k, { ersetzt_am: heute() })].slice(-5); m.name = f.name.value.trim().slice(0, 40) || m.name;
    const sl = [...f.querySelectorAll('input[name=slots]:checked')].map(x => x.value); if (sl.length) m.slots = sl;
    if (f.menge_fest) m.menge_fest = !!f.menge_fest.checked; m.eintraege = neu; m.version = (Number(m.version) || 1) + 1; m.geaendert = heute(); }, { neuZeichnen: false });
  location.hash = '#/tagebuch'; });

/* ---------- „Was fehlt heute noch?“: Rest zu den Zielen (gegessen + geplant) und 3 passende Vorlagen oder Teile, nach Passung und Preis ---------- */
// 2.34: Einzelteile einer Vorlage nur vorschlagen, wenn man sie allein sinnvoll isst – nie Öl, Fett, Honig, Sirup, Zucker, Gewürze, Saucen
const TEIL_NIE = /(öl\b|öl[ ,(]|oel|fett|butter|margarine|honig|sirup|zucker|salz|pfeffer|gewürz|gewuerz|sauce|soße|sosse|dressing|ketchup|senf|essig|brühe|bruehe|würz|wuerz)/i;
const TEIL_ALLEIN = /(banane|apfel|birne|beere|skyr|quark|joghurt|hüttenkäse|huettenkaese|milch|shake|riegel|ei\b|eier)/i;
function teilAlleinSinnvoll(e) { const n = `${e.titel || ''} ${e.zutat ? ((typeof Z !== 'undefined' && Z[e.zutat]) || {}).name || e.zutat : ''}`; if (TEIL_NIE.test(n)) return false;
  if ((D.einstellungen.nur_topping || {})[eintragZutat(e)]) return false; /* 2.48: z. B. Knusper-Müsli nur als Topping – keine eigene Portion vorschlagen */ return (Number(e.naehr && e.naehr.protein) || 0) >= 5 || TEIL_ALLEIN.test(n); }
function wasFehltKandidaten(restK, restP) {
  const k = []; const gesehen = new Set();
  arr(D.mahlzeiten).forEach(m => { const w = vorlageWerte(m); k.push({ art: 'mz', id: m.id, name: m.name, kcal: w.kcal, protein: w.protein, kosten: vorlageKosten(m), mag: typeof ekMagVorlage === 'function' && ekMagVorlage(m) });
    arr(m.eintraege).forEach((e, i) => { const key = (e.zutat || e.lebensmittel || e.produkt || e.titel) + '|' + (e.gramm || e.portionen); if (gesehen.has(key) || m.eintraege.length < 2 || !teilAlleinSinnvoll(e)) return; gesehen.add(key);
      const x = eintragKosten(e); k.push({ art: 'teil', id: m.id, i, name: `${kurztitel(e.titel)} ${e.einheit === 'Portion' ? zahlDE(e.portionen, 1) + ' Port.' : zahlDE(e.gramm) + ' ' + (e.einheit || 'g')}`, kcal: Number(e.naehr && e.naehr.kcal) || 0, protein: Number(e.naehr && e.naehr.protein) || 0, kosten: { k: x.k || 0, offen: x.k == null }, mag: typeof ekMagZutat === 'function' && ekMagZutat(eintragZutat(e)) }); }); });
  const score = c => { const dp = restP > 0 ? Math.abs(restP - c.protein) / restP : c.protein / 40; const dk = Math.abs(restK - c.kcal) / Math.max(restK, 300); const ueber = restK > 0 && c.kcal > restK * 1.1 + 100 ? 1 : 0; return dp + 0.5 * dk + ueber - (c.mag ? 0.08 : 0); };   // 2.46: 
  return k.filter(c => c.protein > 0 || restP <= 0).map(c => Object.assign(c, { s: score(c) })).sort((a, b) => a.s - b.s || (a.kosten.k || 0) - (b.kosten.k || 0)).slice(0, 3);
}
function wasFehltHtml(tag, s, sp, ziele) {
  if (!ziele || !(Number(ziele.kcal) > 0) || !(Number(ziele.protein) > 0) || !arr(D.mahlzeiten).length) return '';
  const restK = Math.round(Number(ziele.kcal) - s.kcal - sp.kcal), restP = Math.round(Number(ziele.protein) - s.protein - sp.protein);
  if (restP <= 0 && restK <= 50) return `<p class="was-fehlt klein"><b>Ziele mit ${sp.eintraege ? 'Plan' : 'Gegessenem'} erreicht.</b></p>`;
  if (restP <= 0 && restK < 200) return `<p class="was-fehlt klein"><b>Ziele mit ${sp.eintraege ? 'Plan' : 'Gegessenem'} fast erreicht</b> – Protein geschafft, noch ca. ${zahlDE(Math.round(restK / 10) * 10)} kcal Spielraum.</p>`;
  const l = wasFehltKandidaten(restK, restP); if (!l.length) return '';   // 2.45: ohne echten Vorschlag keine leere Zeile „–“
  return `<div class="was-fehlt"><p class="klein" style="margin:0"><b>Noch ${restP > 0 ? zahlDE(restP) + ' g Protein' : 'kein Protein'} · ${restK > 0 ? zahlDE(restK) + ' kcal' : 'keine kcal'}</b> <span class="leise">(gegessen + geplant)</span></p>
    <div class="was-fehlt-knoepfe">${l.map(c => `<button class="klein" ${c.art === 'mz' ? `data-a="tb-mz-buchen" data-v="${esc(c.id)}"` : `data-a="tb-teil" data-v="${esc(c.id)}" data-i="${c.i}"`}><b>${esc(c.name)}</b> <span class="leise">+${zahlDE(c.protein)} g P · ${zahlDE(c.kcal)} kcal · ${kostenText(c.kosten)}</span>${c.mag ? EK_MAG_CHIP : ''}</button>`).join('')}</div></div>`;
}

/* ---------- „Woche automatisch füllen“: je leerem Tag alle Kombinationen aus 3–6 Vorlagen prüfen, die günstigste wählen, die kcal ±5 % und Protein ≥ Ziel trifft ---------- */
const WT_KEY = ['so', 'mo', 'di', 'mi', 'do', 'fr', 'sa'];
function trainingstage() { const t = typeof trDaten === 'function' ? trDaten() : null; const p = t && arr(t.plaene).find(x => x.aktiv); return new Set(p ? arr(p.einheiten).map(e => e.tag).filter(Boolean) : ['mo', 'di', 'mi', 'do', 'fr']); }
const istShake = m => /shake/i.test(m.name) || arr(m.eintraege).some(e => e.produkt && /whey|protein/i.test(e.produkt));
/* 2.34: Wochenvorschlag mit harten Regeln statt Zuschlägen:
   - je Tag genau eine Vorlage je Mahlzeit (Frühstück, Mittag, Abend; dazu 0–2 Snacks), keine Vorlage doppelt am selben Tag
   - Mengen anpassen (Portion ×0,75 / 1 / 1,25 / 1,5) statt Doppelungen; gleiche Hauptmahlzeit höchstens an 2 Tagen hintereinander
   - Shake an Trainingstagen fest (wählbar), an Ruhetagen auf Wunsch keiner
   - Auswahl nach echten Kosten; fehlende Preise neutral geschätzt (Median € je g Protein), angezeigt werden nur echte Kosten („mind.“)
   - lieber ein Tag mit Hinweis „Ziel knapp verfehlt“ als unrealistische Mengen */
const WF_FAKTOREN = [0.75, 1, 1.25, 1.5];
const WF_SLOTS = ['fruehstueck', 'vormittag', 'mittag', 'nachmittag', 'abend', 'snack'];
function vorlageSlots(m) {
  const eig = arr(m.slots).filter(s => WF_SLOTS.includes(s)); if (eig.length) return eig;
  const s = m.slot || (arr(m.eintraege)[0] ? eintragSlot(m.eintraege[0]) : 'snack');
  if (s === 'mittag' || s === 'abend') return ['mittag', 'abend'];   // Hauptmahlzeiten dürfen mittags oder abends liegen
  if (s === 'snack' || s === 'vormittag' || s === 'nachmittag') return ['vormittag', 'nachmittag', 'snack'];   // Zwischenmahlzeiten sind tauschbar
  return [s];
}
// 2.35: „Menge fest (nicht skalieren)“ je Vorlage; ohne eigene Angabe gilt sie für reine Frühstücks-Vorlagen
function mengeFest(m) { return hatBecher(m) || m.menge_fest === true || (m.menge_fest !== false && vorlageSlots(m).every(s => s === 'fruehstueck')); }
// 2.36: Teile in ganzen Bechern (z. B. Quark 250/500 g, Skyr 500 g) – nie Bruchteile; solche Vorlagen skaliert „Woche füllen“ nicht
const hatBecher = m => arr(m && m.eintraege).some(e => Number(e.becher_g) > 0);
function becherStufen(e) { const b = Number(e.becher_g) || 0; if (!(b > 0)) return []; const s = arr(e.becher_stufen).map(Number).filter(x => x > 0 && x % b === 0); return s.length ? s : [b, 2 * b]; }
// 2.36: Zutat eines Eintrags – auch über ein eigenes Produkt oder ein Katalogprodukt
function eintragZutat(e) {
  if (!e) return null; if (e.zutat) return e.zutat;
  if (e.lebensmittel) { const l = arr(D.lebensmittel).find(x => x.id === e.lebensmittel); if (l && l.zutat) return l.zutat; }
  if (e.produkt) { const p = arr(K.produkte).find(x => x.id === e.produkt); if (p && p.zutat) return p.zutat; }
  return null;
}
// 2.36: persönliche Planungsregeln (kommen bei mir aus dem privaten Paket; ohne Angabe gelten nur die allgemeinen Regeln)
//   kcal_spanne [min, max] statt ±5 %, zutat_max_tag {zutat: g}, zutat_nur_slots {zutat: [slots]}, mitnehmen_slots [slots],
//   hauptzutat_max (eine Hauptzutat in höchstens n Mahlzeiten am Tag), einmal_taeglich [zutaten]; weiche Ziele Fett/Ballaststoffe für alle
function wfRegeln() { return Object.assign({ kcal_spanne: null, zutat_max_tag: {}, zutat_nur_slots: {}, mitnehmen_slots: [], hauptzutat_max: 0, einmal_taeglich: [], fett_min_anteil: 0.25, ballaststoffe_min: 30 }, (D.einstellungen && D.einstellungen.wf_regeln) || {}); }
// 2.36: Hinweis, wenn eine neue Buchung/Planung eine Tageshöchstmenge überschreitet (z. B. Hähnchen ≤ 200 g) – nur Hinweis, nichts wird verhindert
function tagesRegelHinweis(vorherIds) { try { const max = (D.einstellungen && D.einstellungen.wf_regeln && D.einstellungen.wf_regeln.zutat_max_tag) || {}; if (!Object.keys(max).length) return '';
  const neu = arr(D.tagebuch).filter(e => !vorherIds.has(e.id) && e.quelle_plan !== 'woche-fuellen'); const tage = [...new Set(neu.map(e => e.datum))]; const out = [];
  tage.forEach(t => { const gr = {}; arr(D.tagebuch).filter(e => e.datum === t && e.einheit !== 'Portion').forEach(e => { const z = eintragZutat(e); if (z && max[z] != null) gr[z] = (gr[z] || 0) + (Number(e.gramm) || 0); });
    Object.entries(gr).forEach(([z, g]) => { if (g > max[z] && neu.some(e => e.datum === t && eintragZutat(e) === z)) out.push(`Hinweis: ${zahlDE(g)} g ${(typeof Z !== 'undefined' && Z[z]) ? Z[z].name : z} am ${t === heute() ? 'heutigen Tag' : datumDE(t)} – deine Obergrenze ist ${zahlDE(max[z])} g`); }); });
  return out.join('; '); } catch (err) { return ''; } }
const istMitnehmen = m =>m.mitnehmen === true || arr(m.kategorien).includes('mitnehmen');
// Ergänzungs-Bausteine für niedrige Fett-/Ballaststoffwerte (weiche Ziele, nur Vorschlag)
const WF_ERGAENZUNG = { fett: [['zut-walnuesse', 20, 'g', '20 g Walnüsse'], ['zut-rapsoel', 10, 'ml', '10 ml Rapsöl'], ['zut-erdnussbutter', 15, 'g', '15 g Erdnussbutter']], ballaststoffe: [['zut-apfel', 150, 'g', '1 Apfel (150 g)'], ['zut-kiwi', 150, 'g', '2 Kiwis (150 g)'], ['zut-orange', 150, 'g', '1 Orange (150 g)'], ['zut-leinsamen', 10, 'g', '10 g Leinsamen']] };
function wocheFuellen(o) {
  const ziele = aktuelleZiele(); if (!ziele || !(Number(ziele.kcal) > 0) || !(Number(ziele.protein) > 0)) return { fehler: 'Für den Vorschlag braucht die App ein kcal- und ein Protein-Ziel (Profil › Ziele).' };
  const R0 = wfRegeln(); const K0 = Number(ziele.kcal), P0 = Number(ziele.protein); const abn = D.einstellungen.abneigungen || {};
  const kMin = R0.kcal_spanne ? Number(R0.kcal_spanne[0]) : K0 * 0.95, kMax = R0.kcal_spanne ? Number(R0.kcal_spanne[1]) : K0 * 1.05; const kMitte = (kMin + kMax) / 2;
  const tage = [...Array(o.tage || 7)].map((_, i) => plusTage(heute(), i)).filter(t => !D.tagebuch.some(e => e.datum === t));
  const train = trainingstage(); const nur = o.nurHaendler || (o.nurRewe ? 'rewe' : undefined); const fuenf = fuenfMahlzeiten();
  const topG = D.einstellungen.nur_topping || {};   // 2.48: „nur als Topping“ – Vorlagen mit deutlich mehr als der Topping-Menge nicht vorschlagen
  const V = (o.vorlagen || arr(D.mahlzeiten)).filter(m => !o.erlaubt || o.erlaubt.includes(m.id)).filter(m => !arr(m.eintraege).some(e => { const z = eintragZutat(e); return z && (Number(abn[z]) >= 2 || (topG[z] && e.einheit !== 'Portion' && Number(e.gramm) > topG[z] * 1.5)); }))
    .map(m => { const w = vorlageWerte(m); const c = vorlageKosten(m, nur); const gramm = {}; const haupt = new Set();
      arr(m.eintraege).forEach(e => { const z = eintragZutat(e); if (!z) return; if (e.einheit !== 'Portion') gramm[z] = (gramm[z] || 0) + (Number(e.gramm) || 0); if ((Number(e.naehr && e.naehr.protein) || 0) >= 10) haupt.add(z); });
      // 2.48: „seltener“ (z. B. Brokkoli bis 19.12.) – herabgestuft bis zum Datum, nicht ausgeschlossen
      const selten = arr(m.eintraege).map(e => seltenerBis(eintragZutat(e))).filter(Boolean).sort().pop() || '';
      return { m, selten, mag: typeof ekMagVorlage === 'function' && ekMagVorlage(m) ? 1 : 0, kcal: w.kcal, protein: w.protein, fett: w.fett, bal: w.ballaststoffe, k: c.k, offen: c.offen, shake: istShake(m), slots: vorlageSlots(m), fest: mengeFest(m), mit: istMitnehmen(m), gramm, haupt: [...haupt], gruppe: m.gruppe || m.id }; });
  if (!V.length) return { fehler: 'Keine Vorlage ausgewählt.' };
  const proG = V.filter(v => !v.offen && v.protein > 0 && v.k > 0).map(v => v.k / v.protein).sort((a, b) => a - b); const med = proG.length ? proG[Math.floor(proG.length / 2)] : 0.02;
  V.forEach(v => { v.kWahl = v.offen ? Math.max(v.k, med * v.protein) : v.k; });
  // fester Shake an Trainingstagen (2.35): Standard-Shake oder gleichwertiger mit Preis; bei 5 Mahlzeiten belegt er den Nachmittag
  const shakeFest = o.shakeFest !== false; const alleShakes = V.filter(v => v.shake); const std = alleShakes.find(v => /nach dem training/i.test(v.m.name)) || alleShakes[0];
  const gleichwertig = std ? alleShakes.filter(v => !v.offen && Math.abs(v.protein - std.protein) <= std.protein * 0.1) : [];
  const festIds = !shakeFest || !std ? [] : (o.shakeVorlage && o.shakeVorlage !== 'auto' && alleShakes.some(v => v.m.id === o.shakeVorlage)) ? [o.shakeVorlage] : (!std.offen || !gleichwertig.length ? [std.m.id] : gleichwertig.map(v => v.m.id));
  const tagSlots = fuenf ? ['fruehstueck', 'vormittag', 'mittag', 'nachmittag', 'abend'] : ['fruehstueck', 'mittag', 'abend'];
  const festSlot = fuenf ? 'nachmittag' : 'snack'; const snackMax = fuenf ? 0 : 2; const SKAL = ['fruehstueck', 'mittag', 'abend']; const ZWISCHEN = ['vormittag', 'nachmittag'];
  const max = Math.max(1, Number(o.maxWdh) || 4); const tagWahl = []; const hauptVerlauf = []; const plan = [];
  const imFenster = i => tagWahl.slice(-6).filter(w => w.includes(i)).length;
  // 2.36: Zwischenmahlzeiten sind austauschbar – „Vormittag/Nachmittag“ passt im 4er-Modus als Snack und umgekehrt
  const passtSlot = (i, s) => { const v = V[i]; if (!v.slots.includes(s) && !(s === 'snack' && v.slots.some(x => ZWISCHEN.includes(x))) && !(ZWISCHEN.includes(s) && v.slots.includes('snack'))) return false; if (R0.mitnehmen_slots.includes(s) && !v.mit) return false;
    return Object.keys(v.gramm).every(z => !R0.zutat_nur_slots[z] || R0.zutat_nur_slots[z].includes(s)); };
  for (const t of tage) {
    const wt = WT_KEY[new Date(t + 'T12:00:00').getDay()]; const tr = train.has(wt);
    const shakeErlaubt = i => { const v = V[i]; if (!v.shake) return true; if (tr) return !festIds.length; return !o.shakeNurTraining; };
    const ids = V.map((v, i) => i).filter(shakeErlaubt).filter(i => typeof vorlagePasstOrt !== 'function' || vorlagePasstOrt(V[i].m, t));   // 2.37: Geräte/Kühlschrank am Ort des Tages
    const festOrt = tr && festIds.length ? festIds.map(id => V.findIndex(v => v.m.id === id)).filter(i => i >= 0 && (typeof vorlagePasstOrt !== 'function' || vorlagePasstOrt(V[i].m, t))) : [];   // 2.37: auch der feste Shake braucht passende Geräte/Kühlschrank am Ort
    const festListe = festOrt.length ? festOrt : [-1];
    const gestern = hauptVerlauf[hauptVerlauf.length - 1] || [], vorgestern = hauptVerlauf[hauptVerlauf.length - 2] || [];
    let best = null, naechst = null;
    const suche = (frei, fest) => {
      const slots = tagSlots.filter(s => !(fest >= 0 && s === festSlot));   // der feste Shake belegt seinen Slot
      // 2.36: je Mahlzeit höchstens 7 Kandidaten (zuerst seltener genutzte, dann günstig je g Protein) – hält die Suche auch mit vielen Vorlagen schnell
      const seltenAm = i => V[i].selten && t <= V[i].selten ? 1 : 0;
      const rang = l => l.sort((a, b) => seltenAm(a) - seltenAm(b) || imFenster(a) - imFenster(b) || V[b].mag - V[a].mag || V[a].kWahl / Math.max(V[a].protein, 1) - V[b].kWahl / Math.max(V[b].protein, 1));
      const listen = slots.map(s => rang(ids.filter(i => passtSlot(i, s))).slice(0, 7));
      const sn = snackMax ? rang(ids.filter(i => passtSlot(i, 'snack'))).slice(0, 6) : [];
      const wahl = []; const zaehl = {};
      const zaehlen = (i, d) => V[i].haupt.forEach(z => { zaehl[z] = (zaehl[z] || 0) + d; });
      const regelOk = () => Object.entries(zaehl).every(([z, n]) => (!R0.hauptzutat_max || n <= R0.hauptzutat_max) && (!R0.einmal_taeglich.includes(z) || n <= 1));
      if (fest >= 0) zaehlen(fest, 1);
      const blatt = () => {
        const snackSets = [[]]; const gleich = (i, j) => j != null && V[j].gruppe === V[i].gruppe;
        sn.forEach((a, x) => { if (wahl.includes(a) || wahl.some(j => gleich(a, j))) return; snackSets.push([a]); if (snackMax > 1) sn.slice(x + 1).forEach(b => { if (!wahl.includes(b) && !wahl.some(j => gleich(b, j)) && !gleich(a, b)) snackSets.push([a, b]); }); });
        for (const sset of snackSets) {
          sset.forEach(i => zaehlen(i, 1)); if (!regelOk()) { sset.forEach(i => zaehlen(i, -1)); continue; }
          const alle = [...wahl.map((i, x) => ({ i, s: slots[x] })).filter(x => x.i != null), ...sset.map(i => ({ i, s: 'snack' })), ...(fest >= 0 ? [{ i: fest, s: festSlot }] : [])];
          if (!frei && alle.some(x => x.s !== 'fruehstueck' && x.i !== fest && imFenster(x.i) + 1 > max)) { sset.forEach(i => zaehlen(i, -1)); continue; }
          const skal = alle.map(x => SKAL.includes(x.s) && !V[x.i].fest ? (x.s === 'fruehstueck' ? WF_FAKTOREN.filter(q => q <= 1.25) : WF_FAKTOREN) : [1]);
          const rek = (j, fk) => {
            if (j < alle.length) { for (const q of skal[j]) { fk.push(q); rek(j + 1, fk); fk.pop(); } return; }
            let k = 0, p = 0, fe = 0, ba = 0, kost = 0; const gr = {};
            alle.forEach((x, n) => { const v = V[x.i], q = fk[n]; k += v.kcal * q; p += v.protein * q; fe += v.fett * q; ba += v.bal * q; kost += v.kWahl * q; Object.entries(v.gramm).forEach(([z, g]) => { gr[z] = (gr[z] || 0) + g * q; }); });
            if (Object.entries(R0.zutat_max_tag).some(([z, g]) => (gr[z] || 0) > Number(g) + 0.5)) return;
            const fettAnteil = k > 0 ? fe * 9 / k : 0;
            kost += alle.filter(x => V[x.i].offen).length * 0.1 + alle.filter(x => ['mittag', 'abend'].includes(x.s) && gestern.includes(x.i)).length * 0.3 + fk.reduce((s, q) => s + Math.abs(q - 1) * 0.2, 0)
              + (fettAnteil < R0.fett_min_anteil ? 0.4 : 0) + (ba < R0.ballaststoffe_min ? 0.4 : 0)   // weiche Ziele lenken mit
              + wahl.filter((i, x) => i == null && listen[x].length).length * 1.5;   // leer gelassene Zwischenmahlzeit nur im Notfall
            const r = { fest, wahl: alle.map(x => x.i), slots: alle.map(x => x.s), fak: fk.slice(), k, p, fett: fe, bal: ba, kosten: kost, frei };
            if (k >= kMin && k <= kMax && p >= P0) { if (!best || kost < best.kosten) best = r; }
            else { const d = Math.max(0, kMin - k, k - kMax) / kMitte + Math.max(0, P0 - p) / P0 * 1.5; if (!naechst || d < naechst.d) naechst = Object.assign(r, { d }); }
          };
          rek(0, []); sset.forEach(i => zaehlen(i, -1));
        }
      };
      const wahlRek = j => {
        if (j === slots.length) return blatt();
        const l = listen[j]; if (!l.length) { wahl.push(null); wahlRek(j + 1); wahl.pop(); return; }
        for (const i of l) { if (wahl.includes(i) || i === fest || wahl.some(j => j != null && V[j].gruppe === V[i].gruppe) || (fest >= 0 && V[fest].gruppe === V[i].gruppe)) continue;   // 2.37: dieselbe Sache (andere Portion/Variante) nur einmal am Tag
          if (!frei && ['mittag', 'abend'].includes(slots[j]) && gestern.includes(i) && vorgestern.includes(i)) continue;   // höchstens 2 Tage hintereinander (im Notfall-Durchgang gelockert, Hinweis am Tag)
          zaehlen(i, 1); if (regelOk()) { wahl.push(i); wahlRek(j + 1); wahl.pop(); } zaehlen(i, -1); }
        // 2.36: Zwischenmahlzeit notfalls frei lassen (z. B. wenn jede passende Vorlage gegen eine Regel verstößt) – mit Aufschlag, damit sie nur im Notfall leer bleibt
        if (ZWISCHEN.includes(slots[j])) { wahl.push(null); wahlRek(j + 1); wahl.pop(); }
      };
      wahlRek(0);
    };
    festListe.forEach(fe => suche(false, fe)); let ueberGrenze = false;
    if (!best) { const n0 = naechst; naechst = null; festListe.forEach(fe => suche(true, fe)); if (best) ueberGrenze = true; else if (n0 && (!naechst || n0.d <= naechst.d + 0.02)) naechst = n0; else if (naechst) ueberGrenze = true; }
    const r = best || naechst;
    if (!r) { plan.push({ tag: t, training: tr, vorlagen: [], ok: false, kcal: 0, protein: 0, fett: 0, ballaststoffe: 0, kosten: 0, offen: false, grund: 'Keine passende Kombination – für einzelne Mahlzeiten fehlen passende Vorlagen.' }); hauptVerlauf.push([]); tagWahl.push([]); continue; }
    tagWahl.push(r.wahl.slice()); hauptVerlauf.push(r.wahl.filter((i, x) => ['mittag', 'abend'].includes(r.slots[x])));
    const echt = r.wahl.reduce((s, i, x) => s + V[i].k * r.fak[x], 0); const offenNamen = r.wahl.filter(i => V[i].offen).map(i => V[i].m.name);
    const dk = Math.round((r.k - kMitte) / kMitte * 100), dp = Math.round(r.p - P0);
    const fettAnteil = r.k > 0 ? r.fett * 9 / r.k : 0; const hinweiseD = [];
    if (fettAnteil < R0.fett_min_anteil) hinweiseD.push({ art: 'fett', text: `Fett niedrig (${Math.round(fettAnteil * 100)} % der Energie, ${Math.round(r.fett)} g)` });
    if (r.bal < R0.ballaststoffe_min) hinweiseD.push({ art: 'ballaststoffe', text: `Ballaststoffe niedrig (${Math.round(r.bal)} g von ${R0.ballaststoffe_min} g)` });
    const reihe = SLOTS_ALLE.map(([k]) => k); const ord = r.wahl.map((i, x) => x).sort((a, b) => reihe.indexOf(r.slots[a]) - reihe.indexOf(r.slots[b]));
    plan.push({ tag: t, ort: typeof orteAn === 'function' && orteAn() ? ortAm(t) : null, training: tr, vorlagen: ord.map(x => ({ id: V[r.wahl[x]].m.id, slot: r.slots[x], f: r.fak[x] })), kcal: r.k, protein: r.p, fett: r.fett, ballaststoffe: r.bal, kosten: echt, offen: offenNamen.length > 0, ok: !!best, ueberGrenze, weich: hinweiseD,
      hinweis: best ? '' : `${Math.abs(dk) <= 10 && dp >= -P0 * 0.1 ? 'Ziel knapp verfehlt' : dk < 0 || dp < 0 ? 'deutlich unter dem Ziel' : 'deutlich über dem Ziel'} (${dk > 0 ? '+' : ''}${dk} % kcal${dp < 0 ? `, ${dp} g Protein` : ''})`,
      grund: [tr ? (r.fest >= 0 ? 'Trainingstag – Shake fest eingeplant' + (std && !festIds.includes(std.m.id) && (!o.shakeVorlage || o.shakeVorlage === 'auto') ? ` (gleichwertig statt „${std.m.name}“, dort fehlt ein Preis)` : '') : 'Trainingstag') : 'Ruhetag' + (o.shakeNurTraining ? ' – ohne Shake' : ''), best ? `günstigste Kombination mit ${R0.kcal_spanne ? zahlDE(kMin) + '–' + zahlDE(kMax) + ' kcal' : 'kcal ±5 %'} und Protein ≥ Ziel` : 'nächstliegende Kombination',
        ueberGrenze ? `Wiederholungsgrenze (${max}× in 7 Tagen bzw. 2 Tage hintereinander) überschritten – zu wenige Vorlagen` : '', offenNamen.length ? `Preis fehlt bei ${[...new Set(offenNamen)].join(', ')} – bitte eintragen` : ''].filter(Boolean).join(' · ') });
  }
  const nHaupt = V.filter(v => !v.shake && v.slots.some(s => s === 'mittag' || s === 'abend')).length;
  const kapazitaet = nHaupt * max < 14 ? `Mit ${nHaupt} Vorlagen für Mittag/Abend und höchstens ${max}× in 7 Tagen lassen sich nur ${nHaupt * max} der 14 Mittag-/Abend-Plätze einer Woche füllen. Grenze auf ${Math.ceil(14 / Math.max(1, nHaupt))} erhöhen oder weitere Vorlagen anlegen.` : '';
  return { plan, K0, P0, kMin, kMax, nur, leer: tage.length, festIds, max, kapazitaet, fuenf, virtuell: o.vorlagen || null };
}
// Prüfregeln für einen Vorschlag (für Tests und zur Kontrolle): liefert Liste der Verstöße
function wocheRegelVerstoesse(vs) {
  const f = []; let vor = [], vorvor = []; const R0 = wfRegeln(); const vm = id => arr(D.mahlzeiten).find(x => x.id === id) || arr(vs.virtuell).find(x => x.id === id);
  vs.plan.forEach(z => { const ids = z.vorlagen.map(v => v.id); const d = z.tag;
    if (new Set(ids).size !== ids.length) f.push(d + ': Vorlage doppelt');
    else if (new Set(ids.map(id => (vm(id) || {}).gruppe || id)).size !== ids.length) f.push(d + ': dieselbe Sache in zwei Portionen');
    SLOTS_ALLE.map(([k]) => k).filter(s => s !== 'snack').forEach(s => { if (z.vorlagen.filter(v => v.slot === s).length > 1) f.push(d + ': zwei Vorlagen für ' + s); });
    if (z.vorlagen.filter(v => v.slot === 'snack').length > 3) f.push(d + ': zu viele Snacks');
    const haupt = z.vorlagen.filter(v => ['mittag', 'abend'].includes(v.slot)).map(v => v.id); haupt.forEach(h => { if (!z.ueberGrenze && vor.includes(h) && vorvor.includes(h)) f.push(d + ': ' + h + ' drei Tage hintereinander'); });
    const gr = {}, hz = {};
    z.vorlagen.forEach(v => { if (!WF_FAKTOREN.includes(v.f) && v.f !== 1) f.push(d + ': Faktor ' + v.f); const m = vm(v.id); if (!m) return;
      const vsl = vorlageSlots(m), zw = ['vormittag', 'nachmittag'];
      if (!vsl.includes(v.slot) && !(v.slot === 'snack' && vsl.some(x => zw.includes(x))) && !(zw.includes(v.slot) && vsl.includes('snack')) && !arr(vs.festIds).includes(v.id)) f.push(d + ': ' + m.name + ' im falschen Slot ' + v.slot);
      if (mengeFest(m) && v.f !== 1) f.push(d + ': ' + m.name + ' skaliert, obwohl „Menge fest“');
      if (R0.mitnehmen_slots.includes(v.slot) && !istMitnehmen(m)) f.push(d + ': ' + m.name + ' im ' + v.slot + ', aber nicht zum Mitnehmen');
      const hs = new Set(); arr(m.eintraege).forEach(e => { const zz = eintragZutat(e); if (!zz) return; if (e.einheit !== 'Portion') gr[zz] = (gr[zz] || 0) + (Number(e.gramm) || 0) * v.f; if ((Number(e.naehr && e.naehr.protein) || 0) >= 10) hs.add(zz);
        if (R0.zutat_nur_slots[zz] && !R0.zutat_nur_slots[zz].includes(v.slot)) f.push(d + ': ' + zz + ' im ' + v.slot); });
      hs.forEach(zz => { hz[zz] = (hz[zz] || 0) + 1; }); });
    Object.entries(R0.zutat_max_tag).forEach(([zz, g]) => { if ((gr[zz] || 0) > Number(g) + 0.5) f.push(d + ': ' + zz + ' ' + Math.round(gr[zz]) + ' g > ' + g + ' g'); });
    Object.entries(hz).forEach(([zz, n]) => { if (R0.hauptzutat_max && n > R0.hauptzutat_max) f.push(d + ': ' + zz + ' in ' + n + ' Mahlzeiten'); if (R0.einmal_taeglich.includes(zz) && n > 1) f.push(d + ': ' + zz + ' ' + n + '× am Tag'); });
    vorvor = vor; vor = haupt; });
  vs.plan.forEach((z, x) => { if (z.ueberGrenze) return; z.vorlagen.filter(v => v.slot !== 'fruehstueck' && !arr(vs.festIds).includes(v.id)).forEach(v => { const n = vs.plan.slice(Math.max(0, x - 6), x + 1).filter(y => y.vorlagen.some(w => w.id === v.id && w.slot !== 'fruehstueck')).length; if (n > (vs.max || 3)) f.push(z.tag + ': ' + v.id + ' ' + n + '× in 7 Tagen'); }); });
  return f;
}
let wfVorschlag = null;
function wocheFuellenHtml() {
  const nicoV = typeof nicoAn === 'function' && nicoAn(); const l = nicoV ? nicoVorlagen() : arr(D.mahlzeiten); if (!l.length && nicoV) return `<details class="flaeche woche-fuellen"><summary><b>Woche automatisch füllen</b></summary><p class="klein">Erst ein paar Sachen auf deine <a href="#/lieblinge">Lieblingsliste</a> setzen – dann plant die App die Woche nur daraus.</p></details>`;
  if (!l.length) return `<details class="flaeche woche-fuellen"><summary><b>Woche automatisch füllen</b> <span class="leise klein">– Vorschlag aus deinen Vorlagen</span></summary><p class="klein">Dafür brauchst du ein paar Mahlzeit-Vorlagen. ${starterRezepte().length ? '<a class="knopf klein" href="#/produkte/starter">Mit Starter-Vorlagen beginnen</a>' : 'Lege eine an: Mahlzeit eintragen und „Als Vorlage merken“.'}</p></details>`;
  const o = Object.assign({ maxWdh: 4, nurRewe: false, shakeNurTraining: true, shakeFest: true }, D.einstellungen.woche_fuellen || {});
  const shakes = l.filter(istShake); const festStd = shakes.some(m => m.id === o.shakeVorlage) ? o.shakeVorlage : 'auto';
  const vs = wfVorschlag; const nameVon = id => (l.find(m => m.id === id) || {}).name || '?';
  const tz = v => `${esc(SLOT_NAME[v.slot] || v.slot)}: ${esc(nameVon(v.id))}${v.f !== 1 ? ` <b>×${zahlDE(v.f, 2)}</b>` : ''}`;
  return `<details class="flaeche woche-fuellen"${vs ? ' open' : ''}><summary><b>Woche automatisch füllen</b> <span class="leise klein">– Vorschlag aus deinen Vorlagen, nur leere Tage</span></summary>
    <form id="wf-form"><fieldset class="tage-wahl"><legend class="klein">Erlaubte Vorlagen</legend><div class="chips-wrap">${l.map(m => `<label class="filterchip"><input type="checkbox" name="vorlage" value="${esc(m.id)}" ${!o.erlaubt || o.erlaubt.includes(m.id) || (nicoV && !o.erlaubt.some(id => String(id).startsWith('nv-'))) ? 'checked' : ''}> ${esc(m.name)}</label>`).join('')}</div></fieldset>
      <div class="zeile"><label class="feld"><span>höchstens je Vorlage pro Woche</span><input name="max" type="number" min="1" max="7" inputmode="numeric" value="${esc(o.maxWdh || 4)}" style="width:4em"></label>
        ${nicoV ? '' : `<label class="feld"><span>Preise</span><select name="preise"><option value="">günstigster Händler</option>${haendlerMitPreisen().map(k => `<option value="${esc(k)}" ${(o.nurHaendler || (o.nurRewe ? 'rewe' : '')) === k ? 'selected' : ''}>nur ${esc(haendlerName(k))}</option>`).join('')}</select></label>`}</div>
      ${nicoV ? `<p class="leise klein">Regeln: nur Sachen von deiner Liste (dazu aufgewertete Varianten), jede Sache höchstens einmal am Tag, feste Portionen – es wird nichts hoch- oder runtergerechnet. An Unterkunft-Tagen nur, was mit den Geräten dort geht.</p>` : `${shakes.length ? `<label class="klein"><input type="checkbox" name="shakefest" ${o.shakeFest !== false ? 'checked' : ''}> Shake an jedem Trainingstag fest einplanen</label>
      <label class="feld"><span>Welcher Shake</span><select name="shakevorlage"><option value="auto" ${festStd === 'auto' ? 'selected' : ''}>automatisch – dein Standard-Shake, ohne Preis ein gleichwertiger mit Preis</option>${shakes.map(m => `<option value="${esc(m.id)}" ${m.id === festStd ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}</select></label>` : ''}
      <label class="klein"><input type="checkbox" name="shake" ${o.shakeNurTraining !== false ? 'checked' : ''}> Kein Shake an Ruhetagen</label>
      <p class="leise klein">Regeln: je Tag eine Vorlage für Frühstück, Mittag und Abend (dazu bis zu 2 Snacks), nichts doppelt am Tag, dieselbe Hauptmahlzeit höchstens 2 Tage hintereinander; die Wochengrenze gilt nicht fürs Frühstück. Für das Ziel werden Mengen angepasst (×0,75 bis ×1,5). Welche Mahlzeiten eine Vorlage abdecken darf, stellst du in der Vorlage ein.</p>`}
      <div class="knopfreihe"><button class="haupt" type="submit">Vorschlag berechnen</button></div></form>
    ${vs && nicoV && !vs.fehler && vs.plan.length && typeof nicoKapazitaetHtml === 'function' ? nicoKapazitaetHtml(vs) : ''}
    ${vs ? (vs.fehler ? `<p class="hinweis klein">${esc(vs.fehler)}</p>` : !vs.plan.length ? '<p class="leise klein">In den nächsten 7 Tagen ist kein Tag leer – es gibt nichts zu füllen.</p>' : `${vs.kapazitaet ? `<p class="hinweis klein">${esc(vs.kapazitaet)}</p>` : ''}${wfTageHtml(vs, nicoV, tz)}
      <p class="klein"><b>Woche: ${vs.plan.reduce((a, z) => a + (z.kosten || 0), 0) > 0.005 ? (vs.plan.some(z => z.offen) ? 'mind. ' : '') + eur(vs.plan.reduce((a, z) => a + (z.kosten || 0), 0)) : 'Preis unbekannt (noch keine eigenen Preise)'}</b> · Ziel je Tag ${vs.kMin != null && wfRegeln().kcal_spanne ? zahlDE(vs.kMin) + '–' + zahlDE(vs.kMax) : zahlDE(vs.K0) + ' (±5 %)'} kcal und ≥ ${zahlDE(vs.P0)} g Protein · ${vs.nur ? 'nur ' + esc(haendlerName(vs.nur)) : 'günstigster Händler'}${vs.plan.some(z => z.offen) ? ' · „mind.“ = für einzelne Teile fehlt ein Preis (nicht geschätzt)' : ''}</p>
      <div class="knopfreihe"><button class="haupt" data-a="wf-uebernehmen">Übernehmen (als Plan)</button><button class="still" data-a="wf-verwerfen">Verwerfen</button></div><p class="leise klein">Übernehmen legt geplante Einträge an – Rückgängig ist möglich. Gezählt wird erst, wenn du am Tag „✓ gegessen“ bestätigst.</p>`) : ''}</details>`;
}
/* 2.38: Ergebnis je Tag als aufklappbare Zeile; wiederkehrende Hinweise (Ballaststoffe, Preis fehlt, Ziel verfehlt) einmal gesammelt oben */
const wfTagName = t => new Date(t + 'T12:00:00').toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' });
let wfOffen = new Set();
function wfTageHtml(vs, nicoV, tz) {
  const kurz = t => new Date(t + 'T12:00:00').toLocaleDateString('de-DE', { weekday: 'short' });
  const weich = {}; if (!nicoV) vs.plan.forEach(z => arr(z.weich).forEach(h => { (weich[h.art] = weich[h.art] || { text: h.text, tage: [] }).tage.push(z.tag); }));
  const ohnePreis = vs.plan.filter(z => z.offen).map(z => z.tag), mitHinweis = vs.plan.filter(z => z.hinweis || z.ok === false || z.ueberGrenze);
  const sammel = [...Object.entries(weich).map(([art, w]) => `${esc(String(w.text).replace(/\s*\(.*\)$/, ''))} an ${w.tage.length} ${w.tage.length === 1 ? 'Tag' : 'Tagen'} (${w.tage.map(kurz).join(', ')}) – ergänzen im jeweiligen Tag`),
    ohnePreis.length ? `Für ${ohnePreis.length === vs.plan.length ? 'alle Tage' : ohnePreis.length + ' ' + (ohnePreis.length === 1 ? 'Tag' : 'Tage') + ' (' + ohnePreis.map(kurz).join(', ') + ')'} fehlt mindestens ein Preis – Kosten daher „mind.“ bzw. unbekannt (nicht geschätzt)` : '',
    mitHinweis.length ? `${mitHinweis.length} ${mitHinweis.length === 1 ? 'Tag verfehlt' : 'Tage verfehlen'} das Ziel (${mitHinweis.map(z => kurz(z.tag)).join(', ')}) – Grund im Tag` : ''].filter(Boolean);
  return `${sammel.length ? `<ul class="hinweis klein wf-sammel">${sammel.map(s => `<li>${s}</li>`).join('')}</ul>` : ''}
  <div class="wf-tage">${vs.plan.map(z => { const warn = z.ok === false || z.ueberGrenze || z.hinweis;
    return `<details class="wf-tag${warn ? ' wf-warn' : ''}" data-wf-tag="${z.tag}"${wfOffen.has(z.tag) ? ' open' : ''}><summary><b>${esc(wfTagName(z.tag))}</b><span class="leise klein">${z.training ? 'Training' : 'Ruhetag'}</span><span class="wf-zahlen">${zahlDE(z.kcal || 0)} kcal · ${zahlDE(z.protein || 0)} g P · ${z.offen && !(z.kosten > 0.005) ? '? €' : (z.offen ? 'mind. ' : '') + eur(z.kosten || 0)}</span>${warn ? '<span class="chip warn">Hinweis</span>' : ''}</summary>
      <div class="klein">${z.vorlagen.map(tz).join('<br>') || '–'}</div><div class="leise klein">${zahlDE(z.fett || 0)} g Fett · ${zahlDE(z.ballaststoffe || 0)} g Ballaststoffe</div>${z.hinweis ? `<div class="klein wf-hinweis">${esc(z.hinweis)}</div>` : ''}${arr(nicoV ? [] : z.weich).map(h => `<div class="klein wf-weich">${esc(h.text)} – ergänzen: ${WF_ERGAENZUNG[h.art].filter(([zid]) => Z[zid]).map(([zid, g, einh, txt]) => `<button class="klein still" data-a="wf-ergaenzung" data-tag="${z.tag}" data-v="${zid}" data-g="${g}" data-e="${einh}">${esc(txt)}</button>`).join(' ')}</div>`).join('')}<div class="leise klein">${esc(z.grund)}</div></details>`; }).join('')}</div>`;
}
document.addEventListener('toggle', ev => { const d = ev.target; if (!d.dataset || !d.dataset.wfTag) return; if (d.open) wfOffen.add(d.dataset.wfTag); else wfOffen.delete(d.dataset.wfTag); }, true);
document.addEventListener('submit', ev => { const f = ev.target; if (f.id !== 'wf-form') return; ev.preventDefault();
  const o = { erlaubt: [...f.querySelectorAll('input[name=vorlage]:checked')].map(x => x.value), maxWdh: Number(f.max.value) || 4, nurHaendler: f.preise ? f.preise.value || null : null, nurRewe: false, shakeNurTraining: f.shake ? f.shake.checked : true, shakeFest: f.shakefest ? f.shakefest.checked : false, shakeVorlage: f.shakevorlage ? f.shakevorlage.value : null };
  wfVorschlag = wocheFuellen(Object.assign({}, o, typeof nicoAn === 'function' && nicoAn() ? { vorlagen: nicoVorlagen(), shakeFest: false, shakeNurTraining: false } : {})); aendere(null, d => { d.einstellungen.woche_fuellen = o; }); });
// Vorlage (ggf. mit Mengenfaktor) als geplante Einträge an einem Tag anlegen
function vorlageEinplanen(d, m, tag, slot, f) {
  m.eintraege.forEach(e => { const x = eintragKopie(e, tag, slot || m.slot || eintragSlot(e)); x.geplant = true; x.quelle_plan = 'woche-fuellen'; if (m.name) { x.vorlage = m.id; x.vorlage_name = m.name; }
    if (f && f !== 1) { eintragSkalieren(x, f); if (x.einheit === 'Portion' || !x.einheit) x.portionen = Math.round((Number(x.portionen) || 1) * f * 100) / 100; else x.gramm = Math.round((Number(x.gramm) || 0) * f); x.menge_faktor = f; }
    d.tagebuch.push(oelEintrag(x, d)); });
}
/* 2.41 (E): neu eingeplante Vorlagen-Teile mit Kochöl → bevorzugtes Öl (gleiche Menge, Werte des neuen Öls). Die Vorlage selbst und
   schon gebuchte Einträge bleiben unverändert. */
function oelEintrag(x, d) {
  const ziel = ((d || D).einstellungen || {}).oel; if (!ziel || typeof KOCHOELE === 'undefined' || !KOCHOELE.includes(x.zutat) || x.zutat === ziel || !Z[ziel] || !(Number(x.gramm) > 0)) return x;
  const alt = tbDatum; tbDatum = x.datum; const n = lebensmittelEintrag(Z[ziel], Number(x.gramm), x.einheit === 'ml' ? 'ml' : 'g'); tbDatum = alt;
  ['id', 'datum', 'zeit', 'mahlzeit', 'geplant', 'quelle_plan', 'vorlage', 'vorlage_name', 'menge_faktor', 'plan_id'].forEach(k => { if (x[k] !== undefined) n[k] = x[k]; });
  n.oel_statt = x.titel; return n;
}

/* ---------- Ereignisse 2.32 ---------- */
document.addEventListener('click', ev => {
  const b = ev.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a, v = b.dataset.v;
  if (a === 'preis-dlg') { ev.preventDefault(); preisDlgOeffnen(b.dataset.t, v); }
  else if (a === 'produkt-wie-zutat') { const f = document.getElementById('produkt-form'); if (!f) return; const z = K.zutaten.find(x => x.name.toLowerCase() === f.wie_zutat.value.trim().toLowerCase()); if (!z || !Object.keys(z.bls || {}).length) { toast('Bitte eine Zutat aus der Liste wählen (mit Nährwerten)'); return; }
    const n = lebensmittelEintrag(z, 100, f.bezug.value === '100ml' ? 'ml' : 'g').naehr; PRODUKT_NAEHR.forEach(([k]) => { if (f['n_' + k] && n[k] != null) f['n_' + k].value = Math.round(n[k] * 10) / 10; }); f.etikett_fehlt.value = '1'; if (!f.zutat_name.value) f.zutat_name.value = z.name;
    const info = document.getElementById('wie-zutat-info'); if (info) info.textContent = `Vorläufig: allgemeine Werte von „${z.name}“ übernommen – wird als „Etikett fehlt“ gespeichert. Mit dem Etikett ersetzen, sobald möglich.`; }
  else if (a === 'preis-dlg-zu') { const dlg = document.getElementById('preis-dlg'); if (dlg && dlg.open) dlg.close(); preisZiel = null; }
  else if (a === 'tb-teil') { const m = arr(D.mahlzeiten).find(x => x.id === v); const e = m && m.eintraege[Number(b.dataset.i)]; if (!e) return; aendere(`${kurztitel(e.titel)} eingetragen`, d => { d.tagebuch.push(eintragKopie(e, tbDatum || heute(), tbSlot || eintragSlot(e))); }); }
  else if (a === 'tb-heute-planen') { const an = b.checked; aendere(an ? 'Heute planen: Neues wird als geplant eingetragen' : 'Heute planen aus', d => { d.einstellungen.heute_planen = an ? heute() : null; }); }
  else if (a === 'wf-verwerfen') { wfVorschlag = null; route(); }
  else if (a === 'wf-uebernehmen') { const vs = wfVorschlag; if (!vs || !vs.plan) return; const n = vs.plan.reduce((s, z) => s + z.vorlagen.length, 0);
    aendere(`${n} Vorlagen auf ${vs.plan.filter(z => z.vorlagen.length).length} Tage geplant – Rückgängig möglich`, d => { vs.plan.forEach(z => z.vorlagen.forEach(v => { const id = typeof v === 'string' ? v : v.id; const m = arr(d.mahlzeiten).find(x => x.id === id) || arr(vs.virtuell).find(x => x.id === id); if (!m) return;
      vorlageEinplanen(d, m, z.tag, typeof v === 'string' ? null : v.slot, typeof v === 'string' ? 1 : v.f); })); }); wfVorschlag = null; }
  else if (a === 'ek-preis-zurueck') { ekPreisAbfrage = false; route(); }
  else if (a === 'ek-plan-gekauft-ohne') { ekPlanGekauftAnwenden(null); }
}, true);
/* ---------- Nach dem Einkauf: Preise je abgehaktem Posten (vorbelegt mit dem letzten Preis – nur Abweichungen tippen) ---------- */
let ekPreisAbfrage = false;
function ekPreisAbfrageHtml(posten) {
  const h = standardHaendler();
  return `<form id="ek-preis-form" class="flaeche"><h3 style="margin-top:0">Preise vom Einkauf (optional)</h3><p class="leise klein">Vorbelegt mit dem letzten Preis – nur abweichende Preise ändern. Leere Felder werden nicht gespeichert.</p>
    <label class="feld"><span>Händler</span><select name="haendler">${HAENDLER_WAHL.map(([k, n]) => `<option value="${k}" ${k === h ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    <ul class="eintraege">${posten.map(p => `<li><span>${esc(p.name)}<br><span class="leise klein">${p.preis ? `zuletzt ${eur(p.preis.preis)} / ${zahlDE(p.preis.packung)} ${esc(p.einheit)}` : 'noch kein Preis'}</span></span><span class="tz-aktion"><label class="feld"><span class="sr-only">Preis ${esc(p.name)}</span><input type="text" inputmode="decimal" data-ek-preis="${esc(p.key)}" value="${p.preis ? zahlDE(p.preis.preis, 2) : ''}" placeholder="€" style="width:5em"></label><label class="feld"><span class="sr-only">Packung</span><input type="text" inputmode="decimal" data-ek-pack="${esc(p.key)}" value="${esc(p.preis ? p.preis.packung : Math.round(p.fehlt))}" style="width:4.5em"></label><span class="einh">${esc(p.einheit)}</span></span></li>`).join('')}</ul>
    <div class="knopfreihe"><button class="haupt" type="submit">In den Vorrat + Preise speichern</button><button type="button" data-a="ek-plan-gekauft-ohne">Ohne Preise übernehmen</button><button type="button" class="still" data-a="ek-preis-zurueck">Zurück</button></div></form>`;
}
function ekPlanGekauftAnwenden(form) {
  const posten = planEinkauf().liste.filter(p => D.einkauf.abgehakt[p.key]); if (!posten.length && !arr(D.einkauf.extra).length) { ekPreisAbfrage = false; route(); return; }
  const neuePreise = [], kasse = {}; if (form) { const h = form.haendler.value;
    posten.forEach(p => { const el = form.querySelector(`[data-ek-preis="${CSS.escape(p.key)}"]`), pk = form.querySelector(`[data-ek-pack="${CSS.escape(p.key)}"]`); const pr = dezimal(el && el.value), pa = dezimal(pk && pk.value); if (!(pr > 0) || !(pa > 0)) return; kasse[p.key] = { preis: pr, packung: pa };
      if (p.preis && Math.abs(p.preis.preis - pr) < 0.005 && p.preis.packung === pa && p.preis.datum === heute()) return;
      const info = p.lebensmittel ? { ref: 'lm:' + p.lebensmittel, zutat: p.zutat, name: p.preis && p.preis.name || p.name } : p.produkt ? { ref: 'prod:' + p.produkt, zutat: p.zutat, name: p.preis && p.preis.name || p.name } : { ref: null, zutat: p.zutat, name: p.preis && p.preis.name || p.name };
      if (!info.zutat && !info.ref) return; neuePreise.push(preisEintragNeu(info, { haendler: h, preis: pr, packung: pa, einheit: p.einheit === 'ml' ? 'ml' : 'g', quelle: 'Einkauf (Kassenbon/Regal)' })); });
    D.preise_einst = Object.assign({}, D.preise_einst, { letzter_haendler: h }); }
  const ohneZutat = posten.filter(p => !p.zutat); ekPreisAbfrage = false;
  const nEx = arr(D.einkauf.extra).length;
  aendere(`${posten.length - ohneZutat.length + arr(D.einkauf.extra).filter(x => x.zutat).length} Posten in den Vorrat übernommen${nEx ? ` (davon ${nEx} spontan)` : ''}${neuePreise.length ? ` · ${neuePreise.length} ${neuePreise.length === 1 ? 'Preis' : 'Preise'} gespeichert` : ''}${ohneZutat.length ? ` · ${ohneZutat.length} ohne Zutatenbezug nur abgehakt` : ''} · im Einkaufsverlauf gespeichert`, d => {
    d.preise = arr(d.preise); neuePreise.forEach(p => d.preise.push(p));
    // 2.46 (B5): Einkauf im Verlauf D.einkaeufe festhalten – Datum, Laden, Posten mit Menge, Herkunft (plan/hand/spontan), Preis falls bekannt, Bon-Summe – nur auf diesem Gerät
    const extra = arr(d.einkauf.extra), bon = d.einkauf.bon && d.einkauf.bon.datum === heute() ? d.einkauf.bon.summe : null; const jetzt = new Date();
    const laden = (form ? form.haendler.value : null) || d.einkauf.laden || standardHaendler() || null;
    d.einkaeufe = arr(d.einkaeufe); d.einkaeufe.push({ id: uid('ek'), datum: heute(), zeit: String(jetzt.getHours()).padStart(2, '0') + ':' + String(jetzt.getMinutes()).padStart(2, '0'), laden,
      posten: [...posten.map(p => { const k = kasse[p.key]; const n = p.packungen || (k ? Math.max(1, Math.round(p.fehlt / k.packung)) : null); const pack = k ? k.packung : p.preis ? p.preis.packung : null;
        return { name: p.name, zutat: p.zutat || null, ref: p.lebensmittel ? 'lm:' + p.lebensmittel : p.produkt ? 'prod:' + p.produkt : null, herkunft: 'plan', packungen: n, packung: pack, menge: n && pack ? Math.round(n * pack) : Math.round(p.fehlt) || null, einheit: p.einheit, preis: k ? k.preis : p.preis ? p.preis.preis : null, preis_art: k ? 'kasse' : p.preis ? 'geschaetzt' : null, gegessen_plan: p.preis && p.packungen ? Math.round(p.fehlt / p.preis.packung * p.preis.preis * 100) / 100 : null }; }),
        ...extra.map(x => ({ name: x.name, zutat: x.zutat || null, ref: x.ref || null, herkunft: x.spontan === false ? 'hand' : 'spontan', packungen: 1, packung: x.menge || null, menge: x.menge || null, einheit: x.einheit || 'g', preis: Number(x.preis) > 0 ? Number(x.preis) : null, preis_art: Number(x.preis) > 0 ? 'kasse' : null }))],
      bon, geschaetzt: Math.round((posten.reduce((s, p) => s + (p.kosten || 0), 0) + extra.reduce((s, x) => s + (Number(x.preis) || 0), 0)) * 100) / 100 });
    extra.filter(x => x.zutat && !arr(d.vorrat).some(y => y.zutat === x.zutat)).forEach(x => d.vorrat.push({ id: uid('vor'), zutat: x.zutat, menge: x.menge || null, einheit: x.einheit || 'g', lagerort: typeof lagerortFuer === 'function' ? lagerortFuer(x.zutat) : undefined, mhd: null, verbrauchsdatum: null, prioritaet: 'normal', geoeffnet: false, erfasst: heute(), quelle: 'einkauf-spontan' }));
    delete d.einkauf.extra; delete d.einkauf.bon; delete d.einkauf.laden; if (d.einkauf.nichtda) posten.forEach(p => delete d.einkauf.nichtda[p.key]);
    posten.forEach(p => { if (p.zutat) d.vorrat.push({ id: uid('vor'), zutat: p.zutat, produkt: p.produkt || p.lebensmittel || undefined, menge: Math.round(p.preis && p.packungen ? p.packungen * p.preis.packung : p.fehlt), einheit: p.einheit, lagerort: typeof lagerortFuer === 'function' ? lagerortFuer(p.zutat) : undefined, mhd: null, verbrauchsdatum: null, prioritaet: 'normal', geoeffnet: false, erfasst: heute(), quelle: 'einkauf-plan' }); delete d.einkauf.abgehakt[p.key]; }); });
}
document.addEventListener('submit', ev => { if (ev.target.id !== 'ek-preis-form') return; ev.preventDefault(); ekPlanGekauftAnwenden(ev.target); });

/* ===================== 2.33 Startseite „Heute“ ===================== */
function heuteBilanzHtml(s, sp, ziele, o = {}) {
  const zk = ziele && Number(ziele.kcal) > 0 ? Number(ziele.kcal) : null, zp = ziele && Number(ziele.protein) > 0 ? Number(ziele.protein) : null;
  const mind = k => s.fehlend && s.fehlend[k] ? 'mind. ' : '';
  const R0 = 52, U = 2 * Math.PI * R0, anteil = zk ? Math.min(1, s.kcal / zk) : 0;
  const ring = `<div class="hb-ring"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="${R0}" class="ring-grund"/>${zk && s.kcal > 0 ? `<circle cx="60" cy="60" r="${R0}" class="ring-wert${s.kcal > zk ? ' ueber' : ''}" stroke-dasharray="${(anteil * U).toFixed(1)} ${U.toFixed(1)}" transform="rotate(-90 60 60)"/>` : ''}</svg>
    <div class="hb-mitte"><b>${mind('kcal')}${zahlDE(s.kcal)}</b><span>kcal gegessen</span>${zk ? `<small>von ${zahlDE(zk)}</small>` : ''}</div></div>`;
  const rest = zk ? (s.kcal <= zk ? `noch <b>${zahlDE(zk - s.kcal)} kcal</b>` : `<b>${zahlDE(s.kcal - zk)} kcal</b> über dem Ziel`) : '<span class="leise">kein kcal-Ziel gesetzt</span>';
  // 2.38: Protein/KH/Fett (im Tagebuch + Ballaststoffe) als Zeilen: gegessen / Ziel · noch – Zahlen rechtsbündig mit Einheit
  // 2.42.1 (A2): je Makro eine Zeile (Name + „26 / 170 g“ rechts), darunter ein Balken über die volle Breite, darunter klein „noch … g“ –
  // keine dritte Spalte mehr, nichts ragt bei 320–430 px über den Kartenrand; alle Makros mit Balken, Protein farbig hervorgehoben
  const mz = (k, n, nk = 0) => { const z = ziele && Number(ziele[k]) > 0 ? Number(ziele[k]) : null; const w = Number(s[k]) || 0; const pz = z ? Math.min(100, Math.round(w / z * 100)) : 0;
    return `<div class="hb-m hb-m-${k}"><div class="hb-m-kopf"><span class="hb-m-n">${n}${wissenKnopf(k, n)}</span><span class="hb-m-w"><b>${mind(k)}${zahlDE(w, nk)}</b>${z ? ' / ' + zahlDE(z) : ''} g</span></div>${z ? `<span class="hb-spur" aria-hidden="true"><i style="width:${pz}%"></i></span><span class="hb-m-noch">${w < z ? 'noch ' + zahlDE(z - w, nk) + ' g' : 'Ziel erreicht'}</span>` : ''}</div>`; };
  const prot = `<div class="hb-makros-liste">${mz('protein', 'Protein')}${mz('kh', 'KH')}${mz('fett', 'Fett')}${o.tagebuch ? mz('ballaststoffe', 'Ballaststoffe', 1) : ''}</div>`;
  if (o.tagebuch) {   // gleiche Bilanz im Tagebuch
    return `<div class="heute-bilanz tb-bilanz"><div class="hb-oben">${ring}<div class="hb-rechts"><p class="hb-rest">${rest}</p>${prot}</div></div>${!ziele ? '<p class="klein leise hb-makros"><a href="#/ziele">Ziele festlegen (optional)</a></p>' : ''}</div>`;
  }
  // eine Zeile zum Geplanten (statt „x kcal gegessen · y kcal geplant …“ doppelt zum Ring)
  return `<section class="karte heute-bilanz" aria-label="Tagesbilanz heute"><h2 class="sr-only">Bilanz</h2><div class="hb-oben">${ring}<div class="hb-rechts"><p class="hb-rest">${rest}</p>${prot}</div></div>
    <p class="klein hb-plan${sp.eintraege ? '' : ' ohne'}">${sp.eintraege ? `<b>Geplant:</b> ${zahlDE(sp.kcal)} kcal · ${zahlDE(sp.protein)} g Protein (noch nicht bestätigt)` : 'Nichts mehr geplant'} <a class="hb-ziele" href="#/ziele">Ziele anpassen</a></p></section>`;
}
/* 2.39: Überschrift einer geplanten Mahlzeit – Name der Vorlage (gespeichert ab 2.39, sonst über die Zutaten erkannt), Zutaten klein darunter.
   „roh“ steht nicht in Überschriften und Zutatennamen („Hähnchenbrust, roh“ → „Hähnchenbrust“, „(roh gewogen)“ entfällt). */
const ohneRoh = t => String(t || '').replace(/\s*\(roh gewogen\)/gi, '').replace(/,\s*roh\b/gi, '').trim();
function mahlzeitKopfHtml(liste) {
  const namen = []; const rest = new Set(liste);
  liste.forEach(e => { if (e.vorlage_name) { if (!namen.includes(e.vorlage_name)) namen.push(e.vorlage_name); rest.delete(e); } });
  if (rest.size > 1) arr(D.mahlzeiten).forEach(m => { const t = arr(m.eintraege).map(x => x.titel); const treffer = [...rest].filter(e => t.includes(e.titel));
    if (t.length > 1 && treffer.length >= t.length && t.every(x => treffer.some(e => e.titel === x))) { namen.push(m.name); t.forEach(x => { const e = [...rest].find(y => y.titel === x); if (e) rest.delete(e); }); } });
  const zut = liste.map(e => ohneRoh(kurztitel(e.titel)));
  if (!namen.length) return `<b>${zut.slice(0, 3).map(esc).join(', ')}${zut.length > 3 ? ` und ${zut.length - 3} weitere` : ''}</b>`;
  const kopf = [...namen.map(ohneRoh), ...[...rest].map(e => ohneRoh(kurztitel(e.titel)))];
  return `<b>${kopf.map(esc).join(' + ')}</b><span class="leise klein hm-zutaten">${zut.map(esc).join(' · ')}</span>`;
}
function naechsteMahlzeitHtml(tag) {
  const alle = D.tagebuch.filter(e => e.datum === tag && e.geplant);
  // 2.35: Mahlzeiten, deren Zeitfenster vorbei ist, nur als ruhiger Hinweis („noch offen: gegessen? · verwerfen“) – nie als Haupt-✓
  const vorbei = [...new Set(alle.map(eintragSlot))].filter(slotVorbei);
  const offenHtml = vorbei.map(s => { const n = alle.filter(e => eintragSlot(e) === s); return `<p class="klein hm-offen">${esc(SLOT_NAME[s])} noch offen (${n.slice(0, 2).map(e => esc(kurztitel(e.titel))).join(', ')}${n.length > 2 ? ' …' : ''}): <button class="still klein" data-a="tb-slot-gegessen-tag" data-tag="${tag}" data-v="${s}">gegessen</button> · <button class="still klein" data-a="tb-slot-verwerfen" data-tag="${tag}" data-v="${s}">verwerfen</button></p>`; }).join('');
  const plan = alle.filter(e => !vorbei.includes(eintragSlot(e)));
  if (!plan.length) return `<section class="karte heute-mahlzeit leer-zeile" aria-label="Nächste Mahlzeit"><p class="hm-kopf">Nächste Mahlzeit</p><p class="klein leise" style="margin:0">Für heute ist nichts mehr geplant.</p>${offenHtml}<div class="knopfreihe"><a class="knopf" href="#/tagebuch">${ico('plus', 'klein')} Essen eintragen</a></div></section>`;
  const reihe = SLOTS_ALLE.map(([k]) => k); const jetztSlot = slotVonZeit();
  const slots = [...new Set(plan.map(eintragSlot))].sort((a, b) => reihe.indexOf(a) - reihe.indexOf(b));
  const k = slots.find(x => reihe.indexOf(x) >= reihe.indexOf(jetztSlot)) || slots[0];
  const liste = plan.filter(e => eintragSlot(e) === k); const kc = liste.reduce((a, e) => a + (Number(e.naehr && e.naehr.kcal) || 0), 0), pr = liste.reduce((a, e) => a + (Number(e.naehr && e.naehr.protein) || 0), 0);
  return `<section class="karte heute-mahlzeit" aria-label="Nächste Mahlzeit"><p class="hm-kopf">Nächste Mahlzeit · ${esc(SLOT_NAME[k])}</p>
    <div class="hm-zeile"><div class="hm-text">${mahlzeitKopfHtml(liste)}<span class="leise klein">${zahlDE(kc)} kcal · ${zahlDE(pr)} g Protein · geplant</span></div>
    </div>
    <div class="knopfreihe hm-knoepfe"><button class="hm-ok" data-a="tb-slot-gegessen" data-v="${k}" aria-label="${esc(SLOT_NAME[k])} als gegessen bestätigen">${ico('haken', 'klein')} gegessen</button><a class="knopf" href="#/tagebuch">ändern</a></div>${offenHtml}</section>`;
}
// Vom Vortag unbestätigt Gebliebenes einmal am Folgetag anbieten
function gesternOffenHtml() {
  const g = plusTage(heute(), -1); const n = arr(D.tagebuch).filter(e => e.datum === g && e.geplant); if (!n.length) return '';
  const slots = [...new Set(n.map(eintragSlot))].map(s => SLOT_NAME[s]);
  return `<section class="karte heute-gestern" aria-label="Gestern offen"><p class="klein" style="margin:0"><b>Gestern ${n.length === 1 ? 'noch 1 Eintrag' : `noch ${n.length} Einträge`} offen</b> (${esc(slots.join(', '))}) – gegessen oder verwerfen?</p>
    <div class="knopfreihe" style="margin:6px 0 0"><button class="klein" data-a="tb-tag-gegessen" data-v="${g}">${ico('haken', 'klein')} gegessen</button><button class="klein still" data-a="tb-tag-verwerfen" data-v="${g}">verwerfen</button><a class="knopf klein still" href="#/tagebuch/${g}">ansehen</a></div></section>`;
}
function vHeute() {
  tbDatum = heute(); if (typeof tbTagStand !== 'undefined') tbTagStand = heute();
  const tag = heute(), s = tagWerte(tag), sp = tagWerte(tag, 'plan'), ziele = aktuelleZiele(tag);
  const jetzt = typeof bgJetzt === 'function' ? bgJetzt() : new Date();
  const st = jetzt.getHours(); const gruss = st < 11 ? 'Guten Morgen' : st < 18 ? 'Guten Tag' : 'Guten Abend';
  const datum = new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
  const tr = typeof heuteTrainingInfo === 'function' ? heuteTrainingInfo() : { oben: '', unten: '' };
  const nico = typeof nicoAn === 'function' && nicoAn();
  const wf = nico ? '' : wasFehltHtml(tag, s, sp, ziele);   // 2.37: im Nico-Modus nur Sachen von der Lieblingsliste – das übernehmen die Ein-Tipp-Knöpfe
  const t = typeof trDaten === 'function' ? trDaten() : { koerpergewicht: [] };
  const kgHeute = arr(t.koerpergewicht).some(x => x.datum === tag); const kgLetzt = [...arr(t.koerpergewicht)].sort((a, b) => b.datum.localeCompare(a.datum))[0];
  // 2.45: „Jetzt“-Karte (Tagesbegleiter) – was sie zeigt, entfällt weiter unten
  let j = null; try { j = typeof bgJetztKarte === 'function' ? bgJetztKarte(tag, jetzt) : null; } catch (e) { console.warn('Jetzt-Karte', e); j = null; }
  j = j || {};
  const kgForm = `<form id="tr-kg" class="hg-form"><input type="hidden" name="datum" value="${tag}"><label class="feld"><span>Gewicht heute (kg)</span><input name="kg" type="text" inputmode="decimal" autocomplete="off" placeholder="${kgLetzt ? esc(String(kgLetzt.kg).replace('.', ',')) : 'z. B. 82,4'}" required></label><button type="submit">Speichern</button></form>`;
  const gewicht = j.gewicht ? '' : nico || typeof bgGewichtKarteHtml !== 'function' ? (kgHeute ? '' : `<section class="karte heute-gewicht" aria-label="Körpergewicht">${kgForm}${kgLetzt ? `<p class="klein leise" style="margin:2px 0 0">Zuletzt ${zahlDE(kgLetzt.kg, 1)} kg am ${esc(datumDE(kgLetzt.datum))}</p>` : ''}</section>`)
    : kgHeute || st < 11 ? bgGewichtKarteHtml(tag) : `<details class="karte heute-gewicht" aria-label="Körpergewicht"><summary><b>Gewicht</b> <span class="leise klein">heute noch nicht eingetragen</span></summary>${kgForm}${bgGewichtZeile()}</details>`;
  // 2.38/2.45: Reihenfolge Bilanz → Jetzt → nächste Mahlzeit → Training (wenn nicht in Jetzt) → alles Weitere → Mikros (zugeklappt) → Gewicht
  const nh = nico ? nicoHeuteHtml(tag, s, sp, ziele, { teile: true }) : null;
  const mikro = !nico && typeof mikroKarteHtml === 'function' ? mikroKarteHtml(tag, true) : '';
  return `<div class="heute-kopf"><p class="leise klein">${esc(datum)}</p><h1>${nico ? esc(nicoGruss()) : gruss}</h1></div>
  ${nico ? nh.oben : heuteBilanzHtml(s, sp, ziele)}
  ${j.html || ''}
  ${!nico && typeof bgWocheKarteHtml === 'function' ? bgWocheKarteHtml(jetzt) : ''}
  ${j.mahlzeit ? '' : naechsteMahlzeitHtml(tag)}
  ${wasserHtml(tag)}
  ${typeof blHeuteHtml === 'function' ? blHeuteHtml(tag) : ''}
  ${j.training ? '' : tr.oben}
  ${nico ? nh.unten : ''}
  ${gesternOffenHtml()}
  ${!nico && j.regel !== 6 && typeof bgAbendHtml === 'function' && jetzt.getHours() >= 20 ? bgAbendHtml(tag, true) : ''}
  ${D.einstellungen.hinweis_protein ? (() => { const h = D.einstellungen.hinweis_protein; return `<section class="karte heute-gestern" aria-label="Proteinziel korrigiert"><p class="klein" style="margin:0"><b>Proteinziel korrigiert${h.alt ? `: ${zahlDE(h.alt)} g → ${zahlDE(h.neu)} g` : ` auf ${zahlDE(h.neu)} g`}.</b> Bis Version 2.35 wurde „überwiegend Krafttraining“ beim Proteinbedarf nicht berücksichtigt. Rechenweg unter <a href="#/ziele">Profil › Ziele</a>.</p><div class="knopfreihe" style="margin:6px 0 0"><button class="klein" data-a="hinweis-protein-ok">Verstanden</button></div></section>`; })() : ''}
  ${!nico && typeof eigenesZielHinweisHtml === 'function' ? eigenesZielHinweisHtml() : ''}
  ${wf ? `<details class="karte heute-fehlt" aria-label="Was fehlt heute noch?"><summary><b>Was fehlt heute noch?</b> <span class="leise klein">– Vorschläge</span></summary>${wf}</details>` : ''}
  ${tr.unten}
  ${mikro ? (/mk-leer/.test(mikro) ? mikro : `<details class="karte heute-mikros"><summary><b>Mikros</b> <span class="leise klein">Vitamine und Mineralstoffe – aufklappen</span></summary>${mikro}</details>`) : ''}
  ${gewicht}
  ${startHinweiseHtml()}`;
}

/* ===================== 2.33 Aktionsmenü „…“ (Tastatur und Screenreader, schließt bei Tippen außerhalb) ===================== */
let amZaehler = 0;
function aktionsMenue(label, items) {
  const id = 'am-' + (++amZaehler); const l = items.filter(Boolean);
  return `<span class="am"><button type="button" class="am-knopf" aria-haspopup="menu" aria-expanded="false" aria-controls="${id}" aria-label="${esc(label)}">${ico('mehr')}</button><span class="am-menue" id="${id}" role="menu" aria-label="${esc(label)}" hidden>${l.map(i => `<button type="button" role="menuitem" tabindex="-1"${i.gefahr ? ' class="gefahr"' : ''} data-a="${i.a}" data-v="${esc(i.v == null ? '' : i.v)}"${i.t ? ` data-t="${esc(i.t)}"` : ''}${i.f ? ` data-f="${esc(i.f)}"` : ''}>${esc(i.text)}</button>`).join('')}</span></span>`;
}
function amSchliessen(ausser, fokusZurueck) {
  document.querySelectorAll('.am-knopf[aria-expanded="true"]').forEach(k => { if (k === ausser) return; k.setAttribute('aria-expanded', 'false'); const m = document.getElementById(k.getAttribute('aria-controls')); if (m) { m.hidden = true; m.classList.remove('oben'); } if (fokusZurueck) k.focus(); });
}
function amOeffnen(k, fokus) {
  amSchliessen(k); const m = document.getElementById(k.getAttribute('aria-controls')); if (!m) return;
  k.setAttribute('aria-expanded', 'true'); m.hidden = false;
  const r = k.getBoundingClientRect(); const unten = innerHeight - r.bottom - (document.querySelector('.nav') || { offsetHeight: 0 }).offsetHeight;
  m.classList.toggle('oben', unten < m.offsetHeight + 12 && r.top > m.offsetHeight + 12);
  m.style.right = ''; const mr = m.getBoundingClientRect(); if (mr.left < 8) m.style.right = Math.round(mr.left - 8) + 'px';   // nie links aus dem Bild ragen (z. B. Kacheln in der linken Spalte)
  const it = [...m.querySelectorAll('[role="menuitem"]')]; if (it.length) (fokus === 'letzter' ? it[it.length - 1] : it[0]).focus();
}
document.addEventListener('click', ev => {
  const k = ev.target.closest('.am-knopf');
  if (k) { ev.preventDefault(); if (k.getAttribute('aria-expanded') === 'true') amSchliessen(null); else amOeffnen(k); return; }
  if (ev.target.closest('.am-menue [role="menuitem"]')) { setTimeout(() => amSchliessen(null), 0); return; }   // Aktion läuft über die bestehenden data-a-Handler
  if (!ev.target.closest('.am-menue')) amSchliessen(null);
});
document.addEventListener('pointerdown', ev => { if (!ev.target.closest('.am')) amSchliessen(null); }, true);
document.addEventListener('keydown', ev => {
  const k = ev.target.closest && ev.target.closest('.am-knopf');
  if (k && (ev.key === 'ArrowDown' || ev.key === 'ArrowUp')) { ev.preventDefault(); amOeffnen(k, ev.key === 'ArrowUp' ? 'letzter' : 'erster'); return; }
  const m = ev.target.closest && ev.target.closest('.am-menue'); if (!m) return;
  const it = [...m.querySelectorAll('[role="menuitem"]')]; const i = it.indexOf(document.activeElement);
  if (ev.key === 'ArrowDown') { ev.preventDefault(); it[(i + 1) % it.length].focus(); }
  else if (ev.key === 'ArrowUp') { ev.preventDefault(); it[(i - 1 + it.length) % it.length].focus(); }
  else if (ev.key === 'Home') { ev.preventDefault(); it[0].focus(); }
  else if (ev.key === 'End') { ev.preventDefault(); it[it.length - 1].focus(); }
  else if (ev.key === 'Escape') { ev.preventDefault(); amSchliessen(null, true); }
  else if (ev.key === 'Tab') amSchliessen(null);
});
// Preis-Ziel eines Tagebucheintrags (Rezepte haben Preise je Zutat, daher kein Eintrag)
function eintragPreisZiel(e) { return e.lebensmittel ? ['eigen', e.lebensmittel] : e.produkt ? ['marke', e.produkt] : e.zutat ? ['lm', e.zutat] : null; }
function eintragMenue(e) {
  const pz = eintragPreisZiel(e); const n = kurztitel(e.titel || 'Eintrag');
  return aktionsMenue(`Aktionen für ${n}`, [
    { a: 'tb-edit', v: e.id, f: 'menge', text: 'Menge ändern' },
    e.geplant && e.datum <= heute() ? { a: 'tb-gegessen', v: e.id, text: 'Als gegessen bestätigen' } : null,
    { a: 'tb-kopie', v: e.id, text: 'Erneut eintragen' },
    { a: 'tb-edit', v: e.id, f: 'datum', text: 'Auf anderen Tag verschieben' },
    { a: 'tb-eintrag-merken', v: e.id, text: 'Als Vorlage merken' },
    pz ? { a: 'preis-dlg', t: pz[0], v: pz[1], text: 'Preis eintragen' } : null,
    e.rezept ? { a: 'tb-rezept-oeffnen', v: e.rezept, text: 'Rezept öffnen' } : null,
    { a: 'tb-weg', v: e.id, text: 'Löschen', gefahr: true }]);
}
function slotMenue(k, geplant, tag) {
  return aktionsMenue(`Aktionen für ${SLOT_NAME[k]}`, [
    geplant && tag <= heute() ? { a: 'tb-slot-gegessen', v: k, text: 'Geplantes als gegessen' } : null,
    geplant ? { a: 'tb-slot-ersetzen', v: k, text: 'Ersetzen durch …' } : null,
    { a: 'tb-kopie-vorschau', v: k, text: 'Auf andere Tage übertragen …' },
    { a: 'tb-slot-merken', v: k, text: 'Als eigene Mahlzeit merken' },
    geplant ? { a: 'tb-slot-verwerfen', v: k, text: 'Geplantes entfernen', gefahr: true } : null]);
}
/* 2.41.1 (A4): „Ersetzen durch …“ – öffnet die Suche für diese Mahlzeit; sobald dort etwas eingetragen ist, wird das Geplante entfernt (Rückgängig möglich) */
let tbErsetzen = null;
function ersetzenHinweisHtml(tag) {
  const t = tbErsetzen; if (!t || t.tag !== tag) return '';
  return `<p class="hinweis klein tb-ersetzen">Ersetzt geplantes ${esc(SLOT_NAME[t.slot])} (${esc(t.namen)}) – nach dem Eintragen wird das Geplante entfernt. <button class="klein still" data-a="tb-ersetzen-ab">Abbrechen</button></p>`;
}
document.addEventListener('click', ev => {
  const b = ev.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a, v = b.dataset.v;
  if (a === 'tb-edit' && b.dataset.f) { const f = b.dataset.f; setTimeout(() => { const i = document.querySelector(`form[data-tb-edit] [name="${f}"]`); if (i) { i.scrollIntoView({ block: 'center' }); i.focus(); if (i.select && f === 'menge') i.select(); } }, 60); }
  if (a === 'tb-rezept-oeffnen') location.hash = '#/rezept/' + v;
  if (a === 'vk-bearbeiten') location.hash = '#/produkte/vorlage-' + v;
  if (a === 'tb-eintrag-merken') { const e0 = D.tagebuch.find(x => x.id === v); if (!e0) return;
    const name = (prompt('Name der Vorlage (z. B. „Quark mit Beeren“):', kurztitel(e0.titel || '')) || '').trim(); if (!name) return;
    aendere(`Als Vorlage „${name.slice(0, 40)}“ gemerkt`, d => { const n = JSON.parse(JSON.stringify(e0)); ['id', 'datum', 'kochprotokoll', 'geplant', 'gegessen_am', 'restportion'].forEach(x => delete n[x]); if (n.quelle === 'restportion') n.quelle = 'kopie';
      (d.mahlzeiten = d.mahlzeiten || []).push({ id: uid('mzv'), name: name.slice(0, 40), slot: eintragSlot(e0), eintraege: [n], erstellt: heute() }); }); }
});

/* ===================== 2.42 (F3) Getränkezähler – optional, standardmäßig aus ===================== */
const wasserEinst = () => Object.assign({ an: false, ziel: 1500 }, (D.einstellungen || {}).wasser || {});
function wasserHtml(tag) {
  const w = wasserEinst(); if (!w.an) return ''; const ml = Number(((D.tage || {})[tag] || {}).wasser_ml) || 0; const pz = Math.min(100, Math.round(ml / w.ziel * 100));
  return `<section class="karte heute-wasser" aria-label="Getränke"><div class="hw-zeile"><span><b>Getränke</b> <span class="klein">${zahlDE(ml)} / ${zahlDE(w.ziel)} ml</span></span><span class="knopfreihe" style="margin:0"><button class="klein still" data-a="wasser" data-v="-250" aria-label="250 ml weniger" ${ml ? '' : 'disabled'}>−</button><button class="klein haupt" data-a="wasser" data-v="250">+250 ml</button></span></div><span class="spur" aria-hidden="true"><i class="${ml >= w.ziel ? 'voll' : ''}" style="width:${pz}%"></i></span></section>`;
}
function wasserEinstellungHtml() {
  const w = wasserEinst();
  return `<div class="karte"><h2 style="margin-top:0">Getränkezähler</h2><p class="leise klein">Optional: ein Knopf „+250 ml“ auf „Heute“. Zählt nur, was du antippst.</p>
    <label><input type="checkbox" data-a="wasser-an" ${w.an ? 'checked' : ''}> Getränkezähler zeigen</label>
    <label class="feld" style="margin-top:6px"><span>Tagesziel (ml)</span><input type="number" min="250" max="6000" step="250" value="${esc(w.ziel)}" data-wasser-ziel style="width:7em"></label></div>`;
}
document.addEventListener('click', ev => { const b = ev.target.closest('[data-a="wasser"]'); if (!b) return; const t = heute(); const dv = Number(b.dataset.v) || 0;
  aendere(null, d => { d.tage = d.tage || {}; const alt = Number((d.tage[t] || {}).wasser_ml) || 0; d.tage[t] = Object.assign({}, d.tage[t], { wasser_ml: Math.max(0, alt + dv) }); }); });
document.addEventListener('change', ev => { const c = ev.target;
  if (c.dataset && c.dataset.a === 'wasser-an') aendere(c.checked ? 'Getränkezähler an' : 'Getränkezähler aus', d => { d.einstellungen.wasser = Object.assign({}, wasserEinst(), { an: c.checked }); }, { neuZeichnen: false });
  if (c.hasAttribute && c.hasAttribute('data-wasser-ziel')) { const z = Number(c.value); if (z >= 250) aendere('Tagesziel Getränke gespeichert', d => { d.einstellungen.wasser = Object.assign({}, wasserEinst(), { ziel: z }); }, { neuZeichnen: false }); } });

/* ===================== 2.42 (F4) Auswertung Woche / Monat ===================== */
// Ø kcal und Eiweiß (Tage mit Einträgen), Tage im Ziel (kcal ±10 %, Eiweiß ≥ 90 %), Gewichtsverlauf, Kosten aus den Preisen der Einträge („mind.“ bei Lücken)
let awZeitraum = 7;
function auswertungZeitraumHtml(tag) {
  const n = awZeitraum; const bis = tag > heute() ? heute() : tag; const tage = [...Array(n)].map((_, i) => plusTage(bis, i - n + 1));
  const ziele = aktuelleZiele(); const w = tage.map(t => ({ t, s: tagWerte(t) })).filter(x => x.s.eintraege);
  const mittel = k => w.length ? w.reduce((s, x) => s + (Number(x.s[k]) || 0), 0) / w.length : null;
  const imZiel = ziele && ziele.kcal ? w.filter(x => Math.abs(x.s.kcal - ziele.kcal) <= ziele.kcal * 0.1 && (!ziele.protein || x.s.protein >= ziele.protein * 0.9)).length : null;
  const ein = arr(D.tagebuch).filter(e => !e.geplant && tage.includes(e.datum)); let kosten = 0, ohne = 0, mind = false;
  ein.forEach(e => { const x = eintragKosten(e); if (x.k == null) { if (!e.restportion) ohne++; return; } kosten += x.k; if (x.offen) mind = true; });   // vorhandene Kostenlogik der Einträge (2.38)
  const kg = arr((typeof trDaten === 'function' ? trDaten() : {}).koerpergewicht).filter(x => tage.includes(x.datum)).sort((a, b) => a.datum.localeCompare(b.datum));
  const gew = kg.length ? `${zahlDE(kg[0].kg, 1)} kg (${esc(datumDE(kg[0].datum))})${kg.length > 1 ? ` → ${zahlDE(kg[kg.length - 1].kg, 1)} kg (${esc(datumDE(kg[kg.length - 1].datum))}), ${kg[kg.length - 1].kg - kg[0].kg >= 0 ? '+' : ''}${zahlDE(kg[kg.length - 1].kg - kg[0].kg, 1)} kg` : ''}` : 'kein Gewicht erfasst';
  return `<div class="karte aw-zeitraum"><div class="segment klein" role="group" aria-label="Zeitraum">${[[7, 'Woche'], [30, 'Monat']].map(([k, l]) => `<button type="button" data-a="aw-zeitraum" data-v="${k}" aria-pressed="${n === k}">${l}</button>`).join('')}</div>
    <dl class="kosten-liste klein"><dt>Tage mit Einträgen</dt><dd>${w.length} von ${n}</dd>
    <dt>Ø Energie</dt><dd>${mittel('kcal') != null ? zahlDE(mittel('kcal')) + ' kcal' : '–'}${ziele && ziele.kcal ? ` (Ziel ${zahlDE(ziele.kcal)})` : ''}</dd>
    <dt>Ø Eiweiß</dt><dd>${mittel('protein') != null ? zahlDE(mittel('protein')) + ' g' : '–'}${ziele && ziele.protein ? ` (Ziel ${zahlDE(ziele.protein)} g)` : ''}</dd>
    <dt>Tage im Ziel</dt><dd>${imZiel != null ? `${imZiel} von ${w.length} <span class="leise">(kcal ±10 %, Eiweiß ≥ 90 %)</span>` : 'ohne kcal-Ziel nicht bewertbar'}</dd>
    <dt>Gewicht</dt><dd>${gew}</dd>
    <dt>Kosten</dt><dd>${ein.length ? `${ohne || mind ? 'mind. ' : ''}${eur(kosten)}${ohne ? ` <span class="leise">(${ohne} ${ohne === 1 ? 'Eintrag' : 'Einträge'} ohne Preis)</span>` : ''}` : '–'}</dd></dl>
    <p class="leise klein">Nur bestätigte Einträge. Kosten aus deinen gespeicherten Preisen (verbrauchter Anteil, nicht ganze Packungen); Restportionen sind beim Kochen schon gezählt.</p></div>`;
}
document.addEventListener('click', ev => { const b = ev.target.closest('[data-a="aw-zeitraum"]'); if (!b) return; awZeitraum = Number(b.dataset.v) || 7; route(); });

/* ===================== 2.42 (D) Nährstoff-Wissen – nur auf Antippen ===================== */
// Texte aus data/naehrstoff-wissen.js (mit Quellen). „Gute Quellen“ rechnet die App aus den Nährwerten (je 100 g), bevorzugt Vorrat und
// eigene Produkte, ohne Ausschlüsse/Abneigungen. „Wie viel“ = dieselben Referenzwerte wie die Mikro-Karte bzw. deine Ziele.
const WISSEN_VIEL_DRIN = ['gesfs', 'zucker', 'salz', 'natrium'];
const wissenDa = k => typeof NAEHRSTOFF_WISSEN !== 'undefined' && !!NAEHRSTOFF_WISSEN[k];
const wissenKnopf = (k, name) => wissenDa(k) ? `<button type="button" class="ni" data-a="wissen" data-v="${esc(k)}" aria-label="Wissen: ${esc(name || NAEHRSTOFF_WISSEN[k].name)}">ⓘ</button>` : '';
// 2.42.1 (A6): sortiert nach Menge je ÜBLICHER PORTION (nicht je 100 g), nur Alltagslebensmittel; Vorrat, eigene Produkte und Lieblinge zuerst
function wissenPortion(z) {
  const n = z.name.toLowerCase(), k = z.kategorie;
  if (/kondens/.test(n)) return null;
  if (/fett i\. ?tr|käse|gouda|edamer|greyerzer|tilsiter|cheddar|emmentaler|halloumi|feta/.test(n)) return 30;
  if (/salami|wurst|würst|aufschnitt|schinken|leberkäse|speck|pastete|corned/.test(n)) return 30;
  if (k === 'fleisch' || k === 'fisch') return /leber|niere|herz/.test(n) ? null : 150;
  if (k === 'ei') return /eigelb|eiweiß|eiklar/.test(n) ? null : 110;
  if (k === 'milch') return /käse|gouda|mozzarella|feta|parmesan|emmentaler|camembert/.test(n) ? 30 : /quark|skyr|joghurt/.test(n) ? 250 : /milch|drink|kefir|buttermilch/.test(n) ? 250 : /sahne|butter/.test(n) ? null : 150;
  if (k === 'huelsenfrucht') return /gekocht|konserve|dose|abgetropft/.test(n) ? 150 : 60;
  if (k === 'getreide') return /brot|toast|brötchen|semmel|tortilla|wrap/.test(n) ? 60 : /flocken|müsli|granola/.test(n) ? 50 : /gekocht/.test(n) ? 200 : /reis|nudel|pasta|spaghetti|couscous|bulgur|quinoa/.test(n) ? 80 : null;
  if (k === 'gemuese' || k === 'obst') { if (/knoblauch|chili|peperoni|ingwer|meerrettich|kapern|oliven|zitronenschale/.test(n)) return null;
    const w = (Object.values(z.bls || {})[0] || {}).werte || {}; if (Number(w.kcal) > 150 || Number(w.protein) > 15) return null;   // Trockenware/Chips: keine 150-g-Portion
    return 150; }
  if (k === 'fett') return /nuss|nüsse|mandel|kerne|samen/.test(n) ? 25 : null;
  return null;   // Gewürze, „sonstiges“: keine Portion → nicht als Quelle
}
function wissenLebensmittel(k) {
  if (k === 'kcal') return [];
  const ab = (D.einstellungen || {}).abneigungen || {};
  const eigen = new Set([...arr(D.vorrat).map(v => v.zutat), ...arr(D.lebensmittel).map(l => l.zutat), ...arr((D.einstellungen || {}).lieblinge).filter(x => x.art === 'zutat').map(x => x.ref)].filter(Boolean));
  const l = K.zutaten.map(z => { const w = (Object.values(z.bls || {})[0] || {}).werte || {}; const p = wissenPortion(z); return [z, p ? Number(w[k]) * p / 100 : 0, p]; })
    .filter(([z, v]) => v > 0 && !(k === 'vit_c' && (z.kategorie === 'fleisch' || z.kategorie === 'fisch')) && !/gelatine|nori|alge|getrocknet|trocken|pulver|extrakt|hefe|würze|schnetzel|textur|granulat|instant|konzentrat/i.test(z.name) && !zutatPruefung(z).hart.length && !(Number(ab[z.id]) >= 1));
  if (!l.length) return [];
  const top = Math.max(...l.map(x => x[1])); const sort = (a, b) => b[1] - a[1];
  const ausEigen = l.filter(([z, v]) => eigen.has(z.id) && v >= top * 0.15).sort(sort).slice(0, 3);
  // je Lebensmittelart höchstens ein Eintrag (nicht fünfmal Hähnchen in Varianten)
  const gesehen = new Set(ausEigen.map(([z]) => z.name.split(/[ ,(]/)[0])); const proKat = {}; ausEigen.forEach(([z]) => { proKat[z.kategorie] = (proKat[z.kategorie] || 0) + 1; });
  const rest = l.filter(x => !ausEigen.includes(x)).sort(sort).filter(([z]) => { const s = z.name.split(/[ ,(]/)[0]; if (gesehen.has(s) || (proKat[z.kategorie] || 0) >= 2) return false; gesehen.add(s); proKat[z.kategorie] = (proKat[z.kategorie] || 0) + 1; return true; });
  return [...ausEigen, ...rest].slice(0, 6).map(([z, v, p]) => ({ name: z.name, w: v, portion: p, eigen: eigen.has(z.id) }));
}
function wissenMengeHtml(k) {
  const n = K.naehrstoffe && K.naehrstoffe[k]; const ziele = typeof aktuelleZiele === 'function' ? aktuelleZiele() : null;
  if (['kcal', 'protein', 'kh', 'fett', 'ballaststoffe'].includes(k)) return ziele && ziele[k] != null && ziele[k] !== '' ? `Dein Ziel: <b>${zahlDE(ziele[k])} ${k === 'kcal' ? 'kcal' : 'g'}</b> am Tag (${esc(ziele.herkunft || '')}).` : 'Kein Ziel festgelegt – unter <a href="#/ziele">Ziele</a> möglich.';
  if (!n) return 'Richtwerte stehen bei der Quelle unten.';
  const r = typeof refWert === 'function' ? refWert(k, refPerson()) : null; const o = typeof obergrenzeWert === 'function' ? obergrenzeWert(k) : null; const e = esc(n.einheit);
  return `${r ? `Referenzwert für dich: <b>${r.mehrere ? zahlDE(r.min, 1) + '–' : ''}${zahlDE(r.max, r.max < 10 ? 1 : 0)} ${e}</b> am Tag (${esc({ empfehlung: 'Empfehlung', schaetzwert: 'Schätzwert', richtwert: 'Richtwert' }[r.art] || r.art || '')}).` : 'Noch kein Referenzwert – dafür sind Alter und Geschlecht unter „Persönliche Angaben“ nötig.'}${o ? ` Höchstmenge: ${zahlDE(o.wertApp, o.wertApp < 10 ? 1 : 0)} ${e}${o.gilt_fuer !== 'gesamtzufuhr' ? ' (gilt nur für Nahrungsergänzung bzw. eine bestimmte Form)' : ''}.` : ''}`;
}
function wissenInhaltHtml(k, kurz) {
  const w = NAEHRSTOFF_WISSEN[k]; const nico = typeof nicoAn === 'function' && nicoAn(); const lm = wissenLebensmittel(k);
  const lmHtml = lm.length ? `<h4>${WISSEN_VIEL_DRIN.includes(k) ? 'Steckt viel drin in' : 'Gute Quellen'}</h4><p class="klein">${lm.map(x => `${esc(x.name)} <span class="leise">(${zahlDE(x.portion)} g)</span>${x.eigen ? ' <span class="chip">hast du</span>' : ''}`).join(' · ')} <span class="leise">– je übliche Portion</span></p>` : '';
  const quellen = `<p class="leise klein">Quellen: ${arr(w.quellen).map(q => `<a href="${esc(q.url)}" target="_blank" rel="noopener">${esc(q.name)}</a> (gelesen ${esc(datumDE(q.gelesen))})`).join(' · ')}</p>`;
  if (nico) return `<p>${esc(w.nico || w.wofuer)}</p>${lmHtml}${quellen}`;
  return `<p>${esc(w.wofuer)}</p><h4>Warum für dich</h4><p class="klein">${esc(w.relevant)}</p>${lmHtml}
    <details class="klein"${kurz ? '' : ' open'}><summary>Mehr dazu</summary><h4>Wie viel</h4><p>${wissenMengeHtml(k)}</p><h4>Zu viel / zu wenig</h4><p>${esc(w.zuviel_zuwenig)}</p></details>${quellen}`;
}
let wissenOffen = false;
function wissenZu(ausHistorie) { const s = document.getElementById('wissen-sheet'); if (!s) return; s.remove(); document.body.classList.remove('sheet-offen'); if (wissenOffen && !ausHistorie) { wissenOffen = false; history.back(); } wissenOffen = false; }
function wissenAuf(k) {
  if (!wissenDa(k)) return; wissenZu(true); const w = NAEHRSTOFF_WISSEN[k];
  const s = document.createElement('div'); s.id = 'wissen-sheet'; s.className = 'sheet-huelle';
  s.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="wissen-titel"><div class="sheet-kopf"><h3 id="wissen-titel">${esc(w.name)}</h3><button class="klein still" data-a="wissen-zu" aria-label="Schließen">✕</button></div><div class="sheet-inhalt">${wissenInhaltHtml(k, true)}</div></div>`;
  document.body.appendChild(s); document.body.classList.add('sheet-offen'); wissenOffen = true; history.pushState({ wissen: k }, '');
  setTimeout(() => { const b = s.querySelector('[data-a="wissen-zu"]'); if (b) b.focus(); }, 30);
}
document.addEventListener('click', ev => { const b = ev.target.closest('[data-a="wissen"]'); if (b) { ev.preventDefault(); ev.stopPropagation(); wissenAuf(b.dataset.v); return; }
  if (ev.target.closest('[data-a="wissen-zu"]') || ev.target.id === 'wissen-sheet') wissenZu(false); }, true);
document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && document.getElementById('wissen-sheet')) wissenZu(false); });
window.addEventListener('popstate', () => { if (document.getElementById('wissen-sheet')) wissenZu(true); });
window.addEventListener('hashchange', () => { if (document.getElementById('wissen-sheet')) wissenZu(true); });
/* Nährstoff-Lexikon (Mehr › Wissen): dieselben Texte als Liste */
function vWissen() {
  const keys = typeof NAEHRSTOFF_WISSEN !== 'undefined' ? Object.keys(NAEHRSTOFF_WISSEN) : [];
  return `<p class="zurueck-link klein"><a href="#/mehr">${ico('zurueck', 'klein')} Profil & Einstellungen</a></p><h1>Nährstoff-Lexikon</h1>
  <p class="leise klein">Wofür ein Nährstoff da ist und wo er drinsteckt – zum Nachlesen. Keine Diagnose; bei Beschwerden: Hausarztpraxis.</p>
  ${keys.map(k => `<details class="karte wissen-eintrag"><summary><b>${esc(NAEHRSTOFF_WISSEN[k].name)}</b><br><span class="leise klein">${esc(NAEHRSTOFF_WISSEN[k].wofuer)}</span></summary>${wissenInhaltHtml(k, false)}</details>`).join('')}`;
}

/* ===================== 2.42 (C2) Vorrat beim Eintragen ===================== */
// Zieht beim Eintragen (bzw. beim „✓ gegessen“ geplanter Einträge) die Menge vom Vorrat ab, wenn die Zutat dort mit Menge steht.
// Kein Abzug: geplante Einträge, Restportionen und Portionen aus dem Kochen (dort wurde beim „Fertig gekocht“ schon abgezogen),
// ganze Rezeptportionen ohne Kochvorgang in der App (unklar, ob selbst gekocht) und Lebensmittel, bei denen „aus meinem Vorrat“ aus ist.
function eintragVorratZutat(e) {
  if (e.zutat && !/^bls:/.test(e.zutat)) return e.zutat;
  if (e.produkt) { const p = arr(K.produkte).find(x => x.id === e.produkt); return p && p.zutat ? p.zutat : null; }
  if (e.lebensmittel) { const l = arr(D.lebensmittel).find(x => x.id === e.lebensmittel); return l && l.zutat ? l.zutat : null; }
  return null;
}
const vorratAbAn = zid => ((D.einstellungen || {}).vorrat_ab || {})[zid] !== false;
function vorratBeimEintragen(d, vorherIds, vorherGeplant) {
  const leer = [];
  arr(d.tagebuch).forEach(e => {
    if (e.geplant || e.vorrat_ab || e.restportion || e.kochprotokoll || ['restportion', 'kochen', 'fertig', 'frisch'].includes(e.quelle)) return;
    const neu = !vorherIds.has(e.id) || vorherGeplant.has(e.id); if (!neu) return;
    const zid = eintragVorratZutat(e); const g = Number(e.gramm); if (!zid || !(g > 0) || !((d.einstellungen.vorrat_ab || {})[zid] !== false)) return;
    const einh = e.einheit === 'ml' ? 'ml' : 'g'; const passend = arr(d.vorrat).filter(v => v.zutat === zid && v.menge != null && v.menge !== '' && (v.einheit || 'g') === einh);
    if (!passend.length) return;
    let rest = g; passend.sort((a, b) => (b.geoeffnet ? 1 : 0) - (a.geoeffnet ? 1 : 0));
    for (const v of passend) { const nimm = Math.min(rest, Number(v.menge)); v.menge = Math.round((Number(v.menge) - nimm) * 10) / 10; rest -= nimm; if (rest <= 0) break; }
    e.vorrat_ab = { zutat: zid, menge: Math.round((g - Math.max(0, rest)) * 10) / 10, einheit: einh };
    if (!arr(d.vorrat).some(v => v.zutat === zid && (v.menge == null || v.menge === '' || Number(v.menge) > 0))) leer.push(zid);
    d.vorrat = arr(d.vorrat).filter(v => !(v.zutat === zid && v.menge != null && v.menge !== '' && Number(v.menge) <= 0));
  });
  return [...new Set(leer)];
}
function vorratLeerFragen(leer) {
  const zid = leer[0]; const name = (Z[zid] || {}).name || zid;
  setTimeout(() => frageZeigen(`${name} ist leer – auf die Einkaufsliste?`, () => aendere(`${name} steht auf der Einkaufsliste`, d => { d.einkauf.nachkaufen = arr(d.einkauf.nachkaufen).filter(x => x.zutat !== zid).concat([{ id: uid('nk'), zutat: zid, name, datum: heute() }]); }), { jaText: 'Ja', neinText: 'Nein' }), 120);
}
// Schalter in der Trefferzeile: nur, wenn die Zutat im Vorrat ist; die Wahl gilt je Zutat
function vorratSchalterHtml(zid, id) {
  if (!zid) return ''; const v = vorratMenge(zid); if (!v.vorhanden || v.unbekannt && !v.menge) return '';
  const einh = vorratEinheit(zid) || 'g';
  return `<label class="klein vr-schalter"><input type="checkbox" data-vorrat-ab="${esc(zid)}" ${vorratAbAn(zid) ? 'checked' : ''}> aus meinem Vorrat <span class="leise">(${fmtMenge(v.menge, einh)} ${esc(einh)} da)</span></label>`;
}
document.addEventListener('change', ev => { const c = ev.target; if (!c.dataset || !c.dataset.vorratAb) return; const zid = c.dataset.vorratAb;
  aendere(null, d => { d.einstellungen.vorrat_ab = Object.assign({}, d.einstellungen.vorrat_ab); if (c.checked) delete d.einstellungen.vorrat_ab[zid]; else d.einstellungen.vorrat_ab[zid] = false; }, { neuZeichnen: false }); });
/* Nachkaufen: kleine Liste über der Einkaufsliste (aus „… ist leer – auf die Einkaufsliste?“) */
function nachkaufenHtml() {
  const l = arr(D.einkauf && D.einkauf.nachkaufen); if (!l.length) return '';
  return `<section class="karte ek ek-nachkaufen" aria-label="Nachkaufen"><h2 style="margin-top:0">Nachkaufen (${l.length})</h2><ul class="eintraege kompakt">${l.map(x => `<li><label><input type="checkbox" data-a="nk-weg" data-v="${esc(x.id)}"> ${esc(x.name)}</label><span class="leise klein">leer seit ${esc(datumDE(x.datum))}</span></li>`).join('')}</ul><p class="leise klein">Abhaken = gekauft bzw. erledigt (Rückgängig möglich).</p></section>`;
}
document.addEventListener('click', ev => { const b = ev.target.closest('[data-a="nk-weg"]'); if (!b) return; const v = b.dataset.v; aendere('Von „Nachkaufen“ entfernt', d => { d.einkauf.nachkaufen = arr(d.einkauf.nachkaufen).filter(x => x.id !== v); }); });

/* ===================== 2.42 (C1) „Was hab ich da?“-Baukasten (ohne KI, offline) ===================== */
// Vorrat ist vorausgewählt; Antippen fügt hinzu bzw. nimmt weg. Gerichte aus BAUKASTEN-Mustern (Basis + Eiweiß + Soße + Gemüse),
// dazu passende Katalogrezepte („alles da“ vor „1 Zutat fehlt“). Ausschlüsse, Abneigungen (ab „meide ich“) und Tageshöchstmengen gelten.
let bkPlus = new Set(), bkMinus = new Set(), bkListe = [], bkSlot = null, bkOffen = true;   // 2.42.1: Zutatenliste bleibt offen, bis du sie zuklappst
document.addEventListener('toggle', ev => { if (ev.target.classList && ev.target.classList.contains('bk-zutaten')) bkOffen = ev.target.open; }, true);
const BK_ANTEIL = { fruehstueck: 0.25, vormittag: 0.1, mittag: 0.3, nachmittag: 0.1, abend: 0.3, snack: 0.15 };
function bkVorrat() { return new Set(arr(D.vorrat).filter(v => !(v.verbrauchsdatum && tageBis(v.verbrauchsdatum) < 0) && (v.menge == null || v.menge === '' || Number(v.menge) > 0)).map(v => v.zutat)); }
function bkVerfuegbar() { const s = bkVorrat(); bkMinus.forEach(z => s.delete(z)); bkPlus.forEach(z => s.add(z)); return s; }
function bkOk(k) { const ab = (D.einstellungen.abneigungen || {}); const gut = zid => !Z[zid] || (!zutatPruefung(Z[zid]).hart.length && !((Number(ab[zid]) || 0) >= 2));
  return !!Z[k.zutat] && gut(k.zutat) && arr(k.extra).every(([z]) => gut(z)); }
function bkTeilWerte(zid, g) { const z = Z[zid]; if (!z || !(g > 0)) return null; const alt = tbDatum; const e = lebensmittelEintrag(z, g, 'g'); tbDatum = alt; return e; }
function bkPreis(zid, g) { const p = typeof planPreis === 'function' ? planPreis({ zutat: zid, einheit: 'g' }) : null; return p ? p.preis / p.packung * g : null; }
function bkGerichte(verf, slot) {
  const B = typeof BAUKASTEN !== 'undefined' ? BAUKASTEN : null; if (!B) return [];
  const da = k => verf.has(k.zutat);
  const basen = B.basis.filter(bkOk), eiw = B.eiweiss.filter(bkOk), sos = B.sosse.filter(bkOk), gem = B.gemuese.filter(bkOk);
  const ziele = aktuelleZiele(heute()); const zielP = ziele && Number(ziele.protein) > 0 ? Math.max(25, Math.min(60, Number(ziele.protein) * (BK_ANTEIL[slot] || 0.3))) : null;
  const maxTag = ((D.einstellungen.wf_regeln || {}).zutat_max_tag) || {};
  const heuteG = zid => arr(D.tagebuch).filter(e => e.datum === heute() && eintragZutat(e) === zid).reduce((s, e) => s + (Number(e.gramm) || 0), 0);
  const kand = [];
  for (const e of eiw) for (const b of basen) {
    if (e.passt && !e.passt.includes(b.id)) continue;
    const sossen = e.kalt ? [null] : [null, ...sos.filter(s => (!s.passt || s.passt.includes(b.id)) && s.zutat !== e.zutat && !(s.kalt && !b.kalt && s.id === 'skyr-kraeuter'))];
    for (const s of sossen) {
      const gOk = x => da(x) && (!x.kalt || b.kalt || e.kalt); const g = gem.find(x => gOk(x) && !seltenerBis(x.zutat)) || gem.find(gOk) || null;   // 2.48: „seltener“-Gemüse nur, wenn nichts anderes da ist
      const teile = [b, e, s, g].filter(Boolean); const fehlt = teile.filter(t => !da(t));
      if (fehlt.length > 1 || (!da(b) && !da(e))) continue;
      const mag = typeof ekMagZutat === 'function' && (ekMagZutat(e.zutat) || ekMagZutat(b.zutat)); kand.push({ b, e, s, g, fehlt, mag, score: fehlt.length * 10 - (s && da(s) ? 3 : 0) - (g ? 1 : 0) - (mag ? 1.5 : 0) });
    }
  }
  // 2.42.1 (A5): zwei gewählte Eiweißquellen kombinieren – Fleisch/Fisch + Eier, z. B. „Hähnchen & Ei in Tomatensoße mit Reis“
  const eiQ = eiw.find(x => x.id === 'ei' && da(x));
  if (eiQ) for (const k of kand.filter(k => k.e.fleisch && !k.fehlt.length && !k.e.kalt).slice(0, 2)) kand.push(Object.assign({}, k, { e2: eiQ, score: k.score - 2 }));
  kand.sort((x, y) => x.score - y.score);
  // Menge eines Eiweißteils: ans Ziel anpassen, dann deckeln (Eier ≤ 3 Stück, Fleisch/Fisch ≤ 200 g, Quark/Skyr nur ganze Becher), Tageshöchstmenge
  const menge = (q, wunsch) => { let g = Math.max(q.g * 0.6, Math.min(q.g * 1.6, wunsch));
    if (q.becher) g = q.becher.reduce((a, c) => Math.abs(c - g) < Math.abs(a - g) ? c : a, q.becher[0]);
    else if (q.stueck) g = Math.max(1, Math.round(g / q.stueck)) * q.stueck; else g = Math.round(g / 10) * 10;
    if (q.max) g = Math.min(g, q.stueck ? Math.floor(q.max / q.stueck) * q.stueck : q.max);
    let hinweis = ''; if (maxTag[q.zutat] != null) { const rest = Math.max(0, maxTag[q.zutat] - heuteG(q.zutat)); if (g > rest) { g = q.stueck ? Math.floor(rest / q.stueck) * q.stueck : Math.floor(rest / 10) * 10; hinweis = `auf deine Tageshöchstmenge (${zahlDE(maxTag[q.zutat])} g) begrenzt`; } }
    return { g, hinweis }; };
  const proP = zid => { const w = bkTeilWerte(zid, 100); return w ? Number(w.naehr.protein) || 0 : 0; };
  const proE = {}; const out = [];
  for (const k of kand) { if ((proE[k.e.id + (k.e2 ? '+' : '')] || 0) >= 2 || out.length >= 6) continue; proE[k.e.id + (k.e2 ? '+' : '')] = (proE[k.e.id + (k.e2 ? '+' : '')] || 0) + 1;
    const andere = [k.b, k.s, k.g].filter(Boolean).reduce((s, t) => s + proP(t.zutat) * t.g / 100, 0);
    const e2g = k.e2 ? k.e2.stueck * 2 : 0; const e2p = k.e2 ? proP(k.e2.zutat) * e2g / 100 : 0;
    const m1 = menge(k.e, zielP && proP(k.e.zutat) > 0 ? (zielP - andere - e2p) / proP(k.e.zutat) * 100 : k.e.g); const eg = m1.g; if (!(eg > 0)) continue;
    const pfanne = [k.e, k.e2, k.g].some(t => t && (B.BAUSTEINE[t.baustein] || {}).pfanne);
    let teile = [[k.b.zutat, k.b.g], [k.e.zutat, eg], ...(k.e2 ? [[k.e2.zutat, e2g]] : []), ...(k.s ? [[k.s.zutat, k.s.g], ...arr(k.s.extra)] : []), ...(k.g ? [[k.g.zutat, k.g.g]] : []), ...(pfanne ? [[B.oel.zutat, B.oel.g]] : [])].filter(([z]) => Z[z]);
    const protSumme = l => l.map(([z, g]) => bkTeilWerte(z, g)).filter(Boolean).reduce((s, w) => s + (Number(w.naehr.protein) || 0), 0);
    // Ziel nicht erreicht → zweite Eiweißquelle als Nachtisch (nur wenn gewählt bzw. im Vorrat), sonst ehrlich die Lücke nennen
    let zusatz = null, luecke = null;
    if (zielP && protSumme(teile) < zielP - 5) { const nach = eiw.find(x => x.kalt && da(x) && x.zutat !== k.e.zutat);
      if (nach) { const ng = (nach.becher || [nach.g])[0]; zusatz = `+ ${zahlDE(ng)} g ${nach.name} als Nachtisch`; teile = [...teile, [nach.zutat, ng]]; }
      if (protSumme(teile) < zielP - 5) luecke = Math.round(zielP - protSumme(teile)); }
    const werte = teile.map(([z, g]) => bkTeilWerte(z, g)).filter(Boolean); const sum = key => werte.reduce((s, w) => s + (Number(w.naehr[key]) || 0), 0);
    const preise = teile.map(([z, g]) => bkPreis(z, g)); const preis = preise.reduce((s, p) => s + (p || 0), 0); const ohnePreis = preise.filter(p => p == null).length;
    const name = `${k.e.name}${k.e2 ? ' & Ei' : ''}${k.s ? ' ' + k.s.name_in : ''} mit ${k.b.name}${k.g ? ' und ' + k.g.name : ''}`;
    const bs = [k.b, k.e, k.e2, k.g, k.s].filter(Boolean).map(t => { const x = B.BAUSTEINE[t.baustein] || {}; return (x.reiskocher && hatGeraet('reiskocher')) ? x.reiskocher : (x.eierkocher && hatGeraet('eierkocher') && !k.s) ? x.eierkocher : x.text; }).filter(Boolean);
    const sicher = [...new Set([k.b, k.e].map(t => (B.BAUSTEINE[t.baustein] || {}).sicher).filter(Boolean))].map(s => B.SICHER[s]);
    out.push({ name, mag: k.mag, teile, kcal: sum('kcal'), protein: sum('protein'), preis, ohnePreis, fehlt: k.fehlt.map(t => t.zutat), anleitung: [...new Set(bs)], sicher, maxHinweis: m1.hinweis, zusatz, luecke, zielP });
  }
  return out;
}
function bkRezepte(verf) {
  const grund = new Set(arr(D.einstellungen.grundvorrat));
  return K.rezepte.map(r0 => R[r0.id] || r0).filter(r => !arr(typeof ausgeschlossen === 'function' ? ausgeschlossen(r) : []).length).map(r => {
    const noetig = [...new Set(r.zutaten.filter(z => z.zutat && z.bedarf !== 'optional' && z.bedarf !== 'grundvorrat' && !grund.has(z.zutat)).map(z => z.zutat))];
    const fehlt = noetig.filter(z => !verf.has(z)); return { r, fehlt, treffer: noetig.length - fehlt.length };
  // 2.44: Rezeptfeld `baukasten` (reis, nudeln, kartoffeln …) – passt die Basis zum Vorrat, kommt das Rezept bei Gleichstand zuerst
  }).filter(x => x.fehlt.length <= 1 && x.treffer >= 2).map(x => { const b = arr(typeof BAUKASTEN === 'object' ? BAUKASTEN.basis : []).find(y => y.id === x.r.meta.baukasten); x.basisDa = b && verf.has(b.zutat) ? 1 : 0; return x; })
    .sort((a, b) => a.fehlt.length - b.fehlt.length || b.basisDa - a.basisDa || (arr(b.r.meta.kategorien).includes('schnell_einfach') ? 1 : 0) - (arr(a.r.meta.kategorien).includes('schnell_einfach') ? 1 : 0) || b.treffer - a.treffer || (Number(a.r.meta.zeit_gesamt_min) || 99) - (Number(b.r.meta.zeit_gesamt_min) || 99)).slice(0, 6);
}
function vBaukasten() {
  const verf = bkVerfuegbar(); const vorrat = bkVorrat(); const slot = bkSlot || neuerEintragSlot();
  const B = typeof BAUKASTEN !== 'undefined' ? BAUKASTEN : { basis: [], eiweiss: [], sosse: [], gemuese: [] };
  const gruppe = (titel, l) => `<div class="bk-gruppe"><h3 class="klein">${titel}</h3><div class="chips-wrap">${[...new Map(l.filter(k => Z[k.zutat]).map(k => [k.zutat, k])).values()].map(k => { const an = verf.has(k.zutat); const aus = !bkOk(k);
    return `<button class="filterchip${aus ? ' gesperrt' : ''}" data-a="bk-zutat" data-v="${esc(k.zutat)}" aria-pressed="${an}" ${aus ? 'disabled title="passt nicht zu deinem Profil"' : ''}>${esc(Z[k.zutat].name)}${vorrat.has(k.zutat) ? ' <small>Vorrat</small>' : ''}</button>`; }).join('')}</div></div>`;
  bkListe = bkGerichte(verf, slot); const rz = bkRezepte(verf);
  const karte = (g, i) => `<article class="karte bk-karte"><h3 style="margin:0">${esc(g.name)}${g.mag ? EK_MAG_CHIP : ''}</h3>
    <p class="klein" style="margin:4px 0">${zahlDE(g.kcal)} kcal · <b>${zahlDE(g.protein)} g Eiweiß</b> · ${g.preis > 0 ? (g.ohnePreis ? 'mind. ' : '') + eur(g.preis) : 'Preis ?'} je Portion${g.fehlt.length ? ` · <span class="chip warn">fehlt: ${esc(g.fehlt.map(z => (Z[z] || {}).name || z).join(', '))}</span>` : ' · <span class="chip gut">alles da</span>'}</p>
    <p class="leise klein" style="margin:0 0 4px">${g.teile.map(([z, gr]) => `${zahlDE(gr)} g ${esc((Z[z] || {}).name || z)}`).join(' · ')}${g.maxHinweis ? ` · ${esc(g.maxHinweis)}` : ''}</p>${g.zusatz ? `<p class="klein" style="margin:0 0 4px">${esc(g.zusatz)}</p>` : ''}${g.luecke ? `<p class="klein leise" style="margin:0 0 4px">Eiweiß ${zahlDE(g.protein)} g – ${zahlDE(g.luecke)} g unter deinem Mahlzeitziel (${zahlDE(g.zielP)} g).</p>` : ''}
    <ol class="kurz-liste klein">${g.anleitung.map(t => `<li>${esc(t)}</li>`).join('')}</ol>${g.sicher.length ? `<p class="leise klein">${g.sicher.map(esc).join(' ')}</p>` : ''}
    <div class="knopfreihe"><button class="haupt klein" data-a="bk-einplanen" data-v="${i}">Einplanen (${esc(SLOT_NAME[slot])})</button><button class="klein" data-a="bk-vorlage" data-v="${i}">Als Vorlage speichern</button>${g.fehlt.length ? `<button class="klein still" data-a="bk-fehlend" data-v="${i}">Fehlendes auf die Einkaufsliste</button>` : ''}</div></article>`;
  return `<div class="seitenkopf"><h1>Was hab ich da?</h1><a class="knopf klein still" href="#/vorrat">${ico('zurueck', 'klein')} Vorrat</a></div>
  <p class="leise klein">Dein Vorrat ist vorausgewählt. Tippe an, was du außerdem da hast (oder was gerade nicht). Daraus entstehen einfache Gerichte – ohne KI, mit deinen Ausschlüssen.</p>
  <div class="filterleiste" role="group" aria-label="Für welche Mahlzeit">${slotsAktiv().map(([k, n]) => `<button class="filterchip" data-a="bk-slot" data-v="${k}" aria-pressed="${slot === k}">${n}</button>`).join('')}</div>
  <details class="karte bk-zutaten"${bkOffen ? ' open' : ''}><summary><b>Zutaten</b> <span class="leise klein">– ${verf.size} gewählt</span></summary>${gruppe('Basis', B.basis)}${gruppe('Eiweiß', B.eiweiss)}${gruppe('Soße', B.sosse)}${gruppe('Gemüse', B.gemuese)}</details>
  <h2>Gerichte (${bkListe.length})</h2>${bkListe.length ? bkListe.map(karte).join('') : '<p class="leer">Mit dieser Auswahl entsteht noch kein Gericht – mindestens eine Basis (z. B. Reis) oder ein Eiweiß (z. B. Eier) antippen.</p>'}
  ${rz.length ? `<h2>Passende Rezepte</h2><ul class="eintraege">${rz.map(x => `<li><span><a href="#/rezept/${esc(x.r.id)}"><b>${esc(x.r.titel)}</b></a><br><span class="leise klein">${x.fehlt.length ? 'fehlt: ' + esc(x.fehlt.map(z => (Z[z] || {}).name || z).join(', ')) : 'alles da'}${x.r.meta.zeit_gesamt_min ? ' · ' + esc(x.r.meta.zeit_gesamt_min) + ' Min.' : ''}</span></span></li>`).join('')}</ul>` : ''}
  <p class="leise klein">Nährwerte aus dem Katalog (BLS), Preise aus deinen gespeicherten Preisen („mind.“, wenn welche fehlen). Eiweißmenge passend zu deinem Ziel für diese Mahlzeit.</p>`;
}
document.addEventListener('click', ev => { const b = ev.target.closest('[data-a^="bk-"]'); if (!b) return; const a = b.dataset.a, v = b.dataset.v;
  if (a === 'bk-zutat') { const vor = bkVorrat(); const an = bkVerfuegbar().has(v); if (an) { bkPlus.delete(v); if (vor.has(v)) bkMinus.add(v); } else { bkMinus.delete(v); if (!vor.has(v)) bkPlus.add(v); } route(); return; }
  if (a === 'bk-slot') { bkSlot = v; route(); return; }
  const g = bkListe[Number(v)]; if (!g) return; const slot = bkSlot || neuerEintragSlot(); const tag = tbDatum && tbDatum >= heute() ? tbDatum : heute();
  const eintraege = () => g.teile.map(([z, gr]) => { const alt = tbDatum; tbDatum = tag; const e = lebensmittelEintrag(Z[z], gr, 'g'); tbDatum = alt; e.mahlzeit = slot; e.vorlage_name = g.name; return e; });
  if (a === 'bk-einplanen') aendere(`${g.name} für ${SLOT_NAME[slot]} eingeplant – zählt nach „✓ gegessen“`, d => { eintraege().forEach(e => { e.geplant = true; e.quelle_plan = 'baukasten'; d.tagebuch.push(e); }); });
  else if (a === 'bk-vorlage') aendere(`„${g.name}“ als Vorlage gespeichert`, d => { (d.mahlzeiten = d.mahlzeiten || []).push({ id: uid('mzv'), name: g.name.slice(0, 60), slot, eintraege: eintraege().map(e => { delete e.id; delete e.datum; return e; }), erstellt: heute() }); }, { neuZeichnen: false });
  else if (a === 'bk-fehlend') aendere(`${g.fehlt.length} auf der Einkaufsliste („Nachkaufen“)`, d => { d.einkauf.nachkaufen = arr(d.einkauf.nachkaufen); g.fehlt.forEach(z => { if (!d.einkauf.nachkaufen.some(x => x.zutat === z)) d.einkauf.nachkaufen.push({ id: uid('nk'), zutat: z, name: (Z[z] || {}).name || z, datum: heute() }); }); }, { neuZeichnen: false });
});

/* ===================== 2.35 Ersetzte geplante Mahlzeiten ===================== */
// Wer in eine Mahlzeit etwas Ungeplantes einträgt, in der noch Geplantes steht: Rückfrage „ersetzen?“ (Snacks ergänzen eher – keine Frage)
function ersetzenPruefen(vorherIds) {
  if (tbErsetzen) { const t = tbErsetzen; const hier = arr(D.tagebuch).some(e => !vorherIds.has(e.id) && e.datum === t.tag && eintragSlot(e) === t.slot && !t.ids.includes(e.id));
    if (hier) { tbErsetzen = null; const ids = t.ids; setTimeout(() => aendere(`Geplantes ${SLOT_NAME[t.slot]} ersetzt – Rückgängig möglich`, d => { d.tagebuch = d.tagebuch.filter(e => !ids.includes(e.id)); }), 30); return; } }
  if (heutePlanenAn(D)) return;
  const neu = arr(D.tagebuch).filter(e => !vorherIds.has(e.id) && !e.geplant && e.datum <= heute()); if (!neu.length) return;
  for (const key of [...new Set(neu.map(e => e.datum + '|' + eintragSlot(e)))]) { const [tag, slot] = key.split('|'); if (slot === 'snack') continue;
    const offen = arr(D.tagebuch).filter(e => e.datum === tag && e.geplant && eintragSlot(e) === slot); if (!offen.length) continue;
    const namen = [...new Set(offen.map(e => kurztitel(e.titel || '')))];
    setTimeout(() => frageZeigen(`Geplantes ${SLOT_NAME[slot]} (${namen.slice(0, 3).join(', ')}${namen.length > 3 ? ' …' : ''}) ersetzen?\n\nJa = die geplanten Einträge dieser Mahlzeit entfernen (Rückgängig möglich). Nein = beides behalten.`,
      () => planVerwerfen(tag, slot), { jaText: 'Ja, ersetzen', neinText: 'Nein, behalten' }), 60);
    return; }
}
function planVerwerfen(tag, slot) {
  const n = arr(D.tagebuch).filter(e => e.datum === tag && e.geplant && (!slot || eintragSlot(e) === slot)).length; if (!n) return;
  aendere(`${slot ? 'Geplantes ' + SLOT_NAME[slot] : n + ' geplante Einträge'} verworfen – Rückgängig möglich`, d => { d.tagebuch = d.tagebuch.filter(e => !(e.datum === tag && e.geplant && (!slot || eintragSlot(e) === slot))); });
}
document.addEventListener('click', ev => {
  const b = ev.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a, v = b.dataset.v;
  if (a === 'tb-slot-verwerfen') planVerwerfen(b.dataset.tag || tbDatum || heute(), v);
  if (a === 'tb-slot-ersetzen') { const tag = tbDatum || heute(); const l = arr(D.tagebuch).filter(e => e.datum === tag && e.geplant && eintragSlot(e) === v); if (!l.length) return;
    tbErsetzen = { tag, slot: v, ids: l.map(e => e.id), namen: [...new Set(l.map(e => kurztitel(e.titel || '')))].slice(0, 3).join(', ') }; tbSlot = v; tbSuche = ''; tbAddOffen = tag; route();
    setTimeout(() => { const s = document.getElementById('tb-suche'); if (s) { s.scrollIntoView({ block: 'center' }); s.focus(); } }, 80); }
  if (a === 'tb-ersetzen-ab') { tbErsetzen = null; route(); }
  if (a === 'tb-tag-verwerfen') planVerwerfen(v, null);
  if (a === 'hinweis-protein-ok') aendere(null, d => { delete d.einstellungen.hinweis_protein; });
  if (a === 'start-hinweis-ok') aendere(null, d => { d.einstellungen.start_hinweis_ok = heute(); });
  if (a === 'mahlzeiten-zahl') { slotMigration(); aendere(v === 'fuenf' ? '5 Mahlzeiten am Tag' : '4 Mahlzeiten am Tag', d => { d.einstellungen.mahlzeiten = v === 'fuenf' ? 'fuenf' : 'vier'; }); }
  // 2.36 D: Ergänzungs-Baustein (Fett/Ballaststoffe) als geplanten Eintrag am Tag anlegen
  if (a === 'wf-ergaenzung') { const z = Z[v]; if (!z) return; const tag = b.dataset.tag; const alt = tbDatum; tbDatum = tag; const e = lebensmittelEintrag(z, Number(b.dataset.g) || 20, b.dataset.e === 'ml' ? 'ml' : 'g'); tbDatum = alt;
    e.datum = tag; e.mahlzeit = fuenfMahlzeiten() ? 'nachmittag' : 'snack'; if (tag >= heute()) e.geplant = true; e.quelle_plan = 'ergaenzung';
    aendere(`${z.name} ${b.dataset.g} ${b.dataset.e} für ${datumDE(tag)} ${e.geplant ? 'geplant' : 'eingetragen'} – Rückgängig möglich`, d => { d.tagebuch.push(e); }, { neuZeichnen: false }); }
  if (a === 'export-spaeter') aendere(null, d => { d.einstellungen.export_erinnert = heute(); });
  // App teilen: nur die öffentliche Adresse ohne #, ohne ?profil – nie Daten
  if (a === 'app-teilen') { const url = location.origin + location.pathname.replace(/index\.html$/, ''); const text = 'Fitomat – Kochen, Ernährung und Training, alles bleibt auf deinem Gerät';
    if (navigator.share) navigator.share({ title: 'Fitomat', text, url }).catch(() => { /* abgebrochen */ });
    else if (navigator.clipboard) navigator.clipboard.writeText(url).then(() => toast('Adresse kopiert: ' + url), () => toast(url)); else toast(url); }
});
// 2.36: Hinweise für neue Nutzer auf „Heute“ – Home-Bildschirm, Daten nur auf diesem Gerät, Erinnerung an die Sicherung
function startHinweiseHtml() {
  const e = D.einstellungen; const standalone = !!(navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches));
  let h = '';
  // 2.38: nur im Browser (nicht als installierte App), kleiner – Datenhinweis steht zusätzlich unter Profil › Daten sichern
  if (!e.start_hinweis_ok && !standalone) h += `<section class="heute-start klein-hinweis" aria-label="So nutzt du Fitomat"><p class="klein" style="margin:0">Als App nutzen: Safari › <b>Teilen › Zum Home-Bildschirm</b></p><button class="klein still" data-a="start-hinweis-ok" aria-label="Hinweis ausblenden">OK</button></section>`;
  const ersterTag = arr(D.tagebuch).map(x => x.datum).sort()[0]; const letzter = D.letzter_export ? tagVon(D.letzter_export) : null;
  const faellig = ersterTag && ersterTag <= plusTage(heute(), -7) && (!letzter || letzter <= plusTage(heute(), -30)) && (!e.export_erinnert || e.export_erinnert <= plusTage(heute(), -7));
  if (!arr(D.mahlzeiten).length && !(typeof nicoAn === 'function' && nicoAn()) && starterRezepte().length) h += `<section class="karte heute-start heute-vorlagen" aria-label="Vorlagen"><p class="klein" style="margin:0"><b>Noch keine Mahlzeit-Vorlagen?</b> Mit ein paar fertigen Mini-Mahlzeiten (schnell, viel Protein) kannst du mit einem Tipp eintragen und „Woche füllen“ nutzen.</p><div class="knopfreihe" style="margin:6px 0 0"><a class="knopf klein" href="#/produkte/starter">Mit Starter-Vorlagen beginnen</a></div></section>`;
  if (faellig) h += `<section class="karte heute-gestern" aria-label="Sicherung"><p class="klein" style="margin:0"><b>${letzter ? `Letzte Sicherung vor ${tageZwischen(letzter, heute())} Tagen.` : 'Noch keine Sicherung.'}</b> Fällt das Gerät aus oder löscht Safari Website-Daten, ist sonst alles weg.</p><div class="knopfreihe" style="margin:6px 0 0"><a class="knopf klein" href="#/daten">Jetzt sichern</a><button class="klein still" data-a="export-spaeter">später</button></div></section>`;
  return h;
}
document.addEventListener('click', ev => { const b = ev.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a, v = b.dataset.v;
  if (a === 'tb-slot-gegessen-tag') { const tag = b.dataset.tag; aendere(`${SLOT_NAME[v]} als gegessen bestätigt`, d => { d.tagebuch.filter(e => e.datum === tag && e.geplant && eintragSlot(e) === v).forEach(e => { delete e.geplant; e.gegessen_am = new Date().toISOString(); }); }); }
});
// „Vorbei“ = Zeitfenster der Mahlzeit ist vorüber (Frühstück ab 10:30, Mittag ab 15:00); Abend und Snack bleiben bis Tagesende aktuell
function slotVorbei(slot) { const n = new Date(); const m = n.getHours() * 60 + n.getMinutes(); return (slot === 'fruehstueck' && m >= 630) || (slot === 'vormittag' && m >= 720) || (slot === 'mittag' && m >= 900) || (slot === 'nachmittag' && m >= 1110); }

/* ===================== 2.34 Gericht in Zutaten ===================== */
/* Zweisprachige Suche: englische Begriffe → deutsche Zutaten (nur Suchhilfe, keine Werteübertragung) */
const EN_DE = { chicken: 'hähnchen', 'chicken breast': 'hähnchenbrust', beef: 'rind', 'ground beef': 'rinderhack', 'minced beef': 'rinderhack', pork: '', turkey: 'pute', salmon: 'lachs', tuna: 'thunfisch', fish: 'fisch', shrimp: 'garnelen', prawns: 'garnelen', egg: 'ei', eggs: 'eier',
  rice: 'reis', 'fried rice': 'gebratener reis', noodles: 'nudeln', pasta: 'nudeln', spaghetti: 'spaghetti', potato: 'kartoffel', potatoes: 'kartoffeln', 'sweet potato': 'süßkartoffel', 'sweet potatoes': 'süßkartoffel', oats: 'haferflocken', oatmeal: 'haferflocken', porridge: 'haferflocken',
  'peanut butter': 'erdnussbutter', peanut: 'erdnuss', bread: 'brot', toast: 'toastbrot', wrap: 'tortilla', tortilla: 'tortilla', beans: 'bohnen', lentils: 'linsen', chickpeas: 'kichererbsen', tofu: 'tofu', broccoli: 'brokkoli', spinach: 'spinat', carrot: 'karotte', carrots: 'karotten', onion: 'zwiebel', garlic: 'knoblauch', ginger: 'ingwer',
  cheese: 'käse', 'cottage cheese': 'hüttenkäse', yogurt: 'joghurt', yoghurt: 'joghurt', 'greek yogurt': 'griechischer joghurt', milk: 'milch', honey: 'honig', banana: 'banane', apple: 'apfel', berries: 'beeren', 'soy sauce': 'sojasauce', 'sweet and sour': 'süßsauer', bowl: 'bowl', salad: 'salat', soup: 'suppe', stew: 'eintopf', curry: 'curry', 'stir fry': 'pfanne', 'stir-fry': 'pfanne' };
function suchUebersetzt(q) {
  let s = ' ' + String(q || '').toLowerCase().replace(/\s+/g, ' ').trim() + ' '; let geaendert = false;
  Object.keys(EN_DE).sort((a, b) => b.length - a.length).forEach(en => { const re = new RegExp(`(^|\\s)${en.replace(/[-]/g, '[- ]')}(?=\\s)`, 'g'); if (re.test(s)) { s = s.replace(re, (m, a) => a + EN_DE[en]); geaendert = true; } });
  s = s.replace(/\s+/g, ' ').trim(); return geaendert && s ? s : null;
}
/* Bausteine für „Gericht zusammenstellen“: Wort → Zutat, Startmenge (g, roh bzw. wie gekauft), Rolle. Mengen sind Startvorschläge zum Anpassen. */
const GERICHT_BAUSTEINE = [
  [/hähnchen|haehnchen|huhn|chicken/, 'zut-haehnchenbrust-roh', 200, 'protein'], [/pute|truthahn/, 'zut-putenbrust', 200, 'protein'], [/rinderhack|hackfleisch/, 'zut-rinderhack', 150, 'protein'], [/rind|beef/, 'zut-rindfleisch', 180, 'protein'],
  [/lachs/, 'zut-lachs', 150, 'protein'], [/thunfisch/, 'zut-thunfisch-eigener-saft', 120, 'protein'], [/tofu/, 'zut-tofu', 200, 'protein'], [/\beier?\b/, 'zut-ei', 120, 'protein'], [/quark/, 'zut-magerquark', 250, 'protein'], [/skyr|joghurt/, 'zut-joghurt', 200, 'protein'],
  [/teriyaki/, 'zut-teriyakisauce', 30, 'sauce'], [/soja/, 'zut-sojasauce', 15, 'sauce'], [/curry/, 'zut-rote-currypaste', 20, 'sauce'],
  [/süßkartoffel|suesskartoffel/, 'zut-suesskartoffel', 250, 'kh'], [/reis/, 'zut-reis', 80, 'kh'], [/nudel|pasta|spaghetti/, 'zut-nudeln', 100, 'kh'], [/kartoffel/, 'zut-kartoffel', 300, 'kh'], [/haferflocken|hafer/, 'zut-haferflocken', 60, 'kh'], [/tortilla|wrap/, 'zut-weizentortilla', 60, 'kh'], [/brot/, 'zut-eiweissbrot', 60, 'kh'],
  [/brokkoli/, 'zut-brokkoli', 150, 'gemuese'], [/spinat/, 'zut-spinat', 100, 'gemuese'], [/zucchini/, 'zut-zucchini', 150, 'gemuese'], [/karotte|möhre/, 'zut-karotte', 100, 'gemuese'], [/bohne/, 'zut-gruene-bohnen', 150, 'gemuese'],
  [/erdnuss/, 'zut-erdnussbutter', 20, 'fett'], [/honig/, 'zut-honig', 10, 'sauce'], [/banane/, 'zut-banane', 120, 'obst'], [/beere/, 'zut-heidelbeeren', 100, 'obst']];
function gerichtVorschlag(name) {
  const de = (suchUebersetzt(name) || String(name)).toLowerCase(); const posten = []; const gesehen = new Set();
  GERICHT_BAUSTEINE.forEach(([re, id, menge, rolle]) => { if (!re.test(de)) return; const z = Z[id]; if (!z || gesehen.has(id) || !Object.keys(z.bls || {}).length) return;
    if (typeof zutatPruefung === 'function' && zutatPruefung(z).hart.length) { gesehen.add(id); return; }   // 2.36: nichts vorschlagen, was Ernährungsweise/Allergien ausschließen
    if (rolle === 'kh' && posten.some(p => p.rolle === 'kh')) return; gesehen.add(id); posten.push({ typ: 'lm', id, name: z.name, menge, einheit: istFluessig(z) && rolle !== 'sauce' ? 'ml' : 'g', rolle, grund: 'aus dem Namen erkannt' }); });
  // Asiatische Sauce + Protein ohne Beilage → Reis als Vorschlag (abwählbar)
  if (posten.some(p => p.rolle === 'protein') && posten.some(p => p.rolle === 'sauce') && !posten.some(p => p.rolle === 'kh') && Z['zut-reis']) posten.push({ typ: 'lm', id: 'zut-reis', name: Z['zut-reis'].name, menge: 80, einheit: 'g', rolle: 'kh', grund: 'Vorschlag: Beilage (roh gewogen)' });
  return posten;
}
let tbKorbName = '';   // Name des Gerichts, wenn die Sammelliste aus einem Rezept oder „Gericht zusammenstellen“ stammt
/* Rezept als einzelne Zutaten: Gramm je Portion aus dem Katalog (wie die Rezept-Nährwerte), optional markiert und abwählbar */
function rezeptAlsZutaten(rid, portionen) {
  const r = R[rid]; if (!r) return null; const f = faktor(r, Number(portionen) || 1); const posten = []; const ohne = [];
  r.zutaten.forEach(z => { const zz = z.zutat && Z[z.zutat]; const g = Number(z.gramm) * f; if (!zz || !Object.keys(zz.bls || {}).length || !(g > 0)) { if (z.text) ohne.push(z.text); return; }
    posten.push({ typ: 'lm', id: z.zutat, name: zz.name + (z.bedarf === 'optional' ? ' (optional)' : ''), menge: Math.round(g * 10) / 10, einheit: 'g', optional: z.bedarf === 'optional' }); });
  return { posten, ohne, name: kurztitel(r.titel) };
}
document.addEventListener('click', ev => {
  const b = ev.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a, v = b.dataset.v;
  if (a === 'tb-rezept-zutaten') { const p = Number((document.querySelector(`[data-rz-portionen="${v}"]`) || {}).value || b.dataset.p) || 1; const x = rezeptAlsZutaten(v, p); if (!x) return;
    tbKorb = x.posten; tbKorbName = x.name; korbNeuZeichnen(); const k = $('#tb-korb'); if (k) k.scrollIntoView({ block: 'start', behavior: 'smooth' });
    toast(`${x.posten.length} Zutaten auf der Sammelliste – Mengen anpassen, dann eintragen${x.ohne.length ? ` (ohne Nährwerte: ${x.ohne.slice(0, 3).join(', ')})` : ''}`); }
  if (a === 'tb-gericht') { const name = (b.dataset.v || tbSuche || '').trim(); const posten = gerichtVorschlag(name);
    if (!posten.length) { toast('Keine Zutat im Namen erkannt – bitte die Zutaten einzeln suchen und mit „+ Liste“ sammeln'); return; }
    tbKorb = posten; tbKorbName = name.charAt(0).toUpperCase() + name.slice(1); korbNeuZeichnen(); const k = $('#tb-korb'); if (k) k.scrollIntoView({ block: 'start', behavior: 'smooth' });
    toast(`„${tbKorbName}“: ${posten.length} Zutaten als Startvorschlag – alles änderbar`); }
});
