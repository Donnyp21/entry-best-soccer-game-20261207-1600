// Ember Cup — configuration: pitch, teams, match rules, tournament ladder.
// One job: every tunable number for the game lives here.
export const PITCH = {
  x: 90, y: 84, w: 1100, h: 500,
  goalDepth: 34, goalHalf: 62,
};

export const MATCH_SECONDS = 90;

export const PLAYER = {
  radius: 13,
  accel: 1500,
  maxSpeed: 265,
  sprintMult: 1.45,
  staminaMax: 100,
  staminaDrain: 26,
  staminaRegen: 15,
  kickPower: 620,
  passPower: 420,
};

export const BALL = {
  radius: 8,
  friction: 0.985,
  wallBounce: 0.62,
  maxSpeed: 900,
};

export const TEAMS = {
  home: { key: 'home', name: 'Ember Reds', short: 'EMB', color: '#e5484d', dark: '#8f1d22', kit: '#e5484d' },
  away: { key: 'away', name: 'Azure Blues', short: 'AZU', color: '#3b82f6', dark: '#1d4ed8', kit: '#3b82f6' },
};

// Tournament ladder: win a round to advance. Each round raises the AI's pace and nerve.
export const LADDER = [
  { round: 1, label: 'Quarter-final', opponent: 'Dockers', aiSpeed: 225, aiPress: 0.55, aiShot: 0.55 },
  { round: 2, label: 'Semi-final', opponent: 'Harbor FC', aiSpeed: 245, aiPress: 0.7, aiShot: 0.68 },
  { round: 3, label: 'THE FINAL', opponent: 'Crown Rovers', aiSpeed: 268, aiPress: 0.85, aiShot: 0.8 },
];

export const FORMATION = [
  { role: 'GK', hx: 0.04, hy: 0.5 },
  { role: 'DF', hx: 0.22, hy: 0.22 },
  { role: 'DF', hx: 0.22, hy: 0.78 },
  { role: 'MF', hx: 0.48, hy: 0.5 },
  { role: 'FW', hx: 0.68, hy: 0.5 },
];

export const HINTS = [
  'Arrows / WASD — move',
  'SPACE — shoot (hold to charge)',
  'X — pass to a teammate',
  'SHIFT — sprint (drains stamina)',
  'P — pause   R — restart match',
];
