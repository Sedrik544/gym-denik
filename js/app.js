// Obrazovky a klikání.
//
// Princip je pořád stejný:
//   1. uživatel něco udělá  ->  2. změní se `stav`  ->  3. stav se uloží  ->  4. obrazovka se překreslí
//
// Tlačítka mají v HTML atribut data-akce="neco". Dole v objektu AKCE je pro každé „neco“ funkce.

import * as d from './data.js';
import { PARTIE, VYBAVENI } from './cviky.js';

const $ = (vyber) => document.querySelector(vyber);
const main = $('#obrazovka');
const okno = $('#okno');

/* ---------- kde aplikace běží ---------- */

const veStrance = window.self !== window.top; // náhled uvnitř jiné stránky neumí stahovat soubory
const jeIphone = /iPhone|iPad|iPod/.test(navigator.userAgent);
const zPlochy = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
let novaVerze = null; // stažená nová verze, která čeká na klepnutí

/* ---------- úložiště ---------- */

let stav = d.prazdnyStav();
let ukladani = true;
try {
  stav = d.nacti(localStorage);
} catch {
  ukladani = false; // třeba anonymní režim prohlížeče
}

function uloz() {
  try {
    d.uloz(localStorage, stav);
    ukladani = true;
  } catch {
    ukladani = false;
    hlaska('Data se nepodařilo uložit. Udělej si zálohu.');
  }
}

/* ---------- pomůcky pro text ---------- */

// Text od uživatele musí před vložením do HTML projít touhle funkcí.
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (z) => `&#${z.charCodeAt(0)};`);
const cz = (n) => n.toLocaleString('cs-CZ', { maximumFractionDigits: 2 });

// tvar(3, 'série', 'série', 'sérií') -> "3 série"
function tvar(n, jedna, dve, pet) {
  return `${cz(n)} ${n === 1 ? jedna : n >= 2 && n <= 4 ? dve : pet}`;
}
const pocetSerii = (n) => tvar(n, 'série', 'série', 'sérií');

function delka(minut) {
  return minut < 60 ? `${minut} min` : `${Math.floor(minut / 60)} h ${minut % 60} min`;
}
function datum(ms, tvarData = { weekday: 'short', day: 'numeric', month: 'numeric' }) {
  return new Date(ms).toLocaleDateString('cs-CZ', tvarData);
}
function serieText(s, cvik) {
  const opak = s.opak ?? 0;
  if (cvik.vybaveni === 'vlastní váha') return s.kg ? `+${cz(s.kg)} kg × ${opak}` : `${opak}×`;
  return `${cz(s.kg ?? 0)} kg × ${opak}`;
}
function nazevTreninku(t) {
  if (t.nazev) return t.nazev;
  const partie = [...new Set(t.cviky.map((c) => d.najdiCvik(stav, c.cvikId).partie))].slice(0, 3);
  return partie.length ? partie.join(', ') : 'Trénink';
}

const IKONA = {
  krizek: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19"/></svg>',
  fajfka: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12.5 10 18 20 6"/></svg>',
};

/* ---------- obrázek činky ---------- */

// Šířka a výška kotouče na obrázku a jeho barva.
const VZHLED = {
  25: [15, 92, 'var(--k25)'], 20: [13, 92, 'var(--k20)'], 15: [11, 80, 'var(--k15)'], 10: [10, 66, 'var(--k10)'],
  5: [8, 48, 'var(--k5)'], 2.5: [6, 36, 'var(--k-male)'], 1.25: [5, 28, 'var(--k-male)'],
};

// Nakreslí osu s kotouči. `strana` je seznam kotoučů od středu ven, třeba [20, 5].
function cinka(strana, popis) {
  const stred = 50;
  let x = 0;
  const kotouce = strana.map((k) => {
    const [s, v, barva] = VZHLED[k];
    const kus = `<g transform="translate(${x} ${stred - v / 2})">
      <rect class="kotouc" width="${s}" height="${v}" rx="2.5" fill="${barva}"/>
      <rect class="svetlo" x="1" y="1.5" width="2" height="${v - 3}" rx="1"/>
      <rect class="stin" y="${v * 0.62}" width="${s}" height="${v * 0.38}" rx="2.5"/></g>`;
    x += s + 1.5;
    return kus;
  }).join('');
  const rukav = Math.max(74, x + 14); // konec osy, kam se kotouče nasazují
  const grif = 96;                    // půlka střední části
  const pulka = `<rect class="osa" x="0" y="46" width="${rukav}" height="8" rx="1.5"/>
    <rect class="osa-svetlo" x="0" y="47" width="${rukav}" height="2"/>
    <rect class="osa" x="-6" y="41" width="6" height="18" rx="1.5"/>${kotouce}`;
  const sirka = 2 * (grif + rukav) + 8;
  return `<svg class="cinka" viewBox="${-sirka / 2} 0 ${sirka} 100" role="img" aria-label="${esc(popis)}">
    <rect class="osa" x="${-grif}" y="47.5" width="${2 * grif}" height="5"/>
    <rect class="osa-svetlo" x="${-grif}" y="48" width="${2 * grif}" height="1.5"/>
    <g transform="translate(${grif} 0)">${pulka}</g>
    <g transform="translate(${-grif} 0) scale(-1 1)">${pulka}</g></svg>`;
}

