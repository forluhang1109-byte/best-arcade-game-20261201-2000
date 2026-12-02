// PRISM BREAK — tuning and content. One place for every number the game
// balances on, so a wave or a colour can change without touching logic.

export const VIEW = { width: 960, height: 640 };
export const STEP = 1 / 60;

export const PADDLE = {
  width: 110,
  height: 14,
  y: 600,
  speed: 640,
  wideWidth: 168,
  wideSeconds: 12,
};

export const BALL = {
  radius: 7,
  baseSpeed: 400,
  speedPerWave: 14,
  maxSpeed: 640,
  slowSeconds: 8,
  slowFactor: 0.62,
};

export const BRICK = {
  cols: 12,
  rows: 6,
  width: 64,
  height: 22,
  gap: 6,
  originX: 63,
  originY: 92,
};

// Tier -> points and colour. '.' is empty, '#' is a hard brick (2 hits).
export const TIERS = {
  1: { points: 10, color: '#22d3ee', glow: '#0ea5e9' },
  2: { points: 20, color: '#4ade80', glow: '#22c55e' },
  3: { points: 30, color: '#facc15', glow: '#eab308' },
  4: { points: 40, color: '#fb923c', glow: '#f97316' },
  5: { points: 50, color: '#f472b6', glow: '#ec4899' },
};
export const HARD = { points: 60, color: '#a78bfa', glow: '#8b5cf6', hits: 2 };

// Six rows of twelve characters per wave. Waves loop with rising speed.
export const WAVES = [
  [
    '............',
    '.1111111111.',
    '.1112222211.',
    '.1122222221.',
    '.1111111111.',
    '............',
  ],
  [
    '.2.2.2.2.2.',
    '222222222222',
    '.2323232323.',
    '333333333333',
    '.3.3.3.3.3.',
    '............',
  ],
  [
    '.....##.....',
    '...#4444#...',
    '..44444444..',
    '.4333333334.',
    '222222222222',
    '............',
  ],
  [
    '444444444444',
    '.4#444444#4.',
    '445555555544',
    '.5555555555.',
    '333333333333',
    '............',
  ],
  [
    '555555555555',
    '5#55555555#5',
    '554444444455',
    '444##44##444',
    '333333333333',
    '555555555555',
  ],
];

export const POWERUP = {
  fallSpeed: 150,
  dropChance: 0.1,
  // W wide paddle, S slow ball, M multiball, L extra life.
  kinds: ['W', 'S', 'M', 'L'],
  weights: { W: 35, S: 25, M: 25, L: 15 },
  colors: { W: '#22d3ee', S: '#4ade80', M: '#f472b6', L: '#fb7185' },
  labels: { W: 'WIDE', S: 'SLOW', M: 'MULTI', L: '1UP' },
};

export const GEM = { fallSpeed: 110, points: 100, dropChance: 0.1 };

export const SCORE = {
  // Consecutive brick hits without touching the paddle build a combo;
  // every 4 in a row raises the multiplier by one, capped at x5.
  comboStep: 4,
  comboMax: 5,
};

export const LIVES_START = 3;
export const LIVES_MAX = 5;
