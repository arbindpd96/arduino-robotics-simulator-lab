// The frame of the drawing of one part. The server draws in this frame, and a page uses its size.
import AS from '../engine/index.js';

const MARGIN = 0.6,
  // The arm of the servo and the lamp of the remote control leave the space of their part: [right, top] in holes.
  ROOM = { servo: [0.8, 0], remote: [0, 1.5] };

/** [x, y, width, height] with 10 units for each hole. An image cuts all that is outside of this frame. */
export function drawingBox(kind) {
  const b = AS.partBox(kind),
    [right, top] = ROOM[kind] ?? [0, 0];
  return [b.x - MARGIN, b.y - MARGIN - top, b.w + 2 * MARGIN + right, b.h + 2 * MARGIN + top].map(
    n => +(n * 10).toFixed(1)
  );
}
