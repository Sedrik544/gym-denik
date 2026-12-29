// Data a výpočty. Tenhle soubor nic nekreslí na obrazovku,
// takže se dá celý otestovat příkazem `npm test`.
//
// Jak vypadají data:
//   stav = {
//     verze: 2,
//     profil: null nebo { jmeno, dny, uroven, cil, vybaveni, vaha, tabulka, pauza },
//     plan, bolesti,                   // popis je v trener.js
//     vahy: [{ kdy, kg }],             // tělesná váha v čase
//     vlastniCviky: [{ id, nazev, sval, vybaveni, skryty? }],
//     zapasy: [{ id, den, souper, strely, goly }],   // florbal; strely a goly jsou null, dokud se zápas neodehraje
//     reakce: [{ kdy, ms, chyceno }],  // výsledky reakčního testu
//     bezTipu: true/false,             // jestli je schovaná nabídka brankářského režimu
//     treninky: [trenink, ...],        // hotové tréninky
//     rozdelany: trenink nebo null,    // trénink, který právě běží
//   }
//   trenink = { id, nazev, zacatek, konec, vaha, planDen, cviky: [{ cvikId, serie: [{ kg, opak, hotovo }] }] }
//   zacatek a konec jsou čísla z Date.now() (milisekundy)

import { CVIKY, SVALY, KLOUBY, VYBAVENI } from './cviky.js';
import { odhadMaxima } from './ranky.js';

export const KLIC = 'gym-denik';
export const VERZE = 2;

