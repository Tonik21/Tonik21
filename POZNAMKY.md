# Tajný Ježíšek 2026

Vánoční webová aplikace pro losování dárků mezi přáteli, v rodině nebo v kanceláři. Účastníci si zapíší jména, nastaví výjimky (kdo koho nesmí vylosovat), aplikace spravedlivě a náhodně vylosuje dvojice a pak si každý po jednom v soukromí odhalí, koho letos obdarovává. Celá výsledková tabulka se nikdy nezobrazí.

Aplikace je napsaná v čistém HTML, CSS a vanilla JavaScriptu, bez knihoven, bez externích písem a obrázků. Funguje po dvojkliku přes file:// bez serveru a data ukládá do localStorage prohlížeče.

## První prompt

````text
Jsi špičkový frontend vývojář a UI designér. Postav kompletně a samostatně, od začátku do konce, webovou aplikaci „Tajný Ježíšek 2026“ podle zadání níže. Na nic se mě neptej. Všechno rozhodni sám tak, aby výsledek byl co nejkrásnější a stoprocentně funkční. Pracuj ve složce, kterou mám otevřenou jako pracovní.

## 0) TVRDÁ PRAVIDLA (když je porušíš, úkol neplní zadání)
- Jen čisté HTML, CSS a vanilla JavaScript. Žádné frameworky ani knihovny (Tailwind, Bootstrap, React, jQuery, GSAP, Three.js…), žádné CDN a žádné Google Fonts ani jiná externí písma. Používej systémová písma.
- Žádné externí obrázky ani odkazy na fotobanky. Grafiku dělej jen přes CSS, inline SVG nebo <canvas>. Atribut xmlns="http://www.w3.org/2000/svg" u inline SVG je v pořádku.
- ŽÁDNÉ EMOJI. Nikde: ani v textech, tlačítkách, nadpisech, hláškách, ve vzkazu ke kopírování, ve faviconu, v CSS (content), v JS ani v POZNAMKY.md. Všechny ikony (stromeček, dárek, hvězda, vločka, zvoneček, svíčka, sobík, perníček, koš na mazání…) nakresli jako vlastní inline SVG.
- Žádné build nástroje (npm, SASS, Vite…), žádné type="module", import/export ani fetch lokálních souborů. Stránka musí fungovat po dvojkliku přes file:// bez serveru.
- Žádný zvuk, žádné <audio>, hudba ani koledy.
- Žádná nefunkční tlačítka ani dekorativní atrapy. Každý ovládací prvek musí opravdu něco dělat. Nepřidávej odkazy, které nikam nevedou.
- Nic nestahuj z GitHubu, CodePenu ani odjinud. Všechno napiš sám.
- Celá aplikace je v češtině: <html lang="cs">, všechny texty, popisky, hlášky, title, aria-label, placeholdery i odpočet. Skloňuj správně: 1 den / 2 dny / 5 dní, 1 hodina / 2 hodiny / 5 hodin, 1 minuta / 2 minuty / 5 minut, 1 sekunda / 2 sekundy / 5 sekund, 1 prompt / 2 prompty / 5 promptů.
- V konzoli (F12) nesmí být žádná chyba ani varování.

## 1) SOUBORY
- index.html pro strukturu, style.css pro celý vzhled, script.js pro celou logiku (načti ho přes <script src="script.js" defer></script>) a POZNAMKY.md.
- Favicon udělej jako inline SVG data-URI s nakresleným stromečkem, ať prohlížeč nehledá favicon.ico.
- Kód piš přehledně a okomentuj ho česky.

