// Ember Cup — AI: the rival team reads the match and adapts.
// One job: decide where each AI player runs. Behind: press high and chase.
// Ahead: drop deep and park the bus. Level: hold shape and hunt the ball.
import { PITCH, FORMATION } from './config.js';
import { dist } from './physics.js';

function homeBase(i, attackingLeft) {
  const f = FORMATION[i];
  const hx = attackingLeft ? f.hx : 1 - f.hx;
  return { x: PITCH.x + hx * PITCH.w, y: PITCH.y + f.hy * PITCH.h };
}

// The AI attacks the LEFT goal (player's goal); the player attacks the RIGHT goal.
export function aiTargets(team, ball, scoreDiff, ladder, dt, now) {
  const { aiSpeed, aiPress } = ladder;
  const targets = [];
  const losing = scoreDiff < 0;   // AI behind: press
  const winning = scoreDiff > 0;  // AI ahead: park the bus
  const press = losing ? 1 : winning ? 0.25 : aiPress;

  for (let i = 0; i < team.length; i++) {
    const p = team[i];
    const base = homeBase(i, false);
    let tx = base.x, ty = base.y;
    const dBall = dist(p.x, p.y, ball.x, ball.y);

    if (i === 0) {
      // Goalkeeper: guard the line, shuffle with the ball, rush loose balls near the box.
      tx = PITCH.x + PITCH.w - 26;
      ty = PITCH.y + PITCH.h / 2 + (ball.y - (PITCH.y + PITCH.h / 2)) * 0.35;
      if (ball.x > PITCH.x + PITCH.w * 0.82 && dBall < 130) { tx = ball.x; ty = ball.y; }
    } else if (dBall < 260 * press + 60 && (i === nearestIndex(team, ball) || ball.x > PITCH.x + PITCH.w * 0.45)) {
      // Nearest outfielders chase; the press factor widens the chase radius when behind.
      tx = ball.x; ty = ball.y;
    } else if (ball.x < PITCH.x + PITCH.w * 0.5 && i >= 3) {
      // Forwards stay goal-side when the ball is deep in our half.
      tx = base.x + (winning ? -70 : 40);
      ty = base.y + (ball.y - (PITCH.y + PITCH.h / 2)) * 0.25;
    } else {
      // Hold shape, shifted toward the ball and compressed when parking the bus.
      const shift = winning ? -0.12 : losing ? 0.1 : 0;
      tx = base.x + (ball.x - (PITCH.x + PITCH.w / 2)) * 0.22 + shift * PITCH.w;
      ty = base.y + (ball.y - (PITCH.y + PITCH.h / 2)) * 0.3;
    }
    targets.push({ tx, ty, speed: aiSpeed * (i === 0 ? 0.9 : 1) });
  }
  return targets;
}

function nearestIndex(team, ball) {
  let best = 1, bd = Infinity;
  for (let i = 1; i < team.length; i++) {
    const d = dist(team[i].x, team[i].y, ball.x, ball.y);
    if (d < bd) { bd = d; best = i; }
  }
  return best;
}

// Should the AI player with the ball shoot? Closer + more desperate = more likely.
export function aiWantsShot(p, ball, ladder, scoreDiff) {
  const goalX = PITCH.x, goalY = PITCH.y + PITCH.h / 2;
  const d = dist(ball.x, ball.y, goalX, goalY);
  const desperation = scoreDiff < 0 ? 1.5 : 1;
  const chance = ladder.aiShot * desperation * Math.max(0, 1 - d / 420);
  return d < 380 && Math.random() < chance * 0.06;
}

// Pick a pass target: the teammate furthest upfield with a lane.
export function aiPassTarget(team, selfIndex) {
  let best = null, bestScore = -Infinity;
  for (let i = 0; i < team.length; i++) {
    if (i === selfIndex) continue;
    const t = team[i];
    const score = (PITCH.x + PITCH.w - t.x) * -1 + Math.random() * 60;
    if (score > bestScore) { bestScore = score; best = t; }
  }
  return best;
}
