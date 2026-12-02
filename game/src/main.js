// PRISM BREAK — boot and the frame loop. Reads ?shot=start|play|play2|end
// and ?seed= for the deterministic screenshot scenes; otherwise runs the
// live game: title, launch, play, game over, restart. Sounds fire on the
// events the world returns.

import { STEP, VIEW } from './config.js';
import { makeAudio } from './audio.js';
import { makeInput } from './input.js';
import { makeWorld, EVENT_BRICK, EVENT_GEM, EVENT_HARD, EVENT_LAUNCH, EVENT_LIFE_LOST, EVENT_OVER, EVENT_PADDLE, EVENT_POWER, EVENT_WAVE } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, draw } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(window.location.search);
const seedParam = Number(params.get('seed'));
const seed = Number.isInteger(seedParam) && seedParam > 0 ? seedParam : (Date.now() % 2147483647);
const shot = params.get('shot');

const world = makeWorld();
const audio = makeAudio();
const input = makeInput(canvas);

function loadBest() {
  try {
    return Number(window.localStorage.getItem('prism-break-best')) || 0;
  } catch {
    return 0;
  }
}
function saveBest(value) {
  try {
    window.localStorage.setItem('prism-break-best', String(value));
  } catch {
    // Best score is a nicety; a blocked store must not break the game.
  }
}

world.reset(seed);
world.state.best = loadBest();

// A fresh seed per run for live play, so every attempt plays differently;
// the ?seed= URL value only fixes the seed for the screenshot scenes.
const freshSeed = () => Date.now() % 2147483647;

// Screenshot scenes: stage the world once, draw one frame, stop. The frame
// is a real render of the game's own code in the browser.
if (shot !== null) {
  const staged = stageShot(shot, world);
  world.state.best = Math.max(world.state.best, staged.best);
  draw(ctx, world.state, staged.screen);
} else {
  let screen = SCREEN_TITLE;
  let paused = false;
  let last = performance.now();

  const playEvents = (events) => {
    if (events & EVENT_PADDLE) audio.paddle();
    if (events & EVENT_BRICK) audio.brick(world.state.combo);
    if (events & EVENT_HARD) audio.hard();
    if (events & EVENT_POWER) audio.power();
    if (events & EVENT_GEM) audio.gem();
    if (events & EVENT_LAUNCH) audio.launch();
    if (events & EVENT_LIFE_LOST) audio.lose();
    if (events & EVENT_WAVE) audio.wave();
    if (events & EVENT_OVER) {
      audio.over();
      if (world.state.score > world.state.best) {
        world.state.best = world.state.score;
        saveBest(world.state.best);
      }
    }
  };

  const frame = (now) => {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, STEP * 2);
    last = now;
    const pressed = input.read();
    if (pressed.mutePressed) audio.toggleMute();
    if (pressed.pausePressed && screen === SCREEN_PLAY) paused = !paused;
    if (screen === SCREEN_TITLE) {
      if (pressed.launchPressed || pressed.restartPressed) {
        audio.unlock();
        world.reset(freshSeed());
        world.state.best = loadBest();
        world.startRun();
        screen = SCREEN_PLAY;
      }
    } else if (screen === SCREEN_OVER) {
      if (pressed.restartPressed || pressed.launchPressed) {
        audio.unlock();
        world.reset(freshSeed());
        world.state.best = loadBest();
        world.startRun();
        screen = SCREEN_PLAY;
      }
    } else if (!paused) {
      // Mouse steers when it moved most recently, else the keys.
      let dir = pressed.dir;
      if (pressed.mouseUsed && pressed.mouseX !== null) {
        const centre = world.state.paddle.x + world.state.paddle.width / 2;
        dir = pressed.mouseX > centre + 8 ? 1 : pressed.mouseX < centre - 8 ? -1 : 0;
      }
      if (world.state.phase === 'ready' && pressed.launchPressed) {
        audio.unlock();
        playEvents(world.launch());
      }
      playEvents(world.step(dt, dir));
      if (world.state.phase === 'over') screen = SCREEN_OVER;
    }
    input.consume();
    draw(ctx, world.state, screen);
    if (paused && screen === SCREEN_PLAY) {
      ctx.save();
      ctx.fillStyle = 'rgba(11,16,38,0.6)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 36px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('PAUSED — P TO RESUME', VIEW.width / 2, VIEW.height / 2);
      ctx.restore();
    }
  };
  requestAnimationFrame(frame);
}
