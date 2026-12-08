// The match: kickoff, play, goals, full time. This file has no DOM in it,
// so the headless test can import it in Node and play a whole match.
//
// Phases: 'title' -> 'kickoff' -> 'play' -> 'goal' -> 'kickoff' ... -> 'fulltime'
// The human controls Verdant Rovers (home); Crimson Coast (away) is all AI.

import { AI, MATCH_SECONDS, PITCH, PLAYER, STEP, TEAMS } from './config.js';
import { chancePerSecond, clamp, distance } from './random.js';
import { centerBall, kickBall, makeBall, stepBall } from './ball.js';
import { aiOffBall, aiOnBall, choosePassTarget, keeperDiveTarget } from './ai.js';
import { goalkeeper, makeTeam, movePlayerToward, nearestOutfield, pitchPoint, startTackle } from './players.js';
import { FORMATION } from './config.js';

export const PHASES = {
  TITLE: 'title',
  KICKOFF: 'kickoff',
  PLAY: 'play',
  GOAL: 'goal',
  FULLTIME: 'fulltime',
};

export function createMatch(random) {
  const match = {
    random,
    phase: PHASES.TITLE,
    phaseTime: 0,
    clock: MATCH_SECONDS,
    score: { home: 0, away: 0 },
    home: makeTeam(TEAMS.home, random),
    away: makeTeam(TEAMS.away, random),
    ball: makeBall(),
    controlled: null, // the home outfield player the human drives
    switchCooldown: 0,
    shotCharge: 0,
    kickoffTeam: 'home',
    lastGoalTeam: null,
    scorer: null,
    events: [],
    crowd: 0.15, // crowd excitement 0..1, decays over time
    stats: {
      shots: { home: 0, away: 0 },
      passes: { home: 0, away: 0 },
      possession: { home: 0, away: 0 },
      tackles: { home: 0, away: 0 },
    },
    noTrap: null,
    noTrapTimer: 0,
    keeperHold: 0,
    passTarget: null, // the teammate a pass is travelling to, or null
  };
  match.controlled = nearestOutfield(match.home, match.ball.x, match.ball.y);
  return match;
}

function event(match, type, data) {
  match.events.push({ type, ...(data ?? {}) });
}

/** Put everyone on their formation spots; the kickoff team's forward takes the ball. */
export function resetPositions(match, kickoffTeam) {
  for (const teamKey of ['home', 'away']) {
    const team = TEAMS[teamKey];
    const players = match[teamKey];
    players.forEach((player, i) => {
      const spot = pitchPoint(team, FORMATION[i]);
      player.x = spot.x;
      player.y = spot.y;
      player.vx = 0;
      player.vy = 0;
      player.facing = team.attackRight ? 0 : Math.PI;
      player.tackleTimer = 0;
      player.tackleCooldown = 0;
      player.stamina = PLAYER.staminaMax;
    });
  }
  centerBall(match.ball);
  const kickoffSide = match[kickoffTeam];
  const forward = kickoffSide.find((p) => p.role === 'FW');
  const mid = kickoffSide.find((p) => p.role === 'MF');
  const dir = TEAMS[kickoffTeam].attackRight ? -1 : 1;
  forward.x = match.ball.x + dir * 22;
  forward.y = match.ball.y;
  forward.facing = TEAMS[kickoffTeam].attackRight ? 0 : Math.PI;
  mid.x = match.ball.x + dir * 90;
  mid.y = match.ball.y + 40;
  match.ball.carrier = forward;
  match.ball.lastTouch = kickoffTeam;
  match.noTrap = null;
  match.noTrapTimer = 0;
  match.keeperHold = 0;
  match.shotCharge = 0;
  match.controlled = nearestOutfield(match.home, match.ball.x, match.ball.y);
}

export function startMatch(match) {
  match.score = { home: 0, away: 0 };
  match.clock = MATCH_SECONDS;
  match.stats = {
    shots: { home: 0, away: 0 },
    passes: { home: 0, away: 0 },
    possession: { home: 0, away: 0 },
    tackles: { home: 0, away: 0 },
  };
  match.lastGoalTeam = null;
  match.scorer = null;
  match.crowd = 0.2;
  match.kickoffTeam = 'home';
  resetPositions(match, 'home');
  match.phase = PHASES.KICKOFF;
  match.phaseTime = 0;
  event(match, 'whistle', { blasts: 1 });
}

