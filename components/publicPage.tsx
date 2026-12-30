import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import About from '@/components/About';
import AboutHere from '@/components/AboutHere';
import { pageAt, pagesOf } from '@/lib/pages.js';
import { card, HOME_CARD } from '@/lib/site';

type Props = { params: Promise<{ id: string }> };
type Frame = (props: { children: ReactNode }) => ReactNode;

/**
 * The exports of a route with one page for each lesson, project, challenge, example or part.
 * A page with no frame is below the workbench.
 */
export function publicPage(kind: 'lesson' | 'build' | 'challenge' | 'example' | 'part', Frame?: Frame) {
  const find = async ({ params }: Props) => pageAt(`/${kind}/${(await params).id}`);
  return {
    params: () => pagesOf(kind).map(({ id }) => ({ id })),
    async metadata(props: Props): Promise<Metadata> {
      const page = await find(props);
      if (!page) return {};
      const { path, title, description, alt = HOME_CARD.alt, card: file = HOME_CARD.file } = page,
        data = card({ path, title, description, alt, file });
      return { ...data, title: { absolute: title } };
    },
    async Page(props: Props) {
      const page = await find(props);
      if (!page) notFound();
      const about = <About path={page.path} />;
      return Frame ? <Frame>{about}</Frame> : <AboutHere path={page.path}>{about}</AboutHere>;
    }
  };
}
