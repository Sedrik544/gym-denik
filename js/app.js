// Klikání a ukládání.
//
// Princip je pořád stejný:
//   1. uživatel něco udělá  ->  2. změní se `stav`  ->  3. stav se uloží  ->  4. obrazovka se překreslí
//
// Tlačítka mají v HTML atribut data-akce="neco". Dole v objektu AKCE je pro každé „neco“ funkce.
// Jak obrazovky vypadají, je v obrazovky.js. Jak se skládá plán, je v trener.js.

import * as d from './data.js';
import * as t from './trener.js';
import * as r from './ranky.js';
import * as o from './obrazovky.js';
import { DEFINICE, postavaDoObrazku, radar } from './kresleni.js';
import { SVALY, DOVEDNOSTI } from './cviky.js';
import { spustReakci } from './reakce.js';

const $ = (vyber) => document.querySelector(vyber);
const main = $('#obrazovka');
const okno = $('#okno');
document.body.insertAdjacentHTML('beforeend', DEFINICE);

/* ---------- kde aplikace běží ---------- */

const veStrance = window.self !== window.top; // náhled uvnitř jiné stránky neumí stahovat soubory
const jeIphone = /iPhone|iPad|iPod/.test(navigator.userAgent);
const zPlochy = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;

/* ---------- stav ---------- */

let stav = d.prazdnyStav();
let uklada = true;
try {
  stav = d.nacti(localStorage);
} catch {
  uklada = false; // třeba anonymní režim prohlížeče
}

// Věci, které se neukládají: co je zrovna vidět a vybrané.
const ui = {
  strana: null, stranaRanku: 'predek', novaVerze: null,
  ci: 0, si: 0, pauza: null, // cvik a série v tréninku, běžící pauza { do, delka }
  prace: null, zmereno: false, // běžící série na čas { od, do }, a jestli už doběhla
  nastaveni: null, bolest: null, bezInstalace: false,
};
let upravovany = null; // kopie starého tréninku, když ho opravuješ
let den = t.denKlic();
const bezici = () => upravovany ?? stav.rozdelany;

function uloz() {
  try {
    d.uloz(localStorage, stav);
    uklada = true;
  } catch {
    uklada = false;
    hlaska('Data se nepodařilo uložit. Udělej si zálohu.');
  }
}

// Udělá změnu, kterou jde vrátit tlačítkem v hlášce.
function sVracenim(zmena, text) {
  const pred = structuredClone(stav);
  const vysledek = zmena();
  uloz();
  kresli(true);
  hlaska(text, () => { stav = pred; });
  return vysledek;
}

/* ---------- okno a hláška ---------- */

function otevri(nadpis, obsah, vysoke = false) {
  const y = okno.open ? okno.scrollTop : 0;
  const stejne = okno.open && $('#okno-nadpis')?.textContent === nadpis;
  okno.innerHTML = `<div><div class="okno-hlava"><h2 id="okno-nadpis">${o.esc(nadpis)}</h2><button class="ikona" data-akce="zavrit" aria-label="Zavřít">${o.IKONA.krizek}</button></div>${obsah}</div>`;
  okno.classList.toggle('vysoke', vysoke);
  if (!okno.open) okno.showModal();
  okno.scrollTop = stejne ? y : 0;
}

let poPotvrzeni = null;
function potvrd(nadpis, text, tlacitko, funkce) {
  poPotvrzeni = funkce;
  otevri(nadpis, `<p>${o.esc(text)}</p><div class="rada"><button class="tl" data-akce="zavrit">Zpět</button><button class="tl hlavni" data-akce="potvrdit">${o.esc(tlacitko)}</button></div>`);
}

let casovacHlasky;
let vratit = null;
function hlaska(text, zpet = null) {
  vratit = zpet;
  $('#hlaska').innerHTML = `<span>${o.esc(text)}</span>${zpet ? '<button data-akce="vratit">Vrátit</button>' : ''}`;
  $('#hlaska').classList.add('videt');
  clearTimeout(casovacHlasky);
  casovacHlasky = setTimeout(() => $('#hlaska').classList.remove('videt'), zpet ? 7000 : 3500);
}

/* ---------- trénink ---------- */

let trenink = false; // jestli je vidět obrazovka tréninku

function prvniNehotova(serie) {
  const i = serie.findIndex((s) => !s.hotovo);
  return i < 0 ? Math.max(0, serie.length - 1) : i;
}
function naCvik(ci) {
  ui.prace = null;
  ui.zmereno = false;
  ui.ci = Math.max(0, Math.min(ci, bezici().cviky.length - 1));
  ui.si = prvniNehotova(bezici().cviky[ui.ci]?.serie ?? []);
}
function naPrvniNehotovy() {
  const i = bezici().cviky.findIndex((c) => c.serie.some((s) => !s.hotovo));
  naCvik(i < 0 ? bezici().cviky.length - 1 : i);
}

function spust(novy) {
  const start = () => {
    stav.rozdelany = novy;
    upravovany = null;
    ui.pauza = null;
    trenink = true;
    naPrvniNehotovy();
    uloz();
    okno.close();
    $('#hlaska').classList.remove('videt');
    nechSvitit();
    kresli(true);
  };
  if (!stav.rozdelany) return start();
  potvrd('Už ti běží trénink', 'Když začneš nový, ten rozdělaný se zahodí.', 'Začít nový', start);
}

