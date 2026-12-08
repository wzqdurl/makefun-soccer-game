// The brains: where every non-human player runs, when the AI passes or
// shoots, how the keeper reads a shot, and who presses the ball carrier.
// The human's teammates use the same code as the opponents, so both sides
// play the same game.

import { AI, PITCH, PLAYER, TEAMS } from './config.js';
import { angleTo, chancePerSecond, clamp, distance } from './random.js';
import { goalkeeper, nearestOutfield, outfield, pitchPoint } from './players.js';
import { FORMATION } from './config.js';

function goalCenter(teamKey) {
  const attacksRight = TEAMS[teamKey].attackRight;
  return {
    x: attacksRight ? PITCH.right : PITCH.left,
    y: (PITCH.top + PITCH.bottom) / 2,
  };
}

function ownGoalCenter(teamKey) {
  const attacksRight = TEAMS[teamKey].attackRight;
  return {
    x: attacksRight ? PITCH.left : PITCH.right,
    y: (PITCH.top + PITCH.bottom) / 2,
  };
}

/** Where a player stands when their team does not have the ball: home slot, shifted toward the ball. */
export function defensiveSpot(player, team, ball) {
  const slot = FORMATION[player.index];
  const home = pitchPoint(team, slot);
  const shift = player.role === 'GK' ? 0.05 : 0.3;
  return {
    x: home.x + (ball.x - home.x) * shift,
    y: home.y + (ball.y - home.y) * (player.role === 'GK' ? 0.35 : shift),
  };
}

/** Where a player stands when their team has the ball: push up and spread out. */
export function attackingSpot(player, team, ball) {
  const slot = FORMATION[player.index];
  const home = pitchPoint(team, slot);
  const push = player.role === 'GK' ? 0.02 : 0.22;
  const attackX = TEAMS[team.key].attackRight ? 1 : -1;
  return {
    x: clamp(home.x + attackX * push * (PITCH.right - PITCH.left) + (ball.x - home.x) * 0.12, PITCH.left + 10, PITCH.right - 10),
    y: clamp(home.y + (ball.y - home.y) * 0.15, PITCH.top + 10, PITCH.bottom - 10),
  };
}

/**
 * Pick the best teammate to pass to: the one most in the direction `angle`
 * who is open and ahead of the passer. Returns the player or null.
 */
