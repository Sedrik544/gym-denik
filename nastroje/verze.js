// Spočítá otisk všech souborů aplikace a zapíše ho do sw.js.
// Telefon podle něj pozná, že vyšla nová verze. Spouští se: npm run verze
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const cesta = (f) => new URL(`../${f}`, import.meta.url);

export function prectiSw() {
  const text = readFileSync(cesta('sw.js'), 'utf8');
  return {
    text,
    verze: text.match(/const VERZE = '(.*?)';/)[1],
    soubory: [...text.match(/const SOUBORY = \[(.*?)\];/s)[1].matchAll(/'(.*?)'/g)].map((m) => m[1]),
  };
}

export function spocitejVerzi() {
  const { text, soubory } = prectiSw();
  const otisk = createHash('sha256').update(text.replace(/const VERZE = '.*?';/, ''));
  for (const f of soubory) otisk.update(readFileSync(cesta(f === './' ? 'index.html' : f)));
  return otisk.digest('hex').slice(0, 12);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const verze = spocitejVerzi();
  writeFileSync(cesta('sw.js'), prectiSw().text.replace(/const VERZE = '.*?';/, `const VERZE = '${verze}';`));
  console.log('Verze:', verze);
}
