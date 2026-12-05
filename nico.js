/* Fitomat-Build 202612050930 */
/* ===================== 2.37 „Nico-Modus“ – für Leute, die sehr wählerisch essen =====================
   Allgemeine Funktion für jeden Nutzer. Hier stehen KEINE persönlichen Daten: keine Liste fest verdrahteter Lieblingsprodukte,
   kein Alter, Gewicht oder Beruf. Die Lieblingsliste entsteht nur auf dem Gerät des Nutzers (D.einstellungen.lieblinge).
   Grundsätze: nur Vorschläge aus der eigenen Liste (+ freiwilliges „Aufwerten“), keine Bewertung (keine Ampel, keine Warnungen),
   Eintragen mit einem Tipp, Spaß-Elemente nur positiv und abschaltbar. */

const nicoEinst = () => (typeof D !== 'undefined' && D && D.einstellungen && D.einstellungen.nico) || {};
const nicoAn = () => !!nicoEinst().an;
const bairischAn = () => nicoAn() && nicoEinst().bairisch !== false;
const spassAn = () => nicoAn() && nicoEinst().spass !== false;
// 2.40.1: vor 2.40 angelegte Lieblinge (z. B. Chips als „Fertiggerichte“) gelten beim Lesen als „Naschen“ – gespeichert wird nichts um
const lieblinge = () => arr(D.einstellungen && D.einstellungen.lieblinge).map(l => l && l.kat !== 'naschen' && l.kat !== 'getraenke' && NICO_KAT[0][2].test(l.name || '') ? Object.assign({}, l, { kat: 'naschen' }) : l);

/* ---------- Texte: Hochdeutsch und Bairisch zentral an einer Stelle (leicht änderbar, nur freundlich) ---------- */
const NICO_TEXTE = {
  gruss: ['Hallo!', 'Servus!'],
  gruss_morgen: ['Guten Morgen!', 'Griaß di, guad gschlafa?'],
  gruss_abend: ['Guten Abend!', "N'Abend!"],
  eingetragen: ['Eingetragen', 'Basst, is eitragn'],
  protein_erreicht: ['Protein-Ziel erreicht', 'Passt scho – Protein erreicht!'],
  protein_fehlt: [n => `Noch ${n} g Protein bis zum Ziel`, n => `Zefix, no ${n} g Protein!`],
  bereich_gruen: ['Heute im grünen Bereich', 'Heid im grünen Bereich'],
  bereich_drunter: [n => `Noch ${n} kcal Luft bis zum Bereich`, n => `No ${n} kcal Luft – da geht no wos`],
  bereich_drueber: ['Etwas über dem Bereich – auch okay', 'A bissl drüber – passt scho'],
  feier: ['Protein-Ziel geschafft!', 'Sauber! Protein-Ziel gschafft!'],
  aufwerten: ['Aufwerten?', 'No wos dazua?'],
  neu_probieren: ['Neues probieren?', 'Amoi wos Neues probiern?'],
  leer: ['Noch nichts eingetragen – tipp einfach auf einen Knopf.', 'No nix eitragn – oafach an Knopf drucka.']
};
function nt(k, ...a) { const t = NICO_TEXTE[k]; if (!t) return k; const x = t[bairischAn() ? 1 : 0]; return typeof x === 'function' ? x(...a) : x; }

/* ---------- Dino-Nugget-Logo (eigene Zeichnung im Stil der Fischtomate; kein Marken-Maskottchen) ---------- */
const DINO_SVG = (cls = '', titel = '') => `<svg class="${cls}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 100"${titel ? ` role="img" aria-label="${esc(titel)}"` : ' aria-hidden="true"'}>
  <path d="M14,72 C6,66 6,57 13,54 C19,51 27,56 34,54 C37,41 47,32 60,31 C65,19 77,12 90,14 C103,16 111,27 107,37 C104,45 95,47 89,45 C91,53 89,61 83,67 L85,81 C85,86 78,87 76,82 L74,73 C66,76 56,76 48,73 L46,82 C45,87 38,87 38,82 L39,71 C31,73 22,76 14,72 Z" fill="#D39A3A" stroke="#8A5A1C" stroke-width="2.4" stroke-linejoin="round"/>
  <path d="M42,37 L46,27 L52,35 Z M53,32 L58,22 L63,31 Z M64,30 L70,21 L73,30 Z" fill="#B87A28" stroke="#8A5A1C" stroke-width="1.6" stroke-linejoin="round"/>
  <g fill="#EBC06A"><circle cx="40" cy="58" r="2"/><circle cx="52" cy="48" r="1.7"/><circle cx="62" cy="60" r="2.2"/><circle cx="72" cy="47" r="1.6"/><circle cx="30" cy="62" r="1.5"/><circle cx="56" cy="66" r="1.4"/><circle cx="80" cy="30" r="1.6"/><circle cx="76" cy="58" r="1.8"/></g>
  <g fill="#9C6420" opacity=".55"><circle cx="46" cy="62" r="1.3"/><circle cx="66" cy="52" r="1.2"/><circle cx="35" cy="56" r="1"/><circle cx="85" cy="22" r="1.1"/></g>
  <path d="M83,51 q7,1 8,8" fill="none" stroke="#8A5A1C" stroke-width="3" stroke-linecap="round"/>
  <circle cx="95" cy="25" r="5.2" fill="#fff"/><circle cx="96.2" cy="25.6" r="2.7" fill="#1f1a17"/><circle cx="97.2" cy="24.4" r="1" fill="#fff"/>
  <circle cx="100.5" cy="32" r="2.8" fill="#E9795A" opacity=".55"/>
  <path d="M93,36 Q99,40 105,34" fill="none" stroke="#5a3210" stroke-width="2.2" stroke-linecap="round"/></svg>`;
const NUGGET_MINI = (voll) => `<svg class="nugget-mini${voll ? ' voll' : ''}" viewBox="0 0 120 100" aria-hidden="true"><use href="#dino-form"/></svg>`;
function dinoSymbolEinbauen() {
  if (document.getElementById('dino-form')) return; const s = document.querySelector('body > svg[width="0"]'); if (!s) return;
  const ns = 'http://www.w3.org/2000/svg'; const sym = document.createElementNS(ns, 'symbol'); sym.setAttribute('id', 'dino-form'); sym.setAttribute('viewBox', '0 0 120 100');
  sym.innerHTML = '<path d="M14,72 C6,66 6,57 13,54 C19,51 27,56 34,54 C37,41 47,32 60,31 C65,19 77,12 90,14 C103,16 111,27 107,37 C104,45 95,47 89,45 C91,53 89,61 83,67 L85,81 C85,86 78,87 76,82 L74,73 C66,76 56,76 48,73 L46,82 C45,87 38,87 38,82 L39,71 C31,73 22,76 14,72 Z"/>'; s.appendChild(sym);
}
// Logo im App-Kopf: im Modus Dino-Nugget statt Fischtomate (Home-Bildschirm-Symbol bleibt – lässt sich als Web-App nicht sauber je Nutzer umschalten)
function nicoKopfAnwenden() {
  const an = nicoAn(); document.body.classList.toggle('nico', an); dinoSymbolEinbauen();
  const marke = document.querySelector('.marke'); if (!marke) return; const img = marke.querySelector('img.marke-logo'); const dino = marke.querySelector('.marke-dino');
  if (an && spassAn() && !dino) { if (img) img.hidden = true; marke.insertAdjacentHTML('afterbegin', DINO_SVG('marke-logo marke-dino', 'Dino-Nugget')); }
  if ((!an || !spassAn()) && dino) { dino.remove(); if (img) img.hidden = false; }
}

/* ---------- 2.40.2 (Auftrag 2.41 F1): Auftritt beim Ein- und Ausschalten ----------
   An: Dino hüpft in die Mitte, stampft, Krümel fliegen, Sprechblase „RAWR!“ (Bairisch: „Servus, RAWR!“), dann fliegt er an seinen Platz im Kopf.
   Aus: Dino winkt und verschwindet. Nur transform und opacity (Web Animations API). Antippen überspringt; bei „Bewegung reduzieren“
   nur kurz eingeblendet ohne Sprünge. Das Overlay wird in jedem Fall nach spätestens 4,5 s entfernt (auch bei Seitenwechsel). */
