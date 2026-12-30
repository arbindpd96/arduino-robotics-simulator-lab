// The public address. Search engines and link pictures need the full address.
// Vercel gives the address of a copy of this project in VERCEL_PROJECT_PRODUCTION_URL.
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
export const SITE = host ? `https://${host}` : 'https://arduino-robotics-simulator-lab.vercel.app';
export const NAME = 'Arduino Robotics Simulator Lab';
export const BRAND = 'Arduino Uno simulator';
export const REPO = 'https://github.com/arbindpd96/arduino-robotics-simulator-lab';
export const AUTHOR = { '@type': 'Person', name: 'Arbind Prasad', url: 'https://arbindprasad.dev' } as const;
export const ABOUT = `${AUTHOR.url}/projects/arduino-robotics-simulator-lab`;
export const ARTICLE = `${AUTHOR.url}/blogs/how-the-arduino-simulator-works`;
export const STORY = '/how-it-was-built';
type Card = { path: string; title: string; description: string; file: string; alt: string };
/** The data that a chat or a social site shows for a link. scripts/cards.mjs makes the pictures. */
export const card = ({ path, title, description, file, alt }: Card) => {
  const images = [{ url: `/og/${file}.png`, width: 1200, height: 630, alt }];
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { ...OG, url: path, title, description, images },
    twitter: { card: 'summary_large_image' as const, title, description, images }
  };
};
export const OG = { type: 'website', siteName: NAME, locale: 'en_US' } as const;
/** The link picture of the home page. A page with no picture of its own uses it. */
export const HOME_CARD = {
  file: 'home',
  alt: 'A yellow robot follows the USB cable of an Arduino Uno. Text: Learn robotics. No robot needed.'
} as const;
