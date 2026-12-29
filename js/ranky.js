// Ranky: jak silný je každý sval.
//
// 1. Ze série spočítáme odhad maxima na jedno opakování (Epleyho vzorec).
// 2. Vydělíme ho tělesnou váhou a normou cviku. Vyjde skóre, kde 1.0 = začátek Platinum.
// 3. Sval má takový rank, jaký dala jeho nejlepší série.
//
// Série pod 3 opakování se nepočítají. Rank tak nikoho nenutí zkoušet maximálky.

import { CVIKY, SVALY, DOVEDNOSTI } from './cviky.js';

export const STUPNE = [
  { id: 'iron', nazev: 'Iron', od: 0, barva: '#7d838c' },
  { id: 'bronze', nazev: 'Bronze', od: 0.4, barva: '#c97b43' },
  { id: 'silver', nazev: 'Silver', od: 0.6, barva: '#cfd8e2' },
  { id: 'gold', nazev: 'Gold', od: 0.8, barva: '#f7c531' },
  { id: 'platinum', nazev: 'Platinum', od: 1, barva: '#43dcc0' },
  { id: 'diamond', nazev: 'Diamond', od: 1.25, barva: '#5aa2ff' },
  { id: 'titan', nazev: 'Titan', od: 1.55, barva: '#b678ff' },
];
const DILKY = ['III', 'II', 'I'];
const DOLNI = ['stehna', 'hamstringy', 'hyzde', 'lytka'];
const PODLE_ID = new Map(CVIKY.map((c) => [c.id, c]));

// Ženské normy jsou nižší, víc v horní půlce těla.
export const uprava = (sval, tabulka) => (tabulka !== 'zeny' ? 1 : DOLNI.includes(sval) ? 0.75 : 0.62);

export function odhadMaxima(kg, opak) {
  if (!(opak >= 1) || !(kg > 0)) return 0;
  return opak === 1 ? kg : kg * (1 + Math.min(opak, 12) / 30);
}

// Kolik kg sval opravdu zvedá. U shybů a bradel se přičítá vlastní tělo.
const zatez = (cvik, kg, vaha) => (cvik.vybaveni === 'vlastní váha' ? vaha + (kg ?? 0) : kg ?? 0);

export function skoreSerie(cvik, serie, vaha, tabulka) {
  if (!cvik || !(serie.opak >= 3) || !(vaha > 0)) return 0;
  const u = uprava(cvik.sval, tabulka);
  if (cvik.normaOpak) return serie.opak / (cvik.normaOpak * u);
  if (!cvik.norma) return 0;
  return odhadMaxima(zatez(cvik, serie.kg, vaha), serie.opak) / (vaha * cvik.norma * u);
}

// Ze skóre udělá rank: stupeň, dílek (III až I) a kolik zbývá do dalšího.
export function rank(skore) {
  if (!(skore > 0)) return null;
  let i = STUPNE.length - 1;
  while (STUPNE[i].od > skore) i--;
  const stupen = STUPNE[i];
  const dalsi = STUPNE[i + 1];
  if (!dalsi) return { ...stupen, poradi: i * 3, dilek: '', postup: 1, dalsiOd: null, dalsiNazev: null };
  const krok = (dalsi.od - stupen.od) / 3;
  const d = Math.min(2, Math.floor((skore - stupen.od) / krok + 1e-9));
  return {
    ...stupen, poradi: i * 3 + d, dilek: DILKY[d],
    postup: Math.min(1, Math.max(0, (skore - stupen.od - d * krok) / krok)),
    dalsiOd: stupen.od + (d + 1) * krok,
    dalsiNazev: d < 2 ? `${stupen.nazev} ${DILKY[d + 1]}` : `${dalsi.nazev}${i + 2 === STUPNE.length ? '' : ' III'}`,
  };
}
export const jmenoRanku = (r) => (r ? `${r.nazev} ${r.dilek}`.trim() : 'Bez ranku');

// Kolik kg (nebo opakování) je potřeba na dané skóre.
export function potreba(cvik, skore, vaha, tabulka, opak = 8) {
  const u = uprava(cvik.sval, tabulka);
  if (cvik.normaOpak) return { kg: null, opak: Math.max(3, Math.ceil(skore * cvik.normaOpak * u - 1e-9)) };
  const celkem = (skore * vaha * cvik.norma * u) / (1 + opak / 30);
  const kg = cvik.vybaveni === 'vlastní váha' ? celkem - vaha : celkem;
  if (kg <= 0 && cvik.vybaveni === 'vlastní váha') {
    const potrebne = Math.ceil(30 * (skore * cvik.norma * u - 1) - 1e-9);
    return { kg: 0, opak: Math.max(3, potrebne) };
  }
  const krok = cvik.vybaveni === 'jednoručky' ? 1 : 2.5;
  return { kg: Math.max(krok, Math.ceil(kg / krok - 1e-9) * krok), opak };
}