## 2) FUNKCE (všechny jsou povinné)
1. HLAVIČKA: název akce a živý odpočet do 24. 12. 2026 v 18:00 místního času (new Date(2026, 11, 24, 18, 0, 0)). Zobrazuj dny, hodiny, minuty a sekundy a aktualizuj je každou sekundu. Po uplynutí ukaž místo odpočtu slavnostní hlášku „Je Štědrý večer! Veselé Vánoce!“. Čísla nastav na font-variant-numeric: tabular-nums, ať neposkakují.
2. ÚČASTNÍCI: přidání jména tlačítkem i Enterem a odebrání každého jména. Ošetři prázdné jméno, duplicity (nezáleží na velikosti písmen ani mezerách) a rozumnou maximální délku. Ukazuj počet účastníků a řaď je podle české abecedy (localeCompare 'cs'). Seznam ukládej do localStorage a po obnovení stránky ho načti. Jména vkládej výhradně přes textContent, nikdy přes innerHTML.
3. VÝJIMKY (zakázané dvojice): dva rozbalovací seznamy s aktuálními účastníky („kdo“ → „nesmí vylosovat koho“) a volba „platí oboustranně“. Zakaž stejnou osobu na obou stranách i duplicitní výjimky. Každou výjimku jde smazat. Ukládej je do localStorage. Při odebrání účastníka automaticky smaž i jeho výjimky.
4. LOSOVÁNÍ: vytvoř náhodnou permutaci, ve které nikdo nevylosuje sám sebe ani zakázanou osobu a každý dostane dárek právě od jednoho člověka. Použij backtracking se zamíchaným pořadím (Fisher–Yates). Řešení se tak vždy najde, pokud existuje, a výsledek je opravdu náhodný. Když řešení neexistuje, vysvětli česky proč (např. příliš mnoho výjimek). Minimum jsou 3 účastníci. Když losovat nejde, vysvětli hláškou proč, místo aby tlačítko jen zešedlo. Výsledek ulož do localStorage mírně zakódovaný (Base64). POZOR: btoa neumí diakritiku, použij TextEncoder nebo btoa(unescape(encodeURIComponent(...))). Když se po losování změní účastníci nebo výjimky, výsledek zneplatni a upozorni na to. Nové losování proběhne až po potvrzení.
5. BEZPEČNÉ ODHALENÍ PO JEDNOM: účastník vybere své jméno a stiskne „Odhalit můj dárek“. Výsledek se ukáže na SAMOSTATNÉ DÁRKOVÉ KARTIČCE (animace rozbalení dárku, mašle, třpyt) s textem „Letos obdarováváš: Jana“. Na kartičce je tlačítko „Zkopírovat vzkaz“, které zkopíruje krátký vánoční vzkaz pro připomenutí (bez emoji). Použij navigator.clipboard a jako zálohu skrytou textarea s execCommand, obojí v try/catch, a potvrď „Zkopírováno!“. Tlačítko „Skrýt a předat dalšímu“ výsledek úplně schová a vrátí výběr do výchozího stavu. Ukazuj, kdo už se podíval (SVG fajfka), ale nikde neukazuj, kdo má koho. Celou výsledkovou tabulku nikdy nezobrazuj.
6. PRAVIDLA VÝMĚNY DÁRKŮ: 3–4 přehledné odstavce s vlastními SVG ikonkami. Zahrň cenový limit (300–500 Kč), termín a způsob předání, zachování tajemství, tipy na dárek a českou tradici (dárky nosí Ježíšek a rozbalují se po štědrovečerní večeři, až zazvoní zvoneček).
7. PATIČKA: „© 2026 Antonín Kordík“, „Vytvořeno pomocí AI: [doplň přesný název nástroje/aplikace, ve které běžíš, a přesný název modelu]“ a „přibližně 1 prompt“.

Každý přístup k localStorage obal do try/catch a ošetři poškozená data (nevalidní JSON). Aplikace nesmí spadnout. Klíče pojmenuj s předponou tajnyJezisek2026_.