function kotouceHtml(cvik, kg) {
  const strana = cvik.vybaveni === 'osa' ? d.kotouceNaStranu(kg) : null;
  if (!strana?.length) return '';
  const text = strana.map(cz).join(' + ');
  return `${cinka(strana, `Činka ${cz(kg)} kg`)}<span>Na každou stranu ${text} kg (osa 20 kg)</span>`;
}

/* ---------- obrazovka: Trénink ---------- */

function kresliUvod() {
  const [posledni] = d.serazene(stav);
  const nej = d.nejtezsiSOsou(stav, posledni);
  const strana = nej ? d.kotouceNaStranu(nej.kg) : null;
  const dny = d.tyden(stav);
  const pocet = stav.treninky.filter((t) => t.zacatek >= d.pondeli().getTime()).length;

  return `<header class="hlavicka">
      <h1>Gym deník</h1>
      ${cinka(strana ?? [25, 20, 10, 5], strana ? `Činka ${cz(nej.kg)} kg` : 'Naložená činka')}
      ${strana ? `<p class="nej"><span>Nejtěžší série minule</span><b>${esc(nej.cvik.nazev)} ${serieText(nej, nej.cvik)}</b></p>` : ''}
      <button class="tl zlute" data-akce="zacit">Začít trénink</button>
    </header>
    <div class="obsah">
      ${novaVerze ? `<div class="instalace"><h2>Je tu nová verze</h2><p>Tréninky ti zůstanou.</p>
        <button class="tl" data-akce="aktualizovat">Aktualizovat</button></div>` : ''}
      ${jeIphone && !zPlochy && !veStrance ? navodInstalace() : ''}
      <section>
        <h2>Tento týden: ${tvar(pocet, 'trénink', 'tréninky', 'tréninků')}</h2>
        <ul class="tyden">${dny.map((x) => `<li class="${x.cvicil ? 'cvicil' : ''} ${x.dnes ? 'dnes' : ''}">
          ${x.nazev}<b aria-label="${x.den}. ${x.cvicil ? 'odcvičeno' : 'bez tréninku'}">${x.den}</b></li>`).join('')}</ul>
      </section>
      ${posledni ? `<section>
        <h2>Naposledy: ${esc(nazevTreninku(posledni))}</h2>
        <p class="tlumene">${datum(posledni.zacatek)}, ${pocetSerii(d.souhrn(posledni).serie)}, ${delka(d.souhrn(posledni).minut)}</p>
        <ul class="vypis">${posledni.cviky.map((c) => `<li><span>${esc(d.najdiCvik(stav, c.cvikId).nazev)}</span><b>${c.serie.length}×</b></li>`).join('')}</ul>
        <button class="tl" data-akce="zopakovat" data-id="${posledni.id}">Zopakovat tenhle trénink</button>
      </section>` : `<div class="prazdno"><h3>Jak na to</h3>
        <p>Začni trénink, přidej cvik, napiš váhu a opakování a sérii odškrtni. Příště ti aplikace ukáže, kolik jsi zvedl minule.</p></div>`}
      ${ukladani ? '' : '<p class="prazdno">Tenhle prohlížeč nedovolí ukládat data. Vypni anonymní režim, jinak se tréninky ztratí.</p>'}
    </div>`;
}

// Aplikace na ploše má na iPhonu vlastní úložiště, oddělené od Safari.
// Proto musí být instalace první krok, ještě před prvním zápisem.
function navodInstalace() {
  return `<div class="instalace"><h2>Nejdřív si mě přidej na plochu</h2>
    <p>Tréninky zapsané tady v prohlížeči se do aplikace na ploše nepřenesou.</p>
    <ol><li>Klepni na Sdílet (čtverec se šipkou nahoru). Když ho nevidíš, je pod třemi tečkami.</li>
      <li>Vyber „Přidat na plochu“.</li>
      <li>Potvrď „Přidat“ a otevírej Gym deník z plochy.</li></ol></div>`;
}

