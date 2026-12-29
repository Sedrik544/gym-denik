# Gym deník

Trenér v telefonu bez předplatného: řekne, co dnes cvičit, přeskládá plán, když něco vynecháš nebo tě něco bolí, a každému svalu dá rank podle toho, kolik zvedá. Data zůstávají jen v telefonu, žádný účet ani server.

Aplikace běží na https://sedrik544.github.io/gym-denik/

## Jak je to postavené

Čisté HTML, CSS a JavaScript. Žádné pluginy, žádný framework, nic se neinstaluje.

| Soubor | Co v něm je |
| --- | --- |
| `index.html` | kostra stránky a spodní menu |
| `css/styl.css` | vzhled, barvy jsou nahoře na jednom místě |
| `js/cviky.js` | seznam cviků a jejich normy – tady se nejsnáz začíná s úpravami |
| `js/trener.js` | skládá plán, přesouvá vynechané cviky, šetří bolavá místa, navrhuje váhy |
| `js/ranky.js` | počítá rank každého svalu, hranice ranků jsou nahoře v `STUPNE` |
| `js/data.js` | ukládání, záloha, historie a rekordy |
| `js/obrazovky.js` | co je na které obrazovce |
| `js/kresleni.js` | postava, odznaky, činka a grafy |
| `js/app.js` | co dělají tlačítka |
| `js/reakce.js` | reakční test brankáře |
| `js/telo.js` | tvary svalů, cizí kresba (viz dole) |
| `sw.js` | provoz bez internetu a nové verze |
| `manifest.webmanifest`, `ikony/` | jméno a ikona na ploše telefonu |
| `test/` | testy |

Spuštění na počítači (potřebuješ Python): `npm start` a otevřít `http://localhost:8080`.
Testy (potřebuješ Node.js 22 nebo novější): `npm test`.

**Po každé změně aplikace spusť `npm run verze`.** Jinak telefony nepoznají, že vyšla nová verze, a nechají si starou.

## Jak přemýšlí trenér

- Plán je vždycky na 14 dní dopředu. Rozdělení svalů záleží na počtu dní, úrovni a vybavení.
- Vynechaný trénink nebo cvik se rozdělí do dalších dnů: přidá se série, nebo celý cvik. Nejvýš 3 věci navíc za den.
- Po třech a více vynechaných trénincích se nic nedohání. První dva dny jsou lehčí.
- Když něco bolí, zmizí všechny cviky, které to místo namáhají, i ty, kde jen pomáhá.
- Když dáš ve všech sériích horní počet opakování, příště navrhne víc kg.

## Brankářský režim

Zapíná se v nastavení jako cíl „Florbalový brankář“.

- Plán střídá odraz a nohy, horní tělo a rychlost v kleku. V den florbalu s týmem mají nohy o sérii míň.
- Když přidáš zápas, den před ním a den zápasu jsou jen na rozhýbání. Silový trénink se přesune jinam.
- Pět dovedností má vlastní rank: reakce (test v aplikaci), přesuny, vstávání, ruce a střed těla.
- U zápasů se zapisují střely a góly, aplikace z nich počítá úspěšnost.

## Jak se počítá rank

Odhad maxima z nejlepší série (Epleyho vzorec) ÷ tělesná váha ÷ norma cviku. Počítají se jen série od 3 opakování, aby rank nikoho nenutil zkoušet maximálky. Normy jsou přibližné a vymyšlené pro tuhle aplikaci, nejsou to oficiální tabulky. Celkový rank je průměr všech 11 svalů.

## Etapy

- [x] **1. Základ** – zápis tréninku, historie, záloha
- [x] **2. Na internetu** – vlastní adresa, ikona na ploše, provoz bez internetu
- [x] **3. Trenér** – denní plán, vynechávání, bolest, časovač pauzy, návrh váhy
- [x] **4. Ranky a pokrok** – rank každého svalu, kartička pro kamarády, grafy, rekordy, tělesná váha
- [x] **5. Brankář** – brankářský plán, zápasy, reakční test, brankářské ranky
- [ ] **6. V posilovně** – vyzkoušet na skutečném iPhonu při tréninku a doladit
- [ ] **7. Kamarádi** – zkouška s kamarády, míry těla

## Rozhodnutí

- Pro mě a kamarády, zdarma, hlavně na iPhone. Černé pozadí.
- Data jen v telefonu. Id cviku v `js/cviky.js` se nikdy nemění, jinak se rozbije historie.
- Rank je podle zvednuté váhy, každý sval zvlášť. Společný žebříček by potřeboval server.

## Poděkování

Tvary svalů v `js/telo.js` jsou z projektu [react-native-body-highlighter](https://www.npmjs.com/package/react-native-body-highlighter), licence MIT, znění je v `js/telo-LICENSE.txt`. Písmo Archivo má licenci v `fonts/LICENSE-archivo.txt`.
