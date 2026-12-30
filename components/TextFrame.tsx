// The head and the foot of a page with text only.
import Link from 'next/link';
import type { ReactNode } from 'react';
import home from '@/app/home.module.css';
import Brand from '@/components/Brand';
import frame from '@/components/class/class.module.css';
import { REPO, STORY } from '@/lib/site';

export default function TextFrame({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`${home.page} ${frame.page}`}>
      <header className={home.top}>
        <div className={home.in}>
          <Link className={home.brand} href="/">
            <Brand />
          </Link>
          <nav className={frame.nav} aria-label="Page">
            <Link href="/#lessons">Lessons</Link>
            <Link href="/#support">Parts</Link>
            <a href={REPO}>GitHub</a>
          </nav>
        </div>
      </header>
      <main className={`${frame.main} ${className}`}>{children}</main>
      <footer className={home.foot}>
        <div className={home.in}>
          <p>Free and open source under the MIT licence.</p>
          <nav aria-label="Project">
            <Link href="/">Home page</Link>
            <Link href="/class">Class mode</Link>
            <Link href={STORY}>How it was built</Link>
            <a href={`${REPO}/issues/new/choose`}>Report an error</a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