function goalCenter(teamKey) {
  const attacksRight = TEAMS[teamKey].attackRight;
  return {
    x: attacksRight ? PITCH.right : PITCH.left,
    y: (PITCH.top + PITCH.bottom) / 2,
  };
}

/** A pass from `passer` toward `target` (a player) or a point on the pitch. */
export function doPass(match, passer, target, point) {
  const ball = match.ball;
  let angle;
  let dist;
  if (target) {
    // Lead the receiver: aim where they will be, not where they are.
    const lead = 0.35;
    const tx = target.x + target.vx * lead;
    const ty = target.y + target.vy * lead;
    angle = Math.atan2(ty - passer.y, tx - passer.x);
    dist = distance(passer.x, passer.y, tx, ty);
  } else if (point) {
    angle = Math.atan2(point.y - passer.y, point.x - passer.x);
    dist = distance(passer.x, passer.y, point.x, point.y);
  } else {
    return false;
  }
  const speed = clamp(dist * 1.7, 260, 540);
  kickBall(ball, angle, speed, 0, passer.team);
  match.passTarget = target ?? null;
  match.noTrap = passer;
  match.noTrapTimer = 0.35;
  match.stats.passes[passer.team] += 1;
  event(match, 'pass', { team: passer.team, power: speed / 640 });
  return true;
}

/** A shot from `shooter` at the goal they attack, with power 0..1. */
export function doShoot(match, shooter, power) {
  const goal = goalCenter(shooter.team);
  const midY = (PITCH.top + PITCH.bottom) / 2;
  // Aim at the far post from the shooter's lane, with a little spread.
  const aimY = clamp(midY + (midY - shooter.y) * 0.35 + (match.random() - 0.5) * 44, midY - PITCH.goalMouthHalf + 8, midY + PITCH.goalMouthHalf - 8);
  const angle = Math.atan2(aimY - shooter.y, goal.x - shooter.x);
  const speed = 540 + 420 * power;
  const pop = 130 + 300 * power;
  kickBall(match.ball, angle, speed, pop, shooter.team);
  match.passTarget = null;
  match.noTrap = shooter;
  match.noTrapTimer = 0.3;
  match.stats.shots[shooter.team] += 1;
  event(match, 'shot', { team: shooter.team, power });
}

/** A tackle attempt by `tackler` at the ball carrier. */
export function doTackle(match, tackler) {
  if (!startTackle(tackler)) return;
  match.stats.tackles[tackler.team] += 1;
  event(match, 'tackle', { team: tackler.team });
}

function pickControlled(match) {
  const ball = match.ball;
  if (ball.carrier && ball.carrier.team === 'home' && ball.carrier.role !== 'GK') {
    match.controlled = ball.carrier;
    return;
  }
  const candidate = nearestOutfield(match.home, ball.x, ball.y);
  if (!candidate) return;
  if (match.controlled === candidate) return;
  const currentDist = match.controlled ? distance(match.controlled.x, match.controlled.y, ball.x, ball.y) : Infinity;
  const candidateDist = distance(candidate.x, candidate.y, ball.x, ball.y);
  // Hysteresis: only switch when the new player is clearly closer, so the
  // control does not flicker between two players chasing a loose ball.
  if (match.switchCooldown <= 0 && candidateDist < currentDist - 30) {
    match.controlled = candidate;
    match.switchCooldown = 0.4;
  }
}

/** Let a free ball be trapped by the first player close enough to take it. */
function tryTrap(match) {
  const ball = match.ball;
  if (ball.carrier || ball.z > 26) return;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 560) return;
  if (match.noTrapTimer > 0) return;
  const all = [...match.home, ...match.away];
  for (const player of all) {
    if (player === match.noTrap) continue;
    if (distance(player.x, player.y, ball.x, ball.y) < PLAYER.radius + 14) {
      ball.carrier = player;
      ball.lastTouch = player.team;
      ball.vx = 0;
      ball.vy = 0;
      ball.vz = 0;
      match.passTarget = null;
      return;
    }
  }
}

