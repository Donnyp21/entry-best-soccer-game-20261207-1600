// Ember Cup — render: everything drawn on the canvas.
// One job: draw the pitch, crowd, players, ball, HUD and screens. No game logic.
import { PITCH, TEAMS } from './config.js';

const STRIPES = ['#2f9e44', '#2b8f3e'];

export function drawPitch(ctx, time) {
  const { x, y, w, h } = PITCH;
  // Surround: dark stands with a dotted crowd that waves when the match is hot.
  ctx.fillStyle = '#17251c';
  ctx.fillRect(0, 0, 1280, 720);
  const wave = Math.sin(time * 2.2) * 1.5;
  for (let i = 0; i < 340; i++) {
    const px = 18 + ((i * 53) % 1244);
    const py = 14 + ((i * 97) % 44) + (i % 7 === 0 ? wave : 0);
    const py2 = 668 + ((i * 61) % 36) - (i % 7 === 0 ? wave : 0);
    ctx.fillStyle = ['#f1c40f', '#e74c3c', '#ecf0f1', '#3498db', '#9b59b6'][i % 5];
    ctx.fillRect(px, py, 4, 4);
    ctx.fillRect(px, py2, 4, 4);
  }
  // Striped grass.
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = STRIPES[i % 2];
    ctx.fillRect(x + (i * w) / 10, y, w / 10, h);
  }
  // Lines.
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, w, h);
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y); ctx.lineTo(x + w / 2, y + h);
  ctx.stroke();
  ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, 62, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, 5, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
  // Boxes and penalty spots.
  for (const side of [0, 1]) {
    const bx = side === 0 ? x : x + w - 150;
    ctx.strokeRect(bx, y + h / 2 - 130, 150, 260);
    const sx = side === 0 ? x + 100 : x + w - 100;
    ctx.beginPath(); ctx.arc(sx, y + h / 2, 4, 0, Math.PI * 2); ctx.fill();
    const gx = side === 0 ? x - 8 : x + w + 8;
    ctx.strokeRect(Math.min(bx, gx - 60), y + h / 2 - 70, 60, 140);
  }
  // Goals: white posts with a net grid.
  drawGoal(ctx, x - PITCH.goalDepth, y + h / 2 - PITCH.goalHalf, 'left');
  drawGoal(ctx, x + w, y + h / 2 - PITCH.goalHalf, 'right');
}

function drawGoal(ctx, gx, gy, side) {
  const gw = PITCH.goalDepth, gh = PITCH.goalHalf * 2;
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(gx, gy, gw, gh);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  for (let i = 1; i < 5; i++) {
    ctx.beginPath(); ctx.moveTo(gx + (gw * i) / 5, gy); ctx.lineTo(gx + (gw * i) / 5, gy + gh); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(gx, gy + (gh * i) / 5); ctx.lineTo(gx + gw, gy + (gh * i) / 5); ctx.stroke();
  }
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 5;
  ctx.strokeRect(gx, gy, gw, gh);
  ctx.fillStyle = '#fff';
  ctx.fillRect(side === 'left' ? gx + gw - 3 : gx, gy - 4, 6, 8);
  ctx.fillRect(side === 'left' ? gx + gw - 3 : gx, gy + gh - 4, 6, 8);
}

export function drawPlayer(ctx, p, team, isControlled, time) {
  const bob = Math.abs(p.vx) + Math.abs(p.vy) > 30 ? Math.sin(time * 14 + p.x) * 1.5 : 0;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(p.x, p.y + 13, 13, 5, 0, 0, Math.PI * 2); ctx.fill();
  // Body: kit circle with a dark ring and number.
  ctx.beginPath(); ctx.arc(p.x, p.y + bob, 13, 0, Math.PI * 2);
  ctx.fillStyle = team.color; ctx.fill();
  ctx.lineWidth = 2.5; ctx.strokeStyle = team.dark; ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), p.x, p.y + bob + 0.5);
  // Direction tick.
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y + bob);
  ctx.lineTo(p.x + Math.cos(p.face) * 17, p.y + bob + Math.sin(p.face) * 17);
  ctx.stroke();
  if (isControlled) {
    ctx.strokeStyle = '#ffd43b';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(p.x, p.y + bob, 18 + Math.sin(time * 5) * 2, 0, Math.PI * 2); ctx.stroke();
  }
}

export function drawBall(ctx, ball) {
  const scale = 1 + ball.z / 220;
  const y = ball.y - ball.z;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(ball.x, ball.y + 7, 8, 3.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(ball.x, y, 8 * scale, 0, Math.PI * 2);
  ctx.fillStyle = '#fff'; ctx.fill();
  ctx.lineWidth = 1.5; ctx.strokeStyle = '#222'; ctx.stroke();
  ctx.fillStyle = '#222';
  ctx.beginPath(); ctx.arc(ball.x - 2, y - 1, 2.4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(ball.x + 3, y + 2.5, 1.6, 0, Math.PI * 2); ctx.fill();
}

export function drawScoreboard(ctx, state) {
  const { home, away } = TEAMS;
  ctx.fillStyle = 'rgba(10,14,12,0.88)';
  roundRect(ctx, 390, 10, 500, 62, 10); ctx.fill();
  ctx.fillStyle = home.color; roundRect(ctx, 398, 16, 66, 40, 6); ctx.fill();
  ctx.fillStyle = away.color; roundRect(ctx, 816, 16, 66, 40, 6); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 17px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(home.short, 431, 37);
  ctx.fillText(away.short, 849, 37);
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(`${state.score.home}  -  ${state.score.away}`, 640, 37);
  ctx.font = 'bold 15px sans-serif';
  ctx.fillStyle = state.clock <= 10 ? '#ff6b6b' : '#ffd43b';
  ctx.fillText(fmtClock(state.clock), 640, 66);
  ctx.font = '13px sans-serif';
  ctx.fillStyle = '#cfd8dc';
  ctx.fillText(state.ladder.label + '  •  ' + state.ladder.opponent, 640, 86);
}

export function fmtClock(sec) {
  const s = Math.max(0, Math.ceil(sec));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawBanner(ctx, text, sub, color) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(0, 250, 1280, 130);
  ctx.fillStyle = color || '#ffd43b';
  ctx.font = 'bold 54px sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, 640, 300);
  if (sub) {
    ctx.fillStyle = '#fff';
    ctx.font = '22px sans-serif';
    ctx.fillText(sub, 640, 348);
  }
}

export function drawHintBar(ctx, stamina, charging) {
  ctx.fillStyle = 'rgba(10,14,12,0.8)';
  roundRect(ctx, 90, 664, 1100, 44, 8); ctx.fill();
  ctx.fillStyle = '#cfd8dc';
  ctx.font = '13px sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('Arrows/WASD move  •  SPACE shoot (hold to charge)  •  X pass  •  SHIFT sprint  •  P pause  •  R restart  •  M mute', 106, 686);
  // Stamina bar.
  ctx.fillStyle = '#333';
  roundRect(ctx, 1010, 676, 160, 14, 7); ctx.fill();
  ctx.fillStyle = stamina > 30 ? '#69db7c' : '#ffa94d';
  const w = 160 * Math.max(0, stamina) / 100;
  if (w > 2) { roundRect(ctx, 1010, 676, w, 14, 7); ctx.fill(); }
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('STAMINA', 1090, 683);
  if (charging > 0) {
    ctx.fillStyle = '#ff6b6b';
    roundRect(ctx, 560, 640, 160 * charging, 10, 5); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('SHOT POWER', 640, 632);
  }
}
