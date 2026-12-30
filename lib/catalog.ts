// The lists of lessons and examples for the pages that the server renders.
import AS from './engine/index.js';
import { NAME } from './site.ts';

export type Lesson = {
  id: string;
  n: number;
  level: number;
  title: string;
  minutes: number;
  learn: string[];
  steps: string[];
};
export type Example = { id: string; title: string; about: string };
type Raw = { id: string; level: number; title: string; minutes: number; learn: string[]; steps: { id: string }[] };

export const LEVELS: Record<number, string> = {
  1: 'Start',
  2: 'Signals',
  3: 'Motion and display',
  4: 'Intermediate code',
  5: 'Robots'
};
export const lessons: Lesson[] = AS.lessons.map((l: Raw, i: number) => ({
  id: l.id,
  n: i + 1,
  level: l.level,
  title: l.title,
  minutes: l.minutes,
  learn: l.learn,
  steps: l.steps.map(s => s.id)
}));
export type Challenge = {
  id: string;
  slug: string;
  title: string;
  about: string;
  unit: string;
  picture: string;
  goal: string;
};
type RawChallenge = Omit<Challenge, 'slug' | 'picture' | 'goal'> & { map: string; stars: number[] };
/** The robot at its start position in an area. */
export const carAt = (map: string) => {
  const { x, y, deg } = AS.world.MAPS[map].start;
  return `<g data-k="r" transform="translate(${x * 100} ${y * 100}) rotate(${deg})"><g class="drive">${AS.world.car}</g></g>`;
};
export const challenges: Challenge[] = AS.challenges.map((c: RawChallenge) => ({
  id: c.id,
  slug: c.id.slice(2),
  title: c.title,
  about: c.about,
  unit: c.unit,
  picture: AS.world.svg(c.map) + carAt(c.map),
  goal: c.unit === '%' ? `Three stars: ${c.stars[1]} % or more` : `Three stars: ${c.stars[1]} s or less`
}));
export const examples: Example[] = AS.examples.map((x: Example) => ({ id: x.id, title: x.title, about: x.about }));

export type Build = {
  id: string;
  slug: string;
  level: number;
  title: string;
  make: string;
  idea: string;
  hours: number;
  stages: string[];
};
type RawBuild = Omit<Build, 'slug' | 'stages'> & { steps: { title: string }[] };
/** The large projects, in four levels. */
export const BUILD_LEVELS: Record<number, string> = AS.PROJECT_LEVELS;
export const builds: Build[] = AS.projects.map((p: RawBuild) => ({
  id: p.id,
  slug: p.id.slice(2),
  level: p.level,
  title: p.title,
  make: p.make,
  idea: p.idea,
  hours: p.hours,
  stages: p.steps.map(s => s.title)
}));

/** The parts by group. A note is not an electrical part. */
export const parts: { kind: string; name: string; group: string }[] = AS.parts
  .all()
  .filter((d: { kind: string }) => d.kind !== 'note')
  .map((d: { kind: string; name: string; category: string }) => ({ kind: d.kind, name: d.name, group: d.category }));
/** What the website is, with the numbers of its content. */
export const SUMMARY =
  `${NAME} is a free and open source Arduino Uno simulator for the browser. ` +
  `It has ${lessons.length} lessons, ${builds.length} projects, ${challenges.length} robot challenges, ` +
  `${examples.length} examples and ${parts.length} parts.`;
/** The names of the libraries. Two classes can share one library. */
export const libraries: string[] = [
  ...new Set(
    Object.values(AS.cpp.builtins.libs as Record<string, { header?: string }>)
      .map(l => l.header?.replace(/\.h(pp)?$/, '') ?? '')
      .filter(Boolean)
  )
].sort();
