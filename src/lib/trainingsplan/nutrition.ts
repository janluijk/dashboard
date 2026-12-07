export type Meal = {
  moment: string;
  name: string;
  food: string;
  untilMinute: number;
  kcal: number;
  proteinGrams?: number;
};

export type Dinner = {
  name: string;
  detail: string;
};

export const NUTRITION_BASIS = {
  weightKg: 71,
  heightCm: 178,
  kcalPerDay: 3700,
  proteinGramsPerDay: 185,
  carbGramsPerDay: 470,
  note: 'Schatting voor 71 kg, 178 cm, 23 jaar, zittend werk en 110–130 km per week: rust ~1710 kcal, dagelijks leven ~750, hardlopen ~1,0 kcal per kg per km (1100–1250), kracht ~40. Samen 3600–3750 kcal. Geen tellen: de vaste dag dekt het.',
};

export const DINNER_MOMENT = 'Na de training';

export const STANDARD_DAY: Meal[] = [
  { moment: 'Ontbijt', name: 'Havermout met skyr', food: '100 g havermout in 300 ml melk, banaan, 30 g noten, 250 g skyr of kwark met honing', untilMinute: 9 * 60 + 30, kcal: 1000, proteinGrams: 55 },
  { moment: 'Tussendoor', name: 'Fruit en ontbijtkoek', food: '2 stuks fruit + 2 plakken ontbijtkoek, rond 10:30', untilMinute: 12 * 60, kcal: 330, proteinGrams: 5 },
  { moment: 'Lunch', name: 'Brood', food: '4 volkoren boterhammen met halvarine (2 kaas, 1 ei, 1 pindakaas), glas melk, tomaat of komkommer', untilMinute: 14 * 60, kcal: 885, proteinGrams: 45 },
  { moment: 'Voor de training', name: 'Banaan en rijstwafels', food: 'Banaan + 2 rijstwafels of een boterham met jam', untilMinute: 18 * 60, kcal: 200, proteinGrams: 3 },
  { moment: DINNER_MOMENT, name: 'Avondeten', food: 'Avondeten uit de rotatie, binnen een uur', untilMinute: 21 * 60, kcal: 1000, proteinGrams: 50 },
  { moment: 'Voor het slapen', name: 'Kwark met muesli', food: '250 g magere kwark met 40 g muesli', untilMinute: 24 * 60, kcal: 300, proteinGrams: 27 },
];

export const DINNER_PORTION = '125 g droge pasta of rijst (of 400 g aardappel) + 150 g vlees, vis of peulvruchten + 250 g groente + scheut olie';

export const DINNERS: Dinner[] = [
  { name: 'Pasta bolognese', detail: 'Met extra groente door de saus' },
  { name: 'Rijst met kip', detail: 'Wokgroente en satésaus' },
  { name: 'Aardappelen met zalm', detail: 'Broccoli erbij' },
  { name: 'Chili con carne', detail: 'Met bonen en rijst' },
  { name: 'Wraps', detail: 'Kip of gehakt, bonen, groente' },
  { name: 'Vrije avond', detail: 'Pizza of snacks mag, de basis klopt al' },
];

export const LONG_RUN_FUEL: string[] = [
  'Vrijdagavond: extra portie pasta of rijst',
  'Tijdens: gels, 60–90 g koolhydraten per uur',
  'Daarna: chocolademelk en broodjes',
];

export const NUTRITION_CHECKS: string[] = [
  'Eén keer per week wegen, zelfde ochtend. In 2 weken meer dan 1 kg kwijt: dagelijks een snack erbij.',
  'Vitamine D 10–20 µg per dag van oktober tot maart.',
  'Bloedtest: ferritine, Hb en vitamine D via huisarts of sportarts.',
  'Drinken: 2–3 liter per dag, plus wat je zweet.',
];

export const SLEEP: string[] = [
  'Elke dag op hetzelfde tijdstip op, ook in het weekend, maximaal een half uur verschil.',
  'Na een avondtraining: binnen een uur eten, warme douche, licht dimmen, 60–90 min later slapen.',
  'Geen cafeïne na 14:00.',
  'Geen alcohol op de avond voor dinsdag, donderdag of zaterdag.',
  'Koele, donkere slaapkamer.',
];

export const RECOVERY_SIGNAL = 'HRV en rust-HR zeggen weinig. Kijk naar het vaste 13 km-rondje: trager bij dezelfde hartslag of zware benen twee dagen achter elkaar betekent dat de volgende kwaliteitssessie rustig wordt.';
