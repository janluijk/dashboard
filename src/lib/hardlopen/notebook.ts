import { readFile } from 'fs/promises';
import { join } from 'path';
import { marked } from 'marked';

export type Claim = {
  id: string;
  title: string;
  status: string;
  confidence: string;
  since: string;
  revised: string;
  html: string;
};

export type Section = {
  title: string;
  html: string;
};

export type Notebook = {
  introHtml: string;
  claims: Claim[];
  sections: Section[];
  lastRevised: string | null;
};

const CLAIM_HEADING = /^(S\d+)\s+(.+)$/;
const META_LINE = /^- (Status|Zekerheid|Sinds|Herzien):\s*(.+)$/;
const HTML_COMMENT = /<!--[\s\S]*?-->/g;

function toHtml(markdown: string): string {
  return marked.parse(markdown, { async: false });
}

function readMeta(lines: string[]): { meta: Map<string, string>; body: string } {
  const meta = new Map<string, string>();
  let index = 0;
  for (; index < lines.length; index++) {
    const line = lines[index].trim();
    const isBlank = line === '';
    if (isBlank) {
      continue;
    }
    const match = META_LINE.exec(line);
    if (!match) {
      break;
    }
    meta.set(match[1], match[2].trim());
  }
  return { meta, body: lines.slice(index).join('\n') };
}

function toClaim(id: string, title: string, lines: string[]): Claim {
  const { meta, body } = readMeta(lines);
  return {
    id,
    title,
    status: (meta.get('Status') ?? 'open').toLowerCase(),
    confidence: (meta.get('Zekerheid') ?? '').toLowerCase(),
    since: meta.get('Sinds') ?? '',
    revised: meta.get('Herzien') ?? meta.get('Sinds') ?? '',
    html: toHtml(body),
  };
}

export async function loadNotebook(): Promise<Notebook> {
  const source = await readFile(join(process.cwd(), 'content/hardlopen.md'), 'utf8');
  const [intro, ...chunks] = source.replace(HTML_COMMENT, '').split(/^## /m);
  const claims: Claim[] = [];
  const sections: Section[] = [];
  for (const chunk of chunks) {
    const [heading, ...lines] = chunk.split(/\r?\n/);
    const claimMatch = CLAIM_HEADING.exec(heading.trim());
    if (claimMatch) {
      claims.push(toClaim(claimMatch[1], claimMatch[2], lines));
      continue;
    }
    sections.push({ title: heading.trim(), html: toHtml(lines.join('\n')) });
  }
  const introBody = intro.replace(/^# .*$/m, '');
  const revisions = claims.map((c) => c.revised).filter((d) => d !== '').sort();
  return {
    introHtml: toHtml(introBody),
    claims,
    sections,
    lastRevised: revisions.at(-1) ?? null,
  };
}
