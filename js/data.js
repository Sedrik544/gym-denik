// Data a výpočty. Tenhle soubor nic nekreslí na obrazovku,
// takže se dá celý otestovat příkazem `npm test`.
//
// Jak vypadají data:
//   stav = {
//     verze: 1,
//     vlastniCviky: [{ id, nazev, partie, vybaveni, skryty? }],
//     treninky: [trenink, ...],        // hotové tréninky
//     rozdelany: trenink nebo null,    // trénink, který právě běží
//   }
//   trenink = { id, nazev, zacatek, konec, cviky: [{ cvikId, serie: [{ kg, opak, hotovo }] }] }
//   zacatek a konec jsou čísla z Date.now() (milisekundy)

import { CVIKY, PARTIE, VYBAVENI } from './cviky.js';

export const KLIC = 'gym-denik';
export const VERZE = 1;

export function prazdnyStav() {
  return { verze: VERZE, vlastniCviky: [], treninky: [], rozdelany: null };
}

export function noveId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

/* ---------- čísla ---------- */

// Převede text z políčka na číslo. Rozumí čárce i tečce. Nesmysl vrátí jako null.
export function cislo(text, max = 1000) {
  const t = String(text ?? '').trim().replace(',', '.');
  if (!/^\d+(\.\d*)?$|^\.\d+$/.test(t)) return null;
  const n = Math.round(Number(t) * 100) / 100;
  return n <= max ? n : null;
}

export function celeCislo(text, max = 1000) {
  const n = cislo(text, max);
  return n === null ? null : Math.round(n);
}

/* ---------- ukládání ---------- */

const jeCislo = (n) => typeof n === 'number' && Number.isFinite(n) && n >= 0;
const jeText = (t) => typeof t === 'string' && t.length > 0;

function opravTrenink(t) {
  if (!t || !jeText(t.id) || !jeCislo(t.zacatek) || !Array.isArray(t.cviky)) return null;
  return {
    id: t.id,
    nazev: typeof t.nazev === 'string' ? t.nazev.slice(0, 60) : '',
    zacatek: t.zacatek,
    konec: jeCislo(t.konec) ? t.konec : null,
    cviky: t.cviky
      .filter((c) => c && jeText(c.cvikId) && Array.isArray(c.serie))
      .map((c) => ({
        cvikId: c.cvikId,
        serie: c.serie.filter(Boolean).map((s) => ({
          kg: jeCislo(s.kg) ? s.kg : null,
          opak: jeCislo(s.opak) ? s.opak : null,
          hotovo: s.hotovo === true,
        })),
      })),
  };
}

// Zkontroluje data z úložiště nebo ze zálohy. Když to nejsou data Gym deníku, vyhodí chybu.
export function zkontroluj(data) {
  if (!data || typeof data !== 'object' || !Array.isArray(data.treninky)) {
    throw new Error('Tohle není záloha Gym deníku.');
  }
  if (data.verze > VERZE) {
    throw new Error('Záloha je z novější verze aplikace. Nejdřív aplikaci aktualizuj.');
  }
  return {
    verze: VERZE,
    vlastniCviky: (Array.isArray(data.vlastniCviky) ? data.vlastniCviky : [])
      .filter((c) => c && jeText(c.id) && jeText(c.nazev))
      .map((c) => ({
        id: c.id,
        nazev: c.nazev.slice(0, 60),
        partie: PARTIE.includes(c.partie) ? c.partie : 'Ostatní',
        vybaveni: VYBAVENI.includes(c.vybaveni) ? c.vybaveni : 'jiné',
        skryty: c.skryty === true,
      })),
    treninky: data.treninky.map(opravTrenink).filter((t) => t && t.konec !== null),
    rozdelany: data.rozdelany ? opravTrenink(data.rozdelany) : null,
  };
}

// uloziste je localStorage; v testech se místo něj použije obyčejný objekt.
export function nacti(uloziste) {
  const text = uloziste.getItem(KLIC);
  if (!text) return prazdnyStav();
  try {
    return zkontroluj(JSON.parse(text));
  } catch {
    // Poškozená data nikdy nemažeme. Odložíme je stranou, aby šla ještě zachránit.
    uloziste.setItem(KLIC + '-poskozeno-' + Date.now(), text);
    return prazdnyStav();
  }
}

export function uloz(uloziste, stav) {
  uloziste.setItem(KLIC, JSON.stringify(stav));
}

/* ---------- cviky ---------- */

export function vsechnyCviky(stav) {
  return [...CVIKY, ...stav.vlastniCviky.map((c) => ({ ...c, vlastni: true }))];
}

export function najdiCvik(stav, id) {
  return vsechnyCviky(stav).find((c) => c.id === id)
    ?? { id, nazev: 'Neznámý cvik', partie: 'Ostatní', vybaveni: 'jiné' };
}

