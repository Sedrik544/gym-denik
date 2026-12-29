import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CVIKY, DOVEDNOSTI } from '../js/cviky.js';
import * as d from '../js/data.js';
import * as t from '../js/trener.js';
import * as r from '../js/ranky.js';

const PO = '2027-01-04'; // pondělí
const cvik = (id) => CVIKY.find((c) => c.id === id);
function brankar(profil = {}) {
  const stav = d.prazdnyStav();
  stav.profil = d.opravProfil({ dny: [0, 2, 4], uroven: 2, cil: 'brankar', florbal: [1, 3], vybaveni: 'posilovna', vaha: 75, tabulka: 'muzi', pauza: 90, ...profil });
  t.srovnej(stav, PO);
  return stav;
}
const zapas = (den) => ({ id: 'z' + den, den, souper: 'Soupeř', strely: null, goly: null });

test('brankář dostane brankářské cviky, ostatní nikdy', () => {
  const ids = (s) => Object.values(s.plan.dny).flatMap((x) => x.cviky).map((c) => cvik(c.cvikId));
  assert.ok(ids(brankar()).filter((c) => c.brankar).length >= 6);
  assert.ok(ids(brankar()).some((c) => !c.brankar), 'a k tomu posilování');
  for (const cil of ['svaly', 'sila', 'kondice']) for (const vybaveni of ['posilovna', 'cinky', 'doma']) assert.ok(!ids(brankar({ cil, vybaveni })).some((c) => c.brankar));
});

test('každá dovednost kromě reakcí má svůj cvik a trénuje se v plánu', () => {
  const ids = new Set(Object.values(brankar().plan.dny).flatMap((x) => x.cviky).map((c) => cvik(c.cvikId).dovednost));
  for (const x of Object.keys(DOVEDNOSTI).filter((y) => y !== 'reakce')) { assert.ok(r.cvikDovednosti(x), x); assert.ok(ids.has(x), x); }
});

test('zápas odlehčí den zápasu i den před ním a silový trénink se přesune jinam', () => {
  const stav = brankar();
  const zmena = t.pridejZapas(stav, zapas('2027-01-09'), PO); // sobota, v pátek je posilovna
  assert.equal(stav.plan.dny['2027-01-08'].lehky, true);
  assert.ok(stav.plan.dny['2027-01-08'].cviky.every((c) => cvik(c.cvikId).brankar && c.serie <= 2));
  assert.ok(!stav.plan.dny['2027-01-06'].lehky);
  const presunute = zmena.polozky.filter((p) => ['serie', 'cvik'].includes(p.co));
  assert.ok(presunute.length && presunute.every((p) => p.datum !== '2027-01-08'));
  assert.deepEqual(d.zkontroluj(JSON.parse(JSON.stringify(stav))), stav);
});

test('ani vynechaný trénink se do dne před zápasem nepřesune', () => {
  const stav = brankar();
  t.pridejZapas(stav, zapas('2027-01-07'), PO);
  const pred = structuredClone(stav.plan.dny['2027-01-06']);
  t.vynechejDen(stav, PO);
  assert.deepEqual(stav.plan.dny['2027-01-06'], pred);
});

test('zápas za horizontem plánu se projeví, až na něj plán dojde', () => {
  const stav = brankar();
  assert.equal(t.pridejZapas(stav, zapas('2027-01-23'), PO), null);
  t.srovnej(stav, '2027-01-12');
  assert.equal(stav.plan.dny['2027-01-22'].lehky, true);
});

test('po zrušení zápasu je den zase normální', () => {
  const stav = brankar();
  t.pridejZapas(stav, zapas('2027-01-09'), PO);
  t.zrusZapas(stav, 'z2027-01-09', PO);
  assert.ok(!stav.plan.dny['2027-01-08'].lehky);
  assert.ok(stav.plan.dny['2027-01-08'].cviky.length >= 5);
});

test('v den florbalu dostanou nohy o sérii míň', () => {
  const serie = (s) => s.plan.dny[PO].cviky.find((c) => cvik(c.cvikId).sval === 'stehna').serie;
  assert.equal(serie(brankar({ florbal: [0] })), serie(brankar({ florbal: [] })) - 1);
});

test('bolavá kolena nebo třísla: nic v kleku a pořád je co cvičit', () => {
  for (const vybaveni of ['posilovna', 'cinky', 'doma']) for (const uroven of [1, 2, 3]) for (const mista of [['kolena'], ['trisla'], ['kolena', 'trisla', 'kycle']]) {
    const stav = brankar({ vybaveni, uroven, dny: [0, 1, 2, 3, 4] });
    t.nahlasBolest(stav, mista, 7, PO);
    for (let i = 0; i < 5; i++) {
      const den = stav.plan.dny[t.posun(PO, i)];
      assert.ok(den.cviky.length >= 3, `${vybaveni} ${uroven} ${mista} ${i}: ${den.cviky.length}`);
      for (const c of den.cviky) assert.ok(!t.zatezuje(cvik(c.cvikId), new Set(mista)), c.cvikId);
    }
  }
});

test('brankářské ranky: nejlepší výkon, svaly se nemění', () => {
  const stav = brankar();
  const serie = (opak, hotovo = true) => ({ kg: 0, opak, hotovo });
  stav.reakce = [{ kdy: 1, ms: 600, chyceno: 9 }, { kdy: 2, ms: 430, chyceno: 10 }];
  stav.treninky = [{ id: 'a', zacatek: 5, konec: 6, vaha: 75, cviky: [{ cvikId: 'presuny-klek', serie: [serie(20), serie(24), serie(90, false)] }, { cvikId: 'prkno', serie: [serie(60)] }] }];
  const x = r.rankyBrankare(stav);
  assert.equal(x.reakce.rank.nazev, 'Platinum');
  assert.equal(x.presuny.rank.nazev, 'Platinum');
  assert.equal(x.stred.opak, 60);
  assert.equal(x.ruce.rank, null);
  assert.ok(Object.values(r.rankySvalu(stav)).every((s) => !s.rank));
  assert.deepEqual(r.povyseniBrankare(stav, stav.treninky[0]).map((p) => p.dovednost), ['presuny', 'stred']);
  for (const s of r.STUPNE.slice(1)) assert.ok(r.skoreReakce(r.reakceNaSkore(s.od)) >= s.od);
});

test('úspěšnost zákroků', () => {
  assert.equal(r.bilance([]).uspesnost, null);
  const b = r.bilance([{ strely: 30, goly: 3 }, { strely: 20, goly: 0 }, { strely: null, goly: null }]);
  assert.deepEqual([b.zapasu, b.uspesnost, b.cista], [2, 94, 1]);
});

test('poškozený zápas nebo reakce data nerozbije', () => {
  const x = d.zkontroluj({ verze: 2, treninky: [], zapasy: [{ id: 'a', den: 'zítra' }, { id: 'b', den: PO, strely: 5, goly: 9 }], reakce: [{ ms: 1 }, null] });
  assert.deepEqual([x.zapasy.length, x.zapasy[0].strely, x.reakce.length], [1, null, 0]);
});

test('vynechaná rozcvička před zápasem se nedohání', () => {
  const stav = brankar();
  stav.zapasy.push(zapas(PO));
  t.prestav(stav, PO);
  assert.equal(stav.plan.dny[PO].lehky, true);
  const pred = structuredClone(stav.plan.dny['2027-01-06']);
  assert.equal(t.srovnej(stav, '2027-01-05'), null);
  assert.deepEqual(stav.plan.dny['2027-01-06'], pred);
});
