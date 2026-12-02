// The screenshot scenes behind ?shot=start|play|play2|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered
// by an autopilot, so the frame is what a short game really looks like and
// the same seed always gives the same frame.
//
// Determinism note: the sim is exactly reproducible inside ONE engine, but
// Node and Chrome disagree past ~61,000 steps — their Math.sin/cos differ
// bit-for-bit on ~all paddle-bounce angles, and the bounce angle feeds the
// ball velocity, so the trajectory diverges chaotically after enough
// bounces. Both sampled play frames sit far inside the agreement zone
// (943 and 39,702 steps; verified identical in Node and the browser), and
// every frame is always re-shot in the browser, which is the ground truth
// for what gets submitted. The game itself plays fine in any browser; only
// cross-engine exact replay is affected.

import { PADDLE, STEP, VIEW } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
// 943 steps (15.72s): wave 1, 150 pts, 3 lives, 28 particles, S + L drops.
// Verified by Node sim (scan-play.mjs); 26s gave 150 pts with no debris.
const PLAY_SECONDS = 15.72;
// 39,702 steps (661.71s): wave 3, 2780 pts, 3 lives, COMBO x2, GEMS 2,
// 62 particles, S drop + 2 falling gems, hard bricks visible, banner gone.
// Verified in BOTH Node sim and the browser (identical state); the frame
// sits well inside the Node/browser agreement zone (they diverge only
// past ~61,000 steps, see below). 661.70s is one step short.
const PLAY2_SECONDS = 661.71;
const END_LIMIT_SECONDS = 600;

/** Where the ball will cross the paddle's line, folding wall bounces. */
function landingX(state) {
  const ball = state.balls[0];
  if (ball === undefined || ball.vy <= 0) return VIEW.width / 2;
  const t = (PADDLE.y - ball.y) / ball.vy;
  if (t < 0) return VIEW.width / 2;
  let x = ball.x + ball.vx * t;
  const span = VIEW.width;
  x = ((x % (2 * span)) + 2 * span) % (2 * span);
  return x > span ? 2 * span - x : x;
}

/** Steer toward the predicted landing spot; stay put when close enough. */
function goodPilot(state) {
  const centre = state.paddle.x + state.paddle.width / 2;
  const target = landingX(state);
  if (target > centre + 8) return 1;
  if (target < centre - 8) return -1;
  return 0;
}

/** Steer away from the landing spot, so the ball drops like a hurried player. */
function badPilot(state) {
  return -goodPilot(state);
}

function runScene(world, seconds, pilot, seed) {
  world.reset(seed);
  world.startRun();
  world.launch();
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (world.state.phase === 'over') break;
    if (world.state.phase === 'ready') world.launch();
    world.step(STEP, pilot(world.state));
  }
  return world.state.phase === 'over';
}

/**
 * Set `world` to the named scene (start, play, play2 or end; any other name
 * is start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  if (name === 'play') {
    const over = runScene(world, PLAY_SECONDS, goodPilot, 1);
    return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'play2') {
    const over = runScene(world, PLAY2_SECONDS, goodPilot, 7);
    return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'end') {
    const over = runScene(world, END_LIMIT_SECONDS, badPilot, 1);
    return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  runScene(world, START_SECONDS, goodPilot, 1);
  return { screen: SCREEN_TITLE, best: 0 };
}
