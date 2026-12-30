import { expect, test } from 'bun:test';
import { fit, gesture, maxZoom, transformView } from '../imageView';

const landscape = { width: 400, height: 400, imageWidth: 400, imageHeight: 200 };

test('wheel zoom follows the cursor and leaves the shorter axis centered', () => {
  const view = transformView(fit, 2, landscape, { x: 80, y: -25 });
  expect(view).toEqual({ x: -80, y: 0, scale: 2 });
  expect(transformView(view, 0.1, landscape)).toEqual(fit);
});

test('drag, pinch and resize respect both image edges and the zoom limit', () => {
  const start = gesture([
    { x: -50, y: 0 },
    { x: 50, y: 0 },
  ]);
  const end = gesture([
    { x: -100, y: 10 },
    { x: 200, y: 10 },
  ]);
  const zoom = transformView(fit, end.distance / start.distance, landscape, start, end);
  expect(zoom).toEqual({ scale: 3, x: 50, y: 10 });
  const pan = transformView(zoom, 1, landscape, gesture([{ x: 0, y: 0 }]), { x: 850, y: -300 });
  expect(pan).toEqual({ scale: 3, x: 400, y: -100 });
  expect(transformView(pan, 1, { ...landscape, width: 1000, height: 600 })).toEqual({
    scale: 3,
    x: 100,
    y: 0,
  });
  expect(transformView(pan, 10, landscape).scale).toBe(maxZoom);
});