function uzavri() {
  const oprava = Boolean(upravovany);
  const tr = { ...d.dokonci(bezici()), vaha: bezici().vaha ?? stav.profil?.vaha ?? null };
  stav.treninky = [...stav.treninky.filter((x) => x.id !== tr.id), tr];
  let zmena = null;
  if (oprava) {
    upravovany = null;
  } else {
    stav.rozdelany = null;
    ui.pauza = null;
    if (tr.planDen) zmena = t.dokonciDen(stav, tr.planDen, tr);
  }
  trenink = false;
  uloz();
  okno.close();
  kresli(true);
  if (oprava) hlaska('Oprava je uložená.');
  else otevri('Dobrá práce', o.oknoPoTreninku(stav, tr, zmena, den), true);
}

// Přečte čísla z obrazovky, doplní nabídnutá a sérii označí jako hotovou.
function hotovaSerie() {
  const tr = bezici();
  const c = tr.cviky[ui.ci];
  const cvik = d.najdiCvik(stav, c.cvikId);
  const h = o.nabidka(stav, tr, ui.ci, ui.si);
  if (h.kg === null && cvik.vybaveni === 'vlastní váha') h.kg = 0;
  const chybi = h.kg === null ? 'kg' : !h.opak ? 'opak' : null;
  if (chybi) {
    $(`#h-${chybi}`).classList.add('chyba');
    $(`#v-${chybi}`).focus();
    return hlaska(chybi === 'kg' ? 'Doplň váhu.' : 'Doplň opakování.');
  }
  Object.assign(c.serie[ui.si], h, { hotovo: true });
  if (upravovany) {
    naCvik(ui.ci);
    return kresli();
  }
  const vse = tr.cviky.every((x) => x.serie.every((s) => s.hotovo));
  if (!vse) {
    posunDal();
    spustPauzu(stav.profil?.pauza ?? 90);
  }
  uloz();
  kresli(true);
  if (vse) hlaska('Všechno hotové. Můžeš dokončit trénink.');
}

function posunDal() {
  const { cviky } = bezici();
  if (cviky[ui.ci].serie.some((s) => !s.hotovo)) return naCvik(ui.ci);
  for (let i = 1; i <= cviky.length; i++) {
    const ci = (ui.ci + i) % cviky.length;
    if (cviky[ci].serie.some((s) => !s.hotovo)) return naCvik(ci);
  }
  naCvik(ui.ci);
}

/* ---------- pauza, zvuk a displej ---------- */

const KLIC_PAUZY = d.KLIC + '-pauza';
function ulozPauzu() {
  try {
    if (ui.pauza) localStorage.setItem(KLIC_PAUZY, JSON.stringify(ui.pauza)); else localStorage.removeItem(KLIC_PAUZY);
  } catch { /* bez uložení pauza jen nepřežije znovuotevření */ }
}
function spustPauzu(sekund) {
  ui.pauza = { do: Date.now() + sekund * 1000, delka: sekund };
  ulozPauzu();
  pripravZvuk();
}

let zvuk = null;
function pripravZvuk() { // iPhone pustí zvuk jen tehdy, když vznikl po klepnutí
  try {
    zvuk ??= new (window.AudioContext ?? window.webkitAudioContext)();
    zvuk.resume?.();
  } catch { zvuk = null; }
}
function pipni(kolikrat = 3) {
  if (!zvuk) return;
  [0, 0.18, 0.36].slice(0, kolikrat).forEach((za, i) => {
    const [ton, hlas] = [zvuk.createOscillator(), zvuk.createGain()];
    ton.frequency.value = i === 2 ? 1320 : 880;
    hlas.gain.setValueAtTime(0.25, zvuk.currentTime + za);
    hlas.gain.exponentialRampToValueAtTime(0.001, zvuk.currentTime + za + 0.15);
    ton.connect(hlas).connect(zvuk.destination);
    ton.start(zvuk.currentTime + za);
    ton.stop(zvuk.currentTime + za + 0.16);
  });
}

let zamek = null;
async function nechSvitit() {
  if (!trenink || upravovany || document.hidden || zamek) return;
  try {
    zamek = await navigator.wakeLock.request('screen');
    zamek.addEventListener('release', () => { zamek = null; });
  } catch { zamek = null; }
}

