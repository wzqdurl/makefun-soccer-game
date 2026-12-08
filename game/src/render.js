// Everything the eye sees: the striped pitch with its marked areas, the two
// goals and their nets, the crowd in the stands, the players in their kits,
// the ball with its shadow and height, the scoreboard, and every screen.

import { PITCH, TEAMS, VIEW } from './config.js';
import { PHASES } from './match.js';
import { clamp, makeRandom } from './random.js';

const STRIPES = 12;
const CROWD_COLORS = ['#f4d35e', '#ee964b', '#f95738', '#5aa9e6', '#7fb069', '#ef476f', '#ffffff', '#ffd166'];

// The crowd is fixed at load: same faces in the same seats every match.
function buildCrowd() {
  const random = makeRandom(20261207);
  const dots = [];
  const addStrip = (x0, y0, x1, y1, step) => {
    for (let x = x0; x < x1; x += step) {
      for (let y = y0; y < y1; y += step) {
        if (random() < 0.24) continue; // empty seats
        dots.push({
          x: x + random() * 8,
          y: y + random() * 6,
          color: CROWD_COLORS[Math.floor(random() * CROWD_COLORS.length)],
          phase: random() * Math.PI * 2,
          size: 2.5 + random() * 2,
        });
      }
    }
  };
  addStrip(16, 14, VIEW.width - 16, 100, 13); // north stand
  addStrip(16, 664, VIEW.width - 16, 712, 13); // south stand
  addStrip(14, 120, 78, 660, 13); // west stand
  addStrip(1206, 120, 1266, 660, 13); // east stand
  return dots;
}

const CROWD = buildCrowd();
const confetti = [];

export function noteGoalEvent(match) {
  const midY = (PITCH.top + PITCH.bottom) / 2;
  const goalX = match.lastGoalTeam === 'home' ? PITCH.right : PITCH.left;
  for (let i = 0; i < 160; i += 1) {
    confetti.push({
      x: goalX + (Math.random() - 0.5) * 160,
      y: midY + (Math.random() - 0.5) * 160,
      vx: (Math.random() - 0.5) * 260,
      vy: -60 - Math.random() * 220,
      color: CROWD_COLORS[i % CROWD_COLORS.length],
      size: 3 + Math.random() * 4,
      life: 1.6 + Math.random() * 0.8,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 8,
    });
  }
}