/* ---------- editor tréninku (běžící i starý) ---------- */

let upravovany = null; // kopie starého tréninku, když ho opravuješ
const editor = () => upravovany ?? stav.rozdelany;

function minuleProCvik(cvikId) {
  const t = editor();
  return d.historieCviku(stav, cvikId, t.zacatek)[0]?.serie ?? [];
}

// Váha, která se má ukázat na obrázku činky: první neodškrtnutá série, jinak poslední.
function vahaNaOse(cvikTreninku) {
  const { serie, cvikId } = cvikTreninku;
  let i = serie.findIndex((s) => !s.hotovo);
  if (i < 0) i = serie.length - 1;
  return i < 0 ? null : serie[i].kg ?? d.napoveda(serie, minuleProCvik(cvikId), i).kg;
}

function kresliEditor() {
  const t = editor();
  return `<div class="lista">
      <div><input id="nazev-treninku" value="${esc(t.nazev)}" maxlength="60" placeholder="Název tréninku" aria-label="Název tréninku" autocomplete="off" enterkeyhint="done">
        <span id="cas">${upravovany ? `Oprava: ${datum(t.zacatek)}` : delka(d.souhrn(t).minut)}</span></div>
      <button class="tl zlute" data-akce="${upravovany ? 'ulozit-opravu' : 'dokoncit'}">${upravovany ? 'Uložit' : 'Dokončit'}</button>
    </div>
    <div class="obsah">
      ${t.cviky.length ? '' : '<div class="prazdno"><h3>Zatím tu nic není</h3><p>Přidej první cvik.</p></div>'}
      ${t.cviky.map(kresliCvik).join('')}
      <div class="rada"><button class="tl hlavni" data-akce="vybrat-cvik">Přidat cvik</button></div>
      <button class="tl nenapadne nebezpeci" data-akce="${upravovany ? 'zrusit-opravu' : 'zahodit'}">${upravovany ? 'Zrušit úpravy' : 'Zahodit trénink'}</button>
    </div>`;
}

function kresliCvik(c, ci) {
  const cvik = d.najdiCvik(stav, c.cvikId);
  const minule = minuleProCvik(c.cvikId);
  const vlastniVaha = cvik.vybaveni === 'vlastní váha';
  return `<section class="cvik">
    <div class="cvik-hlava"><div><h2>${esc(cvik.nazev)}</h2>
      <p class="tlumene">${minule.length ? `Minule ${minule.map((s) => serieText(s, cvik)).join(', ')}` : 'Děláš poprvé'}</p></div>
      <button class="ikona" data-akce="odebrat-cvik" data-c="${ci}" aria-label="Odebrat cvik ${esc(cvik.nazev)}">${IKONA.krizek}</button></div>
    <div class="kotouce" id="kotouce-${ci}">${kotouceHtml(cvik, vahaNaOse(c))}</div>
    <ol class="serie">
      <li aria-hidden="true"><span></span><span class="popis">${vlastniVaha ? 'kg navíc' : 'kg'}</span><span class="popis">opakování</span><span class="popis">hotovo</span></li>
      ${c.serie.map((s, si) => {
        const n = d.napoveda(c.serie, minule, si);
        const pole = (co, popis, rezim) => `<input id="${co}-${ci}-${si}" data-pole="${co}" data-c="${ci}" data-s="${si}"
          inputmode="${rezim}" autocomplete="off" enterkeyhint="done" maxlength="7" aria-label="${popis}, série ${si + 1}"
          value="${s[co] === null ? '' : cz(s[co]).replace(/\s/g, '')}" placeholder="${n[co] === null ? (co === 'kg' && vlastniVaha ? '0' : '–') : cz(n[co]).replace(/\s/g, '')}">`;
        return `<li class="${s.hotovo ? 'hotovo' : ''}"><span class="poradi">${si + 1}</span>
          ${pole('kg', vlastniVaha ? 'Kilogramy navíc' : 'Kilogramy', 'decimal')}${pole('opak', 'Opakování', 'numeric')}
          <button class="odskrt" data-akce="odskrtnout" data-c="${ci}" data-s="${si}" aria-pressed="${s.hotovo}" aria-label="Série ${si + 1} hotová">${IKONA.fajfka}</button></li>`;
      }).join('')}
    </ol>
    <div class="rada"><button class="tl" data-akce="pridat-serii" data-c="${ci}">Přidat sérii</button>
      ${c.serie.length > 1 ? `<button class="tl nenapadne" data-akce="odebrat-serii" data-c="${ci}">Odebrat poslední</button>` : ''}</div>
  </section>`;
}

