const ICOON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="112" fill="#111111"/><circle cx="256" cy="256" r="150" fill="#fc4c02" opacity="0.18"/><circle cx="256" cy="256" r="96" fill="#fc4c02"/><path d="M206 258l34 34 68-72" fill="none" stroke="#fff" stroke-width="30" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

export function GET() {
  return new Response(ICOON, { headers: { 'content-type': 'image/svg+xml', 'cache-control': 'public, max-age=86400' } });
}
