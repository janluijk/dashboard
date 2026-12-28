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
export const BLOCK_WEEKS = 15;
// Schatting: 10 mijl 60:39 liep op gem. 180 bpm, minus raceopslag. Drempelsessies: hr < 172 is leidend, tempo 3:52–3:58 is richtlijn.
export const LTHR = 175;
// Drempelsessies: hartslag onder deze grens, net onder LTHR.
export const THRESHOLD_HR_CAP = 172;
export const STRENGTH_TARGET = 2;

export type SessionVerdict = { isGood: boolean; note: string };

// Eigen oordeel over een gelopen dag; gaat voor op de automatische check.
export const SESSION_VERDICTS: Record<string, SessionVerdict> = {
  '2026-12-07': { isGood: false, note: 'Kuiten zonder vering, vroeg gestopt' },
  '2026-12-08': { isGood: true, note: 'Goed genoeg: 2 min wandelpauze, hr-band uit vanaf blok 4, uitlopen kort (loopband max 65 min)' },
};

export function isPoorSession(date: string): boolean {
  return SESSION_VERDICTS[date]?.isGood === false;
}
export const WARMUP_KM = 3;
export const MIN_COOLDOWN_KM = 2;
export const QUALITY_DAY_KM = 15;
export const TAPER_QUALITY_DAY_KM = 12;

export const RACES: Race[] = [
  { date: '2027-01-24', name: 'Halve marathon', target: '< 1:20 (3:47/km)', isA: true },
  { date: '2027-02-07', name: 'Asselronde 25 km', target: '1:36:00 (3:50/km)' },
  { date: '2027-03-20', name: 'Marathon', target: '2:48 (3:59/km)', isA: true },
];

export const PACES_SOURCE = 'Schattingen uit de 10 mijl van 60:39, omgerekend met Riegel 1,06.';

export const PACES: Pace[] = [
  { label: 'Rustig', pace: '5:00–5:20' },
  { label: 'Marathon (MP)', pace: '~4:00 doel; sub-3 groep 4:15–4:20' },
  { label: 'Drempel, hr < 172', pace: '3:52–3:58' },
  { label: 'Halve marathon', pace: '3:47' },
  { label: '15 km', pace: '3:44' },
];

export const WEEK_TEMPLATE: PlannedSession[] = [
  { day: 'ma', text: '13 km rustig + 6×20 s versnellingen' },
  { day: 'di', text: 'Zelf drempel, rustig inlopen, progressief' },
  { day: 'wo', text: '13 km rustig + 6×20 s versnellingen' },
  { day: 'do', text: 'Groep, 6–10 km in blokken op 3:52–3:58, hr < 172' },
  { day: 'vr', text: '13 km rustig' },
  { day: 'za', text: 'Lange duurloop 26–32 km (groep), gels oefenen' },
  { day: 'zo', text: '13 km rustig' },
];

type WeekRow = [number, string, number, boolean, [Weekday, string, boolean?][]];

