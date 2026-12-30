// The text of a public page. A page with a workbench shows it below the workbench.
import Link from 'next/link';
import type { ReactNode } from 'react';
import JsonLd from '@/components/JsonLd';
import { longDate } from '@/lib/dates.js';
import { linksOf, pageAt, type Page } from '@/lib/pages.js';
import { AUTHOR, NAME, SITE } from '@/lib/site';
import { aboutStyle } from './aboutStyle';

type Target = { path: string; name: string; label?: string };

const Block = ({ title, children }: { title: string; children: ReactNode }) => (
  <section>
    <h2>{title}</h2>
    {children}
  </section>
);
const Items = ({ items }: { items: string[] }) => (
  <ul>
    {items.map(t => (
      <li key={t}>{t}</li>
    ))}
  </ul>
);
const Links = ({ to }: { to: Target[] }) => (
  <ul className="about-links">
    {to.map(({ path, name, label }) => (
      <li key={path}>
        <Link href={path} prefetch={false}>
          {label ? `${label}: ${name}` : name}
        </Link>
      </li>
    ))}
  </ul>
);
const Picture = ({ picture, lazy }: { picture: NonNullable<Page['picture']>; lazy?: boolean }) => (
  // eslint-disable-next-line @next/next/no-img-element
  <img
    className={picture.title ? 'about-diagram' : 'about-drawing'}
    src={picture.src}
    width={picture.width}
    height={picture.height}
    alt={picture.alt}
    loading={lazy ? 'lazy' : undefined}
  />
);

const crumbs = (page: Page) => [{ name: 'Home', path: '/' }, page.group, { name: page.name, path: page.path }];
const structured = (page: Page) => [
  {
    '@type': 'BreadcrumbList',
    itemListElement: crumbs(page).map(({ name, path }, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name,
      item: SITE + path
    }))
  },
  ...(page.kind === 'lesson'
    ? [
        {
          '@type': 'LearningResource',
          name: page.heading,
          description: page.intro[0],
          url: SITE + page.path,
          image: `${SITE}/og/${page.card}.png`,
          learningResourceType: 'Lesson',
          teaches: page.teaches,
          timeRequired: `PT${page.minutes}M`,
          inLanguage: 'en',
          isAccessibleForFree: true,
          dateModified: page.date,
          publisher: AUTHOR,
          isPartOf: { '@type': 'WebApplication', name: NAME, url: SITE }
        }
      ]
    : [])
];

export default function About({ path }: { path: string }) {
  const page = pageAt(path);
  if (!page) return null;
  const { previous, next, related } = linksOf(page),
    { picture } = page,
    links = [
      ...(page.helps.length ? [{ title: 'Lessons that help', to: page.helps }] : []),
      ...page.links,
      { title: 'Related pages', to: related }
    ];
  return (
    <article id="about" className="about">
      <style dangerouslySetInnerHTML={{ __html: aboutStyle }} />
      <nav aria-label="Breadcrumb">
        <ol className="about-crumbs">
          {crumbs(page).map(({ name, path }) => (
            <li key={path}>
              {path === page.path ? (
                <span aria-current="page">{name}</span>
              ) : (
                <Link href={path} prefetch={false}>
                  {name}
                </Link>
              )}
            </li>
          ))}
        </ol>
      </nav>
      <header>
        <h1>{page.heading}</h1>
        {page.intro.map(t => (
          <p key={t}>{t}</p>
        ))}
        <p className="about-facts">{page.facts}</p>
        {picture && !picture.title && <Picture picture={picture} />}
      </header>
      <div className="about-blocks">
        {page.lists.map(({ title, items }) => (
          <Block key={title} title={title}>
            <Items items={items} />
          </Block>
        ))}
        {page.parts.length > 0 && (
          <Block title="Parts">
            <ul>
              {page.parts.map(p => (
                <li key={p.kind}>
                  {p.count} ×{' '}
                  <Link href={p.path} prefetch={false}>
                    {p.name}
                  </Link>
                </li>
              ))}
            </ul>
          </Block>
        )}
        {page.wires && (
          <Block title="Connections">
            <Items items={page.wires} />
          </Block>
        )}
        {page.steps && (
          <Block title={page.steps.title}>
            <ol>
              {page.steps.items.map(({ title, text, why }) => (
                <li key={title}>
                  {text ? <strong>{title}</strong> : title}
                  {text && <p>{text}</p>}
                  {why && <p className="about-why">{why}</p>}
                </li>
              ))}
            </ol>
          </Block>
        )}
        {page.terms.map(({ title, items }) => (
          <Block key={title} title={title}>
            <dl>
              {items.map(({ word, say }) => (
                <div key={word}>
                  <dt>{word}</dt>
                  <dd>{say}</dd>
                </div>
              ))}
            </dl>
          </Block>
        ))}
        {links.map(({ title, to }) => (
          <Block key={title} title={title}>
            <Links to={to} />
          </Block>
        ))}
      </div>
      {picture?.title && (
        <Block title={picture.title}>
          <Picture picture={picture} lazy />
        </Block>
      )}
      {page.sketch && (
        <Block title="The sketch">
          <pre tabIndex={0}>
            <code>{page.sketch}</code>
          </pre>
        </Block>
      )}
      <nav className="about-turn" aria-label="Previous and next">
        {previous && (
          <Link href={previous.path} rel="prev" prefetch={false}>
            <small>Previous</small> {previous.name}
          </Link>
        )}
        {next && (
          <Link href={next.path} rel="next" prefetch={false}>
            <small>Next</small> {next.name}
          </Link>
        )}
      </nav>
      <p className="about-by">
        <a href={AUTHOR.url}>Built by {AUTHOR.name}</a>.
        {page.date && (
          <>
            {' '}
            Last change: <time dateTime={page.date}>{longDate(page.date)}</time>.
          </>
        )}
      </p>
      <JsonLd data={structured(page)} />
    </article>
  );
}
