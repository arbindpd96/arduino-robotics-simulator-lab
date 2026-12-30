// The date of the last change of a public page. scripts/dates.mjs keeps the list.
import DATES from './page-dates.js';

const MONTHS = 'January February March April May June July August September October November December'.split(' ');

/** The date as 2026-12-30, or undefined for a page that is not in the list. */
export const dateOf = path => DATES[path]?.date;
/** 2026-12-30 becomes 30 December 2026. */
export function longDate(date) {
  const [year, month, day] = date.split('-').map(Number);
  return `${day} ${MONTHS[month - 1]} ${year}`;
}
