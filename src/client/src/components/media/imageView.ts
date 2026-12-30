export type Point = { x: number; y: number };
export const fit = { scale: 1, x: 0, y: 0 };
export const maxZoom = 8;

export function gesture(points: Point[]) {
  const [a, b] = points;
  if (!b) return { ...a, distance: 0 };
  return {
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
    distance: Math.hypot(a.x - b.x, a.y - b.y),
  };
}

// Keep the image point under the pointer (or pinch midpoint) stationary while
// scaling, then constrain each axis independently to the visible image edges.
export function transformView(
  view: typeof fit,
  factor: number,
  frame: { width: number; height: number; imageWidth: number; imageHeight: number },
  from: Point = fit,
  to: Point = from,
) {
  const scale = Math.min(maxZoom, Math.max(1, view.scale * factor));
  if (scale === 1) return fit;
  const offset = (axis: 'x' | 'y', image: number, viewport: number) => {
    const limit = Math.max(0, (image * scale - viewport) / 2);
    const next = to[axis] + (view[axis] - from[axis]) * (scale / view.scale);
    return Math.max(-limit, Math.min(limit, next)) || 0;
  };
  return {
    scale,
    x: offset('x', frame.imageWidth, frame.width),
    y: offset('y', frame.imageHeight, frame.height),
  };
}
