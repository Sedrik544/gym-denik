// Trenér: skládá plán a přeskládává ho, když něco vynecháš nebo tě něco bolí.
//
//   stav.plan = {
//     dny: { '2026-12-30': { typ, stav, cviky: [{ cvikId, serie, duvod? }], navic, zlehka? } },
//     zmeny: [{ kdy, druh, polozky: [{ datum, cvikId, co }] }],
//   }
//   lehky: true = den před zápasem nebo den zápasu, trenér do něj nic nepřidává
//   stav dne: 'ceka' | 'hotovo' | 'vynechano' | 'volno'
//   stav.bolesti = [{ mista: ['ramena'], od, do }]

import { CVIKY, SVALY } from './cviky.js';

const PODLE_ID = new Map(CVIKY.map((c) => [c.id, c]));
const DOLNI = new Set(['stehna', 'hamstringy', 'hyzde', 'lytka']);

/* ---------- datum jako text „2026-12-30“ ---------- */

export function denKlic(ms = Date.now()) {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function naDatum(klic) {
  const [r, m, d] = klic.split('-').map(Number);
  return new Date(r, m - 1, d, 12); // poledne, ať nevadí letní čas
}
export function posun(klic, dnu) {
  const d = naDatum(klic);
  d.setDate(d.getDate() + dnu);
  return denKlic(d.getTime());
}
export const denVTydnu = (klic) => (naDatum(klic).getDay() + 6) % 7; // 0 = pondělí
export const rozdilDnu = (a, b) => Math.round((naDatum(b) - naDatum(a)) / 86400000);
const cisloTydne = (klic) => Math.floor(rozdilDnu('2024-01-01', klic) / 7); // 1. 1. 2024 bylo pondělí

/* ---------- z čeho se skládá trénink ---------- */

// [sval, 1 = základní cvik / 0 = doplňkový]
const SABLONY = {
  celeA: [['stehna', 1], ['prsa', 1], ['zada', 1], ['ramena', 0], ['biceps', 0], ['bricho', 0], ['lytka', 0]],
  celeB: [['zada', 1], ['hamstringy', 1], ['ramena', 1], ['prsa', 0], ['triceps', 0], ['hyzde', 0], ['bricho', 0]],
  celeC: [['stehna', 1], ['zada', 1], ['prsa', 1], ['hyzde', 0], ['ramena', 0], ['lytka', 0], ['predlokti', 0]],
  tlaky: [['prsa', 1], ['ramena', 1], ['prsa', 0], ['ramena', 0], ['triceps', 0], ['triceps', 0], ['bricho', 0]],
  tahy: [['zada', 1], ['zada', 1], ['biceps', 0], ['ramena', 0], ['biceps', 0], ['predlokti', 0], ['zada', 0]],
  nohy: [['stehna', 1], ['hamstringy', 1], ['hyzde', 0], ['stehna', 0], ['lytka', 0], ['bricho', 0], ['hamstringy', 0]],
  horni: [['prsa', 1], ['zada', 1], ['ramena', 1], ['biceps', 0], ['triceps', 0], ['zada', 0], ['predlokti', 0]],
  // Brankář. Místo svalu může být seznam cviků, ze kterých se každý týden vybere jiný.
  bSila: [['stehna', 1], [['bocni-odrazy']], ['hamstringy', 1], [['stisk-mice', 'kodanske-prkno', 'bocni-drep']], [['prkno', 'palof', 'mrtvy-brouk']], [['vstavani-klek']], ['lytka', 0]],
  bHorni: [['zada', 1], ['prsa', 1], [['micek-zed']], ['ramena', 0], [['bocni-plank', 'hod-medicinbal', 'prkno']], ['triceps', 0], ['predlokti', 0]],
  bPohyb: [[['presuny-klek']], [['bocni-odrazy', 'chuze-bocni']], [['vstavani-klek']], ['hyzde', 0], [['prkno', 'palof']], [['kycle-9090', 'zabak']], [['micek-zed']]],
  bCele: [['stehna', 1], ['zada', 1], [['presuny-klek']], [['bocni-odrazy']], [['prkno', 'bocni-plank']], ['prsa', 1], [['stisk-mice', 'zabak']]],
  // Den před zápasem a v den zápasu: rozhýbat se a nic neunavit.
  bLehky: [[['kycle-9090']], [['kocka']], [['mrtvy-brouk']], [['micek-zed']], [['presuny-klek']]],
  spodni: [['stehna', 1], ['hamstringy', 1], ['hyzde', 1], ['lytka', 0], ['bricho', 0], ['stehna', 0], ['lytka', 0]],
};

function rozvrh(pocetDni, uroven, cil) {
  if (cil === 'brankar') return pocetDni === 1 ? ['bCele'] : ['bSila', 'bHorni', 'bPohyb', 'bHorni', 'bSila', 'bPohyb'].slice(0, pocetDni);
  if (pocetDni <= 1) return ['celeA'];
  if (pocetDni === 2) return ['celeA', 'celeB'];
  if (pocetDni === 3) return uroven === 1 ? ['celeA', 'celeB', 'celeC'] : ['tlaky', 'tahy', 'nohy'];
  if (pocetDni === 4) return ['horni', 'spodni', 'horni', 'spodni'];
  if (pocetDni === 5) return ['tlaky', 'tahy', 'nohy', 'horni', 'spodni'];
  return ['tlaky', 'tahy', 'nohy', 'tlaky', 'tahy', 'nohy'];
}

const pocetCviku = (profil) => ({ 1: 5, 2: 6, 3: 7 })[profil.uroven];
const MAX_NAVIC = 3; // víc práce navíc za jeden den trenér nepřidá

export function rozsah(cvik, profil) {
  if (cvik.jednotka === 's') return cvik.dovednost ? [30, 60] : [20, 40];
  if (cvik.cas) return [Math.round(cvik.normaOpak * 0.6), cvik.normaOpak];
  if (cvik.brankar) return [8, 12];
  if (profil.cil === 'brankar' && cvik.zaklad && !cvik.normaOpak) return [6, 10];
  if (cvik.normaOpak) return [10, 20];
  if (profil.cil === 'sila' && cvik.zaklad) return profil.uroven === 1 ? [6, 8] : [4, 6];
  if (profil.cil === 'kondice') return [12, 15];
  return [8, 12];
}

function jeDostupny(cvik, profil) {
  if (cvik.uroven > profil.uroven) return false;
  if (cvik.brankar) return profil.cil === 'brankar' && (cvik.doma || profil.vybaveni === 'posilovna');
  if (profil.vybaveni === 'doma') return cvik.doma;
  if (profil.vybaveni === 'cinky') return cvik.doma || cvik.vybaveni === 'jednoručky';
  return !cvik.doma || cvik.id === 'zkracovacky' || cvik.id === 'zvedani-lezmo';
}

export const zatezuje = (cvik, mista) => mista.has(cvik.sval) || cvik.dalsi.some((x) => mista.has(x));

export function moznosti(profil, sval, { zaklad = null, krome = new Set(), mista = new Set() } = {}) {
  const vse = CVIKY.filter((c) => c.sval === sval && !krome.has(c.id) && jeDostupny(c, profil) && !zatezuje(c, mista));
  // Kdo má jen činky, dostane přednostně cviky s činkami.
  const serazene = profil.vybaveni === 'cinky' ? [...vse].sort((a, b) => a.doma - b.doma) : vse;
  const typ = zaklad === null ? serazene : serazene.filter((c) => c.zaklad === Boolean(zaklad));
  return typ.length ? typ : serazene;
}

const polozka = (cvik, profil, duvod) => ({
  cvikId: cvik.id,
  serie: cvik.zaklad && profil.uroven > 1 ? 4 : 3,
  ...(duvod ? { duvod } : {}),
});

export function vytvorDen(stav, datum) {
  const { profil } = stav;
  const poradi = profil.dny.indexOf(denVTydnu(datum));
  const typy = rozvrh(profil.dny.length, profil.uroven, profil.cil);
  const lehky = lehkyDen(stav, datum);
  const typ = lehky ? 'bLehky' : typy[Math.max(0, poradi)];
  const varianta = typy.slice(0, poradi).filter((t) => t === typ).length;
  const krome = new Set();
  const cviky = [];
  for (const [co, zaklad] of SABLONY[typ].slice(0, pocetCviku(profil))) {
    const m = Array.isArray(co)
      ? co.map((id) => PODLE_ID.get(id)).filter((c) => jeDostupny(c, profil) && !krome.has(c.id))
      : moznosti(profil, co, { zaklad, krome });
    if (!m.length) continue;
    // Základní cviky drží, aby šlo sledovat pokrok. Doplňkové se každý týden střídají.
    const cvik = m[(zaklad ? varianta : varianta + cisloTydne(datum)) % Math.min(m.length, 3)];
    krome.add(cvik.id);
    cviky.push(polozka(cvik, profil));
  }
  if (lehky) return { typ, stav: 'ceka', cviky: cviky.map((c) => ({ ...c, serie: 2 })), navic: 0, lehky: true };
  // Když je ten den i florbal s týmem, ubere se nohám. Na hřišti dostanou svoje.
  if (jeFlorbal(stav, datum)) {
    for (const c of cviky) if (DOLNI.has(PODLE_ID.get(c.cvikId).sval)) c.serie = Math.max(2, c.serie - 1);
  }
  return { typ, stav: 'ceka', cviky, navic: 0 };
}

/* ---------- florbal ---------- */

export const jeBrankar = (stav) => stav.profil?.cil === 'brankar';
export const jeFlorbal = (stav, datum) => jeBrankar(stav) && stav.profil.florbal.includes(denVTydnu(datum));
export const zapasDne = (stav, datum) => (jeBrankar(stav) ? stav.zapasy.find((z) => z.den === datum) ?? null : null);
export const lehkyDen = (stav, datum) => Boolean(zapasDne(stav, datum) || zapasDne(stav, posun(datum, 1)));
export const dalsiZapas = (stav, dnes) => stav.zapasy.filter((z) => z.den >= dnes && z.strely === null).sort((a, b) => a.den.localeCompare(b.den))[0] ?? null;

// Den zápasu a den před ním přestaví na lehký, nebo po zrušení zápasu zpátky na normální.
// Vrátí, co se z plánu vyndalo a co je nově lehké.
function prestavKolemZapasu(stav, denZapasu, dnes) {
  const pryc = [];
  const polozky = [];
  for (const datum of [posun(denZapasu, -1), denZapasu]) {
    const den = stav.plan.dny[datum];
    if (!den || datum < dnes || den.stav !== 'ceka' || Boolean(den.lehky) === lehkyDen(stav, datum)) continue;
    stav.plan.dny[datum] = vytvorDen(stav, datum);
    uvolniDen(stav, datum);
    if (!stav.plan.dny[datum].lehky) continue;
    pryc.push(...den.cviky);
    polozky.push(...stav.plan.dny[datum].cviky.map((c) => ({ datum, cvikId: c.cvikId, co: 'lehky' })));
  }
  return { pryc, polozky };
}

export function pridejZapas(stav, zapas, dnes = denKlic()) {
  stav.zapasy.push(zapas);
  const { pryc, polozky } = prestavKolemZapasu(stav, zapas.den, dnes);
  if (!pryc.length) return null;
  const od = posun(zapas.den, -5);
  polozky.push(...prenes(stav, pryc, od > dnes ? od : dnes, 'zapas'));
  return zapisZmenu(stav, dnes, 'zapas', polozky, { z: [zapas.den] });
}

export function zrusZapas(stav, id, dnes = denKlic()) {
  const zapas = stav.zapasy.find((z) => z.id === id);
  stav.zapasy = stav.zapasy.filter((z) => z.id !== id);
  prestavKolemZapasu(stav, zapas.den, dnes);
}

/* ---------- bolest ---------- */

export function bolavaMista(stav, datum) {
  return new Set(stav.bolesti.filter((b) => b.od <= datum && datum <= b.do).flatMap((b) => b.mista));
}

// Vyhodí z jednoho dne cviky na bolavá místa a dá místo nich jiné. Vrátí, co vyhodil.
function uvolniDen(stav, datum) {
  const den = stav.plan.dny[datum];
  const mista = bolavaMista(stav, datum);
  if (!den || den.stav !== 'ceka' || !mista.size) return { pryc: [], misto: [] };
  const pryc = den.cviky.filter((c) => PODLE_ID.has(c.cvikId) && zatezuje(PODLE_ID.get(c.cvikId), mista));
  if (!pryc.length) return { pryc, misto: [] };
  den.cviky = den.cviky.filter((c) => !pryc.includes(c));

  const krome = new Set([...den.cviky, ...pryc].map((c) => c.cvikId));
  const misto = [];
  const pridej = (cvik) => {
    krome.add(cvik.id);
    const p = polozka(cvik, stav.profil, 'nahrada');
    den.cviky.push(p);
    misto.push(p);
  };
  // Nejdřív stejný sval jinak, potom svaly, které ten den chybí a sousední dny je nemají.
  for (const c of pryc) {
    const { sval, zaklad } = PODLE_ID.get(c.cvikId);
    if (den.lehky) break; // před zápasem nic nepřidávat, stačí ubrat
    const [jiny] = moznosti(stav.profil, sval, { zaklad, krome, mista });
    if (jiny) pridej(jiny);
  }
  if (den.lehky) return { pryc, misto };
  const cilovyPocet = Math.min(5, den.cviky.length + pryc.length - misto.length);
  const vDni = (d) => new Set((stav.plan.dny[d]?.cviky ?? []).map((c) => PODLE_ID.get(c.cvikId)?.sval));
  const vedle = new Set([...vDni(posun(datum, 1)), ...vDni(posun(datum, -1))]);
  const poradi = Object.keys(SVALY)
    .filter((s) => !vDni(datum).has(s))
    .sort((a, b) => vedle.has(a) - vedle.has(b));
  for (const sval of poradi) {
    if (den.cviky.length >= cilovyPocet) break;
    const [cvik] = moznosti(stav.profil, sval, { krome, mista });
    if (cvik) pridej(cvik);
  }
  return { pryc, misto };
}

// Nahlásí bolest a upraví všechny dny, kterých se týká.
export function nahlasBolest(stav, mista, dnu, dnes = denKlic()) {
  const konec = posun(dnes, dnu - 1);
  stav.bolesti.push({ mista: [...mista], od: dnes, do: konec });
  const pryc = [];
  const polozky = [];
  for (const datum of Object.keys(stav.plan.dny).sort()) {
    if (datum < dnes || datum > konec) continue;
    const u = uvolniDen(stav, datum);
    pryc.push(...u.pryc);
    polozky.push(...u.pryc.map((c) => ({ datum, cvikId: c.cvikId, co: 'pryc' })), ...u.misto.map((c) => ({ datum, cvikId: c.cvikId, co: 'nahrada' })));
  }
  polozky.push(...prenes(stav, pryc, posun(konec, 1), 'bolest'));
  return zapisZmenu(stav, dnes, 'bolest', polozky, { mista: [...mista] });
}

export function uzNeboli(stav, dnes = denKlic()) {
  const vcera = posun(dnes, -1);
  stav.bolesti = stav.bolesti.map((b) => (b.do >= dnes ? { ...b, do: vcera } : b)).filter((b) => b.od <= b.do);
}

/* ---------- přesouvání vynechaných cviků ---------- */

// Vynechané cviky rozdělí do dalších dnů: buď přidá sérii (den bude těžší), nebo přidá celý cvik.
// Pro každý sval vybere den, kde to nejmíň vadí: brzo, ne moc naložený a ne hned vedle dne se stejným svalem.
export function prenes(stav, cviky, odDatum, duvod) {
  const { dny } = stav.plan;
  const svalCviku = (c) => PODLE_ID.get(c.cvikId)?.sval;
  const maSval = (datum, sval) => (dny[datum]?.stav === 'ceka' || dny[datum]?.stav === 'hotovo')
    && dny[datum].cviky.some((c) => svalCviku(c) === sval);
  const hotovo = [];

  // Z každého svalu jen jeden cvik, základní mají přednost. Nejvýš čtyři.
  const vybrane = [];
  for (const c of [...cviky].sort((a, b) => (PODLE_ID.get(b.cvikId)?.zaklad ?? 0) - (PODLE_ID.get(a.cvikId)?.zaklad ?? 0))) {
    if (svalCviku(c) && !vybrane.some((v) => svalCviku(v) === svalCviku(c))) vybrane.push(c);
  }

  for (const c of vybrane.slice(0, 4)) {
    const cvik = PODLE_ID.get(c.cvikId);
    let nej = null;
    for (let i = 0; i <= 7; i++) {
      const datum = posun(odDatum, i);
      const den = dny[datum];
      if (!den || den.stav !== 'ceka' || den.lehky || den.navic >= MAX_NAVIC || zatezuje(cvik, bolavaMista(stav, datum))) continue;
      const stejny = den.cviky.find((x) => svalCviku(x) === cvik.sval && x.serie < 5 && !x.navic);
      if (stejny) {
        const cena = i + den.navic * 2;
        if (!nej || cena < nej.cena) nej = { cena, datum, co: 'serie', kam: stejny };
      } else if (!maSval(datum, cvik.sval) && den.cviky.length < pocetCviku(stav.profil) + 2) {
        const vedle = maSval(posun(datum, 1), cvik.sval) || maSval(posun(datum, -1), cvik.sval);
        const cena = i + den.navic * 2 + 1.5 + (vedle ? 3 : 0);
        if (!nej || cena < nej.cena) nej = { cena, datum, co: 'cvik' };
      }
    }
    if (!nej) continue; // nikam se nevejde bez přetížení, tak se vynechá
    if (nej.co === 'serie') {
      nej.kam.serie += 1;
      nej.kam.navic = 1;
      nej.kam.duvod = duvod;
      hotovo.push({ datum: nej.datum, cvikId: nej.kam.cvikId, co: 'serie' });
    } else {
      dny[nej.datum].cviky.push({ cvikId: c.cvikId, serie: Math.min(c.serie, 3), duvod, navic: 1 });
      hotovo.push({ datum: nej.datum, cvikId: c.cvikId, co: 'cvik' });
    }
    dny[nej.datum].navic += 1;
  }
  return hotovo;
}

function zapisZmenu(stav, kdy, druh, polozky, dalsi = {}) {
  const zmena = { kdy, druh, polozky, ...dalsi };
  stav.plan.zmeny = [...stav.plan.zmeny, zmena].slice(-20);
  return zmena;
}

/* ---------- hlavní funkce ---------- */

export const prazdnyPlan = () => ({ dny: {}, zmeny: [] });

function doplnDny(stav, dnes) {
  for (let i = 0; i < 14; i++) {
    const datum = posun(dnes, i);
    if (stav.plan.dny[datum]) continue;
    if (stav.profil.dny.includes(denVTydnu(datum))) {
      stav.plan.dny[datum] = vytvorDen(stav, datum);
      uvolniDen(stav, datum);
    } else {
      stav.plan.dny[datum] = { typ: 'volno', stav: 'volno', cviky: [], navic: 0 };
    }
  }
}

// Spouští se při každém otevření. Doplní další dny a vyřeší, co jsi mezitím vynechal.
export function srovnej(stav, dnes = denKlic()) {
  if (!stav.profil) return null;
  stav.plan ??= prazdnyPlan();
  const { dny } = stav.plan;
  for (const datum of Object.keys(dny)) if (datum < posun(dnes, -60)) delete dny[datum];
  doplnDny(stav, dnes);

  const cvicil = new Set(stav.treninky.map((t) => denKlic(t.zacatek)));
  const vynechane = [];
  for (const datum of Object.keys(dny).sort()) {
    if (datum >= dnes || dny[datum].stav !== 'ceka') continue;
    dny[datum].stav = cvicil.has(datum) ? 'hotovo' : 'vynechano';
    if (!cvicil.has(datum) && !dny[datum].lehky) vynechane.push(datum); // rozcvička před zápasem se nedohání
  }
  if (!vynechane.length) return null;

  if (vynechane.length >= 3) {
    // Dlouhá pauza: nic nedohánět, naopak dva lehčí tréninky na rozjezd.
    const dalsi = Object.keys(dny).sort().filter((d) => d >= dnes && dny[d].stav === 'ceka').slice(0, 2);
    for (const d of dalsi) {
      dny[d].zlehka = true;
      dny[d].cviky = dny[d].cviky.map((c) => ({ ...c, serie: Math.max(2, c.serie - 1) }));
    }
    return zapisZmenu(stav, dnes, 'pauza', [], { dnu: vynechane.length });
  }
  const polozky = vynechane.flatMap((d) => prenes(stav, dny[d].cviky, dnes, 'vynechane'));
  return zapisZmenu(stav, dnes, 'vynechane', polozky, { z: vynechane });
}

// Tlačítko „Dnes nemůžu“.
export function vynechejDen(stav, datum) {
  const den = stav.plan.dny[datum];
  den.stav = 'vynechano';
  return zapisZmenu(stav, datum, 'vynechane', prenes(stav, den.lehky ? [] : den.cviky, posun(datum, 1), 'vynechane'), { z: [datum] });
}

// Po tréninku: den je hotový a co z plánu nemá ani jednu sérii, se přesune.
export function dokonciDen(stav, datum, trenink) {
  const den = stav.plan?.dny[datum];
  if (!den || den.stav !== 'ceka') return null;
  den.stav = 'hotovo';
  if (den.lehky) return null;
  const udelane = new Set(trenink.cviky.filter((c) => c.serie.some((s) => s.hotovo)).flatMap((c) => [c.cvikId, c.misto]));
  const chybi = den.cviky.filter((c) => !udelane.has(c.cvikId));
  if (!chybi.length) return null;
  return zapisZmenu(stav, datum, 'preskocene', prenes(stav, chybi, posun(datum, 1), 'vynechane'), { cviky: chybi.map((c) => c.cvikId) });
}

// Přeskočení jednoho cviku během tréninku. Přesune se hned, ne až na konci.
export function preskocCvik(stav, datum, cvikId) {
  const den = stav.plan?.dny[datum];
  const cvik = den?.cviky.find((c) => c.cvikId === cvikId);
  if (!cvik || den.stav !== 'ceka') return null;
  den.cviky = den.cviky.filter((c) => c !== cvik);
  if (den.lehky) return null;
  return zapisZmenu(stav, datum, 'preskocene', prenes(stav, [cvik], posun(datum, 1), 'vynechane'), { cviky: [cvikId] });
}

// V den volna: přitáhne nejbližší trénink na dnešek.
export function cvicitDnes(stav, dnes = denKlic()) {
  const { dny } = stav.plan;
  if (lehkyDen(stav, dnes)) {
    dny[dnes] = vytvorDen(stav, dnes);
    uvolniDen(stav, dnes);
    return true;
  }
  const dalsi = Object.keys(dny).sort().find((d) => d > dnes && dny[d].stav === 'ceka' && !dny[d].lehky);
  if (!dalsi) return false;
  dny[dnes] = dny[dalsi];
  dny[dalsi] = { typ: 'volno', stav: 'volno', cviky: [], navic: 0 };
  uvolniDen(stav, dnes);
  return true;
}

// Po změně nastavení se budoucí dny složí znovu.
export function prestav(stav, dnes = denKlic()) {
  stav.plan ??= prazdnyPlan();
  for (const [datum, den] of Object.entries(stav.plan.dny)) {
    if (datum >= dnes && den.stav !== 'hotovo') delete stav.plan.dny[datum];
  }
  doplnDny(stav, dnes);
}

/* ---------- kolik si naložit ---------- */

// Podle minula navrhne váhu a opakování. Když jsi minule dal ve všech sériích horní hranici, přidá.
export function doporuceni(cvik, minule, profil, zlehka = false) {
  const [dolni, horni] = rozsah(cvik, profil);
  const serie = minule.filter((s) => s.opak > 0);
  if (!serie.length) return { kg: cvik.vybaveni === 'vlastní váha' ? 0 : null, opak: cvik.normaOpak || cvik.brankar ? dolni : horni, pridat: false };
  const nejvic = Math.max(...serie.map((s) => s.kg ?? 0));
  const pracovni = serie.filter((s) => (s.kg ?? 0) === nejvic);
  const nejmene = Math.min(...pracovni.map((s) => s.opak));
  if (cvik.vybaveni === 'vlastní váha' && nejvic === 0) {
    return { kg: 0, opak: zlehka ? Math.max(3, Math.round(nejmene * 0.8)) : Math.min(nejmene + (cvik.jednotka === 's' ? 5 : 1), cvik.jednotka === 's' ? 180 : 100), pridat: !zlehka };
  }
  const krok = cvik.vybaveni === 'jednoručky' ? 1 : cvik.vybaveni === 'osa' && DOLNI.has(cvik.sval) ? 5 : 2.5;
  const zaokrouhli = (kg) => Math.max(cvik.vybaveni === 'osa' && nejvic >= 20 ? 20 : 0, Math.round(kg / krok) * krok);
  if (zlehka) return { kg: zaokrouhli(nejvic * 0.85), opak: dolni, pridat: false };
  if (nejmene >= horni) return { kg: nejvic + krok, opak: dolni, pridat: true };
  if (nejmene < dolni - 2) return { kg: Math.min(nejvic, zaokrouhli(nejvic * 0.9)), opak: dolni, pridat: false };
  return { kg: nejvic, opak: Math.min(horni, Math.max(dolni, nejmene + 1)), pridat: false };
}

// Svaly dne podle počtu sérií, od nejvíc cvičeného.
export function svalyDne(cviky, najdi = (id) => PODLE_ID.get(id)) {
  const pocty = new Map();
  for (const c of cviky) {
    const sval = najdi(c.cvikId)?.sval;
    if (SVALY[sval]) pocty.set(sval, (pocty.get(sval) ?? 0) + (Array.isArray(c.serie) ? c.serie.length : c.serie));
  }
  return [...pocty].sort((a, b) => b[1] - a[1]).map(([sval, serie]) => ({ sval, serie }));
}

// Odhad délky: série zabere asi 40 s práce a pauzu, mezi cviky 1 minuta.
export function odhadMinut(cviky, pauza) {
  const serie = cviky.reduce((a, c) => a + c.serie, 0);
  if (cviky.every((c) => PODLE_ID.get(c.cvikId)?.brankar)) return Math.max(10, Math.round((serie * 75) / 60 / 5) * 5);
  return Math.round((serie * (40 + pauza) + cviky.length * 60) / 60 / 5) * 5;
}
