/* Service Worker: macht die App offline nutzbar. Speichert nur App-Dateien und den öffentlichen Katalog –
   persönliche Daten liegen im localStorage und werden hier nie zwischengespeichert.
   Update-Verfahren:
   - Die App startet immer aus dem Offline-Speicher dieser Version (schnell, offline, alle Dateien passen zusammen).
   - Eine neue Version wird im Hintergrund vollständig geladen und wartet dann. Aktiv wird sie erst,
     wenn die Seite „aktivieren“ schickt (Knopf „Jetzt aktualisieren“) oder wenn die App ganz geschlossen war. */
const VERSION = '202612041912';
const CACHE = 'kochschule-' + VERSION;
const DATEIEN = ['./', 'index.html', 'app.css', 'ernaehrung.js', 'rezepte.js', 'tracking.js', 'training.js', 'coach.js', 'mentality.js', 'nico.js', 'begleiter.js', 'app.js', 'data/katalog.js', 'data/katalog-rezepte.js', 'data/katalog-rezepte-2.js', 'data/katalog-zutaten.js', 'data/baukasten.js', 'data/naehrstoff-wissen.js', 'data/auswaerts.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'icons/logo.svg'];
// Rezeptfotos (vom Build eingetragen, nur mit Lizenznachweis). Sie werden NICHT alle vorab gespeichert, sondern beim Ansehen
// bzw. für ausgewählte Rezepte in einem eigenen Bild-Speicher, der Updates überdauert.
const BILD_CACHE = 'fitomat-bilder'; const BILD_MAX = 120;
const BILDER = ['bilder/rez-adas-polo.jpg', 'bilder/rez-agedashi-tofu.jpg', 'bilder/rez-alfajores-de-maicena.jpg', 'bilder/rez-amok-trey.jpg', 'bilder/rez-apfelkuchen-versunken.jpg', 'bilder/rez-apple-crumble.jpg', 'bilder/rez-arepa-domino.jpg', 'bilder/rez-arroz-con-pollo.jpg', 'bilder/rez-ayam-masak-merah.jpg', 'bilder/rez-baba-ghanoush.jpg', 'bilder/rez-badrijani-nigvzit.jpg', 'bilder/rez-baked-beans.jpg', 'bilder/rez-bananenbrot.jpg', 'bilder/rez-bananen-hafer-pfannkuchen.jpg', 'bilder/rez-bechamelsauce.jpg', 'bilder/rez-beef-chow-fun.jpg', 'bilder/rez-besan-chilla.jpg', 'bilder/rez-bibimbap-rinderhack.jpg', 'bilder/rez-bobotie.jpg', 'bilder/rez-bo-luc-lac.jpg', 'bilder/rez-brathaehnchen.jpg', 'bilder/rez-breakfast-burrito.jpg', 'bilder/rez-brownies.jpg', 'bilder/rez-bumbu-kacang.jpg', 'bilder/rez-burrito-bowl-haehnchen.jpg', 'bilder/rez-caesar-salad.jpg', 'bilder/rez-ca-kho.jpg', 'bilder/rez-carne-alla-pizzaiola.jpg', 'bilder/rez-chana-masala.jpg', 'bilder/rez-chicken-adobo.jpg', 'bilder/rez-chicken-karahi.jpg', 'bilder/rez-chicken-momos-tomaten-achar.jpg', 'bilder/rez-chicken-nanban.jpg', 'bilder/rez-chicken-tinola.jpg', 'bilder/rez-chili-con-carne.jpg', 'bilder/rez-chimichurri.jpg', 'bilder/rez-choriatiki.jpg', 'bilder/rez-cilbir.jpg', 'bilder/rez-cong-bao-niurou.jpg', 'bilder/rez-congee-mit-haehnchen.jpg', 'bilder/rez-cornbread.jpg', 'bilder/rez-creme-brulee.jpg', 'bilder/rez-cremige-polenta.jpg', 'bilder/rez-curry-hirse-bowl.jpg', 'bilder/rez-curry-laksa.jpg', 'bilder/rez-dakgalbi.jpg', 'bilder/rez-dal-rote-linsen.jpg', 'bilder/rez-dan-bing.jpg', 'bilder/rez-dan-dan-nudeln-rind.jpg', 'bilder/rez-dau-sot-ca-chua.jpg', 'bilder/rez-dorayaki.jpg', 'bilder/rez-dubu-jorim.jpg', 'bilder/rez-energy-balls.jpg', 'bilder/rez-erbsensuppe-minze.jpg', 'bilder/rez-espinacas-con-garbanzos.jpg', 'bilder/rez-ezme.jpg', 'bilder/rez-falafel-tahin.jpg', 'bilder/rez-fischcurry-indisch.jpg', 'bilder/rez-fisch-tacos.jpg', 'bilder/rez-focaccia.jpg', 'bilder/rez-frittata-zucchini-ricotta.jpg', 'bilder/rez-ful-medames.jpg', 'bilder/rez-gado-gado.jpg', 'bilder/rez-gai-satay.jpg', 'bilder/rez-gambas-al-ajillo.jpg', 'bilder/rez-garnelen-orzo.jpg', 'bilder/rez-gazpacho.jpg', 'bilder/rez-gebratener-reis-ei.jpg', 'bilder/rez-gedaempfter-fisch-ingwer.jpg', 'bilder/rez-gefuellte-eier.jpg', 'bilder/rez-gefuellte-zucchini-lammhack.jpg', 'bilder/rez-geroestete-kichererbsen.jpg', 'bilder/rez-gigantes-plaki.jpg', 'bilder/rez-goezleme-feta-petersilie.jpg', 'bilder/rez-gougeres.jpg', 'bilder/rez-granola.jpg', 'bilder/rez-gratin-dauphinois.jpg', 'bilder/rez-griessbrei.jpg', 'bilder/rez-gruenes-curry-tofu.jpg', 'bilder/rez-guacamole.jpg', 'bilder/rez-gyeran-jjim.jpg', 'bilder/rez-gyoza-haehnchen.jpg', 'bilder/rez-gyudon.jpg', 'bilder/rez-haehnchen-fajitas.jpg', 'bilder/rez-haehnchen-gnocchi-pfanne.jpg', 'bilder/rez-haehnchen-piccata.jpg', 'bilder/rez-haehnchen-shawarma-bowl.jpg', 'bilder/rez-hainanese-chicken-rice.jpg', 'bilder/rez-hambagu.jpg', 'bilder/rez-hari-chutney.jpg', 'bilder/rez-honig-knoblauch-haehnchen.jpg', 'bilder/rez-hotteok.jpg', 'bilder/rez-huehnerfrikassee.jpg', 'bilder/rez-huehner-graupen-eintopf.jpg', 'bilder/rez-huenkar-begendi.jpg', 'bilder/rez-huevos-rancheros.jpg', 'bilder/rez-hummus.jpg', 'bilder/rez-imam-bayildi.jpg', 'bilder/rez-insalata-tonno-fagioli.jpg', 'bilder/rez-jakobsmuscheln-erbsenpueree.jpg', 'bilder/rez-japchae-rind.jpg', 'bilder/rez-jerk-chicken.jpg', 'bilder/rez-joghurt-bark.jpg', 'bilder/rez-kabeljau-papillote.jpg', 'bilder/rez-kabeljau-weisse-bohnen.jpg', 'bilder/rez-kaesekuchen.jpg', 'bilder/rez-kaese-scones-schnittlauch.jpg', 'bilder/rez-kaiserschmarren.jpg', 'bilder/rez-kari-ayam.jpg', 'bilder/rez-katsu-curry-haehnchen.jpg', 'bilder/rez-keema-matar.jpg', 'bilder/rez-kenchinjiru.jpg', 'bilder/rez-kerala-egg-roast.jpg', 'bilder/rez-kimbap-thunfisch.jpg', 'bilder/rez-kimchi-bokkeumbap.jpg', 'bilder/rez-kiymali-ispanak.jpg', 'bilder/rez-kluai-buat-chi.jpg', 'bilder/rez-koefte-bulgur-pilav.jpg', 'bilder/rez-kottu-roti.jpg', 'bilder/rez-kuerbissuppe.jpg', 'bilder/rez-kung-pao-haehnchen.jpg', 'bilder/rez-kuru-fasulye.jpg', 'bilder/rez-lablabi.jpg', 'bilder/rez-lachs-senf-linsen.jpg', 'bilder/rez-lahmacun-rind.jpg', 'bilder/rez-lammkarree-kraeuterkruste.jpg', 'bilder/rez-lamm-tajine.jpg', 'bilder/rez-larb-gai.jpg', 'bilder/rez-lemon-posset.jpg', 'bilder/rez-linsen-cottage-pie.jpg', 'bilder/rez-linsensalat-feta.jpg', 'bilder/rez-lomo-saltado.jpg', 'bilder/rez-maafe-haehnchen.jpg', 'bilder/rez-malva-pudding.jpg', 'bilder/rez-mango-sticky-rice.jpg', 'bilder/rez-mapo-tofu-rind.jpg', 'bilder/rez-menemen.jpg', 'bilder/rez-mercimek-corbasi.jpg', 'bilder/rez-mercimek-koeftesi.jpg', 'bilder/rez-minestrone.jpg', 'bilder/rez-mini-pavlova.jpg', 'bilder/rez-mishti-doi.jpg', 'bilder/rez-misir-wot.jpg', 'bilder/rez-miso-suppe.jpg', 'bilder/rez-mohinga.jpg', 'bilder/rez-moqueca.jpg', 'bilder/rez-muecver.jpg', 'bilder/rez-muhallebi-pistazien.jpg', 'bilder/rez-mujaddara.jpg', 'bilder/rez-naan-pfanne.jpg', 'bilder/rez-nasi-goreng-haehnchen.jpg', 'bilder/rez-nikujaga.jpg', 'bilder/rez-niu-rou-mian.jpg', 'bilder/rez-no-bake-cookies.jpg', 'bilder/rez-nuoc-cham.jpg', 'bilder/rez-ochazuke-lachs.jpg', 'bilder/rez-ofen-feta-kichererbsen.jpg', 'bilder/rez-ofengemuese-halloumi.jpg', 'bilder/rez-ofenlachs-kraeuterkruste.jpg', 'bilder/rez-oi-muchim.jpg', 'bilder/rez-okonomiyaki.jpg', 'bilder/rez-omelett-champignons-spinat.jpg', 'bilder/rez-onigiri-lachs.jpg', 'bilder/rez-overnight-oats.jpg', 'bilder/rez-oyakodon.jpg', 'bilder/rez-pad-krapow-gai.jpg', 'bilder/rez-pad-thai-haehnchen.jpg', 'bilder/rez-pai-huang-gua.jpg', 'bilder/rez-palak-paneer.jpg', 'bilder/rez-panna-cotta-agar.jpg', 'bilder/rez-pasta-al-tonno.jpg', 'bilder/rez-pasta-e-ceci.jpg', 'bilder/rez-pasta-haehnchen-brokkoli.jpg', 'bilder/rez-pesce-acqua-pazza.jpg', 'bilder/rez-pesto-alla-genovese.jpg', 'bilder/rez-pho-ga.jpg', 'bilder/rez-pilz-wellington.jpg', 'bilder/rez-pizza-margherita.jpg', 'bilder/rez-pizza-teglia-gemuese.jpg', 'bilder/rez-plov-mit-lamm.jpg', 'bilder/rez-pochierte-haehnchenbrust.jpg', 'bilder/rez-poire-belle-helene.jpg', 'bilder/rez-pollo-cacciatora.jpg', 'bilder/rez-pommes-puree.jpg', 'bilder/rez-porotos-granados.jpg', 'bilder/rez-porridge.jpg', 'bilder/rez-protein-mac-and-cheese.jpg', 'bilder/rez-protein-muffins-banane-quark.jpg', 'bilder/rez-psari-plaki.jpg', 'bilder/rez-putengeschnetzeltes.jpg', 'bilder/rez-quarkbroetchen.jpg', 'bilder/rez-quark-oel-pizza-thunfisch.jpg', 'bilder/rez-quark-pfannkuchen.jpg', 'bilder/rez-quesadillas-pilze.jpg', 'bilder/rez-ragu-bolognese.jpg', 'bilder/rez-rajma.jpg', 'bilder/rez-ratatouille.jpg', 'bilder/rez-ribeye.jpg', 'bilder/rez-rice-and-peas.jpg', 'bilder/rez-rindfleisch-brokkoli.jpg', 'bilder/rez-risotto-funghi.jpg', 'bilder/rez-rosmarinkartoffeln.jpg', 'bilder/rez-rote-bete-carpaccio.jpg', 'bilder/rez-rote-gruetze.jpg', 'bilder/rez-rotes-thai-curry.jpg', 'bilder/rez-saba-misoni.jpg', 'bilder/rez-salade-chevre-chaud.jpg', 'bilder/rez-salade-nicoise.jpg', 'bilder/rez-salt-pepper-tofu.jpg', 'bilder/rez-schnelle-huehner-nudelsuppe.jpg', 'bilder/rez-schwaebischer-kartoffelsalat.jpg', 'bilder/rez-seehecht-grenobloise.jpg', 'bilder/rez-seelachs-senfsauce.jpg', 'bilder/rez-seitan-gyros.jpg', 'bilder/rez-shakshuka.jpg', 'bilder/rez-sichuan-chilioel.jpg', 'bilder/rez-sinigang-na-hipon.jpg', 'bilder/rez-soba-salat.jpg', 'bilder/rez-sommerrollen-garnelen.jpg', 'bilder/rez-sopa-frijoles-negros.jpg', 'bilder/rez-soto-ayam.jpg', 'bilder/rez-steak-au-poivre.jpg', 'bilder/rez-suetlac.jpg', 'bilder/rez-sukju-namul.jpg', 'bilder/rez-sundubu-jjigae.jpg', 'bilder/rez-suya.jpg', 'bilder/rez-tabouleh.jpg', 'bilder/rez-tahu-telur.jpg', 'bilder/rez-tamago-sando.jpg', 'bilder/rez-tamagoyaki.jpg', 'bilder/rez-tam-mak-hoong.jpg', 'bilder/rez-tarte-tatin.jpg', 'bilder/rez-tavuk-sis.jpg', 'bilder/rez-tempe-goreng.jpg', 'bilder/rez-tempeh-tacos.jpg', 'bilder/rez-tempe-orek.jpg', 'bilder/rez-teriyaki-lachs.jpg', 'bilder/rez-thunfisch-frikadellen.jpg', 'bilder/rez-tiramisu-ohne-ei.jpg', 'bilder/rez-tofu-edamame-bowl.jpg', 'bilder/rez-tofu-ruehrei.jpg', 'bilder/rez-tofu-steak.jpg', 'bilder/rez-tomaten-bruschetta.jpg', 'bilder/rez-tomaten-ruehrei.jpg', 'bilder/rez-tomatensauce-hazan.jpg', 'bilder/rez-tom-kha-gai.jpg', 'bilder/rez-tori-soboro-don.jpg', 'bilder/rez-tortilla-de-patatas.jpg', 'bilder/rez-tortilla-pizza-haehnchen.jpg', 'bilder/rez-tuna-melt.jpg', 'bilder/rez-tzatziki.jpg', 'bilder/rez-vegane-protein-bolognese.jpg', 'bilder/rez-vinaigrette.jpg', 'bilder/rez-white-chicken-chili.jpg', 'bilder/rez-yam-nuea.jpg', 'bilder/rez-ziran-yangrou.jpg', 'bilder/rez-zucchini-lasagne.jpg'];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    for (const d of DATEIEN) {
      // ?v= umgeht Zwischenspeicher von Browser und CDN, damit wirklich diese Version geladen wird
      const r = await fetch(new Request(d + (d.includes('?') ? '&' : '?') + 'v=' + VERSION, { cache: 'reload' }));
      if (!r.ok) throw new Error(d + ': HTTP ' + r.status);
      await c.put(d, r);
    }
    // Nur übernehmen, wenn App, Module und Katalog wirklich zu dieser Version gehören – sonst bleibt die alte Version aktiv
    // und es wird später erneut versucht (z. B. solange eine Veröffentlichung noch in mehreren Schritten hochgeladen wird)
    const pruefe = async (d, kennung) => { const t = await (await c.match(d)).text(); if (!t.includes(kennung)) { await caches.delete(CACHE); throw new Error(d + ' gehört nicht zu Version ' + VERSION); } };
    await pruefe('app.js', "APP_BUILD = '" + VERSION + "'");
    for (const m of ['ernaehrung.js', 'rezepte.js', 'tracking.js', 'training.js', 'coach.js', 'mentality.js', 'nico.js', 'begleiter.js']) await pruefe(m, '/* Fitomat-Build ' + VERSION + ' */');
    await pruefe('data/katalog.js', '"version":"' + VERSION + '"');
    for (const k of ['data/katalog-rezepte.js', 'data/katalog-rezepte-2.js', 'data/katalog-zutaten.js']) await pruefe(k, '/* Fitomat-Katalog ' + VERSION + ' */');
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('kochschule-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('message', e => {
  const m = e.data || {};
  if (m.typ === 'aktivieren') self.skipWaiting();
  if (m.typ === 'version' && e.ports && e.ports[0]) {
    const port = e.ports[0];
    caches.open(CACHE).then(c => c.match('app.js')).then(r => r ? r.text() : '').then(t => {
      const v = t.match(/APP_VERSION = '([^']+)'/);
      port.postMessage({ build: VERSION, version: v ? v[1] : '' });
    }).catch(() => port.postMessage({ build: VERSION, version: '' }));
  }
});

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith((async () => {
    if (url.pathname.includes('/bilder/')) {   // Fotos: aus dem Bild-Speicher, sonst laden und ablegen
      const bc = await caches.open(BILD_CACHE); const t = await bc.match(req, { ignoreSearch: true }); if (t) return t;
      try { const r = await fetch(req); if (r.ok) { await bc.put(url.pathname, r.clone()); const ks = await bc.keys(); for (const k of ks.slice(0, Math.max(0, ks.length - BILD_MAX))) await bc.delete(k); } return r; } catch (err) { return Response.error(); }
    }
    if (url.pathname.endsWith('/data/bls-4.0.json')) {   // 2.41: BLS 4.0 erst bei der ersten Suche laden, danach offline aus eigenem Speicher (bleibt über Updates erhalten)
      const bc = await caches.open('fitomat-bls-4.0'); const t = await bc.match(url.pathname); if (t) return t;
      try { const r = await fetch(req); if (r.ok) await bc.put(url.pathname, r.clone()); return r; } catch (err) { return Response.error(); }
    }
    const c = await caches.open(CACHE);
    // ignoreSearch: ?profil=test und ?v= zeigen auf dieselben Dateien
    const treffer = (await c.match(req, { ignoreSearch: true })) || (req.mode === 'navigate' ? await c.match('./') : undefined);
    if (treffer) return treffer;
    try { return await fetch(req); } catch (err) { return (await c.match('index.html')) || Response.error(); }
  })());
});