/* ---------- obrazovka: Historie ---------- */

function kresliHistorii() {
  const treninky = d.serazene(stav);
  const mesice = new Map();
  for (const t of treninky) {
    const m = datum(t.zacatek, { month: 'long', year: 'numeric' });
    mesice.set(m, [...(mesice.get(m) ?? []), t]);
  }
  return `<header class="hlavicka"><h1>Historie</h1>
      <p>${treninky.length ? `Celkem ${tvar(treninky.length, 'trénink', 'tréninky', 'tréninků')}` : 'Odcvičené tréninky najdeš tady.'}</p></header>
    <div class="obsah">
      ${treninky.length ? '' : '<div class="prazdno"><h3>Zatím žádný trénink</h3><p>Až dokončíš první, objeví se tu i s vahami.</p></div>'}
      ${[...mesice].map(([mesic, seznam]) => `<section><h2>${mesic}</h2><ul class="seznam">${seznam.map((t) => {
        const s = d.souhrn(t);
        return `<li><button class="radek" data-akce="detail" data-id="${t.id}">
          <span class="nahore"><b>${esc(nazevTreninku(t))}</b><span>${datum(t.zacatek)}</span></span>
          <span>${pocetSerii(s.serie)}, ${cz(Math.round(s.objem))} kg celkem, ${delka(s.minut)}</span></button></li>`;
      }).join('')}</ul></section>`).join('')}
    </div>`;
}

function oknoDetail(t) {
  const s = d.souhrn(t);
  otevri(nazevTreninku(t), `
    <p class="tlumene">${datum(t.zacatek, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
    <dl class="cisla"><div><dt>Série</dt><dd>${s.serie}</dd></div><div><dt>Zvednuto</dt><dd>${cz(Math.round(s.objem))} kg</dd></div><div><dt>Čas</dt><dd>${delka(s.minut)}</dd></div></dl>
    ${t.cviky.map((c) => {
      const cvik = d.najdiCvik(stav, c.cvikId);
      return `<section><h3>${esc(cvik.nazev)}</h3><ol class="vypis">${c.serie.map((x, i) => `<li><span class="tlumene">${i + 1}. série</span><b>${serieText(x, cvik)}</b></li>`).join('')}</ol></section>`;
    }).join('')}
    <div class="rada"><button class="tl hlavni" data-akce="zopakovat" data-id="${t.id}">Zopakovat</button>
      <button class="tl" data-akce="opravit" data-id="${t.id}">Opravit</button>
      <button class="tl nebezpeci" data-akce="smazat-trenink" data-id="${t.id}">Smazat</button></div>`);
}

/* ---------- obrazovka: Cviky ---------- */

function seznamCviku(dotaz, akce) {
  const nalezene = d.hledejCviky(stav, dotaz);
  if (!nalezene.length) {
    return `<div class="prazdno"><h3>Nic jsme nenašli</h3><p>Můžeš si přidat vlastní cvik.</p>
      <button class="tl" data-akce="novy-cvik" data-nazev="${esc(dotaz.trim())}" data-pak="${akce}">Přidat ${dotaz.trim() ? `„${esc(dotaz.trim())}“` : 'cvik'}</button></div>`;
  }
  return PARTIE.map((p) => [p, nalezene.filter((c) => c.partie === p)]).filter(([, s]) => s.length)
    .map(([p, s]) => `<section><h2>${p}</h2><ul class="seznam">${s.map((c) => `<li><button class="radek" data-akce="${akce}" data-id="${c.id}">
      <b>${esc(c.nazev)}</b><span>${c.vybaveni}${c.vlastni ? ', vlastní cvik' : ''}</span></button></li>`).join('')}</ul></section>`).join('');
}

function kresliCviky() {
  return `<header class="hlavicka"><h1>Cviky</h1>
      <input class="hledat" id="hledat-cviky" data-hledat="cvik-detail" type="search" placeholder="Hledat cvik, partii nebo vybavení" aria-label="Hledat cvik" autocomplete="off"></header>
    <div class="obsah"><button class="tl" data-akce="novy-cvik" data-pak="cvik-detail">Přidat vlastní cvik</button>
      <div class="obsah" style="padding:0" id="nalezene-cvik-detail">${seznamCviku('', 'cvik-detail')}</div></div>`;
}

