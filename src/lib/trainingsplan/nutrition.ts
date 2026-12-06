export type Meal = {
  moment: string;
  food: string;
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
  kcalPerDay: 3800,
  proteinGramsPerDay: 155,
  carbGramsPerDay: 500,
  note: 'Schatting voor 71 kg en 110–130 km per week. Geen tellen: de vaste dag dekt het.',
};

export const STANDARD_DAY: Meal[] = [
  { moment: 'Ontbijt', food: '100 g havermout in 300 ml melk, banaan, 30 g noten, 250 g skyr of kwark met honing', kcal: 950, proteinGrams: 45 },
  { moment: '10:30', food: '2 stuks fruit + 2 plakken ontbijtkoek', kcal: 350 },
  { moment: 'Lunch', food: '5 volkoren boterhammen (kaas, ei of kipfilet, pindakaas), glas melk, tomaat of komkommer', kcal: 850, proteinGrams: 40 },
  { moment: 'Voor de training', food: 'Banaan + 2 rijstwafels of een boterham met jam', kcal: 300 },
  { moment: 'Na de training', food: 'Avondeten uit de rotatie, binnen een uur', kcal: 1000, proteinGrams: 45 },
  { moment: 'Voor het slapen', food: '250 g kwark of yoghurt met muesli', kcal: 350, proteinGrams: 25 },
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
