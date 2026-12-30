// These rules are in the HTML of the page. In app/lab.css they make the first paint 150 ms later on a slow phone.
export const aboutStyle = `
#lab * {
  overscroll-behavior: contain;
}
.kbd #about,
body:not(:has(#about)) .aboutitem {
  display: none;
}
.about {
  max-width: 1080px;
  margin: 0 auto;
  padding: 40px 24px 72px;
  line-height: 1.6;
}
.about h1 {
  font-size: clamp(1.75rem, 4vw, 2.5rem);
  margin: 20px 0 12px;
}
.about h2 {
  font-size: 1.25rem;
  margin-bottom: 10px;
}
.about header p {
  max-width: 65ch;
  font-size: 1.0625rem;
}
.about .about-facts {
  margin-top: 10px;
  color: var(--ink2);
  font-size: 0.9375rem;
}
.about a {
  color: var(--link);
  text-underline-offset: 3px;
}
.about-crumbs {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 8px;
  color: var(--ink2);
}
.about-crumbs li + li::before {
  content: '/';
  margin-right: 8px;
}
.about-crumbs a,
.about-links a {
  display: inline-block;
  padding: 4px 0;
}
.about-blocks {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr));
  gap: 32px 48px;
  margin: 32px 0;
}
.about-blocks ul:not(.about-links) {
  list-style: disc;
  padding-left: 20px;
}
.about-blocks ol {
  list-style: decimal;
  padding-left: 22px;
}
.about-blocks li + li,
.about-blocks dl > div + div {
  margin-top: 6px;
}
.about-blocks dl,
.about-blocks dd {
  margin: 0;
}
.about-blocks dt {
  font-weight: 650;
}
.about pre {
  max-height: 480px;
  overflow: auto;
  margin: 0;
  padding: 16px;
  border: 1px solid var(--line);
  border-radius: var(--r2);
  background: var(--panel2);
  font: 0.875rem/1.55 var(--mono);
}
.about > section + section {
  margin-top: 32px;
}
.about img {
  display: block;
  box-sizing: content-box;
  max-width: calc(100% - 2 * var(--frame, 0px));
  height: auto;
  border-radius: var(--r2);
}
.about-diagram {
  --frame: 1px;
  border: var(--frame) solid var(--line);
}
.about-drawing {
  --frame: 20px;
  margin-top: 24px;
  padding: var(--frame);
  background: #f2f0e8;
}
.about-why,
.about-by {
  color: var(--ink2);
}
.about-by {
  margin-top: 20px;
  font-size: 0.9375rem;
}
.about-turn {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 16px;
  margin-top: 32px;
  padding-top: 20px;
  border-top: 1px solid var(--line);
}
.about-turn small {
  display: block;
  color: var(--ink2);
}
.about-turn [rel='next'] {
  margin-left: auto;
  text-align: right;
}
`;
