/* Fitomat – „Was hab ich da?“-Baukasten (2.42, Stand 2026-12-03). Öffentliche, allgemeine Daten – nichts Persönliches.
   Gerichtsmuster: Basis + Eiweiß + Soße (optional) + Gemüse (optional). Mengen = Standardportion (Gramm, roh bzw. wie eingekauft);
   die App passt die Eiweißmenge an das Ziel der Mahlzeit an und beachtet Ausschlüsse, Abneigungen und Tageshöchstmengen aus dem Profil.
   Garbausteine: kurze Anleitung je Komponente, gleiche Formulierungen wie in den Kurzanleitungen der Rezepte (Olivenöl als Bratöl).
   Obergrenzen (2.42.1): max g je Gericht, stueck (Eier, ganze Stück), echer (Quark/Skyr nur in ganzen Bechern).
   Erweitern: neue Einträge in den Listen bzw. in BAUSTEINE ergänzen – ohne Codeänderung. Ein Eintrag passt nur zu den Basen in `passt`
   (fehlt `passt`, passt er zu allen). `kalt: true` = ohne Kochen. Nährwerte und Preise rechnet die App aus Katalog und eigenen Preisen. */
const BAUKASTEN = {
  basis: [
    { id: 'reis', zutat: 'zut-reis', name: 'Reis', g: 80, baustein: 'reis' },
    { id: 'nudeln', zutat: 'zut-nudeln', name: 'Nudeln', g: 90, baustein: 'nudeln' },
    { id: 'kartoffeln', zutat: 'zut-kartoffel', name: 'Kartoffeln', g: 300, baustein: 'kartoffeln' },
    { id: 'brot', zutat: 'zut-vollkorntoastbrot', name: 'Vollkorntoast', g: 90, baustein: 'toast', kalt: true },
    { id: 'wrap', zutat: 'zut-weizentortilla', name: 'Wrap', g: 70, baustein: 'wrap', kalt: true },
    { id: 'couscous', zutat: 'zut-couscous-trocken', name: 'Couscous', g: 70, baustein: 'couscous' }
  ],
  eiweiss: [
    { id: 'haehnchen', zutat: 'zut-haehnchenbrust-roh', name: 'Hähnchen', g: 150, max: 200, baustein: 'haehnchen', fleisch: true },
    { id: 'hack', zutat: 'zut-rinderhack-fettreduziert', name: 'Rinderhack', g: 125, max: 200, baustein: 'hack', fleisch: true },
    { id: 'ei', zutat: 'zut-ei', name: 'Eier', g: 165, stueck: 55, max: 165, baustein: 'eier' },
    { id: 'fisch', zutat: 'zut-alaska-seelachs', name: 'Seelachs', g: 150, max: 200, baustein: 'fisch', fleisch: true, passt: ['reis', 'kartoffeln', 'nudeln', 'couscous'] },
    { id: 'linsen', zutat: 'zut-rote-linsen', name: 'Rote Linsen', g: 60, max: 100, baustein: 'linsen', passt: ['reis', 'nudeln', 'brot'] },
    { id: 'bohnen', zutat: 'zut-kidneybohnen-gekocht', name: 'Kidneybohnen', g: 150, max: 255, baustein: 'bohnen', passt: ['reis', 'wrap', 'brot'] },
    { id: 'quark', zutat: 'zut-magerquark', name: 'Magerquark', g: 250, becher: [250, 500], baustein: 'quark', kalt: true, passt: ['kartoffeln', 'brot', 'wrap'] },
    { id: 'skyr', zutat: 'zut-skyr', name: 'Skyr', g: 150, becher: [150, 450], baustein: 'quark', kalt: true, passt: ['kartoffeln', 'brot', 'wrap'] }
  ],
  sosse: [
    { id: 'tomate', zutat: 'zut-passierte-tomaten', name: 'Tomatensoße', g: 200, extra: [['zut-knoblauch', 5]], baustein: 'tomatensosse', name_in: 'in Tomatensoße', passt: ['reis', 'nudeln', 'brot', 'couscous', 'kartoffeln'] },
    { id: 'skyr-kraeuter', zutat: 'zut-skyr', name: 'Skyr-Kräuter-Soße', g: 100, baustein: 'skyrsosse', kalt: true, name_in: 'mit Skyr-Kräuter-Soße' },
    { id: 'tzatziki', zutat: 'zut-skyr', name: 'Skyr-Tzatziki', g: 100, extra: [['zut-salatgurke', 60], ['zut-knoblauch', 3]], baustein: 'tzatziki', kalt: true, name_in: 'mit Skyr-Tzatziki', passt: ['reis', 'kartoffeln', 'wrap', 'couscous', 'brot'] },
    { id: 'teriyaki', zutat: 'zut-sojasauce', name: 'Soja-Honig-Soße', g: 20, extra: [['zut-honig', 10]], baustein: 'teriyaki', name_in: 'mit Soja-Honig-Soße', passt: ['reis', 'nudeln'] },
    { id: 'kaese', zutat: 'zut-gouda', name: 'Käse', g: 30, baustein: 'kaese', name_in: 'mit Käse', passt: ['nudeln', 'brot', 'kartoffeln', 'wrap'] }
  ],
  gemuese: [
    { id: 'erbsen-karotten', zutat: 'zut-erbsen-und-karotten-tiefgefroren', name: 'Erbsen-Möhren (TK)', g: 150, baustein: 'tk-gemuese' },
    { id: 'brokkoli', zutat: 'zut-brokkoli', name: 'Brokkoli', g: 200, baustein: 'brokkoli' },
    { id: 'spinat', zutat: 'zut-spinat-tiefgefroren', name: 'Spinat (TK)', g: 150, baustein: 'spinat' },
    { id: 'champignons', zutat: 'zut-champignons', name: 'Champignons', g: 150, baustein: 'pilze' },
    { id: 'tomaten', zutat: 'zut-tomate', name: 'Tomaten', g: 150, baustein: 'roh', kalt: true },
    { id: 'gurke', zutat: 'zut-salatgurke', name: 'Gurke', g: 150, baustein: 'roh', kalt: true }
  ],
  oel: { zutat: 'zut-olivenoel', g: 7 },   // Bratöl für alles, was in die Pfanne kommt (Einstellung „Bevorzugtes Öl“ gilt)
  // Garbausteine: topf = Standard; Gerätevarianten, wenn das Gerät in den Einstellungen gewählt ist
  BAUSTEINE: {
    reis: { text: 'Reis waschen, mit der doppelten Menge Wasser aufkochen, zugedeckt bei kleiner Hitze 15–18 Min. quellen lassen.', reiskocher: 'Reis im Reiskocher (Wassermenge laut Gerät, ca. 20–25 Min.).', sicher: 'reis' },
    nudeln: { text: 'Nudeln in reichlich Salzwasser nach Packungsangabe (meist 8–11 Min.) kochen, abgießen.' },
    kartoffeln: { text: 'Kartoffeln waschen, vierteln, in Salzwasser zugedeckt 18–22 Min. kochen, bis ein Messer leicht hineingleitet.' },
    toast: { text: 'Brot toasten (goldgelb, nicht dunkel).' },
    wrap: { text: 'Wrap in der trockenen Pfanne je Seite ca. 30 Sek. erwärmen.' },
    couscous: { text: 'Couscous mit gleicher Menge kochendem Wasser übergießen, 5 Min. zugedeckt quellen lassen, auflockern.' },
    haehnchen: { text: 'Hähnchen würfeln, in 1 TL Olivenöl bei mittlerer bis hoher Hitze 6–8 Min. braten, bis es innen nicht mehr rosa ist (Kern mind. 70 °C).', pfanne: true, sicher: 'kern' },
    hack: { text: 'Hack in 1 TL Olivenöl bei hoher Hitze 6–8 Min. krümelig braten, bis nichts mehr rosa ist.', pfanne: true, sicher: 'kern' },
    eier: { text: 'Eier in 1 TL Olivenöl bei mittlerer Hitze stocken lassen (Rührei oder Spiegelei), bis Eiweiß und Eigelb fest sind.', eierkocher: 'Eier im Eierkocher hart garen (Eigelb fest).', pfanne: true },
    fisch: { text: 'Fisch salzen, in 1 TL Olivenöl bei mittlerer Hitze je Seite 3–4 Min. braten, bis er nicht mehr glasig ist.', pfanne: true },
    linsen: { text: 'Rote Linsen waschen, in der doppelten Menge Wasser 10–12 Min. weich köcheln.' },
    bohnen: { text: 'Bohnen abgießen, abspülen und kurz in der Soße bzw. Pfanne erwärmen.' },
    quark: { text: 'Quark bzw. Skyr mit Salz, Pfeffer und Kräutern glatt rühren.' },
    tomatensosse: { text: 'Passierte Tomaten mit Knoblauch, Salz und Oregano 5–8 Min. köcheln, Eiweiß darin fertig garen bzw. erwärmen.' },
    skyrsosse: { text: 'Skyr mit Kräutern, Salz und etwas Wasser glatt rühren.' },
    tzatziki: { text: 'Gurke raspeln, ausdrücken, mit Skyr, Knoblauch und Salz verrühren.' },
    teriyaki: { text: 'Sojasauce und Honig in der Pfanne 1 Min. aufkochen und alles darin schwenken.' },
    kaese: { text: 'Käse zum Schluss darüberreiben und schmelzen lassen.' },
    'tk-gemuese': { text: 'TK-Gemüse 4–5 Min. in der Pfanne mitbraten bzw. im Kochwasser mitgaren.' },
    brokkoli: { text: 'Brokkoli in Röschen teilen, 4–5 Min. in Salzwasser garen oder mitbraten.' },
    spinat: { text: 'TK-Spinat in der Pfanne 4–5 Min. auftauen lassen, bis das Wasser verdampft ist.' },
    pilze: { text: 'Champignons in Scheiben schneiden, bei hoher Hitze 4–5 Min. goldbraun braten.' },
    roh: { text: 'Gemüse waschen und klein schneiden.' }
  },
  SICHER: {
    kern: 'Geflügel und Hackfleisch vollständig durchgaren – im Kern mind. 70 °C für 2 Minuten (BfR).',
    reis: 'Reste rasch abkühlen und in den Kühlschrank, nicht stundenlang warm stehen lassen (BfR, Bacillus cereus).'
  }
};
