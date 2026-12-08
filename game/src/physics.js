// Ember Cup — physics: ball movement, wall bounces, player motion, kicks.
// One job: move things and resolve collisions. No rendering, no game rules.
import { PITCH, BALL, PLAYER } from './config.js';

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }

export function makeBall(x, y) {
  return { x, y, vx: 0, vy: 0, z: 0, vz: 0 };
}

// Step the ball: friction, wall bounces, goal-mouth openings on the left/right.
export function stepBall(ball, dt) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.vx *= Math.pow(BALL.friction, dt * 60);
  ball.vy *= Math.pow(BALL.friction, dt * 60);
  if (Math.abs(ball.vx) < 4) ball.vx = 0;
  if (Math.abs(ball.vy) < 4) ball.vy = 0;
  // Rising shots arc: z is visual height only, falls back to the pitch.
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= 900 * dt;
    if (ball.z <= 0) { ball.z = 0; ball.vz = 0; }
  }
  const r = BALL.radius;
  const inMouth = Math.abs(ball.y - (PITCH.y + PITCH.h / 2)) < PITCH.goalHalf;
  if (ball.x - r < PITCH.x && !inMouth) { ball.x = PITCH.x + r; ball.vx = Math.abs(ball.vx) * BALL.wallBounce; }
  if (ball.x + r > PITCH.x + PITCH.w && !inMouth) { ball.x = PITCH.x + PITCH.w - r; ball.vx = -Math.abs(ball.vx) * BALL.wallBounce; }
  if (ball.y - r < PITCH.y) { ball.y = PITCH.y + r; ball.vy = Math.abs(ball.vy) * BALL.wallBounce; }
  if (ball.y + r > PITCH.y + PITCH.h) { ball.y = PITCH.y + PITCH.h - r; ball.vy = -Math.abs(ball.vy) * BALL.wallBounce; }
}

// Move a player toward a target point with acceleration and a speed cap.
export function stepPlayer(p, tx, ty, dt, maxSpeed) {
  const dx = tx - p.x, dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d > 2) {
    p.vx += (dx / d) * PLAYER.accel * dt;
    p.vy += (dy / d) * PLAYER.accel * dt;
  }
  const sp = Math.hypot(p.vx, p.vy);
  const cap = maxSpeed;
  if (sp > cap) { p.vx = (p.vx / sp) * cap; p.vy = (p.vy / sp) * cap; }
  p.vx *= Math.pow(0.86, dt * 60);
  p.vy *= Math.pow(0.86, dt * 60);
  p.x = clamp(p.x + p.vx * dt, PITCH.x - 6, PITCH.x + PITCH.w + 6);
  p.y = clamp(p.y + p.vy * dt, PITCH.y - 6, PITCH.y + PITCH.h + 6);
  if (Math.abs(p.vx) > 12 || Math.abs(p.vy) > 12) p.face = Math.atan2(p.vy, p.vx);
}

// Soft push between two players so they never overlap.
export function separate(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = PLAYER.radius * 2 - 2;
  if (d > 0.01 && d < min) {
    const push = (min - d) / 2;
    const nx = dx / d, ny = dy / d;
    a.x -= nx * push; a.y -= ny * push;
    b.x += nx * push; b.y += ny * push;
  }
}

// A player touching the ball nudges it along (dribbling); returns true on contact.
export function dribble(p, ball) {
  const d = dist(p.x, p.y, ball.x, ball.y);
  if (d < PLAYER.radius + BALL.radius + 2 && ball.z === 0) {
    const sp = Math.hypot(p.vx, p.vy);
    if (sp > 30) {
      ball.vx = p.vx * 1.12;
      ball.vy = p.vy * 1.12;
    } else {
      // Standing on the ball: trap it dead.
      ball.vx *= 0.7; ball.vy *= 0.7;
    }
    return true;
  }
  return false;
}

// Kick the ball from a player toward (tx, ty) with the given power; a hard kick lifts it.
export function kick(p, ball, tx, ty, power, lift) {
  const dx = tx - p.x, dy = ty - p.y;
  const d = Math.hypot(dx, dy) || 1;
  const speed = Math.min(power, BALL.maxSpeed);
  ball.vx = (dx / d) * speed;
  ball.vy = (dy / d) * speed;
  if (lift) { ball.vz = 260 + power * 0.35; }
}
