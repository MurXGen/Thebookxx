// canvas-confetti (~50 KB) loads only when a burst actually fires.
const confetti = (opts) => import("canvas-confetti").then((m) => m.default(opts)).catch(() => {});

export const smallConfetti = () => {
  confetti({
    particleCount: 30,
    spread: 60,
    startVelocity: 18,
    gravity: 0.9,
    ticks: 120,
    origin: { y: 0.85 }, // near cart bar
    scalar: 0.7,
  });
};
