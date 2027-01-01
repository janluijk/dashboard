export type Project = {
  slug: string;
  title: string;
  description: string;
  isPrivate: boolean;
  isLive: boolean;
  /** Served by another deployment (src/lib/zones.ts): plain <a>, live only when its env var is set. */
  isZone?: boolean;
};

export const PROJECTS: Project[] = [
  {
    slug: 'todo',
    title: 'To-do',
    description: 'Vandaag, op volgorde. De rest staat op later.',
    isPrivate: true,
    isLive: true,
    isZone: true,
  },
  {
    slug: 'inrichting',
    title: 'Inrichting',
    description: 'Woonkamer en zolder in 3D, op maat.',
    isPrivate: true,
    isLive: true,
    isZone: true,
  },
  {
    slug: 'melissa',
    title: 'Melissa',
    description: 'Snel een to-do noteren en je dag zien, ook zonder pc.',
    isPrivate: true,
    isLive: true,
  },
  {
    slug: 'ide',
    title: 'IDE',
    description: 'Melissa en de werkers op je pc, als die aanstaat.',
    isPrivate: true,
    isLive: true,
  },
  {
    slug: 'stafkaart',
    title: 'Stafkaart',
    description: 'Een tabel van je run, klaar voor Strava.',
    isPrivate: true,
    isLive: true,
  },
  {
    slug: 'hardlopen',
    title: 'Hardlopen',
    description: 'Wat ik weet over sneller worden op 5 tot 42,2 km.',
    isPrivate: true,
    isLive: true,
  },
  {
    slug: 'trainingsplan',
    title: 'Trainingsplan',
    description: '15 weken naar de marathon, naast wat ik echt liep.',
    isPrivate: true,
    isLive: true,
  },
  {
    slug: 'album',
    title: 'Album van de week',
    description: 'Elke week één album voor de vijf, met cijfers.',
    isPrivate: true,
    isLive: true,
  },
];
