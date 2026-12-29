// Spustíš příkazem: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as d from '../js/data.js';
import { CVIKY, SVALY, KLOUBY, VYBAVENI } from '../js/cviky.js';

function falesneUloziste(obsah = {}) {
  return { obsah, getItem: (k) => obsah[k] ?? null, setItem: (k, v) => { obsah[k] = v; } };
}
const serie = (kg, opak, hotovo = true) => ({ kg, opak, hotovo });
const trenink = (id, zacatek, cviky) => ({ id, nazev: '', zacatek, konec: zacatek + 3600000, vaha: null, planDen: null, zlehka: false, cviky });

test('knihovna cviků nemá dvojí id a zná jen platné partie a vybavení', () => {
  assert.equal(new Set(CVIKY.map((c) => c.id)).size, CVIKY.length);
  for (const c of CVIKY) {
    assert.ok(c.sval in SVALY, c.id);
    assert.ok(c.dalsi.every((x) => x in SVALY || x in KLOUBY) && !c.dalsi.includes(c.sval), c.id);
    assert.ok(c.brankar ? !c.norma && Boolean(c.normaOpak) === Boolean(c.dovednost) : Boolean(c.norma) !== Boolean(c.normaOpak), c.id);
    assert.ok(VYBAVENI.includes(c.vybaveni), c.id);
  }
});

test('číslo rozumí čárce i tečce a odmítne nesmysly', () => {
  assert.equal(d.cislo('62,5'), 62.5);
  assert.equal(d.cislo(' 80 '), 80);
  assert.equal(d.cislo('60.'), 60);
  for (const spatne of ['', 'abc', '-5', '1e3', '5000', null, '1,2,3']) assert.equal(d.cislo(spatne), null);
  assert.equal(d.celeCislo('8'), 8);
});

test('data přežijí uložení a načtení', () => {
  const u = falesneUloziste();
  const stav = d.prazdnyStav();
  stav.treninky.push(trenink('a', 1000, [{ cvikId: 'bench', serie: [serie(60, 8)] }]));
  stav.rozdelany = d.novyTrenink(5000);
  d.uloz(u, stav);
  assert.deepEqual(d.nacti(u), stav);
});

test('poškozená data se nesmažou, ale odloží stranou', () => {
  const u = falesneUloziste({ [d.KLIC]: '{rozbité' });
  assert.deepEqual(d.nacti(u), d.prazdnyStav());
  const zaloha = Object.keys(u.obsah).find((k) => k.includes('poskozeno'));
  assert.equal(u.obsah[zaloha], '{rozbité');
});

test('záloha: cizí soubor a novější verze se odmítnou', () => {
  assert.throws(() => d.zkontroluj({ neco: 1 }), /není záloha/);
  assert.throws(() => d.zkontroluj(null), /není záloha/);
  assert.throws(() => d.zkontroluj({ verze: 99, treninky: [] }), /novější verze/);
});

test('dokončení nechá jen odškrtnuté série', () => {
  const t = { ...d.novyTrenink(1000), cviky: [
    { cvikId: 'bench', serie: [serie(60, 8), serie(60, 7, false)] },
    { cvikId: 'drep', serie: [serie(null, null, false)] },
  ] };
  const h = d.dokonci(t, 61000);
  assert.deepEqual(h.cviky, [{ cvikId: 'bench', serie: [serie(60, 8)] }]);
  assert.equal(h.konec, 61000);
  assert.deepEqual(d.souhrn(h), { serie: 1, objem: 480, minut: 1 });
});

test('úprava starého tréninku nezmění čas jeho konce', () => {
  const t = trenink('a', 1000, [{ cvikId: 'bench', serie: [serie(60, 8)] }]);
  assert.equal(d.dokonci(t, 9e12).konec, t.konec);
});

test('historie cviku je od nejnovějšího a umí jen starší tréninky', () => {
  const stav = d.prazdnyStav();
  stav.treninky = [
    trenink('stary', 1000, [{ cvikId: 'bench', serie: [serie(50, 8)] }]),
    trenink('novy', 2000, [{ cvikId: 'bench', serie: [serie(55, 8)] }]),
    trenink('jiny', 3000, [{ cvikId: 'drep', serie: [serie(80, 5)] }]),
  ];
  assert.deepEqual(d.historieCviku(stav, 'bench').map((x) => x.trenink.id), ['novy', 'stary']);
  assert.deepEqual(d.historieCviku(stav, 'bench', 2000).map((x) => x.trenink.id), ['stary']);
});

test('kotouče na jednu stranu', () => {
  assert.deepEqual(d.kotouceNaStranu(20), []);
  assert.deepEqual(d.kotouceNaStranu(60), [20]);
  assert.deepEqual(d.kotouceNaStranu(102.5), [25, 15, 1.25]);
  assert.deepEqual(d.kotouceNaStranu(140), [25, 25, 10]);
  assert.equal(d.kotouceNaStranu(61), null);
  assert.equal(d.kotouceNaStranu(15), null);
  assert.equal(d.kotouceNaStranu(null), null);
});

test('hledání ignoruje háčky a velikost písmen', () => {
  const nazvy = d.hledejCviky(d.prazdnyStav(), 'DREP').map((c) => c.nazev);
  assert.ok(nazvy.includes('Dřep s osou') && nazvy.includes('Bulharský dřep'));
  assert.equal(d.hledejCviky(d.prazdnyStav(), 'xyzxyz').length, 0);
});

test('skrytý vlastní cvik zmizí z nabídky, ale v historii má dál jméno', () => {
  const stav = d.prazdnyStav();
  stav.vlastniCviky.push({ id: 'muj', nazev: 'Můj cvik', sval: 'stehna', vybaveni: 'jiné', skryty: true });
  assert.equal(d.hledejCviky(stav, 'muj cvik').length, 0);
  assert.equal(d.najdiCvik(stav, 'muj').nazev, 'Můj cvik');
});

test('týden začíná pondělím, i když je neděle', () => {
  const nedele = new Date(2027, 0, 3, 20, 0).getTime();
  assert.equal(d.pondeli(nedele).getDate(), 28);
  const stav = d.prazdnyStav();
  stav.treninky.push(trenink('po', new Date(2026, 11, 28, 17, 0).getTime(), [{ cvikId: 'bench', serie: [serie(60, 8)] }]));
  assert.deepEqual(d.serieTydnu(stav, 2, nedele).map((x) => x.serie), [0, 1]);
});

test('data z první verze aplikace se načtou a nic se neztratí', () => {
  const stare = { verze: 1, rozdelany: null,
    vlastniCviky: [{ id: 'v-1', nazev: 'Můj cvik', partie: 'Nohy', vybaveni: 'jiné', skryty: false }],
    treninky: [trenink('a', 1000, [{ cvikId: 'bench', serie: [serie(60, 8)] }])] };
  const nove = d.nacti(falesneUloziste({ [d.KLIC]: JSON.stringify(stare) }));
  assert.equal(nove.profil, null);
  assert.equal(nove.vlastniCviky[0].sval, 'stehna');
  assert.deepEqual(nove.treninky[0].cviky, stare.treninky[0].cviky);
});

test('rekord se hlásí jen při překonání minulých tréninků', () => {
  const stav = d.prazdnyStav();
  const a = trenink('a', 1000, [{ cvikId: 'bench', serie: [serie(60, 8)] }]);
  const b = trenink('b', 2000, [{ cvikId: 'bench', serie: [serie(62.5, 8)] }]);
  stav.treninky = [a, b];
  assert.deepEqual(d.rekordy(stav, a), []);
  assert.equal(d.rekordy(stav, b)[0].serie.kg, 62.5);
});