/** A tackle that connects pokes the ball loose. */
function resolveTackles(match) {
  const ball = match.ball;
  if (!ball.carrier) return;
  const carrier = ball.carrier;
  const all = [...match.home, ...match.away];
  for (const player of all) {
    if (player.team === carrier.team) continue;
    if (player.tackleTimer > 0 && distance(player.x, player.y, carrier.x, carrier.y) < 34) {
      const angle = Math.atan2(ball.y - player.y, ball.x - player.x);
      kickBall(ball, angle, 320, 60, player.team);
      match.noTrap = player;
      match.noTrapTimer = 0.25;
      event(match, 'tackle-win', { team: player.team });
      return;
    }
  }
}

function stepPlayers(match, human, dt) {
  const ball = match.ball;
  const carrier = ball.carrier;

  // The human's player.
  const controlled = match.controlled;
  if (controlled) {
    if (carrier === controlled) {
      // Dribbling: the carrier follows the human's stick.
      const move = human.move;
      if (move.x !== 0 || move.y !== 0) {
        controlled.facing = Math.atan2(move.y, move.x);
        movePlayerToward(controlled, controlled.x + move.x * 60, controlled.y + move.y * 60, human.sprint, dt);
      } else {
        controlled.vx *= Math.max(0, 1 - 8 * dt);
        controlled.vy *= Math.max(0, 1 - 8 * dt);
        controlled.x += controlled.vx * dt;
        controlled.y += controlled.vy * dt;
        controlled.x = clamp(controlled.x, PITCH.left - 14, PITCH.right + 14);
        controlled.y = clamp(controlled.y, PITCH.top - 10, PITCH.bottom + 10);
        if (!controlled.sprinting) {
          controlled.stamina = Math.min(PLAYER.staminaMax, controlled.stamina + PLAYER.staminaRegen * dt);
        }
        controlled.sprinting = false;
      }
    } else {
      // Chasing: run at the ball, or to a goal-side spot when it is far.
      const dist = distance(controlled.x, controlled.y, ball.x, ball.y);
      const target = dist < 260 ? { x: ball.x, y: ball.y } : { x: ball.x, y: ball.y };
      movePlayerToward(controlled, target.x, target.y, human.sprint && dist < 320, dt);
    }
  }

  // Everyone else: AI. The carrier's decision, the keeper's dive, the rest's shape.
  for (const teamKey of ['home', 'away']) {
    const team = TEAMS[teamKey];
    const own = match[teamKey];
    const foe = match[teamKey === 'home' ? 'away' : 'home'];
    for (const player of own) {
      if (player === controlled) continue;
      if (player === carrier) {
        if (player.role === 'GK') {
          // The keeper holds the ball, then clears it upfield.
          match.keeperHold += dt;
          player.vx = 0;
          player.vy = 0;
          if (match.keeperHold > 0.7) {
            const target = choosePassTarget(player, own, player.facing) ?? own.find((p) => p.role === 'MF');
            if (target) doPass(match, player, target);
            match.keeperHold = 0;
          }
          continue;
        }
        match.keeperHold = 0;
        const action = aiOnBall(player, team, own, foe, ball, match.random, dt);
        if (action.shoot) {
          doShoot(match, player, action.shootPower ?? 0.7);
        } else if (action.passTo) {
          doPass(match, player, action.passTo);
        } else {
          movePlayerToward(player, action.move.x, action.move.y, action.sprint, dt);
        }
        continue;
      }
      if (player.role === 'GK') {
        const dive = keeperDiveTarget(player, ball, match.random);
        if (dive) {
          movePlayerToward(player, dive.x, dive.y, true, dt);
          continue;
        }
      }
      const off = aiOffBall(player, team, own, foe, ball, dt, match.passTarget);
      // The pressing defender lunges at the carrier when he gets close
      // enough, just as the human does with X.
      if (ball.carrier && ball.carrier.team !== player.team && player.role !== 'GK') {
        const closest = nearestOutfield(own, ball.carrier.x, ball.carrier.y);
        if (closest === player && distance(player.x, player.y, ball.carrier.x, ball.carrier.y) < 30) {
          if (chancePerSecond(match.random, 0.35, dt)) doTackle(match, player);
        }
      }
      movePlayerToward(player, off.x, off.y, off.sprint, dt);
    }
  }
}

/**
 * One fixed step of the match. `human` is the human's input for this step:
 * { move: {x, y}, sprint, passPressed, shootHeld, shootReleased, click }.
 * Events raised this step land in match.events for the shell to play.
 */