const PRIPRAVA = 5000; // než se dostaneš do kleku nebo do prkna
function tikPrace() {
  const ted = Date.now();
  const { od, do: konec } = ui.prace;
  if (ted >= konec) return konecPrace();
  const bezi = ted >= od;
  if (bezi && !ui.prace.pipl) { ui.prace.pipl = true; pipni(1); }
  $('#pauza-nadpis').textContent = bezi ? 'Jedeš' : 'Připrav se';
  $('#pauza-cas').textContent = String(Math.ceil(((bezi ? konec : od) - ted) / 1000));
  $('#pauza-kruh').setAttribute('stroke-dashoffset', String(bezi ? 1 - (konec - ted) / (konec - od) : 0));
}
function konecPrace() {
  const { od, do: konec } = ui.prace;
  const cvik = d.najdiCvik(stav, bezici().cviky[ui.ci].cvikId);
  const sekund = Math.floor((Math.min(Date.now(), konec) - od) / 1000);
  ui.prace = null;
  if (Date.now() >= konec) pipni();
  if (cvik.jednotka === 's' && sekund >= 1) { // výdrž se zapíše sama
    bezici().cviky[ui.ci].serie[ui.si].opak = sekund;
    return hotovaSerie();
  }
  ui.zmereno = Date.now() >= konec; // u počítání ještě zapíšeš, kolik toho bylo
  kresli(true);
  if (ui.zmereno) hlaska('Kolik jich bylo? Zapiš počet.');
}

setInterval(() => {
  if (!trenink || upravovany || !stav.rozdelany) return;
  const cas = $('#cas');
  if (cas && !ui.pauza) cas.textContent = `${d.souhrn(stav.rozdelany).minut} min`;
  if (ui.prace) return tikPrace();
  if (!ui.pauza) return;
  const zbyva = ui.pauza.do - Date.now();
  if (zbyva <= 0) {
    const vcas = zbyva > -3000;
    ui.pauza = null;
    ulozPauzu();
    if (vcas) pipni();
    kresli(true);
    if (vcas) main.firstElementChild?.classList.add('konec-pauzy');
    return;
  }
  if ($('#pauza-cas')) $('#pauza-cas').textContent = o.minuty(Math.ceil(zbyva / 1000));
  $('#pauza-kruh')?.setAttribute('stroke-dashoffset', String(1 - Math.min(1, zbyva / 1000 / ui.pauza.delka)));
}, 250);

/* ---------- kartička pro kamarády ---------- */

async function kresliKarticku() {
  const ranky = r.rankySvalu(stav);
  const celkem = r.celkovyRank(ranky);
  await document.fonts.ready;
  const platno = document.createElement('canvas');
  platno.width = 1080;
  platno.height = 1920;
  const c = platno.getContext('2d');
  c.fillStyle = '#000';
  c.fillRect(0, 0, 1080, 1920);
  const zar = c.createRadialGradient(540, 760, 0, 540, 760, 620);
  zar.addColorStop(0, `${celkem?.barva ?? '#555555'}55`);
  zar.addColorStop(1, '#00000000');
  c.fillStyle = zar;
  c.fillRect(0, 0, 1080, 1920);
  const barvy = o.barvyRanku(ranky);
  for (const [strana, x] of [['predek', 60], ['zada', 560]]) {
    const obrazek = new Image();
    obrazek.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(postavaDoObrazku(strana, barvy))}`;
    await obrazek.decode();
    c.drawImage(obrazek, x, 330, 460, 1043);
  }
  const pis = (text, x, y, velikost, barva, zarovnani = 'left', max = 940) => {
    c.font = `800 ${velikost}px Archivo, system-ui, sans-serif`;
    c.fillStyle = barva;
    c.textAlign = zarovnani;
    c.fillText(text, x, y, max);
  };
  pis(stav.profil.jmeno || 'Můj rank', 70, 150, 54, '#9aa1aa');
  pis(r.jmenoRanku(celkem), 66, 270, 128, celkem?.barva ?? '#f5f6f7');
  Object.entries(ranky).forEach(([sval, x], i) => {
    const [sx, sy] = [70 + (i % 2) * 500, 1460 + Math.floor(i / 2) * 68];
    pis(SVALY[sval], sx, sy, 36, '#f5f6f7', 'left', 220);
    pis(r.jmenoRanku(x.rank), sx + 440, sy, 36, x.rank?.barva ?? '#5a6068', 'right', 210);
  });
  pis('Gym deník', 1010, 1880, 34, '#5a6068', 'right');
  return new Promise((ok) => platno.toBlob(ok, 'image/png'));
}

// Brankářská karta: pětiúhelník dovedností, rank a úspěšnost zákroků.
async function kresliBrankare() {
  const ranky = r.rankyBrankare(stav);
  const celkem = r.celkovyRank(ranky);
  const barva = celkem?.barva ?? '#5a6068';
  const b = r.bilance(stav.zapasy);
  await document.fonts.ready;
  const platno = document.createElement('canvas');
  platno.width = 1080;
  platno.height = 1920;
  const c = platno.getContext('2d');
  c.fillStyle = '#000';
  c.fillRect(0, 0, 1080, 1920);
  const zar = c.createRadialGradient(540, 820, 0, 540, 820, 700);
  zar.addColorStop(0, `${barva}4d`);
  zar.addColorStop(1, '#00000000');
  c.fillStyle = zar;
  c.fillRect(0, 0, 1080, 1920);
  const pis = (text, x, y, velikost, styl, zarovnani = 'left', max = 940) => {
    c.font = `800 ${velikost}px Archivo, system-ui, sans-serif`;
    c.fillStyle = styl;
    c.textAlign = zarovnani;
    c.fillText(text, x, y, max);
  };
  pis(`${stav.profil.jmeno ? `${stav.profil.jmeno}, ` : ''}florbalový brankář`, 70, 150, 48, '#9aa1aa');
  pis(r.jmenoRanku(celkem), 66, 270, 128, celkem?.barva ?? '#f5f6f7');
  const obrazek = new Image();
  obrazek.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(radar(o.bodyRadaru(ranky), barva, { stupne: r.STUPNE, popisky: false }))}`;
  await obrazek.decode();
  c.drawImage(obrazek, 130, 370, 820, 820);
  Object.entries(ranky).forEach(([dov, x], i) => {
    pis(DOVEDNOSTI[dov], 70, 1300 + i * 82, 46, '#f5f6f7');
    pis(r.jmenoRanku(x.rank), 1010, 1300 + i * 82, 46, x.rank?.barva ?? '#5a6068', 'right');
  });
  if (b.uspesnost !== null) pis(`Chyceno ${b.uspesnost.toLocaleString('cs-CZ', { maximumFractionDigits: 1 })} % střel, čistá konta: ${b.cista}`, 70, 1770, 40, '#f5f6f7');
  pis('Gym deník', 1010, 1880, 34, '#5a6068', 'right');
  return new Promise((ok) => platno.toBlob(ok, 'image/png'));
}

