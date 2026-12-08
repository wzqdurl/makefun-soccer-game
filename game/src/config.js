// Verdant Strikers — tuning, teams, pitch geometry and match rules.
// Every number that shapes how the game feels lives here, in one place.

export const STEP = 1 / 60;
export const MATCH_SECONDS = 180;

export const VIEW = { width: 1280, height: 720 };

// The pitch, in canvas pixels. Goals sit on the left and right edges.
export const PITCH = {
  left: 90,
  top: 118,
  right: 1190,
  bottom: 652,
  goalMouthHalf: 72, // half the height of the goal mouth, in pixels
  goalDepth: 26,
  crossbarHeight: 34, // ball height (z) above which a shot sails over the bar
};

export const BALL = {
  radius: 7,
  friction: 0.55, // per-second velocity decay while rolling on the grass
  airFriction: 0.12,
  gravity: 950, // pull on the ball's height, px/s^2
  bounce: 0.45, // how much vertical speed survives a bounce
  maxSpeed: 980,
};

export const PLAYER = {
  radius: 13,
  walkSpeed: 205,
  sprintSpeed: 295,
  accel: 1500,
  staminaMax: 100,
  sprintDrain: 26, // stamina per second while sprinting
  staminaRegen: 13, // stamina per second while not sprinting
  tackleCooldown: 0.9,
  tackleRange: 30,
  tackleLunge: 380,
};

export const TEAMS = {
  home: {
    key: 'home',
    name: 'Verdant Rovers',
    short: 'VER',
    shirt: '#2fa866',
    shirtTrim: '#e8f5ec',
    shorts: '#123f2a',
    socks: '#2fa866',
    skinTones: ['#f2c89b', '#c98d5f', '#8d5a34', '#f0c297'],
    attackRight: true,
  },
  away: {
    key: 'away',
    name: 'Crimson Coast',
    short: 'CRI',
    shirt: '#d8443c',
    shirtTrim: '#ffffff',
    shorts: '#4a1210',
    socks: '#d8443c',
    skinTones: ['#e8b88a', '#a06a42', '#6f4423', '#f2c89b'],
    attackRight: false,
  },
};

// Formation slots as fractions of the pitch, from the team's own goal
// (u runs 0 at their goal line to 1 at the opponents'), for a 5-a-side side:
// goalkeeper, two defenders, one midfielder, one forward.
export const FORMATION = [
  { role: 'GK', u: 0.045, v: 0.5 },
  { role: 'DF', u: 0.26, v: 0.26 },
  { role: 'DF', u: 0.26, v: 0.74 },
  { role: 'MF', u: 0.52, v: 0.5 },
  { role: 'FW', u: 0.74, v: 0.5 },
];

export const PLAYER_NAMES = {
  home: ['A. Marín', 'B. Solís', 'C. Vega', 'D. Rojas', 'E. Campos'],
  away: ['F. Duarte', 'G. Luna', 'H. Paredes', 'I. Soto', 'J. Mora'],
};

// How the AI decides: distances in pixels, chances per second.
export const AI = {
  shootRange: 300,
  shootChance: 1.6, // per second while in range and facing the goal
  passChance: 0.7, // per second while pressured
  dribbleLaneChange: 0.5,
  keeperReaction: 0.55, // seconds the keeper waits before diving at a shot
  pressRadius: 170, // how close a defender gets before chasing the carrier
  supportDistance: 120,
};
