/*
 * auswaerts.js – Schätzwerte für Essen auswärts (Fast Food, Imbiss, Bäckerei)
 *
 * Zweck: Schnelle Auswahl im Tagebuch („Essen auswärts“), wenn kein Etikett
 * vorliegt. Alle Werte sind SCHÄTZWERTE – Rezept, Belag, Soße und Größe
 * schwanken je nach Laden stark. Nährwerte je 100 g; die App rechnet über die
 * gewählte Portion (g) hoch.
 *
 * Stand: 2026-12-03 (alle Seiten an diesem Tag abgerufen)
 *
 * Quellen allgemein:
 *  - Nährwerte je 100 g bevorzugt aus dem Bundeslebensmittelschlüssel:
 *    Max Rubner-Institut (2025): BLS 4.0, CC BY 4.0, DOI 10.25826/Data20251217-134202-0
 *    (in der App: data/bls-4.0.json; Feld „bls“ = BLS-Code).
 *  - Herstellerangaben nur, wo die Seite wirklich abgerufen wurde:
 *    McDonald's Deutschland, Produktseiten unter https://www.mcdonalds.com/de/de-de/product/…
 *    (Tabelle „Nährwerte“, je 100 g und je Portion inkl. Portionsgröße in g).
 *  - Portionsgrößen: McDonald's-Produktseiten (Burger, Pommes), Fachartikel/Ratgeber
 *    (Blick, droptime), sonst fddb.info-Einträge. fddb ist eine Nutzer-Datenbank –
 *    das ist ein Anhaltspunkt, kein amtlicher Beleg; so ist es im Feld „quelle“ vermerkt.
 *  - Wo keine Quelle gefunden wurde: „Annahme: …“ mit kurzer Begründung.
 *  - Fehlende Nährwerte = null (nie 0 geraten).
 *  - schwein: true = Gericht enthält üblicherweise Schweinefleisch.
 */
