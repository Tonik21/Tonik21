/* ==========================================================================
   Tajný Ježíšek 2026 – celá logika aplikace
   Čistý JavaScript bez knihoven, bez modulů a bez načítání souborů,
   takže stránka funguje i po dvojkliku přes file://.
   ========================================================================== */
'use strict';

(function () {
  /* ------------------------------------------------------------------------
     1) KONSTANTY
     ------------------------------------------------------------------------ */

  // Všechny klíče v localStorage mají společnou předponu
  const PREDPONA = 'tajnyJezisek2026_';
  const KLIC = {
    ucastnici: PREDPONA + 'ucastnici',
    vyjimky: PREDPONA + 'vyjimky',
    losovani: PREDPONA + 'losovani',
    snih: PREDPONA + 'snih',
    nejlepsiCas: PREDPONA + 'minihraNejlepsiCas'
  };

  const MAX_DELKA_JMENA = 30;
  const MAX_UCASTNIKU = 60;

  // Štědrý večer 24. 12. 2026 v 18:00 místního času (měsíce se počítají od nuly)
  const CIL_ODPOCTU = new Date(2026, 11, 24, 18, 0, 0);

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const dotazOmezenyPohyb = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* ------------------------------------------------------------------------
     2) LOSOVACÍ ALGORITMUS
     Čisté funkce bez práce s DOM. Blok mezi značkami níže se dá samostatně
     otestovat v Node.js (testovací skript ho vyřízne a spustí).
     ------------------------------------------------------------------------ */
  /* LOSOVACI_ALGORITMUS_ZACATEK */

  const MIN_UCASTNIKU = 3;

  // Tvary slov pro české skloňování podle počtu: [1, 2–4, 0 a 5+]
  const TVARY = {
    ucastnik: ['účastník', 'účastníci', 'účastníků'],
    vyjimka: ['výjimka', 'výjimky', 'výjimek'],
    den: ['den', 'dny', 'dní'],
    hodina: ['hodina', 'hodiny', 'hodin'],
    minuta: ['minuta', 'minuty', 'minut'],
    sekunda: ['sekunda', 'sekundy', 'sekund'],
    clovek: ['člověka', 'lidi', 'lidí'],
    darce: ['dárce', 'dárce', 'dárců']
  };

  // Vrátí správný tvar slova pro dané číslo (1 den / 2 dny / 5 dní)
  function sklonuj(pocet, tvary) {
    const n = Math.abs(pocet);
    if (n === 1) return tvary[0];
    if (n >= 2 && n <= 4) return tvary[1];
    return tvary[2];
  }

  // Číslo i se správně skloněným slovem, např. „3 účastníci“
  function sPoctem(pocet, tvary) {
    return pocet + ' ' + sklonuj(pocet, tvary);
  }

  // Vyjmenování v češtině: „A“, „A a B“, „A, B a C“
  function vyjmenuj(polozky) {
    if (polozky.length <= 1) return polozky.join('');
    return polozky.slice(0, -1).join(', ') + ' a ' + polozky[polozky.length - 1];
  }

  // Náhodné celé číslo 0 … max-1 (kryptograficky silné, bez zkreslení)
  function nahodnyIndex(max) {
    if (typeof crypto !== 'undefined' && crypto && typeof crypto.getRandomValues === 'function') {
      const pole = new Uint32Array(1);
      const hranice = Math.floor(0x100000000 / max) * max;
      let x;
      do {
        crypto.getRandomValues(pole);
        x = pole[0];
      } while (x >= hranice);
      return x % max;
    }
    return Math.floor(Math.random() * max);
  }

  // Fisher–Yates: vrátí nové náhodně zamíchané pole
  function zamichej(pole) {
    const a = pole.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = nahodnyIndex(i + 1);
      const t = a[i];
      a[i] = a[j];
      a[j] = t;
    }
    return a;
  }

  function rozsah(n) {
    const a = [];
    for (let i = 0; i < n; i++) a.push(i);
    return a;
  }

  // Maximální párování dárců a obdarovaných (Kuhnův algoritmus).
  // Slouží k rychlému a spolehlivému ověření, že řešení vůbec existuje.
  function najdiParovani(moznosti, n) {
    const darceProPrijemce = new Array(n).fill(-1);
    const prijemceProDarce = new Array(n).fill(-1);
    const zamichane = moznosti.map(zamichej);

    function zkus(darce, navstiveno) {
      for (const prijemce of zamichane[darce]) {
        if (navstiveno[prijemce]) continue;
        navstiveno[prijemce] = true;
        if (darceProPrijemce[prijemce] === -1 || zkus(darceProPrijemce[prijemce], navstiveno)) {
          darceProPrijemce[prijemce] = darce;
          prijemceProDarce[darce] = prijemce;
          return true;
        }
      }
      return false;
    }

    let velikost = 0;
    for (const darce of zamichej(rozsah(n))) {
      if (zkus(darce, new Array(n).fill(false))) velikost++;
    }
    return { velikost: velikost, prijemceProDarce: prijemceProDarce, darceProPrijemce: darceProPrijemce };
  }

  // Když dokonalé párování neexistuje, najde skupinu dárců, kteří mohou
  // dohromady obdarovat méně lidí, než kolik jich je (Hallova podmínka).
  function najdiPrilisOmezenouSkupinu(moznosti, paroveni) {
    const n = moznosti.length;
    const start = paroveni.prijemceProDarce.indexOf(-1);
    if (start === -1) return null;
    const darci = new Set([start]);
    const prijemci = new Set();
    const fronta = [start];
    while (fronta.length) {
      const darce = fronta.shift();
      for (const prijemce of moznosti[darce]) {
        if (prijemci.has(prijemce)) continue;
        prijemci.add(prijemce);
        const dalsi = paroveni.darceProPrijemce[prijemce];
        if (dalsi !== -1 && !darci.has(dalsi)) {
          darci.add(dalsi);
          fronta.push(dalsi);
        }
      }
    }
    if (prijemci.size >= darci.size || darci.size > n) return null;
    const vzestupne = function (a, b) { return a - b; };
    return { darci: Array.from(darci).sort(vzestupne), prijemci: Array.from(prijemci).sort(vzestupne) };
  }

  // Backtracking se zamíchaným pořadím. V každém kroku vybere dárce
  // s nejmenším počtem volných možností (rychlé i při mnoha výjimkách).
  function backtracking(moznosti, n, limitKroku) {
    const prirazeni = new Array(n).fill(-1);
    const obsazeno = new Array(n).fill(false);
    const poradi = zamichej(rozsah(n));
    const zamichaneMoznosti = moznosti.map(zamichej);
    let kroky = 0;
    let preruseno = false;

    function krok(hotovo) {
      if (hotovo === n) return true;
      if (++kroky > limitKroku) {
        preruseno = true;
        return false;
      }
      let vybrany = -1;
      let nejmene = Infinity;
      for (const darce of poradi) {
        if (prirazeni[darce] !== -1) continue;
        let pocet = 0;
        for (const p of zamichaneMoznosti[darce]) if (!obsazeno[p]) pocet++;
        if (pocet < nejmene) {
          nejmene = pocet;
          vybrany = darce;
          if (pocet === 0) break;
        }
      }
      if (nejmene === 0) return false;
      for (const prijemce of zamichaneMoznosti[vybrany]) {
        if (obsazeno[prijemce]) continue;
        prirazeni[vybrany] = prijemce;
        obsazeno[prijemce] = true;
        if (krok(hotovo + 1)) return true;
        prirazeni[vybrany] = -1;
        obsazeno[prijemce] = false;
        if (preruseno) return false;
      }
      return false;
    }

    return krok(0) ? prirazeni : null;
  }

  // Hlavní losovací funkce.
  // jmena: pole jmen, jeZakazano(kdo, koho): true, když kdo nesmí vylosovat koho.
  // Vrací { ok: true, dvojice: [[darce, obdarovany], ...] } nebo { ok: false, duvod }.
  function vylosujDvojice(jmena, jeZakazano) {
    const n = jmena.length;
    if (n < MIN_UCASTNIKU) {
      let stavText;
      if (n === 0) stavText = 'zatím není zapsaný nikdo';
      else if (n === 1) stavText = 'zatím je zapsaný jen 1 účastník';
      else stavText = 'zatím jsou zapsaní jen ' + sPoctem(n, TVARY.ucastnik);
      return {
        ok: false,
        duvod: 'Pro losování jsou potřeba aspoň 3 účastníci, ' + stavText + '. Přidej v kroku 1 další jména.'
      };
    }

    // Pro každého dárce seznam lidí, které smí vylosovat
    const moznosti = [];
    for (let i = 0; i < n; i++) {
      moznosti[i] = [];
      for (let j = 0; j < n; j++) {
        if (i !== j && !jeZakazano(jmena[i], jmena[j])) moznosti[i].push(j);
      }
    }

    // a) někdo nemá koho vylosovat
    const bezMoznosti = rozsah(n).filter(function (i) { return moznosti[i].length === 0; });
    if (bezMoznosti.length) {
      const kdo = bezMoznosti.map(function (i) { return '„' + jmena[i] + '“'; });
      return {
        ok: false,
        duvod: (kdo.length === 1 ? 'Pro jméno ' : 'Pro jména ') + vyjmenuj(kdo) +
          ' nezbývá nikdo k vylosování – všichni ostatní jsou zakázaní výjimkami. ' +
          'Odeber některou výjimku nebo přidej další účastníky.'
      };
    }

    // b) někoho nesmí vylosovat nikdo
    const nedostupni = rozsah(n).filter(function (j) {
      return !moznosti.some(function (m) { return m.indexOf(j) !== -1; });
    });
    if (nedostupni.length) {
      const koho = nedostupni.map(function (j) { return '„' + jmena[j] + '“'; });
      return {
        ok: false,
        duvod: (koho.length === 1 ? 'Jméno ' : 'Jména ') + vyjmenuj(koho) +
          ' nesmí vylosovat nikdo z ostatních, protože to všem zakazují výjimky. ' +
          'Na ' + (koho.length === 1 ? 'toto jméno' : 'tato jména') + ' by tak nezbyl žádný dárek. Odeber některou výjimku.'
      };
    }

    // c) obecná kontrola, zda vůbec existuje platné rozdělení
    const paroveni = najdiParovani(moznosti, n);
    if (paroveni.velikost < n) {
      const skupina = najdiPrilisOmezenouSkupinu(moznosti, paroveni);
      let detail = '';
      if (skupina) {
        const darci = skupina.darci.map(function (i) { return jmena[i]; });
        const prijemci = skupina.prijemci.map(function (j) { return jmena[j]; });
        detail = ' Dárci ' + vyjmenuj(darci) + ' mohou dohromady obdarovat jen ' +
          sPoctem(prijemci.length, TVARY.clovek) + ' (' + vyjmenuj(prijemci) + '), ' +
          'a to na ' + sPoctem(darci.length, TVARY.darce) + ' nestačí.';
      }
      return {
        ok: false,
        duvod: 'Při současných výjimkách neexistuje žádné platné rozdělení – na takto velkou skupinu je výjimek příliš mnoho.' +
          detail + ' Odeber některou výjimku nebo přidej další účastníky.'
      };
    }

    // d) řešení existuje: najdeme náhodné backtrackingem (několik pokusů),
    //    pojistkou je náhodně nalezené dokonalé párování
    let prirazeni = null;
    for (let pokus = 0; pokus < 8 && !prirazeni; pokus++) {
      prirazeni = backtracking(moznosti, n, 20000);
    }
    if (!prirazeni) {
      prirazeni = najdiParovani(moznosti, n).prijemceProDarce;
    }

    const dvojice = [];
    for (let i = 0; i < n; i++) dvojice.push([jmena[i], jmena[prirazeni[i]]]);
    return { ok: true, dvojice: dvojice };
  }

  // Ověří, že dvojice tvoří platnou permutaci: každý dává právě jednomu,
  // každý dostává právě od jednoho, nikdo sám sobě a nikdo zakázané osobě.
  function jsouPlatneDvojice(dvojice, jmena, jeZakazano) {
    if (!Array.isArray(dvojice) || dvojice.length !== jmena.length) return false;
    const vsichni = new Set(jmena);
    const darci = new Set();
    const prijemci = new Set();
    for (const par of dvojice) {
      if (!Array.isArray(par) || par.length !== 2) return false;
      const darce = par[0];
      const prijemce = par[1];
      if (typeof darce !== 'string' || typeof prijemce !== 'string') return false;
      if (!vsichni.has(darce) || !vsichni.has(prijemce)) return false;
      if (darce === prijemce || jeZakazano(darce, prijemce)) return false;
      if (darci.has(darce) || prijemci.has(prijemce)) return false;
      darci.add(darce);
      prijemci.add(prijemce);
    }
    return darci.size === jmena.length && prijemci.size === jmena.length;
  }

  /* LOSOVACI_ALGORITMUS_KONEC */

  /* ------------------------------------------------------------------------
     3) POMOCNÉ FUNKCE
     ------------------------------------------------------------------------ */

  function $(selektor) {
    return document.querySelector(selektor);
  }

  // Úprava zadaného jména: sjednocení Unicode, odstranění řídicích znaků
  // a zbytečných mezer
  function upravJmeno(text) {
    return String(text)
      .normalize('NFC')
      .replace(/[\u0000-\u001F\u007F-\u009F]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  // Klíč pro hledání duplicit: nezáleží na velikosti písmen ani mezerách
  function klicJmena(text) {
    return upravJmeno(text).toLocaleLowerCase('cs').replace(/\s+/g, '');
  }

  const razeni = new Intl.Collator('cs', { sensitivity: 'base' });
  function seradCesky(pole) {
    return pole.slice().sort(function (a, b) { return razeni.compare(a, b) || (a < b ? -1 : a > b ? 1 : 0); });
  }

  // Klíč orientované zakázané dvojice (řídicí znak se ve jménu vyskytnout nemůže)
  function klicDvojice(kdo, koho) {
    return kdo + '\u0001' + koho;
  }

  // Jednoduchý otisk (FNV-1a) pro kontrolu, že se data od losování nezměnila
  function otisk(text) {
    let h = 0x811c9dc5;
    for (let i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return ('00000000' + h.toString(16)).slice(-8);
  }

  // Base64 s plnou podporou diakritiky (přes UTF-8 bajty)
  function zakodujBase64(objekt) {
    const bajty = new TextEncoder().encode(JSON.stringify(objekt));
    let binarni = '';
    for (let i = 0; i < bajty.length; i++) binarni += String.fromCharCode(bajty[i]);
    return btoa(binarni);
  }

  function dekodujBase64(text) {
    const binarni = atob(text);
    const bajty = new Uint8Array(binarni.length);
    for (let i = 0; i < binarni.length; i++) bajty[i] = binarni.charCodeAt(i);
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bajty));
  }

  // Vytvoří inline SVG ikonu odkazující na symbol ze spritu
  function vytvorIkonu(idSymbolu, trida) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    if (trida) svg.setAttribute('class', trida);
    const use = document.createElementNS(SVG_NS, 'use');
    use.setAttribute('href', '#' + idSymbolu);
    svg.appendChild(use);
    return svg;
  }

  function vytvorPrvek(znacka, trida, text) {
    const prvek = document.createElement(znacka);
    if (trida) prvek.className = trida;
    if (text !== undefined) prvek.textContent = text;
    return prvek;
  }

  function jeOmezenyPohyb() {
    return dotazOmezenyPohyb.matches;
  }

  /* ------------------------------------------------------------------------
     4) BEZPEČNÝ PŘÍSTUP K LOCALSTORAGE
     Každý přístup je v try/catch, aplikace nesmí spadnout ani při zakázaném
     úložišti nebo poškozených datech.
     ------------------------------------------------------------------------ */

  let upozorneniNaUlozisteZobrazeno = false;

  function nactiZUloziste(klic) {
    try {
      return window.localStorage.getItem(klic);
    } catch (chyba) {
      return null;
    }
  }

  function ulozDoUloziste(klic, hodnota) {
    try {
      window.localStorage.setItem(klic, hodnota);
      return true;
    } catch (chyba) {
      if (!upozorneniNaUlozisteZobrazeno) {
        upozorneniNaUlozisteZobrazeno = true;
        // toast může být volán ještě před inicializací, proto až v dalším kroku
        setTimeout(function () {
          ukazToast('Prohlížeč nedovolil data uložit. Aplikace funguje dál, ale po obnovení stránky se změny ztratí.', 'varovani');
        }, 0);
      }
      return false;
    }
  }

  function smazZUloziste(klic) {
    try {
      window.localStorage.removeItem(klic);
    } catch (chyba) {
      /* úložiště není dostupné, není co mazat */
    }
  }

  // Načte JSON; při nevalidních datech vrátí výchozí hodnotu a příznak poškození
  function nactiJson(klic, vychozi) {
    const text = nactiZUloziste(klic);
    if (text === null) return { hodnota: vychozi, poskozeno: false };
    try {
      return { hodnota: JSON.parse(text), poskozeno: false };
    } catch (chyba) {
      return { hodnota: vychozi, poskozeno: true };
    }
  }

  /* ------------------------------------------------------------------------
     5) STAV APLIKACE
     ------------------------------------------------------------------------ */

  const stav = {
    ucastnici: [],       // seřazená jména
    vyjimky: [],         // { kdo, koho, oboustranne }
    losovani: null,      // null | { typ: 'platne', cas, podpis, dvojice: Map, videli: Set } | { typ: 'zneplatnene', cas }
    posledniPridany: ''  // klíč jména, které se má animovaně objevit
  };

  // Množina orientovaných zakázaných dvojic
  function zakazaneDvojice(vyjimky) {
    const mnozina = new Set();
    for (const v of vyjimky) {
      mnozina.add(klicDvojice(v.kdo, v.koho));
      if (v.oboustranne) mnozina.add(klicDvojice(v.koho, v.kdo));
    }
    return mnozina;
  }

  function vytvorTestZakazu(vyjimky) {
    const mnozina = zakazaneDvojice(vyjimky);
    return function (kdo, koho) {
      return mnozina.has(klicDvojice(kdo, koho));
    };
  }

  // Otisk aktuálních účastníků a výjimek
  function podpisDat() {
    const dvojice = Array.from(zakazaneDvojice(stav.vyjimky)).sort();
    return otisk(JSON.stringify([stav.ucastnici.slice().sort(), dvojice]));
  }

  function jePlatneLosovani() {
    return !!(stav.losovani && stav.losovani.typ === 'platne');
  }

  // --- Ukládání ---
  function ulozUcastniky() {
    ulozDoUloziste(KLIC.ucastnici, JSON.stringify(stav.ucastnici));
  }

  function ulozVyjimky() {
    ulozDoUloziste(KLIC.vyjimky, JSON.stringify(stav.vyjimky));
  }

  function ulozLosovani() {
    if (!stav.losovani) {
      smazZUloziste(KLIC.losovani);
      return;
    }
    let data;
    if (stav.losovani.typ === 'platne') {
      data = {
        verze: 1,
        typ: 'platne',
        cas: stav.losovani.cas,
        podpis: stav.losovani.podpis,
        dvojice: Array.from(stav.losovani.dvojice.entries()),
        videli: Array.from(stav.losovani.videli)
      };
    } else {
      data = { verze: 1, typ: 'zneplatnene', cas: stav.losovani.cas };
    }
    try {
      ulozDoUloziste(KLIC.losovani, zakodujBase64(data));
    } catch (chyba) {
      /* kódování by selhat nemělo; kdyby ano, výsledek zůstane jen v paměti */
    }
  }

  // --- Načtení a ošetření uložených dat ---
  function nactiStav() {
    const hlaseni = [];

    // Účastníci
    const nactenoU = nactiJson(KLIC.ucastnici, []);
    let opravenoU = nactenoU.poskozeno;
    const seznam = Array.isArray(nactenoU.hodnota) ? nactenoU.hodnota : [];
    if (!Array.isArray(nactenoU.hodnota)) opravenoU = true;
    const videneKlice = new Set();
    const ucastnici = [];
    for (const polozka of seznam) {
      if (typeof polozka !== 'string') { opravenoU = true; continue; }
      const jmeno = upravJmeno(polozka);
      const klic = klicJmena(jmeno);
      if (!jmeno || jmeno.length > MAX_DELKA_JMENA || videneKlice.has(klic) || ucastnici.length >= MAX_UCASTNIKU) {
        opravenoU = true;
        continue;
      }
      if (jmeno !== polozka) opravenoU = true;
      videneKlice.add(klic);
      ucastnici.push(jmeno);
    }
    stav.ucastnici = seradCesky(ucastnici);
    if (opravenoU) {
      ulozUcastniky();
      hlaseni.push('Uložený seznam účastníků byl poškozený, proto byl opraven.');
    }

    // Výjimky
    const nactenoV = nactiJson(KLIC.vyjimky, []);
    let opravenoV = nactenoV.poskozeno || !Array.isArray(nactenoV.hodnota);
    const surove = Array.isArray(nactenoV.hodnota) ? nactenoV.hodnota : [];
    const vsichni = new Set(stav.ucastnici);
    const vyjimky = [];
    for (const v of surove) {
      const platna = v && typeof v === 'object' &&
        typeof v.kdo === 'string' && typeof v.koho === 'string' &&
        vsichni.has(v.kdo) && vsichni.has(v.koho) && v.kdo !== v.koho;
      if (!platna) { opravenoV = true; continue; }
      const nova = { kdo: v.kdo, koho: v.koho, oboustranne: v.oboustranne === true };
      const existujici = zakazaneDvojice(vyjimky);
      const pokryto = existujici.has(klicDvojice(nova.kdo, nova.koho)) &&
        (!nova.oboustranne || existujici.has(klicDvojice(nova.koho, nova.kdo)));
      if (pokryto) { opravenoV = true; continue; }
      vyjimky.push(nova);
    }
    stav.vyjimky = seradVyjimky(vyjimky);
    if (opravenoV) {
      ulozVyjimky();
      hlaseni.push('Uložené výjimky byly poškozené nebo neplatné, proto byly opraveny.');
    }

    // Losování (Base64)
    stav.losovani = null;
    const text = nactiZUloziste(KLIC.losovani);
    if (text !== null) {
      let data = null;
      try {
        data = dekodujBase64(text);
      } catch (chyba) {
        data = null;
      }
      if (data && typeof data === 'object' && data.typ === 'zneplatnene') {
        stav.losovani = { typ: 'zneplatnene', cas: Number(data.cas) || Date.now() };
      } else if (data && typeof data === 'object' && data.typ === 'platne' && Array.isArray(data.dvojice)) {
        if (data.podpis !== podpisDat()) {
          stav.losovani = { typ: 'zneplatnene', cas: Date.now() };
          ulozLosovani();
          hlaseni.push('Účastníci nebo výjimky se od posledního losování změnili, proto bylo losování zneplatněno.');
        } else if (jsouPlatneDvojice(data.dvojice, stav.ucastnici, vytvorTestZakazu(stav.vyjimky))) {
          const videli = new Set();
          if (Array.isArray(data.videli)) {
            for (const jmeno of data.videli) {
              if (typeof jmeno === 'string' && stav.ucastnici.indexOf(jmeno) !== -1) videli.add(jmeno);
            }
          }
          stav.losovani = {
            typ: 'platne',
            cas: Number(data.cas) || Date.now(),
            podpis: data.podpis,
            dvojice: new Map(data.dvojice),
            videli: videli
          };
        } else {
          smazZUloziste(KLIC.losovani);
          hlaseni.push('Uložený výsledek losování byl poškozený, proto byl smazán. Vylosujte prosím znovu.');
        }
      } else {
        smazZUloziste(KLIC.losovani);
        hlaseni.push('Uložený výsledek losování byl poškozený, proto byl smazán. Vylosujte prosím znovu.');
      }
    }
    return hlaseni;
  }

  function seradVyjimky(vyjimky) {
    return vyjimky.slice().sort(function (a, b) {
      return razeni.compare(a.kdo, b.kdo) || razeni.compare(a.koho, b.koho);
    });
  }

  /* ------------------------------------------------------------------------
     6) ODKAZY NA PRVKY STRÁNKY
     ------------------------------------------------------------------------ */

  const el = {
    aplikace: $('#aplikace'),
    toasty: $('#toasty'),
    // odpočet
    odpocet: $('#odpocet'),
    odpocetHotovo: $('#odpocet-hotovo'),
    odpocetDny: $('#odpocet-dny'),
    odpocetDnyText: $('#odpocet-dny-text'),
    odpocetHodiny: $('#odpocet-hodiny'),
    odpocetHodinyText: $('#odpocet-hodiny-text'),
    odpocetMinuty: $('#odpocet-minuty'),
    odpocetMinutyText: $('#odpocet-minuty-text'),
    odpocetSekundy: $('#odpocet-sekundy'),
    odpocetSekundyText: $('#odpocet-sekundy-text'),
    // dekorace
    obloha: $('#obloha'),
    girlanda: $('#girlanda'),
    snihPlatno: $('#snih'),
    prepinacSnihu: $('#prepinac-snihu'),
    prepinacSnihuText: $('#prepinac-snihu-text'),
    // účastníci
    formularJmeno: $('#formular-jmeno'),
    vstupJmeno: $('#vstup-jmeno'),
    seznamUcastniku: $('#seznam-ucastniku'),
    prazdniUcastnici: $('#prazdni-ucastnici'),
    pocetUcastniku: $('#pocet-ucastniku'),
    // výjimky
    formularVyjimka: $('#formular-vyjimka'),
    vyjimkaKdo: $('#vyjimka-kdo'),
    vyjimkaKoho: $('#vyjimka-koho'),
    vyjimkaOboustranne: $('#vyjimka-oboustranne'),
    seznamVyjimek: $('#seznam-vyjimek'),
    prazdneVyjimky: $('#prazdne-vyjimky'),
    pocetVyjimek: $('#pocet-vyjimek'),
    // losování
    stavLosovani: $('#stav-losovani'),
    stavLosovaniIkona: $('#stav-losovani-ikona'),
    stavLosovaniTitulek: $('#stav-losovani-titulek'),
    stavLosovaniText: $('#stav-losovani-text'),
    tlacitkoLosovat: $('#tlacitko-losovat'),
    tlacitkoLosovatText: $('#tlacitko-losovat-text'),
    losovaniSouhrn: $('#losovani-souhrn'),
    losovaniChyba: $('#losovani-chyba'),
    // odhalení
    odhaleniBlok: $('#odhaleni-blok'),
    odhaleniPrazdne: $('#odhaleni-prazdne'),
    odhaleniPrazdneText: $('#odhaleni-prazdne-text'),
    formularOdhaleni: $('#formular-odhaleni'),
    odhaleniJmeno: $('#odhaleni-jmeno'),
    prehledOdhaleni: $('#prehled-odhaleni'),
    pocetOdhalenych: $('#pocet-odhalenych'),
    // rozbalení dárku
    rozbaleni: $('#rozbaleni'),
    rozbaleniScena: $('#rozbaleni-scena'),
    konfety: $('#konfety'),
    praniPro: $('#prani-pro'),
    praniJmeno: $('#prani-jmeno'),
    tlacitkoKopirovat: $('#tlacitko-kopirovat'),
    tlacitkoKopirovatText: $('#tlacitko-kopirovat-text'),
    tlacitkoSkryt: $('#tlacitko-skryt'),
    // modální okno
    modal: $('#modal'),
    modalPozadi: $('#modal-pozadi'),
    modalOkno: $('#modal .modal__okno'),
    modalNadpis: $('#modal-nadpis'),
    modalText: $('#modal-text'),
    modalPotvrdit: $('#modal-potvrdit'),
    modalZrusit: $('#modal-zrusit')
  };

  /* ------------------------------------------------------------------------
     7) TOASTY (místo alert)
     ------------------------------------------------------------------------ */

  const IKONY_TOASTU = { uspech: 'i-hvezda', chyba: 'i-zvonek', varovani: 'i-zvonek', info: 'i-vlocka' };
  const PREDPONY_TOASTU = { uspech: 'Hotovo: ', chyba: 'Chyba: ', varovani: 'Upozornění: ', info: '' };

  function ukazToast(text, typ) {
    const druh = IKONY_TOASTU[typ] ? typ : 'info';
    const toast = vytvorPrvek('div', 'toast toast--' + druh);
    toast.appendChild(vytvorIkonu(IKONY_TOASTU[druh], 'toast__ikona'));

    const obsah = vytvorPrvek('p', 'toast__text');
    if (PREDPONY_TOASTU[druh]) obsah.appendChild(vytvorPrvek('span', 'jen-ctecka', PREDPONY_TOASTU[druh]));
    obsah.appendChild(document.createTextNode(text));
    toast.appendChild(obsah);

    const zavrit = vytvorPrvek('button', 'toast__zavrit');
    zavrit.type = 'button';
    zavrit.setAttribute('aria-label', 'Zavřít hlášku');
    zavrit.appendChild(vytvorIkonu('i-zavrit'));
    toast.appendChild(zavrit);

    let odstraneno = false;
    function odstran() {
      if (odstraneno) return;
      odstraneno = true;
      clearTimeout(casovac);
      toast.classList.add('toast--odchazi');
      setTimeout(function () { toast.remove(); }, jeOmezenyPohyb() ? 0 : 300);
    }
    zavrit.addEventListener('click', odstran);
    const casovac = setTimeout(odstran, druh === 'chyba' || druh === 'varovani' ? 8000 : 4500);

    el.toasty.appendChild(toast);
    // zobrazujeme nejvýš 4 hlášky najednou
    while (el.toasty.children.length > 4) el.toasty.firstElementChild.remove();
  }

  /* ------------------------------------------------------------------------
     8) FOKUS A PŘEKRYVNÉ VRSTVY
     ------------------------------------------------------------------------ */

  // Vrátí prvky, na které jde v kontejneru přejít klávesou Tab
  function fokusovatelnePrvky(kontejner) {
    const vse = kontejner.querySelectorAll('button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
    return Array.prototype.filter.call(vse, function (prvek) {
      if (prvek.disabled) return false;
      if (!prvek.getClientRects().length) return false;
      return window.getComputedStyle(prvek).visibility !== 'hidden';
    });
  }

  // Udrží fokus uvnitř dialogu
  function udrzFokus(kontejner, udalost) {
    const prvky = fokusovatelnePrvky(kontejner);
    if (!prvky.length) {
      udalost.preventDefault();
      return;
    }
    const prvni = prvky[0];
    const posledni = prvky[prvky.length - 1];
    const aktivni = document.activeElement;
    if (!kontejner.contains(aktivni)) {
      udalost.preventDefault();
      prvni.focus();
    } else if (udalost.shiftKey && (aktivni === prvni || aktivni === kontejner)) {
      udalost.preventDefault();
      posledni.focus();
    } else if (!udalost.shiftKey && aktivni === posledni) {
      udalost.preventDefault();
      prvni.focus();
    }
  }

  // Zamkne pozadí stránky, když je otevřený dialog
  function zamkniPozadi(zamknout) {
    document.body.classList.toggle('je-zamceno', zamknout);
    if (zamknout) el.aplikace.setAttribute('inert', '');
    else el.aplikace.removeAttribute('inert');
  }

  /* ------------------------------------------------------------------------
     9) VLASTNÍ POTVRZOVACÍ MODÁLNÍ OKNO (zavírá se i klávesou Esc)
     ------------------------------------------------------------------------ */

  let modalVyresit = null;
  let modalPredchoziFokus = null;

  // Otevře modální okno a vrátí Promise<boolean>
  function potvrd(nastaveni) {
    return new Promise(function (vyresit) {
      if (modalVyresit) modalVyresit(false);
      modalVyresit = vyresit;
      modalPredchoziFokus = document.activeElement;
      el.modalNadpis.textContent = nastaveni.nadpis;
      el.modalText.textContent = nastaveni.text;
      el.modalPotvrdit.textContent = nastaveni.potvrdit || 'Potvrdit';
      el.modalZrusit.textContent = nastaveni.zrusit || 'Zrušit';
      el.modal.hidden = false;
      zamkniPozadi(true);
      (nastaveni.fokusNaZruseni ? el.modalZrusit : el.modalPotvrdit).focus();
    });
  }

  function zavriModal(vysledek) {
    if (el.modal.hidden) return;
    el.modal.hidden = true;
    if (el.rozbaleni.hidden) zamkniPozadi(false);
    const vyresit = modalVyresit;
    modalVyresit = null;
    if (modalPredchoziFokus && document.contains(modalPredchoziFokus) && typeof modalPredchoziFokus.focus === 'function') {
      modalPredchoziFokus.focus();
    }
    modalPredchoziFokus = null;
    if (vyresit) vyresit(vysledek);
  }

  /* ------------------------------------------------------------------------
     10) ODPOČET DO ŠTĚDRÉHO VEČERA
     ------------------------------------------------------------------------ */

  function nastavPolozkuOdpoctu(prvekCislo, prvekText, hodnota, tvary, doplnit) {
    const cislo = doplnit ? String(hodnota).padStart(2, '0') : String(hodnota);
    if (prvekCislo.textContent !== cislo) prvekCislo.textContent = cislo;
    const slovo = sklonuj(hodnota, tvary);
    if (prvekText.textContent !== slovo) prvekText.textContent = slovo;
  }

  // Vrací true, dokud odpočet běží
  function aktualizujOdpocet() {
    const zbyva = CIL_ODPOCTU.getTime() - Date.now();
    if (zbyva <= 0) {
      el.odpocet.classList.add('je-hotovo');
      el.odpocetHotovo.hidden = false;
      el.odpocet.setAttribute('aria-label', 'Je Štědrý večer! Veselé Vánoce!');
      return false;
    }
    const sekundyCelkem = Math.ceil(zbyva / 1000);
    const dny = Math.floor(sekundyCelkem / 86400);
    const hodiny = Math.floor((sekundyCelkem % 86400) / 3600);
    const minuty = Math.floor((sekundyCelkem % 3600) / 60);
    const sekundy = sekundyCelkem % 60;
    nastavPolozkuOdpoctu(el.odpocetDny, el.odpocetDnyText, dny, TVARY.den, false);
    nastavPolozkuOdpoctu(el.odpocetHodiny, el.odpocetHodinyText, hodiny, TVARY.hodina, true);
    nastavPolozkuOdpoctu(el.odpocetMinuty, el.odpocetMinutyText, minuty, TVARY.minuta, true);
    nastavPolozkuOdpoctu(el.odpocetSekundy, el.odpocetSekundyText, sekundy, TVARY.sekunda, true);
    return true;
  }

  function spustOdpocet() {
    function tik() {
      if (aktualizujOdpocet()) {
        // další aktualizace přesně na začátku příští sekundy
        setTimeout(tik, 1000 - (Date.now() % 1000) + 15);
      }
    }
    tik();
  }

  /* ------------------------------------------------------------------------
     11) NOČNÍ OBLOHA A GIRLANDA
     ------------------------------------------------------------------------ */

  function nahodne(min, max) {
    return min + Math.random() * (max - min);
  }

  function vytvorHvezdy() {
    const pocet = window.innerWidth < 600 ? 55 : 110;
    const fragment = document.createDocumentFragment();
    for (let i = 0; i < pocet; i++) {
      const hvezda = document.createElement('span');
      const los = Math.random();
      hvezda.className = 'hvezdicka' + (los > 0.93 ? ' hvezdicka--trpyt' : los > 0.7 ? ' hvezdicka--stredni' : '');
      hvezda.style.left = nahodne(0, 100).toFixed(2) + '%';
      hvezda.style.top = nahodne(0, 78).toFixed(2) + '%';
      hvezda.style.setProperty('--doba', nahodne(3.5, 8).toFixed(2) + 's');
      hvezda.style.setProperty('--zpozdeni', (-nahodne(0, 8)).toFixed(2) + 's');
      fragment.appendChild(hvezda);
    }
    el.obloha.replaceChildren(fragment);
  }

  const BARVY_ZAROVEK = ['#ff4d5e', '#ffd36b', '#5fe08a', '#6cc4ff', '#fff3c4'];

  // Vykreslí girlandu přes celou šířku: drát v obloucích a visící žárovky
  function vykresliGirlandu() {
    const sirka = Math.max(320, Math.round(el.girlanda.clientWidth || window.innerWidth));
    const vyskaPruvesu = 30;
    const rozpeti = sirka < 600 ? 125 : 175;
    const pocetOblouku = Math.max(2, Math.round(sirka / rozpeti));
    const krok = sirka / pocetOblouku;

    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + sirka + ' 70');
    svg.setAttribute('focusable', 'false');

    // radiální gradienty pro záři žárovek
    const defs = document.createElementNS(SVG_NS, 'defs');
    BARVY_ZAROVEK.forEach(function (barva, i) {
      const gradient = document.createElementNS(SVG_NS, 'radialGradient');
      gradient.setAttribute('id', 'girlanda-zare-' + i);
      [['0', barva, '0.9'], ['1', barva, '0']].forEach(function (zastavka) {
        const stop = document.createElementNS(SVG_NS, 'stop');
        stop.setAttribute('offset', zastavka[0]);
        stop.setAttribute('stop-color', zastavka[1]);
        stop.setAttribute('stop-opacity', zastavka[2]);
        gradient.appendChild(stop);
      });
      defs.appendChild(gradient);
    });
    svg.appendChild(defs);

    // drát
    let d = 'M0 4';
    for (let i = 0; i < pocetOblouku; i++) {
      const x0 = i * krok;
      d += ' Q' + (x0 + krok / 2).toFixed(1) + ' ' + (4 + vyskaPruvesu * 2) + ' ' + (x0 + krok).toFixed(1) + ' 4';
    }
    const drat = document.createElementNS(SVG_NS, 'path');
    drat.setAttribute('d', d);
    drat.setAttribute('fill', 'none');
    drat.setAttribute('stroke', '#173524');
    drat.setAttribute('stroke-width', '2.4');
    svg.appendChild(drat);

    // žárovky na každém oblouku
    const pozice = [0.22, 0.5, 0.78];
    let index = 0;
    for (let i = 0; i < pocetOblouku; i++) {
      const x0 = i * krok;
      const x2 = x0 + krok;
      const x1 = x0 + krok / 2;
      const y0 = 4;
      const y1 = 4 + vyskaPruvesu * 2;
      for (const t of pozice) {
        // bod a sklon na kvadratické Bézierově křivce
        const u = 1 - t;
        const x = u * u * x0 + 2 * u * t * x1 + t * t * x2;
        const y = u * u * y0 + 2 * u * t * y1 + t * t * y0;
        const dx = 2 * u * (x1 - x0) + 2 * t * (x2 - x1);
        const dy = 2 * u * (y1 - y0) + 2 * t * (y0 - y1);
        const uhel = Math.atan2(dy, dx) * 180 / Math.PI * 0.45;
        const barvaIndex = index % BARVY_ZAROVEK.length;
        index++;

        const g = document.createElementNS(SVG_NS, 'g');
        g.setAttribute('transform', 'translate(' + x.toFixed(1) + ' ' + y.toFixed(1) + ') rotate(' + uhel.toFixed(1) + ')');
        g.style.setProperty('--doba', nahodne(4, 7).toFixed(2) + 's');
        g.style.setProperty('--zpozdeni', (-nahodne(0, 7)).toFixed(2) + 's');

        const zare = document.createElementNS(SVG_NS, 'circle');
        zare.setAttribute('class', 'zarovka__zare');
        zare.setAttribute('cx', '0');
        zare.setAttribute('cy', '16');
        zare.setAttribute('r', '17');
        zare.setAttribute('fill', 'url(#girlanda-zare-' + barvaIndex + ')');
        g.appendChild(zare);

        const objimka = document.createElementNS(SVG_NS, 'rect');
        objimka.setAttribute('x', '-3.4');
        objimka.setAttribute('y', '0');
        objimka.setAttribute('width', '6.8');
        objimka.setAttribute('height', '6.5');
        objimka.setAttribute('rx', '1.2');
        objimka.setAttribute('fill', '#2c4a38');
        g.appendChild(objimka);

        const sklo = document.createElementNS(SVG_NS, 'path');
        sklo.setAttribute('class', 'zarovka__sklo');
        sklo.setAttribute('d', 'M0 5.5C5 5.5 7.4 12 7 17C6.6 22 3.4 25.5 0 25.5S-6.6 22-7 17C-7.4 12-5 5.5 0 5.5Z');
        sklo.setAttribute('fill', BARVY_ZAROVEK[barvaIndex]);
        g.appendChild(sklo);

        const odlesk = document.createElementNS(SVG_NS, 'ellipse');
        odlesk.setAttribute('cx', '-2.4');
        odlesk.setAttribute('cy', '13.5');
        odlesk.setAttribute('rx', '1.5');
        odlesk.setAttribute('ry', '3.4');
        odlesk.setAttribute('fill', '#ffffff');
        odlesk.setAttribute('opacity', '0.6');
        g.appendChild(odlesk);

        svg.appendChild(g);
      }
    }
    el.girlanda.replaceChildren(svg);
  }

  /* ------------------------------------------------------------------------
     12) PADAJÍCÍ SNÍH NA CANVASU
     ------------------------------------------------------------------------ */

  const Snih = (function () {
    const platno = el.snihPlatno;
    const ctx = platno.getContext('2d');
    let vlocky = [];
    let sirka = 0;
    let vyska = 0;
    let bezi = false;
    let idSnimku = 0;
    let posledniCas = 0;
    let cas = 0;

    function novaVlocka(nahore) {
      const r = Math.random() < 0.55 ? nahodne(0.8, 2.1) : nahodne(2.4, 4.6);
      return {
        x: nahodne(0, sirka),
        y: nahore ? nahodne(-40, -8) : nahodne(0, vyska),
        r: r,
        rychlost: 18 + r * 10 + nahodne(0, 14),
        kmitani: nahodne(8, 26),
        faze: nahodne(0, Math.PI * 2),
        frekvence: nahodne(0.4, 1.1),
        rotace: nahodne(0, Math.PI),
        otaceni: nahodne(-0.6, 0.6),
        pruhlednost: nahodne(0.55, 0.95)
      };
    }

    function prizpusobVelikost() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      sirka = window.innerWidth;
      vyska = window.innerHeight;
      platno.width = Math.round(sirka * dpr);
      platno.height = Math.round(vyska * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const cilovyPocet = Math.max(40, Math.min(170, Math.round((sirka * vyska) / 9500)));
      while (vlocky.length < cilovyPocet) vlocky.push(novaVlocka(false));
      if (vlocky.length > cilovyPocet) vlocky.length = cilovyPocet;
    }

    // Kreslená vločka: malé jako tečky, větší jako šesticípý krystalek
    function nakresliVlocku(v) {
      ctx.globalAlpha = v.pruhlednost;
      if (v.r < 2.2) {
        ctx.beginPath();
        ctx.arc(v.x, v.y, v.r, 0, Math.PI * 2);
        ctx.fill();
        return;
      }
      const delka = v.r * 2;
      const vetev = v.r * 0.75;
      ctx.save();
      ctx.translate(v.x, v.y);
      ctx.rotate(v.rotace);
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -delka);
        ctx.moveTo(0, -delka * 0.55);
        ctx.lineTo(-vetev * 0.7, -delka * 0.55 - vetev * 0.6);
        ctx.moveTo(0, -delka * 0.55);
        ctx.lineTo(vetev * 0.7, -delka * 0.55 - vetev * 0.6);
        ctx.rotate(Math.PI / 3);
      }
      ctx.stroke();
      ctx.restore();
    }

    function smycka(ted) {
      if (!bezi) return;
      const dt = Math.min(0.05, (ted - posledniCas) / 1000 || 0);
      posledniCas = ted;
      cas += dt;
      const zpomaleni = jeOmezenyPohyb() ? 0.4 : 1;

      ctx.clearRect(0, 0, sirka, vyska);
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.1;
      ctx.lineCap = 'round';

      for (let i = 0; i < vlocky.length; i++) {
        const v = vlocky[i];
        v.y += v.rychlost * dt * zpomaleni;
        v.x += Math.sin(cas * v.frekvence + v.faze) * v.kmitani * dt * zpomaleni;
        v.rotace += v.otaceni * dt * zpomaleni;
        if (v.y - v.r * 2 > vyska) vlocky[i] = novaVlocka(true);
        else if (v.x < -20) v.x = sirka + 10;
        else if (v.x > sirka + 20) v.x = -10;
        nakresliVlocku(vlocky[i]);
      }
      ctx.globalAlpha = 1;
      idSnimku = window.requestAnimationFrame(smycka);
    }

    function zapni() {
      if (bezi) return;
      platno.hidden = false;
      prizpusobVelikost();
      bezi = true;
      posledniCas = performance.now();
      idSnimku = window.requestAnimationFrame(smycka);
    }

    function vypni() {
      bezi = false;
      window.cancelAnimationFrame(idSnimku);
      ctx.clearRect(0, 0, sirka, vyska);
      platno.hidden = true;
    }

    return {
      zapni: zapni,
      vypni: vypni,
      prizpusob: function () { if (bezi) prizpusobVelikost(); }
    };
  })();

  // Uložená volba sněhu: 'zapnuto' / 'vypnuto' / null (řídí se systémem)
  function nactiVolbuSnihu() {
    const hodnota = nactiZUloziste(KLIC.snih);
    if (hodnota === 'zapnuto' || hodnota === 'vypnuto') return hodnota;
    if (hodnota !== null) smazZUloziste(KLIC.snih);
    return null;
  }

  function nastavSnih(zapnuto) {
    el.prepinacSnihu.setAttribute('aria-pressed', zapnuto ? 'true' : 'false');
    el.prepinacSnihuText.textContent = zapnuto ? 'Sníh: zapnuto' : 'Sníh: vypnuto';
    if (zapnuto) Snih.zapni();
    else Snih.vypni();
  }

  function inicializujSnih() {
    const volba = nactiVolbuSnihu();
    // bez uložené volby respektujeme omezený pohyb v systému
    nastavSnih(volba ? volba === 'zapnuto' : !jeOmezenyPohyb());

    el.prepinacSnihu.addEventListener('click', function () {
      const zapnout = el.prepinacSnihu.getAttribute('aria-pressed') !== 'true';
      nastavSnih(zapnout);
      ulozDoUloziste(KLIC.snih, zapnout ? 'zapnuto' : 'vypnuto');
    });

    const priZmeneSystemu = function () {
      if (nactiVolbuSnihu() === null) nastavSnih(!jeOmezenyPohyb());
    };
    if (typeof dotazOmezenyPohyb.addEventListener === 'function') {
      dotazOmezenyPohyb.addEventListener('change', priZmeneSystemu);
    }
  }

  /* ------------------------------------------------------------------------
     13) ZMĚNY PO LOSOVÁNÍ (zneplatnění výsledku)
     ------------------------------------------------------------------------ */

  // Provede změnu účastníků nebo výjimek. Pokud už existuje platné losování,
  // nejdřív si vyžádá potvrzení a po změně výsledek zneplatní a upozorní.
  async function provedZmenu(akce, predAkci) {
    const byloPlatne = jePlatneLosovani();
    if (byloPlatne) {
      const souhlas = await potvrd({
        nadpis: 'Losování už proběhlo',
        text: 'Tato změna zneplatní současné vylosované dvojice. Potom bude potřeba losovat znovu a všichni si budou muset svůj dárek odhalit znovu. Opravdu pokračovat?',
        potvrdit: 'Ano, provést změnu',
        zrusit: 'Ponechat losování',
        fokusNaZruseni: true
      });
      if (!souhlas) return false;
    }
    if (predAkci) await predAkci();
    const zmeneno = akce();
    if (zmeneno === false) {
      vykresliVse();
      return false;
    }
    el.losovaniChyba.hidden = true;
    if (byloPlatne) {
      stav.losovani = { typ: 'zneplatnene', cas: Date.now() };
      ulozLosovani();
      ukazToast('Losování bylo zneplatněno, protože se změnili účastníci nebo výjimky. Až budete připraveni, vylosujte znovu.', 'varovani');
    }
    vykresliVse();
    return true;
  }

  /* ------------------------------------------------------------------------
     14) ÚČASTNÍCI
     ------------------------------------------------------------------------ */

  function oznacChybuJmena(text) {
    el.vstupJmeno.setAttribute('aria-invalid', 'true');
    ukazToast(text, 'chyba');
    el.vstupJmeno.focus();
  }

  async function priPridaniJmena(udalost) {
    udalost.preventDefault();
    const jmeno = upravJmeno(el.vstupJmeno.value);

    if (!jmeno) {
      oznacChybuJmena('Napiš prosím jméno. Prázdné jméno přidat nejde.');
      el.vstupJmeno.value = '';
      return;
    }
    if (jmeno.length > MAX_DELKA_JMENA) {
      oznacChybuJmena('Jméno je moc dlouhé. Může mít nejvýš ' + MAX_DELKA_JMENA + ' znaků.');
      return;
    }
    const klic = klicJmena(jmeno);
    const existujici = stav.ucastnici.find(function (j) { return klicJmena(j) === klic; });
    if (existujici) {
      oznacChybuJmena('Jméno „' + existujici + '“ už v seznamu je. Jde-li o jiného člověka, přidej třeba iniciálu příjmení.');
      return;
    }
    if (stav.ucastnici.length >= MAX_UCASTNIKU) {
      oznacChybuJmena('Víc než ' + MAX_UCASTNIKU + ' účastníků přidat nejde.');
      return;
    }

    const provedeno = await provedZmenu(function () {
      stav.ucastnici = seradCesky(stav.ucastnici.concat(jmeno));
      stav.posledniPridany = klic;
      ulozUcastniky();
      return true;
    });
    if (provedeno) {
      el.vstupJmeno.value = '';
      el.vstupJmeno.removeAttribute('aria-invalid');
    }
    el.vstupJmeno.focus();
  }

  // Odebere jméno i všechny jeho výjimky
  function odeberUcastnika(jmeno) {
    const puvodniPocet = stav.vyjimky.length;
    stav.ucastnici = stav.ucastnici.filter(function (j) { return j !== jmeno; });
    stav.vyjimky = stav.vyjimky.filter(function (v) { return v.kdo !== jmeno && v.koho !== jmeno; });
    ulozUcastniky();
    ulozVyjimky();
    return puvodniPocet - stav.vyjimky.length;
  }

  function textSmazanychVyjimek(pocet) {
    if (pocet === 1) return ' Smazána byla i 1 související výjimka.';
    if (pocet >= 2 && pocet <= 4) return ' Smazány byly i ' + pocet + ' související výjimky.';
    return ' Smazáno bylo i ' + pocet + ' souvisejících výjimek.';
  }

  // Animace odchodu jmenovky (s pojistkou pro omezený pohyb)
  function animujOdchod(prvek) {
    return new Promise(function (hotovo) {
      if (jeOmezenyPohyb() || !prvek || !prvek.isConnected) {
        hotovo();
        return;
      }
      let ukonceno = false;
      function konec() {
        if (ukonceno) return;
        ukonceno = true;
        hotovo();
      }
      prvek.addEventListener('animationend', konec, { once: true });
      prvek.classList.remove('jmenovka--nova');
      prvek.classList.add('jmenovka--odchazi');
      setTimeout(konec, 500);
    });
  }

  async function priOdebraniJmena(jmeno, polozka) {
    // jmenovka už právě odchází, druhé kliknutí ignorujeme
    if (polozka.classList.contains('jmenovka--odchazi')) return;
    // pořadí jmenovky, aby šel fokus po odebrání na sousední
    const puvodniIndex = Array.prototype.indexOf.call(el.seznamUcastniku.children, polozka);
    let smazanoVyjimek = 0;

    const provedeno = await provedZmenu(function () {
      smazanoVyjimek = odeberUcastnika(jmeno);
      return true;
    }, function () {
      return animujOdchod(polozka);
    });
    if (!provedeno) return;

    ukazToast('Jméno „' + jmeno + '“ bylo odebráno.' + (smazanoVyjimek ? textSmazanychVyjimek(smazanoVyjimek) : ''), 'info');

    // fokus na jmenovku, která se posunula na stejné místo, jinak do pole pro jméno
    const tlacitka = el.seznamUcastniku.querySelectorAll('.tlacitko-ikona');
    if (tlacitka.length) {
      tlacitka[Math.min(Math.max(puvodniIndex, 0), tlacitka.length - 1)].focus();
    } else {
      el.vstupJmeno.focus();
    }
  }

  function vykresliUcastniky() {
    const fragment = document.createDocumentFragment();
    stav.ucastnici.forEach(function (jmeno) {
      const polozka = vytvorPrvek('li', 'jmenovka');
      if (stav.posledniPridany && klicJmena(jmeno) === stav.posledniPridany && !jeOmezenyPohyb()) {
        polozka.classList.add('jmenovka--nova');
      }
      const stitek = vytvorPrvek('div', 'jmenovka__stitek');
      stitek.appendChild(vytvorIkonu('i-hvezda', 'jmenovka__hvezda'));
      const text = vytvorPrvek('span', 'jmenovka__jmeno', jmeno);
      text.setAttribute('title', jmeno);
      stitek.appendChild(text);

      const tlacitko = vytvorPrvek('button', 'tlacitko-ikona');
      tlacitko.type = 'button';
      tlacitko.setAttribute('aria-label', 'Odebrat účastníka ' + jmeno);
      tlacitko.setAttribute('title', 'Odebrat');
      tlacitko.appendChild(vytvorIkonu('i-kos'));
      tlacitko.addEventListener('click', function () {
        priOdebraniJmena(jmeno, polozka);
      });
      stitek.appendChild(tlacitko);
      polozka.appendChild(stitek);
      fragment.appendChild(polozka);
    });
    el.seznamUcastniku.replaceChildren(fragment);
    stav.posledniPridany = '';

    const pocet = stav.ucastnici.length;
    el.pocetUcastniku.textContent = sPoctem(pocet, TVARY.ucastnik);
    el.prazdniUcastnici.hidden = pocet > 0;
    el.seznamUcastniku.hidden = pocet === 0;
  }

  /* ------------------------------------------------------------------------
     15) VÝJIMKY
     ------------------------------------------------------------------------ */

  // Naplní rozbalovací seznam jmény a zachová výběr, pokud to jde
  function naplnVyber(vyber, zastupnyText, zakazaneJmeno) {
    const puvodni = vyber.value;
    const fragment = document.createDocumentFragment();
    const zastupna = vytvorPrvek('option', '', zastupnyText);
    zastupna.value = '';
    fragment.appendChild(zastupna);
    stav.ucastnici.forEach(function (jmeno) {
      const moznost = vytvorPrvek('option', '', jmeno);
      moznost.value = jmeno;
      if (zakazaneJmeno && jmeno === zakazaneJmeno) moznost.disabled = true;
      fragment.appendChild(moznost);
    });
    vyber.replaceChildren(fragment);
    const lzeZachovat = stav.ucastnici.indexOf(puvodni) !== -1 && puvodni !== zakazaneJmeno;
    vyber.value = lzeZachovat ? puvodni : '';
  }

  function vykresliVyberyVyjimek() {
    naplnVyber(el.vyjimkaKdo, 'Vyber osobu', '');
    naplnVyber(el.vyjimkaKoho, 'Vyber osobu', el.vyjimkaKdo.value);
  }

  async function priPridaniVyjimky(udalost) {
    udalost.preventDefault();
    const kdo = el.vyjimkaKdo.value;
    const koho = el.vyjimkaKoho.value;
    const oboustranne = el.vyjimkaOboustranne.checked;

    if (stav.ucastnici.length < 2) {
      ukazToast('Výjimky jde nastavit, až budou v seznamu aspoň 2 účastníci.', 'info');
      el.vstupJmeno.focus();
      return;
    }
    if (!kdo || !koho) {
      ukazToast('Vyber v obou seznamech, kdo koho nesmí vylosovat.', 'chyba');
      (!kdo ? el.vyjimkaKdo : el.vyjimkaKoho).focus();
      return;
    }
    if (kdo === koho) {
      ukazToast('Na obou stranách je stejná osoba. Sám sebe nevylosuje nikdo už z principu, vyber prosím dva různé lidi.', 'chyba');
      el.vyjimkaKoho.focus();
      return;
    }
    const zakazane = zakazaneDvojice(stav.vyjimky);
    const uzExistuje = zakazane.has(klicDvojice(kdo, koho)) &&
      (!oboustranne || zakazane.has(klicDvojice(koho, kdo)));
    if (uzExistuje) {
      ukazToast('Tahle výjimka už v seznamu je.', 'chyba');
      return;
    }

    let rozsireno = false;
    const provedeno = await provedZmenu(function () {
      if (oboustranne) {
        // oboustranná výjimka nahradí jednosměrné výjimky mezi stejnou dvojicí
        const puvodniPocet = stav.vyjimky.length;
        stav.vyjimky = stav.vyjimky.filter(function (v) {
          return !((v.kdo === kdo && v.koho === koho) || (v.kdo === koho && v.koho === kdo));
        });
        rozsireno = stav.vyjimky.length !== puvodniPocet;
      }
      stav.vyjimky = seradVyjimky(stav.vyjimky.concat({ kdo: kdo, koho: koho, oboustranne: oboustranne }));
      ulozVyjimky();
      return true;
    });
    if (!provedeno) return;

    if (rozsireno) {
      ukazToast('Výjimka mezi jmény „' + kdo + '“ a „' + koho + '“ teď platí oboustranně.', 'uspech');
    } else {
      ukazToast('Výjimka přidána: „' + kdo + '“ nesmí vylosovat „' + koho + '“' + (oboustranne ? ' a naopak.' : '.'), 'uspech');
    }
    el.vyjimkaKdo.value = '';
    vykresliVyberyVyjimek();
    el.vyjimkaOboustranne.checked = false;

    // upozornění, pokud by s novou výjimkou už losování nešlo
    if (stav.ucastnici.length >= MIN_UCASTNIKU) {
      const zkouska = vylosujDvojice(stav.ucastnici, vytvorTestZakazu(stav.vyjimky));
      if (!zkouska.ok) ukazToast('S touto výjimkou už losování nepůjde. ' + zkouska.duvod, 'varovani');
    }
  }

  async function priSmazaniVyjimky(vyjimka) {
    const provedeno = await provedZmenu(function () {
      const pred = stav.vyjimky.length;
      stav.vyjimky = stav.vyjimky.filter(function (v) { return v !== vyjimka; });
      if (stav.vyjimky.length === pred) return false;
      ulozVyjimky();
      return true;
    });
    if (provedeno) {
      ukazToast('Výjimka byla smazána.', 'info');
      const tlacitka = el.seznamVyjimek.querySelectorAll('.tlacitko-ikona');
      if (tlacitka.length) tlacitka[0].focus();
      else el.vyjimkaKdo.focus();
    }
  }

  function vykresliVyjimky() {
    const fragment = document.createDocumentFragment();
    stav.vyjimky.forEach(function (v) {
      const polozka = vytvorPrvek('li', 'vyjimka' + (v.oboustranne ? ' vyjimka--obousmerna' : ''));
      const osoby = vytvorPrvek('div', 'vyjimka__osoby');
      osoby.appendChild(vytvorPrvek('span', 'vyjimka__jmeno', v.kdo));
      osoby.appendChild(vytvorIkonu(v.oboustranne ? 'i-oboustranne' : 'i-sipka', 'vyjimka__sipka'));
      osoby.appendChild(vytvorPrvek('span', 'jen-ctecka', v.oboustranne ? ' a ' : ' nesmí vylosovat '));
      osoby.appendChild(vytvorPrvek('span', 'vyjimka__jmeno', v.koho));
      osoby.appendChild(vytvorPrvek('span', 'jen-ctecka', v.oboustranne ? ' se nesmí vylosovat navzájem. ' : '. '));
      osoby.appendChild(vytvorPrvek('span', 'vyjimka__typ', v.oboustranne ? 'oboustranně' : 'jednosměrně'));
      polozka.appendChild(osoby);

      const tlacitko = vytvorPrvek('button', 'tlacitko-ikona');
      tlacitko.type = 'button';
      tlacitko.setAttribute('aria-label', 'Smazat výjimku: ' + v.kdo + (v.oboustranne ? ' a ' + v.koho + ' navzájem' : ' nesmí vylosovat ' + v.koho));
      tlacitko.setAttribute('title', 'Smazat výjimku');
      tlacitko.appendChild(vytvorIkonu('i-kos'));
      tlacitko.addEventListener('click', function () {
        priSmazaniVyjimky(v);
      });
      polozka.appendChild(tlacitko);
      fragment.appendChild(polozka);
    });
    el.seznamVyjimek.replaceChildren(fragment);

    const pocet = stav.vyjimky.length;
    el.pocetVyjimek.textContent = sPoctem(pocet, TVARY.vyjimka);
    el.prazdneVyjimky.hidden = pocet > 0;
    el.seznamVyjimek.hidden = pocet === 0;
  }

  /* ------------------------------------------------------------------------
     16) LOSOVÁNÍ
     ------------------------------------------------------------------------ */

  function formatujCas(casMs) {
    try {
      return new Date(casMs).toLocaleString('cs-CZ', {
        day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit'
      });
    } catch (chyba) {
      return '';
    }
  }

  function nastavIkonuStavu(idSymbolu) {
    el.stavLosovaniIkona.replaceChildren(vytvorIkonu(idSymbolu));
  }

  function vykresliLosovani() {
    const pocet = stav.ucastnici.length;
    el.losovaniSouhrn.textContent = 'Účastníci: ' + pocet + ' · Výjimky: ' + stav.vyjimky.length;
    el.stavLosovani.classList.remove('stav-losovani--hotovo', 'stav-losovani--zneplatneno');

    if (jePlatneLosovani()) {
      el.stavLosovani.classList.add('stav-losovani--hotovo');
      nastavIkonuStavu('i-fajfka');
      el.stavLosovaniTitulek.textContent = 'Vylosováno';
      el.stavLosovaniText.textContent = 'Losování proběhlo ' + formatujCas(stav.losovani.cas) +
        '. Dvojice jsou tajné – každý si v dalším kroku odhalí jen tu svou.';
      el.tlacitkoLosovatText.textContent = 'Losovat znovu';
    } else if (stav.losovani && stav.losovani.typ === 'zneplatnene') {
      el.stavLosovani.classList.add('stav-losovani--zneplatneno');
      nastavIkonuStavu('i-zvonek');
      el.stavLosovaniTitulek.textContent = 'Losování bylo zneplatněno';
      el.stavLosovaniText.textContent = 'Po losování se změnili účastníci nebo výjimky, a tak původní dvojice už neplatí. Až budete připraveni, vylosujte znovu.';
      el.tlacitkoLosovatText.textContent = 'Losovat znovu';
    } else {
      nastavIkonuStavu('i-darek');
      el.stavLosovaniTitulek.textContent = 'Zatím se nelosovalo';
      el.stavLosovaniText.textContent = pocet >= MIN_UCASTNIKU
        ? 'Všechno je připravené. Stiskni tlačítko Losovat.'
        : 'Pro losování jsou potřeba aspoň 3 účastníci. Zatím ' +
          (pocet === 0 ? 'tu nikdo není.' : (pocet === 1 ? 'je tu 1 účastník.' : 'jsou tu ' + sPoctem(pocet, TVARY.ucastnik) + '.'));
      el.tlacitkoLosovatText.textContent = 'Losovat';
    }
  }

  function ukazChybuLosovani(text) {
    el.losovaniChyba.textContent = text;
    el.losovaniChyba.hidden = false;
  }

  async function priLosovani() {
    // nejdřív rychlá kontrola, ať se zbytečně neptáme
    const predbezne = vylosujDvojice(stav.ucastnici, vytvorTestZakazu(stav.vyjimky));
    if (!predbezne.ok) {
      ukazChybuLosovani(predbezne.duvod);
      ukazToast(predbezne.duvod, 'chyba');
      return;
    }

    const opakovane = !!stav.losovani;
    const souhlas = await potvrd(opakovane ? {
      nadpis: 'Losovat znovu?',
      text: 'Nové losování nahradí předchozí výsledek. Všichni si pak budou muset svůj dárek odhalit znovu, i ti, kdo se už podívali.',
      potvrdit: 'Ano, losovat znovu',
      zrusit: 'Zrušit',
      fokusNaZruseni: true
    } : {
      nadpis: 'Spustit losování?',
      text: 'Ježíšek rozdělí dárky. Účastníci: ' + stav.ucastnici.length + ', výjimky: ' + stav.vyjimky.length +
        '. Výsledek nikdo neuvidí celý – každý si pak odhalí jen svého obdarovaného.',
      potvrdit: 'Losovat',
      zrusit: 'Ještě ne'
    });
    if (!souhlas) return;

    // samotné losování (vždy nové, nezávislé na předběžné kontrole)
    const vysledek = vylosujDvojice(stav.ucastnici, vytvorTestZakazu(stav.vyjimky));
    if (!vysledek.ok) {
      ukazChybuLosovani(vysledek.duvod);
      ukazToast(vysledek.duvod, 'chyba');
      return;
    }
    stav.losovani = {
      typ: 'platne',
      cas: Date.now(),
      podpis: podpisDat(),
      dvojice: new Map(vysledek.dvojice),
      videli: new Set()
    };
    ulozLosovani();
    el.losovaniChyba.hidden = true;
    vykresliVse();
    ukazToast('Vylosováno! Teď si každý po jednom odhalí, koho obdarovává (krok 4).', 'uspech');
  }

  /* ------------------------------------------------------------------------
     17) BEZPEČNÉ ODHALENÍ PO JEDNOM
     ------------------------------------------------------------------------ */

  function vykresliOdhaleni() {
    const platne = jePlatneLosovani();
    el.odhaleniBlok.hidden = !platne;
    el.odhaleniPrazdne.hidden = platne;

    if (!platne) {
      el.pocetOdhalenych.hidden = true;
      el.odhaleniPrazdneText.textContent = stav.losovani && stav.losovani.typ === 'zneplatnene'
        ? 'Losování bylo zneplatněno. Po novém losování si tu každý znovu odhalí svého obdarovaného.'
        : 'Nejdřív je potřeba vylosovat dvojice. Pak se tu každý dozví, koho obdarovává.';
      el.odhaleniJmeno.replaceChildren();
      el.prehledOdhaleni.replaceChildren();
      return;
    }

    const videli = stav.losovani.videli;
    el.pocetOdhalenych.hidden = false;
    el.pocetOdhalenych.textContent = 'Odhaleno ' + videli.size + ' z ' + stav.ucastnici.length;

    // výběr jména
    const puvodni = el.odhaleniJmeno.value;
    const fragment = document.createDocumentFragment();
    const zastupna = vytvorPrvek('option', '', 'Vyber své jméno');
    zastupna.value = '';
    fragment.appendChild(zastupna);
    stav.ucastnici.forEach(function (jmeno) {
      const moznost = vytvorPrvek('option', '', videli.has(jmeno) ? jmeno + ' (už odhaleno)' : jmeno);
      moznost.value = jmeno;
      fragment.appendChild(moznost);
    });
    el.odhaleniJmeno.replaceChildren(fragment);
    el.odhaleniJmeno.value = stav.ucastnici.indexOf(puvodni) !== -1 ? puvodni : '';

    // přehled, kdo už se podíval (nikdy neukazuje, kdo má koho)
    const prehled = document.createDocumentFragment();
    stav.ucastnici.forEach(function (jmeno) {
      const videl = videli.has(jmeno);
      const polozka = vytvorPrvek('li', 'prehled-odhaleni__polozka' + (videl ? ' prehled-odhaleni__polozka--videl' : ''));
      const znak = vytvorPrvek('span', 'prehled-odhaleni__znak');
      znak.appendChild(vytvorIkonu(videl ? 'i-fajfka' : 'i-darek'));
      polozka.appendChild(znak);
      const text = vytvorPrvek('span', 'prehled-odhaleni__jmeno', jmeno);
      text.setAttribute('title', jmeno);
      polozka.appendChild(text);
      polozka.appendChild(vytvorPrvek('span', 'jen-ctecka', videl ? ': už odhaleno' : ': zatím neodhaleno'));
      prehled.appendChild(polozka);
    });
    el.prehledOdhaleni.replaceChildren(prehled);
  }

  // Krátký vánoční vzkaz ke zkopírování (bez emoji)
  function sestavVzkaz(darce, obdarovany) {
    return [
      'Tajný Ježíšek 2026',
      'Připomínka pro: ' + darce,
      'Letos obdarováváš: ' + obdarovany,
      'Cenový limit: 300–500 Kč',
      'Dárek zabal, označ jménem obdarovaného a nejpozději ve středu 23. 12. 2026 ho ulož do společné krabice u stromečku.',
      'Rozbaluje se na Štědrý večer po večeři, až zazvoní zvoneček. Pšt, je to tajemství!'
    ].join('\n');
  }

  async function priOdhaleni(udalost) {
    udalost.preventDefault();
    if (!jePlatneLosovani()) {
      ukazToast('Nejdřív je potřeba vylosovat dvojice.', 'info');
      return;
    }
    const jmeno = el.odhaleniJmeno.value;
    if (!jmeno || !stav.losovani.dvojice.has(jmeno)) {
      ukazToast('Nejdřív vyber ze seznamu své jméno.', 'chyba');
      el.odhaleniJmeno.focus();
      return;
    }
    if (stav.losovani.videli.has(jmeno)) {
      const souhlas = await potvrd({
        nadpis: 'Odhalit znovu?',
        text: 'Pro jméno „' + jmeno + '“ už byl dárek jednou odhalen. Chceš ho zobrazit znovu? Ujisti se, že se nikdo jiný nedívá.',
        potvrdit: 'Ano, ukázat',
        zrusit: 'Zrušit',
        fokusNaZruseni: true
      });
      if (!souhlas) return;
    }
    stav.losovani.videli.add(jmeno);
    ulozLosovani();
    vykresliOdhaleni();
    otevriRozbaleni(jmeno, stav.losovani.dvojice.get(jmeno));
  }

  // --- Konfety z hvězdiček a vloček ---
  const Konfety = (function () {
    const platno = el.konfety;
    const ctx = platno.getContext('2d');
    let castice = [];
    let idSnimku = 0;
    let bezi = false;
    let posledniCas = 0;
    let sirka = 0;
    let vyska = 0;
    const BARVY = ['#f3d27a', '#ffe9a8', '#d4a63a', '#ff5c6c', '#ffffff', '#7fd4ff', '#6fd49b'];

    function prizpusob() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      sirka = window.innerWidth;
      vyska = window.innerHeight;
      platno.width = Math.round(sirka * dpr);
      platno.height = Math.round(vyska * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function hvezda(r) {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const uhel = (Math.PI / 5) * i - Math.PI / 2;
        const polomer = i % 2 === 0 ? r : r * 0.45;
        ctx.lineTo(Math.cos(uhel) * polomer, Math.sin(uhel) * polomer);
      }
      ctx.closePath();
      ctx.fill();
    }

    function vlocka(r) {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -r);
        ctx.moveTo(0, -r * 0.55);
        ctx.lineTo(-r * 0.3, -r * 0.8);
        ctx.moveTo(0, -r * 0.55);
        ctx.lineTo(r * 0.3, -r * 0.8);
        ctx.rotate(Math.PI / 3);
      }
      ctx.stroke();
    }

    function smycka(ted) {
      if (!bezi) return;
      const dt = Math.min(0.04, (ted - posledniCas) / 1000 || 0);
      posledniCas = ted;
      ctx.clearRect(0, 0, sirka, vyska);
      castice = castice.filter(function (c) { return c.zivot < c.delka; });
      for (const c of castice) {
        c.zivot += dt;
        c.vx *= 0.985;
        c.vy = c.vy * 0.985 + 420 * dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.rotace += c.otaceni * dt;
        const zbyva = 1 - c.zivot / c.delka;
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, zbyva * 1.6));
        ctx.translate(c.x, c.y);
        ctx.rotate(c.rotace);
        ctx.fillStyle = c.barva;
        ctx.strokeStyle = c.barva;
        ctx.lineWidth = 1.6;
        ctx.lineCap = 'round';
        if (c.tvar === 'hvezda') hvezda(c.r);
        else if (c.tvar === 'vlocka') vlocka(c.r);
        else {
          ctx.beginPath();
          ctx.arc(0, 0, c.r * 0.45, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      if (castice.length) idSnimku = window.requestAnimationFrame(smycka);
      else {
        bezi = false;
        ctx.clearRect(0, 0, sirka, vyska);
      }
    }

    function vybuch(x, y) {
      prizpusob();
      const pocet = window.innerWidth < 600 ? 70 : 110;
      for (let i = 0; i < pocet; i++) {
        const uhel = nahodne(-Math.PI * 0.95, -Math.PI * 0.05);
        const rychlost = nahodne(260, 720);
        const los = Math.random();
        castice.push({
          x: x + nahodne(-30, 30),
          y: y + nahodne(-10, 10),
          vx: Math.cos(uhel) * rychlost,
          vy: Math.sin(uhel) * rychlost,
          r: nahodne(5, 11),
          rotace: nahodne(0, Math.PI * 2),
          otaceni: nahodne(-6, 6),
          barva: BARVY[Math.floor(Math.random() * BARVY.length)],
          tvar: los < 0.45 ? 'hvezda' : los < 0.8 ? 'vlocka' : 'kruh',
          zivot: 0,
          delka: nahodne(1.6, 2.8)
        });
      }
      if (!bezi) {
        bezi = true;
        posledniCas = performance.now();
        idSnimku = window.requestAnimationFrame(smycka);
      }
    }

    function zastav() {
      bezi = false;
      window.cancelAnimationFrame(idSnimku);
      castice = [];
      ctx.clearRect(0, 0, sirka, vyska);
    }

    return { vybuch: vybuch, zastav: zastav };
  })();

  // --- Otevření a skrytí dárkové kartičky ---
  let casovaceRozbaleni = [];
  let aktualniVzkaz = '';
  let casovacKopirovani = 0;

  function vycistiCasovaceRozbaleni() {
    casovaceRozbaleni.forEach(clearTimeout);
    casovaceRozbaleni = [];
  }

  function otevriRozbaleni(darce, obdarovany) {
    vycistiCasovaceRozbaleni();
    el.praniPro.textContent = darce;
    el.praniJmeno.textContent = obdarovany;
    aktualniVzkaz = sestavVzkaz(darce, obdarovany);
    obnovTlacitkoKopirovani();

    el.rozbaleni.classList.remove('je-prichod', 'je-otevreno', 'je-prani');
    el.rozbaleni.hidden = false;
    zamkniPozadi(true);
    el.rozbaleniScena.focus();

    if (jeOmezenyPohyb()) {
      el.rozbaleni.classList.add('je-prani');
      el.tlacitkoKopirovat.focus();
      return;
    }

    // vynucení přepočtu stylů, aby se animace spustila od začátku
    void el.rozbaleni.offsetWidth;
    el.rozbaleni.classList.add('je-prichod');

    casovaceRozbaleni.push(setTimeout(function () {
      el.rozbaleni.classList.add('je-otevreno');
      const krabice = el.rozbaleni.querySelector('.darek__svg').getBoundingClientRect();
      Konfety.vybuch(krabice.left + krabice.width / 2, krabice.top + krabice.height * 0.42);
    }, 1650));

    casovaceRozbaleni.push(setTimeout(function () {
      el.rozbaleni.classList.add('je-prani');
      el.tlacitkoKopirovat.focus();
    }, 2450));
  }

  function skryjRozbaleni() {
    if (el.rozbaleni.hidden) return;
    vycistiCasovaceRozbaleni();
    Konfety.zastav();
    // výsledek úplně odstraníme ze stránky
    el.praniPro.textContent = '';
    el.praniJmeno.textContent = '';
    aktualniVzkaz = '';
    obnovTlacitkoKopirovani();
    el.rozbaleni.classList.remove('je-prichod', 'je-otevreno', 'je-prani');
    el.rozbaleni.hidden = true;
    if (el.modal.hidden) zamkniPozadi(false);

    // výběr zpět do výchozího stavu
    el.odhaleniJmeno.value = '';
    el.odhaleniJmeno.focus();

    if (jePlatneLosovani() && stav.losovani.videli.size === stav.ucastnici.length) {
      ukazToast('Všichni už znají svého obdarovaného. Veselé nakupování a krásné Vánoce!', 'uspech');
    } else {
      ukazToast('Výsledek je skrytý. Teď můžeš zařízení předat dalšímu.', 'info');
    }
  }

  // --- Kopírování vzkazu (Clipboard API se zálohou přes textarea) ---
  function obnovTlacitkoKopirovani() {
    clearTimeout(casovacKopirovani);
    el.tlacitkoKopirovat.classList.remove('je-zkopirovano');
    el.tlacitkoKopirovatText.textContent = 'Zkopírovat vzkaz';
  }

  function kopirujZalozne(text) {
    let textarea = null;
    try {
      textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.name = 'zalozni-schranka';
      textarea.setAttribute('readonly', '');
      textarea.setAttribute('aria-hidden', 'true');
      textarea.tabIndex = -1;
      textarea.className = 'skryta-schranka';
      el.rozbaleni.appendChild(textarea);
      textarea.select();
      textarea.setSelectionRange(0, text.length);
      return document.execCommand('copy');
    } catch (chyba) {
      return false;
    } finally {
      if (textarea) textarea.remove();
    }
  }

  async function zkopirujText(text) {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function' && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (chyba) {
      /* Clipboard API selhalo, zkusíme zálohu níže */
    }
    return kopirujZalozne(text);
  }

  async function priKopirovani() {
    if (!aktualniVzkaz) return;
    const povedlo = await zkopirujText(aktualniVzkaz);
    el.tlacitkoKopirovat.focus();
    if (povedlo) {
      el.tlacitkoKopirovat.classList.add('je-zkopirovano');
      el.tlacitkoKopirovatText.textContent = 'Zkopírováno!';
      ukazToast('Zkopírováno! Vzkaz máš ve schránce.', 'uspech');
      clearTimeout(casovacKopirovani);
      casovacKopirovani = setTimeout(obnovTlacitkoKopirovani, 2600);
    } else {
      ukazToast('Kopírování se nepovedlo. Prohlížeč přístup ke schránce nepovolil, opiš si prosím jméno ručně.', 'chyba');
    }
  }

  /* ------------------------------------------------------------------------
     17b) LADOVSKÁ MINIHRA: NAJDI ROZDÍLY
     Levý obrázek je předloha. Pravý vzniká jejím zkopírováním a v každé hře
     se na něm náhodně změní 7 z celkové zásoby rozdílů.
     ------------------------------------------------------------------------ */

  const Minihra = (function () {
    const POCET_ROZDILU = 7;
    const KROK_LUPY = 12;

    // Zásoba možných rozdílů: cíl (data-r), druh úpravy a popis pro hráče
    const ZASOBA = [
      { cil: 'kour', uprava: 'skryt', popis: 'z komína chaloupky se nekouří' },
      { cil: 'okno', uprava: 'barva', barva: '#26375f', popis: 'jedno okno chaloupky nesvítí' },
      { cil: 'hvezda', uprava: 'skryt', popis: 'na nebi chybí velká hvězda' },
      { cil: 'vrana', uprava: 'skryt', popis: 'z plotu odletěla vrána' },
      { cil: 'nos', uprava: 'skryt', popis: 'sněhulák přišel o mrkev' },
      { cil: 'sala', uprava: 'barva', barva: '#2e7a4f', popis: 'sněhulák má zelenou šálu' },
      { cil: 'cepice', uprava: 'barva', barva: '#2f5aa0', popis: 'sáňkař má modrou čepici' },
      { cil: 'krizek', uprava: 'skryt', popis: 'na kostelní věži chybí křížek' },
      { cil: 'hodiny', uprava: 'skryt', popis: 'z kostelní věže zmizely hodiny' },
      { cil: 'jedlicka', uprava: 'skryt', popis: 'u plotu chybí malá jedlička' },
      { cil: 'dvere', uprava: 'barva', barva: '#b3141f', popis: 'dveře chaloupky jsou červené' },
      { cil: 'pes', uprava: 'skryt', popis: 'pejsek utekl' },
      { cil: 'hrnec', uprava: 'barva', barva: '#b0473a', popis: 'sněhulák má na hlavě červený hrnec' },
      { cil: 'sane', uprava: 'barva', barva: '#3f6b4a', popis: 'sáně jsou zelené' }
    ];
    const TVARY_ROZDIL = ['rozdíl', 'rozdíly', 'rozdílů'];

    const levyRam = $('#minihra-levy-ram');
    const pravyRam = $('#minihra-pravy-ram');
    const levySvg = $('#lada-levy');
    let pravySvg = null;

    const hra = {
      aktivni: [],     // { definice, stred: {x, y, r} | null, nalezeno }
      nalezeno: 0,
      chyby: 0,
      napovedy: 0,
      start: 0,
      konec: 0,
      casovac: 0,
      lupa: { x: 300, y: 200 },
      casovacNapovedy: 0
    };

    function formatujDobu(sekundy) {
      const m = Math.floor(sekundy / 60);
      const s = sekundy % 60;
      return m + ':' + String(s).padStart(2, '0');
    }

    function uplynulo() {
      if (!hra.start) return 0;
      return Math.floor(((hra.konec || Date.now()) - hra.start) / 1000);
    }

    function nactiNejlepsi() {
      const text = nactiZUloziste(KLIC.nejlepsiCas);
      if (text === null) return null;
      const cislo = Number(text);
      if (!Number.isInteger(cislo) || cislo < 1 || cislo > 86400) {
        smazZUloziste(KLIC.nejlepsiCas);
        return null;
      }
      return cislo;
    }

    function vykresliStatistiky() {
      $('#minihra-pocet').textContent = 'Nalezeno ' + hra.nalezeno + ' ze ' + POCET_ROZDILU;
      $('#minihra-cas').textContent = formatujDobu(uplynulo());
      $('#minihra-chyby').textContent = String(hra.chyby);
      $('#minihra-napovedy').textContent = String(hra.napovedy);
      const nejlepsi = nactiNejlepsi();
      $('#minihra-nejlepsi').textContent = nejlepsi ? formatujDobu(nejlepsi) : 'zatím žádný';
    }

    function nastavHlasku(text, druh) {
      const hlaska = $('#minihra-hlaska');
      hlaska.textContent = text;
      hlaska.classList.toggle('minihra__hlaska--uspech', druh === 'uspech');
      hlaska.classList.toggle('minihra__hlaska--vedle', druh === 'vedle');
    }

    // Vrstva pro značky (kroužky, křížky, nápovědu) na konci SVG
    function vrstvaZnacek(svg) {
      let vrstva = svg.querySelector('.minihra__znacky');
      if (!vrstva) {
        vrstva = document.createElementNS(SVG_NS, 'g');
        vrstva.setAttribute('class', 'minihra__znacky');
        svg.appendChild(vrstva);
      }
      return vrstva;
    }

    function svgPrvek(nazev, atributy) {
      const prvek = document.createElementNS(SVG_NS, nazev);
      Object.keys(atributy).forEach(function (klic) { prvek.setAttribute(klic, String(atributy[klic])); });
      return prvek;
    }

    // Střed a poloměr rozdílu v souřadnicích obrázku (počítá se z levé předlohy)
    function stredRozdilu(polozka) {
      if (polozka.stred) return polozka.stred;
      const prvek = levySvg.querySelector('[data-r="' + polozka.definice.cil + '"]');
      const maticeSvg = levySvg.getScreenCTM();
      if (!prvek || !maticeSvg) return null;
      // rámeček prvku na obrazovce převedený zpět do souřadnic obrázku
      // (funguje i pro <use> a prvky s transformací)
      const box = prvek.getBoundingClientRect();
      if (!box.width && !box.height) return null;
      const prevod = maticeSvg.inverse();
      const rohy = [[box.left, box.top], [box.right, box.top], [box.left, box.bottom], [box.right, box.bottom]]
        .map(function (r) { return new DOMPoint(r[0], r[1]).matrixTransform(prevod); });
      const xs = rohy.map(function (b) { return b.x; });
      const ys = rohy.map(function (b) { return b.y; });
      const minX = Math.min.apply(null, xs);
      const maxX = Math.max.apply(null, xs);
      const minY = Math.min.apply(null, ys);
      const maxY = Math.max.apply(null, ys);
      polozka.stred = {
        x: (minX + maxX) / 2,
        y: (minY + maxY) / 2,
        r: Math.max(20, Math.max(maxX - minX, maxY - minY) / 2 + 8)
      };
      return polozka.stred;
    }

    // Převod bodu na obrazovce do souřadnic obrázku 600 x 400
    function bodVObrazku(svg, klientX, klientY) {
      const matice = svg.getScreenCTM();
      if (!matice) return null;
      return new DOMPoint(klientX, klientY).matrixTransform(matice.inverse());
    }

    function zrusNapovedu() {
      clearTimeout(hra.casovacNapovedy);
      [levySvg, pravySvg].forEach(function (svg) {
        if (!svg) return;
        svg.querySelectorAll('.minihra-napoveda').forEach(function (p) { p.remove(); });
      });
    }

    function nakresliKruh(stred) {
      [levySvg, pravySvg].forEach(function (svg) {
        const vrstva = vrstvaZnacek(svg);
        vrstva.appendChild(svgPrvek('circle', { class: 'minihra-kruh minihra-kruh--podklad', cx: stred.x, cy: stred.y, r: stred.r, pathLength: 100 }));
        vrstva.appendChild(svgPrvek('circle', { class: 'minihra-kruh', cx: stred.x, cy: stred.y, r: stred.r, pathLength: 100 }));
      });
    }

    function nakresliVedle(svg, bod) {
      const krizek = svgPrvek('path', {
        class: 'minihra-vedle',
        d: 'M' + (bod.x - 8) + ' ' + (bod.y - 8) + 'l16 16M' + (bod.x + 8) + ' ' + (bod.y - 8) + 'l-16 16'
      });
      vrstvaZnacek(svg).appendChild(krizek);
      setTimeout(function () { krizek.remove(); }, 850);
    }

    function spustCas() {
      if (hra.start) return;
      hra.start = Date.now();
      hra.casovac = setInterval(vykresliStatistiky, 1000);
    }

    function zastavCas() {
      clearInterval(hra.casovac);
      hra.casovac = 0;
    }

    function textZbyva(pocet) {
      return (pocet >= 2 && pocet <= 4 ? 'Zbývají ještě ' : 'Zbývá ještě ') + sPoctem(pocet, TVARY_ROZDIL) + '.';
    }

    // Vyhodnocení pokusu v bodě obrázku
    function zkus(bod, svg) {
      if (!bod || hra.nalezeno === POCET_ROZDILU) return;
      spustCas();
      let nejblizsi = null;
      let nejmensi = Infinity;
      hra.aktivni.forEach(function (polozka) {
        if (polozka.nalezeno) return;
        const stred = stredRozdilu(polozka);
        if (!stred) return;
        const vzdalenost = Math.hypot(bod.x - stred.x, bod.y - stred.y);
        if (vzdalenost <= stred.r && vzdalenost < nejmensi) {
          nejmensi = vzdalenost;
          nejblizsi = polozka;
        }
      });

      if (!nejblizsi) {
        // už nalezený rozdíl se za chybu nepočítá
        const uzNalezeny = hra.aktivni.some(function (polozka) {
          return polozka.nalezeno && polozka.stred && Math.hypot(bod.x - polozka.stred.x, bod.y - polozka.stred.y) <= polozka.stred.r;
        });
        if (uzNalezeny) {
          nastavHlasku('Tenhle rozdíl už je označený. ' + textZbyva(POCET_ROZDILU - hra.nalezeno), '');
          return;
        }
        hra.chyby++;
        nakresliVedle(svg, bod);
        nastavHlasku('Vedle. Tady se obrázky neliší, zkus to jinde.', 'vedle');
        vykresliStatistiky();
        return;
      }

      nejblizsi.nalezeno = true;
      hra.nalezeno++;
      zrusNapovedu();
      nakresliKruh(nejblizsi.stred);

      if (hra.nalezeno === POCET_ROZDILU) {
        hra.konec = Date.now();
        zastavCas();
        const doba = Math.max(1, uplynulo());
        const nejlepsi = nactiNejlepsi();
        const rekord = !nejlepsi || doba < nejlepsi;
        if (rekord) ulozDoUloziste(KLIC.nejlepsiCas, String(doba));
        levyRam.classList.add('je-hotovo');
        pravyRam.classList.add('je-hotovo');
        const text = 'Hotovo! Všech 7 rozdílů je nalezeno za ' + formatujDobu(doba) +
          (hra.chyby ? ', chybných pokusů: ' + hra.chyby : ' a bez jediného chybného pokusu') + '.' +
          (rekord ? ' To je nový nejlepší čas!' : '') + ' Poslední rozdíl: ' + nejblizsi.definice.popis + '.';
        nastavHlasku(text, 'uspech');
        ukazToast('Všechny rozdíly nalezeny za ' + formatujDobu(doba) + '. Ježíšek by se nestyděl!', 'uspech');
      } else {
        nastavHlasku('Správně, ' + nejblizsi.definice.popis + '. ' + textZbyva(POCET_ROZDILU - hra.nalezeno), 'uspech');
      }
      vykresliStatistiky();
    }

    function priKliknuti(udalost, svg) {
      if (!svg) return;
      const bod = bodVObrazku(svg, udalost.clientX, udalost.clientY);
      if (svg === pravySvg && bod) posunLupu(bod.x, bod.y);
      zkus(bod, svg);
    }

    function posunLupu(x, y) {
      hra.lupa.x = Math.min(590, Math.max(10, x));
      hra.lupa.y = Math.min(390, Math.max(10, y));
      const lupa = pravySvg && pravySvg.querySelector('.minihra__lupa');
      if (lupa) lupa.setAttribute('transform', 'translate(' + hra.lupa.x.toFixed(1) + ' ' + hra.lupa.y.toFixed(1) + ')');
    }

    function priKlavese(udalost) {
      const krok = udalost.shiftKey ? KROK_LUPY * 3 : KROK_LUPY;
      const posuny = { ArrowLeft: [-krok, 0], ArrowRight: [krok, 0], ArrowUp: [0, -krok], ArrowDown: [0, krok] };
      if (posuny[udalost.key]) {
        udalost.preventDefault();
        posunLupu(hra.lupa.x + posuny[udalost.key][0], hra.lupa.y + posuny[udalost.key][1]);
      } else if (udalost.key === 'Enter' || udalost.key === ' ') {
        udalost.preventDefault();
        zkus({ x: hra.lupa.x, y: hra.lupa.y }, pravySvg);
      }
    }

    function napoveda() {
      const zbyvajici = hra.aktivni.filter(function (polozka) { return !polozka.nalezeno; });
      if (!zbyvajici.length) {
        nastavHlasku('Všechny rozdíly už jsou nalezené. Zkus novou hru.', '');
        return;
      }
      spustCas();
      zrusNapovedu();
      const polozka = zbyvajici[nahodnyIndex(zbyvajici.length)];
      const stred = stredRozdilu(polozka);
      if (!stred) return;
      hra.napovedy++;
      [levySvg, pravySvg].forEach(function (svg) {
        vrstvaZnacek(svg).appendChild(svgPrvek('circle', { class: 'minihra-napoveda', cx: stred.x, cy: stred.y, r: stred.r + 6 }));
      });
      hra.casovacNapovedy = setTimeout(zrusNapovedu, 2600);
      nastavHlasku('Nápověda: podívej se na místo, které se právě rozblikalo. Klikni do něj a rozdíl se označí.', '');
      posunLupu(stred.x, stred.y);
      vykresliStatistiky();
    }

    // Nová hra: čistá kopie obrázku a náhodný výběr rozdílů
    function novaHra() {
      zastavCas();
      zrusNapovedu();
      vrstvaZnacek(levySvg).replaceChildren();
      levyRam.classList.remove('je-hotovo');
      pravyRam.classList.remove('je-hotovo');

      pravySvg = levySvg.cloneNode(true);
      pravySvg.removeAttribute('id');
      pravySvg.setAttribute('aria-label', 'Upravený ladovský obrázek se sedmi rozdíly');
      vrstvaZnacek(pravySvg).replaceChildren();

      const vyber = zamichej(ZASOBA).slice(0, POCET_ROZDILU);
      hra.aktivni = vyber.map(function (definice) {
        const prvek = pravySvg.querySelector('[data-r="' + definice.cil + '"]');
        if (prvek) {
          if (definice.uprava === 'skryt') prvek.setAttribute('visibility', 'hidden');
          else prvek.setAttribute('fill', definice.barva);
        }
        return { definice: definice, stred: null, nalezeno: false };
      });

      // lupa pro ovládání klávesnicí
      const lupa = svgPrvek('g', { class: 'minihra__lupa' });
      lupa.appendChild(svgPrvek('circle', { cx: 0, cy: 0, r: 22 }));
      lupa.appendChild(svgPrvek('circle', { cx: 0, cy: 0, r: 22 }));
      pravySvg.appendChild(lupa);
      pravyRam.replaceChildren(pravySvg);
      posunLupu(300, 200);

      hra.nalezeno = 0;
      hra.chyby = 0;
      hra.napovedy = 0;
      hra.start = 0;
      hra.konec = 0;
      nastavHlasku('Nová hra je připravená. Čas se spustí prvním kliknutím do obrázku.', '');
      vykresliStatistiky();
    }

    function inicializuj() {
      if (!levyRam || !pravyRam || !levySvg) return;
      levyRam.addEventListener('click', function (udalost) { priKliknuti(udalost, levySvg); });
      pravyRam.addEventListener('click', function (udalost) { priKliknuti(udalost, pravySvg); });
      pravyRam.addEventListener('keydown', priKlavese);
      $('#minihra-nova').addEventListener('click', function () {
        novaHra();
        ukazToast('Nová hra: vybralo se jiných 7 rozdílů.', 'info');
      });
      $('#minihra-napoveda').addEventListener('click', napoveda);
      novaHra();
    }

    return { inicializuj: inicializuj };
  })();

  /* ------------------------------------------------------------------------
     18) VYKRESLENÍ A INICIALIZACE
     ------------------------------------------------------------------------ */

  function vykresliVse() {
    vykresliUcastniky();
    vykresliVyberyVyjimek();
    vykresliVyjimky();
    vykresliLosovani();
    vykresliOdhaleni();
  }

  function navesUdalosti() {
    el.formularJmeno.addEventListener('submit', priPridaniJmena);
    el.vstupJmeno.addEventListener('input', function () {
      el.vstupJmeno.removeAttribute('aria-invalid');
    });

    el.formularVyjimka.addEventListener('submit', priPridaniVyjimky);
    el.vyjimkaKdo.addEventListener('change', function () {
      naplnVyber(el.vyjimkaKoho, 'Vyber osobu', el.vyjimkaKdo.value);
    });

    el.tlacitkoLosovat.addEventListener('click', priLosovani);

    el.formularOdhaleni.addEventListener('submit', priOdhaleni);
    el.tlacitkoKopirovat.addEventListener('click', priKopirovani);
    el.tlacitkoSkryt.addEventListener('click', skryjRozbaleni);

    el.modalPotvrdit.addEventListener('click', function () { zavriModal(true); });
    el.modalZrusit.addEventListener('click', function () { zavriModal(false); });
    el.modalPozadi.addEventListener('click', function () { zavriModal(false); });

    // Klávesnice: Esc zavírá dialogy, Tab zůstává uvnitř otevřeného dialogu
    document.addEventListener('keydown', function (udalost) {
      if (!el.modal.hidden) {
        if (udalost.key === 'Escape') {
          udalost.preventDefault();
          zavriModal(false);
        } else if (udalost.key === 'Tab') {
          udrzFokus(el.modalOkno, udalost);
        }
        return;
      }
      if (!el.rozbaleni.hidden) {
        if (udalost.key === 'Escape') {
          udalost.preventDefault();
          skryjRozbaleni();
        } else if (udalost.key === 'Tab') {
          udrzFokus(el.rozbaleniScena, udalost);
        }
      }
    });

    // Změna velikosti okna: přepočet girlandy a sněhu
    let casovacVelikosti = 0;
    let posledniSirka = window.innerWidth;
    window.addEventListener('resize', function () {
      clearTimeout(casovacVelikosti);
      casovacVelikosti = setTimeout(function () {
        Snih.prizpusob();
        if (window.innerWidth !== posledniSirka) {
          posledniSirka = window.innerWidth;
          vykresliGirlandu();
        }
      }, 150);
    });
  }

  function init() {
    const hlaseni = nactiStav();
    vytvorHvezdy();
    vykresliGirlandu();
    inicializujSnih();
    spustOdpocet();
    navesUdalosti();
    vykresliVse();
    Minihra.inicializuj();
    hlaseni.forEach(function (text) { ukazToast(text, 'varovani'); });
  }

  init();
})();
