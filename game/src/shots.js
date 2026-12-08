// Deterministic screenshot scenes behind ?shot=start|play|goal|end.
// Each one plays the real match forward from a fresh kickoff for a fixed
// number of steps, steered by a simple autopilot for the human's side, so the
// frame is what a short game really looks like and the same seed always
// gives the same frame.

import { STEP } from './config.js';
import { PHASES, createMatch, startMatch, stepMatch } from './match.js';
import { makeRandom } from './random.js';
import { aiOnBall, choosePassTarget } from './ai.js';
import { TEAMS } from './config.js';
import { distance } from './random.js';

const START_SECONDS = 1.2;
const PLAY_SECONDS = 16;
const GOAL_LIMIT_SECONDS = 150;
const END_LIMIT_SECONDS = 240;

/** The autopilot's input for the human's controlled player. */
function autopilotInput(match, random) {
  const input = {
    move: { x: 0, y: 0 },
    sprint: false,
    passPressed: false,
    shootHeld: false,
    shootReleased: false,
    click: null,
  };
  const controlled = match.controlled;
  if (!controlled) return input;
  const ball = match.ball;
  const carrier = ball.carrier;
  if (carrier === controlled) {
    // Dribble upfield, pass when crowded, shoot when in range.
    const goal = { x: 1190, y: 385 };
    const distGoal = distance(controlled.x, controlled.y, goal.x, goal.y);
    const nearestFoe = Math.min(...match.away.map((f) => distance(controlled.x, controlled.y, f.x, f.y)));
    if (distGoal < 280 && random() < 0.3) {
      input.shootHeld = true;
      if (random() < 0.5) input.shootReleased = true;
      return input;
    }
    if (nearestFoe < 60 && random() < 0.08) {
      input.passPressed = true;
      return input;
    }
    const angle = Math.atan2(goal.y - controlled.y, goal.x - controlled.x);
    input.move = { x: Math.cos(angle), y: Math.sin(angle) };
    input.sprint = distGoal > 260;
    return input;
  }
  // Chase the ball.
  const angle = Math.atan2(ball.y - controlled.y, ball.x - controlled.x);
  input.move = { x: Math.cos(angle), y: Math.sin(angle) };
  input.sprint = distance(controlled.x, controlled.y, ball.x, ball.y) < 320;
  if (carrier && carrier.team === 'away' && distance(controlled.x, controlled.y, carrier.x, carrier.y) < 24 && random() < 0.03) {
    input.passPressed = true;
  }
  return input;
}

/**
 * Set `match` to the named scene (start, play, goal or end; any other name
 * is start) and return the phase to draw over it.
 */
export function stageShot(name, match, seed) {
  const random = makeRandom(seed);
  // Fresh match, then let the autopilot play it forward.
  const fresh = createMatch(random);
  Object.assign(match, fresh);
  startMatch(match);
  // Step through the kickoff countdown first.
  for (let i = 0; i < 2 / STEP; i += 1) {
    stepMatch(match, autopilotInput(match, random), STEP);
  }

  if (name !== 'play' && name !== 'goal' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) {
      stepMatch(match, { move: { x: 0, y: 0 }, sprint: false, passPressed: false, shootHeld: false, shootReleased: false, click: null }, STEP);
    }
    match.phase = PHASES.TITLE;
    match.phaseTime = 0;
    return;
  }

  if (name === 'goal') {
    // Play until someone scores, then freeze mid-celebration.
    for (let i = 0; i < GOAL_LIMIT_SECONDS / STEP; i += 1) {
      stepMatch(match, autopilotInput(match, random), STEP);
      if (match.phase === PHASES.GOAL) {
        match.phaseTime = 0.9; // mid-banner, confetti still in the air
        return;
      }
      if (match.phase === PHASES.FULLTIME) break;
    }
    // No goal came: fall back to a play frame rather than an empty one.
    return;
  }

  if (name === 'end') {
    for (let i = 0; i < END_LIMIT_SECONDS / STEP; i += 1) {
      stepMatch(match, autopilotInput(match, random), STEP);
      if (match.phase === PHASES.FULLTIME) return;
    }
    // The clock should have run out; force the whistle if it did not.
    match.clock = 0;
    match.phase = PHASES.FULLTIME;
    match.phaseTime = 0;
    return;
  }

  // play: a mid-match frame of open play — accumulate 16 seconds of actual
  // play time, skipping over any goal celebration and the kickoff after it,
  // so the frame never catches the GOAL! banner instead of the game.
  let playSeconds = 0;
  for (let i = 0; i < 120 / STEP; i += 1) {
    stepMatch(match, autopilotInput(match, random), STEP);
    if (match.phase === PHASES.PLAY) playSeconds += STEP;
    if (playSeconds >= PLAY_SECONDS && match.phase === PHASES.PLAY) break;
    if (match.phase === PHASES.FULLTIME) break;
  }
}
