import { readFile } from 'fs/promises';
import { join } from 'path';
import { ImageResponse } from 'next/og';
import { Card, CARD_HEIGHT, CARD_WIDTH } from './Card';
import type { CardData } from './card-data';

async function loadFont(file: string): Promise<Buffer> {
  return readFile(join(process.cwd(), 'assets/fonts', file));
}

export async function renderCard(data: CardData): Promise<ImageResponse> {
  const [serif, mono, monoBold] = await Promise.all([
    loadFont('stix-two-text-latin-400-normal.ttf'),
    loadFont('ibm-plex-mono-latin-400-normal.ttf'),
    loadFont('ibm-plex-mono-latin-600-normal.ttf'),
  ]);
  return new ImageResponse(<Card data={data} />, {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    fonts: [
      { name: 'STIX Two Text', data: serif, weight: 400, style: 'normal' },
      { name: 'IBM Plex Mono', data: mono, weight: 400, style: 'normal' },
      { name: 'IBM Plex Mono', data: monoBold, weight: 600, style: 'normal' },
    ],
    headers: { 'Cache-Control': 'private, max-age=300' },
  });
}