async function posliSoubor(soubor) {
  if (navigator.canShare?.({ files: [soubor] })) {
    try { return await navigator.share({ files: [soubor] }); } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(soubor);
  a.download = soubor.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

/* ---------- co dělají tlačítka ---------- */

const CISELNE = new Set(['uroven']);
const ukazBolest = () => otevri('Co tě bolí?', o.oknoBolest(ui.bolest), true);

function obnovit(text) {
  let nova;
  try {
    nova = d.zkontroluj(JSON.parse(text));
  } catch (e) {
    return hlaska(e instanceof SyntaxError ? 'Tohle není záloha Gym deníku.' : e.message);
  }
  potvrd('Obnovit zálohu?', `V záloze: ${o.tvar(nova.treninky.length, 'trénink', 'tréninky', 'tréninků')}. V telefonu teď: ${stav.treninky.length}. Záloha je nahradí.`, 'Obnovit', () => {
    sVracenim(() => { stav = nova; ui.nastaveni = null; t.srovnej(stav, den); }, 'Záloha je obnovená.');
    location.hash = '#historie';
  });
}

const AKCE = {
  /* první spuštění a nastavení */
  'bez-instalace': () => { ui.bezInstalace = true; kresli(true); },
  nastaveni: () => { ui.nastaveni = { krok: 1, data: { ...stav.profil } }; kresli(true); },
  den: ({ den: x, co }) => {
    const { data } = ui.nastaveni;
    const i = Number(x);
    if (co === 'dny' && !data.dny.includes(i) && data.dny.length >= 6) return hlaska('Jeden den nech na odpočinek.');
    data[co] = data[co].includes(i) ? data[co].filter((y) => y !== i) : [...data[co], i].sort();
    kresli();
  },
  volba: ({ co, h }) => { ui.nastaveni.data[co] = CISELNE.has(co) ? Number(h) : h; kresli(); },
  krok: ({ o: kam }) => {
    const n = ui.nastaveni;
    if (Number(kam) > 0 && n.krok === o.kroky(n.data).length - 1) {
      const profil = d.opravProfil(n.data);
      if (!profil) { $('#n-vaha').focus(); return hlaska('Napiš svou váhu v kilogramech.'); }
      const nova = profil.vaha !== stav.profil?.vaha;
      stav.profil = profil;
      if (nova) stav.vahy.push({ kdy: Date.now(), kg: profil.vaha });
      t.srovnej(stav, den);
      t.prestav(stav, den);
      ui.nastaveni = null;
      uloz();
      location.hash = '#trenink';
      return kresli(true);
    }
    n.krok += Number(kam);
    if (n.krok < 1 && stav.profil) ui.nastaveni = null;
    kresli(true);
  },
  'delka-pauzy': ({ s }) => { stav.profil.pauza = Number(s); uloz(); kresli(); },

  /* dnešek a plán */
  zacit: () => spust(d.treninkZPlanu(stav, den)),
  'vlastni-trenink': () => spust(d.novyTrenink()),
  pokracovat: () => { trenink = true; naPrvniNehotovy(); nechSvitit(); kresli(true); },
  otocit: ({ strana }) => { ui.strana = strana; kresli(); },
  nemuzu: ({ den: x }) => { okno.close(); sVracenim(() => t.vynechejDen(stav, x ?? den), 'Plán je přeskládaný.'); },
  'cvicit-dnes': () => sVracenim(() => t.cvicitDnes(stav, den), 'Další trénink máš už dnes.'),
  'den-detail': ({ den: x }) => otevri(...o.oknoDne(stav, x, den), true),
  'skryt-zmenu': () => { for (const z of stav.plan.zmeny) z.skryta = true; uloz(); kresli(); },
  bolest: () => { ui.bolest = { mista: new Set(), dnu: 1 }; ukazBolest(); },
  'boli-misto': ({ sval }) => { if (!ui.bolest.mista.delete(sval)) ui.bolest.mista.add(sval); ukazBolest(); },
  'boli-dnu': ({ dnu }) => { ui.bolest.dnu = Number(dnu); ukazBolest(); },
  'boli-uloz': () => { okno.close(); ui.strana = null; sVracenim(() => t.nahlasBolest(stav, ui.bolest.mista, ui.bolest.dnu, den), 'Plán je upravený.'); },
  neboli: () => sVracenim(() => t.uzNeboli(stav, den), 'Super, zase počítám se vším.'),

  /* brankář */
  'zapnout-brankare': () => {
    const data = { ...stav.profil, cil: 'brankar' };
    ui.nastaveni = { krok: o.kroky(data).indexOf('florbal'), data };
    kresli(true);
  },
  'skryt-tip': () => { stav.bezTipu = true; uloz(); kresli(); hlaska('Zapneš ho kdykoli v profilu, stačí změnit cíl.'); },
  reakce: () => {
    okno.close();
    spustReakci((vysledek) => {
      const predtim = r.rankyBrankare(stav).reakce.ms;
      stav.reakce = [...stav.reakce, vysledek].slice(-300);
      uloz();
      kresli();
      otevri('Dochytáno', o.oknoReakce(stav, vysledek, predtim));
    });
  },
  dovednost: ({ dov }) => otevri(DOVEDNOSTI[dov], o.oknoDovednosti(stav, dov), true),
  zmerit: ({ id }) => spust({ ...d.novyTrenink(), cviky: [{ cvikId: id, serie: [d.prazdnaSerie()] }] }),
  zapas: ({ id }) => otevri(id ? 'Zápas' : 'Nový zápas', o.oknoZapasu(stav.zapasy.find((z) => z.id === id), den)),
  'smazat-zapas': ({ id }) => { okno.close(); sVracenim(() => t.zrusZapas(stav, id, den), 'Zápas je smazaný.'); },
  'sdilet-brankar': async () => {
    try { await posliSoubor(new File([await kresliBrankare()], 'brankar.png', { type: 'image/png' })); } catch { hlaska('Kartu se nepovedlo vytvořit.'); }
  },

  /* trénink */
  'zacit-cas': () => {
    const c = bezici().cviky[ui.ci];
    const cvik = d.najdiCvik(stav, c.cvikId);
    const sekund = cvik.cas ?? o.nabidka(stav, bezici(), ui.ci, ui.si).opak ?? 30;
    pripravZvuk();
    ui.prace = { od: Date.now() + PRIPRAVA, do: Date.now() + PRIPRAVA + sekund * 1000 };
    kresli(true);
  },
  'konec-casu': konecPrace,
  odejit: () => { trenink = false; kresli(true); },
  'na-cvik': ({ c }) => { ui.pauza = null; ulozPauzu(); naCvik(Number(c)); kresli(true); },
  'na-serii': ({ s }) => { ui.si = Number(s); ui.zmereno = false; kresli(); },
  'serie-hotova': hotovaSerie,
  'vratit-serii': () => { bezici().cviky[ui.ci].serie[ui.si].hotovo = false; if (!upravovany) uloz(); kresli(); },
  dalsi: () => { posunDal(); kresli(true); },
  'pridat-serii': () => { const { serie } = bezici().cviky[ui.ci]; serie.push(d.prazdnaSerie()); ui.si = prvniNehotova(serie); if (!upravovany) uloz(); kresli(); },
  'krok-vahy': ({ co, o: smer }) => {
    const tr = bezici();
    const cvik = d.najdiCvik(stav, tr.cviky[ui.ci].cvikId);
    const h = o.nabidka(stav, tr, ui.ci, ui.si);
    const krok = co === 'opak' ? (cvik.jednotka === 's' ? 5 : 1) : cvik.vybaveni === 'jednoručky' ? 1 : 2.5;
    const zaklad = h[co] ?? (co === 'opak' ? 7 : cvik.vybaveni === 'osa' ? 17.5 : 0);
    zapis(co, Math.min(1000, Math.max(co === 'opak' ? 1 : 0, zaklad + Number(smer) * krok)), true);
  },
  'pauza-o': ({ s }) => { ui.pauza.do += Number(s) * 1000; ui.pauza.delka = Math.max(ui.pauza.delka, (ui.pauza.do - Date.now()) / 1000); ulozPauzu(); },
  'pauza-konec': () => { ui.pauza = null; ulozPauzu(); kresli(true); },
  vymenit: () => otevri('Vyměnit cvik', o.oknoVymeny(stav, bezici(), ui.ci), true),
  'vymenit-za': ({ id }) => {
    const c = bezici().cviky[ui.ci];
    // `misto` říká, který cvik z plánu to nahradilo, aby se nebral jako přeskočený.
    bezici().cviky[ui.ci] = { cvikId: id, misto: c.misto ?? c.cvikId, serie: c.serie.map(d.prazdnaSerie) };
    naCvik(ui.ci);
    okno.close();
    if (!upravovany) uloz();
    kresli(true);
  },
  preskocit: () => {
    const tr = bezici();
    const c = tr.cviky[ui.ci];
    if (!upravovany && c.serie.some((s) => s.hotovo)) { // hotové série zůstanou, zahodí se jen zbytek
      c.serie = c.serie.filter((s) => s.hotovo);
      posunDal();
      uloz();
      return kresli(true);
    }
    if (tr.cviky.length === 1) return hlaska(upravovany ? 'Poslední cvik odebrat nejde. Smaž celý trénink v deníku.' : 'To je poslední cvik.');
    const plan = structuredClone(stav.plan);
    const kde = ui.ci;
    tr.cviky.splice(kde, 1);
    const zmena = !upravovany && tr.planDen ? t.preskocCvik(stav, tr.planDen, c.misto ?? c.cvikId) : null;
    naPrvniNehotovy();
    if (!upravovany) uloz();
    kresli(true);
    hlaska(zmena ? o.kamPresunuto(stav, zmena, den) : 'Cvik je pryč.', () => { stav.plan = plan; tr.cviky.splice(kde, 0, c); naCvik(kde); });
  },
  'vybrat-cvik': () => otevri('Přidat cvik', o.oknoVyberCviku(stav), true),
  'pouzit-cvik': ({ id }) => {
    const tr = bezici();
    const uz = tr.cviky.findIndex((c) => c.cvikId === id);
    if (uz < 0) tr.cviky.push({ cvikId: id, serie: Array.from({ length: 3 }, d.prazdnaSerie) });
    ui.pauza = null;
    naCvik(uz < 0 ? tr.cviky.length - 1 : uz);
    okno.close();
    if (!upravovany) uloz();
    kresli(true);
  },
  dokoncit: () => {
    const zbyva = bezici().cviky.flatMap((c) => c.serie).filter((s) => !s.hotovo).length;
    if (!zbyva || upravovany) return uzavri();
    potvrd('Dokončit teď?', `Zbývá ${o.tvar(zbyva, 'série', 'série', 'sérií')}. ${bezici().planDen ? 'Cviky bez jediné série přesunu na další dny.' : 'Do deníku se uloží jen hotové.'}`, 'Dokončit', uzavri);
  },
  zahodit: () => potvrd('Zahodit trénink?', 'Série z tohohle tréninku se neuloží.', 'Zahodit', () => {
    ui.pauza = null;
    ulozPauzu();
    sVracenim(() => { stav.rozdelany = null; }, 'Trénink je zahozený.');
  }),

  /* ranky */
  'strana-ranku': ({ strana }) => { ui.stranaRanku = strana; kresli(); },
  'rank-detail': ({ sval }) => otevri(SVALY[sval], o.oknoRanku(stav, sval), true),
  sdilet: async () => {
    try { await posliSoubor(new File([await kresliKarticku()], 'muj-rank.png', { type: 'image/png' })); } catch { hlaska('Kartičku se nepovedlo vytvořit.'); }
  },

  /* deník a cviky */
  detail: ({ id }) => { const tr = stav.treninky.find((x) => x.id === id); otevri(o.nazevTreninku(stav, tr), o.oknoDetail(stav, tr), true); },
  zopakovat: ({ id }) => spust(d.zopakuj(stav.treninky.find((x) => x.id === id))),
  opravit: ({ id }) => { upravovany = structuredClone(stav.treninky.find((x) => x.id === id)); trenink = true; ui.ci = 0; ui.si = 0; okno.close(); kresli(true); },
  'zrusit-opravu': () => { upravovany = null; trenink = false; kresli(true); },
  'smazat-trenink': ({ id }) => { okno.close(); sVracenim(() => { stav.treninky = stav.treninky.filter((x) => x.id !== id); }, 'Trénink je smazaný.'); },
  'cvik-detail': ({ id }) => otevri(d.najdiCvik(stav, id).nazev, o.oknoCvik(stav, id), true),
  'novy-cvik': ({ nazev, pak }) => otevri('Vlastní cvik', o.oknoNovyCvik(nazev ?? '', pak)),
  'skryt-cvik': ({ id }) => { okno.close(); sVracenim(() => { stav.vlastniCviky.find((c) => c.id === id).skryty = true; }, 'Cvik už se nebude nabízet.'); },

  /* data */
  'zaloha-soubor': () => posliSoubor(new File([JSON.stringify(stav)], `gym-denik-${t.denKlic()}.json`, { type: 'application/json' })),
  'zaloha-kopie': async () => {
    try { await navigator.clipboard.writeText(JSON.stringify(stav)); hlaska('Záloha je zkopírovaná. Vlož ji třeba do Poznámek.'); } catch { hlaska('Kopírování se nepovedlo.'); }
  },
  'smazat-vse': () => potvrd('Smazat všechna data?', `Zmizí ${o.tvar(stav.treninky.length, 'trénink', 'tréninky', 'tréninků')}, plán i ranky.`, 'Smazat všechno', () => { location.hash = '#trenink'; sVracenim(() => { stav = d.prazdnyStav(); }, 'Data jsou smazaná.'); }),

  aktualizovat: () => ui.novaVerze?.postMessage('aktualizovat'),
  zavrit: () => okno.close(),
  potvrdit: () => { const f = poPotvrzeni; okno.close(); f?.(); },
  vratit: () => { vratit?.(); vratit = null; $('#hlaska').classList.remove('videt'); if (!upravovany) uloz(); kresli(); },
};

/* ---------- události ---------- */

// Zapíše číslo do vybrané série a překreslí jen činku, ať se neztratí klávesnice.
function zapis(co, hodnota, doPolicka = false) {
  const c = bezici().cviky[ui.ci];
  c.serie[ui.si][co] = hodnota;
  if (doPolicka) $(`#v-${co}`).value = hodnota === null ? '' : o.cz(hodnota).replace(/\s/g, '');
  $(`#h-${co}`).classList.remove('chyba');
  if (c.serie[ui.si].hotovo && (hodnota === null || (co === 'opak' && !hodnota))) c.serie[ui.si].hotovo = false;
  $('#kotouce').innerHTML = o.kotouce(d.najdiCvik(stav, c.cvikId), o.nabidka(stav, bezici(), ui.ci, ui.si).kg);
  if (!upravovany) uloz();
}

document.addEventListener('click', (e) => {
  if (e.target === okno) return okno.close(); // klepnutí mimo okno
  const tl = e.target.closest('[data-akce]');
  if (tl && !tl.disabled) AKCE[tl.dataset.akce]?.({ ...tl.dataset });
});

document.addEventListener('focusin', (e) => { if (e.target.dataset?.pole) setTimeout(() => e.target.select?.(), 0); });

document.addEventListener('input', (e) => {
  const el = e.target;
  if (el.dataset.hledat) {
    document.getElementById(`nalezene-${el.dataset.hledat}`).innerHTML = o.seznamCviku(stav, el.value, el.dataset.hledat);
  } else if (el.dataset.pole) {
    const hodnota = el.dataset.pole === 'kg' ? d.cislo(el.value) : d.celeCislo(el.value);
    zapis(el.dataset.pole, hodnota);
    $(`#h-${el.dataset.pole}`).classList.toggle('chyba', el.value.trim() !== '' && hodnota === null);
  } else if (el.id === 'n-vaha') {
    ui.nastaveni.data.vaha = d.cislo(el.value, 300);
  } else if (el.id === 'n-jmeno') {
    ui.nastaveni.data.jmeno = el.value;
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.matches('[data-pole], .hledat[type=search]')) e.target.blur();
});

function ulozZapas(id) {
  const kdy = $('#z-den').value;
  if (!kdy) return hlaska('Vyber den zápasu.');
  let [strely, goly] = [d.celeCislo($('#z-strely').value, 300), d.celeCislo($('#z-goly').value, 300)];
  if (kdy > den) strely = goly = null;
  if ((strely === null) !== (goly === null)) return hlaska('Doplň střely i góly.');
  if (strely !== null && goly > strely) return hlaska('Gólů nemůže být víc než střel.');
  const stary = stav.zapasy.find((z) => z.id === id);
  const novy = { id: id || d.noveId(), den: kdy, souper: $('#z-souper').value.trim(), strely, goly };
  okno.close();
  sVracenim(() => {
    if (stary?.den === kdy) return Object.assign(stary, novy);
    if (stary) t.zrusZapas(stav, id, den);
    return t.pridejZapas(stav, novy, den);
  }, kdy > den ? 'Zápas je uložený, plán s ním počítá.' : 'Zápas je uložený.');
}

document.addEventListener('submit', (e) => {
  e.preventDefault();
  if (e.target.id === 'form-obnova') return obnovit($('#text-zalohy').value);
  if (e.target.id === 'form-vaha') {
    const kg = d.cislo($('#nova-vaha').value, 300);
    if (!kg || kg < 25) return hlaska('Napiš váhu v kilogramech.');
    return sVracenim(() => { stav.profil.vaha = kg; stav.vahy.push({ kdy: Date.now(), kg }); }, 'Váha je zapsaná.');
  }
  if (e.target.id === 'form-zapas') return ulozZapas(e.target.dataset.id);
  if (e.target.id !== 'form-cvik') return;
  const nazev = $('#cvik-nazev').value.trim();
  if (!nazev) return $('#cvik-nazev').focus();
  const cvik = { id: 'v-' + d.noveId(), nazev, sval: $('#cvik-sval').value, dalsi: [], vybaveni: $('#cvik-vybaveni').value, skryty: false };
  stav.vlastniCviky.push(cvik);
  uloz();
  if (e.target.dataset.pak === 'pouzit-cvik') return AKCE['pouzit-cvik'](cvik);
  okno.close();
  kresli();
  hlaska('Cvik je přidaný.');
});

document.addEventListener('change', async (e) => {
  if (e.target.id === 'z-den') { $('#z-vysledek').hidden = e.target.value > den; return; }
  if (e.target.id === 'rank-cvik') return otevri(SVALY[e.target.dataset.sval], o.oknoRanku(stav, e.target.dataset.sval, e.target.value), true);
  if (e.target.id !== 'soubor' || !e.target.files[0]) return;
  const text = await e.target.files[0].text();
  e.target.value = '';
  obnovit(text);
});

// Aplikace otevřená ve dvou oknech: převezmi novější data z toho druhého.
window.addEventListener('storage', (e) => {
  if (e.key !== d.KLIC) return;
  stav = d.nacti(localStorage);
  if (trenink && !bezici()) trenink = false;
  if (trenink) naCvik(ui.ci);
  kresli();
});

/* ---------- vykreslení ---------- */

const OBRAZOVKY = {
  trenink: () => o.dnes(stav, ui, den, uklada),
  plan: () => o.plan(stav, den),
  brankar: () => o.brankar(stav, den),
  ranky: () => o.ranky(stav, ui),
  historie: () => o.historie(stav),
  cviky: () => o.cviky(stav),
  profil: () => o.profil(stav),
  data: () => o.data(stav, veStrance),
};
const V_MENU = { cviky: 'historie', profil: null, data: null };

function kresli(nahoru = false) {
  const hash = location.hash.slice(1);
  const jmeno = Object.hasOwn(OBRAZOVKY, hash) && (hash !== 'brankar' || t.jeBrankar(stav)) ? hash : 'trenink';
  let bezMenu = true;
  if (trenink && bezici()) {
    main.innerHTML = o.trenink(stav, bezici(), ui, Boolean(upravovany));
  } else if (!stav.profil && jmeno === 'data') {
    main.innerHTML = OBRAZOVKY.data();
  } else if (!stav.profil && jeIphone && !zPlochy && !veStrance && !ui.bezInstalace) {
    main.innerHTML = o.instalace();
  } else if (!stav.profil || ui.nastaveni) {
    ui.nastaveni ??= { krok: 0, data: { jmeno: '', dny: [0, 2, 4], uroven: 1, cil: 'svaly', florbal: [], vybaveni: 'posilovna', vaha: null, tabulka: 'muzi', pauza: 90 } };
    main.innerHTML = o.uvodniNastaveni(ui.nastaveni, !stav.profil);
  } else {
    bezMenu = false;
    main.innerHTML = OBRAZOVKY[jmeno]();
    if (jmeno === 'trenink' && stav.rozdelany) {
      main.querySelector('.obsah').insertAdjacentHTML('afterbegin', `<div class="zmena"><h3>Rozdělaný trénink čeká</h3><div class="rada"><button class="tl hlavni" data-akce="pokracovat">Pokračovat</button><button class="tl nebezpeci" data-akce="zahodit">Zahodit</button></div></div>`);
    }
  }
  document.body.classList.toggle('bez-menu', bezMenu);
  $('#menu a[href="#brankar"]').hidden = !t.jeBrankar(stav);
  const vMenu = jmeno in V_MENU ? V_MENU[jmeno] : jmeno;
  for (const a of document.querySelectorAll('#menu a')) {
    if (a.hash === `#${vMenu}`) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  }
  if (nahoru) window.scrollTo(0, 0);
}

window.addEventListener('hashchange', () => {
  if (okno.open) okno.close();
  ui.nastaveni = stav.profil ? null : ui.nastaveni;
  if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(() => kresli(true));
  else kresli(true);
});

// Po půlnoci nebo po návratu do aplikace: nový den, případně přeskládaný plán.
function zkontrolujDen() {
  if (document.hidden) return;
  nechSvitit();
  const dnes = t.denKlic();
  if (dnes === den) return;
  den = dnes;
  ui.strana = null;
  if (stav.profil) { t.srovnej(stav, den); uloz(); }
  if (!trenink && !ui.nastaveni && !okno.open) kresli();
}
document.addEventListener('visibilitychange', zkontrolujDen);
setInterval(zkontrolujDen, 30000);

/* ---------- provoz bez internetu a nové verze ---------- */

// Na localhostu vypnuto, ať při úpravách vidíš hned změny.
if ('serviceWorker' in navigator && !veStrance && location.hostname !== 'localhost') {
  const melaVerzi = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (melaVerzi) location.reload(); });
  navigator.serviceWorker.register('sw.js').then((reg) => {
    const ohlas = () => {
      if (!reg.waiting || !navigator.serviceWorker.controller) return;
      ui.novaVerze = reg.waiting;
      if (!trenink && !ui.nastaveni && !okno.open) kresli();
    };
    const sleduj = () => reg.installing?.addEventListener('statechange', ohlas);
    ohlas();
    sleduj();
    reg.addEventListener('updatefound', sleduj);
    // Podívat se po nové verzi hned a pak při každém návratu do aplikace.
    const zkontroluj = () => { if (!document.hidden) reg.update().catch(() => {}); };
    zkontroluj();
    document.addEventListener('visibilitychange', zkontroluj);
  }).catch(() => {}); // bez service workeru aplikace funguje dál, jen potřebuje internet
}

// Poprosí prohlížeč, ať data nemaže, když dochází místo.
navigator.storage?.persist?.().catch(() => {});

/* ---------- start ---------- */

if (stav.profil) { t.srovnej(stav, den); uloz(); }
if (stav.rozdelany) {
  trenink = true;
  naPrvniNehotovy();
  try { ui.pauza = JSON.parse(localStorage.getItem(KLIC_PAUZY)); } catch { ui.pauza = null; }
  if (!(ui.pauza?.do > Date.now())) ui.pauza = null;
}
kresli();