const ROWS: WeekRow[] = [
  [1, '2026-12-07', 109, false, [
    ['di', '4×2 km op 3:52–3:58, hr < 172, pauze 2 min (wandelen mag)'],
    ['do', 'Groep, 8 km in blokken op 3:52–3:58, hr < 172 (was 6, zaterdag zonder tempo)'],
    ['za', '27 km rustig'],
  ]],
  [2, '2026-12-14', 112, false, [
    ['di', '3×3 km op 3:52–3:58, hr < 172, pauze 2 min (wandelen mag)'],
    ['do', 'Groep, 8 km in blokken op 3:52–3:58, hr < 172'],
    ['za', '27 km rustig'],
  ]],
  [3, '2026-12-21', 113, false, [
    ['di', '3×3 km op 3:52–3:58, hr < 172, pauze 2 min (wandelen mag)'],
    ['do', 'Groep, 8 km in blokken op 3:52–3:58, hr < 172 (kerst: alleen)'],
    ['za', '28 km rustig'],
  ]],
  // Blessure linkerkuit (content/blessure.md): weken 4–6 elke dag 5 km rustig, geen tempo, lange duurloop of wedstrijd.
  [4, '2026-12-28', 35, false, [
    ['ma', '5 km rustig'],
    ['di', '5 km rustig'],
    ['wo', '5 km rustig'],
    ['do', '5 km rustig'],
    ['vr', '5 km rustig'],
    ['za', '5 km rustig'],
    ['zo', '5 km rustig'],
  ]],
  [5, '2027-01-04', 35, false, [
    ['ma', '5 km rustig'],
    ['di', '5 km rustig'],
    ['wo', '5 km rustig'],
    ['do', '5 km rustig'],
    ['vr', '5 km rustig'],
    ['za', '5 km rustig'],
    ['zo', '5 km rustig'],
  ]],
  [6, '2027-01-11', 35, false, [
    ['ma', '5 km rustig'],
    ['di', '5 km rustig'],
    ['wo', '5 km rustig'],
    ['do', '5 km rustig'],
    ['vr', '5 km rustig'],
    ['za', '5 km rustig'],
    ['zo', '5 km rustig'],
  ]],
  [7, '2027-01-18', 99, true, [
    ['di', '3×2 km op 3:52–3:58, hr < 172, pauze 2 min (wandelen mag)'],
    ['do', '13 km met 5×1 min vlot'],
    ['za', '8 km + versnellingen (groepsblok 3×3 overslaan)'],
    ['zo', 'Halve marathon, < 1:20 (3:47)', true],
  ]],
  [8, '2027-01-25', 116, false, [
    ['di', '15 km rustig (herstel na de halve)'],
    ['do', 'Groep, 6 km in blokken op 3:52–3:58, hr < 172'],
    ['za', '28–30 km met 3×6 km met de sub-3 groep (4:15–4:20), gels oefenen'],
  ]],
  [9, '2027-02-01', 106, true, [
    ['di', '3×3 km op 3:52–3:58, hr < 172, pauze 2 min (wandelen mag)'],
    ['do', '13 km rustig'],
    ['za', '8 km + versnellingen'],
    ['zo', 'Asselronde (25 van Apeldoorn), 1:36 (3:50), start 11:30 Loolaan. Optie: marathonsimulatie op 3:58–4:02', true],
  ]],
  [10, '2027-02-08', 118, false, [
    ['di', '15 km rustig (herstel na de Asselronde)'],
    ['do', 'Groep, 10 km in blokken op 3:52–3:58, hr < 172'],
    ['za', '32 km rustig (groep easy)'],
  ]],
  [11, '2027-02-15', 124, false, [
    ['di', '2×5 km op 3:52–3:58, hr < 172, pauze 2 min (wandelen mag)'],
    ['do', 'Groep, 6 km in blokken op 3:52–3:58, hr < 172'],
    ['za', '30 km met 5-6-7 km: 5 en 6 met de groep, 7 op 4:00, gels oefenen'],
  ]],
  [12, '2027-02-22', 130, false, [
    ['di', '3×3 km op 3:52–3:58, hr < 172, pauze 2 min (wandelen mag)'],
    ['do', 'Groep, 6 km in blokken op 3:52–3:58, hr < 172'],
    ['za', '32 km met 6-8-6 km: 6 en 8 met de groep, laatste 6 op 4:00, gels oefenen'],
  ]],
  [13, '2027-03-01', 135, false, [
    ['di', '2×5 km op 3:52–3:58, hr < 172, pauze 2 min (wandelen mag)'],
    ['do', 'Groep, 6 km in blokken op 3:52–3:58, hr < 172'],
    ['vr', '15 km rustig'],
    ['za', '30 km met 2×4 km met de groep (4:15–4:20), laatste 8 km op 4:00, gels zoals op de marathon'],
  ]],
  [14, '2027-03-08', 100, false, [
    ['di', '3×3 km op 3:52–3:58, hr < 172, pauze 2 min (wandelen mag)'],
    ['do', 'Groep, 6 km in blokken op 3:52–3:58, hr < 172'],
    ['vr', '10 km rustig'],
    ['za', '22 km met 8 km op 4:00, gels zoals op de marathon'],
  ]],
  [15, '2027-03-15', 88, false, [
    ['ma', '10 km rustig + 4×20 s versnellingen'],
    ['di', '6×1 km op 3:52–3:58, hr < 172, pauze 2 min (wandelen mag)'],
    ['wo', '10 km rustig'],
    ['do', '8 km met 3 km op 4:00'],
    ['vr', '6 km rustig + 4×20 s versnellingen, extra koolhydraten'],
    ['za', 'Marathon, 2:48 (3:59/km)', true],
    ['zo', 'Rust'],
  ]],
];

export const DOUBLES: Record<number, Partial<Record<Weekday, number>>> = {
  8: { zo: 6 },
  11: { wo: 3, zo: 7 },
  12: { wo: 7, zo: 8 },
  13: { wo: 8, zo: 10 },
};

export const PLAN: PlanWeek[] = ROWS.map(([number, start, km, isApproximate, sessions]) => ({
  number,
  start,
  km,
  isApproximate,
  sessions: sessions.map(([day, text, isRace]) => ({ day, text, isRace })),
}));

export const WEEK_PHILOSOPHY = 'Volume is de motor: vijf dagen rustig op 5:00–5:20, zo langzaam dat er energie overblijft om veel te lopen. Daaromheen twee drempeldagen net onder de drempel: dinsdag alleen en donderdag met de groep, beide op 3:52–3:58 en op hartslag gestuurd: onder 172, net onder de drempel (LTHR ~175). Loopt de hartslag op, dan gaat het tempo omlaag, niet andersom. Zaterdag is de lange duurloop van 26–32 km: uithouding, gels oefenen, en richting maart steeds meer marathontempo in vermoeide benen. Versnellingen houden de loopstijl soepel, en kracht voor kuiten en heupen houdt het volume blessurevrij. Na de piek van 135 km volgen twee weken taper. Bij twijfel wint volume het van intensiteit.';

export const STRENGTH_LAST_DATE = '2027-03-08';

export const STRENGTH_DAYS = 'za of zo (na de lange duurloop) en ma, thuis of waar je bent, ~20 min, geen materiaal';

export const CALF_GOAL = {
  reps: 25,
  test: 'Calf raise op één been, gestrekte knie, lichaamsgewicht, volledige range, per been',
  why: 'Kuitcapaciteit voor de marathon; links moet gelijk zijn aan rechts.',
};

export const STRENGTH_ROUTINE: string[] = [
  'Calf raise op één been, gestrekte knie: 3×max, +1 rep per sessie tot 25',
  'Calf raise op één been, gebogen knie (soleus): 3×max, +1 rep per sessie tot 25',
  'Split squat: 3×12 per been',
  'Glute bridge op één been: 3×12 per been',
  'RDL op één been: 3×10 per been',
  'Side plank: 2×30 s per kant',
];