export function choosePassTarget(passer, teammates, angle) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of teammates) {
    if (mate === passer) continue;
    const d = distance(passer.x, passer.y, mate.x, mate.y);
    if (d < 40 || d > 560) continue;
    const a = angleTo(passer.x, passer.y, mate.x, mate.y);
    let diff = Math.abs(a - angle);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    // Ahead and in line with the pass direction scores best; a forward pass
    // into space beats a safe sideways one.
    const forward = TEAMS[passer.team].attackRight ? mate.x - passer.x : passer.x - mate.x;
    const score = -diff * 220 + Math.min(d, 320) * 0.25 + Math.max(0, forward) * 0.35;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

/**
 * One AI step for a player who does NOT have the ball. Returns a movement
 * target {x, y} and whether to sprint. The carrier's teammates make runs;
 * the other side presses or holds its shape.
 */
export function aiOffBall(player, team, ownPlayers, foePlayers, ball, dt, passTarget) {
  const carrier = ball.carrier;
  const weHaveIt = carrier && carrier.team === player.team;
  if (player.role === 'GK') {
    const goal = ownGoalCenter(player.team);
    const ballY = clamp(ball.y, (PITCH.top + PITCH.bottom) / 2 - PITCH.goalMouthHalf, (PITCH.top + PITCH.bottom) / 2 + PITCH.goalMouthHalf);
    const out = weHaveIt ? 26 : 16;
    const dir = TEAMS[player.team].attackRight ? 1 : -1;
    return { x: goal.x + dir * out, y: ballY, sprint: false };
  }
  // The pass is coming to this player: go and meet it.
  if (!carrier && player === passTarget) {
    return { x: ball.x + ball.vx * 0.3, y: ball.y + ball.vy * 0.3, sprint: true };
  }
  if (weHaveIt) {
    // Make a run: push toward the opponent's goal, away from the carrier.
    const spot = attackingSpot(player, team, ball);
    const goal = goalCenter(player.team);
    const runX = spot.x + (goal.x > spot.x ? 60 : -60) * 0.4;
    return { x: clamp(runX, PITCH.left + 10, PITCH.right - 10), y: spot.y, sprint: false };
  }
  // Defending: the closest outfield player presses the carrier, the rest
  // drop into their defensive spots. With no carrier, the closest player
  // chases the loose ball instead of standing in formation.
  const closest = nearestOutfield(ownPlayers, ball.x, ball.y);
  if (!carrier) {
    if (closest === player) {
      return { x: ball.x + ball.vx * 0.25, y: ball.y + ball.vy * 0.25, sprint: true };
    }
    const spot = defensiveSpot(player, team, ball);
    return { x: spot.x, y: spot.y, sprint: false };
  }
  const ballClose = distance(player.x, player.y, ball.x, ball.y) < AI.pressRadius;
  if (closest === player && carrier && distance(player.x, player.y, carrier.x, carrier.y) < 420) {
    return { x: carrier.x, y: carrier.y, sprint: ballClose };
  }
  const spot = defensiveSpot(player, team, ball);
  return { x: spot.x, y: spot.y, sprint: false };
}

/**
 * One AI step for the player carrying the ball. Returns an action:
 * {move: {x, y}, sprint, passTo, shoot, shootPower}. Passing and shooting
 * are rolled per second, so the AI sometimes holds the ball and dribbles.
 */
export function aiOnBall(player, team, ownPlayers, foePlayers, ball, random, dt) {
  const goal = goalCenter(player.team);
  const distGoal = distance(player.x, player.y, goal.x, goal.y);
  const goalAngle = angleTo(player.x, player.y, goal.x, goal.y);
  const nearestFoe = foePlayers.reduce((best, foe) => {
    const d = distance(player.x, player.y, foe.x, foe.y);
    return d < best.d ? { foe, d } : best;
  }, { foe: null, d: Infinity });

  // Shoot when close, facing the goal, and not crowded out.
  if (distGoal < AI.shootRange && Math.abs(goalAngle - player.facing) < 0.9) {
    if (chancePerSecond(random, AI.shootChance, dt)) {
      return { move: { x: goal.x, y: goal.y }, sprint: false, shoot: true, shootPower: 0.55 + random() * 0.45 };
    }
  }
  // Pass when a defender is on top of the carrier.
  if (nearestFoe.d < 48 && chancePerSecond(random, AI.passChance, dt)) {
    const target = choosePassTarget(player, ownPlayers, player.facing);
    if (target) return { move: { x: goal.x, y: goal.y }, sprint: false, passTo: target };
  }
  // Dribble: toward the goal, steering around the nearest defender.
  let tx = goal.x;
  let ty = goal.y;
  if (nearestFoe.foe && nearestFoe.d < 120) {
    const away = angleTo(nearestFoe.foe.x, nearestFoe.foe.y, player.x, player.y);
    tx = player.x + Math.cos(away) * 90 + (goal.x - player.x) * 0.4;
    ty = player.y + Math.sin(away) * 90 + (goal.y - player.y) * 0.4;
  }
  return {
    move: { x: clamp(tx, PITCH.left + 8, PITCH.right - 8), y: clamp(ty, PITCH.top + 8, PITCH.bottom - 8) },
    sprint: nearestFoe.d > 90 && distGoal > 220,
  };
}

/**
 * The keeper's dive: when a shot is flying at the goal, the keeper rushes
 * to cut off the line it is on. Returns a movement target or null.
 */
export function keeperDiveTarget(keeper, ball, random) {
  if (ball.carrier || ball.z > PITCH.crossbarHeight) return null;
  const goal = ownGoalCenter(keeper.team);
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed < 380) return null;
  // Is the ball travelling toward this goal?
  const towardGoal = TEAMS[keeper.team].attackRight ? ball.vx < -100 : ball.vx > 100;
  if (!towardGoal) return null;
  const distToLine = Math.abs(ball.x - goal.x);
  if (distToLine > 420) return null;
  // Where the ball will cross the line.
  const t = distToLine / Math.max(1, Math.abs(ball.vx));
  const crossY = ball.y + ball.vy * t;
  const midY = (PITCH.top + PITCH.bottom) / 2;
  if (Math.abs(crossY - midY) > PITCH.goalMouthHalf + 30) return null;
  return { x: goal.x + (TEAMS[keeper.team].attackRight ? 14 : -14), y: clamp(crossY, PITCH.top + 6, PITCH.bottom - 6), sprint: true };
}

/** Distance from a player to the ball, used to pick who the human controls. */
export function distToBall(player, ball) {
  return distance(player.x, player.y, ball.x, ball.y);
}