function oknoVyberCviku() {
  otevri('Přidat cvik', `
    <input class="hledat" id="hledat-vyber" data-hledat="pouzit-cvik" type="search" placeholder="Hledat cvik, partii nebo vybavení" aria-label="Hledat cvik" autocomplete="off">
    <div class="obsah" style="padding:0" id="nalezene-pouzit-cvik">${seznamCviku('', 'pouzit-cvik')}</div>`, true);
}

function oknoNovyCvik(nazev, pak) {
  const volby = (seznam) => seznam.map((x) => `<option>${x}</option>`).join('');
  otevri('Vlastní cvik', `<form id="form-cvik" data-pak="${pak}" class="obsah" style="padding:0;gap:16px">
    <label class="pole">Název<input id="cvik-nazev" required maxlength="60" value="${esc(nazev)}" autocomplete="off"></label>
    <label class="pole">Partie<select id="cvik-partie">${volby(PARTIE)}</select></label>
    <label class="pole">Vybavení<select id="cvik-vybaveni">${volby(VYBAVENI)}</select></label>
    <button class="tl hlavni">Uložit cvik</button></form>`);
}

function oknoCvik(id) {
  const cvik = d.najdiCvik(stav, id);
  const historie = d.historieCviku(stav, id).slice(0, 10);
  const vlastni = stav.vlastniCviky.some((c) => c.id === id);
  otevri(cvik.nazev, `<p class="tlumene">${cvik.partie}, ${cvik.vybaveni}</p>
    ${historie.length ? `<ul class="seznam">${historie.map((h) => `<li class="radek" style="padding:10px 0"><b>${datum(h.trenink.zacatek, { day: 'numeric', month: 'long', year: 'numeric' })}</b>
      <br><span>${h.serie.map((s) => serieText(s, cvik)).join(', ')}</span></li>`).join('')}</ul>`
      : '<div class="prazdno"><p>Tenhle cvik jsi ještě nezapsal.</p></div>'}
    ${vlastni ? `<button class="tl nebezpeci" data-akce="skryt-cvik" data-id="${id}">Smazat z nabídky</button>` : ''}`);
}

/* ---------- obrazovka: Data ---------- */

function kresliData() {
  return `<header class="hlavicka"><h1>Data</h1><p>Všechno je uložené jen v tomhle telefonu.</p></header>
    <div class="obsah">
      <section><h2>Záloha</h2>
        <p>Když smažeš aplikaci nebo ztratíš telefon, tréninky zmizí s ním. Občas si proto ulož zálohu, třeba do Souborů na iCloudu.</p>
        <div class="rada">${veStrance ? '' : '<button class="tl hlavni" data-akce="zaloha-soubor">Uložit zálohu</button>'}
          <button class="tl" data-akce="zaloha-kopie">Zkopírovat zálohu</button></div></section>
      <section><h2>Obnovení</h2>
        <p>Vyber soubor se zálohou, nebo sem vlož zkopírovaný text. Záloha nahradí tréninky, které tu máš teď.</p>
        <label class="pole">Soubor se zálohou<input type="file" id="soubor" accept=".json,application/json,text/plain"></label>
        <form id="form-obnova" class="obsah" style="padding:0;gap:10px"><label class="pole">Text zálohy<input id="text-zalohy" autocomplete="off"></label>
          <button class="tl">Obnovit z textu</button></form></section>
      <section><h2>Smazání</h2>
        <button class="tl nebezpeci" data-akce="smazat-vse">Smazat všechna data</button></section>
    </div>`;
}

function obnovit(text) {
  let nova;
  try {
    nova = d.zkontroluj(JSON.parse(text));
  } catch (e) {
    return hlaska(e instanceof SyntaxError ? 'Tohle není záloha Gym deníku.' : e.message);
  }
  potvrd('Obnovit zálohu?', `V záloze: ${tvar(nova.treninky.length, 'trénink', 'tréninky', 'tréninků')}. V telefonu teď: ${stav.treninky.length}. Záloha je nahradí.`, 'Obnovit', () => {
    const puvodni = stav;
    stav = nova;
    upravovany = null;
    uloz();
    location.hash = '#historie';
    kresli();
    hlaska('Záloha je obnovená.', () => { stav = puvodni; });
  });
}

/* ---------- okno a hláška ---------- */

function otevri(nadpis, obsah, vysoke = false) {
  okno.innerHTML = `<div><div class="okno-hlava"><h2 id="okno-nadpis">${esc(nadpis)}</h2>
    <button class="ikona" data-akce="zavrit" aria-label="Zavřít">${IKONA.krizek}</button></div>${obsah}</div>`;
  okno.classList.toggle('vysoke', vysoke);
  if (!okno.open) okno.showModal();
  okno.scrollTop = 0;
}

