// Reads the HTML that the server sends, as a search engine does. It needs the address of a server that runs.
import { dateOf } from '../lib/dates.js';
import { linksOf, pageAt, pages } from '../lib/pages.js';
import { ABOUT, ARTICLE, AUTHOR, NAME, STORY } from '../lib/site.ts';

const LINKS = ['lesson', 'build', 'challenge', 'example', 'part'];
const isAuthor = who => who?.name === AUTHOR.name && who.url === AUTHOR.url;
const count = (html, find) => html.match(find)?.length ?? 0;
const plain = html =>
  html
    .replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ');
const graphOf = html =>
  [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].flatMap(
    m => JSON.parse(m[1])['@graph']
  );

function faults(path, html) {
  const bad = [],
    need = (v, text) => v || bad.push(`${path}: ${text}`),
    text = plain(html),
    graph = graphOf(html),
    type = name => graph.find(g => [g['@type']].flat().includes(name));
  need(count(html, /<h1[ >]/g) === 1, 'the page does not have one h1');
  if (path === '/') {
    const app = type('WebApplication'),
      site = type('WebSite');
    need(app?.isAccessibleForFree && app.applicationCategory === 'EducationalApplication', 'no WebApplication');
    need(site?.name === NAME && site.url.endsWith('/'), 'no WebSite with the name of the website');
    need(
      LINKS.every(kind => html.includes(`href="/${kind}/`)),
      'no links to each kind of page'
    );
    for (const link of ['/class', STORY, AUTHOR.url, ABOUT])
      need(html.includes(`href="${link}"`), `no link to ${link}`);
    need(text.includes(`Built by ${AUTHOR.name}`), 'the author is not in the text');
    need(count(text, new RegExp(NAME, 'g')) >= 3, 'the name of the website is not in the text');
    need(isAuthor(app?.author), 'the author is not in the search data');
    need(app?.dateModified === dateOf(path) && /^\d+\.\d+\.\d+$/.test(app.softwareVersion), 'no date or version');
    need(html.length < 300000, `the HTML has ${html.length} characters`);
    return bad;
  }
  if (path === '/class' || path === STORY) {
    need(text.length > 1500, `only ${text.length} characters of text`);
    need(type('BreadcrumbList')?.itemListElement.length === 2, 'no BreadcrumbList');
    need(/<meta name="description" content="[^"]{70,155}"/.test(html), 'no description');
    need(!/<meta name="robots" content="[^"]*noindex/.test(html), 'the page is not in the search index');
    if (path === STORY) {
      const article = type('Article');
      need(isAuthor(type('TechArticle')?.author), 'the author is not in the search data');
      need(article?.dateModified === dateOf(path) && article.datePublished <= article.dateModified, 'no dates');
      need(html.includes(`<time dateTime="${dateOf(path)}">`), 'the date is not in the text');
      need(html.includes(`href="${ARTICLE}"`), 'no link to the full article');
      need(!/[\u2013\u2014]/.test(text), 'the text has a long dash');
    }
    return bad;
  }
  const page = pageAt(path);
  if (!page) return [`${path}: no content`];
  const { previous, next, related } = linksOf(page),
    crumbs = type('BreadcrumbList')?.itemListElement ?? [],
    lesson = type('LearningResource'),
    lines = [
      page.heading,
      page.facts,
      ...page.intro,
      ...page.lists.flatMap(l => [l.title, ...l.items]),
      ...page.parts.map(p => p.name),
      ...(page.steps?.items.flatMap(s => [s.title, s.why ?? '']) ?? []),
      ...page.terms.flatMap(t => t.items.map(i => i.say)),
      ...(page.wires ?? [])
    ],
    to = [previous, next, ...related, ...page.parts, ...page.links.flatMap(l => l.to)].filter(Boolean);
  need(text.length > 700, `only ${text.length} characters of text`);
  for (const t of lines) need(text.includes(t), `the text "${t}" is missing`);
  for (const p of to) need(html.includes(`href="${p.path}"`), `no link to ${p.path}`);
  need(crumbs.length === 3 && crumbs[2].item.endsWith(path), 'no BreadcrumbList');
  for (const c of crumbs) need(text.includes(c.name), `"${c.name}" is not in the visible text`);
  need(!!lesson === (page.kind === 'lesson'), 'LearningResource is not correct');
  for (const t of lesson?.teaches ?? []) need(text.includes(t), `"${t}" is not in the visible text`);
  need(!lesson || (lesson.dateModified === page.date && isAuthor(lesson.publisher)), 'no date or no publisher');
  need(text.includes(`Built by ${AUTHOR.name}`), 'the author is not in the text');
  need(html.includes(`<time dateTime="${page.date}">`), 'the date is not in the text');
  need(!!page.wires === html.includes('<h2>Connections</h2>'), 'the connections are not correct');
  need(!!page.sketch === html.includes('<h2>The sketch</h2>'), 'the sketch is not correct');
  need(
    !page.sketch || text.includes(plain(page.sketch.split('\n')[0]).trim()),
    'the first line of the sketch is missing'
  );
  need(!page.picture || html.includes(`src="${page.picture.src}"`), 'no picture');
  need(!/[\u2013\u2014]/.test(text), 'the text has a long dash');
  return bad;
}

