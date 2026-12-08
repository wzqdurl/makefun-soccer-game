// The ten players on the pitch: their spots, stamina, tackling and the
// switching that hands the human the player nearest the ball.

import { FORMATION, PITCH, PLAYER, PLAYER_NAMES, TEAMS } from './config.js';
import { clamp, distance } from './random.js';

export function pitchPoint(team, slot) {
  const u = slot.u;
  const v = slot.v;
  const x = team.attackRight
    ? PITCH.left + u * (PITCH.right - PITCH.left)
    : PITCH.right - u * (PITCH.right - PITCH.left);
  const y = PITCH.top + v * (PITCH.bottom - PITCH.top);
  return { x, y };
}

export function makePlayer(team, index, random) {
  const slot = FORMATION[index];
  const home = pitchPoint(team, slot);
  return {
    team: team.key,
    index,
    role: slot.role,
    name: PLAYER_NAMES[team.key][index],
    x: home.x,
    y: home.y,
    vx: 0,
    vy: 0,
    facing: team.attackRight ? 0 : Math.PI, // radians, toward the goal they attack
    stamina: PLAYER.staminaMax,
    sprinting: false,
    tackleTimer: 0,
    tackleCooldown: 0,
    lungeX: 0,
    lungeY: 0,
    number: index + 1,
    skin: team.skinTones[index % team.skinTones.length],
    wobble: random() * Math.PI * 2, // per-player run-cycle offset
  };
}

export function makeTeam(team, random) {
  return FORMATION.map((_, index) => makePlayer(team, index, random));
}

/** The goalkeeper of a team. */
export function goalkeeper(players) {
  return players.find((p) => p.role === 'GK');
}

/** Outfield players only. */
export function outfield(players) {
  return players.filter((p) => p.role !== 'GK');
}

/**
 * Move one player toward a target point for a step, with acceleration, sprint
 * and stamina. Returns nothing; the player is moved in place.
 */
export function movePlayerToward(player, targetX, targetY, sprint, dt) {
  const dx = targetX - player.x;
  const dy = targetY - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 2) {
    player.vx *= Math.max(0, 1 - 8 * dt);
    player.vy *= Math.max(0, 1 - 8 * dt);
  } else {
    const wantSprint = sprint && player.stamina > 1;
    const speed = wantSprint ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
    const tx = (dx / dist) * speed;
    const ty = (dy / dist) * speed;
    player.vx += clamp(tx - player.vx, -PLAYER.accel * dt, PLAYER.accel * dt);
    player.vy += clamp(ty - player.vy, -PLAYER.accel * dt, PLAYER.accel * dt);
    player.facing = Math.atan2(dy, dx);
    player.sprinting = wantSprint;
    if (wantSprint) {
      player.stamina = Math.max(0, player.stamina - PLAYER.sprintDrain * dt);
    }
  }
  if (!player.sprinting) {
    player.stamina = Math.min(PLAYER.staminaMax, player.stamina + PLAYER.staminaRegen * dt);
  }
  if (player.tackleTimer > 0) {
    player.tackleTimer -= dt;
    player.x += player.lungeX * dt;
    player.y += player.lungeY * dt;
  } else {
    player.x += player.vx * dt;
    player.y += player.vy * dt;
  }
  player.x = clamp(player.x, PITCH.left - 14, PITCH.right + 14);
  player.y = clamp(player.y, PITCH.top - 10, PITCH.bottom + 10);
  if (player.tackleCooldown > 0) player.tackleCooldown -= dt;
}

/** Start a tackle lunge in the player's facing direction. */
export function startTackle(player) {
  if (player.tackleCooldown > 0 || player.tackleTimer > 0) return false;
  player.tackleTimer = 0.22;
  player.tackleCooldown = PLAYER.tackleCooldown;
  player.lungeX = Math.cos(player.facing) * PLAYER.tackleLunge;
  player.lungeY = Math.sin(player.facing) * PLAYER.tackleLunge;
  return true;
}

/** The nearest outfield player of a team to a point. */
export function nearestOutfield(players, x, y) {
  let best = null;
  let bestDist = Infinity;
  for (const p of outfield(players)) {
    const d = distance(p.x, p.y, x, y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

/** True when the player is close enough to the ball to trap it. */
export function canTrap(player, ball) {
  return ball.z < 26 && distance(player.x, player.y, ball.x, ball.y) < PLAYER.radius + BALL_RADIUS + 4;
}

export const BALL_RADIUS = 7;
