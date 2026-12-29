# Gym deník

Tréninkový deník bez předplatného. Data zůstávají jen v telefonu, žádný účet ani server.

## Jak je to postavené

Čisté HTML, CSS a JavaScript. Žádné pluginy, žádný framework, nic se neinstaluje.

| Soubor | Co v něm je |
| --- | --- |
| `index.html` | kostra stránky a spodní menu |
| `css/styl.css` | vzhled, barvy jsou nahoře na jednom místě |
| `js/cviky.js` | seznam cviků – tady se nejsnáz začíná s úpravami |
| `js/data.js` | ukládání a výpočty, nic nekreslí |
| `js/app.js` | obrazovky a co dělají tlačítka |
| `sw.js` | provoz bez internetu a nové verze |
| `manifest.webmanifest`, `ikony/` | jméno a ikona na ploše telefonu |
| `test/` | testy |

Spuštění na počítači (potřebuješ Python): `npm start` a otevřít `http://localhost:8080`.
Testy (potřebuješ Node.js 22 nebo novější): `npm test`.

**Po každé změně aplikace spusť `npm run verze`.** Jinak telefony nepoznají, že vyšla nová verze, a nechají si starou.

## Etapy

- [x] **1. Základ** – zápis tréninku, minulé váhy, historie a její opravy, 47 cviků i vlastní, záloha
- [ ] **2. Na svém iPhonu** – vlastní adresa na internetu, ikona na ploše, provoz bez internetu
- [ ] **3. Plány a pauza** – tréninkové plány, časovač pauzy
- [ ] **4. Pokrok** – grafy síly, osobní rekordy, tělesná váha a míry
- [ ] **5. Ranky** – body, ranky a kartička k poslání kamarádům
- [ ] **6. Kamarádi** – návod na instalaci, zkouška s kamarády, doladění

## Rozhodnutí

- Pro mě a kamarády, zdarma, hlavně na iPhone.
- Data jen v telefonu. Id cviku v `js/cviky.js` se nikdy nemění, jinak se rozbije historie.
- Ranky se počítají v telefonu každého zvlášť. Společný žebříček by potřeboval server.
