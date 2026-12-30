// Writes the date of the last change of each public page: node scripts/dates.mjs
// A page keeps its date while its text is the same. A page with a new text gets the date of today.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import DATES from '../lib/page-dates.js';
import { pages } from '../lib/pages.js';
import { STORY } from '../lib/site.ts';

const FILE = new URL('../lib/page-dates.js', import.meta.url),
  HEAD = fs.readFileSync(FILE, 'utf8').split('\n')[0],
  // The pages with a text in a source file. "lists" selects the pages that they show by name.
  SOURCES = {
    '/': { files: ['app/page.tsx', 'components/Questions.tsx'], lists: () => true },
    '/class': { files: ['app/class/page.tsx'], lists: p => p.kind !== 'part' },
    [STORY]: { files: ['app/how-it-was-built/page.tsx'], lists: () => false }
  };
const stamp = text => createHash('sha256').update(text).digest('hex').slice(0, 12);
const read = file => fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

/** A short number for each page. It changes when the text of the page changes. */
export function stamps() {
  const names = lists => JSON.stringify(pages.filter(lists).map(p => p.heading)),
    files = Object.entries(SOURCES).map(([path, { files, lists }]) => [
      path,
      stamp(files.map(read).join('') + names(lists))
    ]),
    data = pages.map(p => [p.path, stamp(JSON.stringify({ ...p, date: undefined }))]);
  return Object.fromEntries([...files, ...data]);
}

/** The pages with a text that is newer than their date. */
export const stale = () =>
  Object.entries(stamps())
    .filter(([path, now]) => DATES[path]?.stamp !== now)
    .map(([path]) => path);

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const today = new Date().toISOString().slice(0, 10),
    lines = Object.entries(stamps()).map(([path, now]) => {
      const date = DATES[path]?.stamp === now ? DATES[path].date : today;
      return `  '${path}': { stamp: '${now}', date: '${date}' }`;
    });
  fs.writeFileSync(FILE, `${HEAD}\nconst DATES = {\n${lines.join(',\n')}\n};\nexport default DATES;\n`);
  console.log(`${stale().length} pages have a new date.`);
}
