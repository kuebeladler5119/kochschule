/*
 * Fitomat – Nährstoff-Wissen
 * Zweck: kurze, ruhige Erklärtexte zu Makro- und Mikronährstoffen für das
 *        Info-Sheet und das Nährstoff-Lexikon (nur auf Antippen, nicht aufdringlich).
 *        Keine Mengen-/Referenzzahlen (die zeigt die App aus ihren eigenen Daten),
 *        keine Lebensmittellisten (die rechnet die App aus Nährwerten).
 * Stand: 2026-12-03
 * Texte sinngemäß nach den angegebenen Quellen (DGE, EFSA, BfR, Verbraucherzentrale).
 * Keine Diagnose, keine Empfehlung zu Nahrungsergänzungsmitteln.
 */
const NAEHRSTOFF_WISSEN = {
  kcal: {
    name: 'Energie (kcal)',
    wofuer: 'Energie braucht dein Körper für alles, was er tut: Stoffwechsel, Organe und jede Bewegung. Sie stammt aus Kohlenhydraten, Fett, Eiweiß und Alkohol.',
    relevant: 'Dein Bedarf setzt sich aus dem Grundumsatz und dem Verbrauch durch Bewegung zusammen. Wer viel trainiert, verbraucht entsprechend mehr.',
    zuviel_zuwenig: 'Ob die Menge auf Dauer passt, zeigt laut DGE am ehesten dein Körpergewicht: Steigt es über längere Zeit, isst du eher mehr, als du verbrauchst; sinkt es, eher weniger. Bei Beschwerden: Hausarztpraxis.',
    nico: 'Energie ist der Treibstoff für alles, was dein Körper macht.',
    quellen: [
      { name: 'DGE – Referenzwerte Energie', url: 'https://www.dge.de/wissenschaft/referenzwerte/energie/', gelesen: '2026-12-03', aussage: 'Energie wird für alle Körperfunktionen, Bewegung und Stoffwechsel gebraucht; der Bedarf ergibt sich aus Grundumsatz und körperlicher Aktivität, das Körpergewicht gilt als wichtigster Kontrollwert.' }
    ]
  },
  protein: {
    name: 'Eiweiß (Protein)',
    wofuer: 'Eiweiß liefert Aminosäuren, aus denen dein Körper Zellen, Gewebe, Enzyme, Hormone und Abwehrstoffe baut. Einige dieser Aminosäuren kann er nicht selbst herstellen, sie müssen übers Essen kommen.',
    relevant: 'Eiweiß ist ein Baustein für Muskeln, Knochen und Bindegewebe. Laut der Arbeitsgruppe Sporternährung der DGE passt sich der Körper nur an, wenn Training und Eiweißzufuhr zusammenkommen – Eiweiß allein baut keine Muskeln auf.',
    zuviel_zuwenig: 'Kommt zu wenig Eiweiß an, fällt es dem Körper schwerer, Training in Anpassung umzusetzen. Eine Obergrenze für Eiweiß hat die EFSA nicht abgeleitet. Bei Beschwerden: Hausarztpraxis.',
    nico: 'Eiweiß ist Baumaterial für deine Muskeln und viele andere Teile im Körper.',
    quellen: [
      { name: 'DGE – Referenzwerte Protein', url: 'https://www.dge.de/wissenschaft/referenzwerte/protein/', gelesen: '2026-12-03', aussage: 'Protein liefert Aminosäuren für Zellen, Gewebe, Enzyme, Hormone und Antikörper; unentbehrliche Aminosäuren müssen mit der Nahrung kommen.' },
      { name: 'Ernährungs Umschau – Proteinzufuhr im Sport (Position der AG Sporternährung der DGE)', url: 'https://www.ernaehrungs-umschau.de/english-articles/15-03-2021-proteins-in-sports-nutrition', gelesen: '2026-12-03', aussage: 'Protein ist Baustein für Muskel, Knochen und Bindegewebe und fördert Muskelproteinsynthese und Regeneration; Anpassungen entstehen nur, wenn Training und Proteinzufuhr zusammenkommen.' },
      { name: 'EFSA – Overview on Tolerable Upper Intake Levels (Version 11, August 2025)', url: 'https://www.efsa.europa.eu/sites/default/files/2024-05/ul-summary-report.pdf', gelesen: '2026-12-03', aussage: 'Für Protein liegen keine ausreichenden Daten vor, um eine tolerierbare Höchstmenge abzuleiten.' }
    ]
  },
  kh: {
    name: 'Kohlenhydrate',
    wofuer: 'Kohlenhydrate nutzt dein Körper bevorzugt zur Energiegewinnung. Einen Teil kann er als Energiereserve speichern; außerdem beeinflussen sie Sättigung und Blutzucker.',
    relevant: 'Für Training sind sie ein wichtiger Energielieferant. Ballaststoffreiche Kohlenhydratquellen bringen nebenbei Vitamine und Mineralstoffe mit, stark gezuckerte eher nicht.',
    zuviel_zuwenig: 'Isst du dauerhaft mehr Kohlenhydrate, als du verbrauchst, kann der Körper sie in Fett umwandeln. Stark gezuckerte Produkte sättigen laut DGE nur kurz und liefern viel Energie, aber wenig Nährstoffe. Bei Beschwerden: Hausarztpraxis.',
    nico: 'Kohlenhydrate geben dir Energie, zum Beispiel fürs Training.',
    quellen: [
      { name: 'DGE – Referenzwerte Kohlenhydrate', url: 'https://www.dge.de/wissenschaft/referenzwerte/kohlenhydrate/', gelesen: '2026-12-03', aussage: 'Kohlenhydrate dienen bevorzugt der Energiegewinnung, können begrenzt gespeichert und bei hoher Zufuhr in Fett umgewandelt werden; zuckergesüßte Produkte sind meist nährstoffarm und sättigen nur kurz.' }
    ]
  },
  fett: {
    name: 'Fett',
    wofuer: 'Fett liefert Energie und lebensnotwendige Fettsäuren und ist Träger der fettlöslichen Vitamine. Außerdem schützt es Organe und vor Kälte.',
    relevant: 'Fett ist sehr energiereich: Es liefert mehr als doppelt so viel Energie wie die gleiche Menge Kohlenhydrate oder Eiweiß. Deshalb lohnt der Blick darauf, wenn du auf deine Kalorien achtest.',
    zuviel_zuwenig: 'Viel Fett bringt schnell viele Kalorien. Sehr wenig Fett kann bedeuten, dass auch lebensnotwendige Fettsäuren und fettlösliche Vitamine knapp werden. Eine Obergrenze für Gesamtfett hat die EFSA nicht abgeleitet. Bei Beschwerden: Hausarztpraxis.',
    nico: 'Fett gibt viel Energie und hilft, bestimmte Vitamine aufzunehmen.',
    quellen: [
      { name: 'DGE – Referenzwerte Fett, essenzielle Fettsäuren', url: 'https://www.dge.de/wissenschaft/referenzwerte/fett-essenzielle-fettsaeuren/', gelesen: '2026-12-03', aussage: 'Nahrungsfett liefert Energie (mehr als doppelt so viel wie Kohlenhydrate oder Protein), essenzielle Fettsäuren und fettlösliche Vitamine und dient dem Kälte- und Organschutz.' },
      { name: 'EFSA – Overview on Tolerable Upper Intake Levels (Version 11, August 2025)', url: 'https://www.efsa.europa.eu/sites/default/files/2024-05/ul-summary-report.pdf', gelesen: '2026-12-03', aussage: 'Für Gesamtfett liegen keine ausreichenden Daten für eine tolerierbare Höchstmenge vor.' }
    ]
  },
  gesfs: {
    name: 'Gesättigte Fettsäuren',
    wofuer: 'Gesättigte Fettsäuren sind eine Form von Fett und liefern vor allem Energie. Sie stammen überwiegend aus tierischen Lebensmitteln.',
    relevant: 'Die DGE rät, weniger gesättigte Fettsäuren aufzunehmen, weil sich so das Risiko für Herz-Kreislauf-Erkrankungen senken lässt. Kommt viel Eiweiß aus fetten tierischen Lebensmitteln, lohnt ein Blick auf diese Zeile.',
    zuviel_zuwenig: 'Weniger davon kann laut DGE das Risiko für Herz-Kreislauf-Erkrankungen senken. Eine eigene Obergrenze hat die EFSA nicht abgeleitet. Bei Beschwerden: Hausarztpraxis.',
    nico: 'Gesättigte Fette sind eine Fettart, die vor allem Energie liefert.',
    quellen: [
      { name: 'DGE – Referenzwerte Fett, essenzielle Fettsäuren', url: 'https://www.dge.de/wissenschaft/referenzwerte/fett-essenzielle-fettsaeuren/', gelesen: '2026-12-03', aussage: 'Eine geringere Aufnahme gesättigter Fettsäuren, die meist aus tierischen Lebensmitteln stammen, kann das Risiko für Herz-Kreislauf-Erkrankungen senken.' },
      { name: 'EFSA – Overview on Tolerable Upper Intake Levels (Version 11, August 2025)', url: 'https://www.efsa.europa.eu/sites/default/files/2024-05/ul-summary-report.pdf', gelesen: '2026-12-03', aussage: 'Für gesättigte Fettsäuren liegen keine ausreichenden Daten für eine tolerierbare Höchstmenge vor.' }
    ]
  },
  zucker: {
    name: 'Zucker',
    wofuer: 'Zucker sind die kleinsten Bausteine der Kohlenhydrate und liefern schnell Energie. Gemeint ist nicht nur Haushaltszucker, sondern zum Beispiel auch Trauben-, Frucht- und Milchzucker.',
    relevant: 'Die Zahl hier ist wie auf der Nährwerttabelle der gesamte Zucker, also auch der natürliche aus Obst und reinen Milchprodukten. Dieser zählt bei der Empfehlung nicht mit; gemeint ist vor allem zugesetzter Zucker.',
    zuviel_zuwenig: 'Viel Zucker lässt den Blutzucker schnell steigen und wieder fallen, das kann Heißhunger auslösen. Ein hoher Zuckerkonsum steht mit Übergewicht und Typ-2-Diabetes in Verbindung, gezuckerte Produkte erhöhen außerdem das Kariesrisiko. Bei Beschwerden: Hausarztpraxis.',
    nico: 'Zucker gibt dir schnelle Energie.',
    quellen: [
      { name: 'Verbraucherzentrale – Was ist eigentlich Zucker und wie viel darf es sein?', url: 'https://www.verbraucherzentrale.de/wissen/lebensmittel/kennzeichnung-und-inhaltsstoffe/was-ist-eigentlich-zucker-und-wie-viel-darf-es-sein-81607', gelesen: '2026-12-03', aussage: 'Natürlicher Zucker aus Obst, Gemüse und reinen Milchprodukten zählt bei der Empfehlung nicht mit; die Nährwerttabelle zeigt den gesamten Zucker; hoher Zuckerkonsum ist mit Adipositas und Typ-2-Diabetes verbunden.' },
      { name: 'DGE – Referenzwerte Kohlenhydrate', url: 'https://www.dge.de/wissenschaft/referenzwerte/kohlenhydrate/', gelesen: '2026-12-03', aussage: 'Zuckergesüßte Produkte sind meist nährstoffarm, sättigen nur kurz, liefern unnötige Kalorien und erhöhen das Kariesrisiko.' }
    ]
  },
  ballaststoffe: {
    name: 'Ballaststoffe',
    wofuer: 'Ballaststoffe sind Nahrungsfasern, die beeinflussen, wie lange das Essen in Magen und Darm bleibt, und die Verdauung in Gang halten. Sie machen satt und dienen nützlichen Darmbakterien als Nahrung.',
    relevant: 'Weil sie sättigen, helfen sie dir, gut mit deinem Kalorienziel klarzukommen. Laut DGE geht eine höhere Zufuhr außerdem mit einem geringeren Risiko für Herz-Kreislauf-Erkrankungen, Typ-2-Diabetes und Bluthochdruck einher.',
    zuviel_zuwenig: 'Eine Obergrenze nennt die DGE nicht. Bei wenig Ballaststoffen entgehen dir vor allem ihre schützenden Effekte. Bei Beschwerden: Hausarztpraxis.',
    nico: 'Ballaststoffe machen satt und halten die Verdauung in Schwung.',
    quellen: [
      { name: 'DGE – Referenzwerte Ballaststoffe', url: 'https://www.dge.de/wissenschaft/referenzwerte/ballaststoffe/', gelesen: '2026-12-03', aussage: 'Ballaststoffe beeinflussen Transitzeit und Stuhl, wirken sättigend und präbiotisch; eine höhere Zufuhr hat schützende Effekte unter anderem auf Herz-Kreislauf-Erkrankungen, Typ-2-Diabetes und Bluthochdruck.' }
    ]
  },
  salz: {
    name: 'Salz',
    wofuer: 'Kochsalz besteht vor allem aus Natriumchlorid. Natrium und Chlorid regeln zusammen mit anderen Mineralstoffen Wasserhaushalt und Blutdruck; Chlorid ist zudem Teil der Magensäure.',
    relevant: 'Beim Schwitzen verlierst du vor allem Natrium und Chlorid, also genau die Bestandteile von Salz. Laut Verbraucherzentrale nimmst du beides mit dem Essen aber meist reichlich auf; das meiste Salz steckt in verarbeiteten Lebensmitteln, nicht im Salzstreuer.',
    zuviel_zuwenig: 'Dauerhaft viel Salz kann bei vielen Menschen den Blutdruck erhöhen und so Herz, Nieren und Gehirn belasten. Hoher Blutdruck bleibt oft lange unbemerkt. Wenn du salzt, rät die DGE zu Jodsalz. Bei Beschwerden: Hausarztpraxis.',
    nico: 'Salz hilft deinem Körper, Wasser und Blutdruck im Gleichgewicht zu halten.',
    quellen: [
      { name: 'Verbraucherzentrale NRW – Fragen und Antworten zu Salz', url: 'https://www.verbraucherzentrale.nrw/node/11384', gelesen: '2026-12-03', aussage: 'Kochsalz ist vor allem Natriumchlorid; Natrium und Chlorid regeln Wasserhaushalt und Blutdruck, Chlorid ist Teil der Magensäure; viel Salz kann zu Bluthochdruck führen, das meiste stammt aus verarbeiteten Lebensmitteln.' },
      { name: 'Verbraucherzentrale – Mineralstoffverlust durch starkes Schwitzen?', url: 'https://www.verbraucherzentrale.de/faq/lebensmittel/mineralstoffverlust-durch-starkes-schwitzen-22601', gelesen: '2026-12-03', aussage: 'Mit dem Schweiß gehen vor allem Natrium und Chlorid verloren; beide werden mit der Nahrung meist in großen Mengen aufgenommen.' },
      { name: 'DGE – Referenzwerte Jod', url: 'https://www.dge.de/wissenschaft/referenzwerte/jod/', gelesen: '2026-12-03', aussage: 'Für eine ausreichende Jodversorgung soll in der Küche jodiertes Speisesalz verwendet werden.' }
    ]
  },
  natrium: {
    name: 'Natrium',
    wofuer: 'Natrium regelt den Wasserhaushalt mit und ist am Säure-Basen-Haushalt, am Blutdruck und an der Weiterleitung von Nervenreizen beteiligt. Zusammen mit Kalium und Chlorid gehört es zu den wichtigsten Elektrolyten.',
    relevant: 'Natrium ist der Mineralstoff, den du beim Schwitzen am meisten verlierst. Über das Essen nimmst du es laut Verbraucherzentrale aber meist reichlich wieder auf.',
    zuviel_zuwenig: 'Eine hohe Natriumzufuhr kann laut DGE das Risiko für Bluthochdruck erhöhen. Eine Obergrenze hat die EFSA nicht abgeleitet. Bei Beschwerden: Hausarztpraxis.',
    nico: 'Natrium hält den Wasserhaushalt in deinem Körper im Gleichgewicht.',
    quellen: [
      { name: 'DGE – Referenzwerte Natrium', url: 'https://www.dge.de/wissenschaft/referenzwerte/natrium/', gelesen: '2026-12-03', aussage: 'Natrium ist wichtig für Wasserhaushalt, Säure-Basen-Haushalt, Blutdruck und Reizweiterleitung; eine hohe Zufuhr kann das Risiko für Bluthochdruck erhöhen.' },
      { name: 'Verbraucherzentrale – Mineralstoffverlust durch starkes Schwitzen?', url: 'https://www.verbraucherzentrale.de/faq/lebensmittel/mineralstoffverlust-durch-starkes-schwitzen-22601', gelesen: '2026-12-03', aussage: 'Natrium und Chlorid sind die Mineralstoffe, die mit dem Schweiß am stärksten verloren gehen, werden aber meist reichlich mit der Nahrung aufgenommen.' },
      { name: 'EFSA – Overview on Tolerable Upper Intake Levels (Version 11, August 2025)', url: 'https://www.efsa.europa.eu/sites/default/files/2024-05/ul-summary-report.pdf', gelesen: '2026-12-03', aussage: 'Für Natrium liegen keine ausreichenden Daten für eine tolerierbare Höchstmenge vor.' }
    ]
  },
  omega3: {
    name: 'Omega-3-Fettsäuren',
    wofuer: 'Omega-3-Fettsäuren sind lebensnotwendige Fette, die dein Körper nicht vollständig selbst bilden kann. Zugelassene EU-Angaben dazu betreffen unter anderem normale Blutfettwerte, Herzfunktion, Gehirnfunktion und Sehkraft.',
    relevant: 'Es gibt die pflanzliche Alpha-Linolensäure (ALA) und die vor allem in fettreichem Meeresfisch enthaltenen EPA und DHA. Die App zeigt beide getrennt, weil der Körper aus ALA nur wenig EPA und DHA bilden kann.',
    zuviel_zuwenig: 'Laut Verbraucherzentrale nehmen Gesunde mit abwechslungsreicher Ernährung in der Regel genug auf. Nebenwirkungen wie ein erhöhtes Blutungsrisiko beschreibt sie bei hoch dosierten Kapseln. Bei Beschwerden: Hausarztpraxis.',
    nico: 'Omega-3 sind wichtige Fette, die dein Körper für Herz, Gehirn und Augen braucht.',
    quellen: [
      { name: 'Verbraucherzentrale – Sind Omega-3-Fettsäure-Kapseln eine sinnvolle Nahrungsergänzung?', url: 'https://www.verbraucherzentrale.de/wissen/lebensmittel/nahrungsergaenzungsmittel/sind-omega3fettsaeurekapseln-eine-sinnvolle-nahrungsergaenzung-8585', gelesen: '2026-12-03', aussage: 'Omega-3-Fettsäuren sind lebensnotwendig; zugelassene Angaben betreffen Blutfette, Blutdruck, Gehirn-, Seh- und Herzfunktion; bei ausgewogener Ernährung nehmen Gesunde genug auf; hohe Dosen können unter anderem das Blutungsrisiko erhöhen.' },
      { name: 'Verbraucherzentrale – Ist Algenöl eine pflanzliche Alternative für Omega-3-Fettsäuren?', url: 'https://verbraucherzentrale.de/wissen/lebensmittel/gesund-ernaehren/ist-algenoel-eine-pflanzliche-alternative-fuer-omega3fettsaeuren-51990', gelesen: '2026-12-03', aussage: 'ALA ist die Vorstufe von EPA und DHA; der Körper kann daraus nur geringe Mengen EPA und DHA bilden.' },
      { name: 'DGE – Referenzwerte Fett, essenzielle Fettsäuren', url: 'https://www.dge.de/wissenschaft/referenzwerte/fett-essenzielle-fettsaeuren/', gelesen: '2026-12-03', aussage: 'Alpha-Linolensäure ist eine essenzielle Omega-3-Fettsäure, die über die Nahrung zugeführt werden muss.' }
    ]
  },
  ala: {
    name: 'Alpha-Linolensäure (ALA)',
    wofuer: 'ALA ist die pflanzliche Omega-3-Fettsäure. Dein Körper kann sie nicht selbst bilden und nutzt sie unter anderem als Vorstufe für EPA und DHA.',
    relevant: 'Wenn du wenig Fisch isst, ist ALA deine wichtigste Omega-3-Quelle. Der Körper wandelt allerdings nur wenig davon in EPA und DHA um.',
    zuviel_zuwenig: 'Bei abwechslungsreicher Ernährung nehmen Gesunde laut Verbraucherzentrale in der Regel genug Omega-3-Fettsäuren auf. Typische Probleme durch zu viel ALA aus normalem Essen sind nicht beschrieben. Bei Beschwerden: Hausarztpraxis.',
    nico: 'ALA ist ein lebenswichtiges Pflanzenfett, aus dem dein Körper weitere Omega-3-Fette bauen kann.',
    quellen: [
      { name: 'DGE – Referenzwerte Fett, essenzielle Fettsäuren', url: 'https://www.dge.de/wissenschaft/referenzwerte/fett-essenzielle-fettsaeuren/', gelesen: '2026-12-03', aussage: 'Alpha-Linolensäure ist eine Omega-3-Fettsäure, die der Körper nicht selbst herstellen kann; der Referenzwert ist ein Schätzwert.' },
      { name: 'Verbraucherzentrale – Ist Algenöl eine pflanzliche Alternative für Omega-3-Fettsäuren?', url: 'https://verbraucherzentrale.de/wissen/lebensmittel/gesund-ernaehren/ist-algenoel-eine-pflanzliche-alternative-fuer-omega3fettsaeuren-51990', gelesen: '2026-12-03', aussage: 'ALA ist die Vorstufe von EPA und DHA, aus ihr entstehen im Körper aber nur geringe Mengen davon.' },
      { name: 'Verbraucherzentrale – Sind Omega-3-Fettsäure-Kapseln eine sinnvolle Nahrungsergänzung?', url: 'https://www.verbraucherzentrale.de/wissen/lebensmittel/nahrungsergaenzungsmittel/sind-omega3fettsaeurekapseln-eine-sinnvolle-nahrungsergaenzung-8585', gelesen: '2026-12-03', aussage: 'ALA steckt vor allem in pflanzlichen Lebensmitteln; bei vollwertiger Ernährung nehmen Gesunde genug Omega-3-Fettsäuren auf.' }
    ]
  },
  epa_dha: {
    name: 'EPA + DHA',
    wofuer: 'EPA und DHA sind langkettige Omega-3-Fettsäuren, die der Körper direkt nutzen kann. Sie tragen zur Aufrechterhaltung normaler Funktionen bei, etwa von Herz, Gehirn und Sehkraft.',
    relevant: 'Sie kommen vor allem in fettreichem Meeresfisch und in Mikroalgen vor. Wer kaum Fisch isst, nimmt nur wenig davon auf, weil der Körper aus ALA nur geringe Mengen bilden kann.',
    zuviel_zuwenig: 'Wie viel EPA und DHA der Körper genau braucht, ist laut Verbraucherzentrale nicht bekannt. Hoch dosierte Kapseln können unter anderem das Blutungsrisiko erhöhen und die Wirkung blutverdünnender Mittel verstärken. Bei Beschwerden: Hausarztpraxis.',
    nico: 'EPA und DHA sind Fischfette, die Herz, Gehirn und Augen bei der Arbeit helfen.',
    quellen: [
      { name: 'Verbraucherzentrale – Sind Omega-3-Fettsäure-Kapseln eine sinnvolle Nahrungsergänzung?', url: 'https://www.verbraucherzentrale.de/wissen/lebensmittel/nahrungsergaenzungsmittel/sind-omega3fettsaeurekapseln-eine-sinnvolle-nahrungsergaenzung-8585', gelesen: '2026-12-03', aussage: 'EPA und DHA stecken vor allem in fettreichem Meeresfisch und Mikroalgen; der genaue Bedarf ist unbekannt; hohe Dosen können das Blutungsrisiko erhöhen und gerinnungshemmende Mittel verstärken.' },
      { name: 'Verbraucherzentrale – Ist Algenöl eine pflanzliche Alternative für Omega-3-Fettsäuren?', url: 'https://verbraucherzentrale.de/wissen/lebensmittel/gesund-ernaehren/ist-algenoel-eine-pflanzliche-alternative-fuer-omega3fettsaeuren-51990', gelesen: '2026-12-03', aussage: 'EPA und DHA sind direkt verfügbar und besser nutzbar als ALA und tragen zur Aufrechterhaltung normaler Funktionen bei.' }
    ]
  },
  kalium: {
    name: 'Kalium',
    wofuer: 'Kalium ist an der Regulation von Blutdruck sowie Wasser-, Elektrolyt- und Säure-Basen-Haushalt beteiligt und wichtig für Muskel- und Herzfunktion.',
    relevant: 'Kalium arbeitet eng mit Natrium zusammen und ist wichtig für deine Muskeln. Über den Schweiß verlierst du laut Verbraucherzentrale nur kleinere Mengen davon.',
    zuviel_zuwenig: 'Ein Mangel allein durch das Essen ist laut DGE selten; eher entsteht er durch starke Verluste, etwa bei Erbrechen, Durchfall oder bestimmten Medikamenten. Eine Obergrenze hat die EFSA nicht abgeleitet. Bei Beschwerden: Hausarztpraxis.',
    nico: 'Kalium hilft deinen Muskeln und deinem Herz, richtig zu arbeiten.',
    quellen: [
      { name: 'DGE – Referenzwerte Kalium', url: 'https://www.dge.de/wissenschaft/referenzwerte/kalium/', gelesen: '2026-12-03', aussage: 'Kalium ist an Blutdruck, Wasser-, Elektrolyt- und Säure-Basen-Haushalt beteiligt und wichtig für Muskel- und Herzfunktion; ein ernährungsbedingter Mangel ist selten, häufiger sind Verluste.' },
      { name: 'Verbraucherzentrale – Mineralstoffverlust durch starkes Schwitzen?', url: 'https://www.verbraucherzentrale.de/faq/lebensmittel/mineralstoffverlust-durch-starkes-schwitzen-22601', gelesen: '2026-12-03', aussage: 'Kalium geht mit dem Schweiß nur in kleineren Mengen verloren.' },
      { name: 'EFSA – Overview on Tolerable Upper Intake Levels (Version 11, August 2025)', url: 'https://www.efsa.europa.eu/sites/default/files/2024-05/ul-summary-report.pdf', gelesen: '2026-12-03', aussage: 'Für Kalium liegen keine ausreichenden Daten für eine tolerierbare Höchstmenge vor.' }
    ]
  },
  calcium: {
    name: 'Calcium',
    wofuer: 'Calcium ist ein Hauptbaustein von Knochen und Zähnen. Außerdem braucht dein Körper es für Nerven, Muskeln und die Blutgerinnung.',
    relevant: 'Laut DGE wirken Calcium, Bewegung und Vitamin D zusammen, damit die Knochen stabil bleiben. Über den Schweiß verlierst du nur kleinere Mengen.',
    zuviel_zuwenig: 'Kommt dauerhaft zu wenig an, holt sich der Körper Calcium aus den Knochen, die dadurch mit der Zeit instabiler werden können. Für die Gesamtzufuhr hat die EFSA eine Obergrenze festgelegt. Bei Beschwerden: Hausarztpraxis.',
    nico: 'Calcium macht deine Knochen und Zähne stark.',
    quellen: [
      { name: 'DGE – Referenzwerte Calcium', url: 'https://www.dge.de/wissenschaft/referenzwerte/calcium/', gelesen: '2026-12-03', aussage: 'Calcium ist Baustein von Knochen und Zähnen und wichtig für Nerven, Muskeln und Blutgerinnung; bei langfristigem Mangel wird Knochenmasse abgebaut.' },
      { name: 'Verbraucherzentrale – Mineralstoffverlust durch starkes Schwitzen?', url: 'https://www.verbraucherzentrale.de/faq/lebensmittel/mineralstoffverlust-durch-starkes-schwitzen-22601', gelesen: '2026-12-03', aussage: 'Calcium geht mit dem Schweiß nur in kleineren Mengen verloren.' },
      { name: 'EFSA – Overview on Tolerable Upper Intake Levels (Version 11, August 2025)', url: 'https://www.efsa.europa.eu/sites/default/files/2024-05/ul-summary-report.pdf', gelesen: '2026-12-03', aussage: 'Für Calcium gibt es eine tolerierbare Höchstmenge für Erwachsene, bezogen auf die Gesamtzufuhr.' }
    ]
  },
  magnesium: {
    name: 'Magnesium',
    wofuer: 'Magnesium unterstützt sehr viele Enzyme und ist an Reizübertragung, Muskelarbeit, Herzrhythmus sowie am Energie- und Knochenstoffwechsel beteiligt.',
    relevant: 'Über den Schweiß geht laut Verbraucherzentrale nur wenig Magnesium verloren. Bei sehr eiweißreicher Kost, wie im Kraftsport üblich, kann aber mehr über den Urin ausgeschieden werden. Dass Magnesium Wadenkrämpfe verhindert, ist wissenschaftlich nicht belegt.',
    zuviel_zuwenig: 'Ein Mangel ist bei üblicher Ernährung laut DGE selten. Aus Lebensmitteln ist ein Zuviel nicht zu befürchten; die EFSA-Obergrenze gilt nur für zugesetztes Magnesium, das in größerer Menge Durchfall auslösen kann. Häufige Krämpfe gehören ärztlich abgeklärt. Bei Beschwerden: Hausarztpraxis.',
    nico: 'Magnesium hilft deinen Muskeln und Nerven bei der Arbeit.',
    quellen: [
      { name: 'DGE – Referenzwerte Magnesium', url: 'https://www.dge.de/wissenschaft/referenzwerte/magnesium/', gelesen: '2026-12-03', aussage: 'Magnesium ist Cofaktor sehr vieler Enzyme und an Reizübertragung, Muskelkontraktion, Herzrhythmus sowie Energie- und Knochenstoffwechsel beteiligt; ein Mangel ist bei üblicher Ernährung selten.' },
      { name: 'Verbraucherzentrale – Magnesium beim Sport: Sinnvoll gegen Wadenkrämpfe?', url: 'https://www.verbraucherzentrale.de/wissen/lebensmittel/nahrungsergaenzungsmittel/magnesium-beim-sport-sinnvoll-gegen-wadenkraempfe-13354', gelesen: '2026-12-03', aussage: 'Über Schweiß geht wenig Magnesium verloren, bei hoher Eiweißaufnahme kann mehr über den Urin ausgeschieden werden; eine Wirkung gegen Krämpfe ist nicht belegt; aus Lebensmitteln droht keine Überversorgung, Präparate können Durchfall auslösen.' },
      { name: 'EFSA – Overview on Tolerable Upper Intake Levels (Version 11, August 2025)', url: 'https://www.efsa.europa.eu/sites/default/files/2024-05/ul-summary-report.pdf', gelesen: '2026-12-03', aussage: 'Die Höchstmenge für Magnesium gilt nur für leicht lösliche Magnesiumsalze und Verbindungen in Nahrungsergänzungsmitteln, Wasser oder als Zusatz, nicht für natürlich enthaltenes Magnesium.' }
    ]
  },
  phosphor: {
    name: 'Phosphor',
    wofuer: 'Phosphor, im Körper fast immer als Phosphat, wird zum Aufbau von Knochen, Zähnen und Zellmembranen gebraucht und ist an vielen Stoffwechselvorgängen beteiligt.',
    relevant: 'Weil praktisch alle Lebensmittel Phosphor enthalten, ist ein Mangel durch die Ernährung laut DGE sehr selten. Wichtig ist eher das Zusammenspiel mit Calcium.',
    zuviel_zuwenig: 'Eine zu hohe Zufuhr hat laut DGE nachteilige Effekte; sie hängt oft mit Phosphatzusätzen in verarbeiteten Lebensmitteln oder koffeinhaltigen Limonaden zusammen. Eine Obergrenze hat die EFSA nicht abgeleitet. Bei Beschwerden: Hausarztpraxis.',
    nico: 'Phosphor ist ein Baustein für Knochen und Zähne.',
    quellen: [
      { name: 'DGE – Referenzwerte Phosphor', url: 'https://www.dge.de/wissenschaft/referenzwerte/phosphor/', gelesen: '2026-12-03', aussage: 'Phosphor wird für Knochen, Zähne und Zellmembranen gebraucht; ein ernährungsbedingter Mangel ist sehr selten, eine zu hohe Zufuhr, etwa durch Phosphatzusätze, hat nachteilige Effekte; das Verhältnis zu Calcium ist wichtig.' },
      { name: 'EFSA – Overview on Tolerable Upper Intake Levels (Version 11, August 2025)', url: 'https://www.efsa.europa.eu/sites/default/files/2024-05/ul-summary-report.pdf', gelesen: '2026-12-03', aussage: 'Für Phosphor liegen keine ausreichenden Daten für eine tolerierbare Höchstmenge vor.' }
    ]
  },
  eisen: {
    name: 'Eisen',
    wofuer: 'Eisen ist ein Baustein des roten Blutfarbstoffs und damit wichtig für Blutbildung und Sauerstofftransport. Außerdem ist es an vielen Stoffwechselvorgängen beteiligt.',
    relevant: 'Bei viel Schweiß geht laut Verbraucherzentrale auch etwas Eisen verloren. Eisen aus tierischen Lebensmitteln nutzt der Körper besser; Vitamin C verbessert die Aufnahme aus pflanzlichen.',
    zuviel_zuwenig: 'Eine dauerhaft zu niedrige Zufuhr kann laut DGE die Leistungsfähigkeit mindern, die Infektanfälligkeit erhöhen und zu Blutarmut führen. Eisenpräparate gehören laut BfR in ärztliche Hand. Bei Beschwerden: Hausarztpraxis.',
    nico: 'Eisen hilft deinem Blut, Sauerstoff zu den Muskeln zu bringen.',
    quellen: [
      { name: 'DGE – Referenzwerte Eisen', url: 'https://www.dge.de/wissenschaft/referenzwerte/eisen/', gelesen: '2026-12-03', aussage: 'Eisen ist Baustein des Hämoglobins und wichtig für Blutbildung und Sauerstofftransport; dauerhaft zu wenig mindert die Leistungsfähigkeit und führt zu Blutarmut; tierisches Eisen ist besser verfügbar, Vitamin C fördert die Aufnahme.' },
      { name: 'Verbraucherzentrale – Mineralstoffverlust durch starkes Schwitzen?', url: 'https://www.verbraucherzentrale.de/faq/lebensmittel/mineralstoffverlust-durch-starkes-schwitzen-22601', gelesen: '2026-12-03', aussage: 'Bei starkem Schwitzen gehen auch Eisen, Zink und Kupfer verloren; Verordnung und Dosierung von Eisenpräparaten sollten laut BfR Ärztinnen und Ärzten vorbehalten sein.' }
    ]
  },
  zink: {
    name: 'Zink',
    wofuer: 'Zink ist Bestandteil vieler Enzyme und Eiweiße und an Zellwachstum, Wundheilung und Immunsystem beteiligt. Der Körper hat keinen eigentlichen Speicher dafür.',
    relevant: 'Bei viel Schweiß geht laut Verbraucherzentrale auch etwas Zink verloren. Phytat aus Vollkorn und Hülsenfrüchten hemmt die Aufnahme; tierisches Eiweiß in derselben Mahlzeit verbessert sie.',
    zuviel_zuwenig: 'Ein Mangel kann laut DGE unter anderem mit Hautproblemen, Wundheilungsstörungen und höherer Infektanfälligkeit einhergehen. Für die Gesamtzufuhr hat die EFSA eine Obergrenze festgelegt. Bei Beschwerden: Hausarztpraxis.',
    nico: 'Zink hilft beim Heilen von Wunden und bei der Abwehr.',
    quellen: [
      { name: 'DGE – Referenzwerte Zink', url: 'https://www.dge.de/wissenschaft/referenzwerte/zink/', gelesen: '2026-12-03', aussage: 'Zink ist an Zellwachstum, Wundheilung und Immunsystem beteiligt und hat keine klassischen Speicher; Phytat hemmt die Aufnahme, tierisches Protein verbessert sie.' },
      { name: 'Verbraucherzentrale – Mineralstoffverlust durch starkes Schwitzen?', url: 'https://www.verbraucherzentrale.de/faq/lebensmittel/mineralstoffverlust-durch-starkes-schwitzen-22601', gelesen: '2026-12-03', aussage: 'Bei starkem Schwitzen geht auch Zink verloren.' },
      { name: 'EFSA – Overview on Tolerable Upper Intake Levels (Version 11, August 2025)', url: 'https://www.efsa.europa.eu/sites/default/files/2024-05/ul-summary-report.pdf', gelesen: '2026-12-03', aussage: 'Für Zink gibt es eine tolerierbare Höchstmenge für Erwachsene, bezogen auf die Gesamtzufuhr.' }
    ]
  },
  iod: {
    name: 'Jod',
    wofuer: 'Jod ist ein Bestandteil der Schilddrüsenhormone. Diese steuern unter anderem den Energiestoffwechsel, die Körpertemperatur sowie Zellteilung und Wachstum.',
    relevant: 'Laut DGE besteht in Deutschland bei vielen Erwachsenen ein Risiko für eine zu geringe Jodzufuhr. Die DGE rät deshalb, in der Küche Jodsalz zu verwenden.',
    zuviel_zuwenig: 'Ein Mangel zeigt sich oft unspezifisch, etwa mit Müdigkeit; ein sichtbares Zeichen kann ein Kropf sein. Für die Gesamtzufuhr hat die EFSA eine Obergrenze festgelegt. Bei Beschwerden: Hausarztpraxis.',
    nico: 'Jod braucht deine Schilddrüse, die viele Abläufe im Körper steuert.',
    quellen: [
      { name: 'DGE – Referenzwerte Jod', url: 'https://www.dge.de/wissenschaft/referenzwerte/jod/', gelesen: '2026-12-03', aussage: 'Jod ist Bestandteil der Schilddrüsenhormone; ein relevanter Teil der Erwachsenen hat ein Risiko für eine zu geringe Zufuhr; Zeichen eines Mangels sind unter anderem Müdigkeit und Kropf; Jodsalz wird empfohlen.' },
      { name: 'EFSA – Overview on Tolerable Upper Intake Levels (Version 11, August 2025)', url: 'https://www.efsa.europa.eu/sites/default/files/2024-05/ul-summary-report.pdf', gelesen: '2026-12-03', aussage: 'Für Jod gibt es eine tolerierbare Höchstmenge für Erwachsene, bezogen auf die Gesamtzufuhr.' }
    ]
  },
  vit_a: {
    name: 'Vitamin A',
    wofuer: 'Vitamin A ist wichtig für das Sehen, die Immunabwehr und die Entwicklung von Zellen. Seine pflanzlichen Vorstufen (Carotinoide) wirken zusätzlich antioxidativ.',
    relevant: 'Vitamin A ist fettlöslich: Die pflanzlichen Vorstufen nimmt dein Körper besser auf, wenn etwas Fett mit im Essen ist.',
    zuviel_zuwenig: 'Die EFSA-Obergrenze gilt nur für fertiges Vitamin A (Retinol), nicht für die pflanzlichen Vorstufen. Besonders reich an fertigem Vitamin A ist vor allem Leber. Bei Beschwerden: Hausarztpraxis.',
    nico: 'Vitamin A hilft deinen Augen beim Sehen.',
    quellen: [
      { name: 'DGE – Referenzwerte Vitamin A', url: 'https://www.dge.de/wissenschaft/referenzwerte/vitamin-a/', gelesen: '2026-12-03', aussage: 'Vitamin A ist wichtig für Sehen, Immunabwehr, Zelldifferenzierung und Embryonalentwicklung; Provitamin-A-Carotinoide wirken antioxidativ und sollten mit etwas Fett aufgenommen werden; Leber ist sehr vitamin-A-reich.' },
      { name: 'EFSA – Overview on Tolerable Upper Intake Levels (Version 11, August 2025)', url: 'https://www.efsa.europa.eu/sites/default/files/2024-05/ul-summary-report.pdf', gelesen: '2026-12-03', aussage: 'Die Höchstmenge für Vitamin A gilt nur für vorgeformtes Vitamin A (Retinol und Retinylester); für Beta-Carotin wurde keine abgeleitet.' }
    ]
  },
  vit_d: {
    name: 'Vitamin D',
    wofuer: 'Vitamin D regelt den Calcium- und Phosphatstoffwechsel und trägt so zu stabilen Knochen bei. Es ist außerdem an Muskelkraft und Immunsystem beteiligt.',
    relevant: 'Für dein Training zählen Muskeln und Knochen, und beide hängen auch mit Vitamin D zusammen. Regelmäßige Bewegung im Freien unterstützt laut BfR eine gute Versorgung.',
    zuviel_zuwenig: 'Den größten Teil bildet deine Haut selbst, wenn Sonnenlicht (UVB) auf sie fällt; über Lebensmittel kommt nur wenig. Eine niedrige Zahl hier in der App ist deshalb normal und sagt wenig über deine Versorgung. Im Winterhalbjahr reicht die Sonne in Deutschland dafür kaum, dann greift der Körper auf Speicher zurück. Durch Sonne entsteht kein Zuviel; das ist nur über sehr hohe Mengen zum Einnehmen möglich und kann den Calciumspiegel im Blut erhöhen. Bei Beschwerden: Hausarztpraxis.',
    nico: 'Vitamin D macht deine Knochen stark und entsteht vor allem durch Sonne auf der Haut.',
    quellen: [
      { name: 'DGE – Referenzwerte Vitamin D', url: 'https://www.dge.de/wissenschaft/referenzwerte/vitamin-d/', gelesen: '2026-12-03', aussage: 'Vitamin D reguliert Calcium- und Phosphatstoffwechsel und ist an Muskelkraft und Immunsystem beteiligt; die Hauptversorgung erfolgt über die Bildung in der Haut durch Sonnenlicht, die Zufuhr über Lebensmittel ist gering; der Referenzwert gilt bei fehlender Eigensynthese.' },
      { name: 'BfR – Vitamin D: sun and exercise promote a good supply (FAQ, 30.12.2025)', url: 'https://www.bfr.bund.de/en/service/frequently-asked-questions/topic/vitamin-d-sun-and-exercise-promote-a-good-supply/', gelesen: '2026-12-03', aussage: 'Die Haut bildet Vitamin D unter UVB-Licht; im Winterhalbjahr reicht die Sonne in Deutschland nicht, der Körper nutzt Speicher; durch Sonne ist keine Überdosierung möglich, nur durch hohe orale Zufuhr, die den Calciumspiegel erhöhen kann; Bewegung im Freien unterstützt die Versorgung.' },
      { name: 'EFSA – Overview on Tolerable Upper Intake Levels (Version 11, August 2025)', url: 'https://www.efsa.europa.eu/sites/default/files/2024-05/ul-summary-report.pdf', gelesen: '2026-12-03', aussage: 'Für Vitamin D gibt es eine tolerierbare Höchstmenge für Erwachsene.' }
    ]
  },
  vit_e: {
    name: 'Vitamin E',
    wofuer: 'Vitamin E ist ein fettlösliches Antioxidans. Es schützt vor allem ungesättigte Fettsäuren, beugt Zellschäden vor und stabilisiert die Zellmembranen.',
    relevant: 'Vitamin E wird mit der normalen Ernährung meist ausreichend aufgenommen und vor allem im Fettgewebe gespeichert. Die Zeile dient dir vor allem zur Orientierung.',
    zuviel_zuwenig: 'Ein Mangel ist laut DGE sehr selten. Die EFSA hat eine Obergrenze für die Gesamtzufuhr festgelegt, die derzeit überprüft wird. Bei Beschwerden: Hausarztpraxis.',
    nico: 'Vitamin E schützt deine Zellen.',
    quellen: [
      { name: 'DGE – Referenzwerte Vitamin E', url: 'https://www.dge.de/wissenschaft/referenzwerte/vitamin-e/', gelesen: '2026-12-03', aussage: 'Vitamin E ist ein fettlösliches Antioxidans, schützt ungesättigte Fettsäuren und stabilisiert Zellmembranen; ein Mangel ist sehr selten.' },
      { name: 'EFSA – Overview on Tolerable Upper Intake Levels (Version 11, August 2025)', url: 'https://www.efsa.europa.eu/sites/default/files/2024-05/ul-summary-report.pdf', gelesen: '2026-12-03', aussage: 'Für Vitamin E gibt es eine tolerierbare Höchstmenge für Erwachsene; sie wird derzeit überprüft.' }
    ]
  },
  vit_k: {
    name: 'Vitamin K',
    wofuer: 'Vitamin K ist wichtig für die Blutgerinnung und den Knochenstoffwechsel.',
    relevant: 'Neben Calcium und Vitamin D spielt auch Vitamin K für deine Knochen eine Rolle.',
    zuviel_zuwenig: 'Für Erwachsene beschreibt die DGE keine typischen Mangelzeichen; ein Mangelrisiko nennt sie vor allem bei Neugeborenen. Eine Obergrenze hat die EFSA nicht abgeleitet. Bei Beschwerden: Hausarztpraxis.',
    nico: 'Vitamin K sorgt dafür, dass Wunden aufhören zu bluten.',
    quellen: [
      { name: 'DGE – Referenzwerte Vitamin K', url: 'https://www.dge.de/wissenschaft/referenzwerte/vitamin-k/', gelesen: '2026-12-03', aussage: 'Vitamin K ist wichtig für Knochenstoffwechsel und Blutgerinnung; ein Mangelrisiko besteht vor allem bei gestillten Säuglingen.' },
      { name: 'EFSA – Overview on Tolerable Upper Intake Levels (Version 11, August 2025)', url: 'https://www.efsa.europa.eu/sites/default/files/2024-05/ul-summary-report.pdf', gelesen: '2026-12-03', aussage: 'Für Vitamin K liegen keine ausreichenden Daten für eine tolerierbare Höchstmenge vor.' }
    ]
  },
  vit_b1: {
    name: 'Vitamin B1 (Thiamin)',
    wofuer: 'Thiamin ist zentral dafür, dass dein Körper Energie aus Kohlenhydraten und Eiweiß gewinnt. Außerdem ist es an der Reizweiterleitung im Nervensystem beteiligt.',
    relevant: 'Wer viel trainiert und isst, setzt viel Energie um, und dabei hilft Thiamin. Es ist wasserlöslich und wird kaum gespeichert, deshalb zählt die regelmäßige Zufuhr.',
    zuviel_zuwenig: 'Ein Mangel tritt in Deutschland laut DGE meist nur infolge von Krankheiten oder bei viel Alkohol auf. Eine Obergrenze hat die EFSA nicht abgeleitet. Bei Beschwerden: Hausarztpraxis.',
    nico: 'Vitamin B1 hilft, aus Essen Energie zu machen.',
    quellen: [
      { name: 'DGE – Referenzwerte Thiamin', url: 'https://www.dge.de/wissenschaft/referenzwerte/thiamin/', gelesen: '2026-12-03', aussage: 'Thiamin ist zentral für die Energiegewinnung aus Kohlenhydraten und Proteinen und an der Reizweiterleitung beteiligt; es wird kaum gespeichert; ein Mangel tritt meist infolge von Krankheiten oder Alkoholmissbrauch auf.' },
      { name: 'EFSA – Overview on Tolerable Upper Intake Levels (Version 11, August 2025)', url: 'https://www.efsa.europa.eu/sites/default/files/2024-05/ul-summary-report.pdf', gelesen: '2026-12-03', aussage: 'Für Vitamin B1 liegen keine ausreichenden Daten für eine tolerierbare Höchstmenge vor.' }
    ]
  },
  vit_b2: {
    name: 'Vitamin B2 (Riboflavin)',
    wofuer: 'Riboflavin ist als Teil von Enzymen an vielen Reaktionen beteiligt, etwa am Energie- und Eiweißstoffwechsel und am Zellwachstum.',
    relevant: 'Es unterstützt den Stoffwechsel von Energie und Eiweiß, und beides ist bei Training und eiweißreicher Kost gefragt.',
    zuviel_zuwenig: 'Ein Mangel geht laut DGE meist mit weiteren Nährstofflücken einher; typisch sind zum Beispiel eingerissene Mundwinkel oder Entzündungen im Mund. Eine Obergrenze hat die EFSA nicht abgeleitet. Bei Beschwerden: Hausarztpraxis.',
    nico: 'Vitamin B2 hilft bei der Verwertung von Energie und Eiweiß.',
    quellen: [
      { name: 'DGE – Referenzwerte Riboflavin', url: 'https://www.dge.de/wissenschaft/referenzwerte/riboflavin/', gelesen: '2026-12-03', aussage: 'Riboflavin ist als Enzymbestandteil an Zellwachstum sowie Energie- und Eiweißstoffwechsel beteiligt; ein Mangel geht meist mit weiteren Defiziten einher, typisch sind Entzündungen im Mund und eingerissene Mundwinkel.' },
      { name: 'EFSA – Overview on Tolerable Upper Intake Levels (Version 11, August 2025)', url: 'https://www.efsa.europa.eu/sites/default/files/2024-05/ul-summary-report.pdf', gelesen: '2026-12-03', aussage: 'Für Vitamin B2 liegen keine ausreichenden Daten für eine tolerierbare Höchstmenge vor.' }
    ]
  },
  niacin: {
    name: 'Niacin',
    wofuer: 'Niacin unterstützt den Auf- und Abbau von Kohlenhydraten, Fettsäuren und Aminosäuren sowie den Energiestoffwechsel und ist bedeutend für die Zellteilung. Der Körper kann es auch aus der Aminosäure Tryptophan bilden.',
    relevant: 'Weil dein Körper Niacin teilweise aus einem Eiweißbaustein herstellen kann, trägt eiweißreiche Kost mit zur Versorgung bei.',
    zuviel_zuwenig: 'Ein Mangel ist in Deutschland laut DGE selten und hängt meist mit Krankheiten oder Alkohol zusammen. Die EFSA-Obergrenzen betreffen die isolierten Formen Nicotinsäure und Nicotinamid. Bei Beschwerden: Hausarztpraxis.',
    nico: 'Niacin hilft deinem Körper, Energie aus dem Essen zu gewinnen.',
    quellen: [
      { name: 'DGE – Referenzwerte Niacin', url: 'https://www.dge.de/wissenschaft/referenzwerte/niacin/', gelesen: '2026-12-03', aussage: 'Niacin unterstützt Kohlenhydrat-, Fettsäure-, Aminosäure- und Energiestoffwechsel sowie die Zellteilung und kann aus Tryptophan gebildet werden; ein Mangel ist selten und krankheitsbedingt.' },
      { name: 'EFSA – Overview on Tolerable Upper Intake Levels (Version 11, August 2025)', url: 'https://www.efsa.europa.eu/sites/default/files/2024-05/ul-summary-report.pdf', gelesen: '2026-12-03', aussage: 'Höchstmengen für Niacin sind getrennt für Nicotinsäure und Nicotinamid festgelegt.' }
    ]
  },
  vit_b6: {
    name: 'Vitamin B6',
    wofuer: 'Vitamin B6 ist am Stoffwechsel von Aminosäuren und Kohlenhydraten beteiligt und hilft bei der Bildung von Botenstoffen.',
    relevant: 'B6 wird für die Verwertung von Eiweißbausteinen gebraucht, also genau dort, wo bei Kraftsport und eiweißreicher Kost viel passiert.',
    zuviel_zuwenig: 'Ein Mangel ist laut DGE selten und tritt meist zusammen mit anderen B-Vitamin-Lücken auf. Für die Gesamtzufuhr hat die EFSA eine Obergrenze festgelegt. Bei Beschwerden: Hausarztpraxis.',
    nico: 'Vitamin B6 hilft deinem Körper, Eiweiß zu verwerten.',
    quellen: [
      { name: 'DGE – Referenzwerte Vitamin B6', url: 'https://www.dge.de/wissenschaft/referenzwerte/vitamin-b6/', gelesen: '2026-12-03', aussage: 'Vitamin B6 ist am Aminosäure-, Kohlenhydrat- und Homocysteinstoffwechsel und an der Bildung von Botenstoffen beteiligt; ein Mangel ist selten und meist mit anderen B-Vitamin-Defiziten verbunden.' },
      { name: 'EFSA – Overview on Tolerable Upper Intake Levels (Version 11, August 2025)', url: 'https://www.efsa.europa.eu/sites/default/files/2024-05/ul-summary-report.pdf', gelesen: '2026-12-03', aussage: 'Für Vitamin B6 gibt es eine tolerierbare Höchstmenge für Erwachsene.' }
    ]
  },
  folat: {
    name: 'Folat',
    wofuer: 'Folat ist an Zellteilung und Zellwachstum beteiligt und spielt eine Rolle bei der Blutbildung.',
    relevant: 'Dein Körper erneuert ständig Zellen, etwa im Blut, und dafür wird Folat gebraucht.',
    zuviel_zuwenig: 'Bei einem Mangel sind vor allem Zellteilung und Wachstum gestört. Die EFSA-Obergrenze gilt nur für zugesetzte, synthetische Formen wie Folsäure, nicht für natürliches Folat aus Lebensmitteln. Bei Beschwerden: Hausarztpraxis.',
    nico: 'Folat hilft deinem Körper, neue Zellen zu bilden.',
    quellen: [
      { name: 'DGE – Referenzwerte Folat', url: 'https://www.dge.de/wissenschaft/referenzwerte/folat/', gelesen: '2026-12-03', aussage: 'Folat ist an Zellteilung, Zellwachstum und Blutbildung beteiligt; bei Mangel sind vor allem Zellteilungs- und Wachstumsprozesse gestört.' },
      { name: 'EFSA – Overview on Tolerable Upper Intake Levels (Version 11, August 2025)', url: 'https://www.efsa.europa.eu/sites/default/files/2024-05/ul-summary-report.pdf', gelesen: '2026-12-03', aussage: 'Die Höchstmenge für Folat gilt nur für zugesetzte bzw. in Nahrungsergänzungsmitteln verwendete synthetische Formen, nicht für natürlich enthaltenes Folat.' }
    ]
  },
  vit_b12: {
    name: 'Vitamin B12',
    wofuer: 'Vitamin B12 ist am Fett- und Aminosäurestoffwechsel beteiligt und zusammen mit Folat wichtig für die Blutbildung und die Bildung von Erbgut.',
    relevant: 'Nennenswerte Mengen gibt es nur in tierischen Lebensmitteln. Wenn du überwiegend pflanzlich isst, lohnt ein Blick auf diese Zeile.',
    zuviel_zuwenig: 'Schädliche Wirkungen hat die EFSA für Vitamin B12 nicht festgestellt und keine Obergrenze abgeleitet. Bei rein pflanzlicher Ernährung reicht die Zufuhr über Lebensmittel laut DGE nicht aus. Bei Beschwerden: Hausarztpraxis.',
    nico: 'Vitamin B12 hilft deinem Körper, Blut zu bilden.',
    quellen: [
      { name: 'DGE – Referenzwerte Vitamin B12', url: 'https://www.dge.de/wissenschaft/referenzwerte/vitamin-b12/', gelesen: '2026-12-03', aussage: 'Vitamin B12 ist an Fett- und Aminosäurestoffwechsel beteiligt und mit Folat bedeutsam für Blutbildung und DNA-Synthese; relevante Mengen gibt es nur in tierischen Lebensmitteln, bei veganer Ernährung reicht die Zufuhr über Lebensmittel nicht.' },
      { name: 'EFSA – Overview on Tolerable Upper Intake Levels (Version 11, August 2025)', url: 'https://www.efsa.europa.eu/sites/default/files/2024-05/ul-summary-report.pdf', gelesen: '2026-12-03', aussage: 'Für Vitamin B12 sind keine schädlichen Wirkungen definiert, eine Höchstmenge wurde nicht abgeleitet.' }
    ]
  },
  vit_c: {
    name: 'Vitamin C',
    wofuer: 'Vitamin C ist wichtig für den Aufbau von Knochen, Zähnen und Bindegewebe und schützt als Antioxidans vor Zellschäden. Außerdem verbessert es die Aufnahme von Eisen aus pflanzlichen Lebensmitteln.',
    relevant: 'Dein Bindegewebe wird beim Training mitbelastet, und Vitamin C ist an seinem Aufbau beteiligt. Zusammen mit pflanzlichen Eisenquellen gegessen, verbessert es zudem die Eisenaufnahme.',
    zuviel_zuwenig: 'Ein Mangel kommt laut DGE in Industrieländern praktisch nicht mehr vor. Beim Rauchen, bei Infekten oder chronischem Stress steigt der Bedarf. Eine Obergrenze hat die EFSA nicht abgeleitet. Bei Beschwerden: Hausarztpraxis.',
    nico: 'Vitamin C hilft beim Aufbau von Knochen, Zähnen und Bindegewebe.',
    quellen: [
      { name: 'DGE – Referenzwerte Vitamin C', url: 'https://www.dge.de/wissenschaft/referenzwerte/vitamin-c/', gelesen: '2026-12-03', aussage: 'Vitamin C ist wichtig für Knochen, Zähne und Bindegewebe und wirkt antioxidativ; ein Mangel kommt in Industrieländern praktisch nicht vor; Rauchen, Infektionen und chronischer Stress erhöhen den Bedarf.' },
      { name: 'DGE – Referenzwerte Eisen', url: 'https://www.dge.de/wissenschaft/referenzwerte/eisen/', gelesen: '2026-12-03', aussage: 'Vitamin C verbessert die Aufnahme von Eisen aus pflanzlichen Lebensmitteln.' },
      { name: 'EFSA – Overview on Tolerable Upper Intake Levels (Version 11, August 2025)', url: 'https://www.efsa.europa.eu/sites/default/files/2024-05/ul-summary-report.pdf', gelesen: '2026-12-03', aussage: 'Für Vitamin C liegen keine ausreichenden Daten für eine tolerierbare Höchstmenge vor.' }
    ]
  },
  kupfer: {
    name: 'Kupfer',
    wofuer: 'Kupfer ist Bestandteil von Enzymen und am Eisenstoffwechsel beteiligt.',
    relevant: 'Bei viel Schweiß geht laut Verbraucherzentrale neben Eisen und Zink auch etwas Kupfer verloren.',
    zuviel_zuwenig: 'Typische Zeichen für zu wenig oder zu viel nennt die DGE nicht. Für Erwachsene hat die EFSA eine Obergrenze festgelegt. Bei Beschwerden: Hausarztpraxis.',
    nico: 'Kupfer hilft deinem Körper, Eisen richtig zu nutzen.',
    quellen: [
      { name: 'DGE – Referenzwerte Kupfer, Mangan, Chrom, Molybdän', url: 'https://www.dge.de/wissenschaft/referenzwerte/kupfer-mangan-chrom-molybdaen/', gelesen: '2026-12-03', aussage: 'Kupfer ist Bestandteil von Enzymen und am Eisenstoffwechsel beteiligt; die Werte sind Schätzwerte.' },
      { name: 'Verbraucherzentrale – Mineralstoffverlust durch starkes Schwitzen?', url: 'https://www.verbraucherzentrale.de/faq/lebensmittel/mineralstoffverlust-durch-starkes-schwitzen-22601', gelesen: '2026-12-03', aussage: 'Bei starkem Schwitzen geht auch Kupfer verloren.' },
      { name: 'EFSA – Overview on Tolerable Upper Intake Levels (Version 11, August 2025)', url: 'https://www.efsa.europa.eu/sites/default/files/2024-05/ul-summary-report.pdf', gelesen: '2026-12-03', aussage: 'Für Kupfer gibt es eine tolerierbare Höchstmenge für Erwachsene.' }
    ]
  },
  mangan: {
    name: 'Mangan',
    wofuer: 'Mangan wird für den Aufbau und Erhalt von Knorpel und Knochen gebraucht.',
    relevant: 'Knorpel und Knochen werden beim Krafttraining belastet, und Mangan gehört zu ihren Bausteinen.',
    zuviel_zuwenig: 'Typische Zeichen für zu wenig oder zu viel nennt die DGE nicht. Statt einer Obergrenze hat die EFSA eine als sicher geltende Zufuhrmenge festgelegt. Bei Beschwerden: Hausarztpraxis.',
    nico: 'Mangan hilft beim Aufbau von Knorpel und Knochen.',
    quellen: [
      { name: 'DGE – Referenzwerte Kupfer, Mangan, Chrom, Molybdän', url: 'https://www.dge.de/wissenschaft/referenzwerte/kupfer-mangan-chrom-molybdaen/', gelesen: '2026-12-03', aussage: 'Mangan wird für Aufbau und Erhalt von Knorpel und Knochen benötigt; die Werte sind Schätzwerte.' },
      { name: 'EFSA – Overview on Tolerable Upper Intake Levels (Version 11, August 2025)', url: 'https://www.efsa.europa.eu/sites/default/files/2024-05/ul-summary-report.pdf', gelesen: '2026-12-03', aussage: 'Für Mangan reichten die Daten nicht für eine Höchstmenge; stattdessen wurde ein sicheres Zufuhrniveau festgelegt.' }
    ]
  },
  pantothen: {
    name: 'Pantothensäure',
    wofuer: 'Pantothensäure ist am Abbau von Fetten, Kohlenhydraten und Aminosäuren sowie am Aufbau von Fettsäuren und Cholesterin beteiligt.',
    relevant: 'Sie hilft, Energie aus allen drei Hauptnährstoffen nutzbar zu machen. Da sie in fast allen Lebensmitteln vorkommt, ist sie selten ein Thema.',
    zuviel_zuwenig: 'Bei Mischkost wurde laut DGE bisher kein Mangel beobachtet. Eine Obergrenze hat die EFSA nicht abgeleitet. Bei Beschwerden: Hausarztpraxis.',
    nico: 'Pantothensäure hilft, aus Essen Energie zu machen.',
    quellen: [
      { name: 'DGE – Referenzwerte Pantothensäure', url: 'https://www.dge.de/wissenschaft/referenzwerte/pantothensaeure/', gelesen: '2026-12-03', aussage: 'Pantothensäure ist am Abbau von Fetten, Kohlenhydraten und Aminosäuren sowie am Aufbau von Cholesterin und Fettsäuren beteiligt; bei Mischkost wurde kein Mangel beobachtet.' },
      { name: 'EFSA – Overview on Tolerable Upper Intake Levels (Version 11, August 2025)', url: 'https://www.efsa.europa.eu/sites/default/files/2024-05/ul-summary-report.pdf', gelesen: '2026-12-03', aussage: 'Für Pantothensäure liegen keine ausreichenden Daten für eine tolerierbare Höchstmenge vor.' }
    ]
  },
  biotin: {
    name: 'Biotin',
    wofuer: 'Biotin ist am Energie-, Fett- und Kohlenhydratstoffwechsel beteiligt, außerdem an Zellwachstum und der Reparatur des Erbguts.',
    relevant: 'Wie die anderen B-Vitamine hilft Biotin, Energie aus dem Essen zu nutzen. Ein Mangel ist laut DGE selten.',
    zuviel_zuwenig: 'Ein Mangel tritt laut DGE vor allem bei sehr einseitiger Ernährung auf, etwa wenn viel rohes Eiklar gegessen wird; mögliche Zeichen sind Hautveränderungen und Haarausfall. Eine Obergrenze hat die EFSA nicht abgeleitet. Bei Beschwerden: Hausarztpraxis.',
    nico: 'Biotin hilft deinem Körper, Energie aus dem Essen zu nutzen.',
    quellen: [
      { name: 'DGE – Referenzwerte Biotin', url: 'https://www.dge.de/wissenschaft/referenzwerte/biotin/', gelesen: '2026-12-03', aussage: 'Biotin ist an Energie-, Fett- und Kohlenhydratstoffwechsel, Zellwachstum und DNA-Reparatur beteiligt; ein Mangel ist selten, etwa bei viel rohem Eiklar, und kann sich an Haut und Haaren zeigen.' },
      { name: 'EFSA – Overview on Tolerable Upper Intake Levels (Version 11, August 2025)', url: 'https://www.efsa.europa.eu/sites/default/files/2024-05/ul-summary-report.pdf', gelesen: '2026-12-03', aussage: 'Für Biotin liegen keine ausreichenden Daten für eine tolerierbare Höchstmenge vor.' }
    ]
  }
};
