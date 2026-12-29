// Obrázky: svalová postava, odznaky ranků, činka a grafy. Všechno je SVG poskládané z textu.

import { TELO } from './telo.js';
import { SVALY } from './cviky.js';

export const ZAR = '#ff4a1c'; // barva svalů, které se dnes cvičí
const KLID = '#2a2e33';
const KOSTRA = '#1a1d21';

const VYREZ = { predek: '0 0 724 1448', zada: '724 0 724 1448' };
// Přiblížení na půlku těla, která se dnes cvičí. Druhé číslo je výška začátku.
const PRIBLIZENI = {
  predek: { cele: '60 40 604 1370', horni: '92 60 540 740', spodni: '150 610 424 780' },
  zada: { cele: '784 40 604 1370', horni: '816 60 540 740', spodni: '874 610 424 780' },
};
const SPODNI = new Set(['stehna', 'hamstringy', 'hyzde', 'lytka']);
const VZADU = new Set(['zada', 'triceps', 'hamstringy', 'hyzde', 'lytka']);
const VPREDU = new Set(['prsa', 'biceps', 'bricho', 'stehna', 'predlokti']);

export const svalyStrany = (strana) => Object.keys(TELO[strana]).filter((s) => s !== 'telo');

// Na které straně těla je z daných svalů vidět víc a jestli stačí ukázat jen půlku.
export function pohled(svaly) {
  const vaha = (mn) => svaly.reduce((a, s, i) => a + (mn.has(s) ? 3 - Math.min(i, 2) : 0), 0);
  const spodnich = svaly.filter((s) => SPODNI.has(s)).length;
  return {
    strana: vaha(VZADU) > vaha(VPREDU) ? 'zada' : 'predek',
    cast: spodnich === 0 ? 'horni' : spodnich >= svaly.filter((s) => s !== 'bricho').length ? 'spodni' : 'cele',
  };
}

// Společné přechody a malá postava, na kterou se odkazují náhledy. Vloží se do stránky jednou.
export const DEFINICE = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
  <linearGradient id="lesk" x1="0" y1="0" x2=".35" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".42"/>
    <stop offset=".42" stop-color="#fff" stop-opacity=".04"/><stop offset="1" stop-color="#000" stop-opacity=".5"/></linearGradient>
  ${['predek', 'zada'].map((s) => `<symbol id="telo-${s}" viewBox="${VYREZ[s]}">${Object.entries(TELO[s])
    .map(([sval, tvar]) => `<path d="${tvar}" fill="${sval === 'telo' ? KOSTRA : `var(--${sval}, ${KLID})`}"/>`).join('')}</symbol>`).join('')}
</defs></svg>`;

// Malá postava zepředu i zezadu. `barvy` je { prsa: '#ff0000', ... }.
export function malaPostava(barvy) {
  const styl = Object.entries(barvy).map(([s, b]) => `--${s}:${b}`).join(';');
  return `<span class="postavicka" style="${styl}" aria-hidden="true"><svg viewBox="0 0 724 1448"><use href="#telo-predek"/></svg><svg viewBox="0 0 724 1448"><use href="#telo-zada"/></svg></span>`;
}

// Velká postava se stínováním každého svalu. Když je `akce`, dá se na svaly klepat.
export function postava(strana, barvy, { cast = 'cele', akce = null, vybrane = null } = {}) {
  let poradi = 0;
  const kusy = Object.entries(TELO[strana]).map(([sval, tvar]) => {
    const tvary = tvar.split(/(?=M)/);
    if (sval === 'telo') return `<g>${tvary.map((d) => `<path d="${d}" fill="${KOSTRA}"/>`).join('')}</g>`;
    const barva = barvy[sval];
    const obsah = tvary.map((d) => `<path d="${d}" fill="${barva ?? KLID}"/><path d="${d}" fill="url(#lesk)" opacity="${barva ? 1 : 0.4}"/>`).join('');
    const atributy = akce ? ` data-akce="${akce}" data-sval="${sval}"` : '';
    return `<g class="sval${barva ? ' sviti' : ''}${vybrane?.has(sval) ? ' vybrany' : ''}" style="--p:${barva ? poradi++ : 0}"${atributy}><title>${SVALY[sval]}</title>${obsah}</g>`;
  }).join('');
  return `<svg class="postava" viewBox="${PRIBLIZENI[strana][cast]}" role="img" aria-label="Postava ${strana === 'predek' ? 'zepředu' : 'zezadu'}">${kusy}</svg>`;
}

// Samostatné SVG s pevnými barvami, aby šlo vykreslit do obrázku ke sdílení.
export function postavaDoObrazku(strana, barvy) {
  const lesk = '<defs><linearGradient id="l" x1="0" y1="0" x2=".35" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".42"/><stop offset=".42" stop-color="#fff" stop-opacity=".04"/><stop offset="1" stop-color="#000" stop-opacity=".5"/></linearGradient></defs>';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="604" height="1370" viewBox="${PRIBLIZENI[strana].cele}">${lesk}${Object.entries(TELO[strana])
    .flatMap(([sval, tvar]) => tvar.split(/(?=M)/).map((d) => `<path d="${d}" fill="${sval === 'telo' ? KOSTRA : barvy[sval] ?? KLID}"/>${sval === 'telo' ? '' : `<path d="${d}" fill="url(#l)"/>`}`)).join('')}</svg>`;
}

/* ---------- odznak ranku: broušený kámen ---------- */