let poPotvrzeni = null;
function potvrd(nadpis, text, tlacitko, funkce) {
  poPotvrzeni = funkce;
  otevri(nadpis, `<p>${esc(text)}</p><div class="rada"><button class="tl" data-akce="zavrit">Zpět</button>
    <button class="tl hlavni" data-akce="potvrdit">${esc(tlacitko)}</button></div>`);
}

let casovacHlasky;
let vratit = null;
function hlaska(text, zpet = null) {
  vratit = zpet;
  $('#hlaska').innerHTML = `<span>${esc(text)}</span>${zpet ? '<button data-akce="vratit">Vrátit</button>' : ''}`;
  $('#hlaska').classList.add('videt');
  clearTimeout(casovacHlasky);
  casovacHlasky = setTimeout(() => $('#hlaska').classList.remove('videt'), zpet ? 7000 : 3500);
}

/* ---------- co dělají tlačítka ---------- */

const zmena = () => { if (!upravovany) uloz(); kresli(); };

function zacniTrenink(trenink) {
  const spust = () => {
    stav.rozdelany = trenink;
    upravovany = null;
    uloz();
    okno.close();
    location.hash = '#trenink';
    kresli(true);
  };
  if (!stav.rozdelany) return spust();
  potvrd('Už ti běží trénink', 'Když začneš nový, ten rozdělaný se zahodí.', 'Začít nový', spust);
}

function uzavri() {
  const t = d.dokonci(editor());
  const oprava = Boolean(upravovany);
  stav.treninky = [...stav.treninky.filter((x) => x.id !== t.id), t];
  if (oprava) upravovany = null; else stav.rozdelany = null;
  uloz();
  okno.close();
  location.hash = oprava ? '#historie' : '#trenink';
  kresli(true);
  if (oprava) hlaska('Oprava je uložená.'); else oknoDetail(t);
}

function zkusUzavrit() {
  const serie = editor().cviky.flatMap((c) => c.serie);
  const hotove = serie.filter((s) => s.hotovo).length;
  const zbyva = serie.filter((s) => !s.hotovo && (s.kg !== null || s.opak !== null)).length;
  if (!hotove) return hlaska('Nejdřív odškrtni aspoň jednu sérii.');
  if (!zbyva) return uzavri();
  potvrd('Něco není odškrtnuté', `${pocetSerii(zbyva)} máš vyplněné, ale neodškrtnuté. Do historie se neuloží.`, 'Uložit bez nich', uzavri);
}

