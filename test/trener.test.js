import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CVIKY } from '../js/cviky.js';
import * as d from '../js/data.js';
import * as t from '../js/trener.js';

const PO = '2027-01-04'; // pondělí
const cvik = (id) => CVIKY.find((c) => c.id === id);
function novyStav(profil = {}) {
  const stav = d.prazdnyStav();
  stav.profil = d.opravProfil({ dny: [0, 2, 4], uroven: 2, cil: 'svaly', vybaveni: 'posilovna', vaha: 75, tabulka: 'muzi', pauza: 90, ...profil });
  t.srovnej(stav, PO);
  return stav;
}
const svaly = (den) => den.cviky.map((c) => cvik(c.cvikId).sval);
const pocetSerii = (stav, od) => Object.entries(stav.plan.dny).filter(([k]) => k >= od).flatMap(([, x]) => x.cviky).reduce((a, c) => a + c.serie, 0);

test('plán jde složit pro každou kombinaci nastavení a nikdy neopakuje cvik v jednom dni', () => {
  for (let n = 1; n <= 6; n++) for (const uroven of [1, 2, 3]) for (const vybaveni of ['posilovna', 'cinky', 'doma']) for (const cil of ['svaly', 'sila', 'kondice', 'brankar']) {
    const stav = novyStav({ dny: Array.from({ length: n }, (_, i) => i), uroven, vybaveni, cil });
    const dny = Object.values(stav.plan.dny).filter((x) => x.stav === 'ceka');
    assert.ok(dny.length >= n, `${n} dní`);
    for (const den of dny) {
      const ids = den.cviky.map((c) => c.cvikId);
      assert.ok(ids.length >= 4, `${n}/${uroven}/${vybaveni}: ${ids}`);
      assert.equal(new Set(ids).size, ids.length);
      for (const id of ids) {
        assert.ok(cvik(id).uroven <= uroven, id);
        if (vybaveni === 'doma') assert.ok(cvik(id).doma, id);
      }
    }
  }
});

test('vynechaný den se sám pozná a cviky se rozdělí do dalších dnů', () => {
  const stav = novyStav();
  const pred = pocetSerii(stav, '2027-01-05');
  const zmena = t.srovnej(stav, '2027-01-05');
  assert.equal(stav.plan.dny[PO].stav, 'vynechano');
  assert.equal(zmena.druh, 'vynechane');
  assert.ok(zmena.polozky.length >= 2);
  assert.ok(pocetSerii(stav, '2027-01-05') > pred, 'další dny jsou těžší');
  assert.ok(zmena.polozky.every((p) => p.datum >= '2027-01-05'));
  assert.equal(t.srovnej(stav, '2027-01-05'), null, 'podruhé už nic nepřidá');
});

test('tlačítko Dnes nemůžu přesune cviky až na další dny', () => {
  const stav = novyStav();
  const zmena = t.vynechejDen(stav, PO);
  assert.ok(zmena.polozky.length && zmena.polozky.every((p) => p.datum > PO));
});

test('den se nikdy nepřetíží, ani když vynecháš dva tréninky', () => {
  const stav = novyStav({ dny: [0, 1, 2, 3, 4, 5], uroven: 3 });
  t.srovnej(stav, '2027-01-06');
  for (const den of Object.values(stav.plan.dny)) {
    assert.ok(den.navic <= 3);
    assert.ok(den.cviky.length <= 9);
    assert.ok(den.cviky.every((c) => c.serie <= 5));
  }
});

test('po dlouhé pauze se nic nedohání a začíná se zlehka', () => {
  const stav = novyStav();
  const zmena = t.srovnej(stav, '2027-01-13');
  assert.equal(zmena.druh, 'pauza');
  assert.deepEqual(zmena.polozky, []);
  assert.equal(stav.plan.dny['2027-01-13'].zlehka, true);
});

test('odcvičený den se nepočítá jako vynechaný', () => {
  const stav = novyStav();
  stav.treninky.push({ ...d.novyTrenink(new Date(2027, 0, 4, 18).getTime()), konec: 1 });
  assert.equal(t.srovnej(stav, '2027-01-05'), null);
  assert.equal(stav.plan.dny[PO].stav, 'hotovo');
});

test('bolest ramen: dnes nic na ramena, místo toho něco jiného a ramena jindy', () => {
  for (const uroven of [1, 2, 3]) for (const vybaveni of ['posilovna', 'cinky', 'doma']) {
    const stav = novyStav({ uroven, vybaveni });
    const zmena = t.nahlasBolest(stav, ['ramena'], 1, PO);
    const den = stav.plan.dny[PO];
    assert.ok(den.cviky.length >= 4, `${uroven} ${vybaveni} ${den.cviky.length}`);
    for (const c of den.cviky) assert.ok(!t.zatezuje(cvik(c.cvikId), new Set(['ramena'])), c.cvikId);
    const presunute = zmena.polozky.filter((p) => ['serie', 'cvik'].includes(p.co));
    assert.ok(presunute.length, `${uroven} ${vybaveni}`);
    assert.ok(presunute.every((p) => p.datum > PO));
  }
});