// Rank každého svalu ze všech tréninků.
export function rankySvalu(stav, treninky = stav.treninky) {
  const nej = Object.fromEntries(Object.keys(SVALY).map((s) => [s, { skore: 0 }]));
  for (const t of treninky) {
    const vaha = t.vaha ?? stav.profil?.vaha;
    for (const c of t.cviky) {
      const cvik = PODLE_ID.get(c.cvikId);
      if (!cvik || cvik.brankar) continue;
      for (const s of c.serie) {
        if (!s.hotovo) continue;
        const skore = skoreSerie(cvik, s, vaha, stav.profil?.tabulka);
        if (skore > nej[cvik.sval].skore) nej[cvik.sval] = { skore, cvikId: cvik.id, kg: s.kg, opak: s.opak, kdy: t.zacatek };
      }
    }
  }
  for (const x of Object.values(nej)) x.rank = rank(x.skore);
  return nej;
}

// Celkový rank je průměr všech svalů. Co necvičíš, to ho stahuje dolů.
export function celkovyRank(ranky) {
  const v = Object.values(ranky);
  return rank(v.reduce((a, x) => a + Math.min(x.skore, 1.6), 0) / v.length);
}

// Které svaly si daným tréninkem polepšily.
export function povyseni(stav, trenink) {
  const pred = rankySvalu(stav, stav.treninky.filter((t) => t.id !== trenink.id && t.zacatek <= trenink.zacatek));
  const po = rankySvalu(stav, stav.treninky.filter((t) => t.zacatek <= trenink.zacatek));
  return Object.keys(SVALY)
    .filter((s) => po[s].rank && (pred[s].rank?.poradi ?? -1) < po[s].rank.poradi)
    .map((s) => ({ sval: s, pred: pred[s].rank, po: po[s].rank }));
}

/* ---------- brankář ---------- */

// Reakční test: medián zásahů v milisekundách. 430 ms = začátek Platinum.
export const skoreReakce = (ms) => (ms > 0 ? (430 / ms) ** 1.3 : 0);
export const reakceNaSkore = (skore) => Math.floor(430 / skore ** (1 / 1.3));
export function median(cisla) {
  const c = [...cisla].sort((a, b) => a - b);
  const p = Math.floor(c.length / 2);
  return c.length % 2 ? c[p] : Math.round((c[p - 1] + c[p]) / 2);
}

export const cvikDovednosti = (dovednost) => CVIKY.find((c) => c.dovednost === dovednost);

// Rank každé brankářské dovednosti. Počítá se nejlepší výkon.
export function rankyBrankare(stav, treninky = stav.treninky) {
  const nej = Object.fromEntries(Object.keys(DOVEDNOSTI).map((d) => [d, { skore: 0 }]));
  for (const m of stav.reakce) {
    const skore = skoreReakce(m.ms);
    if (skore > nej.reakce.skore) nej.reakce = { skore, ms: m.ms, kdy: m.kdy };
  }
  for (const t of treninky) {
    for (const c of t.cviky) {
      const cvik = PODLE_ID.get(c.cvikId);
      if (!cvik?.dovednost) continue;
      for (const s of c.serie) {
        const skore = s.hotovo ? (s.opak ?? 0) / cvik.normaOpak : 0;
        if (skore > nej[cvik.dovednost].skore) nej[cvik.dovednost] = { skore, cvikId: cvik.id, opak: s.opak, kdy: t.zacatek };
      }
    }
  }
  for (const x of Object.values(nej)) x.rank = rank(x.skore);
  return nej;
}

// Které brankářské dovednosti si tréninkem polepšily.
export function povyseniBrankare(stav, trenink) {
  const pred = rankyBrankare(stav, stav.treninky.filter((t) => t.id !== trenink.id && t.zacatek <= trenink.zacatek));
  const po = rankyBrankare(stav, stav.treninky.filter((t) => t.zacatek <= trenink.zacatek));
  return Object.keys(DOVEDNOSTI)
    .filter((d) => po[d].rank && (pred[d].rank?.poradi ?? -1) < po[d].rank.poradi)
    .map((d) => ({ dovednost: d, pred: pred[d].rank, po: po[d].rank }));
}

// Součet za všechny odchytané zápasy.
export function bilance(zapasy) {
  const hotove = zapasy.filter((z) => z.strely !== null);
  const strely = hotove.reduce((a, z) => a + z.strely, 0);
  const goly = hotove.reduce((a, z) => a + z.goly, 0);
  return { zapasu: hotove.length, strely, goly, uspesnost: strely ? (100 * (strely - goly)) / strely : null, cista: hotove.filter((z) => z.goly === 0).length };
}
