import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import type { ReactNode } from 'react';
import Visits from '@/components/Visits';
import { card, HOME_CARD, NAME, SITE } from '@/lib/site';
import './lab.css';
import './blocks.css';

// The font of the headings on the home page and on the link cards. It comes from an npm package, so a build needs no other download.
const display = localFont({
  src: '../node_modules/@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-opsz-normal.woff2',
  weight: '200 800',
  variable: '--display',
  display: 'swap'
});

const home = card({
  path: '/',
  ...HOME_CARD,
  title: 'Free Arduino simulator online: learn robotics and code',
  description:
    'Learn Arduino and robotics in your browser, with no board. Build circuits, use blocks or C++ code and race a robot. 26 free lessons. No account.'
});
export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  ...home,
  title: { default: home.title, template: '%s | Arduino Uno simulator' },
  applicationName: NAME,
  category: 'education'
};
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#fbfbfa' },
    { media: '(prefers-color-scheme: dark)', color: '#1b1f22' }
  ]
};

// Sets the saved theme before the first paint.
const theme =
  "try{var t=JSON.parse(localStorage.getItem('as.theme'));if(t==='dark'||t==='light')document.documentElement.dataset.theme=t}catch(e){}";

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={display.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: theme }} />
      </head>
      <body>
        {children}
        {/* Vercel sets VERCEL in its build. A copy on your own computer counts nothing. */}
        {process.env.VERCEL && <Visits />}
        <noscript>This page needs JavaScript.</noscript>
      </body>
    </html>
  );
}
