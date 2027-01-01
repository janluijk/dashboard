export function GET() {
  return Response.json(
    {
      name: 'Melissa',
      short_name: 'Melissa',
      description: 'To-do noteren en je dag zien, ook zonder pc.',
      start_url: '/melissa',
      scope: '/melissa',
      display: 'standalone',
      background_color: '#111111',
      theme_color: '#111111',
      icons: [{ src: '/melissa/icoon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
    },
    { headers: { 'content-type': 'application/manifest+json' } },
  );
}