test('delší bolest vyčistí i další dny a nově vzniklé dny', () => {
  const stav = novyStav();
  t.nahlasBolest(stav, ['ramena', 'kolena'], 20, PO);
  t.srovnej(stav, '2027-01-08');
  for (const [datum, den] of Object.entries(stav.plan.dny)) {
    if (den.stav !== 'ceka' || datum > '2027-01-23') continue;
    for (const c of den.cviky) assert.ok(!t.zatezuje(cvik(c.cvikId), new Set(['ramena', 'kolena'])), `${datum} ${c.cvikId}`);
  }
  t.uzNeboli(stav, '2027-01-08');
  assert.equal(t.bolavaMista(stav, '2027-01-08').size, 0);
});

test('jednotlivý přeskočený cvik se po tréninku přesune, vyměněný ne', () => {
  const stav = novyStav();
  const tr = d.treninkZPlanu(stav, PO);
  tr.cviky.forEach((c) => c.serie.forEach((s) => Object.assign(s, { kg: 50, opak: 10, hotovo: true })));
  tr.cviky[0].serie.forEach((s) => { s.hotovo = false; });
  tr.cviky[1] = { ...tr.cviky[1], misto: tr.cviky[1].cvikId, cvikId: 'face-pull' };
  const preskoceny = tr.cviky[0].cvikId;
  const zmena = t.dokonciDen(stav, PO, d.dokonci(tr));
  assert.deepEqual(zmena.cviky, [preskoceny]);
  assert.equal(zmena.polozky.length, 1);
});

test('v den volna jde přitáhnout další trénink', () => {
  const stav = novyStav();
  t.srovnej(stav, '2027-01-04');
  const typ = stav.plan.dny['2027-01-06'].typ;
  assert.ok(t.cvicitDnes(stav, '2027-01-05'));
  assert.equal(stav.plan.dny['2027-01-05'].typ, typ);
  assert.equal(stav.plan.dny['2027-01-06'].stav, 'volno');
});

test('doporučená váha: přidat, držet, ubrat', () => {
  const p = novyStav().profil;
  const s = (kg, ...opak) => opak.map((o) => ({ kg, opak: o, hotovo: true }));
  assert.deepEqual(t.doporuceni(cvik('bench'), s(60, 12, 12, 12), p), { kg: 62.5, opak: 8, pridat: true });
  assert.deepEqual(t.doporuceni(cvik('bench'), s(60, 10, 9, 8), p), { kg: 60, opak: 9, pridat: false });
  assert.equal(t.doporuceni(cvik('bench'), s(60, 5, 4, 4), p).kg, 55);
  assert.equal(t.doporuceni(cvik('drep'), s(100, 12, 12), p).kg, 105);
  assert.equal(t.doporuceni(cvik('bench'), [], p).kg, null);
  assert.equal(t.doporuceni(cvik('shyby'), s(0, 8, 7), p).opak, 8);
  assert.ok(t.doporuceni(cvik('bench'), s(60, 12), p, true).kg < 60);
});

test('střídání doplňkových cviků: dva týdny po sobě nejsou stejné', () => {
  const stav = novyStav();
  assert.notDeepEqual(stav.plan.dny[PO].cviky, stav.plan.dny['2027-01-11'].cviky);
  assert.deepEqual(stav.plan.dny[PO].cviky[0], stav.plan.dny['2027-01-11'].cviky[0]);
  assert.ok(svaly(stav.plan.dny[PO]).includes('prsa'));
});

test('plán přežije uložení', () => {
  const stav = novyStav();
  t.nahlasBolest(stav, ['ramena'], 3, PO);
  assert.deepEqual(d.zkontroluj(JSON.parse(JSON.stringify(stav))), stav);
});

test('cvik přeskočený během tréninku se přesune hned a na konci už podruhé ne', () => {
  const stav = novyStav();
  const tr = d.treninkZPlanu(stav, PO);
  const [pryc] = tr.cviky.splice(0, 1);
  assert.equal(t.preskocCvik(stav, PO, pryc.cvikId).polozky.length, 1);
  tr.cviky.forEach((c) => c.serie.forEach((s) => Object.assign(s, { kg: 50, opak: 10, hotovo: true })));
  assert.equal(t.dokonciDen(stav, PO, d.dokonci(tr)), null);
});
