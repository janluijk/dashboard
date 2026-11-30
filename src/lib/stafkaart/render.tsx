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
    loadFont('young-serif-latin-400-normal.ttf'),
    loadFont('overpass-mono-latin-400-normal.ttf'),
    loadFont('overpass-mono-latin-700-normal.ttf'),
  ]);
  return new ImageResponse(<Card data={data} />, {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    fonts: [
      { name: 'Young Serif', data: serif, weight: 400, style: 'normal' },
      { name: 'Overpass Mono', data: mono, weight: 400, style: 'normal' },
      { name: 'Overpass Mono', data: monoBold, weight: 700, style: 'normal' },
    ],
    headers: { 'Cache-Control': 'private, max-age=300' },
  });
}