// „Dřep“ a „drep“ mají při hledání znamenat totéž.
export const bezHacku = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function hledejCviky(stav, dotaz) {
  const slova = bezHacku(dotaz).split(/\s+/).filter(Boolean);
  return vsechnyCviky(stav)
    .filter((c) => !c.skryty)
    .filter((c) => {
      const text = bezHacku(`${c.nazev} ${c.partie} ${c.vybaveni}`);
      return slova.every((s) => text.includes(s));
    });
}

/* ---------- trénink ---------- */

export const prazdnaSerie = () => ({ kg: null, opak: null, hotovo: false });

export function novyTrenink(ted = Date.now()) {
  return { id: noveId(), nazev: '', zacatek: ted, konec: null, cviky: [] };
}

// Nový trénink se stejnými cviky a počtem sérií jako ten starý. Váhy se nabídnou jako „minule“.
export function zopakuj(trenink, ted = Date.now()) {
  return {
    ...novyTrenink(ted),
    nazev: trenink.nazev,
    cviky: trenink.cviky.map((c) => ({ cvikId: c.cvikId, serie: c.serie.map(prazdnaSerie) })),
  };
}

// Nejnovější první.
export function serazene(stav) {
  return [...stav.treninky].sort((a, b) => b.zacatek - a.zacatek);
}

// Všechny výkony jednoho cviku, nejnovější první.
export function historieCviku(stav, cvikId, pred = Infinity) {
  return serazene(stav)
    .filter((t) => t.zacatek < pred)
    .map((t) => ({
      trenink: t,
      serie: t.cviky.filter((c) => c.cvikId === cvikId).flatMap((c) => c.serie),
    }))
    .filter((x) => x.serie.length > 0);
}

// Co nabídnout šedě v prázdném políčku: stejná série z minula, jinak předchozí série dneska.
export function napoveda(serie, minule, i) {
  const zdroj = minule[i] ?? serie[i - 1] ?? minule.at(-1);
  return { kg: zdroj?.kg ?? null, opak: zdroj?.opak ?? null };
}

// Zůstanou jen odškrtnuté série. Cviky bez jediné série vypadnou.
export function dokonci(trenink, ted = Date.now()) {
  return {
    ...trenink,
    konec: trenink.konec ?? Math.max(ted, trenink.zacatek),
    cviky: trenink.cviky
      .map((c) => ({ ...c, serie: c.serie.filter((s) => s.hotovo) }))
      .filter((c) => c.serie.length > 0),
  };
}

export function souhrn(trenink) {
  const serie = trenink.cviky.flatMap((c) => c.serie).filter((s) => s.hotovo);
  return {
    serie: serie.length,
    objem: serie.reduce((soucet, s) => soucet + (s.kg ?? 0) * (s.opak ?? 0), 0),
    minut: Math.max(0, Math.round(((trenink.konec ?? Date.now()) - trenink.zacatek) / 60000)),
  };
}

// Nejtěžší série s osou v tréninku, kvůli obrázku činky na úvodní obrazovce.
export function nejtezsiSOsou(stav, trenink) {
  let nej = null;
  for (const c of trenink?.cviky ?? []) {
    const cvik = najdiCvik(stav, c.cvikId);
    if (cvik.vybaveni !== 'osa') continue;
    for (const s of c.serie) {
      if (s.hotovo && s.kg >= 20 && (!nej || s.kg > nej.kg)) nej = { cvik, kg: s.kg, opak: s.opak };
    }
  }
  return nej;
}

/* ---------- kotouče ---------- */

const KOTOUCE = [25, 20, 15, 10, 5, 2.5, 1.25];

// Které kotouče dát na jednu stranu osy. Když to přesně nevyjde, vrátí null.
export function kotouceNaStranu(kg, osa = 20) {
  if (kg === null || kg < osa) return null;
  let zbyva = (kg - osa) / 2;
  const vysledek = [];
  for (const k of KOTOUCE) {
    while (zbyva >= k - 0.001) {
      vysledek.push(k);
      zbyva -= k;
    }
  }
  return Math.abs(zbyva) < 0.01 ? vysledek : null;
}

/* ---------- týden ---------- */

export function pondeli(ted = Date.now()) {
  const d = new Date(ted);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}

// Sedm dní tohoto týdne: jestli se v ten den cvičilo a jestli je to dnešek.
export function tyden(stav, ted = Date.now()) {
  const start = pondeli(ted);
  const dnes = new Date(ted).toDateString();
  const dny = new Set(stav.treninky.map((t) => new Date(t.zacatek).toDateString()));
  return ['Po', 'Út', 'St', 'Čt', 'Pá', 'So', 'Ne'].map((nazev, i) => {
    const d = new Date(start);
    d.setDate(d.getDate() + i);
    return { nazev, den: d.getDate(), cvicil: dny.has(d.toDateString()), dnes: d.toDateString() === dnes };
  });
}
