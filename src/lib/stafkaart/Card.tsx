import type { CardData, Row } from './card-data';

export const CARD_WIDTH = 1080;
export const CARD_HEIGHT = 1080;

const PAPER = '#121212';
const HEAD = '#1d1d1d';
const INK = '#e9e9e4';
const MUTED = '#8f8f8f';
const GRID = '#353535';
const ACCENT = '#fc4c02';

const PAD = 88;
const INNER_WIDTH = CARD_WIDTH - PAD * 2;
const TABLE_GAP = 64;
const HEAD_HEIGHT = 84;
const OUTER_RULE = 2;
const CELL_PAD = 18;
const MAX_ROW_HEIGHT = 84;
const SPLITS_PER_GROUP = 14;
const REPS_PER_GROUP = 24;
const GROUP_GAP = 40;
const MONO_ADVANCE = 0.6;

type Cell = { main: string; extra: string };
type Column = { label: string; unit: string; weight: number; isRight: boolean; isIndex: boolean; value: (row: Row, index: number) => Cell };

function titleSize(title: string): number {
  const isShort = title.length <= 10;
  if (isShort) {
    return 128;
  }
  const isMedium = title.length <= 15;
  if (isMedium) {
    return 96;
  }
  return 72;
}

function columns(data: CardData): Column[] {
  const index: Column = { label: data.isInterval ? '#' : 'Km', unit: '', weight: 0.5, isRight: false, isIndex: true, value: (_, i) => ({ main: String(i + 1), extra: '' }) };
  const distance: Column = { label: 'Afstand', unit: 'm', weight: 1, isRight: true, isIndex: false, value: (r) => ({ main: r.distance, extra: '' }) };
  const paceWithTime: Column = { label: 'Tempo', unit: 'min/km (tijd)', weight: 2.3, isRight: true, isIndex: false, value: (r) => ({ main: `${r.pace}/km`, extra: `(${r.time})` }) };
  const pace: Column = { label: 'Tempo', unit: 'min/km', weight: 1.6, isRight: true, isIndex: false, value: (r) => ({ main: `${r.pace}/km`, extra: '' }) };
  const hr: Column = { label: data.isInterval ? 'Eind-HR' : 'HR', unit: 'bpm', weight: 0.9, isRight: true, isIndex: false, value: (r) => ({ main: r.hr, extra: '' }) };
  return data.isInterval ? [index, distance, paceWithTime, hr] : [index, pace, hr];
}

function groupCount(data: CardData): number {
  const perGroup = data.isInterval ? REPS_PER_GROUP : SPLITS_PER_GROUP;
  return Math.max(1, Math.ceil(data.rows.length / perGroup));
}

function rowSpace(data: CardData): number {
  return CARD_HEIGHT - PAD * 2 - titleSize(data.title) - TABLE_GAP - HEAD_HEIGHT - OUTER_RULE * 2;
}

function fittingFont(data: CardData, cols: Column[], groupWidth: number): number {
  const totalWeight = cols.reduce((sum, c) => sum + c.weight, 0);
  const limits = cols.map((column) => {
    const width = (groupWidth * column.weight) / totalWeight - CELL_PAD * 2;
    const chars = Math.max(...data.rows.map((row, i) => {
      const cell = column.value(row, i);
      return cell.main.length + cell.extra.length + (cell.extra ? 1 : 0);
    }));
    return width / (chars * MONO_ADVANCE);
  });
  return Math.min(...limits);
}

function Title({ title }: { title: string }) {
  const parts = title.split('×');
  return (
    <div style={{ display: 'flex', fontFamily: 'STIX Two Text', fontSize: titleSize(title), lineHeight: 1, height: titleSize(title), letterSpacing: -1 }}>
      {parts.map((part, i) => (
        <div key={i} style={{ display: 'flex' }}>
          {i > 0 && <span style={{ color: ACCENT, margin: '0 18px' }}>×</span>}
          <span>{part.trim()}</span>
        </div>
      ))}
    </div>
  );
}

function Table({ data }: { data: CardData }) {
  const cols = columns(data);
  const groups = groupCount(data);
  const perGroup = Math.ceil(data.rows.length / groups);
  const rowHeight = Math.min(MAX_ROW_HEIGHT, rowSpace(data) / perGroup);
  const width = (INNER_WIDTH - GROUP_GAP * (groups - 1)) / groups;
  const font = Math.floor(Math.min(40, rowHeight * 0.5, fittingFont(data, cols, width)));
  const headFont = groups > 1 ? 15 : 18;
  const indexed = data.rows.map((row, index) => ({ row, index }));
  const grouped = Array.from({ length: groups }, (_, g) => indexed.slice(g * perGroup, (g + 1) * perGroup));
  const cell = (column: Column, isLast: boolean) => ({
    display: 'flex',
    alignItems: 'center',
    justifyContent: column.isRight ? 'flex-end' : 'flex-start',
    flex: column.weight,
    height: '100%',
    padding: `0 ${CELL_PAD}px`,
    borderRight: isLast ? 'none' : `1px solid ${GRID}`,
  });
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: GROUP_GAP, marginTop: TABLE_GAP }}>
      {grouped.map((rows, g) => (
        <div key={g} style={{ display: 'flex', flexDirection: 'column', width, border: `${OUTER_RULE}px solid ${MUTED}` }}>
          <div style={{ display: 'flex', height: HEAD_HEIGHT, background: HEAD, borderBottom: `${OUTER_RULE}px solid ${ACCENT}`, fontSize: headFont, letterSpacing: 1.5, textTransform: 'uppercase' }}>
            {cols.map((column, c) => (
              <div key={column.label} style={{ ...cell(column, c === cols.length - 1), flexDirection: 'column', alignItems: column.isRight ? 'flex-end' : 'flex-start', justifyContent: 'center' }}>
                <span style={{ fontWeight: 600, color: ACCENT }}>{column.label}</span>
                <span style={{ color: MUTED, height: headFont * 1.3, textTransform: 'none', letterSpacing: 0 }}>{column.unit}</span>
              </div>
            ))}
          </div>
          {rows.map(({ row, index }, r) => (
            <div key={index} style={{ display: 'flex', height: rowHeight, fontSize: font, borderBottom: r === rows.length - 1 ? 'none' : `1px solid ${GRID}` }}>
              {cols.map((column, c) => {
                const value = column.value(row, index);
                return (
                  <div key={column.label} style={{ ...cell(column, c === cols.length - 1), color: column.isIndex ? MUTED : INK }}>
                    <span>{value.main}</span>
                    {value.extra && <span style={{ color: MUTED, marginLeft: font * MONO_ADVANCE }}>{value.extra}</span>}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

export function Card({ data }: { data: CardData }) {
  return (
    <div style={{ width: CARD_WIDTH, height: CARD_HEIGHT, display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: PAD, background: PAPER, color: INK, fontFamily: 'IBM Plex Mono' }}>
      <Title title={data.title} />
      <Table data={data} />
    </div>
  );
}
