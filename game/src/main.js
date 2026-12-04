// Main entry point: state machine (title, playing, paused, victory, gameover), loop, and input wiring.

import { createAudio } from './audio.js';
import { STEP } from './config.js';
import { createHud } from './hud.js';
import { createInput } from './input.js';
import { handleWorldClick, stepWorld, triggerDock, triggerScan } from './physics.js';
import { parseSeedFromUrl, parseShotFromUrl } from './random.js';
import { renderMinimap, renderSpace } from './render.js';
import { stageShot } from './shots.js';
import { createWorld } from './world.js';

const spaceCanvas = document.getElementById('space-canvas');
const minimapCanvas = document.getElementById('minimap-canvas');

const baseSeed = parseSeedFromUrl(7);
const shotParam = parseShotFromUrl();

let world = createWorld(baseSeed);
let screenMode = 'title';
let accumulator = 0;
let lastFrameMs = 0;

const audio = createAudio();

function syncCanvasSize() {
  const w = Math.max(640, window.innerWidth);
  const h = Math.max(400, window.innerHeight);
  if (spaceCanvas.width !== w || spaceCanvas.height !== h) {
    spaceCanvas.width = w;
    spaceCanvas.height = h;
  }
}

function startNewGame() {
  audio.unlock();
  world = createWorld(baseSeed);
  screenMode = 'playing';
  accumulator = 0;
}

function togglePause() {
  if (screenMode === 'playing') {
    screenMode = 'paused';
    audio.updateThrust(false, 0);
  } else if (screenMode === 'paused') {
    screenMode = 'playing';
  }
}

const hud = createHud({
  onStart: startNewGame,
  onResume: () => {
    if (screenMode === 'paused') screenMode = 'playing';
  },
  onRestart: startNewGame,
  onMute: () => {
    audio.unlock();
    audio.toggleMute();
  },
  onScan: () => {
    if (screenMode === 'playing') triggerScan(world, audio);
  },
  onDock: () => {
    if (screenMode === 'playing') triggerDock(world, audio);
  },
});

const input = createInput(spaceCanvas, {
  onInteract: () => audio.unlock(),
  onScan: () => {
    if (screenMode === 'playing') triggerScan(world, audio);
  },
  onDock: () => {
    if (screenMode === 'playing') triggerDock(world, audio);
  },
  onPause: togglePause,
  onRestart: () => {
    if (screenMode !== 'title') startNewGame();
  },
  onMute: () => {
    audio.unlock();
    audio.toggleMute();
  },
});

if (shotParam) {
  screenMode = stageShot(shotParam, world);
}

function frame(nowMs) {
  syncCanvasSize();

  if (lastFrameMs === 0) lastFrameMs = nowMs;
  const elapsed = Math.min(0.1, (nowMs - lastFrameMs) / 1000);
  lastFrameMs = nowMs;

  if (!shotParam) {
    if (screenMode === 'title') {
      accumulator += elapsed;
      while (accumulator >= STEP) {
        stepWorld(world, STEP, { x: 0.45, y: -0.25 }, null);
        accumulator -= STEP;
      }
    } else if (screenMode === 'playing') {
      const clicks = input.consumeClicks();
      for (const click of clicks) {
        handleWorldClick(world, click.x, click.y, spaceCanvas.width, spaceCanvas.height);
      }

      const thrust = input.getThrustVector();
      accumulator += elapsed;
      while (accumulator >= STEP) {
        stepWorld(world, STEP, thrust, audio);
        accumulator -= STEP;
        if (world.outcome) {
          screenMode = world.outcome.won ? 'victory' : 'gameover';
          break;
        }
      }
    } else {
      input.consumeClicks();
    }
  } else {
    input.consumeClicks();
  }

  renderSpace(spaceCanvas, world);
  if (screenMode !== 'title') {
    renderMinimap(minimapCanvas, world);
  }
  hud.update(screenMode, world, audio.isMuted());
  requestAnimationFrame(frame);
}

syncCanvasSize();
renderSpace(spaceCanvas, world);
if (screenMode !== 'title') {
  renderMinimap(minimapCanvas, world);
}
hud.update(screenMode, world, audio.isMuted());
requestAnimationFrame(frame);
