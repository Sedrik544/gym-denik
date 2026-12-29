// Co je na které obrazovce. Funkce tady jen vracejí HTML text, nic neukládají ani nemění.

import * as d from './data.js';
import * as t from './trener.js';
import * as r from './ranky.js';
import * as k from './kresleni.js';
import { SVALY, KLOUBY, VYBAVENI, CVIKY, DOVEDNOSTI } from './cviky.js';

/* ---------- pomůcky pro text ---------- */

// Text od uživatele musí před vložením do HTML projít touhle funkcí.
export const esc = (x) => String(x ?? '').replace(/[&<>"']/g, (z) => `&#${z.charCodeAt(0)};`);
export const cz = (n) => n.toLocaleString('cs-CZ', { maximumFractionDigits: 2 });
const doPole = (n) => (n === null ? '' : cz(n).replace(/\s/g, ''));

// tvar(3, 'série', 'série', 'sérií') -> "3 série"
export const tvar = (n, jedna, dve, pet) => `${cz(n)} ${n === 1 ? jedna : n >= 2 && n <= 4 ? dve : pet}`;
const pocetSerii = (n) => tvar(n, 'série', 'série', 'sérií');
const delka = (m) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`);
const datum = (ms, f = { weekday: 'short', day: 'numeric', month: 'numeric' }) => new Date(ms).toLocaleDateString('cs-CZ', f);
const DNY = ['Pondělí', 'Úterý', 'Středa', 'Čtvrtek', 'Pátek', 'Sobota', 'Neděle'];
const DNY_KRATCE = ['Po', 'Út', 'St', 'Čt', 'Pá', 'So', 'Ne'];
const nazevDne = (klic, dnes) => ({ 0: 'Dnes', 1: 'Zítra' })[t.rozdilDnu(dnes, klic)] ?? DNY[t.denVTydnu(klic)];
export const minuty = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export const IKONA = {
  krizek: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  profil: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c1-4 4-6 7.500-6s6.500 2 7.500 6"/></svg>',
  otocit: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 0 1 14-5.300L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.300L4 15M4 20v-5h5"/></svg>',
  zpet: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
};

const nazevSvalu = (s) => SVALY[s] ?? 'Ostatní';
const mistoNazev = (m) => (SVALY[m] ?? KLOUBY[m]).toLowerCase();
const najdi = (stav) => (id) => d.najdiCvik(stav, id);
const nadpisSvalu = (svaly) => svaly.slice(0, 3).map((s, i) => (i ? nazevSvalu(s.sval).toLowerCase() : nazevSvalu(s.sval))).join(', ');
const zarSvaly = (svaly) => Object.fromEntries(svaly.map((s) => [s.sval ?? s, k.ZAR]));

export function serieText(s, cvik) {
  const opak = s.opak ?? 0;
  if (cvik.jednotka === 's') return `${opak} s`;
  if (cvik.vybaveni === 'vlastní váha') return s.kg ? `+${cz(s.kg)} kg × ${opak}` : `${opak}×`;
  return `${cz(s.kg ?? 0)} kg × ${opak}`;
}
export function nazevTreninku(stav, tr) {
  return tr.nazev || nadpisSvalu(t.svalyDne(tr.cviky, najdi(stav))) || 'Trénink';
}

const zahlavi = (nadpis, text = '', zpet = '') => `<div class="vrsek">${zpet ? `<a class="ikona" href="${zpet}" aria-label="Zpět">${IKONA.zpet}</a>` : '<span></span>'}
  ${zpet ? '' : `<a class="ikona" href="#profil" aria-label="Profil a nastavení">${IKONA.profil}</a>`}</div>
  <div class="nadpis"${zpet ? '' : ' style="margin-top:-50px;padding-right:76px"'}><h1>${nadpis}</h1>${text ? `<p class="tlumene">${text}</p>` : ''}</div>`;

/* ---------- první spuštění ---------- */

export const kroky = (data) => ['vitej', 'dny', 'uroven', 'cil', ...(data.cil === 'brankar' ? ['florbal'] : []), 'vybaveni', 'telo'];
export const VOLBY = {
  uroven: [[1, 'Začínám', 'Cvičím méně než půl roku'], [2, 'Už něco umím', 'Půl roku až dva roky pravidelně'], [3, 'Cvičím dlouho', 'Víc než dva roky a znám techniku']],
  cil: [['svaly', 'Nabrat svaly', '8 až 12 opakování'], ['sila', 'Být silnější', 'Těžší váhy, méně opakování'], ['kondice', 'Kondice', 'Lehčí váhy, 12 až 15 opakování'], ['brankar', 'Florbalový brankář', 'Rychlost v kleku, odraz, třísla, střed těla a reakce']],
  vybaveni: [['posilovna', 'Posilovna', 'Osy, stroje, kladky i jednoručky'], ['cinky', 'Jednoručky doma', 'Stačí činky a kousek místa'], ['doma', 'Nic', 'Jen vlastní váha']],
};
const OTAZKY = {
  dny: ['Kdy chceš cvičit?', 'Vyber dny, které opravdu stíháš. Aspoň jeden volný tělo potřebuje.'],
  uroven: ['Jak jsi na tom?', 'Podle toho vyberu cviky a kolik jich dostaneš.'],
  cil: ['Co je tvůj cíl?', ''],
  florbal: ['Kdy máš florbal?', 'Vyber dny, kdy trénuješ s týmem. V ty dny uberu nohám. Zápasy pak přidáš zvlášť.'],
  vybaveni: ['Co máš k dispozici?', ''],
  telo: ['Poslední věc', 'Ranky se počítají podle toho, kolik zvedneš vzhledem ke svojí váze. Zůstane to jen v tomhle telefonu.'],
};

export function uvodniNastaveni({ krok, data }, poprve) {
  const seznam = kroky(data);
  const co = seznam[krok];
  const tlacitka = (text, vypnuto = false) => `<div class="rada">${krok > (poprve ? 0 : 1) ? '<button class="tl" style="flex:0 0 auto" data-akce="krok" data-o="-1">Zpět</button>' : ''}
    <button class="tl hlavni velke" style="width:auto;flex:1" data-akce="krok" data-o="1" ${vypnuto ? 'disabled' : ''}>${text}</button></div>`;
  if (co === 'vitej') {
    return `<div class="uvod"><span></span><div class="stred"><div class="uvodni">${k.postava('predek', zarSvaly(['prsa', 'ramena', 'biceps', 'bricho', 'stehna']), { cast: 'horni' })}</div>
      <h1>Trenér, který se přizpůsobí</h1><p class="tlumene">Každý den ti řekne, co cvičit. Když něco vynecháš nebo tě něco bolí, plán přeskládá. A každý tvůj sval má vlastní rank.</p></div>
      <div class="dole" style="padding:0">${tlacitka('Sestavit můj plán')}<a class="tl holy" href="#data">Mám zálohu</a></div></div>`;
  }
  const [nadpis, text] = OTAZKY[co];
  let obsah;
  const dnyTydne = (pole) => `<div class="volby dnu">${DNY_KRATCE.map((n, i) => `<button data-akce="den" data-co="${pole}" data-den="${i}" aria-pressed="${data[pole].includes(i)}" aria-label="${DNY[i]}"><b>${n}</b></button>`).join('')}</div>`;
  if (co === 'florbal') {
    const volno = 7 - new Set([...data.dny, ...data.florbal]).size;
    obsah = `${dnyTydne('florbal')}<p class="tlumene">Posilovna: ${data.dny.map((x) => DNY_KRATCE[x]).join(', ')}.</p>
      ${volno ? '' : '<div class="karta"><h3>Nemáš žádný volný den</h3><p>Dej si aspoň jeden den bez posilovny i florbalu. Kolena a třísla si potřebují odpočinout.</p></div>'}`;
  } else if (co === 'dny') {
    obsah = `${dnyTydne('dny')}
      <p class="tlumene">${data.dny.length ? `${tvar(data.dny.length, 'trénink', 'tréninky', 'tréninků')} týdně` : 'Vyber aspoň jeden den.'}</p>`;
  } else if (co === 'telo') {
    obsah = `<label class="pole">Tělesná váha (kg)<input id="n-vaha" inputmode="decimal" maxlength="6" value="${doPole(data.vaha)}" placeholder="třeba 72" autocomplete="off"></label>
      <label class="pole">Přezdívka na kartičku pro kamarády (nemusíš)<input id="n-jmeno" maxlength="20" value="${esc(data.jmeno)}" autocomplete="off"></label>
      <div class="pole">Podle kterých norem počítat ranky<div class="volby" style="grid-template-columns:1fr 1fr">${[['muzi', 'Mužské'], ['zeny', 'Ženské']].map(([h, n]) => `<button data-akce="volba" data-co="tabulka" data-h="${h}" aria-pressed="${data.tabulka === h}" style="min-height:54px"><b>${n}</b></button>`).join('')}</div></div>`;
  } else {
    obsah = `<div class="volby">${VOLBY[co].map(([h, n, p]) => `<button data-akce="volba" data-co="${co}" data-h="${h}" aria-pressed="${data[co] === h}"><b>${n}</b><span>${p}</span></button>`).join('')}</div>`;
  }
  return `<div class="uvod"><div class="kroky">${seznam.slice(1).map((_, i) => `<i class="${i < krok ? 'ted' : ''}"></i>`).join('')}</div>
    <div class="stred"><div style="display:grid;gap:10px"><h1>${nadpis}</h1>${text ? `<p class="tlumene">${text}</p>` : ''}</div>${obsah}</div>
    ${tlacitka(co === 'telo' ? 'Hotovo, ukaž plán' : 'Pokračovat', co === 'dny' && !data.dny.length)}</div>`;
}

// Aplikace na ploše má na iPhonu vlastní úložiště, oddělené od Safari.
// Proto musí být instalace první krok, ještě před prvním zápisem.
export const instalace = () => `<div class="uvod"><span></span><div class="stred"><div class="uvodni" style="height:min(36vh,300px)">${k.postava('zada', zarSvaly(['zada', 'ramena', 'triceps']), { cast: 'horni' })}</div>
  <h1>Nejdřív si mě přidej na plochu</h1><div class="karta"><ol><li>Klepni na Sdílet (čtverec se šipkou nahoru). Když ho nevidíš, je pod třemi tečkami.</li>
  <li>Vyber „Přidat na plochu“.</li><li>Potvrď „Přidat“ a otevírej Gym deník z plochy.</li></ol></div>
  <p class="tlumene">Tréninky zapsané tady v prohlížeči se do aplikace na ploše nepřenesou.</p></div>
  <button class="tl holy" data-akce="bez-instalace">Pokračovat jen v prohlížeči</button></div>`;

/* ---------- Dnes ---------- */

const DUVOD = { vynechane: 'navíc', bolest: 'přesunuto', zapas: 'přesunuto', nahrada: 'náhrada' };

const TYPY = { bSila: ['Odraz', 'a nohy'], bHorni: ['Horní', 'tělo'], bPohyb: ['Rychlost', 'v kleku'], bCele: ['Celé', 'tělo'], bLehky: ['Zlehka', 'před zápasem'] };
// Brankářské dny mají vlastní jméno. Když se ale kvůli bolesti skládaly jinak, platí svaly.
function jmenoDne(stav, klic) {
  const den = stav.plan.dny[klic];
  if (t.zapasDne(stav, klic)) return ['Den', 'zápasu'];
  return den.lehky || !t.bolavaMista(stav, klic).size ? TYPY[den.typ] ?? null : null;
}
const davka = (cvik, stav) => {
  const [od, po] = t.rozsah(cvik, stav.profil);
  return cvik.cas ? `, ${cvik.cas} s na počet` : ` po ${od}–${po}${cvik.jednotka === 's' ? ' s' : ''}`;
};

export function navrh(stav, cvikId, pred, zlehka) {
  const cvik = d.najdiCvik(stav, cvikId);
  return t.doporuceni(cvik, d.historieCviku(stav, cvikId, pred)[0]?.serie ?? [], stav.profil, zlehka);
}

function seznamCvikuDne(stav, den) {
  return `<ul class="cviky">${den.cviky.map((c) => {
    const cvik = d.najdiCvik(stav, c.cvikId);
    const n = navrh(stav, c.cvikId, Infinity, den.zlehka);
    const vlastni = cvik.vybaveni === 'vlastní váha';
    return `<li><b>${esc(cvik.nazev)}</b><span class="davka">${pocetSerii(c.serie)}${davka(cvik, stav)} ${c.duvod ? `<span class="znacka">${c.navic && c.duvod !== 'nahrada' ? DUVOD[c.duvod] : 'náhrada'}</span>` : ''}</span>
      <span class="kg">${n.kg ? `${cz(n.kg)} kg` : vlastni ? serieText({ kg: 0, opak: n.opak }, cvik) : ''}${n.pridat ? `<small class="vic">víc než minule</small>` : ''}</span></li>`;
  }).join('')}</ul>`;
}

// Vysvětlí lidsky, co trenér v plánu změnil a proč.
export function popisZmeny(stav, z, dnes, skryt = true) {
  const nazvy = (z.z ?? []).map((x) => DNY[t.denVTydnu(x)].toLowerCase());
  const nadpis = {
    vynechane: z.z?.length === 1 && z.z[0] === dnes ? 'Dnešek vynechán, plán je přeskládaný' : `Vynechaný trénink (${nazvy.join(', ')}), plán je přeskládaný`,
    preskocene: 'Přeskočené cviky máš jindy',
    bolest: `Šetříme: ${(z.mista ?? []).map(mistoNazev).join(', ')}`,
    pauza: 'Vítej zpátky, začneme zlehka',
    zapas: `Zápas ${z.z?.[0] === dnes ? 'dnes' : `(${nazvy[0]})`}, plán se mu přizpůsobil`,
  }[z.druh];
  const DRUHY = { pryc: 'Bez', nahrada: 'Místo toho', lehky: 'Zlehka', cvik: 'Navíc', serie: 'O sérii víc' };
  const dny = [...new Set(z.polozky.map((p) => p.datum))].sort();
  const radky = dny.flatMap((den) => Object.entries(DRUHY)
    .map(([co, n]) => [n, z.polozky.filter((p) => p.datum === den && p.co === co).map((p) => esc(d.najdiCvik(stav, p.cvikId).nazev))])
    .filter(([, nazvyCviku]) => nazvyCviku.length)
    .map(([n, nazvyCviku], i) => `<li><b>${i ? '' : nazevDne(den, dnes)}</b><span><span class="tlumene">${n}:</span> ${nazvyCviku.join(', ')}</span></li>`));
  return `<div class="zmena"><div class="hlava"><h3>${nadpis}</h3>${skryt ? `<button class="ikona hola" data-akce="skryt-zmenu" aria-label="Skrýt">${IKONA.krizek}</button>` : ''}</div>
    ${z.druh === 'pauza' ? '<p class="tlumene">Nic nedoháníme. První dva tréninky mají méně sérií a lehčí váhy, pak se vrátíš na svoje.</p>'
      : radky.length ? `<ul style="display:grid;gap:8px">${radky.join('')}</ul>`
        : '<p class="tlumene">Nic nedoháníš, další dny zůstávají, jak byly.</p>'}
    ${z.druh === 'bolest' ? '<p class="tlumene">Když to bolí ostře, je to oteklé nebo to do pár dní nepřejde, zajdi k lékaři nebo fyzioterapeutovi.</p>' : ''}</div>`;
}

// Krátká věta do hlášky po přeskočení cviku.
export function kamPresunuto(stav, z, dnes) {
  const p = z.polozky[0];
  if (!p) return 'Přeskočeno. Další dny jsou plné, nic nedoháníš.';
  const nazev = d.najdiCvik(stav, p.cvikId).nazev;
  return `${nazevDne(p.datum, dnes)}: ${p.co === 'serie' ? 'o sérii víc,' : 'navíc'} ${nazev}`;
}

function pruhNoveVerze(novaVerze) {
  return novaVerze ? '<div class="zmena"><h3>Je tu nová verze</h3><p class="tlumene">Tréninky ti zůstanou.</p><button class="tl hlavni" data-akce="aktualizovat">Aktualizovat</button></div>' : '';
}

export function dnes(stav, ui, dnesKlic, uklada) {
  const den = stav.plan.dny[dnesKlic];
  const horni = `<div class="vrsek"><span class="tlumene" style="font-weight:600">${datum(t.naDatum(dnesKlic), { weekday: 'long', day: 'numeric', month: 'long' })}</span>
    <a class="ikona" href="#profil" aria-label="Profil a nastavení">${IKONA.profil}</a></div>`;
  const zmeny = stav.plan.zmeny.filter((z) => z.kdy === dnesKlic && !z.skryta).slice(-1).map((z) => popisZmeny(stav, z, dnesKlic)).join('');
  const varovani = uklada ? '' : '<div class="zmena"><h3>Data se neukládají</h3><p>Tenhle prohlížeč to nedovolí. Vypni anonymní režim, jinak se tréninky ztratí.</p></div>';
  const boli = [...t.bolavaMista(stav, dnesKlic)];
  const lista = (p) => `${horni}${p}`;
  const tip = t.jeBrankar(stav) || stav.bezTipu ? '' : `<div class="zmena"><div class="hlava"><h3>Chytáš florbal?</h3><button class="ikona hola" data-akce="skryt-tip" aria-label="Skrýt">${IKONA.krizek}</button></div>
    <p class="tlumene">Plán postavím na klek, odraz, třísla a reakce a před zápasem ti uberu.</p><button class="tl" data-akce="zapnout-brankare">Zapnout brankářský režim</button></div>`;

  if (den.stav !== 'ceka') {
    const dalsi = Object.keys(stav.plan.dny).sort().find((x) => x > dnesKlic && stav.plan.dny[x].stav === 'ceka');
    const zapas = t.zapasDne(stav, dnesKlic);
    const florbal = t.jeFlorbal(stav, dnesKlic);
    const nadpis = zapas && den.stav !== 'hotovo' ? ['Den', 'zápasu'] : { hotovo: ['Hotovo', 'pro dnešek'], vynechano: ['Dnes', 'pauza'], volno: florbal ? ['Dnes', 'florbal'] : ['Dnes', 'volno'] }[den.stav];
    return lista(`<div class="hrdina"><div class="platno klid">${k.postava(ui.strana ?? 'predek', barvyRanku(r.rankySvalu(stav)), { cast: 'horni' })}</div>
        <h1>${nadpis.map((x) => `<span>${x}</span>`).join('')}</h1><p>${{ hotovo: 'Teď jídlo a spánek, svaly rostou při odpočinku.', vynechano: 'Nic se neděje, plán už s tím počítá.', volno: zapas ? 'Dej si krátkou rozcvičku na kyčle a reakce.' : florbal ? 'Posilovna dnes není, máš trénink s týmem.' : 'Svaly rostou při odpočinku.' }[den.stav]}</p></div>
      <div class="obsah">${pruhNoveVerze(ui.novaVerze)}${varovani}${kartaZapasu(stav, dnesKlic)}${zmeny}${tip}${kartaReakce(stav)}
      ${dalsi ? `<section><h2>${nazevDne(dalsi, dnesKlic)} tě čeká</h2><div class="dny">${radekDne(stav, dalsi, dnesKlic)}</div></section>` : ''}
      <div class="rada">${den.stav === 'hotovo' || !dalsi ? '' : `<button class="tl" data-akce="cvicit-dnes">${t.lehkyDen(stav, dnesKlic) ? 'Rozcvička' : 'Chci cvičit i tak'}</button>`}<button class="tl holy" data-akce="vlastni-trenink">Vlastní trénink</button></div></div>`);
  }

  const svaly = t.svalyDne(den.cviky, najdi(stav));
  const hlavni = svaly.slice(0, den.typ.startsWith('cele') ? 4 : 3);
  const p = k.pohled(svaly.slice(0, 5).map((s) => s.sval));
  const strana = ui.strana ?? p.strana;
  return lista(`<div class="hrdina"><div class="platno">${k.postava(strana, zarSvaly(svaly), { cast: p.cast })}</div>
      <button class="ikona otoc" data-akce="otocit" data-strana="${strana === 'predek' ? 'zada' : 'predek'}" aria-label="Otočit postavu">${IKONA.otocit}</button>
      <h1>${(jmenoDne(stav, dnesKlic) ?? hlavni.map((s) => nazevSvalu(s.sval))).map((x) => `<span>${x}</span>`).join('')}</h1>
      <p>${tvar(den.cviky.length, 'cvik', 'cviky', 'cviků')}, asi ${delka(t.odhadMinut(den.cviky, stav.profil.pauza))}${den.zlehka ? ', dnes zlehka' : ''}${t.jeFlorbal(stav, dnesKlic) ? ', potom florbal' : ''}</p></div>
    <div class="obsah">
      <div style="display:grid;gap:10px"><button class="tl hlavni velke" data-akce="zacit">Začít trénink</button>
        <div class="rada"><button class="tl" data-akce="bolest">Něco mě bolí</button><button class="tl" data-akce="nemuzu">Dnes nemůžu</button></div></div>
      ${pruhNoveVerze(ui.novaVerze)}${varovani}${kartaZapasu(stav, dnesKlic)}${zmeny}${tip}
      ${boli.length ? `<div class="zmena"><div class="hlava"><h3>Dnes šetříme: ${boli.map(mistoNazev).join(', ')}</h3></div><button class="tl" data-akce="neboli">Už to nebolí</button></div>` : ''}
      <section><h2>Dnešní cviky</h2>${seznamCvikuDne(stav, den)}</section>${kartaReakce(stav)}
      <button class="tl holy" data-akce="vlastni-trenink">Radši vlastní trénink</button></div>`);
}

/* ---------- Plán ---------- */

function radekDne(stav, klic, dnesKlic) {
  const den = stav.plan.dny[klic];
  const svaly = t.svalyDne(den.cviky, najdi(stav));
  const volno = den.stav === 'volno';
  const navic = den.cviky.filter((c) => c.navic).length;
  const zapas = t.zapasDne(stav, klic);
  const florbal = t.jeFlorbal(stav, klic);
  const jmeno = volno ? (zapas ? `Zápas${zapas.souper ? `, ${esc(zapas.souper)}` : ''}` : florbal ? 'Florbal' : 'Volno') : jmenoDne(stav, klic)?.join(' ') ?? nadpisSvalu(svaly);
  const popis = { hotovo: 'Odcvičeno', vynechano: 'Vynecháno, cviky přesunuté', ceka: `${tvar(den.cviky.length, 'cvik', 'cviky', 'cviků')}, ${delka(t.odhadMinut(den.cviky, stav.profil.pauza))}${den.zlehka ? ', zlehka' : ''}`, volno: '' }[den.stav];
  return `<button class="${den.stav} ${klic === dnesKlic ? 'dnes' : ''}" ${volno ? 'disabled' : `data-akce="den-detail" data-den="${klic}"`}>
    <span class="datum">${klic === dnesKlic ? 'Dnes' : DNY_KRATCE[t.denVTydnu(klic)]}<b>${t.naDatum(klic).getDate()}</b></span>
    <span class="co"><b${volno && (zapas || florbal) ? ' style="color:var(--text)"' : ''}>${jmeno}</b>${popis ? `<span>${popis}${navic && den.stav === 'ceka' ? ` <span class="znacka">těžší den</span>` : ''}${florbal ? ' <span class="znacka">i florbal</span>' : ''}</span>` : ''}</span>
    ${volno ? '' : k.malaPostava(den.stav === 'ceka' ? zarSvaly(svaly) : Object.fromEntries(svaly.map((s) => [s.sval, den.stav === 'hotovo' ? '#37d67a' : '#4a4f56'])))}</button>`;
}

export function plan(stav, dnesKlic) {
  const start = t.posun(dnesKlic, -t.denVTydnu(dnesKlic));
  const tyden = (od) => Array.from({ length: 7 }, (_, i) => t.posun(od, i)).filter((x) => stav.plan.dny[x]);
  const zmena = stav.plan.zmeny.at(-1);
  return `${zahlavi('Plán', 'Sám se přeskládá, když něco vynecháš.')}<div class="obsah">
    <section><h2>Tento týden</h2><div class="dny">${tyden(start).map((x) => radekDne(stav, x, dnesKlic)).join('')}</div></section>
    <section><h2>Příští týden</h2><div class="dny">${tyden(t.posun(start, 7)).map((x) => radekDne(stav, x, dnesKlic)).join('')}</div></section>
    ${zmena ? `<section><h2>Poslední úprava, ${datum(t.naDatum(zmena.kdy))}</h2>${popisZmeny(stav, zmena, dnesKlic, false)}</section>` : ''}</div>`;
}

export function oknoDne(stav, klic, dnesKlic) {
  const den = stav.plan.dny[klic];
  const svaly = t.svalyDne(den.cviky, najdi(stav));
  return [nazevDne(klic, dnesKlic) + (t.rozdilDnu(dnesKlic, klic) < 2 && klic >= dnesKlic ? '' : ` ${datum(t.naDatum(klic), { day: 'numeric', month: 'numeric' })}`),
    `<div class="dve">${k.postava('predek', zarSvaly(svaly))}${k.postava('zada', zarSvaly(svaly))}</div>${seznamCvikuDne(stav, den)}
    ${den.stav === 'ceka' && klic >= dnesKlic ? `<button class="tl" data-akce="nemuzu" data-den="${klic}">Tenhle den nemůžu</button>` : ''}`];
}

/* ---------- bolest ---------- */

export function oknoBolest(bolest) {
  const barvy = Object.fromEntries([...bolest.mista].filter((m) => m in SVALY).map((m) => [m, '#ff3b3b']));
  const mista = { ...SVALY, ...KLOUBY };
  return `<p class="tlumene">Klepni na postavu nebo na název. Dnešní cviky na tohle místo vyměním a přesunu.</p>
    <div class="dve">${k.postava('predek', barvy, { akce: 'boli-misto' })}${k.postava('zada', barvy, { akce: 'boli-misto' })}</div>
    <div class="volby stitky">${Object.entries(mista).map(([m, n]) => `<button data-akce="boli-misto" data-sval="${m}" aria-pressed="${bolest.mista.has(m)}">${n}</button>`).join('')}</div>
    <section><h3>Jak dlouho šetřit</h3><div class="volby stitky">${[[1, 'Jen dnes'], [3, '3 dny'], [7, 'Týden']].map(([n, x]) => `<button data-akce="boli-dnu" data-dnu="${n}" aria-pressed="${bolest.dnu === n}">${x}</button>`).join('')}</div></section>
    <button class="tl hlavni velke" data-akce="boli-uloz" ${bolest.mista.size ? '' : 'disabled'}>Upravit plán</button>`;
}

/* ---------- Ranky ---------- */

export const barvyRanku = (ranky) => Object.fromEntries(Object.entries(ranky).filter(([, x]) => x.rank).map(([s, x]) => [s, x.rank.barva]));

// Který cvik ukázat jako cestu k dalšímu ranku: ten nejlepší, jinak první vhodný.
function cilovyCvik(stav, sval, x) {
  return x.cvikId ? d.najdiCvik(stav, x.cvikId) : t.moznosti(stav.profil, sval).find((c) => !c.brankar) ?? CVIKY.find((c) => c.sval === sval && !c.brankar);
}
const cilText = (cvik, p) => (cvik.normaOpak || (cvik.vybaveni === 'vlastní váha' && !p.kg) ? `${cvik.nazev} ${p.opak}×` : `${cvik.nazev} ${cvik.vybaveni === 'vlastní váha' ? '+' : ''}${cz(p.kg)} kg × ${p.opak}`);

export function ranky(stav, ui) {
  const vse = r.rankySvalu(stav);
  const celkem = r.celkovyRank(vse);
  const strana = ui.stranaRanku ?? 'predek';
  const hotovych = Object.values(vse).filter((x) => x.rank).length;
  const poradi = Object.entries(vse).sort((a, b) => b[1].skore - a[1].skore);
  return `${zahlavi('Ranky')}<div class="celkovy">${k.odznak(celkem)}<div><b style="color:${celkem?.barva ?? 'var(--text)'}">${r.jmenoRanku(celkem)}</b>
      <span class="tlumene">${hotovych ? `Celkem, průměr všech svalů. Rank má ${hotovych} z 11.` : 'Zapiš první sérii a sval dostane rank.'}</span></div></div>
    <div class="scena"><div class="prepinac">${[['predek', 'Zepředu'], ['zada', 'Zezadu']].map(([s, n]) => `<button data-akce="strana-ranku" data-strana="${s}" aria-pressed="${s === strana}">${n}</button>`).join('')}</div>
      ${k.postava(strana, barvyRanku(vse), { akce: 'rank-detail' })}</div>
    <div class="obsah"><button class="tl hlavni" data-akce="sdilet">Poslat kartičku kamarádům</button>
      <section><h2>Každý sval zvlášť</h2><div class="svaly">${poradi.map(([sval, x]) => {
        const cvik = cilovyCvik(stav, sval, x);
        const p = x.rank?.dalsiOd === null ? null : r.potreba(cvik, x.rank?.dalsiOd ?? 0.01, stav.profil.vaha, stav.profil.tabulka, x.opak >= 3 && x.opak <= 12 ? x.opak : 8);
        return `<button data-akce="rank-detail" data-sval="${sval}" style="--b:${x.rank?.barva ?? '#5a6068'}">${k.odznak(x.rank)}<span class="co"><span class="jm"><b>${SVALY[sval]}</b><span>${r.jmenoRanku(x.rank)}</span></span>
          <span class="prouzek"><i style="width:${Math.round((x.rank?.postup ?? 0) * 100)}%"></i></span>
          <small>${!x.rank ? `Začni: ${esc(cvik.nazev)}` : p ? `Na ${x.rank.dalsiNazev}: ${esc(cilText(cvik, p))}` : 'Nejvyšší rank'}</small></span></button>`;
      }).join('')}</div></section>
      <p class="tlumene">Rank vychází z nejlepší série o 3 a více opakováních a z tvé váhy v ten den. Hranice jsou přibližné a nastavené pro tuhle aplikaci. Váhy na strojích a kladkách se v různých posilovnách liší.</p></div>`;
}

export function oknoRanku(stav, sval, cvikId) {
  const x = r.rankySvalu(stav)[sval];
  const cviky = CVIKY.filter((c) => c.sval === sval && !c.brankar);
  const cvik = cviky.find((c) => c.id === cvikId) ?? cilovyCvik(stav, sval, x);
  return `<div class="celkovy" style="padding:0">${k.odznak(x.rank)}<div><b style="color:${x.rank?.barva ?? 'var(--text)'}">${r.jmenoRanku(x.rank)}</b>
      <span class="tlumene">${x.cvikId ? `${esc(d.najdiCvik(stav, x.cvikId).nazev)} ${serieText(x, d.najdiCvik(stav, x.cvikId))}, ${datum(x.kdy, { day: 'numeric', month: 'numeric' })}` : 'Zatím žádná série.'}</span></div></div>
    <label class="pole">Kolik potřebuju na cviku<select id="rank-cvik" data-sval="${sval}">${cviky.map((c) => `<option value="${c.id}" ${c.id === cvik.id ? 'selected' : ''}>${esc(c.nazev)}</option>`).join('')}</select></label>
    <ul class="stupne">${[...r.STUPNE].reverse().map((s) => {
      const p = s.od ? r.potreba(cvik, s.od, stav.profil.vaha, stav.profil.tabulka) : null;
      const kolik = !p ? 'první zápis' : cvik.normaOpak || (cvik.vybaveni === 'vlastní váha' && !p.kg) ? `${p.opak}×` : `${cvik.vybaveni === 'vlastní váha' ? '+' : ''}${cz(p.kg)} kg × ${p.opak}`;
      return `<li style="--b:${s.barva}" class="${x.rank?.id === s.id ? 'ty' : ''}">${k.odznak({ ...s, dilek: s.id === 'titan' ? '' : 'III' })}<span>${s.nazev}</span><b>${kolik}</b></li>`;
    }).join('')}</ul>${cvik.vybaveni === 'jednoručky' ? '<p class="tlumene">Váha je na jednu ruku.</p>' : ''}`;
}

/* ---------- Brankář ---------- */

const procenta = (x) => `${x.toLocaleString('cs-CZ', { maximumFractionDigits: 1 })} %`;
const uspesnost = (z) => (z.strely ? (100 * (z.strely - z.goly)) / z.strely : 100);
const zaJakDlouho = (den, dnes) => { const n = t.rozdilDnu(dnes, den); return n === 0 ? 'Dnes' : n === 1 ? 'Zítra' : `Za ${tvar(n, 'den', 'dny', 'dní')}`; };

function kartaZapasu(stav, dnes) {
  if (!t.jeBrankar(stav)) return '';
  const nezapsany = stav.zapasy.filter((z) => z.den < dnes && z.strely === null).sort((a, b) => b.den.localeCompare(a.den))[0];
  const z = nezapsany ?? t.dalsiZapas(stav, dnes);
  if (!z) return '';
  const souper = z.souper ? ` proti ${esc(z.souper)}` : '';
  if (nezapsany || z.den === dnes) return `<div class="zmena"><h3>${z.den === dnes ? `Dnes chytáš${souper}` : `Jak dopadl zápas${souper}?`}</h3><button class="tl" data-akce="zapas" data-id="${z.id}">Zapsat střely a góly</button></div>`;
  return `<div class="zmena"><h3>${zaJakDlouho(z.den, dnes)} zápas${souper}</h3><p class="tlumene">Den předtím nohy nezatížím, budeš se jen rozhýbávat.</p></div>`;
}
function kartaReakce(stav) {
  if (!t.jeBrankar(stav)) return '';
  const { ms } = r.rankyBrankare(stav).reakce;
  return `<div class="zmena reakce-karta"><div><h3>Reakční test</h3><p class="tlumene">${ms ? `Tvoje nejlepší: ${ms} ms` : '10 střel, asi půl minuty'}</p></div><button class="tl hlavni" data-akce="reakce">Chytat</button><span class="maly-micek">${k.MICEK}</span></div>`;
}

// Co je potřeba na další rank dovednosti.
function cilDovednosti(dov, skore) {
  if (dov === 'reakce') return `${r.reakceNaSkore(skore)} ms`;
  const c = r.cvikDovednosti(dov);
  const n = Math.max(1, Math.ceil(skore * c.normaOpak - 1e-9));
  return c.jednotka === 's' ? `${n} s` : `${n}× za ${c.cas} s`;
}
const vykonDovednosti = (dov, x) => (dov === 'reakce' ? `${x.ms} ms` : serieText({ kg: 0, opak: x.opak }, r.cvikDovednosti(dov)));
export const bodyRadaru = (ranky) => Object.entries(ranky).map(([dov, x]) => ({ nazev: DOVEDNOSTI[dov], skore: x.skore, rank: x.rank }));

export function brankar(stav, dnes) {
  const ranky = r.rankyBrankare(stav);
  const celkem = r.celkovyRank(ranky);
  const b = r.bilance(stav.zapasy);
  const pred = stav.zapasy.filter((z) => z.strely === null).sort((x, y) => x.den.localeCompare(y.den));
  const po = stav.zapasy.filter((z) => z.strely !== null).sort((x, y) => y.den.localeCompare(x.den));
  const datumZapasu = (z) => datum(t.naDatum(z.den), { weekday: 'short', day: 'numeric', month: 'numeric' });
  return `${zahlavi('Brankář')}<div class="vitrina">${k.brana()}<div class="v-brance">${k.odznak(celkem)}<b style="color:${celkem?.barva ?? 'var(--text)'}">${r.jmenoRanku(celkem)}</b></div><span class="letici">${k.MICEK}</span></div>
    <div class="obsah"><button class="tl hlavni velke" data-akce="reakce">Reakční test</button>
    <section><h2>Tvoje dovednosti</h2>${k.radar(bodyRadaru(ranky), celkem?.barva ?? '#5a6068', { stupne: r.STUPNE })}
      <div class="svaly">${Object.entries(ranky).map(([dov, x]) => `<button data-akce="dovednost" data-dov="${dov}" style="--b:${x.rank?.barva ?? '#5a6068'}">${k.odznak(x.rank)}<span class="co"><span class="jm"><b>${DOVEDNOSTI[dov]}</b><span>${r.jmenoRanku(x.rank)}</span></span>
        <span class="prouzek"><i style="width:${Math.round((x.rank?.postup ?? 0) * 100)}%"></i></span>
        <small>${!x.rank ? 'Zatím nezměřeno' : x.rank.dalsiOd ? `Máš ${vykonDovednosti(dov, x)}, na ${x.rank.dalsiNazev} ${cilDovednosti(dov, x.rank.dalsiOd)}` : 'Nejvyšší rank'}</small></span></button>`).join('')}</div>
      <button class="tl" data-akce="sdilet-brankar">Poslat brankářskou kartu</button></section>
    <section><h2>Zápasy</h2>${b.zapasu ? `<dl class="cisla"><div><dt>Úspěšnost</dt><dd>${b.uspesnost === null ? '–' : procenta(b.uspesnost)}</dd></div><div><dt>Čistá konta</dt><dd>${b.cista}</dd></div><div><dt>Zápasů</dt><dd>${b.zapasu}</dd></div></dl>` : '<p class="tlumene">Přidej zápas a plán se mu sám přizpůsobí. Po zápase zapíšeš střely a góly a uvidíš svou úspěšnost.</p>'}
      ${po.length > 1 ? k.cara([...po].reverse().slice(-20).map((z, i) => ({ x: i, y: Math.round(uspesnost(z) * 10) / 10 })), procenta) : ''}
      <button class="tl" data-akce="zapas">Přidat zápas</button>
      <div>${[...pred, ...po].map((z) => `<button class="radek zapas" data-akce="zapas" data-id="${z.id}"><span><b>${esc(z.souper) || 'Zápas'}</b><small>${datumZapasu(z)}${z.strely === null ? (z.den > dnes ? `, ${zaJakDlouho(z.den, dnes).toLowerCase()}` : ', zapiš výsledek') : `, ${tvar(z.strely, 'střela', 'střely', 'střel')}, ${tvar(z.goly, 'gól', 'góly', 'gólů')}`}</small></span>${z.strely === null ? '' : `<strong>${procenta(uspesnost(z))}</strong>`}</button>`).join('')}</div></section>
    <p class="tlumene">Hranice jsou přibližné a nastavené pro tuhle aplikaci. Reakční test měří i to, jak rychle trefíš prstem displej, takže se hodí hlavně na srovnání se sebou.</p></div>`;
}

export function oknoDovednosti(stav, dov) {
  const x = r.rankyBrankare(stav)[dov];
  const cvik = dov === 'reakce' ? null : r.cvikDovednosti(dov);
  const body = cvik ? d.historieCviku(stav, cvik.id).reverse().map((h) => ({ x: h.trenink.zacatek, y: d.nejVykon(h.serie) })) : stav.reakce.map((m) => ({ x: m.kdy, y: m.ms }));
  return `<div class="celkovy" style="padding:0">${k.odznak(x.rank)}<div><b style="color:${x.rank?.barva ?? 'var(--text)'}">${r.jmenoRanku(x.rank)}</b><span class="tlumene">${x.rank ? `Nejlepší ${vykonDovednosti(dov, x)}` : 'Zatím nezměřeno'}</span></div></div>
    <p>${cvik ? `${cvik.nazev}. ${cvik.popis}` : 'V brance se objeví míček a ty na něj co nejrychleji klepneš. Počítá se prostřední čas z 10 střel, gól je 1000 ms.'}</p>
    ${cvik ? `<button class="tl hlavni" data-akce="zmerit" data-id="${cvik.id}">Změřit teď</button>` : '<button class="tl hlavni" data-akce="reakce">Chytat</button>'}
    ${body.length > 1 ? `<section><h3>${cvik ? 'Vývoj' : 'Vývoj v ms (níž je líp)'}</h3>${k.cara(body.slice(-30), cz)}</section>` : ''}
    <ul class="stupne">${[...r.STUPNE].reverse().map((s) => `<li style="--b:${s.barva}" class="${x.rank?.id === s.id ? 'ty' : ''}">${k.odznak({ ...s, dilek: s.id === 'titan' ? '' : 'III' })}<span>${s.nazev}</span><b>${s.od ? cilDovednosti(dov, s.od) : 'první zápis'}</b></li>`).join('')}</ul>`;
}

export function oknoReakce(stav, m, nejlepsiPredtim) {
  const rank = r.rank(r.skoreReakce(m.ms));
  const rekord = nejlepsiPredtim && m.ms < nejlepsiPredtim;
  return `<ul class="povyseni"><li style="--b:${rank.barva};--p:0">${k.odznak(rank)}<div>${rekord ? 'Nový rekord' : 'Reakce'}<b>${r.jmenoRanku(rank)}</b><span class="tlumene">${nejlepsiPredtim ? `nejlepší předtím ${nejlepsiPredtim} ms` : 'první měření'}</span></div></li></ul>
    <dl class="cisla" style="grid-template-columns:1fr 1fr"><div><dt>Reakce</dt><dd>${m.ms} ms</dd></div><div><dt>Chyceno</dt><dd>${m.chyceno} z 10</dd></div></dl>
    <div class="rada"><button class="tl" data-akce="zavrit">Hotovo</button><button class="tl hlavni" data-akce="reakce">Znovu</button></div>`;
}

export function oknoZapasu(z, dnes) {
  return `<form id="form-zapas" data-id="${z?.id ?? ''}" style="display:grid;gap:16px">
    <label class="pole">Den<input type="date" id="z-den" required value="${z?.den ?? dnes}"></label>
    <label class="pole">Soupeř (nemusíš)<input id="z-souper" maxlength="40" value="${esc(z?.souper)}" autocomplete="off"></label>
    <div id="z-vysledek" ${(z?.den ?? dnes) > dnes ? 'hidden' : ''}><div class="pole" style="margin-bottom:8px">Po zápase</div><div style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><label class="pole">Střely na branku<input id="z-strely" inputmode="numeric" maxlength="3" value="${z?.strely ?? ''}" autocomplete="off"></label><label class="pole">Góly<input id="z-goly" inputmode="numeric" maxlength="3" value="${z?.goly ?? ''}" autocomplete="off"></label></div></div>
    <button class="tl hlavni velke">Uložit zápas</button></form>
    ${z ? `<button class="tl nebezpeci" data-akce="smazat-zapas" data-id="${z.id}">Smazat zápas</button>` : ''}`;
}

/* ---------- Deník ---------- */

export function historie(stav) {
  const treninky = d.serazene(stav);
  const tydny = d.serieTydnu(stav);
  const max = Math.max(1, ...tydny.map((x) => x.serie));
  const mesice = new Map();
  for (const tr of treninky) {
    const m = datum(tr.zacatek, { month: 'long', year: 'numeric' });
    mesice.set(m, [...(mesice.get(m) ?? []), tr]);
  }
  if (!treninky.length) return `${zahlavi('Deník')}<div class="obsah"><div class="karta"><h3>Zatím žádný trénink</h3><p class="tlumene">Až dokončíš první, uvidíš tu každou sérii a jak se zlepšuješ.</p></div><a class="tl" href="#cviky">Prohlédnout cviky</a></div>`;
  return `${zahlavi('Deník')}<div class="obsah">
    <section><h2>Série za týden</h2><div class="sloupce">${tydny.map((x, i) => `<div class="${i === 7 ? 'ted' : ''}"><b>${x.serie || ''}</b><i style="--v:${x.serie / max};animation-delay:${i * 45}ms"></i>${datum(x.od, { day: 'numeric', month: 'numeric' }).replace(/\s/g, '')}</div>`).join('')}</div></section>
    <a class="tl" href="#cviky">Pokrok u jednotlivých cviků</a>
    ${[...mesice].map(([m, seznam]) => `<section><h2>${m[0].toUpperCase() + m.slice(1)}</h2><div>${seznam.map((tr) => {
      const s = d.souhrn(tr);
      return `<button class="radek s-telem" data-akce="detail" data-id="${tr.id}"><span><b>${esc(nazevTreninku(stav, tr))}</b><small>${datum(tr.zacatek)}, ${pocetSerii(s.serie)}, ${delka(s.minut)}</small></span>${k.malaPostava(zarSvaly(t.svalyDne(tr.cviky, najdi(stav))))}</button>`;
    }).join('')}</div></section>`).join('')}</div>`;
}

export function vypisTreninku(stav, tr) {
  const s = d.souhrn(tr);
  return `<dl class="cisla"><div><dt>Série</dt><dd>${s.serie}</dd></div>${s.objem ? `<div><dt>Zvednuto</dt><dd>${s.objem >= 10000 ? `${cz(Math.round(s.objem / 100) / 10)} t` : `${cz(Math.round(s.objem))} kg`}</dd></div>` : `<div><dt>Cviků</dt><dd>${tr.cviky.length}</dd></div>`}<div><dt>Čas</dt><dd>${delka(s.minut)}</dd></div></dl>
    ${tr.cviky.map((c) => {
      const cvik = d.najdiCvik(stav, c.cvikId);
      return `<section style="gap:4px"><h3>${esc(cvik.nazev)}</h3><ol class="vypis">${c.serie.map((x, i) => `<li><span class="tlumene">${i + 1}. série</span><b>${serieText(x, cvik)}</b></li>`).join('')}</ol></section>`;
    }).join('')}`;
}

export const oknoDetail = (stav, tr) => `<p class="tlumene">${datum(tr.zacatek, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>${vypisTreninku(stav, tr)}
  <div class="rada"><button class="tl" data-akce="zopakovat" data-id="${tr.id}">Zopakovat</button><button class="tl" data-akce="opravit" data-id="${tr.id}">Opravit</button><button class="tl nebezpeci" data-akce="smazat-trenink" data-id="${tr.id}">Smazat</button></div>`;

// Po tréninku: povýšení, rekordy, souhrn a co se změnilo v plánu.
export function oknoPoTreninku(stav, tr, zmena, dnesKlic) {
  const povyseni = [...r.povyseniBrankare(stav, tr).map((p) => ({ ...p, nazev: DOVEDNOSTI[p.dovednost] })), ...r.povyseni(stav, tr).map((p) => ({ ...p, nazev: SVALY[p.sval] }))];
  const rekordy = d.rekordy(stav, tr);
  const svaly = zarSvaly(t.svalyDne(tr.cviky, najdi(stav)));
  return `${povyseni.length ? `<ul class="povyseni">${povyseni.map((p, i) => `<li style="--b:${p.po.barva};--p:${i}">${k.odznak(p.po)}<div>${p.nazev}<b>${r.jmenoRanku(p.po)}</b><span class="tlumene">${p.pred ? `předtím ${r.jmenoRanku(p.pred)}` : 'první rank'}</span></div></li>`).join('')}</ul>`
    : `<div class="dve">${k.postava('predek', svaly)}${k.postava('zada', svaly)}</div>`}
    ${rekordy.length ? `<section style="gap:4px"><h3>${rekordy.length === 1 ? 'Nový rekord' : 'Nové rekordy'}</h3><ul class="vypis">${rekordy.map((x) => { const c = d.najdiCvik(stav, x.cvikId); return `<li><span>${esc(c.nazev)}</span><b class="zar">${serieText(x.serie, c)}</b></li>`; }).join('')}</ul></section>` : ''}
    ${zmena?.polozky.length ? popisZmeny(stav, zmena, dnesKlic, false).replace('class="zmena"', 'class="zmena" style="background:var(--plocha2)"') : ''}
    ${vypisTreninku(stav, tr)}<button class="tl hlavni velke" data-akce="zavrit">Hotovo</button>`;
}

/* ---------- běžící trénink ---------- */

export function kotouce(cvik, kg) {
  const strana = cvik.vybaveni === 'osa' ? d.kotouceNaStranu(kg) : null;
  if (!strana?.length) return '';
  return `${k.cinka(strana, `Činka ${cz(kg)} kg`)}<span>Na stranu ${strana.map(cz).join(' + ')} kg, osa 20 kg</span>`;
}

// Co ukázat u série, která ještě nemá čísla: předchozí hotová série dneska, jinak návrh trenéra.
export function nabidka(stav, tr, ci, si) {
  const c = tr.cviky[ci];
  const s = c.serie[si];
  const pred = c.serie.slice(0, si).findLast((x) => x.hotovo);
  const n = pred ?? navrh(stav, c.cvikId, tr.zacatek, tr.zlehka);
  return { kg: s.kg ?? n.kg ?? null, opak: s.opak ?? n.opak ?? null };
}

const kruh = (nadpis, cas) => `<div class="kruh"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="45"/><circle class="bezi" id="pauza-kruh" cx="50" cy="50" r="45" pathLength="1" stroke-dashoffset="0"/></svg>
  <div><span class="tlumene" id="pauza-nadpis">${nadpis}</span><b id="pauza-cas" role="timer">${cas}</b></div></div>`;

export function trenink(stav, tr, ui, oprava) {
  const hotovych = tr.cviky.reduce((a, c) => a + c.serie.filter((s) => s.hotovo).length, 0);
  const vse = tr.cviky.length > 0 && tr.cviky.every((c) => c.serie.every((s) => s.hotovo));
  const lista = `<div style="display:grid;gap:4px"><div class="vrsek"><button class="ikona" data-akce="${oprava ? 'zrusit-opravu' : 'odejit'}" aria-label="${oprava ? 'Zrušit opravu' : 'Zpět'}">${IKONA.zpet}</button>
      <span class="tlumene" id="cas" style="font-weight:600">${oprava ? `Oprava, ${datum(tr.zacatek)}` : delka(d.souhrn(tr).minut)}</span>
      <button class="tl ${vse || oprava ? 'hlavni' : ''}" style="min-height:44px" data-akce="dokoncit" ${hotovych ? '' : 'disabled'}>${oprava ? 'Uložit' : 'Dokončit'}</button></div>
    <div class="dilky">${tr.cviky.map((c, i) => `<button data-akce="na-cvik" data-c="${i}" ${i === ui.ci ? 'aria-current="true"' : ''} aria-label="${i + 1}. ${esc(d.najdiCvik(stav, c.cvikId).nazev)}"><i style="--h:${c.serie.filter((s) => s.hotovo).length / (c.serie.length || 1)}"></i></button>`).join('')}</div></div>`;
  if (!tr.cviky.length) return `<div class="trenink">${lista}<div class="stred"><h1>Vyber první cvik</h1><p class="tlumene">Vlastní trénink se do ranků počítá stejně jako ten z plánu.</p></div><div class="dole"><button class="tl hlavni velke" data-akce="vybrat-cvik">Přidat cvik</button></div></div>`;

  const c = tr.cviky[ui.ci];
  const cvik = d.najdiCvik(stav, c.cvikId);
  const s = c.serie[ui.si];
  const h = nabidka(stav, tr, ui.ci, ui.si);
  const minule = d.historieCviku(stav, c.cvikId, tr.zacatek)[0]?.serie ?? [];
  const n = navrh(stav, c.cvikId, tr.zacatek, tr.zlehka);
  const [od, po] = stav.profil ? t.rozsah(cvik, stav.profil) : [8, 12];
  const vlastni = cvik.vybaveni === 'vlastní váha';

  if (ui.pauza && !oprava) {
    const dalsiC = tr.cviky[ui.ci];
    return `<div class="trenink">${lista}<div class="stred"><div class="pauza">${kruh('Pauza', minuty(Math.max(0, Math.ceil((ui.pauza.do - Date.now()) / 1000))))}
        <div class="rada"><button class="tl" data-akce="pauza-o" data-s="-15">−15 s</button><button class="tl" data-akce="pauza-o" data-s="15">+15 s</button></div></div>
      <div class="karta"><span class="tlumene">Další</span><h2>${esc(d.najdiCvik(stav, dalsiC.cvikId).nazev)}</h2><p>${ui.si + 1}. série ze ${dalsiC.serie.length}${h.opak ? `, ${serieText(h, cvik)}` : ''}</p></div></div>
      <div class="dole"><button class="tl hlavni velke" data-akce="pauza-konec">Pokračovat hned</button></div></div>`;
  }

  if (ui.prace && !oprava) {
    return `<div class="trenink">${lista}<div class="stred"><div class="pauza">${kruh('Připrav se', '5')}</div>
      <div class="karta"><h2>${esc(cvik.nazev)}</h2><p>${cvik.popis ?? ''}</p></div></div>
      <div class="dole"><button class="tl velke" data-akce="konec-casu">${cvik.jednotka === 's' ? 'Už nemůžu' : 'Zrušit'}</button></div></div>`;
  }
  const naCas = !oprava && !s.hotovo && (cvik.cas || cvik.jednotka === 's') && !ui.zmereno;

  const pole = (co, popis, rezim) => `<div class="hodnota" id="h-${co}"><button data-akce="krok-vahy" data-co="${co}" data-o="-1" aria-label="Ubrat">−</button>
    <label>${popis}<input id="v-${co}" data-pole="${co}" inputmode="${rezim}" autocomplete="off" enterkeyhint="done" maxlength="6" value="${doPole(h[co])}" placeholder="–"></label>
    <button data-akce="krok-vahy" data-co="${co}" data-o="1" aria-label="Přidat">+</button></div>`;
  return `<div class="trenink">${lista}<div class="stred">
      <div class="cvik-hlava"><div style="display:grid;gap:7px"><h1>${esc(cvik.nazev)}</h1>
        ${cvik.popis ? `<p>${cvik.popis}</p>` : ''}<p class="tlumene">Cíl ${od}–${po} ${cvik.jednotka === 's' ? 'sekund' : cvik.cas ? `za ${cvik.cas} sekund` : 'opakování'}${minule.length ? `. Minule ${minule.slice(0, 4).map((x) => serieText(x, cvik)).join(', ')}` : ''}</p>
        ${minule.length || vlastni || oprava || cvik.brankar ? (n.pridat && !vlastni ? '<p style="color:var(--hotovo);font-weight:700">Minule ti to šlo, dnes přidej.</p>' : '') : '<p>Děláš poprvé. Vezmi lehčí váhu, se kterou ti zbydou 2 až 3 opakování v zásobě.</p>'}</div>
        ${k.malaPostava({ ...Object.fromEntries((cvik.dalsi ?? []).filter((x) => x in SVALY).map((x) => [x, '#6e2a18'])), [cvik.sval]: k.ZAR })}</div>
      <div class="kotouce" id="kotouce">${kotouce(cvik, h.kg)}</div>
      <div class="panel">${cvik.brankar && vlastni ? '' : pole('kg', vlastni ? 'kg navíc' : cvik.vybaveni === 'jednoručky' ? 'kg na jednu ruku' : 'kg', 'decimal')}${pole('opak', cvik.jednotka === 's' ? 'sekund' : cvik.cas ? `kolikrát za ${cvik.cas} s` : 'opakování', 'numeric')}</div>
      <div class="serie">${c.serie.map((x, i) => `<button class="${x.hotovo ? 'hotovo' : ''}" data-akce="na-serii" data-s="${i}" ${i === ui.si ? 'aria-current="true"' : ''}><small>${i + 1}. série</small>${x.hotovo ? serieText(x, cvik) : '–'}</button>`).join('')}
        <button class="plus" data-akce="pridat-serii" aria-label="Přidat sérii">+</button></div></div>
    <div class="dole">${s.hotovo ? `<div class="rada"><button class="tl" data-akce="vratit-serii">Série neplatí</button><button class="tl hlavni" data-akce="dalsi">Dál</button></div>` : naCas ? `<button class="tl hlavni velke" data-akce="zacit-cas">Začít ${cvik.cas ?? h.opak ?? od} s</button><button class="tl holy" style="min-height:40px" data-akce="serie-hotova">Hotovo bez stopek</button>` : `<button class="tl hlavni velke" data-akce="serie-hotova">${ui.si + 1}. série hotová</button>`}
      <div class="akce"><button class="tl" data-akce="vymenit">Vyměnit</button><button class="tl" data-akce="preskocit">${oprava ? 'Odebrat' : 'Přeskočit'}</button><button class="tl" data-akce="vybrat-cvik">Přidat cvik</button></div>
      <a class="tl holy" style="min-height:44px" target="_blank" rel="noopener" href="https://www.youtube.com/results?search_query=${encodeURIComponent(cvik.brankar ? `florbal brankář ${cvik.nazev}` : `${cvik.nazev} technika`)}">Ukázka techniky na YouTube</a></div></div>`;
}

export function oknoVymeny(stav, tr, ci) {
  const cvik = d.najdiCvik(stav, tr.cviky[ci].cvikId);
  const seznam = cvik.sval in SVALY ? t.moznosti(stav.profil, cvik.sval, { krome: new Set(tr.cviky.map((c) => c.cvikId)), mista: t.bolavaMista(stav, t.denKlic()) }) : [];
  return `<p class="tlumene">Obsazený stroj nebo ti cvik nesedí? Tyhle cviky dělají stejný sval.</p>
    <div>${seznam.map((c) => `<button class="radek" data-akce="vymenit-za" data-id="${c.id}"><b>${esc(c.nazev)}</b><small>${c.vybaveni}</small></button>`).join('') || '<p>Žádnou náhradu nemám.</p>'}</div>
    <button class="tl" data-akce="vybrat-cvik">Vybrat ze všech cviků</button>`;
}

/* ---------- cviky ---------- */

export function seznamCviku(stav, dotaz, akce) {
  const nalezene = d.hledejCviky(stav, dotaz).filter((c) => !c.brankar || t.jeBrankar(stav));
  if (!nalezene.length) {
    return `<div class="karta"><h3>Nic jsem nenašel</h3><button class="tl" data-akce="novy-cvik" data-nazev="${esc(dotaz.trim())}" data-pak="${akce}">Přidat ${dotaz.trim() ? `„${esc(dotaz.trim())}“` : 'cvik'}</button></div>`;
  }
  return [...Object.keys(SVALY), 'jine'].map((p) => [p, nalezene.filter((c) => (c.sval in SVALY ? c.sval : 'jine') === p)]).filter(([, s]) => s.length)
    .map(([p, s]) => `<section style="gap:2px"><h2>${nazevSvalu(p)}</h2><div>${s.map((c) => `<button class="radek" data-akce="${akce}" data-id="${c.id}"><b>${esc(c.nazev)}</b><small>${c.vybaveni}${c.vlastni ? ', vlastní cvik' : c.brankar ? ', brankářský' : ''}</small></button>`).join('')}</div></section>`).join('');
}
const hledani = (stav, akce) => `<input class="hledat" id="hledat-${akce}" data-hledat="${akce}" type="search" placeholder="Hledat cvik, sval nebo vybavení" aria-label="Hledat cvik" autocomplete="off">
  <div style="display:grid;gap:28px" id="nalezene-${akce}">${seznamCviku(stav, '', akce)}</div>`;

export const cviky = (stav) => `${zahlavi('Cviky', '', '#historie')}<div class="obsah" style="gap:20px">${hledani(stav, 'cvik-detail')}<button class="tl" data-akce="novy-cvik" data-pak="cvik-detail">Přidat vlastní cvik</button></div>`;
export const oknoVyberCviku = (stav) => hledani(stav, 'pouzit-cvik');

export function oknoNovyCvik(nazev, pak) {
  return `<form id="form-cvik" data-pak="${esc(pak)}" style="display:grid;gap:16px"><label class="pole">Název<input id="cvik-nazev" required maxlength="60" value="${esc(nazev)}" autocomplete="off"></label>
    <label class="pole">Sval<select id="cvik-sval">${Object.entries(SVALY).map(([id, n]) => `<option value="${id}">${n}</option>`).join('')}<option value="jine">Ostatní</option></select></label>
    <label class="pole">Vybavení<select id="cvik-vybaveni">${VYBAVENI.map((x) => `<option>${x}</option>`).join('')}</select></label>
    <p class="tlumene">Vlastní cvik se zapisuje do deníku, ale do ranků se nepočítá, protože pro něj nemám normu.</p><button class="tl hlavni">Uložit cvik</button></form>`;
}

export function oknoCvik(stav, id) {
  const cvik = d.najdiCvik(stav, id);
  const vse = d.historieCviku(stav, id);
  const body = [...vse].reverse().slice(-30).map((h) => ({ x: h.trenink.zacatek, y: Math.round(d.nejVykon(h.serie) * 10) / 10 }));
  const nej = vse.flatMap((h) => h.serie).sort((a, b) => d.vykon(b) - d.vykon(a))[0];
  const vKg = vse.some((h) => h.serie.some((s) => s.kg > 0));
  return `<p class="tlumene">${nazevSvalu(cvik.sval)}, ${cvik.vybaveni}</p>${cvik.popis ? `<p>${cvik.popis}</p>` : ''}
    ${nej ? `<dl class="cisla" style="grid-template-columns:1fr 1fr"><div><dt>Rekord</dt><dd>${serieText(nej, cvik)}</dd></div><div><dt>Tréninků</dt><dd>${vse.length}</dd></div></dl>` : ''}
    ${body.length > 1 ? `<section><h3>${cvik.jednotka === 's' ? 'Nejdelší čas (s)' : vKg ? 'Odhad maxima (kg)' : 'Nejvíc opakování'}</h3>${k.cara(body, cz)}</section>` : ''}
    ${vse.length ? `<div>${vse.slice(0, 10).map((h) => `<div class="radek"><b>${datum(h.trenink.zacatek, { day: 'numeric', month: 'long', year: 'numeric' })}</b><small>${h.serie.map((s) => serieText(s, cvik)).join(', ')}</small></div>`).join('')}</div>` : '<p>Tenhle cvik tu ještě nemáš zapsaný.</p>'}
    ${stav.vlastniCviky.some((c) => c.id === id) ? `<button class="tl nebezpeci" data-akce="skryt-cvik" data-id="${id}">Smazat z nabídky</button>` : ''}`;
}

/* ---------- profil a data ---------- */

export function profil(stav) {
  const p = stav.profil;
  const nazev = (co) => VOLBY[co].find(([h]) => h === p[co])[1];
  const vahy = [...stav.vahy].sort((a, b) => a.kdy - b.kdy);
  return `${zahlavi(p.jmeno ? esc(p.jmeno) : 'Profil', '', '#trenink')}<div class="obsah">
    <section><h2>Tělesná váha</h2>${vahy.length > 1 ? k.cara(vahy.slice(-40).map((v) => ({ x: v.kdy, y: v.kg })), cz) : ''}
      <form id="form-vaha" class="rada"><input class="hledat" style="flex:1 1 120px" id="nova-vaha" inputmode="decimal" maxlength="6" aria-label="Tělesná váha v kg" placeholder="${doPole(p.vaha)} kg" autocomplete="off"><button class="tl">Zapsat</button></form></section>
    <section><h2>Můj plán</h2><ul class="vypis"><li><span class="tlumene">Dny</span><b>${p.dny.map((x) => DNY_KRATCE[x]).join(', ')}</b></li><li><span class="tlumene">Úroveň</span><b>${nazev('uroven')}</b></li><li><span class="tlumene">Cíl</span><b>${nazev('cil')}</b></li>${p.cil === 'brankar' ? `<li><span class="tlumene">Florbal</span><b>${p.florbal.map((x) => DNY_KRATCE[x]).join(', ') || 'nezadáno'}</b></li>` : ''}<li><span class="tlumene">Vybavení</span><b>${nazev('vybaveni')}</b></li></ul>
      <button class="tl" data-akce="nastaveni">Změnit</button></section>
    <section><h2>Pauza mezi sériemi</h2><div class="volby stitky">${[45, 60, 90, 120, 180].map((s) => `<button data-akce="delka-pauzy" data-s="${s}" aria-pressed="${p.pauza === s}">${minuty(s)}</button>`).join('')}</div>
      <p class="tlumene">Když je displej zhasnutý nebo jsi v jiné aplikaci, iPhone pípnutí nepustí. Aplikace proto displej během tréninku nechává svítit.</p></section>
    <section><h2>Záloha</h2><p class="tlumene">Všechno je jen v tomhle telefonu. Občas si ulož zálohu.</p><a class="tl" href="#data">Záloha a obnovení</a></section></div>`;
}

export function data(stav, veStrance) {
  return `${zahlavi('Záloha', '', stav.profil ? '#profil' : '#trenink')}<div class="obsah">
    <section><p>Když smažeš aplikaci nebo ztratíš telefon, tréninky zmizí s ním. Ulož si zálohu třeba do Souborů na iCloudu.</p>
      <div class="rada">${veStrance ? '' : '<button class="tl hlavni" data-akce="zaloha-soubor">Uložit zálohu</button>'}<button class="tl" data-akce="zaloha-kopie">Zkopírovat zálohu</button></div></section>
    <section><h2>Obnovení</h2><p class="tlumene">Záloha nahradí všechno, co tu máš teď.</p><label class="pole">Soubor se zálohou<input type="file" id="soubor" accept=".json,application/json,text/plain"></label>
      <form id="form-obnova" style="display:grid;gap:10px"><label class="pole">Nebo zkopírovaný text<input id="text-zalohy" autocomplete="off"></label><button class="tl">Obnovit z textu</button></form></section>
    <section><h2>Smazání</h2><button class="tl nebezpeci" data-akce="smazat-vse">Smazat všechna data</button></section></div>`;
}
