// LENTERA — Penjaga Api Terakhir.
// Every tuning number and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule
// below depends on the screen size. The lantern sits at the centre and
// its three flames ARE the lives: a shadow that touches the lantern, or
// the keeper, steals one flame.

export const FIELD = { width: 1280, height: 720 };
export const LANTERN = { x: 640, y: 360, radius: 46 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const KEEPER = {
  radius: 16,
  speed: 430,
  fireInterval: 0.22,
  bulletSpeed: 760,
  bulletRadius: 5,
  invulnerable: 1.6,
};

export const FLAMES = 3;

/** One shadow kind: how fast it crawls to the lantern, how big, how tough, what it pays. */
export const SHADOW_KINDS = {
  wisp: { speed: 58, radius: 14, hp: 1, points: 10, emberChance: 0.3 },
  darter: { speed: 128, radius: 11, hp: 1, points: 15, emberChance: 0.35 },
  brute: { speed: 40, radius: 25, hp: 3, points: 30, emberChance: 0.6 },
};

export const EMBER = {
  driftSpeed: 30,
  catchRadius: 26,
  /** Catching an ember this close to the lantern pays the brave price. */
  braveRadius: 130,
  points: 25,
  bravePoints: 75,
  lanternPoints: 5,
};

/** Kills chained inside this window raise the multiplier; every 5 chained kills add one step. */
export const COMBO = { window: 2.0, perStep: 5, maxMultiplier: 4 };

export const WAVE = {
  clearBonus: 100,
  bannerSeconds: 1.6,
  spawnInterval: 0.65,
  intervalScale: 0.94,
  minInterval: 0.3,
};

/** How many falling things can exist at once; the pools are allocated once, at boot. */
export const POOL_SIZE = 96;

export const PALETTE = {
  night: '#0b0e1a',
  nightEdge: '#141a2e',
  lanternGlow: '#ffb347',
  lanternCore: '#ffe9a8',
  keeper: '#4fe3d0',
  keeperGlow: '#9ff5e8',
  shadow: '#7b4fd0',
  shadowDark: '#4a2d85',
  shadowEye: '#ff5d7a',
  bullet: '#ffd166',
  ember: '#ff8c42',
  panel: 'rgba(10, 14, 28, 0.72)',
  text: '#f2ead8',
  muted: '#9aa3b8',
  danger: '#ff5d7a',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'lentera.best';
