export type OutlookWeek = {
  start: string;
  label: string;
  kmLow: number | null;
  kmHigh: number | null;
};

export const OUTLOOK_WEEKS: OutlookWeek[] = [
  { start: '2027-03-01', label: 'Piek', kmLow: 130, kmHigh: 140 },
  { start: '2027-03-08', label: 'Taper', kmLow: null, kmHigh: null },
  { start: '2027-03-15', label: 'Taper', kmLow: null, kmHigh: null },
];
