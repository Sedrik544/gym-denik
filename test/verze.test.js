import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { prectiSw, spocitejVerzi } from '../nastroje/verze.js';

const koren = new URL('../', import.meta.url);

test('verze v sw.js odpovídá souborům (jinak spusť: npm run verze)', () => {
  assert.equal(prectiSw().verze, spocitejVerzi());
});

test('pro provoz bez internetu se ukládají všechny skripty, styly a písma', () => {
  const { soubory } = prectiSw();
  for (const slozka of ['js', 'css', 'fonts']) {
    for (const f of readdirSync(new URL(slozka, koren))) {
      if (!f.endsWith('.txt')) assert.ok(soubory.includes(`${slozka}/${f}`), `${slozka}/${f} chybí v sw.js`);
    }
  }
});

test('ikony z manifestu existují a ukládají se', () => {
  const manifest = JSON.parse(readFileSync(new URL('manifest.webmanifest', koren), 'utf8'));
  for (const { src } of manifest.icons) assert.ok(prectiSw().soubory.includes(src), src);
});
