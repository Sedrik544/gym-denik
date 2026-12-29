// Seznam cviků. Trenér z něj skládá plán a ranky podle něj počítají sílu.
//
// Id cviku se ukládá do tréninků. Název můžeš přepsat, ale id už NIKDY neměň,
// jinak by staré tréninky nevěděly, ke kterému cviku patří.

export const SVALY = {
  prsa: 'Prsa', zada: 'Záda', ramena: 'Ramena', biceps: 'Biceps', triceps: 'Triceps', predlokti: 'Předloktí',
  bricho: 'Břicho', stehna: 'Stehna', hamstringy: 'Zadní stehna', hyzde: 'Hýždě', lytka: 'Lýtka',
};
export const KLOUBY = { bedra: 'Spodní záda', kolena: 'Kolena', lokty: 'Lokty', zapesti: 'Zápěstí' };
export const VYBAVENI = ['osa', 'jednoručky', 'stroj', 'kladka', 'vlastní váha', 'jiné'];

// [id, název, hlavní sval, další zatížená místa, vybavení, úroveň, typ, norma]
// další místa: co všechno cvik namáhá. Když tě něco z toho bolí, trenér cvik vyřadí.
// úroveň:     1 = i pro začátečníka, 2 = pro středně pokročilé, 3 = pro pokročilé
// typ:        Z = základní cvik na více kloubů, I = doplňkový; „d“ = jde i doma bez vybavení
// norma:      jakou část tělesné váhy bys měl zvládnout na jedno opakování pro Platinum.
//             '50x' znamená, že se místo váhy počítají opakování.
// Normy jsou přibližné a vymyšlené pro tuhle aplikaci, nejsou to oficiální tabulky.
const RADKY = [
  ['bench', 'Bench press', 'prsa', 'ramena triceps lokty zapesti', 'osa', 1, 'Z', 1.25],
  ['tlak-jednorucky', 'Tlaky s jednoručkami', 'prsa', 'ramena triceps lokty zapesti', 'jednoručky', 1, 'Z', 0.48],
  ['bench-sikmy', 'Šikmý bench press', 'prsa', 'ramena triceps lokty zapesti', 'osa', 2, 'Z', 1.05],
  ['tlak-jednorucky-sikmy', 'Šikmé tlaky s jednoručkami', 'prsa', 'ramena triceps lokty zapesti', 'jednoručky', 1, 'I', 0.42],
  ['peck-deck', 'Peck deck', 'prsa', 'ramena', 'stroj', 1, 'I', 1.05],
  ['protismerne-kladky', 'Protisměrné kladky', 'prsa', 'ramena', 'kladka', 1, 'I', 0.35],
  ['tlak-stroj', 'Tlaky na stroji', 'prsa', 'ramena triceps lokty', 'stroj', 1, 'Z', 1.25],
  ['rozpazky', 'Rozpažky s jednoručkami', 'prsa', 'ramena', 'jednoručky', 1, 'I', 0.28],
  ['kliky', 'Kliky', 'prsa', 'ramena triceps lokty zapesti', 'vlastní váha', 1, 'Zd', '45x'],
  ['kliky-siroke', 'Široké kliky', 'prsa', 'ramena triceps lokty zapesti', 'vlastní váha', 1, 'Id', '40x'],

  ['stahovani-kladky', 'Stahování horní kladky', 'zada', 'biceps lokty', 'kladka', 1, 'Z', 1.05],
  ['pritahy-osa', 'Přítahy osy v předklonu', 'zada', 'biceps hamstringy bedra lokty', 'osa', 2, 'Z', 1.05],
  ['shyby', 'Shyby nadhmatem', 'zada', 'biceps predlokti ramena lokty', 'vlastní váha', 2, 'Z', 1.5],
  ['pritahy-kladka', 'Přítahy spodní kladky', 'zada', 'biceps lokty', 'kladka', 1, 'Z', 1.05],
  ['pritahy-jednorucka', 'Přítahy jednoručky', 'zada', 'biceps lokty', 'jednoručky', 1, 'Z', 0.5],
  ['mrtvy-tah', 'Mrtvý tah', 'zada', 'hamstringy hyzde stehna predlokti bedra kolena', 'osa', 2, 'Z', 1.9],
  ['shyby-podhmat', 'Shyby podhmatem', 'zada', 'biceps predlokti ramena lokty', 'vlastní váha', 2, 'Z', 1.55],
  ['pritahy-stul', 'Přítahy pod stolem', 'zada', 'biceps lokty', 'vlastní váha', 1, 'Zd', '30x'],
  ['hyperextenze', 'Hyperextenze', 'zada', 'hamstringy hyzde bedra', 'vlastní váha', 1, 'I', '35x'],
  ['superman', 'Superman', 'zada', 'hyzde bedra', 'vlastní váha', 1, 'Id', '40x'],

  ['tlak-ramena-jednorucky', 'Tlaky na ramena s jednoručkami', 'ramena', 'triceps lokty zapesti', 'jednoručky', 1, 'Z', 0.33],
  ['tlak-nad-hlavu', 'Tlak nad hlavu s osou', 'ramena', 'triceps bedra lokty zapesti', 'osa', 2, 'Z', 0.8],
  ['tlak-ramena-stroj', 'Tlaky na ramena na stroji', 'ramena', 'triceps lokty', 'stroj', 1, 'Z', 0.85],
  ['upazovani', 'Upažování', 'ramena', '', 'jednoručky', 1, 'I', 0.17],
  ['face-pull', 'Face pull', 'ramena', 'zada', 'kladka', 1, 'I', 0.5],
  ['zadni-ramena', 'Rozpažky v předklonu', 'ramena', 'zada bedra', 'jednoručky', 1, 'I', 0.17],
  ['krceni-ramen', 'Krčení ramen', 'zada', 'ramena predlokti', 'jednoručky', 1, 'I', 0.6],
  ['kliky-pike', 'Kliky s vysazenými boky', 'ramena', 'triceps lokty zapesti', 'vlastní váha', 1, 'Zd', '25x'],

  ['biceps-jednorucky', 'Bicepsový zdvih s jednoručkami', 'biceps', 'predlokti lokty', 'jednoručky', 1, 'I', 0.25],
  ['biceps-osa', 'Bicepsový zdvih s osou', 'biceps', 'predlokti lokty zapesti', 'osa', 1, 'I', 0.6],
  ['kladivovy-zdvih', 'Kladivový zdvih', 'biceps', 'predlokti lokty', 'jednoručky', 1, 'I', 0.27],
  ['biceps-kladka', 'Bicepsový zdvih na kladce', 'biceps', 'predlokti lokty', 'kladka', 1, 'I', 0.6],
  ['scottova-lavice', 'Scottova lavice', 'biceps', 'predlokti lokty', 'stroj', 1, 'I', 0.52],
  ['biceps-rucnik', 'Biceps s ručníkem proti noze', 'biceps', 'predlokti lokty', 'vlastní váha', 1, 'Id', '30x'],

  ['triceps-kladka', 'Stahování kladky na triceps', 'triceps', 'lokty', 'kladka', 1, 'I', 0.62],
  ['triceps-nad-hlavou', 'Triceps s jednoručkou nad hlavou', 'triceps', 'ramena lokty', 'jednoručky', 1, 'I', 0.42],
  ['francouzsky-tlak', 'Francouzský tlak', 'triceps', 'lokty zapesti', 'osa', 2, 'I', 0.55],
  ['uzky-bench', 'Bench press úzkým úchopem', 'triceps', 'prsa ramena lokty zapesti', 'osa', 2, 'Z', 1.1],
  ['bradla', 'Kliky na bradlech', 'triceps', 'prsa ramena lokty zapesti', 'vlastní váha', 2, 'Z', 1.6],
  ['kliky-uzke', 'Úzké kliky', 'triceps', 'prsa ramena lokty zapesti', 'vlastní váha', 1, 'Id', '32x'],

  ['predlokti-zdvih', 'Zdvih zápěstí s jednoručkou', 'predlokti', 'zapesti', 'jednoručky', 1, 'I', 0.24],
  ['biceps-nadhmat', 'Zdvih osy nadhmatem', 'predlokti', 'biceps lokty zapesti', 'osa', 1, 'I', 0.45],

  ['drep', 'Dřep s osou', 'stehna', 'hyzde hamstringy bedra kolena', 'osa', 1, 'Z', 1.6],
  ['leg-press', 'Leg press', 'stehna', 'hyzde kolena', 'stroj', 1, 'Z', 3],
  ['predni-drep', 'Přední dřep', 'stehna', 'hyzde bedra kolena zapesti', 'osa', 3, 'Z', 1.3],
  ['goblet-drep', 'Dřep s jednoručkou u hrudi', 'stehna', 'hyzde kolena', 'jednoručky', 1, 'Z', 0.6],
  ['predkopavani', 'Předkopávání', 'stehna', 'kolena', 'stroj', 1, 'I', 0.95],
  ['vypady', 'Výpady s jednoručkami', 'stehna', 'hyzde kolena', 'jednoručky', 1, 'I', 0.36],
  ['bulharsky-drep', 'Bulharský dřep', 'stehna', 'hyzde kolena', 'jednoručky', 2, 'I', 0.36],
  ['drep-telo', 'Dřep s vlastní vahou', 'stehna', 'hyzde kolena', 'vlastní váha', 1, 'Zd', '70x'],
  ['vypady-telo', 'Výpady bez zátěže', 'stehna', 'hyzde kolena', 'vlastní váha', 1, 'Id', '50x'],

  ['rumunsky-tah', 'Rumunský mrtvý tah', 'hamstringy', 'hyzde zada predlokti bedra', 'osa', 2, 'Z', 1.45],
  ['zakopavani', 'Zakopávání', 'hamstringy', 'kolena', 'stroj', 1, 'I', 0.75],
  ['rumunsky-jednorucky', 'Rumunský tah s jednoručkami', 'hamstringy', 'hyzde zada predlokti bedra', 'jednoručky', 1, 'Z', 0.5],
  ['most-paty', 'Most s patami daleko', 'hamstringy', 'hyzde', 'vlastní váha', 1, 'Zd', '40x'],

  ['hip-thrust', 'Hip thrust', 'hyzde', 'hamstringy bedra', 'osa', 1, 'Z', 1.9],
  ['zanozovani', 'Zanožování na kladce', 'hyzde', '', 'kladka', 1, 'I', 0.38],
  ['most-jednorucka', 'Most s jednoručkou', 'hyzde', 'hamstringy', 'jednoručky', 1, 'I', 0.6],
  ['most', 'Most na jedné noze', 'hyzde', 'hamstringy', 'vlastní váha', 1, 'Id', '30x'],

  ['lytka', 'Výpony na stroji', 'lytka', '', 'stroj', 1, 'I', 1.7],
  ['lytka-jednorucky', 'Výpony s jednoručkami', 'lytka', '', 'jednoručky', 1, 'I', 0.55],
  ['lytka-telo', 'Výpony na schodu', 'lytka', '', 'vlastní váha', 1, 'Id', '45x'],

  ['zkracovacky', 'Zkracovačky', 'bricho', '', 'vlastní váha', 1, 'Id', '55x'],
  ['zvedani-nohou', 'Zvedání nohou ve visu', 'bricho', 'predlokti ramena', 'vlastní váha', 2, 'I', '20x'],
  ['zkracovacky-kladka', 'Zkracovačky na kladce', 'bricho', '', 'kladka', 1, 'I', 0.85],
  ['rolovani', 'Rolování s kolečkem', 'bricho', 'ramena bedra zapesti', 'jiné', 2, 'I', '22x'],
  ['zvedani-lezmo', 'Zvedání nohou vleže', 'bricho', 'bedra', 'vlastní váha', 1, 'Id', '30x'],
];

export const CVIKY = RADKY.map(([id, nazev, sval, dalsi, vybaveni, uroven, typ, norma]) => ({
  id, nazev, sval, vybaveni, uroven,
  dalsi: dalsi.split(' ').filter(Boolean),
  zaklad: typ.startsWith('Z'),
  doma: typ.endsWith('d'),
  normaOpak: typeof norma === 'string' ? parseInt(norma, 10) : null,
  norma: typeof norma === 'number' ? norma : null,
}));
