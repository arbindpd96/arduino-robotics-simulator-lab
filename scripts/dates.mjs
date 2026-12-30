// Writes the date of the last change of each public page: node scripts/dates.mjs
// A page keeps its date while its text is the same. A page with a new text gets the date of today.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as catalog from '../lib/catalog.ts';
import DATES from '../lib/page-dates.js';
import { pages } from '../lib/pages.js';
import { STORY } from '../lib/site.ts';

const { BUILD_LEVELS, builds, challenges, examples, lessons, LEVELS } = catalog,
  FILE = new URL('../lib/page-dates.js', import.meta.url),
  HEAD = fs.readFileSync(FILE, 'utf8').split('\n')[0],
  // The pages with a text in a source file, and the data that they show. A new version number is not a new text.
  SOURCES = {
    '/': { files: ['app/page.tsx', 'components/Questions.tsx'], data: [catalog, pages.map(p => p.path)] },
    '/class': { files: ['app/class/page.tsx'], data: { BUILD_LEVELS, builds, challenges, examples, lessons, LEVELS } },
    [STORY]: { files: ['app/how-it-was-built/page.tsx'], data: [] }
  };
const stamp = text => createHash('sha256').update(text).digest('hex').slice(0, 12);
const read = file => fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

/** A short number for each page. It changes when the text of the page changes. */
export function stamps() {
  const files = Object.entries(SOURCES).map(([path, { files, data }]) => [
      path,
      stamp(files.map(read).join('') + JSON.stringify(data))
    ]),
    data = pages.map(p => [p.path, stamp(JSON.stringify({ ...p, date: undefined }))]);
  return Object.fromEntries([...files, ...data]);
}

/** The date of today at this place, for example 2026-12-30. */
function today() {
  const now = new Date();
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(n => String(n).padStart(2, '0')).join('-');
}

/** The pages with a text that is newer than their date. */
export const stale = () =>
  Object.entries(stamps())
    .filter(([path, now]) => DATES[path]?.stamp !== now)
    .map(([path]) => path);

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const lines = Object.entries(stamps()).map(([path, now]) => {
    const date = DATES[path]?.stamp === now ? DATES[path].date : today();
    return `  '${path}': { stamp: '${now}', date: '${date}' }`;
  });
  fs.writeFileSync(FILE, `${HEAD}\nconst DATES = {\n${lines.join(',\n')}\n};\nexport default DATES;\n`);
  console.log(`${stale().length} pages have a new date.`);
}