## 3) VZHLED: HODNĚ VÁNOČNÍ, jako z vánoční reklamy
Chci maximální vánoční atmosféru, ale elegantní a přehlednou, žádný kýčovitý chaos. Všechno kresli v CSS a SVG, bez emoji.
- Paleta: hluboká noční modrá, jedlově zelená, sytá vánoční červená, zlatá, smetanová a sněhově bílá. Barvy dej do CSS proměnných v :root.
- Písmo: slavnostní patkové na nadpisy (Georgia, "Times New Roman", serif) a čisté bezpatkové na text (system-ui, "Segoe UI", sans-serif).
- PADAJÍCÍ SNÍH na canvasu (vločky kreslené, ne znaky) s funkčním přepínačem „Sníh: zapnuto / vypnuto“ se SVG vločkou. Stav ulož do localStorage. Respektuj prefers-reduced-motion.
- Noční obloha s třpytivými hvězdami a měsícem, zasněžené kopce z inline SVG pod hlavičkou, rozsvícený stromeček z inline SVG s jemně blikajícími světýlky a girlanda barevných žárovek přes horní okraj. Blikání ať je pomalé a jemné.
- Odpočet jako vánoční baňky nebo dvířka adventního kalendáře.
- Sekce jako dárkové krabice nebo karty se „sněhovou čepicí“ nahoře a mašlí v rohu. Mezi sekce dej ozdobné oddělovače ze SVG (hvězdičky, jehličnaté větvičky, perníčky).
- Tlačítka jako cukrové hole (repeating-linear-gradient) nebo červeno-zlatá se třpytem. Výrazné stavy hover, focus a active.
- Účastníci jako jmenovky na dárcích, s jemnou animací přidání a odebrání.
- Odhalení: dárková krabice ze SVG/CSS, ze které odletí víko, vyletí hvězdičky a vločky (konfety ve vanilla JS) a objeví se kartička jako vánoční přání.
- Plně responzivní (mobil i desktop) a přístupná: labely, aria-live pro hlášky, viditelný focus, ovládání klávesnicí, dobrý kontrast a aria-label u tlačítek, která mají jen ikonu.
- Hlášky ukazuj jako hezké toasty, ne přes alert(). Potvrzení dělej ve vlastním vánočním modálním okně, které zavírá i Esc.

## 4) KONTROLA: projdi všechno aspoň třikrát
Po dopsání nekonči. Proveď tři kola kontroly a všechno nalezené oprav:
1. FUNKČNÍ KOLO: projdi každý bod z části 2 a ověř, že opravdu funguje. Mysli i na okrajové případy: 0–2 účastníci, duplicity, jména s diakritikou (Šárka, Jiří, Čeněk, Žofie), nemožné losování, odebrání účastníka po losování, obnovení stránky a poškozený localStorage. Je-li k dispozici Node, otestuj logiku losování dočasným skriptem v systémové dočasné složce mimo projekt: stovky běhů s výjimkami, pokaždé musí vzniknout platná permutace, nebo správná hláška. Spusť i node --check script.js.
2. KOLO ZAKÁZANÝCH VĚCÍ: prohledej všechny soubory na http, cdn, import, module, <audio, fetch, innerHTML s uživatelskými daty, console.log, anglické texty a JAKÉKOLI EMOJI. Co tam nepatří, odstraň.
3. VIZUÁLNÍ KOLO: uhlaď zarovnání, mezery, mobilní zobrazení, kontrast a animace. Ať to působí jako hotový produkt.
Pokud máš k dispozici prohlížeč v headless režimu (Chrome nebo Edge), otevři index.html přes file:// a zkontroluj konzoli. Jinak kód pečlivě projdi čtením.

## 5) POZNAMKY.md (česky, bez emoji)
- Název projektu a krátký popis.
- Sekci „První prompt“ s DOSLOVNOU a NEZKRÁCENOU kopií celého tohoto promptu v bloku kódu. Ohraničení zvol tak, aby nekolidovalo se znaky v promptu, třeba čtyři zpětné apostrofy.
- Použitý nástroj a přesný název modelu.
- Počet promptů (zatím 1) a seznam promptů, kam se budou dopisovat další.
- Seznam funkcí a návod ke spuštění (dvojklik na index.html).

