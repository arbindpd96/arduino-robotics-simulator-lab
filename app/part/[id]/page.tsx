import { publicPage } from '@/components/publicPage';
import TextFrame from '@/components/TextFrame';

const page = publicPage('part', TextFrame);
export const dynamicParams = false;
export const generateStaticParams = page.params;
export const generateMetadata = page.metadata;
export default page.Page;