export function stepMatch(match, human, dt) {
  match.events.length = 0;
  match.phaseTime += dt;
  match.crowd = Math.max(0.12, match.crowd - dt * 0.12);

  if (match.phase === PHASES.TITLE) {
    // Idle attract mode: the two sides knock the ball around behind the title.
    stepPlayers(match, { move: { x: 0, y: 0 }, sprint: false }, dt);
    tryTrap(match);
    resolveTackles(match);
    const goal = stepBall(match.ball, dt);
    if (goal) {
      match.score[goal === 'goal-home' ? 'home' : 'away'] += 1;
      resetPositions(match, goal === 'goal-home' ? 'away' : 'home');
    }
    return;
  }

  if (match.phase === PHASES.KICKOFF) {
    if (match.phaseTime >= 1.6) {
      match.phase = PHASES.PLAY;
      match.phaseTime = 0;
    }
    return;
  }

  if (match.phase === PHASES.GOAL) {
    // The scorer's team celebrates; everyone else jogs back.
    for (const teamKey of ['home', 'away']) {
      for (const player of match[teamKey]) {
        player.vx *= 0.9;
        player.vy *= 0.9;
      }
    }
    stepBall(match.ball, dt);
    if (match.phaseTime >= 2.8) {
      match.kickoffTeam = match.lastGoalTeam === 'home' ? 'away' : 'home';
      resetPositions(match, match.kickoffTeam);
      match.phase = PHASES.KICKOFF;
      match.phaseTime = 0;
    }
    return;
  }

  if (match.phase === PHASES.FULLTIME) return;

  // PLAY
  match.clock = Math.max(0, match.clock - dt);
  if (match.switchCooldown > 0) match.switchCooldown -= dt;
  if (match.noTrapTimer > 0) match.noTrapTimer -= dt;

  const carrier = match.ball.carrier;
  if (carrier) match.stats.possession[carrier.team] += dt;

  pickControlled(match);

  // The human's actions.
  const controlled = match.controlled;
  if (controlled) {
    const weHaveIt = carrier === controlled;
    const defending = carrier && carrier.team === 'away';
    if (human.passPressed) {
      if (weHaveIt) {
        const dir = human.move.x !== 0 || human.move.y !== 0
          ? Math.atan2(human.move.y, human.move.x)
          : controlled.facing;
        const target = choosePassTarget(controlled, match.home, dir);
        if (target) doPass(match, controlled, target);
      } else if (defending || !carrier) {
        doTackle(match, controlled);
      }
    }
    if (human.click) {
      const click = human.click;
      if (weHaveIt) {
        // Click a teammate (or a patch of grass) to pass there.
        let target = null;
        let best = Infinity;
        for (const mate of match.home) {
          if (mate === controlled) continue;
          const d = distance(mate.x, mate.y, click.x, click.y);
          if (d < best) {
            best = d;
            target = mate;
          }
        }
        if (target && best < 130) doPass(match, controlled, target);
        else doPass(match, controlled, null, click);
      } else {
        controlled.facing = Math.atan2(click.y - controlled.y, click.x - controlled.x);
        doTackle(match, controlled);
      }
    }
    // Shooting: hold Z/Space to charge, release to strike. A quick tap is
    // still a shot, at low power.
    if (weHaveIt && human.shootHeld) {
      match.shotCharge = Math.min(1, match.shotCharge + dt / 0.7);
    }
    if (weHaveIt && human.shootReleased) {
      doShoot(match, controlled, Math.max(0.25, match.shotCharge));
      match.shotCharge = 0;
    }
    if (!human.shootHeld) match.shotCharge = 0;
  }

  stepPlayers(match, human, dt);
  tryTrap(match);
  resolveTackles(match);
  const goal = stepBall(match.ball, dt);
  if (goal) {
    const team = goal === 'goal-home' ? 'home' : 'away';
    match.score[team] += 1;
    match.lastGoalTeam = team;
    match.scorer = match.ball.lastTouch;
    match.crowd = 1;
    match.phase = PHASES.GOAL;
    match.phaseTime = 0;
    event(match, 'goal', { team });
    return;
  }

  if (match.clock <= 0) {
    match.phase = PHASES.FULLTIME;
    match.phaseTime = 0;
    match.crowd = match.score.home > match.score.away ? 0.9 : 0.4;
    event(match, 'whistle', { blasts: 3 });
    event(match, 'fulltime', {});
  }
}
