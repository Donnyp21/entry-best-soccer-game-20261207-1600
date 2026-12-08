// Ember Cup — game: match flow, input, teams, goals, tournament spine.
// One job: own the state machine (title → playing → goal → full-time) and
// drive physics + AI + rendering each frame. The ?shot= param stages states
// for screenshots: cover (kickoff), goal (celebration), end (full-time).
import { PITCH, MATCH_SECONDS, PLAYER, TEAMS, LADDER, FORMATION, BALL } from './config.js';
import { clamp, dist, makeBall, stepBall, stepPlayer, separate, dribble, kick } from './physics.js';
import { aiTargets, aiWantsShot, aiPassTarget } from './ai.js';
import { drawPitch, drawPlayer, drawBall, drawScoreboard, drawBanner, drawHintBar, fmtClock } from './render.js';
import { playKick, playWhistle, playCheer, unlockAudio, toggleMute } from './audio.js';

export function createGame(canvas) {
  const ctx = canvas.getContext('2d');
  const state = {
    phase: 'title',           // title | playing | goal | fulltime | paused
    roundIndex: 0,
    score: { home: 0, away: 0 },
    clock: MATCH_SECONDS,
    time: 0,
    goalTimer: 0,
    goalScorer: null,
    winner: null,
    cupWon: false,
    controlled: 4,            // index of the player you control (the forward)
    stamina: PLAYER.staminaMax,
    charge: 0,
    charging: false,
    message: '',
    messageTimer: 0,
    keys: {},
    mouse: null,
    crowdHeat: 0,
  };
  let home = [], away = [], ball = makeBall(640, 334);

  function makeTeam(teamKey, attackingRight) {
    const team = TEAMS[teamKey];
    return FORMATION.map((f, i) => {
      const hx = attackingRight ? f.hx : 1 - f.hx;
      return {
        num: i + 1, team: teamKey, role: f.role,
        x: PITCH.x + hx * PITCH.w, y: PITCH.y + f.hy * PITCH.h,
        vx: 0, vy: 0, face: attackingRight ? 0 : Math.PI,
        hasBall: false,
      };
    });
  }

  function kickoff() {
    home = makeTeam('home', true);
    away = makeTeam('away', false);
    ball = makeBall(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2);
    state.controlled = 4;
    state.stamina = PLAYER.staminaMax;
    state.charge = 0; state.charging = false;
  }

  function startMatch() {
    state.score = { home: 0, away: 0 };
    state.clock = MATCH_SECONDS;
    state.goalTimer = 0;
    state.goalScorer = null;
    state.winner = null;
    state.cupWon = false;
    state.crowdHeat = 0;
    kickoff();
    state.phase = 'playing';
    playWhistle(1);
  }

  function nextRound() {
    state.roundIndex++;
    startMatch();
  }

  function endMatch() {
    state.phase = 'fulltime';
    const won = state.score.home > state.score.away;
    const drew = state.score.home === state.score.away;
    if (won && state.roundIndex === LADDER.length - 1) state.cupWon = true;
    state.winner = drew ? 'draw' : won ? 'home' : 'away';
    playWhistle(3);
    if (won) playCheer();
  }

  function onGoal(teamKey) {
    state.score[teamKey]++;
    state.goalScorer = teamKey;
    state.phase = 'goal';
    state.goalTimer = 2.6;
    state.crowdHeat = 1;
    playCheer();
    playWhistle(1);
    state.message = teamKey === 'home' ? 'GOAL! The Ember Reds strike!' : 'GOAL for the Blues…';
    state.messageTimer = 2.6;
  }

  function checkGoal() {
    const cy = PITCH.y + PITCH.h / 2;
    if (ball.x < PITCH.x - 4 && Math.abs(ball.y - cy) < PITCH.goalHalf) onGoal('away');
    else if (ball.x > PITCH.x + PITCH.w + 4 && Math.abs(ball.y - cy) < PITCH.goalHalf) onGoal('home');
  }

  function nearestTeammateToBall(team, self) {
    let best = null, bd = Infinity;
    for (const p of team) {
      if (p === self) continue;
      const d = dist(p.x, p.y, ball.x, ball.y);
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }

  function controlInput(dt) {
    const k = state.keys;
    const me = home[state.controlled];
    let ax = 0, ay = 0;
    if (k['arrowleft'] || k['a']) ax -= 1;
    if (k['arrowright'] || k['d']) ax += 1;
    if (k['arrowup'] || k['w']) ay -= 1;
    if (k['arrowdown'] || k['s']) ay += 1;
    if (state.mouse) {
      ax = state.mouse.x - me.x; ay = state.mouse.y - me.y;
      const d = Math.hypot(ax, ay);
      if (d < 8) { ax = 0; ay = 0; state.mouse = null; }
      else { ax /= d; ay /= d; }
    }
    const sprinting = (k['shift']) && state.stamina > 1 && (ax !== 0 || ay !== 0);
    if (sprinting) state.stamina = Math.max(0, state.stamina - PLAYER.staminaDrain * dt);
    else state.stamina = Math.min(PLAYER.staminaMax, state.stamina + PLAYER.staminaRegen * dt);
    const speed = PLAYER.maxSpeed * (sprinting ? PLAYER.sprintMult : 1);
    // Accelerate directly toward input direction.
    const len = Math.hypot(ax, ay) || 1;
    me.vx += (ax / len) * PLAYER.accel * dt * (ax !== 0 || ay !== 0 ? 1 : 0);
    me.vy += (ay / len) * PLAYER.accel * dt * (ax !== 0 || ay !== 0 ? 1 : 0);
    const sp = Math.hypot(me.vx, me.vy);
    if (sp > speed) { me.vx = (me.vx / sp) * speed; me.vy = (me.vy / sp) * speed; }
    me.vx *= Math.pow(0.86, dt * 60);
    me.vy *= Math.pow(0.86, dt * 60);
    me.x = clamp(me.x + me.vx * dt, PITCH.x - 6, PITCH.x + PITCH.w + 6);
    me.y = clamp(me.y + me.vy * dt, PITCH.y - 6, PITCH.y + PITCH.h + 6);
    if (Math.abs(me.vx) > 12 || Math.abs(me.vy) > 12) me.face = Math.atan2(me.vy, me.vx);

    // Auto-switch control to the home player nearest the ball when defending.
    const ballOwner = home.reduce((best, p, i) => {
      const d = dist(p.x, p.y, ball.x, ball.y);
      return d < best.d ? { i, d } : best;
    }, { i: state.controlled, d: Infinity });
    if (ballOwner.d < 120 && ballOwner.i !== state.controlled) state.controlled = ballOwner.i;
  }

  function shoot() {
    const me = home[state.controlled];
    if (dist(me.x, me.y, ball.x, ball.y) > 40) return;
    const power = 380 + state.charge * 520;
    const gy = PITCH.y + PITCH.h / 2 + (Math.random() - 0.5) * 70;
    kick(me, ball, PITCH.x + PITCH.w + 30, gy, power, state.charge > 0.45);
    playKick(state.charge > 0.45);
    state.charge = 0; state.charging = false;
  }

  function pass() {
    const me = home[state.controlled];
    if (dist(me.x, me.y, ball.x, ball.y) > 40) return;
    // Pass to the teammate furthest upfield (toward the right goal).
    let best = null, bestX = -Infinity;
    for (const p of home) {
      if (p === me) continue;
      const ahead = p.x - me.x;
      if (p.x > bestX && ahead > -40) { bestX = p.x; best = p; }
    }
    if (best) {
      kick(me, ball, best.x, best.y, PLAYER.passPower, false);
      playKick(false);
    }
  }

  function stepHomeTeammates(dt) {
    for (let i = 0; i < home.length; i++) {
      if (i === state.controlled) continue;
      const p = home[i];
      const f = FORMATION[i];
      const baseX = PITCH.x + f.hx * PITCH.w;
      const baseY = PITCH.y + f.hy * PITCH.h;
      let tx = baseX, ty = baseY;
      const dBall = dist(p.x, p.y, ball.x, ball.y);
      if (i === 0) {
        tx = PITCH.x + 26;
        ty = PITCH.y + PITCH.h / 2 + (ball.y - (PITCH.y + PITCH.h / 2)) * 0.35;
        if (ball.x < PITCH.x + PITCH.w * 0.18 && dBall < 130) { tx = ball.x; ty = ball.y; }
      } else if (dBall < 150 && nearestTeammateToBall(home, p) === p && ball.x < PITCH.x + PITCH.w * 0.6) {
        tx = ball.x; ty = ball.y; // nearest teammate presses a loose ball
      } else {
        tx = baseX + (ball.x - (PITCH.x + PITCH.w / 2)) * 0.25;
        ty = baseY + (ball.y - (PITCH.y + PITCH.h / 2)) * 0.3;
      }
      stepPlayer(p, tx, ty, dt, PLAYER.maxSpeed * 0.92);
    }
  }

  function stepAway(dt) {
    const ladder = LADDER[state.roundIndex];
    const scoreDiff = state.score.away - state.score.home; // AI's perspective
    const targets = aiTargets(away, ball, scoreDiff, ladder, dt, state.time);
    for (let i = 0; i < away.length; i++) {
      stepPlayer(away[i], targets[i].tx, targets[i].ty, dt, targets[i].speed);
    }
    // AI ball carrier: shoot or pass.
    const carrier = away.find((p) => dist(p.x, p.y, ball.x, ball.y) < 30 && ball.z === 0);
    if (carrier) {
      if (aiWantsShot(carrier, ball, ladder, scoreDiff)) {
        const gy = PITCH.y + PITCH.h / 2 + (Math.random() - 0.5) * 80;
        kick(carrier, ball, PITCH.x - 30, gy, 560 + Math.random() * 200, Math.random() < 0.4);
        playKick(true);
      } else if (Math.random() < 0.02) {
        const t = aiPassTarget(away, away.indexOf(carrier));
        if (t) kick(carrier, ball, t.x, t.y, PLAYER.passPower, false);
      }
    }
  }

  function update(dt) {
    state.time += dt;
    if (state.phase === 'playing') {
      state.clock -= dt;
      if (state.clock <= 0) { state.clock = 0; endMatch(); return; }
      if (state.charging) state.charge = Math.min(1, state.charge + dt * 1.4);
      controlInput(dt);
      stepHomeTeammates(dt);
      stepAway(dt);
      stepBall(ball, dt);
      for (const p of [...home, ...away]) dribble(p, ball);
      for (let i = 0; i < home.length; i++) for (let j = 0; j < away.length; j++) separate(home[i], away[j]);
      for (let i = 0; i < home.length; i++) for (let j = i + 1; j < home.length; j++) separate(home[i], home[j]);
      for (let i = 0; i < away.length; i++) for (let j = i + 1; j < away.length; j++) separate(away[i], away[j]);
      checkGoal();
    } else if (state.phase === 'goal') {
      state.goalTimer -= dt;
      stepBall(ball, dt);
      if (state.goalTimer <= 0) {
        kickoff();
        state.phase = 'playing';
        state.message = '';
        playWhistle(1);
      }
    }
    if (state.messageTimer > 0) state.messageTimer -= dt;
    state.crowdHeat = Math.max(0, state.crowdHeat - dt * 0.25);
  }

  function render() {
    const ladder = LADDER[state.roundIndex];
    const view = {
      score: state.score, clock: state.clock, ladder,
    };
    drawPitch(ctx, state.time + state.crowdHeat * 6);
    // Draw order: away (defending left) under home, ball on top.
    for (const p of away) drawPlayer(ctx, p, TEAMS.away, false, state.time);
    for (let i = 0; i < home.length; i++) drawPlayer(ctx, home[i], TEAMS.home, i === state.controlled && state.phase === 'playing', state.time);
    drawBall(ctx, ball);
    drawScoreboard(ctx, view);
    drawHintBar(ctx, state.stamina, state.charging ? state.charge : 0);

    if (state.phase === 'title') {
      ctx.fillStyle = 'rgba(8,12,10,0.72)';
      ctx.fillRect(0, 0, 1280, 720);
      ctx.fillStyle = '#ffd43b';
      ctx.font = 'bold 84px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('EMBER CUP', 640, 190);
      ctx.fillStyle = '#fff';
      ctx.font = '26px sans-serif';
      ctx.fillText('Street soccer under the floodlights — win three rounds, lift the cup.', 640, 250);
      ctx.font = '20px sans-serif';
      ctx.fillStyle = '#ffd43b';
      ctx.fillText('You are the Ember Reds. Beat the Dockers, Harbor FC, then Crown Rovers.', 640, 292);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 24px sans-serif';
      ctx.fillText('Press ENTER or click to kick off  •  90-second matches', 640, 350);
      ctx.font = '18px sans-serif';
      ctx.fillStyle = '#cfd8dc';
      ctx.fillText('Arrows / WASD move  •  SPACE shoot (hold to charge)  •  X pass  •  SHIFT sprint', 640, 392);
      ctx.fillText('The rival reads the score: behind, they press high — ahead, they park the bus.', 640, 424);
    } else if (state.phase === 'goal') {
      const homeGoal = state.goalScorer === 'home';
      drawBanner(ctx, 'GOAL!', `${TEAMS.home.short} ${state.score.home} — ${state.score.away} ${TEAMS.away.short}`, homeGoal ? '#69db7c' : '#74c0fc');
    } else if (state.phase === 'fulltime') {
      ctx.fillStyle = 'rgba(8,12,10,0.78)';
      ctx.fillRect(0, 0, 1280, 720);
      const won = state.winner === 'home';
      const drew = state.winner === 'draw';
      ctx.fillStyle = state.cupWon ? '#ffd43b' : won ? '#69db7c' : drew ? '#ffd43b' : '#ff6b6b';
      ctx.font = 'bold 64px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      if (state.cupWon) ctx.fillText('🏆 CHAMPIONS!', 640, 200);
      else if (won) ctx.fillText('YOU WIN THE ROUND!', 640, 200);
      else if (drew) ctx.fillText('FULL-TIME — A DRAW', 640, 200);
      else ctx.fillText('FULL-TIME — DEFEAT', 640, 200);
      ctx.fillStyle = '#fff';
      ctx.font = '34px sans-serif';
      ctx.fillText(`Ember Reds ${state.score.home} — ${state.score.away} ${LADDER[state.roundIndex].opponent}`, 640, 268);
      ctx.font = '22px sans-serif';
      if (state.cupWon) {
        ctx.fillText('Three rounds, three wins. The Ember Cup is yours — the crowd goes wild.', 640, 322);
        ctx.fillText('Press R to play again.', 640, 360);
      } else if (won) {
        ctx.fillText(`Round ${state.roundIndex + 1} of 3 cleared. Next up: ${LADDER[state.roundIndex + 1].label} vs ${LADDER[state.roundIndex + 1].opponent}.`, 640, 322);
        ctx.fillText('Press ENTER for the next round  •  R to replay this one.', 640, 360);
      } else {
        ctx.fillText(drew ? 'A draw ends the cup run here — the ladder demands a win.' : 'The cup run ends here. The Reds will be back.', 640, 322);
        ctx.fillText('Press R to try again.', 640, 360);
      }
      // Ladder progress dots.
      for (let i = 0; i < LADDER.length; i++) {
        const cx = 580 + i * 60;
        ctx.beginPath(); ctx.arc(cx, 420, 16, 0, Math.PI * 2);
        ctx.fillStyle = i < state.roundIndex || state.cupWon ? '#69db7c' : i === state.roundIndex ? '#ffd43b' : '#555';
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 14px sans-serif';
        ctx.fillText(String(i + 1), cx, 421);
      }
      ctx.fillStyle = '#cfd8dc';
      ctx.font = '16px sans-serif';
      ctx.fillText('Quarter-final  •  Semi-final  •  Final', 640, 452);
    } else if (state.phase === 'paused') {
      drawBanner(ctx, 'PAUSED', 'Press P to resume  •  R to restart the match', '#fff');
    }
    if (state.messageTimer > 0 && state.phase === 'playing') {
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 20px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(state.message, 640, 120);
    }
  }

  function onKeyDown(e) {
    const key = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) e.preventDefault();
    unlockAudio();
    if (key === 'm') { toggleMute(); return; }
    if (key === 'p') {
      if (state.phase === 'playing') state.phase = 'paused';
      else if (state.phase === 'paused') state.phase = 'playing';
      return;
    }
    if (key === 'r') { startMatch(); return; }
    if (key === 'enter') {
      if (state.phase === 'title') startMatch();
      else if (state.phase === 'fulltime' && state.winner === 'home' && !state.cupWon) nextRound();
      else if (state.phase === 'fulltime') startMatch();
      return;
    }
    if (key === ' ') {
      if (state.phase === 'playing' && !state.charging) { state.charging = true; state.charge = 0; }
      return;
    }
    state.keys[key] = true;
  }

  function onKeyUp(e) {
    const key = e.key.toLowerCase();
    if (key === ' ' && state.phase === 'playing' && state.charging) shoot();
    if (key === 'x' && state.phase === 'playing') pass();
    state.keys[key] = false;
  }

  function onClick(e) {
    unlockAudio();
    const rect = canvas.getBoundingClientRect();
    const sx = canvas.width / rect.width, sy = canvas.height / rect.height;
    const x = (e.clientX - rect.left) * sx, y = (e.clientY - rect.top) * sy;
    if (state.phase === 'title') { startMatch(); return; }
    if (state.phase === 'fulltime') {
      if (state.winner === 'home' && !state.cupWon) nextRound();
      else startMatch();
      return;
    }
    if (state.phase === 'playing') state.mouse = { x, y };
  }

  // Screenshot staging: ?shot=cover|goal|end stages a state without input.
  function applyShotParam() {
    const q = new URLSearchParams(location.search);
    const shot = q.get('shot');
    if (!shot) return;
    kickoff();
    if (shot === 'cover') {
      state.phase = 'playing';
      state.clock = 74;
      state.score = { home: 1, away: 0 };
      ball.x = 760; ball.y = 300; ball.vx = 120; ball.vy = -40;
      home[4].x = 720; home[4].y = 330;
      away[2].x = 800; away[2].y = 290;
    } else if (shot === 'goal') {
      state.phase = 'goal';
      state.goalTimer = 2.4;
      state.goalScorer = 'home';
      state.score = { home: 2, away: 1 };
      state.clock = 41;
      state.message = 'GOAL! The Ember Reds strike!';
      state.messageTimer = 2.4;
      ball.x = PITCH.x + PITCH.w - 10; ball.y = PITCH.y + PITCH.h / 2;
      home[4].x = 980; home[4].y = 300;
    } else if (shot === 'end') {
      state.phase = 'fulltime';
      state.score = { home: 3, away: 1 };
      state.clock = 0;
      state.winner = 'home';
      state.cupWon = true;
    }
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousedown', onClick);

  kickoff();
  applyShotParam();

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    render();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  return { state, startMatch, nextRound };
}
