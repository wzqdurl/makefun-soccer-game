// The ball: rolling friction, height and gravity for rising shots, bounces
// off the ground and the crossbar, and the pitch walls. A ball is either free
// (flying/rolling) or carried (glued to a dribbler's feet).

import { BALL, PITCH } from './config.js';
import { clamp } from './random.js';

export function makeBall() {
  return {
    x: (PITCH.left + PITCH.right) / 2,
    y: (PITCH.top + PITCH.bottom) / 2,
    z: 0, // height above the grass, in pixels
    vx: 0,
    vy: 0,
    vz: 0,
    carrier: null, // the player dribbling it, or null when free
    lastTouch: null, // 'home' | 'away' | null
    spin: 0,
  };
}

export function centerBall(ball) {
  ball.x = (PITCH.left + PITCH.right) / 2;
  ball.y = (PITCH.top + PITCH.bottom) / 2;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.carrier = null;
}

/** Kick the ball in a direction with a speed and an upward pop. */
export function kickBall(ball, angle, speed, pop, team) {
  ball.carrier = null;
  ball.vx = Math.cos(angle) * speed;
  ball.vy = Math.sin(angle) * speed;
  ball.vz = pop;
  ball.lastTouch = team;
}

/**
 * Advance the ball one step. Returns 'goal-home' | 'goal-away' when it crosses
 * a goal line inside the mouth and under the bar, or null. Walls and the
 * crossbar bounce it back; the crowd's roar is the caller's job.
 */
export function stepBall(ball, dt) {
  if (ball.carrier) {
    const c = ball.carrier;
    ball.x = c.x + Math.cos(c.facing) * 17;
    ball.y = c.y + Math.sin(c.facing) * 17;
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    ball.spin += 0.05;
    return null;
  }

  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > BALL.maxSpeed) {
    ball.vx *= BALL.maxSpeed / speed;
    ball.vy *= BALL.maxSpeed / speed;
  }

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  // Height: gravity pulls the ball down, the grass bounces it.
  if (ball.z > 0 || ball.vz !== 0) {
    ball.vz -= BALL.gravity * dt;
    ball.z += ball.vz * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      if (Math.abs(ball.vz) > 70) {
        ball.vz = -ball.vz * BALL.bounce;
      } else {
        ball.vz = 0;
      }
    }
  }

  const friction = ball.z > 0 ? BALL.airFriction : BALL.friction;
  const decay = Math.exp(-friction * dt);
  ball.vx *= decay;
  ball.vy *= decay;
  if (Math.abs(ball.vx) < 4) ball.vx = 0;
  if (Math.abs(ball.vy) < 4) ball.vy = 0;
  ball.spin += speed * dt * 0.02;

  const midY = (PITCH.top + PITCH.bottom) / 2;
  const inMouth = Math.abs(ball.y - midY) < PITCH.goalMouthHalf;

  // Goal lines: inside the mouth and under the bar is a goal; above the bar
  // the ball clatters off the crossbar and stays in play.
  if (ball.x < PITCH.left) {
    if (inMouth && ball.z < PITCH.crossbarHeight) {
      ball.x = PITCH.left;
      return 'goal-away';
    }
    if (inMouth && ball.z >= PITCH.crossbarHeight) {
      ball.x = PITCH.left;
      ball.vx = Math.abs(ball.vx) * 0.5;
      ball.vz = -Math.abs(ball.vz) * 0.4;
    } else {
      ball.x = PITCH.left;
      ball.vx = Math.abs(ball.vx) * 0.55;
    }
  }
  if (ball.x > PITCH.right) {
    if (inMouth && ball.z < PITCH.crossbarHeight) {
      ball.x = PITCH.right;
      return 'goal-home';
    }
    if (inMouth && ball.z >= PITCH.crossbarHeight) {
      ball.x = PITCH.right;
      ball.vx = -Math.abs(ball.vx) * 0.5;
      ball.vz = -Math.abs(ball.vz) * 0.4;
    } else {
      ball.x = PITCH.right;
      ball.vx = -Math.abs(ball.vx) * 0.55;
    }
  }
  if (ball.y < PITCH.top) {
    ball.y = PITCH.top;
    ball.vy = Math.abs(ball.vy) * 0.55;
  }
  if (ball.y > PITCH.bottom) {
    ball.y = PITCH.bottom;
    ball.vy = -Math.abs(ball.vy) * 0.55;
  }
  ball.x = clamp(ball.x, PITCH.left - 30, PITCH.right + 30);
  ball.y = clamp(ball.y, PITCH.top - 20, PITCH.bottom + 20);
  return null;
}
