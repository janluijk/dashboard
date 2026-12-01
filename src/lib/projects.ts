export type Project = {
  slug: string;
  title: string;
  description: string;
  isPrivate: boolean;
  isLive: boolean;
};

export const PROJECTS: Project[] = [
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
    isPrivate: false,
    isLive: true,
  },
];
