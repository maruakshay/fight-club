export const F = .785, A = .75;
// Build a hand at a metric position (x: player's right, y: up, d: distance from the webcam)
export function hand(x, y, d, fist = 1) {
  const pts = [[0, -.045, 0], [-.03, -.02, 0], [-.045, 0, 0], [-.05, .02, 0], [-.05, .04, 0]];
  for (let i = 0; i < 4; i++) { const px = -.0425 + i * .0283; for (const k of [0, 1, 2, 3]) pts.push([px, .04 + (fist ? [0, .02, .0, -.02][k] : k * .027), 0]); }
  return { lm: pts.map(p => ({ x: .5 - (x + p[0]) * F / d, y: .5 - (y + p[1]) * F / d / A, z: 0 })), world: pts.map(p => ({ x: p[0], y: p[1], z: p[2] })) };
}
