// Reakční test brankáře. V brance se objeví míček a ty na něj co nejrychleji klepneš.
// Měří se čas od chvíle, kdy se míček ukáže, do dotyku. Výsledek je medián z deseti střel.

import { brana, MICEK } from './kresleni.js';
import { median } from './ranky.js';

const STREL = 10;
const GOL_PO = 1000; // ms, potom je to gól

// Kde se může míček objevit, v procentech šířky a výšky branky.
const MISTA = [[16, 22], [84, 22], [14, 78], [86, 78], [50, 82], [50, 24], [18, 50], [82, 50]];

export function spustReakci(hotovo) {
  const okno = document.createElement('dialog');
  okno.className = 'reakce';
  okno.setAttribute('aria-label', 'Reakční test');
  okno.innerHTML = `<div class="reakce-hlava"><button class="tl" data-r="zavrit">Zavřít</button><div class="strely">${'<i></i>'.repeat(STREL)}</div></div>
    <p class="reakce-text" role="status"></p>
    <div class="reakce-brana">${brana()}<button class="micek" aria-label="Míček" hidden>${MICEK}</button><b class="reakce-cas"></b></div>
    <button class="tl hlavni velke" data-r="start">Začít</button>`;
  document.body.append(okno);
  const $ = (v) => okno.querySelector(v);
  const [text, micek, hriste, cas, start, tecky] = [$('.reakce-text'), $('.micek'), $('.reakce-brana'), $('.reakce-cas'), $('[data-r=start]'), [...okno.querySelectorAll('.strely i')]];
  let casy = [];
  let casovac = null;
  let od = null; // kdy se míček ukázal; null = teď žádný není
  let hraje = false;
  let minule = -1;

  function dalsi() {
    clearTimeout(casovac);
    od = null;
    micek.hidden = true;
    if (casy.length === STREL) return konec();
    casovac = setTimeout(() => {
      cas.textContent = '';
      let kam;
      do kam = Math.floor(Math.random() * MISTA.length); while (kam === minule);
      minule = kam;
      micek.style.left = `${MISTA[kam][0]}%`;
      micek.style.top = `${MISTA[kam][1]}%`;
      micek.hidden = false;
      od = performance.now();
      casovac = setTimeout(() => zapis(GOL_PO, false), GOL_PO);
    }, 900 + Math.random() * 1700);
  }

  function zapis(ms, chyceno) {
    tecky[casy.length].className = chyceno ? 'chyceno' : 'gol';
    casy.push({ ms, chyceno });
    cas.textContent = chyceno ? `${ms} ms` : 'Gól';
    hriste.classList.remove('zasah', 'dostal');
    void hriste.offsetWidth; // ať se animace spustí znovu
    hriste.classList.add(chyceno ? 'zasah' : 'dostal');
    dalsi();
  }

  function konec() {
    hraje = false;
    const chyceno = casy.filter((c) => c.chyceno).length;
    const ms = median(casy.map((c) => c.ms));
    okno.close();
    hotovo({ kdy: Date.now(), ms, chyceno });
  }

  hriste.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (!hraje) return;
    if (od === null) { // klepnutí naslepo se nepočítá a čeká se znovu
      text.textContent = 'Moc brzo. Počkej na míček.';
      return dalsi();
    }
    const m = micek.getBoundingClientRect();
    const vedle = Math.hypot(e.clientX - (m.left + m.width / 2), e.clientY - (m.top + m.height / 2));
    if (vedle > m.width * 0.75) return;
    text.textContent = '';
    zapis(Math.round(performance.now() - od), true);
  });
  start.addEventListener('click', () => {
    hraje = true;
    casy = [];
    start.style.visibility = 'hidden';
    text.textContent = 'Připrav se';
    dalsi();
  });
  $('[data-r=zavrit]').addEventListener('click', () => okno.close());
  okno.addEventListener('close', () => { clearTimeout(casovac); okno.remove(); });
  // Když odejdeš z aplikace, rozdělaný test se zahodí. Čas by nebyl spravedlivý.
  document.addEventListener('visibilitychange', () => { if (document.hidden && okno.open) okno.close(); });

  text.textContent = 'Přijde 10 střel. Jakmile uvidíš míček, klepni na něj. Telefon si polož a chytej oběma rukama.';
  okno.showModal();
}