const AKCE = {
  zacit: () => zacniTrenink(d.novyTrenink()),
  zopakovat: ({ id }) => zacniTrenink(d.zopakuj(stav.treninky.find((t) => t.id === id))),
  dokoncit: zkusUzavrit,
  'ulozit-opravu': zkusUzavrit,
  zahodit: () => potvrd('Zahodit trénink?', 'Série z tohohle tréninku se neuloží.', 'Zahodit', () => {
    const puvodni = stav.rozdelany;
    stav.rozdelany = null;
    uloz();
    kresli(true);
    hlaska('Trénink je zahozený.', () => { stav.rozdelany = puvodni; });
  }),
  'zrusit-opravu': () => { upravovany = null; location.hash = '#historie'; kresli(true); },

  'vybrat-cvik': oknoVyberCviku,
  'pouzit-cvik': ({ id }) => {
    const minule = d.historieCviku(stav, id, editor().zacatek)[0]?.serie.length ?? 3;
    editor().cviky.push({ cvikId: id, serie: Array.from({ length: Math.min(minule, 10) }, d.prazdnaSerie) });
    okno.close();
    zmena();
    main.querySelector('.cvik:last-of-type')?.scrollIntoView({ block: 'center' });
  },
  'odebrat-cvik': ({ c }) => {
    const t = editor();
    const [pryc] = t.cviky.splice(c, 1);
    zmena();
    hlaska('Cvik je odebraný.', () => t.cviky.splice(c, 0, pryc));
  },
  'pridat-serii': ({ c }) => { editor().cviky[c].serie.push(d.prazdnaSerie()); zmena(); },
  'odebrat-serii': ({ c }) => {
    const { serie } = editor().cviky[c];
    const pryc = serie.pop();
    zmena();
    if (pryc.hotovo || pryc.kg !== null || pryc.opak !== null) hlaska('Série je odebraná.', () => serie.push(pryc));
  },
  odskrtnout: ({ c, s }) => {
    const cvik = editor().cviky[c];
    const serie = cvik.serie[s];
    if (serie.hotovo) { serie.hotovo = false; return zmena(); }
    // Prázdné políčko = platí šedé číslo z nápovědy.
    const n = d.napoveda(cvik.serie, minuleProCvik(cvik.cvikId), Number(s));
    const kg = serie.kg ?? n.kg ?? (d.najdiCvik(stav, cvik.cvikId).vybaveni === 'vlastní váha' ? 0 : null);
    const opak = serie.opak ?? n.opak;
    const chybi = kg === null ? 'kg' : !opak ? 'opak' : null;
    if (chybi) {
      const pole = $(`#${chybi}-${c}-${s}`);
      pole.classList.add('chyba');
      pole.focus();
      return hlaska(chybi === 'kg' ? 'Doplň váhu.' : 'Doplň počet opakování.');
    }
    Object.assign(serie, { kg, opak, hotovo: true });
    zmena();
  },

  detail: ({ id }) => oknoDetail(stav.treninky.find((t) => t.id === id)),
  opravit: ({ id }) => {
    upravovany = structuredClone(stav.treninky.find((t) => t.id === id));
    okno.close();
    kresli(true);
  },
  'smazat-trenink': ({ id }) => {
    const pryc = stav.treninky.find((t) => t.id === id);
    stav.treninky = stav.treninky.filter((t) => t.id !== id);
    uloz();
    okno.close();
    kresli();
    hlaska('Trénink je smazaný.', () => stav.treninky.push(pryc));
  },

  'cvik-detail': ({ id }) => oknoCvik(id),
  'novy-cvik': ({ nazev, pak }) => oknoNovyCvik(nazev ?? '', pak),
  'skryt-cvik': ({ id }) => {
    const cvik = stav.vlastniCviky.find((c) => c.id === id);
    cvik.skryty = true;
    uloz();
    okno.close();
    kresli();
    hlaska('Cvik už se nebude nabízet.', () => { cvik.skryty = false; });
  },

  'zaloha-soubor': async () => {
    const nyni = new Date();
    const den = [nyni.getFullYear(), nyni.getMonth() + 1, nyni.getDate()].map((x) => String(x).padStart(2, '0')).join('-');
    const soubor = new File([JSON.stringify(stav)], `gym-denik-${den}.json`, { type: 'application/json' });
    if (navigator.canShare?.({ files: [soubor] })) {
      try { await navigator.share({ files: [soubor] }); return; } catch (e) { if (e.name === 'AbortError') return; }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(soubor);
    a.download = soubor.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  },
  'zaloha-kopie': async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(stav));
      hlaska('Záloha je zkopírovaná. Vlož ji třeba do Poznámek.');
    } catch {
      hlaska('Kopírování se nepovedlo.');
    }
  },
  'smazat-vse': () => potvrd('Smazat všechna data?', `Zmizí ${tvar(stav.treninky.length, 'trénink', 'tréninky', 'tréninků')} i vlastní cviky.`, 'Smazat všechno', () => {
    const puvodni = stav;
    stav = d.prazdnyStav();
    upravovany = null;
    uloz();
    kresli();
    hlaska('Data jsou smazaná.', () => { stav = puvodni; });
  }),

  aktualizovat: () => novaVerze?.postMessage('aktualizovat'),
  zavrit: () => okno.close(),
  potvrdit: () => { const f = poPotvrzeni; okno.close(); f?.(); },
  vratit: () => {
    vratit?.();
    vratit = null;
    $('#hlaska').classList.remove('videt');
    uloz();
    kresli();
  },
};

/* ---------- události ---------- */

document.addEventListener('click', (e) => {
  if (e.target === okno) return okno.close(); // klepnutí mimo okno
  const tl = e.target.closest('[data-akce]');
  if (tl) AKCE[tl.dataset.akce]?.(tl.dataset);
});