function drawCrowd(ctx, time, excitement) {
  for (const dot of CROWD) {
    const bounce = excitement > 0.25 ? Math.abs(Math.sin(time * 9 + dot.phase)) * excitement * 7 : 0;
    ctx.fillStyle = dot.color;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y - bounce, dot.size, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPitch(ctx) {
  const { left, top, right, bottom, goalMouthHalf } = PITCH;
  const width = right - left;
  const height = bottom - top;
  const midX = (left + right) / 2;
  const midY = (top + bottom) / 2;

  // Mowing stripes.
  for (let i = 0; i < STRIPES; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#2f8f4e' : '#2a8146';
    ctx.fillRect(left + (width / STRIPES) * i, top, width / STRIPES + 1, height);
  }

  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  ctx.strokeRect(left, top, width, height);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(midX, top);
  ctx.lineTo(midX, bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(midX, midY, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(midX, midY, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, goal areas and spots, both ends.
  for (const side of [1, -1]) {
    const gx = side === 1 ? left : right;
    const dir = side === 1 ? 1 : -1;
    ctx.strokeRect(side === 1 ? left : right - 150, midY - 130, 150, 260);
    ctx.strokeRect(side === 1 ? left : right - 62, midY - 78, 62, 156);
    ctx.beginPath();
    ctx.arc(gx + dir * 104, midY, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty arc.
    ctx.beginPath();
    ctx.arc(gx + dir * 104, midY, 52, side === 1 ? -0.9 : Math.PI - 0.9, side === 1 ? 0.9 : Math.PI + 0.9);
    ctx.stroke();
    // Corner arcs (quarter-circles inside the pitch).
    const cornerArcs = [
      { x: gx, y: top, start: side === 1 ? 0 : Math.PI / 2, end: side === 1 ? Math.PI / 2 : Math.PI },
      { x: gx, y: bottom, start: side === 1 ? -Math.PI / 2 : Math.PI, end: side === 1 ? 0 : Math.PI * 1.5 },
    ];
    for (const arc of cornerArcs) {
      ctx.beginPath();
      ctx.arc(arc.x, arc.y, 18, arc.start, arc.end);
      ctx.stroke();
    }
  }
  // Goal mouths.
  ctx.lineWidth = 4;
  for (const side of [1, -1]) {
    const gx = side === 1 ? left : right;
    ctx.beginPath();
    ctx.moveTo(gx, midY - goalMouthHalf);
    ctx.lineTo(gx, midY + goalMouthHalf);
    ctx.stroke();
  }
}

function drawGoal(ctx, side) {
  const midY = (PITCH.top + PITCH.bottom) / 2;
  const { top, bottom, goalMouthHalf, goalDepth } = PITCH;
  void top;
  void bottom;
  const gx = side === 'left' ? PITCH.left : PITCH.right;
  const dir = side === 'left' ? -1 : 1;
  const x0 = gx;
  const x1 = gx + dir * goalDepth;
  // Net.
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(Math.min(x0, x1), midY - goalMouthHalf, goalDepth, goalMouthHalf * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 6; i += 1) {
    const y = midY - goalMouthHalf + (goalMouthHalf * 2 * i) / 6;
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.lineTo(x1, y);
    ctx.stroke();
  }
  for (let i = 0; i <= 3; i += 1) {
    const x = x0 + ((x1 - x0) * i) / 3;
    ctx.beginPath();
    ctx.moveTo(x, midY - goalMouthHalf);
    ctx.lineTo(x, midY + goalMouthHalf);
    ctx.stroke();
  }
  // Posts.
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(gx - 3, midY - goalMouthHalf - 3, 6, 6);
  ctx.fillRect(gx - 3, midY + goalMouthHalf - 3, 6, 6);
}

function drawBall(ctx, ball) {
  // Shadow stays on the grass; the ball rises above it.
  const shadowScale = clamp(1 - ball.z / 260, 0.55, 1);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 4, 9 * shadowScale, 3.5 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = ball.y - ball.z * 0.85;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, by, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1c1c1c';
  ctx.lineWidth = 1;
  ctx.stroke();
  // Spinning pentagon patches, so the ball reads at speed.
  ctx.fillStyle = '#1c1c1c';
  const spin = ball.spin;
  for (let i = 0; i < 3; i += 1) {
    const a = spin + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(a) * 4, by + Math.sin(a) * 4, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayer(ctx, player, team, isControlled, time) {
  const running = Math.hypot(player.vx, player.vy) > 40;
  const bob = running ? Math.sin(time * 14 + player.wobble) * 1.5 : 0;
  if (isControlled) {
    ctx.strokeStyle = '#ffd23d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(player.x, player.y, 20 + Math.sin(time * 5) * 2, 0, Math.PI * 2);
    ctx.stroke();
    // Direction tick.
    ctx.beginPath();
    ctx.moveTo(player.x + Math.cos(player.facing) * 22, player.y + Math.sin(player.facing) * 22);
    ctx.lineTo(player.x + Math.cos(player.facing) * 30, player.y + Math.sin(player.facing) * 30);
    ctx.stroke();
  }
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(player.x, player.y + 11, 11, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body: shirt, then head.
  ctx.fillStyle = team.shirt;
  ctx.beginPath();
  ctx.arc(player.x, player.y + bob, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.shirtTrim;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = player.skin;
  ctx.beginPath();
  ctx.arc(player.x, player.y - 4 + bob, 6.5, 0, Math.PI * 2);
  ctx.fill();
  // Shirt number.
  ctx.fillStyle = team.shirtTrim;
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), player.x, player.y + 5 + bob);
  if (isControlled) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText(player.name, player.x, player.y - 30);
  }
}

function formatClock(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function drawScoreboard(ctx, match) {
  const cx = VIEW.width / 2;
  ctx.fillStyle = 'rgba(10,20,14,0.85)';
  roundRect(ctx, cx - 210, 10, 420, 52, 10);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${TEAMS.home.short}  ${match.score.home} — ${match.score.away}  ${TEAMS.away.short}`, cx, 28);
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = match.clock <= 30 && match.phase === PHASES.PLAY ? '#ffb020' : '#cfe8d8';
  ctx.fillText(formatClock(match.clock), cx, 50);
  // Team colour chips.
  ctx.fillStyle = TEAMS.home.shirt;
  ctx.fillRect(cx - 200, 24, 14, 14);
  ctx.fillStyle = TEAMS.away.shirt;
  ctx.fillRect(cx + 186, 24, 14, 14);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawStaminaAndPower(ctx, match) {
  const controlled = match.controlled;
  if (!controlled || match.phase !== PHASES.PLAY) return;
  // Stamina bar, bottom left.
  const x = 24;
  const y = VIEW.height - 34;
  ctx.fillStyle = 'rgba(10,20,14,0.8)';
  roundRect(ctx, x - 8, y - 8, 220, 26, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('STAMINA', x, y + 1);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(x + 74, y - 5, 120, 10);
  ctx.fillStyle = controlled.stamina > 30 ? '#ffd23d' : '#ff5a3c';
  ctx.fillRect(x + 74, y - 5, 120 * (controlled.stamina / 100), 10);
  // Shot power meter while charging.
  if (match.shotCharge > 0) {
    const cx = VIEW.width / 2;
    ctx.fillStyle = 'rgba(10,20,14,0.85)';
    roundRect(ctx, cx - 130, VIEW.height - 66, 260, 20, 8);
    ctx.fill();
    ctx.fillStyle = '#ff5a3c';
    ctx.fillRect(cx - 122, VIEW.height - 60, 244 * match.shotCharge, 8);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SHOT POWER — release to strike', cx, VIEW.height - 74);
  }
}

function drawHint(ctx, match) {
  if (match.phase !== PHASES.PLAY) return;
  const text = 'Move WASD / Arrows · X pass / tackle · hold Z shoot · Shift sprint · click to pass · P pause · M mute';
  ctx.font = '12px system-ui, sans-serif';
  const width = ctx.measureText(text).width;
  const x = VIEW.width - 20 - width;
  const y = VIEW.height - 26;
  ctx.fillStyle = 'rgba(10,20,14,0.8)';
  roundRect(ctx, x - 10, y - 11, width + 20, 22, 9);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

function banner(ctx, big, small, color) {
  const cx = VIEW.width / 2;
  const cy = VIEW.height / 2 - 40;
  ctx.fillStyle = 'rgba(8,16,12,0.72)';
  ctx.fillRect(0, cy - 74, VIEW.width, 148);
  ctx.fillStyle = color ?? '#ffd23d';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(big, cx, cy - 16);
  if (small) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(small, cx, cy + 38);
  }
}

function drawTitle(ctx, match) {
  ctx.fillStyle = 'rgba(6,14,10,0.74)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const cx = VIEW.width / 2;
  ctx.fillStyle = '#ffd23d';
  ctx.font = 'bold 76px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('VERDANT STRIKERS', cx, 170);
  ctx.fillStyle = '#ffffff';
  ctx.font = '24px system-ui, sans-serif';
  ctx.fillText('Five-a-side under the lights — you are the Rovers in green.', cx, 222);
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillStyle = '#7ee2a8';
  ctx.fillText('VERDANT ROVERS', cx - 190, 292);
  ctx.fillStyle = '#ff8a80';
  ctx.fillText('CRIMSON COAST', cx + 190, 292);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('VS', cx, 292);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillStyle = '#e8f5ec';
  const lines = [
    'Move  WASD or Arrow keys          Pass / Tackle  X  (or click the pitch)',
    'Shoot  hold Z or Space, release to strike — longer hold, harder and higher',
    'Sprint  Shift (drains stamina)          Pause  P          Mute  M',
    'First to the final whistle wins. Three minutes, no extra time.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, cx, 356 + i * 30));
  ctx.fillStyle = '#ffd23d';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('Press Enter or click to kick off', cx, 510);
}

function drawFullTime(ctx, match) {
  ctx.fillStyle = 'rgba(6,14,10,0.8)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const cx = VIEW.width / 2;
  const { home, away } = match.score;
  const result = home > away ? 'THE ROVERS WIN!' : home < away ? 'CRIMSON COAST TAKE IT' : 'A HARD-FOUGHT DRAW';
  ctx.fillStyle = '#ffd23d';
  ctx.font = 'bold 58px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FULL TIME', cx, 170);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText(result, cx, 232);
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(`${TEAMS.home.short}  ${home} — ${away}  ${TEAMS.away.short}`, cx, 296);
  const totalPoss = match.stats.possession.home + match.stats.possession.away || 1;
  const homePoss = Math.round((match.stats.possession.home / totalPoss) * 100);
  ctx.font = '19px system-ui, sans-serif';
  ctx.fillStyle = '#e8f5ec';
  const lines = [
    `Shots   ${match.stats.shots.home} — ${match.stats.shots.away}`,
    `Passes   ${match.stats.passes.home} — ${match.stats.passes.away}`,
    `Possession   ${homePoss}% — ${100 - homePoss}%`,
    `Tackles   ${match.stats.tackles.home} — ${match.stats.tackles.away}`,
  ];
  lines.forEach((line, i) => ctx.fillText(line, cx, 360 + i * 32));
  ctx.fillStyle = '#ffd23d';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('Press Enter for a rematch', cx, 520);
}

function drawPause(ctx) {
  ctx.fillStyle = 'rgba(6,14,10,0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  banner(ctx, 'PAUSED', 'Press P to resume', '#ffffff');
}

/** Draw one frame of the match. `time` is seconds since the page loaded. */
export function draw(ctx, match, time, paused) {
  // The stands behind everything.
  ctx.fillStyle = '#17301f';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawCrowd(ctx, time, match.crowd);

  drawPitch(ctx);
  drawGoal(ctx, 'left');
  drawGoal(ctx, 'right');

  // Players, sorted so lower ones draw over higher ones.
  const all = [...match.home, ...match.away].sort((a, b) => a.y - b.y);
  for (const player of all) {
    drawPlayer(ctx, player, TEAMS[player.team], player === match.controlled && match.phase === PHASES.PLAY, time);
  }
  drawBall(ctx, match.ball);

  // Confetti falls over the pitch.
  for (let i = confetti.length - 1; i >= 0; i -= 1) {
    const piece = confetti[i];
    piece.life -= 1 / 60;
    piece.vy += 320 * (1 / 60);
    piece.x += piece.vx * (1 / 60);
    piece.y += piece.vy * (1 / 60);
    piece.rot += piece.vr * (1 / 60);
    if (piece.life <= 0) {
      confetti.splice(i, 1);
      continue;
    }
    ctx.save();
    ctx.translate(piece.x, piece.y);
    ctx.rotate(piece.rot);
    ctx.globalAlpha = Math.min(1, piece.life);
    ctx.fillStyle = piece.color;
    ctx.fillRect(-piece.size / 2, -piece.size / 4, piece.size, piece.size / 2);
    ctx.restore();
  }
  ctx.globalAlpha = 1;

  drawScoreboard(ctx, match);
  drawStaminaAndPower(ctx, match);
  drawHint(ctx, match);

  if (match.phase === PHASES.TITLE) drawTitle(ctx, match);
  if (match.phase === PHASES.KICKOFF) {
    banner(ctx, match.phaseTime < 0.8 ? 'KICK-OFF' : 'PLAY!', `${TEAMS.home.name} vs ${TEAMS.away.name}`, '#ffffff');
  }
  if (match.phase === PHASES.GOAL) {
    const team = TEAMS[match.lastGoalTeam];
    banner(ctx, 'GOAL!', `${team.name} — ${match.score.home} : ${match.score.away}`, team.shirt);
  }
  if (match.phase === PHASES.FULLTIME) drawFullTime(ctx, match);
  if (paused && match.phase === PHASES.PLAY) drawPause(ctx);
}