/** The pictures of the pages are files of the server. Returns the faults. */
async function pictureFaults(server) {
  const files = [...new Set(pages.flatMap(p => (p.picture ? [p.picture.src] : [])))],
    answers = await Promise.all(files.map(file => fetch(server + file)));
  return answers.flatMap((answer, i) =>
    answer.ok && answer.headers.get('content-type') === 'image/svg+xml' ? [] : [`${files[i]}: no picture`]
  );
}

/** The map for AI assistants has each page of the sitemap. Returns the faults. */
async function mapFaults(server, paths) {
  const answer = await fetch(server + '/llms.txt'),
    text = await answer.text();
  if (!answer.ok || !answer.headers.get('content-type').startsWith('text/plain')) return ['/llms.txt: no text file'];
  return [
    ...(text.startsWith(`# ${NAME}\n\n> ${NAME} is `) ? [] : ['/llms.txt: no name and summary']),
    ...(/undefined|\[\]\(|\]\(\)/.test(text) ? ['/llms.txt: an empty value'] : []),
    ...paths.filter(path => !new RegExp(`\\]\\(https?://[^/)]+${path}\\)`).test(text)).map(p => `/llms.txt: no ${p}`)
  ];
}

/** Reads all addresses of the sitemap. */
export async function checkPages(server) {
  const map = await (await fetch(server + '/sitemap.xml')).text(),
    paths = [...map.matchAll(/<loc>(.*?)<\/loc>/g)].map(m => new URL(m[1]).pathname),
    dates = [...map.matchAll(/<lastmod>(.*?)<\/lastmod>/g)].map(m => m[1]),
    titles = new Set(),
    bad = [];
  if (!paths.includes('/class') || paths.includes('/class/review')) bad.push('the class pages are not correct');
  if (!paths.includes(STORY)) bad.push(`${STORY} is not in the sitemap`);
  if (paths.length < 90) bad.push(`the sitemap has only ${paths.length} pages`);
  if (new Set(paths).size !== paths.length) bad.push('the sitemap has an address two times');
  if (dates.length !== paths.length || paths.some((path, i) => dates[i] !== dateOf(path)))
    bad.push('the sitemap does not have the date of each page');
  await Promise.all(
    paths.map(async path => {
      const answer = await fetch(server + path),
        html = await answer.text();
      if (!answer.ok) bad.push(`${path}: status ${answer.status}`);
      else bad.push(...faults(path, html));
      titles.add(/<title>(.*?)<\/title>/.exec(html)?.[1]);
    })
  );
  if (titles.size !== paths.length) bad.push('two pages have the same title');
  bad.push(...(await pictureFaults(server)), ...(await mapFaults(server, paths)));
  if (bad.length) throw new Error(bad.join(' | '));
}