export function prazdnyStav() {
  return { verze: VERZE, profil: null, plan: null, bolesti: [], vahy: [], zapasy: [], reakce: [], bezTipu: false, vlastniCviky: [], treninky: [], rozdelany: null };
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

const jeDen = (t) => typeof t === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(t);
const mista = (m) => (Array.isArray(m) ? m : []).filter((x) => x in SVALY || x in KLOUBY);

// První verze aplikace měla jen hrubé partie.
const STARE_PARTIE = { Prsa: 'prsa', Záda: 'zada', Ramena: 'ramena', Biceps: 'biceps', Triceps: 'triceps', Nohy: 'stehna', Břicho: 'bricho' };

export function opravProfil(p) {
  if (!p || !Array.isArray(p.dny) || !jeCislo(p.vaha)) return null;
  const dnyVTydnu = (x) => [...new Set(Array.isArray(x) ? x : [])].filter((d) => Number.isInteger(d) && d >= 0 && d <= 6).sort();
  const dny = dnyVTydnu(p.dny).slice(0, 6);
  if (!dny.length || p.vaha < 25 || p.vaha > 300) return null;
  const zeSeznamu = (x, seznam) => (seznam.includes(x) ? x : seznam[0]);
  return {
    jmeno: typeof p.jmeno === 'string' ? p.jmeno.trim().slice(0, 20) : '',
    dny, vaha: p.vaha,
    uroven: zeSeznamu(p.uroven, [1, 2, 3]),
    cil: zeSeznamu(p.cil, ['svaly', 'sila', 'kondice', 'brankar']),
    florbal: dnyVTydnu(p.florbal), // dny, kdy je trénink s týmem
    vybaveni: zeSeznamu(p.vybaveni, ['posilovna', 'cinky', 'doma']),
    tabulka: zeSeznamu(p.tabulka, ['muzi', 'zeny']),
    pauza: jeCislo(p.pauza) && p.pauza >= 15 && p.pauza <= 600 ? p.pauza : 90,
  };
}

function opravPlan(plan) {
  if (!plan || typeof plan.dny !== 'object' || !plan.dny) return null;
  const dny = {};
  for (const [datum, d] of Object.entries(plan.dny)) {
    if (!jeDen(datum) || !d || !Array.isArray(d.cviky) || !['ceka', 'hotovo', 'vynechano', 'volno'].includes(d.stav)) continue;
    dny[datum] = {
      typ: String(d.typ), stav: d.stav, navic: jeCislo(d.navic) ? d.navic : 0, ...(d.zlehka ? { zlehka: true } : {}), ...(d.lehky ? { lehky: true } : {}),
      cviky: d.cviky.filter((c) => c && jeText(c.cvikId) && Number.isInteger(c.serie) && c.serie > 0 && c.serie <= 10)
        .map((c) => ({ cvikId: c.cvikId, serie: c.serie, ...(jeText(c.duvod) ? { duvod: c.duvod } : {}), ...(c.navic ? { navic: 1 } : {}) })),
    };
  }
  const zmeny = (Array.isArray(plan.zmeny) ? plan.zmeny : [])
    .filter((z) => z && jeDen(z.kdy) && Array.isArray(z.polozky))
    .map((z) => ({ ...z, polozky: z.polozky.filter((x) => x && jeDen(x.datum) && jeText(x.cvikId)) }));
  return { dny, zmeny };
}

function opravTrenink(t) {
  if (!t || !jeText(t.id) || !jeCislo(t.zacatek) || !Array.isArray(t.cviky)) return null;
  return {
    id: t.id,
    nazev: typeof t.nazev === 'string' ? t.nazev.slice(0, 60) : '',
    zacatek: t.zacatek,
    konec: jeCislo(t.konec) ? t.konec : null,
    vaha: jeCislo(t.vaha) && t.vaha > 0 ? t.vaha : null,
    planDen: jeDen(t.planDen) ? t.planDen : null,
    zlehka: t.zlehka === true,
    cviky: t.cviky
      .filter((c) => c && jeText(c.cvikId) && Array.isArray(c.serie))
      .map((c) => ({
        cvikId: c.cvikId,
        ...(jeText(c.misto) ? { misto: c.misto } : {}),
        ...(jeText(c.duvod) ? { duvod: c.duvod } : {}),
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
    profil: opravProfil(data.profil),
    plan: opravPlan(data.plan),
    bolesti: (Array.isArray(data.bolesti) ? data.bolesti : [])
      .filter((b) => b && jeDen(b.od) && jeDen(b.do) && mista(b.mista).length)
      .map((b) => ({ mista: mista(b.mista), od: b.od, do: b.do })),
    vahy: (Array.isArray(data.vahy) ? data.vahy : []).filter((v) => v && jeCislo(v.kdy) && jeCislo(v.kg) && v.kg > 0).map(({ kdy, kg }) => ({ kdy, kg })),
    zapasy: (Array.isArray(data.zapasy) ? data.zapasy : []).filter((z) => z && jeText(z.id) && jeDen(z.den)).map((z) => {
      const odehrany = Number.isInteger(z.strely) && Number.isInteger(z.goly) && z.goly >= 0 && z.strely >= z.goly;
      return { id: z.id, den: z.den, souper: typeof z.souper === 'string' ? z.souper.trim().slice(0, 40) : '', strely: odehrany ? z.strely : null, goly: odehrany ? z.goly : null };
    }),
    reakce: (Array.isArray(data.reakce) ? data.reakce : []).filter((m) => m && jeCislo(m.kdy) && jeCislo(m.ms) && m.ms >= 100 && jeCislo(m.chyceno)).map(({ kdy, ms, chyceno }) => ({ kdy, ms, chyceno })),
    bezTipu: data.bezTipu === true,
    vlastniCviky: (Array.isArray(data.vlastniCviky) ? data.vlastniCviky : [])
      .filter((c) => c && jeText(c.id) && jeText(c.nazev))
      .map((c) => ({
        id: c.id,
        nazev: c.nazev.slice(0, 60),
        sval: c.sval in SVALY ? c.sval : STARE_PARTIE[c.partie] ?? 'jine',
        dalsi: [],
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
    ?? { id, nazev: 'Neznámý cvik', sval: 'jine', dalsi: [], vybaveni: 'jiné' };
}

// „Dřep“ a „drep“ mají při hledání znamenat totéž.
export const bezHacku = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function hledejCviky(stav, dotaz) {
  const slova = bezHacku(dotaz).split(/\s+/).filter(Boolean);
  return vsechnyCviky(stav)
    .filter((c) => !c.skryty)
    .filter((c) => {
      const text = bezHacku(`${c.nazev} ${SVALY[c.sval] ?? 'ostatní'} ${c.vybaveni}`);
      return slova.every((s) => text.includes(s));
    });
}

/* ---------- trénink ---------- */

export const prazdnaSerie = () => ({ kg: null, opak: null, hotovo: false });

export function novyTrenink(ted = Date.now()) {
  return { id: noveId(), nazev: '', zacatek: ted, konec: null, vaha: null, planDen: null, zlehka: false, cviky: [] };
}

// Trénink podle dne z plánu.
export function treninkZPlanu(stav, datum, ted = Date.now()) {
  const den = stav.plan.dny[datum];
  return {
    ...novyTrenink(ted), planDen: datum, zlehka: den.zlehka === true,
    cviky: den.cviky.map((c) => ({ cvikId: c.cvikId, ...(c.duvod ? { duvod: c.duvod } : {}), serie: Array.from({ length: c.serie }, prazdnaSerie) })),
  };
}

// Nový trénink se stejnými cviky a počtem sérií jako ten starý.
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

// Nejlepší výkon cviku: odhad maxima, u cviků bez váhy počet opakování.
export const vykon = (s) => (s.kg > 0 ? odhadMaxima(s.kg, s.opak ?? 0) : s.opak ?? 0);
export const nejVykon = (serie) => Math.max(0, ...serie.map(vykon));

// Cviky, ve kterých trénink překonal všechny předchozí. První pokus se nepočítá.
export function rekordy(stav, trenink) {
  return trenink.cviky.flatMap((c) => {
    const drive = historieCviku(stav, c.cvikId, trenink.zacatek).filter((h) => h.trenink.id !== trenink.id);
    if (!drive.length) return [];
    const nej = [...c.serie].sort((a, b) => vykon(b) - vykon(a))[0];
    return nej && vykon(nej) > Math.max(...drive.map((h) => nejVykon(h.serie))) + 0.01 ? [{ cvikId: c.cvikId, serie: nej }] : [];
  });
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

/* ---------- týdny ---------- */

export function pondeli(ted = Date.now()) {
  const d = new Date(ted);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}

// Kolik sérií jsi udělal v posledních týdnech, nejstarší první.
export function serieTydnu(stav, pocet = 8, ted = Date.now()) {
  return Array.from({ length: pocet }, (_, i) => {
    const od = pondeli(ted);
    od.setDate(od.getDate() - 7 * (pocet - 1 - i));
    const po = new Date(od);
    po.setDate(po.getDate() + 7);
    const treninky = stav.treninky.filter((t) => t.zacatek >= od && t.zacatek < po);
    return { od: od.getTime(), serie: treninky.reduce((a, t) => a + souhrn(t).serie, 0), treninku: treninky.length };
  });
}
