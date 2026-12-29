import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CVIKY } from '../js/cviky.js';
import * as r from '../js/ranky.js';

const cvik = (id) => CVIKY.find((c) => c.id === id);
const s = (kg, opak) => ({ kg, opak, hotovo: true });
const stav = (treninky) => ({ profil: { vaha: 75, tabulka: 'muzi' }, treninky });
const tr = (id, zacatek, cvikId, ...serie) => ({ id, zacatek, vaha: null, cviky: [{ cvikId, serie }] });

test('rank stoupá se skóre a dílky jdou III, II, I', () => {
  assert.equal(r.rank(0), null);
  assert.equal(r.jmenoRanku(r.rank(0.1)), 'Iron III');
  assert.equal(r.jmenoRanku(r.rank(0.8)), 'Gold III');
  assert.equal(r.jmenoRanku(r.rank(0.99)), 'Gold I');
  assert.equal(r.jmenoRanku(r.rank(2)), 'Titan');
  let posledni = -1;
  for (let x = 0.01; x < 2; x += 0.01) { const p = r.rank(x).poradi; assert.ok(p >= posledni); posledni = p; }
});

test('každý sval má vlastní rank', () => {
  const x = r.rankySvalu(stav([tr('a', 1, 'bench', s(80, 8)), tr('b', 2, 'biceps-osa', s(20, 8))]));
  assert.equal(x.prsa.rank.nazev, 'Platinum');
  assert.equal(x.biceps.rank.nazev, 'Bronze');
  assert.equal(x.zada.rank, null);
});

test('maximálky pod 3 opakování a neodškrtnuté série se nepočítají', () => {
  const x = r.rankySvalu(stav([tr('a', 1, 'bench', s(200, 1), s(200, 2), { kg: 200, opak: 8, hotovo: false })]));
  assert.equal(x.prsa.rank, null);
});

test('shyby počítají i vlastní váhu, kliky počítají opakování', () => {
  assert.ok(r.skoreSerie(cvik('shyby'), s(0, 8), 75, 'muzi') > 0.8);
  assert.equal(r.skoreSerie(cvik('kliky'), s(0, 45), 75, 'muzi'), 1);
});

test('co aplikace doporučí na další rank, na něj opravdu stačí', () => {
  for (const c of CVIKY.filter((x) => !x.brankar)) for (const vaha of [50, 75, 110]) for (const tabulka of ['muzi', 'zeny']) for (const st of r.STUPNE.slice(1)) {
    const p = r.potreba(c, st.od, vaha, tabulka);
    if (p.kg === 0 && p.opak > 12) continue; // víc než 12 opakování už odhad síly nezvedá
    assert.ok(r.skoreSerie(c, s(p.kg ?? 0, p.opak), vaha, tabulka) >= st.od - 1e-6, `${c.id} ${vaha} ${st.id}`);
  }
});

test('povýšení se pozná jen u svalu, který se zlepšil', () => {
  const st = stav([tr('a', 1, 'bench', s(40, 8)), tr('b', 2, 'bench', s(80, 8))]);
  const p = r.povyseni(st, st.treninky[1]);
  assert.deepEqual(p.map((x) => x.sval), ['prsa']);
  assert.ok(p[0].po.poradi > p[0].pred.poradi);
});
