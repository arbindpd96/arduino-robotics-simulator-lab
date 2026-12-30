// A short map of the website for AI assistants, as Markdown. See https://llmstxt.org.
import { SUMMARY } from '@/lib/catalog';
import { pagesOf } from '@/lib/pages.js';
import { AUTHOR, NAME, REPO, SITE, STORY } from '@/lib/site';

export const dynamic = 'force-static';

const SECTIONS = [
  ['lesson', 'Lessons'],
  ['build', 'Projects'],
  ['challenge', 'Robot challenges'],
  ['example', 'Examples'],
  ['part', 'Parts']
];
const FACTS = [
  'The simulator changes a C++ sketch into JavaScript in the browser. It does not run the machine code of the Uno.',
  'The function that sends a sketch to a real Uno is in beta. It has no test with a real board.',
  'The lessons, projects, robot challenges and examples are free. Nobody needs an account.',
  `The author is ${AUTHOR.name} (${AUTHOR.url}). The source code has the MIT licence: ${REPO}`
];
const OTHER = [
  ['/', 'Home page', 'All lessons, projects, robot challenges, examples and parts, and the questions of learners.'],
  ['/class', 'Class mode', 'A teacher gives a task with one link and checks the work of the class on one page.'],
  [STORY, 'How it was built', 'The compiler, the virtual Uno, the circuit solver, the parts and the limits.']
];
const link = (path: string, name: string, text: string) => `- [${name}](${SITE}${path}): ${text}`;
const section = (title: string, lines: string[]) => `## ${title}\n\n${lines.join('\n')}`;

export function GET() {
  const text = [
    `# ${NAME}`,
    `> ${SUMMARY}`,
    FACTS.map(t => `- ${t}`).join('\n'),
    ...SECTIONS.map(([kind, title]) =>
      section(
        title,
        pagesOf(kind).map(p => link(p.path, p.heading, p.description))
      )
    ),
    section(
      'More',
      OTHER.map(([path, name, about]) => link(path, name, about))
    )
  ].join('\n\n');
  return new Response(`${text}\n`, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
