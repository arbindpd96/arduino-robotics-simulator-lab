import type { MetadataRoute } from 'next';
import { dateOf } from '@/lib/dates.js';
import { pages } from '@/lib/pages.js';
import { SITE, STORY } from '@/lib/site';

// All pages that a search engine must find, with the date of their last change. The projects of a person are not in this list.
export default function sitemap(): MetadataRoute.Sitemap {
  return ['/', '/class', STORY, ...pages.map(p => p.path)].map(path => ({
    url: SITE + path,
    lastModified: dateOf(path)
  }));
}
