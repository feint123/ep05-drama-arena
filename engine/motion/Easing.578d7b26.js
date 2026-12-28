/**
 * Disney / botChatVideo-inspired nonlinear easing functions.
 * All functions map t in [0, 1] -> eased value.
 */
export const Easing = {
  linear: (t) => t,

  // Smooth industrial deceleration (Dieter Rams tactile settle)
  outQuart: (t) => 1 - Math.pow(1 - t, 4),
  outExpo: (t) => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t)),
  inOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),

  // Disney Anticipation (slight pull-back before launch)
  anticipate: (t, s = 1.70158) => t * t * ((s + 1) * t - s),

  // Disney Overshoot (snappy pop past target then settle)
  overshoot: (t, s = 1.70158) => {
    const u = t - 1;
    return u * u * ((s + 1) * u + s) + 1;
  },

  // Elastic spring pop for badges / level-up reveals
  outElastic: (t) => {
    if (t === 0 || t === 1) return t;
    const c4 = (2 * Math.PI) / 3;
    return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * c4) + 1;
  },

  clamp: (v, min = 0, max = 1) => Math.max(min, Math.min(max, v)),
  lerp: (a, b, t) => a + (b - a) * t,
};
