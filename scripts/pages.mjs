// Reads the HTML that the server sends, as a search engine does. It needs the address of a server that runs.
import { linksOf, pageAt } from '../lib/pages.js';
import { ABOUT, ARTICLE, AUTHOR, STORY } from '../lib/site.ts';

const LINKS = ['lesson', 'build', 'challenge', 'example'];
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
    type = name => graph.find(g => g['@type'] === name);
  need(count(html, /<h1[ >]/g) === 1, 'the page does not have one h1');
  if (path === '/') {
    const app = type('WebApplication');
    need(app?.isAccessibleForFree && app.applicationCategory === 'EducationalApplication', 'no WebApplication');
    need(
      LINKS.every(kind => html.includes(`href="/${kind}/`)),
      'no links to each kind of page'
    );
    for (const link of ['/class', STORY, AUTHOR.url, ABOUT])
      need(html.includes(`href="${link}"`), `no link to ${link}`);
    need(text.includes(`Built by ${AUTHOR.name}`), 'the author is not in the text');
    need(isAuthor(app?.author), 'the author is not in the search data');
    need(html.length < 300000, `the HTML has ${html.length} characters`);
    return bad;
  }
  if (path === '/class' || path === STORY) {
    need(text.length > 1500, `only ${text.length} characters of text`);
    need(type('BreadcrumbList')?.itemListElement.length === 2, 'no BreadcrumbList');
    need(/<meta name="description" content="[^"]{70,155}"/.test(html), 'no description');
    need(!/<meta name="robots" content="[^"]*noindex/.test(html), 'the page is not in the search index');
    if (path === STORY) {
      need(isAuthor(type('TechArticle')?.author), 'the author is not in the search data');
      need(html.includes(`href="${ARTICLE}"`), 'no link to the full article');
      need(!/[\u2013\u2014]/.test(text), 'the text has a long dash');
    }
    return bad;
  }
  const page = pageAt(path);
  if (!page) return [`${path}: no content`];
  const { previous, next, related } = linksOf(page),
    crumbs = type('BreadcrumbList')?.itemListElement ?? [],
    lesson = type('LearningResource');
  need(text.length > 700, `only ${text.length} characters of text`);
  for (const t of [page.heading, ...page.intro, ...page.parts.map(p => p.name), ...page.steps.items.map(s => s.title)])
    need(text.includes(t), `the text "${t}" is missing`);
  for (const p of [previous, next, ...related].filter(Boolean))
    need(html.includes(`href="${p.path}"`), `no link to ${p.path}`);
  need(crumbs.length === 3 && crumbs[2].item.endsWith(path), 'no BreadcrumbList');
  for (const c of crumbs) need(text.includes(c.name), `"${c.name}" is not in the visible text`);
  need(!!lesson === (page.kind === 'lesson'), 'LearningResource is not correct');
  for (const t of lesson?.teaches ?? []) need(text.includes(t), `"${t}" is not in the visible text`);
  return bad;
}

/** Reads all addresses of the sitemap. */
export async function checkPages(server) {
  const map = await (await fetch(server + '/sitemap.xml')).text(),
    paths = [...map.matchAll(/<loc>(.*?)<\/loc>/g)].map(m => new URL(m[1]).pathname),
    titles = new Set(),
    bad = [];
  if (!paths.includes('/class') || paths.includes('/class/review')) bad.push('the class pages are not correct');
  if (!paths.includes(STORY)) bad.push(`${STORY} is not in the sitemap`);
  if (paths.length < 60) bad.push(`the sitemap has only ${paths.length} pages`);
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
  if (bad.length) throw new Error(bad.join(' | '));
}
