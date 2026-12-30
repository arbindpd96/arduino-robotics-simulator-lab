// All parts of the simulator. Each drawing is a file, because a drawing in the page comes two times: as HTML and as React data.
import Link from 'next/link';
import type { ReactNode } from 'react';
import { parts } from '@/lib/catalog';
import { drawingBox } from '@/lib/home/box.js';
import { pageAt } from '@/lib/pages.js';
import { partPath } from '@/lib/part-pages.js';
import styles from '@/app/home.module.css';

const SCALE = 0.74, // pixels for each unit, equal for all parts
  GROUPS: [string, string][] = [
    ['Board', 'Boards'],
    ['Basic', 'Basic'],
    ['Input', 'Input'],
    ['Output', 'Output'],
    ['Robot', 'Robot'],
    ['Chip', 'Chips']
  ];
const names: Record<string, string> = {
  'breadboard-half': 'Breadboard with 400 or 830 holes' // The large one looks the same, only longer.
};

export function Part({ kind, scale = SCALE }: { kind: string; scale?: number }) {
  const [width, height] = drawingBox(kind)
    .slice(2)
    .map(n => Math.round(n * scale));
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/drawings/${kind}.svg`} width={width} height={height} alt="" loading="lazy" />;
}

export default function Parts({ children }: { children: ReactNode }) {
  return (
    <div className={styles.wall}>
      {GROUPS.map(([group, title]) => (
        <section key={group}>
          <h4>{title}</h4>
          <ul>
            {parts
              .filter(p => p.group === group && p.kind !== 'breadboard-full')
              .map(p => {
                const tile = (
                  <>
                    <Part kind={p.kind} />
                    <span>{names[p.kind] ?? p.name}</span>
                  </>
                );
                return (
                  <li key={p.kind}>
                    {pageAt(partPath(p.kind)) ? (
                      <Link href={partPath(p.kind)} prefetch={false}>
                        {tile}
                      </Link>
                    ) : (
                      tile
                    )}
                  </li>
                );
              })}
          </ul>
        </section>
      ))}
      <div className={styles.more}>{children}</div>
    </div>
  );
}
