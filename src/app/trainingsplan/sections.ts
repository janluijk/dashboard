export type SectionSpec = {
  id: string;
  index: string;
  label: string;
};

export const SECTIONS: SectionSpec[] = [
  { id: 'vandaag', index: '00', label: 'Vandaag' },
  { id: 'week', index: '01', label: 'Deze week' },
  { id: 'volume', index: '02', label: 'Volume' },
  { id: 'weken', index: '03', label: '12 weken' },
  { id: 'eten', index: '04', label: 'Eten' },
  { id: 'slaap', index: '05', label: 'Slaap & herstel' },
  { id: 'kracht', index: '06', label: 'Kracht' },
  { id: 'tempo', index: '07', label: "Tempo's" },
  { id: 'sleutelsessies', index: '08', label: 'Sleutelsessies' },
];

export function sectionById(id: string): SectionSpec {
  return SECTIONS.find((section) => section.id === id) ?? SECTIONS[0];
}