## 6) GIT
1. git init v této složce, pokud tu repozitář ještě není.
2. Pokud chybí git config user.name nebo user.email, nastav je jen lokálně pro tento repozitář: jméno „Antonín Kordík“ a zástupný e-mail, např. autor@example.com.
3. Ujisti se, že ve složce nezůstaly žádné dočasné soubory.
4. git add . → git commit -m "První funkční verze" → git tag v1. Commit musí obsahovat i POZNAMKY.md.
5. Ověř git status (čistý pracovní strom), git tag (obsahuje v1) a git log --oneline.
Tag v1 už nikdy nepřesouvej. Každá další úprava jde do nového commitu.

## 7) ZÁVĚR
Nakonec mi česky napiš krátké shrnutí: seznam souborů, jak aplikaci otevřít, výstup git status a git tag a kontrolní seznam všech 10 bodů zadání (7 funkcí, POZNAMKY.md, Git s tagem v1, čistá konzole a čeština) se slovem HOTOVO u každého.
````

## Použitý nástroj a model

- Nástroj: Claude Code (cloudové prostředí claude.ai/code, webová aplikace Claude)
- Model: Claude Opus 5.5 (identifikátor modelu claude-opus-5-5)

## Prompty

Počet promptů: 9 (přibližně 9 promptů)

1. První prompt – kompletní zadání aplikace (viz sekce „První prompt“ výše).
2. „dej mi notifikaci na mobilaz budes hotov“ – odeslání notifikace o dokončení.
3. „udelej zipa porc mi to nejde stahnout“ – zabalení projektu do zipu ke stažení.
4. „Clone the repository Tonik21/Tonik21 into this session.“ – naklonování repozitáře na GitHubu.
5. „Nahrát do repozitáře“ – nahrání aplikace do repozitáře Tonik21/Tonik21.
6. „tak povedlo se ti to, ale chtel bych po tobe mensi zlepseni grafiky tak ze bych tam pridal Ladovske Tema takze zkus se obrazkama inspirovat nakyma vanocnima malbama Josefa Lady. pridej tma nakou minihru ze tam budes treba hledat rozdily v nakym tom ladovskym obrazku“ – ladovské téma a minihra Najdi rozdíly.
7. „udelej zase zipa at si to muzu stahnout“ – nový zip ke stažení.
8. „takze... zklamals me ted po tbe budu chtit aby ses zbavil toho odpornyho stromu a prestal delat takhlew hnsuny svgcka chci to vic slopovksy a chtelo by to jeste nakou vtipnou background animaci treba jak tam ten kluk jede na sanich a sni ho ledni medved pak jak tam je yetti nebo neco a smaz ty rozdily omlouvam se“ – odstranění stromečku a minihry, poctivější ladovská kresba a vtipná animace v pozadí. (Na doplňující otázku, co znamená „slopovsky“, přišla odpověď „Víc jako Lada“.)
9. „animace nefungujou, a ten horni obrazek je cutlej a jeste k tomu mozna to vlastne zmensi aby tam byla jenom to s tim losovanim a to ze tam priadvam ty lidi“ – přepínač animace (zapnutý i při omezeném pohybu v systému), krajina se už neořezává, aplikace zjednodušena jen na účastníky, losování a odhalení (výjimky a pravidla odstraněny).

Poznámka: po krátkém přerušení práce na první verzi přišla jen pokračovací zpráva „muzes pohnout“, která nepřinesla žádné nové zadání, proto se jako samostatný prompt nepočítá.

Další prompty se budou dopisovat sem.

## Funkce

