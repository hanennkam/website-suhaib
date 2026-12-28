export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const clamp01 = (v) => Math.min(1, Math.max(0, v));
export const span = (v, a, b) => clamp01((v - a) / (b - a));
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const out3 = (t) => 1 - Math.pow(1 - t, 3);
// How far a tall section has scrolled past its pinned child: 0 when it pins, 1 when it lets go.
export const track = (el) => {
  const r = el.getBoundingClientRect();
  return clamp01(-r.top / Math.max(1, r.height - innerHeight));
};