document.addEventListener('input', (e) => {
  const el = e.target;
  if (el.dataset.hledat) {
    $(`#nalezene-${el.dataset.hledat}`).innerHTML = seznamCviku(el.value, el.dataset.hledat);
  } else if (el.id === 'nazev-treninku') {
    editor().nazev = el.value.trim();
    if (!upravovany) uloz();
  } else if (el.dataset.pole) {
    const { pole, c, s } = el.dataset;
    const cvik = editor().cviky[c];
    const hodnota = pole === 'kg' ? d.cislo(el.value) : d.celeCislo(el.value);
    cvik.serie[s][pole] = hodnota;
    el.classList.toggle('chyba', el.value.trim() !== '' && hodnota === null);
    // Odškrtnutá série bez čísla nedává smysl, tak se odškrtnutí zruší.
    if (cvik.serie[s].hotovo && !(pole === 'opak' ? hodnota : hodnota !== null)) {
      cvik.serie[s].hotovo = false;
      el.closest('li').classList.remove('hotovo');
      el.closest('li').querySelector('.odskrt').setAttribute('aria-pressed', 'false');
    }
    $(`#kotouce-${c}`).innerHTML = kotouceHtml(d.najdiCvik(stav, cvik.cvikId), vahaNaOse(cvik));
    if (!upravovany) uloz();
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.matches('.serie input, #nazev-treninku, .hledat')) e.target.blur();
});

document.addEventListener('submit', (e) => {
  e.preventDefault();
  if (e.target.id === 'form-obnova') return obnovit($('#text-zalohy').value);
  if (e.target.id !== 'form-cvik') return;
  const nazev = $('#cvik-nazev').value.trim();
  if (!nazev) return $('#cvik-nazev').focus();
  const cvik = { id: 'v-' + d.noveId(), nazev, partie: $('#cvik-partie').value, vybaveni: $('#cvik-vybaveni').value, skryty: false };
  stav.vlastniCviky.push(cvik);
  uloz();
  if (e.target.dataset.pak === 'pouzit-cvik') return AKCE['pouzit-cvik'](cvik);
  okno.close();
  kresli();
  hlaska('Cvik je přidaný.');
});

document.addEventListener('change', async (e) => {
  if (e.target.id !== 'soubor' || !e.target.files[0]) return;
  const text = await e.target.files[0].text();
  e.target.value = '';
  obnovit(text);
});

// Aplikace otevřená ve dvou oknech: převezmi novější data z toho druhého.
window.addEventListener('storage', (e) => {
  if (e.key !== d.KLIC) return;
  stav = d.nacti(localStorage);
  kresli();
});

/* ---------- vykreslení ---------- */

const OBRAZOVKY = {
  trenink: () => (stav.rozdelany ? kresliEditor() : kresliUvod()),
  historie: kresliHistorii,
  cviky: kresliCviky,
  data: kresliData,
};

function kresli(nahoru = false) {
  const jmeno = location.hash.slice(1) in OBRAZOVKY ? location.hash.slice(1) : 'trenink';
  main.innerHTML = upravovany ? kresliEditor() : OBRAZOVKY[jmeno]();
  for (const a of document.querySelectorAll('#menu a')) {
    if (a.hash === `#${upravovany ? 'historie' : jmeno}`) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  if (nahoru) window.scrollTo(0, 0);
}

let posledniHash = location.hash;
window.addEventListener('hashchange', () => {
  if (location.hash === posledniHash) return;
  posledniHash = location.hash;
  if (upravovany) {
    const rozdelana = upravovany;
    upravovany = null;
    hlaska('Oprava se neuložila.', () => { upravovany = rozdelana; });
  }
  kresli(true);
});

setInterval(() => {
  if (stav.rozdelany && !upravovany && $('#cas')) $('#cas').textContent = delka(d.souhrn(stav.rozdelany).minut);
}, 15000);

/* ---------- provoz bez internetu a nové verze ---------- */

// Na localhostu vypnuto, ať při úpravách vidíš hned změny.
if ('serviceWorker' in navigator && !veStrance && location.hostname !== 'localhost') {
  const melaVerzi = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (melaVerzi) location.reload(); });
  navigator.serviceWorker.register('sw.js').then((r) => {
    const ohlas = () => {
      if (!r.waiting || !navigator.serviceWorker.controller) return;
      novaVerze = r.waiting;
      if (!stav.rozdelany && !upravovany) kresli();
    };
    const sleduj = () => r.installing?.addEventListener('statechange', ohlas);
    ohlas();
    sleduj();
    r.addEventListener('updatefound', sleduj);
    // Podívat se po nové verzi hned a pak při každém návratu do aplikace.
    const zkontroluj = () => { if (!document.hidden) r.update().catch(() => {}); };
    zkontroluj();
    document.addEventListener('visibilitychange', zkontroluj);
  }).catch(() => {}); // bez service workeru aplikace funguje dál, jen potřebuje internet
}

// Poprosí prohlížeč, ať data nemaže, když dochází místo.
navigator.storage?.persist?.().catch(() => {});

kresli();