const AUSWAERTS = [
  // ---------- Döner / Falafel ----------
  {
    id: 'aw-doener',
    name: 'Döner im Brot (Kalb/Rind)',
    aliases: ['Döner', 'Doener', 'Döner Kebab', 'Kebab', 'Döner Kebap', 'Dönerkebab'],
    bls: 'Y921062',
    quelle_werte: 'BLS 4.0 Y921062 „Döner Kebab, Fladenbrot gefüllt mit Grillfleisch (Kalb/Rind), Rohkost und Sauce“',
    je100: { kcal: 177, protein: 11.2, kh: 20, fett: 5.3, ballaststoffe: 1.7, zucker: 1.18, salz: 0.632 },
    portionen: [
      { name: '1 Döner (ca. 350 g)', g: 350, quelle: 'Blick „Wie dick macht Döner Kebab?“: Döner Kebab 350 g Take-away, https://www.blick.ch/life/gesundheit/ernaehrung/fit-mit-blick-figur-fallen-wie-dick-macht-doener-kebab-id4369903.html; ebenso fddb „kleine Portion 350 g“, https://fddb.info/db/de/lebensmittel/imbiss_doener_kebap/index.html' },
      { name: '1 Döner, gut gefüllt (ca. 420 g)', g: 420, quelle: 'fddb-Nutzereintrag „Imbiss, Döner Kebap“: Portion 419 g, https://fddb.info/db/de/lebensmittel/imbiss_doener_kebap/index.html' },
      { name: '1 großer Döner (ca. 600 g)', g: 600, quelle: 'fddb-Nutzereintrag „Imbiss, Döner Kebap“: große Portion 600 g, https://fddb.info/db/de/lebensmittel/imbiss_doener_kebap/index.html' }
    ],
    hinweis: 'Schätzwert – Zutaten und Größe schwanken stark. Viel Soße (Knoblauch/Kräuter) erhöht Fett und kcal deutlich.'
  },
  {
    id: 'aw-doener-haehnchen',
    name: 'Hähnchen-Döner im Brot',
    aliases: ['Chicken Döner', 'Hähnchendöner', 'Geflügeldöner', 'Döner Hähnchen', 'Haehnchen Doener'],
    bls: 'Y921162',
    quelle_werte: 'BLS 4.0 Y921162 „Döner Kebab, Fladenbrot gefüllt mit Grillfleisch (Geflügel), Rohkost und Sauce“',
    je100: { kcal: 199, protein: 13.1, kh: 18, fett: 7.9, ballaststoffe: 1.6, zucker: 1.1, salz: 1.58 },
    portionen: [
      { name: '1 Döner (ca. 350 g)', g: 350, quelle: 'Blick: Döner Kebab 350 g Take-away (nicht nach Fleischart getrennt), https://www.blick.ch/life/gesundheit/ernaehrung/fit-mit-blick-figur-fallen-wie-dick-macht-doener-kebab-id4369903.html' },
      { name: '1 großer Döner (ca. 600 g)', g: 600, quelle: 'fddb-Nutzereintrag „Imbiss, Döner Kebap“: große Portion 600 g (nicht nach Fleischart getrennt), https://fddb.info/db/de/lebensmittel/imbiss_doener_kebap/index.html' }
    ],
    hinweis: 'Schätzwert – Zutaten und Größe schwanken stark.'
  },
  {
    id: 'aw-falafel',
    name: 'Falafel im Fladenbrot / Falafel-Dürüm',
    aliases: ['Falafel', 'Falafel Dürüm', 'Falafel Durum', 'Dürüm Falafel', 'Falafel-Sandwich', 'Falafel Wrap'],
    bls: 'Y9A1060',
    quelle_werte: 'BLS 4.0 Y9A1060 „Falafel frittiert, in Fladenbrot, vegetarisch gefüllt“ (für Dürüm/Wrap nur angenähert)',
    je100: { kcal: 156, protein: 5.4, kh: 14, fett: 7.8, ballaststoffe: 2.8, zucker: 1.8, salz: 0.782 },
    portionen: [
      { name: '1 Falafel im Brot (ca. 350 g)', g: 350, quelle: 'Annahme: gleiche Größe wie ein Döner im Brot (350 g laut Blick); für Falafel im Brot keine eigene Quelle gefunden' },
      { name: '1 Falafel-Dürüm (ca. 500 g)', g: 500, quelle: 'fddb-Nutzereintrag „Imbiss, Dürüm Falafel“: Stück 500 g, https://fddb.info/db/de/lebensmittel/imbiss_dueruem_falafel/index.html' }
    ],
    hinweis: 'Schätzwert – Zutaten und Größe schwanken stark. Vegetarisch.'
  },

  // ---------- Pizza ----------
  {
    id: 'aw-pizza-margherita',
    name: 'Pizza Margherita (Pizzeria)',
    aliases: ['Pizza', 'Margherita', 'Margarita', 'Pizza Käse', 'Pizza Tomate Mozzarella'],
    bls: 'X912033',
    quelle_werte: 'BLS 4.0 X912033 „Pizza Margherita (mit Tomatensauce, Mozzarella)“',
    je100: { kcal: 238, protein: 7.77, kh: 20, fett: 13.6, ballaststoffe: 1.9, zucker: 1.6, salz: 0.685 },
    portionen: [
      { name: '1 ganze Pizza, ca. 32 cm (ca. 450 g)', g: 450, quelle: 'droptime „Wie viele Kalorien hat eine Pizza“: Margherita 32 cm, ganze Pizza 400–500 g (Mitte gewählt), https://droptime.de/article/wie-viele-kalorien-hat-eine-pizza' },
      { name: '1 kleine Pizza, ca. 24 cm (ca. 320 g)', g: 320, quelle: 'fddb „Durchschnittswert Pizza Margherita“: Pizza 24er 320 g, https://fddb.info/db/de/lebensmittel/durchschnittswert_pizza_margherita/index.html' },
      { name: '1 Stück Pizza (ca. 150 g)', g: 150, quelle: 'droptime: „ein Stück von ca. 150–200 g“ (untere Grenze), https://droptime.de/article/wie-viele-kalorien-hat-eine-pizza' },
      { name: '1 Achtel einer ganzen Pizza (ca. 55 g)', g: 55, quelle: 'Rechnung: 450 g ganze Pizza (droptime, s. o.) geteilt durch 8' }
    ],
    hinweis: 'Schätzwert – Zutaten und Größe schwanken stark. Dicker Rand oder Extra-Käse = mehr kcal.'
  },
  {
    id: 'aw-pizza-salami',
    name: 'Pizza Salami (Pizzeria)',
    aliases: ['Salamipizza', 'Pizza Salame', 'Pizza Peperoni', 'Pizza Pepperoni'],
    bls: 'X914133',
    quelle_werte: 'BLS 4.0 X914133 „Pizza Salame (mit Tomatensauce, Mozzarella, Salami, Oliven, Peperoni)“',
    je100: { kcal: 251, protein: 9.6, kh: 16, fett: 16, ballaststoffe: 1.7, zucker: 1.4, salz: 1.02 },
    portionen: [
      { name: '1 ganze Pizza, ca. 32 cm (ca. 450 g)', g: 450, quelle: 'droptime: 32-cm-Pizza 400–500 g (für Margherita angegeben, hier übertragen), https://droptime.de/article/wie-viele-kalorien-hat-eine-pizza' },
      { name: '1 Stück Pizza (ca. 150 g)', g: 150, quelle: 'droptime: „ein Stück von ca. 150–200 g“, https://droptime.de/article/wie-viele-kalorien-hat-eine-pizza' },
      { name: '1 Achtel einer ganzen Pizza (ca. 55 g)', g: 55, quelle: 'Rechnung: 450 g ganze Pizza geteilt durch 8' }
    ],
    schwein: true,
    hinweis: 'Schätzwert – Zutaten und Größe schwanken stark. Salami ist meist aus Schweinefleisch (Rindersalami beim Laden erfragen).'
  },
  {
    id: 'aw-pizza-funghi',
    name: 'Pizza Funghi (Pizzeria)',
    aliases: ['Pizza Pilze', 'Pizza Champignons', 'Pizza al funghi', 'Funghi'],
    bls: 'X912133',
    quelle_werte: 'BLS 4.0 X912133 „Pizza al funghi (mit Tomatensauce, Champignons, Mozzarella)“',
    je100: { kcal: 202, protein: 7.29, kh: 17, fett: 11.2, ballaststoffe: 2, zucker: 1.3, salz: 0.59 },
    portionen: [
      { name: '1 ganze Pizza, ca. 32 cm (ca. 450 g)', g: 450, quelle: 'droptime: 32-cm-Pizza 400–500 g (für Margherita angegeben, hier übertragen), https://droptime.de/article/wie-viele-kalorien-hat-eine-pizza' },
      { name: '1 Stück Pizza (ca. 150 g)', g: 150, quelle: 'droptime: „ein Stück von ca. 150–200 g“, https://droptime.de/article/wie-viele-kalorien-hat-eine-pizza' },
      { name: '1 Achtel einer ganzen Pizza (ca. 55 g)', g: 55, quelle: 'Rechnung: 450 g ganze Pizza geteilt durch 8' }
    ],
    hinweis: 'Schätzwert – Zutaten und Größe schwanken stark. Vegetarisch.'
  },

  // ---------- Burger (allgemein, BLS) ----------
  {
    id: 'aw-hamburger',
    name: 'Hamburger (einfach)',
    aliases: ['Burger', 'Hamburger', 'kleiner Burger'],
    bls: 'Y911060',
    quelle_werte: 'BLS 4.0 Y911060 „Hamburger“',
    je100: { kcal: 190, protein: 10, kh: 19.7, fett: 7.31, ballaststoffe: 1.7, zucker: 3.74, salz: 1.26 },
    portionen: [
      { name: '1 Hamburger (ca. 106 g)', g: 106, quelle: 'McDonald\'s Deutschland, Hamburger: Portionsgröße 106 g, https://www.mcdonalds.com/de/de-de/product/hamburger-1-200016.html' }
    ],
    hinweis: 'Schätzwert – Zutaten und Größe schwanken stark. Für McDonald\'s gibt es eigene Einträge mit Herstellerwerten.'
  },
  {
    id: 'aw-cheeseburger',
    name: 'Cheeseburger',
    aliases: ['Cheeseburger', 'Käseburger', 'Burger mit Käse'],
    bls: 'Y911160',
    quelle_werte: 'BLS 4.0 Y911160 „Cheeseburger“',
    je100: { kcal: 202, protein: 10.6, kh: 18.1, fett: 9.1, ballaststoffe: 1.5, zucker: 3.9, salz: 1.5 },
    portionen: [
      { name: '1 Cheeseburger (ca. 121 g)', g: 121, quelle: 'McDonald\'s Deutschland, Cheeseburger: Portionsgröße 121 g, https://www.mcdonalds.com/de/de-de/product/cheeseburger-2010.html' }
    ],
    hinweis: 'Schätzwert – Zutaten und Größe schwanken stark.'
  },
  {
    id: 'aw-burger-gross',
    name: 'Großer Burger (doppelt, z. B. Big Mac/Whopper-Art)',
    aliases: ['großer Burger', 'Doppelburger', 'Doppeldecker', 'Double Burger', 'Whopper', 'Big Mac'],
    bls: 'Y911360',
    quelle_werte: 'BLS 4.0 Y911360 „Doppeldecker Burger“',
    je100: { kcal: 240, protein: 10.5, kh: 15.3, fett: 14.7, ballaststoffe: 1.4, zucker: 2.6, salz: 1 },
    portionen: [
      { name: '1 großer Burger (ca. 232 g)', g: 232, quelle: 'McDonald\'s Deutschland, Big Mac: Portionsgröße 232 g, https://www.mcdonalds.com/de/de-de/product/big-mac-2050.html' },
      { name: '1 sehr großer Burger, Restaurant (ca. 300 g)', g: 300, quelle: 'Annahme: Restaurant-/Smashburger mit 2 Patties, Brötchen, Käse und Soße liegen oft spürbar über dem Big Mac; keine Quelle gefunden' }
    ],
    hinweis: 'Schätzwert – Zutaten und Größe schwanken stark.'
  },

  // ---------- McDonald's (Herstellerangaben) ----------
  {
    id: 'aw-mcd-hamburger',
    name: 'McDonald\'s Hamburger',
    aliases: ['McDonalds Hamburger', 'Mc Donalds Hamburger', 'Mecces Hamburger'],
    bls: null,
    quelle_werte: 'Herstellerangabe McDonald\'s Deutschland, je 100 g, https://www.mcdonalds.com/de/de-de/product/hamburger-1-200016.html',
    je100: { kcal: 243, protein: 13, kh: 27, fett: 8.9, ballaststoffe: 2.1, zucker: 6.5, salz: 1 },
    portionen: [
      { name: '1 Hamburger (106 g)', g: 106, quelle: 'McDonald\'s Deutschland: Portionsgröße 106 g, https://www.mcdonalds.com/de/de-de/product/hamburger-1-200016.html' }
    ],
    hinweis: 'Herstellerwert; gilt nicht für veränderte Bestellungen.'
  },
  {
    id: 'aw-mcd-cheeseburger',
    name: 'McDonald\'s Cheeseburger',
    aliases: ['McDonalds Cheeseburger', 'Mc Donalds Cheeseburger', 'Mecces Cheeseburger'],
    bls: null,
    quelle_werte: 'Herstellerangabe McDonald\'s Deutschland, je 100 g, https://www.mcdonalds.com/de/de-de/product/cheeseburger-2010.html',
    je100: { kcal: 255, protein: 13, kh: 25, fett: 11, ballaststoffe: 1.8, zucker: 6.1, salz: 1.3 },
    portionen: [
      { name: '1 Cheeseburger (121 g)', g: 121, quelle: 'McDonald\'s Deutschland: Portionsgröße 121 g, https://www.mcdonalds.com/de/de-de/product/cheeseburger-2010.html' }
    ],
    hinweis: 'Herstellerwert; gilt nicht für veränderte Bestellungen.'
  },
  {
    id: 'aw-mcd-bigmac',
    name: 'McDonald\'s Big Mac',
    aliases: ['Big Mac', 'BigMac', 'McDonalds Big Mac'],
    bls: null,
    quelle_werte: 'Herstellerangabe McDonald\'s Deutschland, je 100 g, https://www.mcdonalds.com/de/de-de/product/big-mac-2050.html',
    je100: { kcal: 235, protein: 12, kh: 18, fett: 12, ballaststoffe: 1.7, zucker: 3.7, salz: 0.99 },
    portionen: [
      { name: '1 Big Mac (232 g)', g: 232, quelle: 'McDonald\'s Deutschland: Portionsgröße 232 g, https://www.mcdonalds.com/de/de-de/product/big-mac-2050.html' }
    ],
    hinweis: 'Herstellerwert; gilt nicht für veränderte Bestellungen.'
  },
  {
    id: 'aw-mcd-pommes',
    name: 'McDonald\'s Pommes Frites',
    aliases: ['McDonalds Pommes', 'Mc Donalds Pommes', 'Mecces Pommes', 'McPommes'],
    bls: null,
    quelle_werte: 'Herstellerangabe McDonald\'s Deutschland, je 100 g (Pommes klein/mittel/groß; Eiweiß bei „klein“ 3,5 g, sonst 3,4 g; Zucker bei „groß“ 0,3 g, sonst 0,4 g), https://www.mcdonalds.com/de/de-de/product/pommes-frites-mittel-3010.html',
    je100: { kcal: 289, protein: 3.4, kh: 36, fett: 14, ballaststoffe: 3.5, zucker: 0.4, salz: 0.47 },
    portionen: [
      { name: 'Pommes klein (80 g)', g: 80, quelle: 'McDonald\'s Deutschland: Portionsgröße 80 g, https://www.mcdonalds.com/de/de-de/product/pommes-frites-klein-3000.html' },
      { name: 'Pommes mittel (114 g)', g: 114, quelle: 'McDonald\'s Deutschland: Portionsgröße 114 g, https://www.mcdonalds.com/de/de-de/product/pommes-frites-mittel-3010.html' },
      { name: 'Pommes groß (160 g)', g: 160, quelle: 'McDonald\'s Deutschland: Portionsgröße 160 g, https://www.mcdonalds.com/de/de-de/product/pommes-frites-gross-3020.html' }
    ],
    hinweis: 'Herstellerwert, ohne Ketchup/Mayo.'
  },

  // ---------- Pommes (allgemein) ----------
  {
    id: 'aw-pommes',
    name: 'Pommes frites (Imbiss)',
    aliases: ['Pommes', 'Fritten', 'Pommes frites', 'Fries', 'Fritten Imbiss'],
    bls: 'X654042',
    quelle_werte: 'BLS 4.0 X654042 „Pommes frites“ (ohne Soße; mit Ketchup: Y910030, mit Mayonnaise: Y910060)',
    je100: { kcal: 239, protein: 3.37, kh: 31.1, fett: 10.7, ballaststoffe: 2.46, zucker: 1.56, salz: 0.957 },
    portionen: [
      { name: 'Pommes klein (ca. 80 g)', g: 80, quelle: 'Größe wie McDonald\'s „klein“ 80 g, https://www.mcdonalds.com/de/de-de/product/pommes-frites-klein-3000.html' },
      { name: 'Pommes mittel (ca. 114 g)', g: 114, quelle: 'Größe wie McDonald\'s „mittel“ 114 g, https://www.mcdonalds.com/de/de-de/product/pommes-frites-mittel-3010.html' },
      { name: 'Pommes groß (ca. 160 g)', g: 160, quelle: 'Größe wie McDonald\'s „groß“ 160 g, https://www.mcdonalds.com/de/de-de/product/pommes-frites-gross-3020.html' },
      { name: 'Schale Pommes vom Imbiss (ca. 200 g)', g: 200, quelle: 'Annahme: Imbiss-Schalen fallen meist größer aus als Fast-Food-Tüten; keine Quelle gefunden' }
    ],
    hinweis: 'Schätzwert – Zutaten und Größe schwanken stark. Mayo (ca. 15–20 g je Portion) extra eintragen.'
  },

  // ---------- Currywurst ----------
  {
    id: 'aw-currywurst',
    name: 'Currywurst (ohne Pommes)',
    aliases: ['Currywurst', 'Curry-Wurst', 'Currywurst mit Soße', 'Currywurst pur'],
    bls: 'Y943032',
    quelle_werte: 'BLS 4.0 Y943032 „Currywurst mit Curryketchup“',
    je100: { kcal: 202, protein: 8.77, kh: 8.16, fett: 14.7, ballaststoffe: 0.71, zucker: 8, salz: 2.05 },
    portionen: [
      { name: '1 Currywurst mit Soße (ca. 170 g)', g: 170, quelle: 'fddb „Durchschnittswert Currywurst“: Portion 170 g (150 g Bratwurst + Curry + Ketchup), https://fddb.info/db/de/lebensmittel/durchschnittswert_currywurst/index.html' },
      { name: '1 Currywurst mit viel Soße (ca. 220 g)', g: 220, quelle: 'Annahme: Imbiss-Portionen haben oft deutlich mehr Soße als die 20 g im fddb-Rezept; keine Quelle gefunden' }
    ],
    schwein: true,
    hinweis: 'Schätzwert – Zutaten und Größe schwanken stark. Die Soße enthält viel Zucker.'
  },
  {
    id: 'aw-currywurst-broetchen',
    name: 'Currywurst mit Brötchen',
    aliases: ['Currywurst Brötchen', 'Currywurst mit Semmel'],
    bls: 'Y943062',
    quelle_werte: 'BLS 4.0 Y943062 „Currywurst mit Curryketchup und Brötchen“',
    je100: { kcal: 222, protein: 9.11, kh: 20, fett: 11.4, ballaststoffe: 1.45, zucker: 6.74, salz: 1.99 },
    portionen: [
      { name: '1 Currywurst + 1 Brötchen (ca. 220 g)', g: 220, quelle: 'Annahme: 170 g Currywurst (fddb-Portion) + ca. 50 g Brötchen; Brötchengewicht nicht belegt' }
    ],
    schwein: true,
    hinweis: 'Schätzwert – Zutaten und Größe schwanken stark.'
  },
  {
    id: 'aw-currywurst-pommes',
    name: 'Currywurst mit Pommes',
    aliases: ['Currywurst Pommes', 'Currywurst mit Fritten', 'Currypommes'],
    bls: 'Y944062',
    quelle_werte: 'BLS 4.0 Y944062 „Currywurst mit Pommes frites“',
    je100: { kcal: 217, protein: 6.58, kh: 17.4, fett: 13, ballaststoffe: 1.42, zucker: 5.39, salz: 1.61 },
    portionen: [
      { name: '1 Portion (ca. 290 g)', g: 290, quelle: 'Annahme (Rechnung): 170 g Currywurst (fddb-Portion) + ca. 120 g Pommes (≈ McDonald\'s mittel 114 g); als Teller so nicht belegt' },
      { name: '1 große Portion (ca. 400 g)', g: 400, quelle: 'Annahme: Imbiss-Teller mit ca. 200 g Pommes und viel Soße; keine Quelle gefunden' }
    ],
    schwein: true,
    hinweis: 'Schätzwert – Zutaten und Größe schwanken stark. Mayo extra eintragen.'
  },

  // ---------- Metzgerei / Bäckerei ----------
  {
    id: 'aw-leberkaessemmel',
    name: 'Leberkässemmel',
    aliases: ['Leberkäsesemmel', 'Leberkäsbrötchen', 'Leberkäsebrötchen', 'Fleischkäsebrötchen', 'Fleischkäsweckle', 'LKS', 'Leberkas Semmel'],
    bls: 'X041910',
    quelle_werte: 'BLS 4.0 X041910 „Brötchen mit Fleischkäse“',
    je100: { kcal: 282, protein: 13.8, kh: 18.4, fett: 16.6, ballaststoffe: 1.2, zucker: 1.47, salz: 2.12 },
    portionen: [
      { name: '1 Leberkässemmel (ca. 200 g)', g: 200, quelle: 'fddb „Durchschnittswert Leberkässemmel“: Semmel 200 g, https://fddb.info/db/de/lebensmittel/durchschnittswert_leberkaessemmel/index.html' },
      { name: '1 Leberkässemmel mit dicker Scheibe (ca. 250 g)', g: 250, quelle: 'Annahme: viele Metzgereien schneiden die Scheibe deutlich dicker als 76 g (fddb-„Scheibe“); keine Quelle für ein Standardgewicht gefunden' }
    ],
    schwein: true,
    hinweis: 'Schätzwert – Zutaten und Größe schwanken stark. Senf kaum relevant; süßer Senf bringt etwas Zucker.'
  },
  {
    id: 'aw-breze',
    name: 'Breze / Laugenbrezel',
    aliases: ['Brezel', 'Breze', 'Brezn', 'Laugenbrezel', 'Laugenbreze', 'Bretzel'],
    bls: 'B723000',
    quelle_werte: 'BLS 4.0 B723000 „Laugengebäck mit Hagelsalz“',
    je100: { kcal: 282, protein: 9.13, kh: 50, fett: 4.11, ballaststoffe: 3.75, zucker: 1.4, salz: 2.81 },
    portionen: [
      { name: '1 kleine Breze (ca. 55 g)', g: 55, quelle: 'fddb „Bäcker, Laugenbrezel“: kleine Brezel 55 g, https://fddb.info/db/de/lebensmittel/baecker_laugenbrezel/index.html' },
      { name: '1 Breze (ca. 80 g)', g: 80, quelle: 'fddb „Bäcker, Laugenbrezel“: mittlere Brezel 80 g, https://fddb.info/db/de/lebensmittel/baecker_laugenbrezel/index.html' },
      { name: '1 große Breze (ca. 95 g)', g: 95, quelle: 'fddb „Bäcker, Laugenbrezel“: große Brezel 95 g, https://fddb.info/db/de/lebensmittel/baecker_laugenbrezel/index.html' }
    ],
    hinweis: 'Schätzwert – Größe schwankt je Bäckerei. Viel Salz; Hagelsalz abklopfen senkt es (BLS B723100: 2,09 g/100 g).'
  },
  {
    id: 'aw-butterbreze',
    name: 'Butterbreze',
    aliases: ['Butterbrezel', 'Butterbrezn', 'Laugenbrezel mit Butter', 'Brezel mit Butter'],
    bls: 'X061410',
    quelle_werte: 'BLS 4.0 X061410 „Laugenbrezel mit Butter“',
    je100: { kcal: 403, protein: 7.01, kh: 36, fett: 24.9, ballaststoffe: 2.75, zucker: 1.1, salz: 2.07 },
    portionen: [
      { name: '1 Butterbreze (ca. 100 g)', g: 100, quelle: 'Annahme: Breze ca. 80 g (fddb „mittlere Brezel“) + ca. 20 g Butter; Buttermenge nicht belegt' }
    ],
    hinweis: 'Schätzwert – Buttermenge schwankt stark.'
  },
  {
    id: 'aw-bratwurst-broetchen',
    name: 'Bratwurst im Brötchen',
    aliases: ['Bratwurst', 'Bratwurstbrötchen', 'Bratwurst Semmel', 'Rostbratwurst im Brötchen', 'Thüringer im Brötchen', 'Grillwurst im Brötchen'],
    bls: 'Y942062',
    quelle_werte: 'BLS 4.0 Y942062 „Bratwurst mit Brötchen und Senf“ (Rostbratwurst-Variante: Y945062)',
    je100: { kcal: 256, protein: 11.5, kh: 18.2, fett: 14.9, ballaststoffe: 1.4, zucker: 1.12, salz: 2.01 },
    portionen: [
      { name: '1 Bratwurst im Brötchen (ca. 200 g)', g: 200, quelle: 'fddb-Nutzereintrag „Imbiss, Bratwurst mit Senf und Brötchen“: Portion 197 g, https://fddb.info/db/de/lebensmittel/imbiss_bratwurst_mit_senf_und_broetchen/index.html' }
    ],
    schwein: true,
    hinweis: 'Schätzwert – Zutaten und Größe schwanken stark.'
  }
];