1. Hlavička s názvem akce a živým odpočtem do Štědrého večera 24. 12. 2026 v 18:00 (dny, hodiny, minuty, sekundy se správným skloňováním, aktualizace každou sekundu, tabulková čísla). Po uplynutí se zobrazí hláška „Je Štědrý večer! Veselé Vánoce!“. Odpočet má podobu vánočních baněk.
2. Účastníci: přidání tlačítkem i Enterem, odebrání, ošetření prázdného jména, duplicit (bez ohledu na velikost písmen a mezery) a maximální délky 30 znaků (nejvýš 60 účastníků). Řazení podle české abecedy, počet účastníků, ukládání do localStorage. Jména se vkládají jen přes textContent. Jmenovky na dárcích s animací přidání a odebrání.
3. Losování: náhodná permutace, ve které nikdo nevylosuje sám sebe a každý dostane dárek právě od jednoho člověka. Backtracking se zamícháním Fisher–Yates (náhoda z crypto.getRandomValues). Algoritmus umí i zakázané dvojice a česky vysvětlí, proč losovat nejde, ale od promptu 9 aplikace výjimky nenabízí (zadavatel chtěl jen účastníky a losování). Minimum 3 účastníci, jinak aplikace vysvětlí proč. Výsledek se ukládá v Base64 přes TextEncoder (diakritika funguje). Změna účastníků po losování vyžaduje potvrzení a výsledek zneplatní. Každé losování se potvrzuje ve vlastním modálním okně.
4. Bezpečné odhalení po jednom: výběr jména, tlačítko „Odhalit můj dárek“, animace dárkové krabice (odletí víko, vyletí hvězdičky a vločky z canvasu) a kartička jako vánoční přání s textem „Letos obdarováváš: …“. Tlačítko „Zkopírovat vzkaz“ (Clipboard API se zálohou přes skrytou textarea a execCommand) a „Skrýt a předat dalšímu“, které výsledek úplně odstraní ze stránky a vrátí výběr do výchozího stavu. Přehled, kdo už se podíval (SVG fajfka), bez prozrazení dvojic. Opakované odhalení vyžaduje potvrzení.
5. Patička s autorem, použitým nástrojem a modelem a počtem promptů.
6. Ladovské téma: velká zimní ves pod hlavičkou v duchu obrázků Josefa Lady. Zasněžené chalupy se sněhovými peřinami a rampouchy, kostelík s cibulovou věží, holé stromy se sněhem na větvích, smrky, studna s vahadlem, plot s vránou, sněhulák s koštětem, silné obrysy, štětcová nerovnost čar a papírové zrno. Vše je původní kresba, nejde o kopii žádného Ladova díla.
7. Vtipná animace v pozadí (cyklus 26 sekund): kluk v červeném kulichu sjíždí na saních kopec, ze závěje se vynoří lední medvěd, kluka spolkne, chvíli spokojeně žvýká a pak vyříhne jeho kulich. Prázdné saně odjedou samy. Potom přikráčí yetti, kulich si nasadí, zamává a odkráčí. Oblohou občas přeletí vrány. Animace má vlastní přepínač „Animace: zapnuto / vypnuto“ v horní liště (volba se ukládá do localStorage). Ve výchozím stavu je zapnutá i tehdy, když má systém nastavený omezený pohyb, protože jinak by ji mnoho lidí vůbec neuvidělo (například ve Windows s vypnutými animačními efekty); vypnout ji jde jedním kliknutím. Krajina se nikde neořezává: na širokých obrazovkách se ukáže celá a pokračuje i do stran, na úzkých se ořízne jen do stran.

Dále: padající sníh na canvasu s přepínačem (stav v localStorage, respektuje prefers-reduced-motion), noční obloha s třpytivými hvězdami a měsícem, girlanda barevných žárovek, karty se sněhovou čepicí a mašlí, ozdobné oddělovače, toasty místo alert(), vlastní modální okno zavíratelné klávesou Esc, udržení fokusu v dialozích, plná ovladatelnost klávesnicí a responzivní rozložení pro mobil i desktop. Všechny přístupy k localStorage jsou v try/catch a poškozená data se automaticky opraví nebo smažou (klíče s předponou tajnyJezisek2026_).

## Spuštění

1. Otevřete složku s projektem.
2. Dvojklikem otevřete soubor index.html v libovolném moderním prohlížeči (Chrome, Edge, Firefox, Safari).
3. Není potřeba žádný server, instalace ani připojení k internetu.

## Soubory

- index.html – struktura stránky a SVG ikony
- style.css – kompletní vzhled
- script.js – veškerá logika
- POZNAMKY.md – tento dokument
