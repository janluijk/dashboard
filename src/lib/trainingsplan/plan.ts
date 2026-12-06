export type Weekday = 'ma' | 'di' | 'wo' | 'do' | 'vr' | 'za' | 'zo';

export type PlannedSession = {
  day: Weekday;
  text: string;
  isRace?: boolean;
};

export type PlanWeek = {
  number: number;
  start: string;
  km: number;
  isApproximate?: boolean;
  sessions: PlannedSession[];
};

export type Race = {
  date: string;
  name: string;
  target: string;
  isA?: boolean;
};

export type Pace = {
  label: string;
  pace: string;
};

export const BLOCK_START = '2026-12-07';
export const BLOCK_WEEKS = 12;
export const LTHR = 170;
export const STRENGTH_TARGET = 2;

export const RACES: Race[] = [
  { date: '2026-12-31', name: '15 km', target: '< 56:00 (3:44/km)' },
  { date: '2027-01-24', name: 'Halve marathon', target: '< 1:20 (3:47/km)', isA: true },
  { date: '2027-02-07', name: 'Asselronde 25 km', target: '1:36:00 (3:50/km)' },
  { date: '2027-03-20', name: 'Marathon', target: '2:48 (3:59/km)', isA: true },
];

export const PACES_SOURCE = 'Schattingen uit de 10 mijl van 60:39, omgerekend met Riegel 1,06.';

export const PACES: Pace[] = [
  { label: 'Rustig', pace: '5:00–5:40' },
  { label: 'Marathon (MP)', pace: '~4:00' },
  { label: 'Drempel', pace: '3:50–3:55' },
  { label: 'Halve marathon', pace: '3:47' },
  { label: '15 km', pace: '3:44' },
  { label: 'Baan (10–15 km)', pace: '3:38–3:45' },
];

export const WEEK_TEMPLATE: PlannedSession[] = [
  { day: 'ma', text: 'Rustig, + kracht' },
  { day: 'di', text: 'Eigen drempelsessie' },
  { day: 'wo', text: 'Rustig' },
  { day: 'do', text: 'Baan met de groep' },
  { day: 'vr', text: 'Rustig, + kracht' },
  { day: 'za', text: 'Lange duurloop' },
  { day: 'zo', text: 'Rustig' },
];

export const PLAN: PlanWeek[] = [
  {
    number: 1,
    start: '2026-12-07',
    km: 100,
    isApproximate: true,
    sessions: [
      { day: 'di', text: '3×2 km op 3:55, pauze 1 min (rustig als de benen nog pijn doen)' },
      { day: 'do', text: 'Eigen 12 km progressief 5:10 → 4:20, geen baan' },
      { day: 'za', text: '26 km rustig' },
    ],
  },
  {
    number: 2,
    start: '2026-12-14',
    km: 110,
    sessions: [
      { day: 'di', text: '4×2 km op 3:52' },
      { day: 'do', text: 'Baan' },
      { day: 'za', text: '28 km, laatste 6 km op 4:15' },
    ],
  },
  {
    number: 3,
    start: '2026-12-21',
    km: 115,
    sessions: [
      { day: 'di', text: '3×3 km op 3:52' },
      { day: 'do', text: 'Baan of 8×400 op 15 km-tempo' },
      { day: 'za', text: '30 km met 3×4 km op MP' },
    ],
  },
  {
    number: 4,
    start: '2026-12-28',
    km: 105,
    isApproximate: true,
    sessions: [
      { day: 'di', text: '2×2 km licht' },
      { day: 'do', text: '15 km, < 56:00 (3:44)', isRace: true },
      { day: 'za', text: '24 km rustig' },
    ],
  },
  {
    number: 5,
    start: '2027-01-04',
    km: 120,
    sessions: [
      { day: 'di', text: '2×5 km op 3:52' },
      { day: 'do', text: 'Baan' },
      { day: 'za', text: '32 km, 12 km progressief 4:10 → 4:00' },
    ],
  },
  {
    number: 6,
    start: '2027-01-11',
    km: 120,
    sessions: [
      { day: 'di', text: '3×4 km op 3:50' },
      { day: 'do', text: 'Baan, kort' },
      { day: 'za', text: '28 km met 2×5 km op MP' },
    ],
  },
  {
    number: 7,
    start: '2027-01-18',
    km: 105,
    isApproximate: true,
    sessions: [
      { day: 'di', text: '4×2 km op 3:50' },
      { day: 'do', text: '6×1 min vlot' },
      { day: 'za', text: '8 km + versnellingen' },
      { day: 'zo', text: 'Halve marathon, < 1:20 (3:47)', isRace: true },
    ],
  },
  {
    number: 8,
    start: '2027-01-25',
    km: 115,
    sessions: [
      { day: 'di', text: 'Rustig (herstel na de halve)' },
      { day: 'do', text: 'Drempel 3×3 km' },
      { day: 'za', text: '30 km rustig' },
    ],
  },
  {
    number: 9,
    start: '2027-02-01',
    km: 115,
    isApproximate: true,
    sessions: [
      { day: 'di', text: '3×2 km' },
      { day: 'do', text: 'Rustig' },
      { day: 'za', text: '8 km + versnellingen' },
      { day: 'zo', text: 'Asselronde (25 van Apeldoorn), 1:36 (3:50), start 11:30 Loolaan', isRace: true },
    ],
  },
  {
    number: 10,
    start: '2027-02-08',
    km: 125,
    sessions: [
      { day: 'di', text: '2×6 km op 3:55' },
      { day: 'do', text: 'Baan' },
      { day: 'za', text: '32 km met 2×8 km op MP' },
    ],
  },
  {
    number: 11,
    start: '2027-02-15',
    km: 130,
    sessions: [
      { day: 'di', text: '3×5 km op 3:52' },
      { day: 'do', text: 'Baan' },
      { day: 'za', text: '35 km, laatste 15 op MP' },
    ],
  },
  {
    number: 12,
    start: '2027-02-22',
    km: 130,
    sessions: [
      { day: 'di', text: '10 km doorlopend, 4:00 → 3:52' },
      { day: 'do', text: 'Baan' },
      { day: 'za', text: '34 km met 20 km op MP' },
    ],
  },
];
