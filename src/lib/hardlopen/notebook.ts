import { readFile } from 'fs/promises';
import { join } from 'path';
import { marked } from 'marked';

export type Claim = { title: string; status: string; html: string };
export type Section = { title: string; html: string };
export type Notebook = { introHtml: string; claims: Claim[]; sections: Section[] };

const STATUS_LINE = /^\s*- Status:\s*(.+)\s*$/;
const HTML_COMMENT = /<!--[\s\S]*?-->/g;

function toHtml(markdown: string): string {
  return marked.parse(markdown, { async: false });
}

export async function loadNotebook(): Promise<Notebook> {
  const source = await readFile(join(process.cwd(), 'content/hardlopen.md'), 'utf8');
  const [intro, ...chunks] = source.replace(HTML_COMMENT, '').split(/^## /m);
  const claims: Claim[] = [];
  const sections: Section[] = [];
  for (const chunk of chunks) {
    const [heading, ...lines] = chunk.split(/\r?\n/);
    const firstIndex = lines.findIndex((line) => line.trim() !== '');
    const status = firstIndex >= 0 ? STATUS_LINE.exec(lines[firstIndex]) : null;
    if (status) {
      claims.push({ title: heading.trim(), status: status[1].toLowerCase(), html: toHtml(lines.slice(firstIndex + 1).join('\n')) });
      continue;
    }
    sections.push({ title: heading.trim(), html: toHtml(lines.join('\n')) });
  }
  return { introHtml: toHtml(intro.replace(/^# .*$/m, '')), claims, sections };
}
