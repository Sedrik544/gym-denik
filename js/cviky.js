// Seznam cviků, které jsou v aplikaci od začátku.
//
// Každý řádek je: [id, název, partie, vybavení]
// - id se ukládá do tréninků. Název můžeš kdykoli přepsat, ale id už NIKDY neměň,
//   jinak by staré tréninky nevěděly, ke kterému cviku patří.

export const PARTIE = ['Prsa', 'Záda', 'Ramena', 'Biceps', 'Triceps', 'Nohy', 'Břicho', 'Ostatní'];
export const VYBAVENI = ['osa', 'jednoručky', 'stroj', 'kladka', 'vlastní váha', 'jiné'];

const RADKY = [
  ['bench', 'Bench press', 'Prsa', 'osa'],
  ['bench-sikmy', 'Šikmý bench press', 'Prsa', 'osa'],
  ['tlak-jednorucky', 'Tlaky s jednoručkami', 'Prsa', 'jednoručky'],
  ['tlak-jednorucky-sikmy', 'Šikmé tlaky s jednoručkami', 'Prsa', 'jednoručky'],
  ['tlak-stroj', 'Tlaky na stroji', 'Prsa', 'stroj'],
  ['rozpazky', 'Rozpažky s jednoručkami', 'Prsa', 'jednoručky'],
  ['peck-deck', 'Peck deck', 'Prsa', 'stroj'],
  ['protismerne-kladky', 'Protisměrné kladky', 'Prsa', 'kladka'],
  ['kliky', 'Kliky', 'Prsa', 'vlastní váha'],

  ['mrtvy-tah', 'Mrtvý tah', 'Záda', 'osa'],
  ['shyby', 'Shyby nadhmatem', 'Záda', 'vlastní váha'],
  ['shyby-podhmat', 'Shyby podhmatem', 'Záda', 'vlastní váha'],
  ['pritahy-osa', 'Přítahy osy v předklonu', 'Záda', 'osa'],
  ['pritahy-jednorucka', 'Přítahy jednoručky', 'Záda', 'jednoručky'],
  ['stahovani-kladky', 'Stahování horní kladky', 'Záda', 'kladka'],
  ['pritahy-kladka', 'Přítahy spodní kladky', 'Záda', 'kladka'],
  ['hyperextenze', 'Hyperextenze', 'Záda', 'vlastní váha'],

  ['tlak-nad-hlavu', 'Tlak nad hlavu s osou', 'Ramena', 'osa'],
  ['tlak-ramena-jednorucky', 'Tlaky na ramena s jednoručkami', 'Ramena', 'jednoručky'],
  ['tlak-ramena-stroj', 'Tlaky na ramena na stroji', 'Ramena', 'stroj'],
  ['upazovani', 'Upažování', 'Ramena', 'jednoručky'],
  ['zadni-ramena', 'Rozpažky v předklonu', 'Ramena', 'jednoručky'],
  ['face-pull', 'Face pull', 'Ramena', 'kladka'],
  ['krceni-ramen', 'Krčení ramen', 'Ramena', 'jednoručky'],

  ['biceps-osa', 'Bicepsový zdvih s osou', 'Biceps', 'osa'],
  ['biceps-jednorucky', 'Bicepsový zdvih s jednoručkami', 'Biceps', 'jednoručky'],
  ['kladivovy-zdvih', 'Kladivový zdvih', 'Biceps', 'jednoručky'],
  ['scottova-lavice', 'Scottova lavice', 'Biceps', 'stroj'],
  ['biceps-kladka', 'Bicepsový zdvih na kladce', 'Biceps', 'kladka'],

  ['triceps-kladka', 'Stahování kladky na triceps', 'Triceps', 'kladka'],
  ['francouzsky-tlak', 'Francouzský tlak', 'Triceps', 'jiné'],
  ['uzky-bench', 'Bench press úzkým úchopem', 'Triceps', 'osa'],
  ['bradla', 'Kliky na bradlech', 'Triceps', 'vlastní váha'],

  ['drep', 'Dřep s osou', 'Nohy', 'osa'],
  ['predni-drep', 'Přední dřep', 'Nohy', 'osa'],
  ['leg-press', 'Leg press', 'Nohy', 'stroj'],
  ['vypady', 'Výpady s jednoručkami', 'Nohy', 'jednoručky'],
  ['bulharsky-drep', 'Bulharský dřep', 'Nohy', 'jednoručky'],
  ['rumunsky-tah', 'Rumunský mrtvý tah', 'Nohy', 'osa'],
  ['hip-thrust', 'Hip thrust', 'Nohy', 'osa'],
  ['predkopavani', 'Předkopávání', 'Nohy', 'stroj'],
  ['zakopavani', 'Zakopávání', 'Nohy', 'stroj'],
  ['lytka', 'Výpony na lýtka', 'Nohy', 'stroj'],

  ['zkracovacky', 'Zkracovačky', 'Břicho', 'vlastní váha'],
  ['zvedani-nohou', 'Zvedání nohou ve visu', 'Břicho', 'vlastní váha'],
  ['zkracovacky-kladka', 'Zkracovačky na kladce', 'Břicho', 'kladka'],
  ['rolovani', 'Rolování s kolečkem', 'Břicho', 'jiné'],
];

export const CVIKY = RADKY.map(([id, nazev, partie, vybaveni]) => ({ id, nazev, partie, vybaveni }));