let dinoAuftrittEl = null;
function dinoAuftritt(an) {
  if (dinoAuftrittEl) dinoAuftrittEl.remove();
  const ruhig = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); const bair = nicoEinst().bairisch !== false;
  const text = an ? (bair ? 'Servus, RAWR!' : 'RAWR!') : (bair ? 'Pfiat di!' : 'Tschüss!');
  const ov = document.createElement('div'); ov.className = 'dino-auftritt' + (ruhig ? ' ruhig' : ''); ov.setAttribute('role', 'status'); ov.setAttribute('aria-label', `Dino: ${text} – Antippen überspringt`);
  ov.innerHTML = `<div class="da-buehne"><div class="da-dino">${DINO_SVG('da-svg')}</div><p class="da-blase">${esc(text)}</p>${an ? Array.from({ length: 10 }, (_, i) => `<i class="da-kruemel" style="background:${['#D39A3A', '#EBC06A', '#B5762A'][i % 3]}"></i>`).join('') : ''}</div>`;
  document.body.appendChild(ov); dinoAuftrittEl = ov;
  const logo = document.querySelector('.marke .marke-dino');
  const ende = () => { if (ov.isConnected) ov.remove(); if (dinoAuftrittEl === ov) dinoAuftrittEl = null; if (logo) { logo.getAnimations().forEach(x => x.cancel()); logo.style.opacity = ''; } window.removeEventListener('hashchange', ende); };
  ov.addEventListener('click', ende); window.addEventListener('hashchange', ende); setTimeout(ende, ruhig ? 1600 : 4500);
  if (ruhig || typeof ov.animate !== 'function') return;
  const dino = ov.querySelector('.da-dino'), blase = ov.querySelector('.da-blase'); const opt = (d, delay = 0) => ({ duration: d, delay, fill: delay ? 'forwards' : 'both', easing: 'ease-in-out' });   // verzögerte Teile erst ab ihrem Start wirksam
  if (an) {
    if (logo) logo.style.opacity = '0';
    // Ziel im Kopf: Abstand vom Bildschirmmittelpunkt zum Logo
    const r = logo ? logo.getBoundingClientRect() : null; const dx = r ? r.left + r.width / 2 - innerWidth / 2 : -innerWidth / 2 + 40, dy = r ? r.top + r.height / 2 - innerHeight / 2 : -innerHeight / 2 + 30;
    dino.animate([{ transform: 'translate(-60vw, 30vh) scale(.6)', opacity: 0 }, { transform: 'translate(-40vw, 0) scale(.7)', opacity: 1, offset: .2 }, { transform: 'translate(-20vw, 20vh) scale(.8)', offset: .4 }, { transform: 'translate(0, -6vh) scale(1)', offset: .7 }, { transform: 'translate(0, 0) scale(1)' }], opt(1100));
    dino.animate([{ transform: 'translate(0,0) scale(1,1)' }, { transform: 'translate(0, 6px) scale(1.18, .78)', offset: .35 }, { transform: 'translate(0,0) scale(1,1)', offset: .7 }, { transform: 'translate(0, 4px) scale(1.1, .86)', offset: .85 }, { transform: 'translate(0,0) scale(1,1)' }], Object.assign(opt(500, 1100), { composite: 'replace' }));
    ov.querySelectorAll('.da-kruemel').forEach((k, i) => { const w = (i / 10) * Math.PI * 2; const x = Math.cos(w) * (70 + (i % 3) * 25), y = Math.sin(w) * 40 + 30;
      k.animate([{ transform: 'translate(0, 40px) scale(.4)', opacity: 0 }, { transform: 'translate(0, 40px) scale(1)', opacity: 1, offset: .1 }, { transform: `translate(${x}px, ${y - 60}px) scale(1)`, opacity: 1, offset: .55 }, { transform: `translate(${x * 1.3}px, ${y + 40}px) scale(.6)`, opacity: 0 }], opt(900, 1200)); });
    blase.animate([{ transform: 'translateY(8px) scale(.6)', opacity: 0 }, { transform: 'translateY(0) scale(1.08)', opacity: 1, offset: .2 }, { transform: 'scale(1)', opacity: 1, offset: .8 }, { transform: 'scale(.9)', opacity: 0 }], opt(1300, 1250));
    dino.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: `translate(${dx}px, ${dy}px) scale(.27)`, opacity: 1 }], Object.assign(opt(700, 2600), { easing: 'cubic-bezier(.5,0,.75,0)' }));
    if (logo) logo.animate([{ opacity: 0 }, { opacity: 1 }], opt(150, 3250));
    ov.animate([{ opacity: 1 }, { opacity: 1, offset: .9 }, { opacity: 0 }], opt(3500)).finished.then(ende, ende);
  } else {
    dino.animate([{ transform: 'translateY(20px) scale(.8)', opacity: 0 }, { transform: 'translateY(0) scale(1)', opacity: 1 }], opt(350));
    dino.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(-12deg)', offset: .2 }, { transform: 'rotate(10deg)', offset: .45 }, { transform: 'rotate(-12deg)', offset: .7 }, { transform: 'rotate(0deg)' }], Object.assign(opt(1000, 350), { composite: 'add' }));
    blase.animate([{ opacity: 0, transform: 'scale(.7)' }, { opacity: 1, transform: 'scale(1)', offset: .25 }, { opacity: 1, transform: 'scale(1)', offset: .8 }, { opacity: 0, transform: 'scale(.9)' }], opt(1300, 350));
    dino.animate([{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(.2)', opacity: 0 }], Object.assign(opt(450, 1450), { composite: 'add' }));
    ov.animate([{ opacity: 1 }, { opacity: 1, offset: .85 }, { opacity: 0 }], opt(2000)).finished.then(ende, ende);
  }
}

/* ---------- Dino-Nugget-Meter: womit wird gerechnet? ----------
   Kein öffentlicher Referenzwert: Für kein Dino-Nugget-Produkt ist ein Stückgewicht von Hersteller oder Händler belegt (Stand 02.12.2026).
   Gerechnet wird mit dem Dino-Produkt der eigenen Lieblingsliste: (1) Stückangabe des Produkts („1 Stück …“), sonst
   (2) das selbst gewogene Stückgewicht (10 Stück wiegen, ÷ 10) mit den Etikettwerten des Produkts. Ohne beides zeigt das Meter, wie man es einrichtet. */
const istStueck = x => /st(ü|ue)ck/i.test(x.name) && !/\d+\s*st/i.test(x.name.replace(/^1\s*/, ''));
function dinoProdukt() {
  const kand = [];
  // 2.40.1: nur Dino-Produkte (McNuggets & Co. haben andere Stückgewichte)
  for (const l of lieblinge()) { if (!/dino/i.test(l.name)) continue; const q = lieblingQuelle(l); if (!q || q.naehr.protein == null || q.naehr.kcal == null) continue;
    const st = q.p ? arr(q.p.portionen).find(istStueck) : q.l ? arr(q.l.portionen).find(istStueck) : null; kand.push({ l, q, st }); }
  // mit eigenem Stückgewicht: das zuletzt dafür gewählte Produkt; sonst eins mit Stückangabe; sonst das erste
  const gew = nicoEinst().nugget_lb; return kand.find(k => k.l.id === gew) || kand.find(k => k.st) || kand[0] || null;
}
/* 2.38 (E1): Das Meter läuft sofort. Ohne Stückangabe und ohne selbst gewogenes Stückgewicht gilt ein geschätztes Referenz-Stückgewicht
   (immer mit „≈“ und „geschätzt“ gekennzeichnet). Grundlage: Händlerangabe „mind. 9 Stück“ je 400-g-Packung (Jack's Farm Hähnchen-Knusperdinos,
   Aldi-Nord-Produktseite, abgerufen 02.12.2026) → höchstens ≈ 44 g je Stück. Ist kein Dino-Produkt auf der Liste, rechnet es mit den
   Nährwerten von ja! Dino & Friends (REWE-Onlineshop, im Katalog). Wiegen („genauer machen“) ersetzt die Schätzung. */
/* 2.39 (Auftrag 2.39 D): Stückgewichte nur aus Packungs-, Hersteller- oder Händlerangaben des jeweiligen Produkts („1 Stück (ca.)“-Portion).
   Ohne eigene Angabe rechnet das Meter mit dem Mittelwert der belegten Dino-Produkte auf diesem Gerät (mind. 2, gekennzeichnet „Mittelwert, geschätzt“) –
   eine einzelne Angabe eines anderen Produkts reicht nicht. Gibt es keinen Mittelwert, zählt das Meter in Dino-Portionen à 100 g
   (Portion laut Packung von ja! Dino & Friends). Wiegen („genauer machen“) ersetzt jede Schätzung. */
const REF_DINO = { produkt: 'prod-ja-dino-friends-haehnchen-400g', portion: 100 };
// 2.40.2 (Auftrag 2.41 F2): Katalog-Mittelwert der belegten Dino-Produkte – Stückzahl laut Packungsvorderseite, kein Nährwert
const REF_DINO_KATALOG = { g: 40, belege: [['Gut & Günstig Knusper Dinos 400 g', '„ca. 10 Stück“', 40], ['Culinea Dino-Nuggets 400 g', '„9–11 Stück“', 40]] };
function dinoBelegte() {
  const out = []; const seen = new Set();
  const add = (name, portionen, quelle) => { const st = arr(portionen).find(istStueck); const g = st ? Number(st.menge != null ? st.menge : st.g) : 0; if (g > 0 && !seen.has(name)) { seen.add(name); out.push({ name, g, quelle }); } };
  arr(K.produkte).filter(p => /dino/i.test(`${p.name} ${p.variante || ''}`)).forEach(p => add(markeName(p), p.portionen, p.quelle || 'Hersteller-/Händlerangabe'));
  arr(D.lebensmittel).filter(l => /dino/i.test(`${l.name} ${l.variante || ''}`)).forEach(l => add([l.marke, l.name].filter(Boolean).join(' '), l.portionen, l.quelle || 'Packungsangabe'));
  return out;
}
function dinoNugget() {
  const d = dinoProdukt(); const ne = nicoEinst();
  const werte = d ? d.q : (() => { const p = typeof PRODUKT === 'function' ? PRODUKT(REF_DINO.produkt) : null; return p && p.naehr ? { name: markeName(p), naehr: p.naehr } : null; })();
  if (!werte || werte.naehr.protein == null || werte.naehr.kcal == null) return null;
  const mk = (g, kurz, extra) => Object.assign({ g, kcal: werte.naehr.kcal * g / 100, protein: werte.naehr.protein * g / 100, kurz, einheit: 'Dino-Nuggets', eins: 'Dino', quelle: `Nährwerte: ${werte.name}` }, extra);
  if (d) { const eigenG = Number(ne.nugget_g) > 0 && (!ne.nugget_lb || ne.nugget_lb === d.l.id) ? Number(ne.nugget_g) : null;
    if (eigenG) return mk(eigenG, 'selbst gewogen', { eigen: true });
    if (d.st && d.st.menge) return mk(Number(d.st.menge), 'Packungsangabe', { eigen: true }); }
  const bel = dinoBelegte();
  if (bel.length >= 2) { const g = Math.round(bel.reduce((s, b) => s + b.g, 0) / bel.length);
    return mk(g, 'Mittelwert, geschätzt', { geschaetzt: true, referenz: !d, quelle: `Nährwerte: ${werte.name}. Stückgewicht: Mittelwert der Packungsangaben von ${bel.map(b => `${b.name} (${zahlDE(b.g)} g)`).join(', ')}` }); }
  // sonst der Katalog-Mittelwert (Packungsangaben „Stück je 400 g“ zweier Dino-Produkte) – das Meter zählt weiter in Nuggets
  if (REF_DINO_KATALOG.g > 0) return mk(REF_DINO_KATALOG.g, 'Mittelwert, geschätzt', { geschaetzt: true, referenz: !d, katalog: true, quelle: `Nährwerte: ${werte.name}. Stückgewicht: Mittelwert der Packungsangaben ${REF_DINO_KATALOG.belege.map(([n, s, g]) => `${n} ${s} (≈ ${g} g)`).join(', ')}` });
  // kein belegtes Stückgewicht: in Portionen laut Packung zählen statt ein Stückgewicht zu erfinden
  return mk(REF_DINO.portion, 'Portion laut Packung', { geschaetzt: true, referenz: !d, portion: true, einheit: 'Dino-Portionen', eins: 'Dino-Portion', quelle: `Nährwerte: ${werte.name}. Keine Stückzahl belegt – gezählt wird in Portionen à ${REF_DINO.portion} g (Portionsangabe ja! Dino & Friends)` });
}
const dinoEinheit = () => { const d = dinoNugget(); return d ? d.einheit : 'Dino-Nuggets'; };
function inNuggets(gProtein) { const d = dinoNugget(); return d && d.protein > 0 ? gProtein / d.protein : null; }

// A7: Saucen, Ketchup, Mayo, Senf, Mark, Suppen-Würze sind keine Salat-Zutat (sonst landet Ketchup in „Salat mit Dressing“)
const SAUCE_RE = /ketchup|sauce|so(ß|ss)e|mayo|remoulade|senf|tomatenmark|pesto|salsa|ajvar|dip\b|br(ü|ue)he|w(ü|ue)rze/i;
/* ---------- Kategorien der Auswahl-Liste (allgemeine Suchwörter, keine persönlichen Produkte) ---------- */
const NICO_KAT = [
  // 2.40: Naschen & Knabbern zuerst (sonst landen Erdnussflips bei „Brot & Aufstrich“ und Bueno bei „Milchprodukte“)
  ['naschen', 'Naschen & Knabbern', /chips|flips|bueno|riegel|gummib|bonbon|haribo|praline|kinder (?!milch)|schokolade|schokoriegel|keks|cookie|popcorn|salzstang|nachos/i, ['suesses', 'snack', 'riegel']],
  ['fertig', 'Fertiggerichte & TK', /pizza|nugget|dino|strips|stripes|schnitzel|pommes|lasagne|fischst(ä|ae)bchen|frikadelle|burger|wrap|fertig|tiefk(ü|ue)hl/i, ['fertiggericht', 'tiefkuehl']],
  ['nudeln', 'Nudeln & Suppen', /nudel|spaghetti|penne|suppe|ramen|tortellini|maultasche|eintopf|spätzle|spaetzle/i, ['nudeln', 'suppe']],
  ['brot', 'Brot & Aufstrich', /brot|br(ö|oe)tchen|toast|semmel|brezel|aufstrich|nuss-nougat|marmelade|erdnuss|butter/i, ['brot', 'aufstrich']],
  ['fleisch', 'Fleisch & Wurst', /h(ä|ae)hnchen|huhn|pute|wurst|schinken|salami|leberk(ä|ae)s|fleischk(ä|ae)s|hack|rind|wiener|bratwurst|leberwurst/i, ['fleisch', 'wurst']],
  ['milch', 'Milchprodukte & Süßes', /joghurt|quark|skyr|pudding|k(ä|ae)se|milchreis|schoko|keks|eis\b|dessert|griesbrei|grie(ß|ss)brei/i, ['dessert', 'milchprodukt', 'kaese', 'riegel', 'suesses']],
  ['getraenke', 'Getränke', /milch|drink|saft|schorle|kakao|shake|eistee|limo|cola|wasser/i, ['getraenk', 'pflanzendrink']],
  ['salat', 'Salat-Zutaten', /salat|gurke|tomate|dressing|eisberg|rucola|feldsalat/i, ['salat', 'dressing']],
  ['saucen', 'Saucen & Sonstiges', SAUCE_RE, ['sauce', 'gewuerz']],
  ['obst', 'Obst', /apfel|banane|orange|mandarine|kiwi|traube|birne|erdbeer|beere|ananas|melone/i, ['obst']]
];
const NICO_KAT_NAME = Object.fromEntries(NICO_KAT.map(k => [k[0], k[1]]));
function nicoKatVon(name, pkat) { if (/dressing|salatmischung|salatkr(ö|oe)nung/i.test(name)) return 'salat'; if (SAUCE_RE.test(name)) return 'saucen'; for (const [k, , re, pk] of NICO_KAT) if ((pkat && pk.includes(pkat)) || re.test(name)) return k; return 'fertig'; }
// Kühlware (ohne Kühlschrank nicht vorschlagen) und Geräte nach Art des Lebensmittels – allgemeine Regeln, im Eintrag änderbar
const KUEHL_RE = /joghurt|quark|skyr|pudding|frischk(ä|ae)se|k(ä|ae)se|wurst|schinken|salami(?!.*pizza)|aufschnitt|frische milch|vollmilch|fettarme milch|h-milch ge(ö|oe)ffnet|salat|hackfleisch|h(ä|ae)hnchenbrust|gegart|dressing/i;
const HALTBAR_RE = /haltbar|h-milch|uht|ultrahocherhitzt|tetra/i;
function nicoBraucht(name, pkat) {
  const n = name.toLowerCase();
  if (/pizza/.test(n)) return [['backofen', 'heissluftfritteuse']];
  if (/nugget|dino|strips|stripes|schnitzel|pommes|fischst(ä|ae)bchen|wedges|kroketten/.test(n)) return [['backofen', 'heissluftfritteuse']];
  if (/instant|nudelsuppe|5[- ]?minuten|terrine|ramen|yum/.test(n)) return [['wasserkocher', 'kochfeld', 'mikrowelle']];
  if (/nudel|spaghetti|penne|reis(?!waffel)|kartoffel|spätzle|spaetzle/.test(n)) return [['kochfeld']];
  return [];
}
// Tiefkühlware zählt nicht als Kühlschrank-Ware (braucht einen Gefrierschrank, nicht den Kühlschrank-Schalter)
const lbBraucht = l => arr(l.braucht).length ? l.braucht : nicoBraucht(l.name);
const lbKuehl = l => typeof l.kuehl === 'boolean' && l.kuehl_eigen ? l.kuehl : nicoKuehl(l.name);
function nicoKuehl(name) { if (/tiefgefroren|tiefk(ü|ue)hl|\btk\b/i.test(name)) return false; return (KUEHL_RE.test(name) || /frische[^,]*milch/i.test(name)) && !HALTBAR_RE.test(name); }

/* ---------- Liebling → Portionen und Eintrag ---------- */
function lieblingQuelle(l) {
  if (l.art === 'marke') { const p = PRODUKT(l.ref); return p ? { p, name: markeName(p), naehr: p.naehr || {} } : null; }
  if (l.art === 'eigen') { const x = arr(D.lebensmittel).find(y => y.id === l.ref); return x ? { l: x, name: [x.marke, x.name].filter(Boolean).join(' '), naehr: x.naehr || {} } : null; }
  if (l.art === 'zutat') { const z = Z[l.ref]; return z ? { z, name: z.name, naehr: (Object.values(z.bls || {})[0] || {}).werte || {} } : null; }
  return null;
}
function lieblingPortionen(l) {
  const q = lieblingQuelle(l); if (!q) return [];
  const out = [];
  // Werte für die zubereitete Speise (z. B. Instant-Suppe): „ganze Packung“ wäre das Trockengewicht → dann nur die Portionen laut Packung
  if (q.p) { arr(q.p.portionen).forEach(x => out.push({ name: x.name, g: x.menge })); if (q.p.packung && !/^ZUBEREITET:/.test(q.p.zubereitung || '') && !out.some(x => x.g === q.p.packung)) out.push({ name: `ganze Packung (${zahlDE(q.p.packung)} ${q.p.packung_einheit === 'ml' ? 'ml' : 'g'})`, g: q.p.packung }); }
  if (q.l) arr(q.l.portionen).forEach(x => out.push({ name: x.name, g: x.menge }));
  if (q.l && q.l.packung && !/^UNZUBEREITET/.test(q.l.bezug_zustand || '') && !out.some(x => x.g === Number(q.l.packung))) out.push({ name: `ganze Packung (${zahlDE(q.l.packung)} ${q.l.bezug === '100ml' ? 'ml' : 'g'})`, g: Number(q.l.packung) });
  arr(l.eigene_portionen).forEach(x => out.push(x));
  // Stückangabe vorhanden → „5 Stück“ als handliche Portion zuerst (aus der Stückangabe abgeleitet, wie diese „ca.“)
  const st = out.find(istStueck); if (st && !out.some(x => /^5 St/i.test(x.name))) out.unshift({ name: `5 Stück${/ca\./.test(st.name) ? ' (ca.)' : ''}`, g: Math.round(st.g * 5) });
  if (!out.length) out.push({ name: `${zahlDE(l.portion_g || 100)} ${l.einheit === 'ml' ? 'ml' : 'g'}`, g: Number(l.portion_g) || 100, standard: !l.portion_g });
  // A8: Dino-Nuggets in Stück denken – „6 Dinos“, „100 g (≈ 2–3 Dinos)“, ½ Packung als zweite Standardportion, ganze Packung als Option
  if (/dino/i.test(l.name)) {   // 2.40.1: Dino-Stückportionen nur bei Dino-Produkten (McNuggets behalten ihre eigenen Portionen)
    const ne = nicoEinst(); const sg = st ? st.g : (Number(ne.nugget_g) > 0 && ne.nugget_lb === l.id ? Number(ne.nugget_g) : null);
    const pack = q.p ? Number(q.p.packung) : q.l ? Number(q.l.packung) : 0; const anz = g => { if (!sg) return ''; const n = g / sg; const a = Math.floor(n), b = Math.ceil(n); return ` (≈ ${a === b ? a : a + '–' + b} Dinos)`; };
    const neu = []; if (sg) neu.push({ name: `6 Dinos${st && /ca\./.test(st.name) ? ' (ca.)' : ''}`, g: Math.round(sg * 6) });
    const p100 = out.find(x => x.g === 100); if (p100) neu.push({ name: `100 g${anz(100)}`, g: 100 });
    if (pack > 0) { neu.push({ name: `½ Packung (${zahlDE(pack / 2)} g${anz(pack / 2).replace(/^ \(/, ', ').replace(/\)$/, '')})`, g: pack / 2 }); neu.push({ name: `ganze Packung (${zahlDE(pack)} g)`, g: pack }); }
    const ord = [...neu.filter(x => /Dinos$|Dinos \(ca\.\)$/.test(x.name)), ...neu.filter(x => x.g === 100), ...neu.filter(x => /^½/.test(x.name)), ...neu.filter(x => /^ganze/.test(x.name))];
    if (ord.length) return sg ? [ord[0], ...ord.filter(x => /^½/.test(x.name)), ...ord.filter(x => x !== ord[0] && !/^½/.test(x.name))] : ord;   // zweite Standardportion: ½ Packung
  }
  return out;
}
const werteFehlen = l => { const q = lieblingQuelle(l); return !q || q.naehr.kcal == null || q.naehr.protein == null; };
// A3: Kurzname statt Etiketten-Roman – Marke + Kern (ohne „tiefgefroren“, Mengen, Füllwörter); eigener Name („Mein Name“) hat Vorrang
const KURZ_WEG = /\b(original|steinofen|instant|ofengenuss|classic|klassik|tiefgefroren|tiefgekühlt|gegart|paniert|verzehrfertig|natur)\b/gi;
function kurzAus(marke, name, variante) {
  const v1 = String(variante || '').split(/,| – /)[0].replace(/\(.*?\)/g, '').trim(); const zusatz = v1 && v1.length <= 12 && !/\d|st(ü|ue)ck|becher|beutel|packung|h(ä|ae)hnchen|tiefgef/i.test(v1) ? ' ' + v1 : '';
  let k = `${marke ? marke + ' ' : ''}${String(name || '').split(/ – |, /)[0]}${zusatz}`.replace(/\(.*?\)/g, '').replace(/\b\d+([,.]\d+)?\s*(g|ml|kg|l|x|×)\b/gi, '').replace(KURZ_WEG, '');
  k = k.replace(/\s{2,}/g, ' ').trim(); return k.length > 34 ? k.slice(0, 33).replace(/\s+\S*$/, '') + '…' : k;
}
function kurzProdukt(p) { return kurzAus(p.marke, p.name, p.variante); }
function kurzName(l) { if (l.kurz) return l.kurz; const q = lieblingQuelle(l); if (q && q.p) return kurzProdukt(q.p); if (q && q.l) return kurzAus(q.l.marke, q.l.name, q.l.variante); return kurzAus('', l.name, ''); }
function lieblingEintrag(l, g) {
  const q = lieblingQuelle(l); if (!q) return null;
  const e = q.p ? markenEintrag(q.p, g) : q.l ? eigenerEintrag(q.l, g) : lebensmittelEintrag(q.z, g, l.einheit === 'ml' ? 'ml' : 'g');
  if (e && e.titel !== kurzName(l)) { e.titel_lang = e.titel; e.titel = kurzName(l); }   // voller Name bleibt am Eintrag (Tagebuch › Bearbeiten)
  return e;
}
function nicoBuchen(lid, pi) {
  const l = lieblinge().find(x => x.id === lid); if (!l) return; const por = lieblingPortionen(l)[pi] || lieblingPortionen(l)[0]; const e = lieblingEintrag(l, por.g); if (!e) { toast('Für diesen Eintrag fehlen Werte – Etikett scannen'); return; }
  e.datum = tbDatum || heute(); e.portion_name = por.name; e.nico = l.id;
  const dn = inNuggets(Number(e.naehr && e.naehr.protein) || 0);
  aendere(`${nt('eingetragen')}: ${kurzName(l)} · ${por.name}${spassAn() && dn ? ` · + ${zahlDE(dn, 1)} ${dinoEinheit()} Protein` : ''}`, d => { d.tagebuch.push(e); });
  nicoAufwertenZeigen(l, e);
}

/* ---------- D „Aufwerten“: kleine freiwillige Ergänzungen zu Sachen, die man schon isst ---------- */
const AUFWERTEN = [
  { wenn: /nudelsuppe|instant|ramen|yum|terrine|suppe/i, bausteine: ['ei', 'haehnchen'] },
  { wenn: /pizza|nugget|dino|strips|stripes|schnitzel|pommes|burger/i, bausteine: ['proteinmilch', 'proteinkakao'] },
  { wenn: /salat/i, bausteine: ['haehnchen'] },
  { wenn: /pudding|dessert|grie(ß|ss)brei|milchreis/i, bausteine: ['proteinpudding'] },
  { wenn: /saft|limo|cola|eistee|kakao|schorle/i, bausteine: ['proteinmilch'] }
];
// Baustein → zuerst etwas Passendes von der eigenen Liste, sonst ein Katalogprodukt mit Etikett, sonst ein allgemeiner Wert
const BAUSTEIN = {
  ei: { text: '1 hart gekochtes Ei', suche: /^ei$|eier.*gekocht|gekochte eier/i, zutat: ['zut-ei', 60], hinweis: 'fertig gekocht gekauft oder vorher hart gekocht' },
  haehnchen: { text: 'Hähnchenstreifen (vorgegart)', suche: /h(ä|ae)hnchen.*(streifen|strips|gegart|gebraten)|chicken.*strips/i, zutat: null, hinweis: 'in der Heißluftfritteuse erhitzen, bis sie durch und heiß sind' },
  proteinmilch: { text: 'Glas Proteinmilch (250 ml)', suche: /protein.*milch|milch.*protein|protein.*drink/i, g: 250, kat: 'getraenk' },
  proteinkakao: { text: 'Protein-Kakao (250 ml)', suche: /protein.*(kakao|schoko)|(kakao|schoko).*protein/i, g: 250, kat: 'getraenk' },
  proteinpudding: { text: 'Proteinpudding statt Pudding', suche: /protein.*pudding|pudding.*protein/i, kat: 'dessert' }
};
function bausteinFinden(k) {
  const b = BAUSTEIN[k]; if (!b) return null;
  const eigen = lieblinge().find(l => b.suche.test(l.name) && !werteFehlen(l)); if (eigen) { const por = lieblingPortionen(eigen)[0]; return { text: b.text, name: eigen.name, mk: g => lieblingEintrag(eigen, g), g: b.g || por.g, hinweis: b.hinweis }; }
  const p = arr(K.produkte).find(x => b.suche.test(`${x.name} ${x.linie || ''} ${x.variante || ''}`) && (!b.kat || x.kategorie === b.kat) && x.naehr && x.naehr.protein != null);
  if (p) { const g = b.g || (arr(p.portionen)[0] || {}).menge || p.packung || 100; return { text: b.text, name: kurzProdukt(p), mk: gg => { const e = markenEintrag(p, gg); e.titel_lang = e.titel; e.titel = kurzProdukt(p); return e; }, g, hinweis: b.hinweis }; }
  if (b.zutat && Z[b.zutat[0]]) return { text: b.text, name: Z[b.zutat[0]].name, mk: gg => lebensmittelEintrag(Z[b.zutat[0]], gg), g: b.zutat[1], hinweis: b.hinweis };
  return null;
}
function aufwertenFuer(name) { const r = AUFWERTEN.find(x => x.wenn.test(name)); return r ? r.bausteine.map(bausteinFinden).filter(Boolean) : []; }
let nicoAufwerten = null;   // { fuer, liste } – Vorschlag direkt nach dem Eintragen
function nicoAufwertenZeigen(l) { const liste = aufwertenFuer(l.name); nicoAufwerten = liste.length ? { fuer: l.id ? kurzName(l) : l.name, liste } : null; if (nicoAufwerten && location.hash.startsWith('#/heute')) route(); }
function aufwertenHtml() {
  if (!nicoAufwerten) return '';
  return `<section class="karte nico-aufwerten" aria-label="Aufwerten"><p class="aw-kopf"><b>${esc(nt('aufwerten'))}</b><br><span class="leise klein">zu ${esc(nicoAufwerten.fuer)}</span></p>
    <div class="knopfreihe">${nicoAufwerten.liste.map((b, i) => { const e = b.mk(b.g); const n = e && e.naehr || {}; return `<button class="klein" data-a="nico-aufwerten" data-v="${i}">+ ${esc(b.text)}<br><span class="leise klein">${zahlDE(n.kcal || 0)} kcal · ${zahlDE(n.protein || 0, 1)} g Protein</span></button>`; }).join('')}
    <button class="klein still" data-a="nico-aufwerten-zu">Nein, danke</button></div>
    ${nicoAufwerten.liste.some(b => b.hinweis) ? `<p class="leise klein" style="margin:4px 0 0">${esc(nicoAufwerten.liste.filter(b => b.hinweis).map(b => b.text + ': ' + b.hinweis).join(' · '))}</p>` : ''}</section>`;
}

/* ---------- E Ort-Modus: „Wo bist du heute?“ – Unterkunft (wenige Geräte) / Zuhause (alles) ---------- */
const ORT_NAME = { unterkunft: 'Unterkunft', zuhause: 'Zuhause' };
const orteEinst = () => (D.einstellungen && D.einstellungen.orte) || {};
const orteAn = () => !!orteEinst().an;
function ortAm(tag) { const o = orteEinst(); if (!o.an) return 'zuhause'; if (o.heute && o.heute.datum === tag) return o.heute.ort;
  const wd = new Date(tag + 'T12:00:00').getDay(); const m = o.tage || {}; return m[wd] || (wd >= 1 && wd <= 5 ? 'unterkunft' : 'zuhause'); }
function ortGeraete(tag) { const ort = ortAm(tag); if (ort === 'unterkunft') { const u = orteEinst().unterkunft || {}; return { ort, geraete: arr(u.geraete), kuehlschrank: u.kuehlschrank !== false }; }
  return { ort, geraete: D.einstellungen.geraete || null, kuehlschrank: true }; }
// Geräte für die Rezeptfilter (geraeteFehlen): am heutigen Ort
function aktiveGeraete() { return orteAn() ? ortGeraete(heute()).geraete : D.einstellungen.geraete; }
// Passt eine Vorlage an diesem Tag zu den Geräten am Ort? (Liebling-Vorlagen: braucht-Gruppen „eins davon“; Rezepte: alle nötigen Geräte; Kühlware)
function vorlagePasstOrt(m, tag) {
  if (!orteAn()) return true; const g = ortGeraete(tag); if (!g.geraete) return true; const hat = x => g.geraete.includes(x);
  if (arr(m.braucht).some(gr => !arr(gr).some(hat))) return false;
  if (!g.kuehlschrank && (m.kuehl || arr(m.eintraege).some(e => nicoKuehl(e.titel || '')))) return false;
  return arr(m.eintraege).every(e => { const r = e.rezept && typeof R !== 'undefined' ? R[e.rezept] : null; return !r || arr(r.meta.geraete_noetig).every(hat); });
}

/* ---------- Vorlagen aus der Lieblingsliste (für „Woche füllen“ im Modus; nicht gespeichert, nur berechnet) ---------- */
/* 2.40: Merkmal „kalt“ – Salat, Brot/Aufschnitt, Milchprodukte, Obst, Getränke und Naschzeug gelten als kalt; Fertiggerichte, Nudeln/Suppen, Fleisch als warm.
   Im Eintrag änderbar (kalt_eigen). Mit „keine kalten Gerichte“ plant „Woche füllen“ mittags und abends nur Warmes. */
const KALT_KAT = ['salat', 'brot', 'milch', 'obst', 'getraenke', 'naschen'];
const lbKalt = l => typeof l.kalt === 'boolean' && l.kalt_eigen ? l.kalt : (KALT_KAT.includes(l.kat) || /salat|wrap|sandwich|aufschnitt/i.test(l.name || ''));
const keineKalten = () => !!nicoEinst().keine_kalten;
const HAUPT_SLOTS = ['mittag', 'abend'];
const NICO_SLOTS = { naschen: ['nachmittag', 'snack'], fertig: ['mittag', 'abend'], nudeln: ['mittag', 'abend'], fleisch: ['mittag', 'abend'], salat: ['mittag', 'abend'], brot: ['fruehstueck', 'vormittag', 'nachmittag', 'snack'], milch: ['fruehstueck', 'vormittag', 'nachmittag', 'snack'], obst: ['vormittag', 'nachmittag', 'snack'], getraenke: ['fruehstueck', 'vormittag', 'nachmittag', 'snack'] };
// „Salat mit Dressing“: alle Salat-Zutaten der Liste mit ihrer Portion + erste Portion des Dressings (falls vorhanden)
function salatKombi() {
  const s = lieblinge().filter(l => l.kat === 'salat' && !SAUCE_RE.test(l.name) && !werteFehlen(l)); const blatt = s.filter(l => !/dressing/i.test(l.name)); if (!blatt.length) return null;
  const dr = s.find(l => /dressing/i.test(l.name)); const teile = [...blatt, ...(dr ? [dr] : [])];
  const eintraege = teile.map(l => { const por = lieblingPortionen(l)[0]; const e = lieblingEintrag(l, por.g); if (!e) return null; delete e.id; delete e.datum; delete e.zeit; e.portion_name = por.name; return e; }).filter(Boolean);
  return { eintraege, name: dr ? 'Salat mit Dressing' : 'Salat', was: teile.map(kurzName).join(', '), kuehl: teile.some(lbKuehl) };
}
function nicoVorlagen() {
  const out = [];
  // Salat-Zutaten einzeln sind keine Mahlzeit → als „Salat mit Dressing“ zusammengefasst (siehe salatKombi)
  const sk = keineKalten() ? null : salatKombi(); if (sk) { const ee = sk.eintraege.map(e => Object.assign(e, { mahlzeit: 'mittag' }));
    const basis = { id: 'nv-salat', gruppe: 'salat', name: 'Salat mit Dressing', slot: 'mittag', slots: ['mittag', 'abend'], eintraege: ee, version: 1, nico: true, braucht: [], kuehl: sk.kuehl, mitnehmen: true, menge_fest: true };
    out.push(basis); const b = bausteinFinden('haehnchen'); if (b) { const e2 = b.mk(b.g); if (e2) { delete e2.id; delete e2.datum; delete e2.zeit; e2.mahlzeit = 'mittag'; out.push(Object.assign({}, basis, { id: 'nv-salat-auf', name: `Salat mit Dressing + ${b.text}`, eintraege: [...ee, e2], aufgewertet: true, braucht: [['heissluftfritteuse', 'backofen', 'pfanne']] })); } } }
  // 2.40: Naschzeug plant „Woche füllen“ nie (nur Ein-Tipp-Knöpfe „Trinken & Naschen“)
  lieblinge().filter(l => !werteFehlen(l) && l.kat !== 'salat' && l.kat !== 'saucen' && l.kat !== 'naschen' && !SAUCE_RE.test(l.name)).forEach(l => {
    const pors = lieblingPortionen(l); const kalt = lbKalt(l); const slots = (NICO_SLOTS[l.kat] || ['snack']).filter(s => !(kalt && keineKalten() && HAUPT_SLOTS.includes(s))); if (!slots.length) return;
    pors.slice(0, 2).forEach((por, pi) => { const e = lieblingEintrag(l, por.g); if (!e) return;
      // E2: ein reines Getränk unter 150 kcal ist allein keine Mahlzeit (z. B. Tomatensaft 100 ml) – nicht für „Woche füllen“; 2.40: Getränke nur mit ≥ 10 g Protein (Energy-Drinks, Schorle nie)
      if ((l.kat === 'getraenke' || l.einheit === 'ml') && (!(Number(e.naehr && e.naehr.kcal) >= 150) || !(Number(e.naehr && e.naehr.protein) >= 10))) return;
      delete e.id; delete e.datum; delete e.zeit; e.mahlzeit = slots[0]; e.portion_name = por.name;
      const basis = { id: `nv-${l.id}-${pi}`, gruppe: l.id, name: `${kurzName(l)} · ${por.name}`, slot: slots[0], slots, eintraege: [e], version: 1, nico: true, braucht: lbBraucht(l), kuehl: lbKuehl(l), kalt, mitnehmen: true, menge_fest: true };
      out.push(basis);
      // aufgewertete Variante (Hauptmahlzeiten): + erster passender Baustein
      if (['fertig', 'nudeln', 'salat'].includes(l.kat)) { const b = aufwertenFuer(l.name)[0]; if (b) { const e2 = b.mk(b.g); if (e2) { delete e2.id; delete e2.datum; delete e2.zeit; e2.mahlzeit = slots[0];
        out.push(Object.assign({}, basis, { id: basis.id + '-auf', name: `${basis.name} + ${b.text}`, eintraege: [e, e2], aufgewertet: true })); } } }
    });
  });
  // 2.40: eigene Vorlagen, die für den Modus markiert sind (z. B. „Nudelsuppe aus Brühe“, „Hähnchen mit Reis“ aus einem privaten Paket)
  arr(D.mahlzeiten).filter(m => m.nico_liste && arr(m.eintraege).length).forEach(m => { const slots = arr(m.slots).length ? m.slots : [m.slot || 'mittag'];
    const s2 = slots.filter(s => !(m.kalt && keineKalten() && HAUPT_SLOTS.includes(s))); if (!s2.length) return;
    out.push(Object.assign({}, m, { id: 'nv-mz-' + m.id, gruppe: 'mz-' + m.id, slot: s2[0], slots: s2, nico: true, braucht: arr(m.braucht), kuehl: !!m.kuehl, kalt: !!m.kalt, mitnehmen: m.mitnehmen !== false, menge_fest: true })); });
  return out;
}

/* ---------- A5: Was schafft die Liste? Klare Zeile über dem Plan + „Liste ergänzen“ (nur Vorschläge zum Antippen) ---------- */
let nicoErgaenzenOffen = false;
function nicoKapazitaetHtml(vs) {
  const t = vs.plan.filter(z => z.vorlagen.length); if (!t.length) return '';
  const k = t.map(z => z.kcal), p = t.map(z => z.protein); const r = (a, s) => Math.round(Math.min(...a) / s) * s + '–' + Math.round(Math.max(...a) / s) * s;
  const schafft = t.every(z => z.ok !== false && !z.hinweis);
  const slots = vs.fuenf ? ['fruehstueck', 'vormittag', 'mittag', 'nachmittag', 'abend'] : ['fruehstueck', 'mittag', 'abend', 'snack'];
  const leer = slots.filter(s => t.filter(z => z.vorlagen.some(v => v.slot === s)).length < t.length / 2);
  // E3: richtige Einzahl/Mehrzahl – „Es fehlt ein Snack“, „Es fehlen Frühstück und Snacks“
  const EINZ = { fruehstueck: 'das Frühstück', vormittag: 'ein Snack am Vormittag', mittag: 'das Mittagessen', nachmittag: 'ein Snack am Nachmittag', abend: 'das Abendessen', snack: 'ein Snack' };
  const MEHR = { fruehstueck: 'Frühstück', vormittag: 'Snacks am Vormittag', mittag: 'Mittagessen', nachmittag: 'Snacks am Nachmittag', abend: 'Abendessen', snack: 'Snacks' };
  const liste = l => l.length > 1 ? l.slice(0, -1).join(', ') + ' und ' + l[l.length - 1] : l[0];
  const leerText = leer.length === 1 ? ` Es fehlt ${EINZ[leer[0]] || SLOT_NAME[leer[0]]}.` : leer.length ? ` Es fehlen ${liste(leer.map(s => MEHR[s] || SLOT_NAME[s]))}.` : '';
  return `<div class="hinweis klein nico-kapazitaet"><p style="margin:0">${schafft ? `Mit deiner Liste klappt das Ziel (${zahlDE(vs.K0)} kcal / ${zahlDE(vs.P0)} g Protein).` : `Mit deiner Liste kommst du auf etwa <b>${r(k, 50).replace(/(\d)(\d{3})/g, '$1.$2')} kcal</b> und <b>${r(p, 5)} g Protein</b> am Tag. Ziel: ${zahlDE(vs.K0)} kcal / ${zahlDE(vs.P0)} g.${leerText}`}</p>
    ${schafft ? '' : `<div class="knopfreihe" style="margin:6px 0 0"><button type="button" class="klein" data-a="nico-ergaenzen">${nicoErgaenzenOffen ? 'Vorschläge ausblenden' : 'Liste ergänzen'}</button></div>${nicoErgaenzenOffen ? `<p class="leise klein" style="margin:6px 0 4px">Passend für ${esc((leer.length ? leer : ['fruehstueck', 'snack']).map(s => SLOT_NAME[s]).join(' / '))} – antippen setzt es auf deine Liste, nichts wird automatisch hinzugefügt:</p><div class="chips-wrap lb-chips">${ergaenzKandidaten().map(x => `<button class="filterchip" data-a="lb-toggle" data-v="${esc(x.art + ':' + x.ref)}" data-n="${esc(x.name)}" aria-pressed="false">+ ${esc(x.kurz)}</button>`).join('') || '<span class="leise">Keine passenden Katalogprodukte gefunden.</span>'}</div>` : ''}`}</div>`;
}
// Kandidaten für Frühstück/Snack: Katalogprodukte mit viel Protein je kcal (Protein-Drinks, -Pudding, Milchreis, Toast), die noch nicht auf der Liste sind
function ergaenzKandidaten() {
  const da = new Set(lieblinge().map(l => l.art + ':' + l.ref)); const ab = new Set(arr(nicoEinst().abgelehnt));
  const passt = p => p.naehr && p.naehr.protein != null && p.naehr.kcal > 0 && !da.has('marke:' + p.id) && !ab.has('marke:' + p.id) && (['getraenk', 'dessert', 'brot', 'riegel'].includes(p.kategorie) || /toast|milchreis|pudding|protein/i.test(p.name));
  const gruppe = p => /pudding|dessert/i.test(p.name) ? 'pudding' : /milchreis/i.test(p.name) ? 'milchreis' : /toast|brot/i.test(p.name) ? 'brot' : /riegel|bar/i.test(p.name) ? 'riegel' : 'drink';
  const l = arr(K.produkte).filter(passt).sort((a, b) => b.naehr.protein / b.naehr.kcal - a.naehr.protein / a.naehr.kcal); const out = [], gs = {};
  for (const p of l) { const g = gruppe(p); if ((gs[g] || 0) >= 2) continue; gs[g] = (gs[g] || 0) + 1; out.push({ art: 'marke', ref: p.id, name: markeName(p), kurz: kurzProdukt(p) }); if (out.length >= 5) break; }
  return out;
}

/* ---------- Neues probieren: höchstens 1 Vorschlag pro Woche, nah am Bekannten; abgelehnt = nie wieder ---------- */
const AEHNLICH = [/nugget|strips|schnitzel|fischst/i, /pizza/i, /nudel|suppe|ramen|terrine/i, /pudding|joghurt|quark|skyr/i, /milch|drink|kakao|shake/i, /brot|toast|br(ö|oe)tchen|semmel/i, /apfel|banane|birne|traube|orange|kiwi/i];
const isoWoche = t => { const d = new Date(t + 'T12:00:00'); d.setDate(d.getDate() + 3 - (d.getDay() + 6) % 7); const w1 = new Date(d.getFullYear(), 0, 4); return d.getFullYear() + '-W' + (1 + Math.round(((d - w1) / 864e5 - 3 + (w1.getDay() + 6) % 7) / 7)); };
function neuProbierenKandidat() {
  const ne = nicoEinst(); const ab = new Set(arr(ne.abgelehnt)); const da = new Set(lieblinge().map(l => l.art + ':' + l.ref));
  for (const re of AEHNLICH) { const bekannt = lieblinge().find(l => re.test(l.name)); if (!bekannt) continue;
    const p2 = arr(K.produkte).find(x => re.test(`${x.name} ${x.variante || ''}`) && !da.has('marke:' + x.id) && !ab.has('marke:' + x.id) && x.naehr && x.naehr.protein != null);
    if (p2) return { art: 'marke', ref: p2.id, name: markeName(p2), wie: bekannt.name, kat: nicoKatVon(p2.name, p2.kategorie) }; }
  return null;
}
function neuProbierenHtml() {
  const ne = nicoEinst(); const w = isoWoche(heute()); if (ne.probieren && ne.probieren.woche === w && ne.probieren.erledigt) return '';
  const k = ne.probieren && ne.probieren.woche === w ? ne.probieren.k : neuProbierenKandidat(); if (!k) return '';
  return `<section class="karte nico-neu" aria-label="Neues probieren"><p class="klein" style="margin:0"><b>${esc(nt('neu_probieren'))}</b> ${esc(k.name)} <span class="leise">– ähnlich wie ${esc(k.wie)}</span></p>
    <div class="knopfreihe" style="margin:6px 0 0"><button class="klein" data-a="nico-neu-ja" data-v="${esc(k.art + ':' + k.ref)}">Auf meine Liste</button><button class="klein still" data-a="nico-neu-nein" data-v="${esc(k.art + ':' + k.ref)}">Nein (kommt nie wieder)</button></div></section>`;
}

/* ---------- Heute im Modus ---------- */
function nicoHeuteHtml(tag, s, sp, ziele, o) {
  const zp = ziele && Number(ziele.protein) > 0 ? Number(ziele.protein) : null, zk = ziele && Number(ziele.kcal) > 0 ? Number(ziele.kcal) : null;
  const p = s.protein || 0, k = s.kcal || 0; const ne = nicoEinst();
  // Dino-Nugget-Meter (Protein und kcal in Nuggets) – nur positiv, Tippen zeigt die Rechnung
  const d = spassAn() ? dinoNugget() : null; let meter = '';
  if (d) { const nP = p / d.protein, nZ = zp ? zp / d.protein : null, nK = d.kcal > 0 ? k / d.kcal : null; const max = Math.min(40, Math.max(10, Math.ceil(nZ || nP)));
    const voll = Math.min(max, Math.round(nP)); const rest = nZ ? Math.max(0, Math.ceil(nZ - nP)) : null;
    meter = `<section class="karte dino-meter" aria-label="Dino-Nugget-Meter"><button type="button" class="dm-kopf" data-a="dino-rechnung" aria-expanded="${!!ne.rechnung_offen}">
      <span class="dm-zahl">≈ ${zahlDE(nP, nP < 10 ? 1 : 0)}</span><span class="dm-text">${d.einheit} Protein heute${rest != null ? (rest > 0 ? ` · noch ${zahlDE(rest)} bis zum Ziel` : ' · Ziel erreicht') : ''}${nK != null ? `<br><span class="leise klein">Kalorien ≈ ${zahlDE(nK, 0)} ${d.einheit}</span>` : ''}</span></button>
      <div class="dm-reihe" aria-hidden="true">${Array.from({ length: max }, (_, i) => NUGGET_MINI(i < voll)).join('')}</div>
      ${ne.rechnung_offen ? `<p class="leise klein dm-rechnung">1 ${d.eins} ≈ ${zahlDE(d.g, 0)} g (${esc(d.kurz)}) mit ${zahlDE(d.protein, 1)} g Protein und ${zahlDE(d.kcal, 0)} kcal. Heute ${zahlDE(p, 1)} g Protein ÷ ${zahlDE(d.protein, 1)} g ≈ ${zahlDE(nP, 1)}${zp ? `; Ziel ${zahlDE(zp)} g ≈ ${zahlDE(nZ, 0)}` : ''}; ${zahlDE(k)} kcal ÷ ${zahlDE(d.kcal, 0)} kcal ≈ ${zahlDE(nK || 0, 0)}. ${dinoProdukt() ? `<button type="button" class="klein still" data-a="dino-gewicht-neu">${d.geschaetzt ? 'genauer machen (10 Stück wiegen)' : 'Stückgewicht ändern'}</button>` : `<a href="#/lieblinge">Deine Dino-Nuggets auf die Liste setzen</a> – dann rechnet es mit deren Etikett.`}</p><p class="leise dm-quelle">${esc(d.quelle)}</p>` : ''}
      ${ne.gewicht_neu && dinoProdukt() ? `<form id="dino-gewicht" class="zeile" style="margin-top:6px"><label class="feld"><span>1 Nugget von „${esc(kurztitel(dinoProdukt().q.name))}“ wiegt (10 Stück wiegen, ÷ 10)</span><input name="g" type="text" inputmode="decimal" value="${esc(ne.nugget_g || '')}" placeholder="Gramm" style="width:5em"></label><span style="align-self:end;padding-bottom:10px">g</span><button type="submit" style="align-self:end">Speichern</button></form>` : ''}</section>`; }
  // Kein Dino-Produkt und kein Referenzwert verfügbar (z. B. Katalog unvollständig): erklären, wie es geht
  if (spassAn() && !d) meter = `<section class="karte dino-meter" aria-label="Dino-Nugget-Meter">${DINO_SVG('dm-logo')}<p class="klein" style="margin:4px 0 0"><b>Dino-Nugget-Meter</b> – setz deine Dino-Nuggets auf die <a href="#/lieblinge">Lieblingsliste</a> (Fertiggerichte & TK). Dann zählt die App dein Protein in Nuggets.</p></section>`;
  // Bandbreite statt Punktlandung: Protein als Haupt-Zahl, kcal als Bereich (±10 % um das Ziel)
  const bereich = zk ? { von: Math.round(zk * 0.9 / 50) * 50, bis: Math.round(zk * 1.1 / 50) * 50 } : null;
  const lage = !bereich ? '' : k < bereich.von ? nt('bereich_drunter', zahlDE(bereich.von - k)) : k > bereich.bis ? nt('bereich_drueber') : nt('bereich_gruen');
  const ziel = `<section class="karte nico-ziel" aria-label="Heute"><p class="nz-haupt"><b>${zahlDE(p)}</b> g Protein${zp ? ` <span class="leise">von ${zahlDE(zp)} g</span>` : ''}</p>
    ${zp ? `<div class="nz-balken" role="img" aria-label="${Math.round(Math.min(1, p / zp) * 100)} % des Protein-Ziels"><i style="width:${Math.min(100, p / zp * 100)}%"></i></div><p class="klein" style="margin:4px 0 0">${esc(p >= zp ? nt('protein_erreicht') : nt('protein_fehlt', zahlDE(Math.ceil(zp - p))))}</p>` : ''}
    ${bereich ? `<p class="klein leise" style="margin:6px 0 0">${zahlDE(k)} / ${zahlDE(zk)} kcal · Bereich ${zahlDE(bereich.von)}–${zahlDE(bereich.bis)} kcal · ${esc(lage)}</p>` : `<p class="klein leise" style="margin:6px 0 0">${zahlDE(k)} kcal</p>`}
    <p class="klein nz-makros" style="margin:2px 0 0">${makroText('KH', s.kh, ziele && ziele.kh)} · ${makroText('Fett', s.fett, ziele && ziele.fett)}</p></section>`;
  // Ein-Tipp-Knöpfe: häufigste Lieblinge zuerst (letzte 30 Tage), je bis zu 2 Portionen, höchstens 10 Knöpfe
  const seit = plusTage(heute(), -30); const zaehl = {}; arr(D.tagebuch).filter(e => e.nico && e.datum >= seit).forEach(e => { zaehl[e.nico] = (zaehl[e.nico] || 0) + 1; });
  const knoepfe = []; [...lieblinge()].sort((a, b) => (zaehl[b.id] || 0) - (zaehl[a.id] || 0)).forEach(l => { if (werteFehlen(l) || l.kat === 'salat' || l.kat === 'naschen' || l.kat === 'getraenke') return; lieblingPortionen(l).slice(0, 2).forEach((por, pi) => { if (knoepfe.length < 10) knoepfe.push({ l, por, pi }); }); });
  // 2.40: „Trinken & Naschen“ – eigene Reihe, ein Tipp trägt ein (zählt normal mit), ohne Bewertung; kcal und Zucker stehen auf dem Knopf
  const naschen = []; [...lieblinge()].filter(l => !werteFehlen(l) && (l.kat === 'naschen' || l.kat === 'getraenke')).sort((a, b) => (zaehl[b.id] || 0) - (zaehl[a.id] || 0)).forEach(l => { lieblingPortionen(l).slice(0, 2).forEach((por, pi) => { if (naschen.length < 8) naschen.push({ l, por, pi }); }); });
  const nwert = (l, g) => { const e = lieblingEintrag(l, g); const n = (e && e.naehr) || {}; return `${zahlDE(n.kcal || 0)} kcal${n.zucker != null ? ` · ${zahlDE(n.zucker, n.zucker < 10 ? 1 : 0)} g Zucker` : ''}`; };
  const naschHtml = naschen.length ? `<section class="nico-knoepfe nico-naschen" aria-label="Trinken und Naschen"><h2 class="nn-kopf">Trinken &amp; Naschen</h2>${naschen.map(({ l, por, pi }) => `<button class="nk" data-a="nico-buchen" data-v="${esc(l.id)}" data-p="${pi}"><span class="nk-name">${esc(kurzName(l))}</span><span class="nk-was">${esc(por.name)}</span><span class="nk-was leise">${nwert(l, por.g)}</span></button>`).join('')}</section>` : '';
  const fehlen = lieblinge().filter(werteFehlen);
  const sk = salatKombi();
  const tipp = `<section class="nico-knoepfe" aria-label="Mit einem Tipp eintragen">${sk ? `<button class="nk" data-a="nico-salat"><span class="nk-name">${esc(sk.name)}</span><span class="nk-was">${esc(sk.was)}</span></button>` : ''}${knoepfe.length ? knoepfe.map(({ l, por, pi }) => `<button class="nk" data-a="nico-buchen" data-v="${esc(l.id)}" data-p="${pi}"><span class="nk-name">${esc(kurzName(l))}</span><span class="nk-was">${esc(por.name)}</span></button>`).join('') : `<p class="leise">Noch keine Lieblinge. <a href="#/lieblinge">Lieblingsliste anlegen</a></p>`}</section>
    ${naschHtml}
    <div class="knopfreihe nico-wege"><button class="klein" data-a="scan-start">📷 Barcode scannen</button><a class="knopf klein still" href="#/lieblinge">Lieblingsliste</a><a class="knopf klein still" href="#/tagebuch">Tagebuch</a></div>
    ${fehlen.length ? `<p class="klein leise">Werte fehlen – Etikett scannen: ${esc(fehlen.map(l => l.name).join(', '))}</p>` : ''}`;
  const ort = orteAn() ? `<div class="segment nico-ort" role="group" aria-label="Wo bist du heute?">${['unterkunft', 'zuhause'].map(o => `<button type="button" data-a="ort-heute" data-v="${o}" aria-pressed="${ortAm(tag) === o}">${ORT_NAME[o]}</button>`).join('')}</div>` : '';
  const arzt = !ne.arzt_ok ? `<section class="karte heute-gestern" aria-label="Hinweis"><p class="klein" style="margin:0">Wenn du merkst, dass du abnimmst oder oft schlapp bist, sprich mit deinem Hausarzt.</p><div class="knopfreihe" style="margin:6px 0 0"><button class="klein" data-a="nico-arzt-ok">Verstanden</button></div></section>` : '';
  if (zp && p >= zp && spassAn() && ne.feier_datum !== tag) setTimeout(() => nicoFeier(tag), 300);
  // 2.38: Heute setzt die Teile in fester Reihenfolge: Ort, Dino-Meter, Bilanz | nächste Mahlzeit, Training | Aufwerten, Knöpfe, Neues, Hinweis
  if (o && o.teile) return { oben: `${ort}${meter}${ziel}`, unten: `${aufwertenHtml()}${tipp}${neuProbierenHtml()}${arzt}` };
  return `${ort}${meter}${ziel}${aufwertenHtml()}${tipp}${neuProbierenHtml()}${arzt}`;
}
// A1: KH und Fett immer sichtbar (auch ohne Spaß-Elemente): „KH 105 / 375 g · noch 270 g“
function makroText(n, ist, ziel) { const i = Math.round(Number(ist) || 0), z = Number(ziel) > 0 ? Math.round(Number(ziel)) : null;
  return `${n} ${zahlDE(i)}${z ? ` / ${zahlDE(z)} g${z > i ? ` <span class="leise">(noch ${zahlDE(z - i)})</span>` : ''}` : ' g'}`; }
function nicoGruss() { const st = new Date().getHours(); return nt(st < 11 ? 'gruss_morgen' : st >= 18 ? 'gruss_abend' : 'gruss'); }

/* ---------- Kleine Feier beim Protein-Ziel: höchstens einmal am Tag, ohne Bewegung bei „Bewegung reduzieren“ ---------- */
function nicoFeier(tag) {
  if (nicoEinst().feier_datum === tag) return; aendere(null, d => { d.einstellungen.nico.feier_datum = tag; }, { neuZeichnen: false });
  const ruhig = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ov = document.createElement('div'); ov.className = 'dino-feier' + (ruhig ? ' ruhig' : ''); ov.setAttribute('role', 'status');
  ov.innerHTML = `${DINO_SVG('df-dino')}<p>${esc(nt('feier'))}</p>${ruhig ? '' : Array.from({ length: 24 }, (_, i) => `<i style="left:${(i * 37) % 100}%;animation-delay:${(i % 6) * 0.12}s;background:${['#D39A3A', '#E3402B', '#3E9B4F', '#EBC06A'][i % 4]}"></i>`).join('')}`;
  document.body.appendChild(ov); ov.addEventListener('click', () => ov.remove()); setTimeout(() => ov.remove(), ruhig ? 2500 : 3200);
}

/* ---------- B Lieblingsliste „Das esse ich“ ---------- */
let lbKat = 'fertig', lbSuche = '';
function lbKandidaten(kat) {
  const def = NICO_KAT.find(k => k[0] === kat); if (!def) return [];
  const [, , re, pk] = def; const da = new Set(lieblinge().map(l => l.art + ':' + l.ref));
  const prod = arr(K.produkte).filter(p => (pk.includes(p.kategorie) || re.test(`${p.name} ${p.variante || ''}`)) && nicoKatVon(`${p.name} ${p.variante || ''}`, p.kategorie) === kat).map(p => ({ art: 'marke', ref: p.id, name: markeName(p) }));
  const eig = arr(D.lebensmittel).filter(l => re.test(`${l.name} ${l.marke || ''}`)).map(l => ({ art: 'eigen', ref: l.id, name: [l.marke, l.name].filter(Boolean).join(' ') }));
  const zut = K.zutaten.filter(z => Object.keys(z.bls || {}).length && re.test(z.name) && nicoKatVon(z.name) === kat).sort((a, b) => a.name.length - b.name.length).slice(0, 14).map(z => ({ art: 'zutat', ref: z.id, name: z.name }));
  return [...prod, ...eig, ...zut].sort((a, b) => a.name.length - b.name.length).map(x => Object.assign(x, { drauf: da.has(x.art + ':' + x.ref) }));   // A6: Einfaches (kurze Namen) zuerst
}
function lbSuchTreffer(q) {
  const n = q.trim().toLowerCase(); if (n.length < 2) return []; const da = new Set(lieblinge().map(l => l.art + ':' + l.ref));
  const worte = n.split(/\s+/).filter(Boolean); const t = s => { const x = String(s).toLowerCase(); return worte.every(w => x.includes(w)); };   // jedes Wort muss vorkommen („wagner salami“)
  const alle = [...arr(K.produkte).filter(p => t(markeName(p)) || p.gtin === n).map(p => ({ art: 'marke', ref: p.id, name: markeName(p), such: [p.name, markeName(p)] })),
    ...arr(D.lebensmittel).filter(l => t(`${l.marke || ''} ${l.name}`) || l.gtin === n).map(l => ({ art: 'eigen', ref: l.id, name: [l.marke, l.name].filter(Boolean).join(' '), such: [l.name, `${l.marke || ''} ${l.name}`] })),
    ...K.zutaten.filter(z => Object.keys(z.bls || {}).length && (t(z.name) || arr(z.aliases).some(t))).map(z => ({ art: 'zutat', ref: z.id, name: z.name, such: [z.name, ...arr(z.aliases)] }))];
  // A6: Rangfolge exakt → beginnt mit → ganzes Wort → Teilwort; bei Gleichstand kürzerer Name zuerst (einheitlich für alle Arten)
  return alle.map(x => Object.assign(x, { rang: Math.min(...x.such.map(s => lbSuchRang(s, n))) })).sort((a, b) => a.rang - b.rang || a.name.length - b.name.length).slice(0, 18)
    .map(x => Object.assign(x, { drauf: da.has(x.art + ':' + x.ref) }));
}
// 2.44.1: eigener Name – hieß früher `suchRang` und überschrieb damit die gleichnamige Rezept-Rangfunktion aus rezepte.js
function lbSuchRang(s, n) { const w = String(s || '').toLowerCase().trim(); if (!w) return 9; if (w === n) return 0; if (w.startsWith(n)) return 1;
  if (new RegExp(`(^|[^a-zäöüß])${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^a-zäöüß])`).test(w)) return 2; return w.includes(n) ? 3 : 9; }
function vLieblinge() {
  const l = lieblinge(); const chip = x => `<button class="filterchip" data-a="lb-toggle" data-v="${esc(x.art + ':' + x.ref)}" data-n="${esc(x.name)}" aria-pressed="${x.drauf}">${x.drauf ? '✓ ' : '+ '}${esc(x.name)}</button>`;
  return `<p class="klein"><a class="knopf still klein" href="#/heute">${ico('zurueck', 'klein')} Heute</a></p><h1>Das esse ich</h1>
  <p class="leise">Tipp an, was du gern isst. Vorschläge, „Woche füllen“ und „Deine Gerichte“ nehmen dann nur Sachen von dieser Liste (dazu freiwilliges „Aufwerten“). Deine Liste bleibt nur auf diesem Gerät.</p>
  <div class="karte"><h2 style="margin-top:0">Deine Liste (${l.length})</h2>${l.length ? `<ul class="eintraege">${l.map(x => { const pors = lieblingPortionen(x); return `<li><span><b>${esc(kurzName(x))}</b><br><span class="leise klein">${esc(x.name)}</span>
      <br><label class="feld klein" style="display:inline-flex;gap:6px;align-items:center">Mein Name <input data-lb-kurz="${esc(x.id)}" type="text" value="${esc(x.kurz || '')}" placeholder="${esc(kurzName(Object.assign({}, x, { kurz: '' })))}" maxlength="30" style="width:11em"></label>
      <br><span class="leise klein">${esc(NICO_KAT_NAME[x.kat] || '')} · ${esc(pors.map(p => p.name).join(' / '))}${werteFehlen(x) ? ' · <b>Werte fehlen – Etikett scannen</b>' : ''}${lbBraucht(x).length ? ' · braucht ' + esc(lbBraucht(x).map(g => g.map(y => GERAETE[y] || y).join(' oder ')).join(', ')) : ''}${lbKuehl(x) ? ' · Kühlschrank' : ''}${lbKalt(x) ? ' · kalt' : ''}</span>
      ${pors.some(p => p.standard) || x.art === 'zutat' ? `<br><label class="feld klein" style="display:inline-flex;gap:6px;align-items:center">Meine Portion <input data-lb-portion="${esc(x.id)}" type="text" inputmode="decimal" value="${esc(x.portion_g || '')}" placeholder="z. B. 150" style="width:5em"> ${x.einheit === 'ml' ? 'ml' : 'g'}</label>` : ''}</span>
      <span class="tz-aktion"><button class="klein still" data-a="lb-weg" data-v="${esc(x.id)}" aria-label="${esc(x.name)} von der Liste nehmen">✕</button></span></li>`; }).join('')}</ul>` : '<p class="leise">Noch leer.</p>'}</div>
  <div class="karte"><h2 style="margin-top:0">Antippen und hinzufügen</h2>
    <div class="filterleiste" role="group" aria-label="Kategorie">${NICO_KAT.map(([k, n]) => `<button class="filterchip" data-a="lb-kat" data-v="${k}" aria-pressed="${lbKat === k}">${esc(n)}</button>`).join('')}</div>
    <div class="chips-wrap lb-chips">${lbKandidaten(lbKat).map(chip).join('') || '<p class="leise">Hier gibt es noch nichts – such unten oder scanne den Barcode.</p>'}</div>
    <label class="such-feld" style="margin-top:12px"><span class="sr-only">Suchen</span>${ico('suche', 'klein')}<input id="lb-suche" type="search" value="${esc(lbSuche)}" placeholder="Suchen: Produkt, Marke, Lebensmittel" autocomplete="off"></label>
    <div id="lb-treffer" class="chips-wrap lb-chips">${lbSuchTreffer(lbSuche).map(chip).join('')}</div>
    <div class="knopfreihe"><button class="klein" data-a="scan-start">📷 Barcode scannen</button></div>
    <p class="leise klein">Gescannte Produkte erscheinen danach hier in der Suche und in ihrer Kategorie. Fehlt etwas ganz, schreib es auf – es wird nachrecherchiert.</p></div>`;
}
vLieblinge.danach = () => { const s = document.getElementById('lb-suche'); if (!s) return; s.addEventListener('input', () => { lbSuche = s.value; const t = document.getElementById('lb-treffer'); if (t) t.innerHTML = lbSuchTreffer(lbSuche).map(x => `<button class="filterchip" data-a="lb-toggle" data-v="${esc(x.art + ':' + x.ref)}" data-n="${esc(x.name)}" aria-pressed="${x.drauf}">${x.drauf ? '✓ ' : '+ '}${esc(x.name)}</button>`).join(''); }); };
function lieblingNeu(art, ref, name) { const p = art === 'marke' ? PRODUKT(ref) : null; const kat = nicoKatVon(name, p && p.kategorie); const einheit = (p && (p.packung_einheit === 'ml' || p.bezug === '100ml')) || (art === 'zutat' && Z[ref] && istFluessig(Z[ref])) ? 'ml' : 'g';
  return { id: 'lb-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), art, ref, name: name.slice(0, 80), kat, einheit, seit: heute() }; }   // Geräte/Kühlware werden aus dem Namen abgeleitet (nicht gespeichert), damit Regel-Verbesserungen auch für alte Einträge gelten

/* ---------- H1 „Deine Gerichte“ statt Kochbuch im Modus ---------- */
const istDeutsch = r => rezeptKuechen(r).some(k => k === 'deutsch' || k === 'bayerisch') || arr(r.meta.kategorien).includes('deutsch_einfach');
function rezeptAusListe(r) { const zs = new Set(lieblinge().map(l => l.art === 'zutat' ? l.ref : (l.art === 'marke' ? (PRODUKT(l.ref) || {}).zutat : (arr(D.lebensmittel).find(x => x.id === l.ref) || {}).zutat)).filter(Boolean));
  const noetig = r.zutaten.filter(z => z.zutat && z.bedarf !== 'optional' && z.bedarf !== 'grundvorrat'); return noetig.length > 0 && noetig.every(z => zs.has(z.zutat)); }
function vDeineGerichte() {
  const l = lieblinge().filter(x => !werteFehlen(x)); const auf = nicoVorlagen().filter(v => v.aufgewertet);
  const rz = K.rezepte.filter(r => istDeutsch(r) && rezeptAusListe(r) && !rezeptPruefung(r).hart.length && !(keineKalten() && arr(r.meta.kategorien).includes('kalt'))).slice(0, 12);
  return `<h1>Deine Gerichte</h1><p class="leise">Nur Sachen von deiner Liste – mit einem Tipp eingetragen.</p>
  <section class="nico-knoepfe gross">${(sk => sk ? `<button class="nk" data-a="nico-salat"><span class="nk-name">${esc(sk.name)}</span><span class="nk-was">${esc(sk.was)}</span></button>` : '')(salatKombi())}${l.filter(x => x.kat !== 'salat').map(x => lieblingPortionen(x).slice(0, 2).map((por, pi) => `<button class="nk" data-a="nico-buchen" data-v="${esc(x.id)}" data-p="${pi}"><span class="nk-name">${esc(kurzName(x))}</span><span class="nk-was">${esc(por.name)}</span></button>`).join('')).join('') || `<p class="leise">Noch keine Lieblinge. <a href="#/lieblinge">Lieblingsliste anlegen</a></p>`}</section>
  ${auf.length ? `<h2>Aufgewertet</h2><ul class="eintraege">${auf.map(v => { const w = vorlageWerte(v); return `<li><span><b>${esc(v.name)}</b><br><span class="leise klein">${zahlDE(w.kcal)} kcal · ${zahlDE(w.protein)} g Protein</span></span><span class="tz-aktion"><button class="klein" data-a="nico-vorlage-buchen" data-v="${esc(v.id)}">Eintragen</button></span></li>`; }).join('')}</ul>` : ''}
  ${rz.length ? `<h2>Selbst kochen – deutsch & einfach</h2><p class="leise klein">Nur Rezepte, deren Zutaten alle auf deiner Liste stehen.</p><ul class="eintraege">${rz.map(r => `<li><span><a href="#/rezept/${esc(r.id)}"><b>${esc(r.titel)}</b></a><br><span class="leise klein">${zahlDE(r.naehrwerte.pro_portion.kcal)} kcal · ${zahlDE(r.naehrwerte.pro_portion.protein)} g Protein je Portion</span></span></li>`).join('')}</ul>` : ''}
  <p class="klein" style="margin-top:24px"><a class="leise" href="#/entdecken/alle">Ganzes Kochbuch anzeigen</a></p>`;
}

/* ---------- Einstellungen: Modus, Spaß-Schalter, Orte ---------- */
function nicoEinstellungenHtml() {
  const ne = nicoEinst(), o = orteEinst(), u = o.unterkunft || {}; const WT = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
  const UGER = ['heissluftfritteuse', 'wasserkocher', 'mikrowelle', 'kochfeld', 'backofen', 'topf', 'pfanne', 'reiskocher'];
  return `<div class="karte"><h2 style="margin-top:0">Nico-Modus</h2>
    <label><input type="checkbox" data-a="nico-schalter" ${ne.an ? 'checked' : ''}> <b>Nico-Modus</b> – ich esse sehr wählerisch und will es einfach</label>
    <p class="leise klein">Dann: Vorschläge und „Woche füllen“ nur aus deiner Lieblingsliste, große Ein-Tipp-Knöpfe auf „Heute“, keine Bewertungen, Kochbuch ersetzt durch „Deine Gerichte“. Abschalten jederzeit – deine Daten bleiben.</p>
    ${ne.an ? `<p><a class="knopf klein" href="#/lieblinge">Lieblingsliste bearbeiten (${lieblinge().length})</a></p>
    <label><input type="checkbox" data-a="nico-spass" ${ne.spass !== false ? 'checked' : ''}> Spaß-Elemente (Dino-Nugget-Logo, Dino-Nugget-Meter, kleine Feier)</label><br>
    <label><input type="checkbox" data-a="nico-bairisch" ${ne.bairisch !== false ? 'checked' : ''}> Texte auf Bairisch</label><br>
    <label><input type="checkbox" data-a="nico-kalt" ${ne.keine_kalten ? 'checked' : ''}> Keine kalten Gerichte – „Woche füllen“ plant mittags und abends nur Warmes (Salat, Brot, Joghurt &amp; Co. höchstens als Snack)</label>` : ''}</div>
  <div class="karte"><h2 style="margin-top:0">Orte: Unterkunft und Zuhause</h2>
    <label><input type="checkbox" data-a="orte-schalter" ${o.an ? 'checked' : ''}> Ich bin oft woanders (z. B. Unterkunft, WG, Montage) und habe dort nur wenige Geräte</label>
    ${o.an ? `<form id="orte-form"><p class="klein" style="margin:10px 0 4px"><b>Geräte in der Unterkunft</b></p><div class="wahl">${UGER.map(g => `<label><input type="checkbox" name="ug" value="${g}" ${arr(u.geraete).includes(g) ? 'checked' : ''}><span>${esc(GERAETE[g] || g)}</span></label>`).join('')}
      <label><input type="checkbox" name="kuehl" ${u.kuehlschrank !== false ? 'checked' : ''}><span>Kühlschrank</span></label></div>
      <p class="klein" style="margin:10px 0 4px"><b>Wo bist du an welchem Tag?</b></p><div class="zeile">${[1, 2, 3, 4, 5, 6, 0].map(i => `<label class="feld"><span>${WT[i]}</span><select name="t${i}">${['unterkunft', 'zuhause'].map(x => `<option value="${x}" ${ortAmWochentag(i) === x ? 'selected' : ''}>${ORT_NAME[x]}</option>`).join('')}</select></label>`).join('')}</div>
      <p class="leise klein">Zuhause gelten deine normalen Geräte (Profil › Küche). „Woche füllen“ nimmt je Tag die Geräte des Orts; ohne Kühlschrank keine Kühlware. Auf „Heute“ kannst du den Ort für heute umschalten.</p>
      <button type="submit">Orte speichern</button></form>` : ''}</div>`;
}
function ortAmWochentag(i) { const m = orteEinst().tage || {}; return m[i] || (i >= 1 && i <= 5 ? 'unterkunft' : 'zuhause'); }

/* ---------- Ereignisse ---------- */
document.addEventListener('click', ev => { const b = ev.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a, v = b.dataset.v;
  if (a === 'nico-buchen') nicoBuchen(v, Number(b.dataset.p) || 0);
  else if (a === 'nico-salat') { const sk = salatKombi(); if (!sk) return; const pp = sk.eintraege.reduce((s, e) => s + (Number(e.naehr && e.naehr.protein) || 0), 0); const dn = inNuggets(pp);
    aendere(`${nt('eingetragen')}: ${sk.name}${spassAn() && dn ? ` · + ${zahlDE(dn, 1)} ${dinoEinheit()} Protein` : ''}`, d => { sk.eintraege.forEach(e0 => { const e = JSON.parse(JSON.stringify(e0)); e.id = uid('mz'); e.datum = heute(); e.zeit = new Date().toTimeString().slice(0, 5); e.mahlzeit = neuerEintragSlot(); e.nico = 'salat'; d.tagebuch.push(e); }); });
    nicoAufwertenZeigen({ name: 'Salat' }); }
  else if (a === 'nico-vorlage-buchen') { const m = nicoVorlagen().find(x => x.id === v); if (!m) return; aendere(`${nt('eingetragen')}: ${m.name}`, d => { m.eintraege.forEach(e0 => { const e = JSON.parse(JSON.stringify(e0)); e.id = uid('mz'); e.datum = heute(); e.zeit = new Date().toTimeString().slice(0, 5); e.mahlzeit = neuerEintragSlot(); d.tagebuch.push(e); }); }); }
  else if (a === 'nico-aufwerten') { const x = nicoAufwerten && nicoAufwerten.liste[Number(v)]; if (!x) return; const e = x.mk(x.g); if (!e) return; e.datum = heute(); nicoAufwerten = null; const dn = inNuggets(Number(e.naehr && e.naehr.protein) || 0); aendere(`+ ${x.text}${spassAn() && dn ? ` · + ${zahlDE(dn, 1)} ${dinoEinheit()} Protein` : ''}`, d => { d.tagebuch.push(e); }); }
  else if (a === 'nico-aufwerten-zu') { nicoAufwerten = null; route(); }
  else if (a === 'dino-rechnung') aendere(null, d => { d.einstellungen.nico.rechnung_offen = !d.einstellungen.nico.rechnung_offen; });
  else if (a === 'nico-ergaenzen') { nicoErgaenzenOffen = !nicoErgaenzenOffen; route(); }
  else if (a === 'dino-gewicht-neu') aendere(null, d => { d.einstellungen.nico.gewicht_neu = true; });
  else if (a === 'nico-arzt-ok') aendere(null, d => { d.einstellungen.nico.arzt_ok = heute(); });
  else if (a === 'ort-heute') aendere(`Heute: ${ORT_NAME[v]}`, d => { d.einstellungen.orte.heute = { datum: heute(), ort: v }; });
  else if (a === 'lb-kat') { lbKat = v; route(); }
  else if (a === 'lb-toggle') { const [art, ref] = v.split(/:(.+)/); const da = lieblinge().find(l => l.art === art && l.ref === ref);
    aendere(da ? `${b.dataset.n} von der Liste genommen` : `${b.dataset.n} auf die Liste`, d => { d.einstellungen.lieblinge = arr(d.einstellungen.lieblinge); if (da) d.einstellungen.lieblinge = d.einstellungen.lieblinge.filter(l => l.id !== da.id); else d.einstellungen.lieblinge.push(lieblingNeu(art, ref, b.dataset.n)); }); }
  else if (a === 'lb-weg') { const x = lieblinge().find(l => l.id === v); aendere(`${x ? x.name : 'Eintrag'} von der Liste genommen`, d => { d.einstellungen.lieblinge = arr(d.einstellungen.lieblinge).filter(l => l.id !== v); }); }
  else if (a === 'nico-neu-ja' || a === 'nico-neu-nein') { const k = neuProbierenKandidat(); const [art, ref] = v.split(/:(.+)/); const name = k && k.ref === ref ? k.name : ref;
    aendere(a === 'nico-neu-ja' ? `${name} auf die Liste` : 'Kommt nicht wieder', d => { const n = d.einstellungen.nico; n.probieren = { woche: isoWoche(heute()), erledigt: true };
      if (a === 'nico-neu-nein') n.abgelehnt = [...arr(n.abgelehnt), v]; else { d.einstellungen.lieblinge = arr(d.einstellungen.lieblinge); d.einstellungen.lieblinge.push(lieblingNeu(art, ref, name)); } }); }
});
document.addEventListener('change', ev => { const b = ev.target; const a = b.dataset && b.dataset.a;
  if (a === 'nico-schalter') { const spassVorher = nicoAn() && spassAn();
    aendere(b.checked ? 'Nico-Modus an' : 'Nico-Modus aus – alles wie vorher', d => { d.einstellungen.nico = Object.assign({ bairisch: true, spass: true }, d.einstellungen.nico || {}, { an: b.checked }); if (b.checked && !d.einstellungen.nico.seit) d.einstellungen.nico.seit = heute(); });
    // F1: Auftritt nach dem Neuzeichnen (Logo im Kopf steht dann schon an seinem Platz)
    if (b.checked ? spassAn() : spassVorher) setTimeout(() => dinoAuftritt(b.checked), 60); }
  else if (a === 'nico-spass') aendere(null, d => { d.einstellungen.nico.spass = b.checked; });
  else if (a === 'nico-bairisch') aendere(null, d => { d.einstellungen.nico.bairisch = b.checked; });
  else if (a === 'nico-kalt') aendere(b.checked ? 'Keine kalten Gerichte: mittags und abends nur Warmes' : 'Kalte Gerichte wieder erlaubt', d => { d.einstellungen.nico.keine_kalten = b.checked; });
  else if (a === 'orte-schalter') aendere(b.checked ? 'Orte an' : 'Orte aus', d => { d.einstellungen.orte = Object.assign({ unterkunft: { geraete: [], kuehlschrank: true } }, d.einstellungen.orte || {}, { an: b.checked }); });
  else if (b.dataset && b.dataset.lbKurz) { const v = String(b.value || '').trim().slice(0, 30); aendere(v ? `Name: ${v}` : 'Name zurückgesetzt', d => { const l = arr(d.einstellungen.lieblinge).find(x => x.id === b.dataset.lbKurz); if (l) { if (v) l.kurz = v; else delete l.kurz; } }, { neuZeichnen: false }); }
  else if (b.dataset && b.dataset.lbPortion) { const g = dezimal(b.value); if (!(g > 0)) return; aendere(null, d => { const l = arr(d.einstellungen.lieblinge).find(x => x.id === b.dataset.lbPortion); if (l) l.portion_g = g; }, { neuZeichnen: false }); }
});
document.addEventListener('submit', ev => { const f = ev.target; if (f.id !== 'dino-gewicht') return; ev.preventDefault(); const g = dezimal(f.g.value);
  if (!(g >= 3 && g <= 150)) { toast('Bitte das Gewicht eines Nuggets in Gramm eintragen (z. B. 22)'); return; }
  const dp = dinoProdukt(); aendere(`1 Nugget = ${zahlDE(g, 1)} g gespeichert`, d => { d.einstellungen.nico.nugget_g = g; d.einstellungen.nico.nugget_lb = dp ? dp.l.id : null; delete d.einstellungen.nico.gewicht_neu; }); });
document.addEventListener('submit', ev => { const f = ev.target; if (f.id !== 'orte-form') return; ev.preventDefault();
  const tage = {}; [0, 1, 2, 3, 4, 5, 6].forEach(i => { tage[i] = f['t' + i].value; });
  aendere('Orte gespeichert', d => { d.einstellungen.orte = Object.assign({}, d.einstellungen.orte, { an: true, unterkunft: { geraete: [...f.querySelectorAll('input[name=ug]:checked')].map(x => x.value), kuehlschrank: f.kuehl.checked }, tage }); }); });