const uhel = (i, r) => [50 + r * Math.sin((i * Math.PI) / 3), 50 - r * Math.cos((i * Math.PI) / 3)].map((x) => x.toFixed(1)).join(' ');
const SVETLO = [0.5, 0.12, -0.28, -0.5, -0.2, 0.28]; // jak je která ploška osvětlená

export function odznak(rank, trida = '') {
  const barva = rank?.barva ?? '#2a2d31';
  const plosky = SVETLO.map((s, i) => {
    const vnejsi = `M${uhel(i, 46)} L${uhel(i + 1, 46)} L${uhel(i + 1, 27)} L${uhel(i, 27)}Z`;
    return `<path d="${vnejsi}" fill="${barva}"/><path d="${vnejsi}" fill="${s > 0 ? '#fff' : '#000'}" opacity="${Math.abs(s)}"/>`;
  }).join('');
  const stred = `M${Array.from({ length: 6 }, (_, i) => uhel(i, 27)).join(' L')}Z`;
  const dilku = rank ? { III: 1, II: 2, I: 3 }[rank.dilek] ?? 0 : 0;
  const znak = !rank ? '' : dilku
    ? Array.from({ length: dilku }, (_, i) => `<path d="M38 ${50 + (dilku - 1) * 4.5 - i * 9 + 4} l12 -7 l12 7" fill="none" stroke="#000" stroke-opacity=".72" stroke-width="4.6" stroke-linejoin="miter"/>`).join('')
    : '<path d="M50 34 L55 45 L67 46 L58 54 L61 66 L50 59 L39 66 L42 54 L33 46 L45 45Z" fill="#000" fill-opacity=".72"/>';
  return `<svg class="odznak ${trida}" viewBox="0 0 100 100" aria-hidden="true">${plosky}<path d="${stred}" fill="${barva}"/><path d="${stred}" fill="#fff" opacity=".16"/>${znak}</svg>`;
}

/* ---------- činka ---------- */

const VZHLED = {
  25: [15, 92, '#d0142c'], 20: [13, 92, '#1668d6'], 15: [11, 80, '#ffd21f'], 10: [10, 66, '#1f9a4b'],
  5: [8, 48, '#f4f5f6'], 2.5: [6, 36, '#8b949d'], 1.25: [5, 28, '#8b949d'],
};

// Osa s kotouči. `strana` je seznam kotoučů od středu ven, třeba [20, 5].
export function cinka(strana, popis) {
  let x = 0;
  const kotouce = strana.map((k) => {
    const [s, v, barva] = VZHLED[k];
    const kus = `<g transform="translate(${x} ${50 - v / 2})"><rect width="${s}" height="${v}" rx="2.5" fill="${barva}"/>
      <rect x="1" y="1.5" width="2" height="${v - 3}" rx="1" fill="#fff" opacity=".35"/><rect y="${v * 0.6}" width="${s}" height="${v * 0.4}" rx="2.5" opacity=".3"/></g>`;
    x += s + 1.5;
    return kus;
  }).join('');
  const rukav = Math.max(74, x + 14);
  const pulka = `<rect y="46" width="${rukav}" height="8" rx="1.5" fill="#8d959e"/><rect y="47" width="${rukav}" height="2" fill="#dfe4e8"/><rect x="-6" y="41" width="6" height="18" rx="1.5" fill="#8d959e"/>${kotouce}`;
  const sirka = 2 * (96 + rukav) + 8;
  return `<svg class="cinka" viewBox="${-sirka / 2} 0 ${sirka} 100" role="img" aria-label="${popis}">
    <rect x="-96" y="47.5" width="192" height="5" fill="#8d959e"/><rect x="-96" y="48" width="192" height="1.5" fill="#dfe4e8"/>
    <g transform="translate(96 0)">${pulka}</g><g transform="translate(-96 0) scale(-1 1)">${pulka}</g></svg>`;
}

/* ---------- grafy ---------- */

// Čára vývoje. body = [{ x, y }], popisek dostane číslo a vrátí text.
export function cara(body, popisek) {
  const [s, v, l, p, h, d] = [340, 150, 6, 46, 16, 12];
  const xs = body.map((b) => b.x);
  const ys = body.map((b) => b.y);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const px = (x) => l + ((x - x0) / (x1 - x0 || 1)) * (s - l - p);
  const py = (y) => v - d - ((y - y0) / (y1 - y0 || 1)) * (v - h - d);
  const trasa = body.map((b, i) => `${i ? 'L' : 'M'}${px(b.x).toFixed(1)} ${py(b.y).toFixed(1)}`).join('');
  const posledni = body.at(-1);
  return `<svg class="graf" viewBox="0 0 ${s} ${v}" role="img" aria-label="Vývoj od ${popisek(body[0].y)} do ${popisek(posledni.y)}">
    <line x1="${l}" x2="${s - p}" y1="${py(y0)}" y2="${py(y0)}" class="osa"/><line x1="${l}" x2="${s - p}" y1="${py(y1)}" y2="${py(y1)}" class="osa"/>
    <path d="${trasa}L${px(posledni.x)} ${v}L${px(body[0].x)} ${v}Z" class="plocha"/><path d="${trasa}" class="cara" pathLength="1"/>
    ${body.map((b) => `<circle cx="${px(b.x)}" cy="${py(b.y)}" r="${b === posledni ? 5 : 2.5}"/>`).join('')}
    <text x="${s - p + 8}" y="${py(y1) + 4}">${popisek(y1)}</text>${y1 - y0 > 0 ? `<text x="${s - p + 8}" y="${py(y0) + 4}">${popisek(y0)}</text>` : ''}</svg>`;
}
