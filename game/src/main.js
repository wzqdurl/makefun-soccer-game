// Verdant Strikers — bootstrap and the fixed-step loop. The match itself
// lives in match.js; this file only wires input, sound and drawing together
// and steps the simulation at a steady 60 Hz.

import { STEP } from './config.js';
import { PHASES, createMatch, startMatch, stepMatch } from './match.js';
import { makeRandom } from './random.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { draw, noteGoalEvent } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const audio = createAudio();
const input = createInput(canvas);
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') ?? '1') || 1;

const match = createMatch(makeRandom(seed));
let paused = false;
let lastPhase = match.phase;
let time = 0;

function setStatus(text) {
  if (status) status.textContent = text;
}

function playEvent(event) {
  switch (event.type) {
    case 'goal':
      audio.cheer();
      audio.goalHorn();
      noteGoalEvent(match);
      setStatus(`Goal! ${match.score.home} - ${match.score.away}`);
      break;
    case 'shot':
      audio.kick(event.power ?? 0.5);
      break;
    case 'pass':
      audio.pass();
      break;
    case 'tackle':
      audio.tackle();
      break;
    case 'whistle':
      audio.whistle(event.blasts ?? 1);
      break;
    case 'fulltime':
      setStatus(`Full time: ${match.score.home} - ${match.score.away}`);
      break;
    default:
      break;
  }
}

function readHumanInput() {
  const click = input.takeClick();
  return {
    move: input.moveVector(),
    sprint: input.sprinting(),
    passPressed: input.wasPressed('x'),
    shootHeld: input.shootHeld(),
    shootReleased: input.wasReleased('z') || input.wasReleased(' '),
    click,
  };
}

function handleMetaKeys() {
  if (input.wasPressed('m')) {
    const muted = audio.toggleMute();
    setStatus(muted ? 'Sound off' : 'Sound on');
  }
  if (input.wasPressed('p') && match.phase === PHASES.PLAY) {
    paused = !paused;
    setStatus(paused ? 'Paused' : '');
  }
  if (input.wasPressed('Enter')) {
    if (match.phase === PHASES.TITLE || match.phase === PHASES.FULLTIME) {
      audio.unlock();
      audio.click();
      startMatch(match);
      paused = false;
      setStatus('Kick-off!');
    }
  }
}

function handleClick(click) {
  if (!click) return;
  audio.unlock();
  if (match.phase === PHASES.TITLE || match.phase === PHASES.FULLTIME) {
    audio.click();
    startMatch(match);
    paused = false;
    setStatus('Kick-off!');
  }
}

let lastTimestamp = 0;
let accumulator = 0;

function frame(timestamp) {
  requestAnimationFrame(frame);
  if (!lastTimestamp) lastTimestamp = timestamp;
  const elapsed = Math.min(0.25, (timestamp - lastTimestamp) / 1000);
  lastTimestamp = timestamp;
  time += elapsed;

  const human = readHumanInput();
  handleMetaKeys();
  handleClick(human.click);

  if (match.phase !== lastPhase) {
    lastPhase = match.phase;
    if (match.phase === PHASES.TITLE) setStatus('Verdant Strikers — press Enter to kick off');
  }

  if (!paused && !shotName) {
    accumulator += elapsed;
    let steps = 0;
    while (accumulator >= STEP && steps < 5) {
      stepMatch(match, human, STEP);
      for (const event of match.events) playEvent(event);
      // The click and the key presses belong to this one step only.
      human.click = null;
      human.passPressed = false;
      human.shootReleased = false;
      accumulator -= STEP;
      steps += 1;
    }
    if (steps === 5) accumulator = 0;
  }
  audio.setExcitement(match.crowd);
  draw(ctx, match, time, paused);
  input.endFrame();
}

if (shotName) {
  stageShot(shotName, match, seed);
  for (const event of match.events) playEvent(event);
  setStatus(`Verdant Strikers — ${shotName} scene`);
} else {
  setStatus('Verdant Strikers — press Enter to kick off');
}
requestAnimationFrame(frame);
