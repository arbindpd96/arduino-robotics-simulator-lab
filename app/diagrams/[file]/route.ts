import { diagramFile } from '@/lib/home/draw.js';
import { diagrams, projectOf } from '@/lib/pages.js';

export const dynamic = 'force-static';
export const dynamicParams = false;
export const generateStaticParams = () => diagrams.map(card => ({ file: `${card}.svg` }));

export async function GET(_: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  return new Response(diagramFile(projectOf(file.replace('.svg', ''))), {
    headers: { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'public, max-age=86400' }
  });
}
