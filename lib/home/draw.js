// Drawings of parts and circuits as SVG text. The server uses them, so the page shows them without JavaScript.
import AS from '../engine/index.js';
import '../ui/views.js';
import { drawingBox } from './box.js';

const FONT = "system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', sans-serif",
  MONO = "ui-monospace, 'SF Mono', Menlo, Consolas, 'Liberation Mono', monospace";

/** One part alone, for example in the list of parts. */
export function partSvg(kind) {
  return { box: drawingBox(kind), html: AS.views[kind].d({ kind, props: AS.parts.defaults(kind) }) };
}

/** The drawing as a file. It has its own gradients and font, because an image cannot use those of the page. */
export function partFile(kind) {
  const { box, html } = partSvg(kind);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box.join(' ')}" font-family="${FONT}"><defs>${AS.viewDefs()}</defs><style>.mono{font-family:${MONO}}</style>${html}</svg>`;
}

/** The circuit diagram of a project as a file. */
export const diagramFile = project =>
  AS.diagramSvg(AS.diagram(project), { props: id => project.parts.find(p => p.id === id)?.props });

const place = p => `translate(${p.x * 10} ${p.y * 10})${p.rot ? ` rotate(${p.rot})` : ''}`;

/** The parts of a circuit. Each part has its own group, so a live view can replace it. */
export const partsHtml = project =>
  project.parts
    .map(
      p =>
        `<g class="bpart b-${p.kind}"><g data-part="${p.id}" transform="${place(p)}">${AS.views[p.kind].d(p)}</g></g>`
    )
    .join('');

export function wiresHtml(project) {
  const at = e => {
    const c = AS.geom.pinPos(
      project.parts.find(p => p.id === e.part),
      e.pin
    );
    return [c.x * 10, c.y * 10];
  };
  return project.wires
    .map(w => {
      const a = at(w.a),
        b = at(w.b),
        { d } = AS.wirePath([a, ...w.via.map(v => [v[0] * 10, v[1] * 10]), b]);
      return `<g class="wire bwire"><path class="wo" pathLength="1" d="${d}"/><path class="wi" pathLength="1" d="${d}" stroke="${w.color}"/><path class="ws" pathLength="1" d="${d}"/><circle r="3" cx="${a[0]}" cy="${a[1]}"/><circle r="3" cx="${b[0]}" cy="${b[1]}"/></g>`;
    })
    .join('');
}

/** The circuit of lesson 2, with or without its resistor. */
export function bench(resistor) {
  const l = AS.lessons.find(q => q.id === 'L02');
  return resistor ? l.solution() : l.steps.find(s => s.id === 'burn').sol();
}
export const benchHtml = project => `${partsHtml(project)}${wiresHtml(project)}`;
