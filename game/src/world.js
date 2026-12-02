// PRISM BREAK — the simulation. Pure logic: no drawing, no sound, no DOM.
// A step takes a fixed dt and a paddle direction (-1, 0, 1) and returns an
// event bitmask the caller turns into sounds. Every random choice comes from
// the seeded generator, so the same seed replays the same game.

import { BALL, BRICK, GEM, HARD, LIVES_MAX, LIVES_START, PADDLE, POWERUP, SCORE, TIERS, VIEW, WAVES } from './config.js';
import { makeRng } from './random.js';

export const EVENT_NONE = 0;
export const EVENT_PADDLE = 1;
export const EVENT_BRICK = 2;
export const EVENT_HARD = 4;
export const EVENT_POWER = 8;
export const EVENT_GEM = 16;
export const EVENT_LIFE_LOST = 32;
export const EVENT_WAVE = 64;
export const EVENT_OVER = 128;
export const EVENT_LAUNCH = 256;

export function makeWorld() {
  const state = {
    seed: 1,
    rng: makeRng(1),
    phase: 'title', // title | ready | play | over
    time: 0,
    score: 0,
    best: 0,
    lives: LIVES_START,
    wave: 1,
    coins: 0,
    combo: 0,
    bricksBroken: 0,
    maxCombo: 0,
    paddle: { x: (VIEW.width - PADDLE.width) / 2, width: PADDLE.width, wideUntil: 0 },
    balls: [],
    bricks: [],
    powerups: [],
    gems: [],
    particles: [],
    slowUntil: 0,
    banner: '',
    bannerUntil: 0,
  };

  const ballSpeed = () => {
    let speed = Math.min(BALL.baseSpeed + (state.wave - 1) * BALL.speedPerWave, BALL.maxSpeed);
    if (state.time < state.slowUntil) speed *= BALL.slowFactor;
    return speed;
  };
  const comboMultiplier = () => Math.min(1 + Math.floor(state.combo / SCORE.comboStep), SCORE.comboMax);
  const paddleCentre = () => state.paddle.x + state.paddle.width / 2;

  function buildWave(wave) {
    const layout = WAVES[(wave - 1) % WAVES.length];
    state.bricks = [];
    for (let row = 0; row < layout.length; row += 1) {
      const line = layout[row];
      for (let col = 0; col < line.length; col += 1) {
        const ch = line[col];
        if (ch === '.' || ch === undefined) continue;
        const x = BRICK.originX + col * (BRICK.width + BRICK.gap);
        const y = BRICK.originY + row * (BRICK.height + BRICK.gap);
        if (ch === '#') {
          state.bricks.push({ x, y, hard: true, hitsLeft: HARD.hits, tier: 0, alive: true });
        } else {
          const tier = Number(ch);
          if (TIERS[tier] !== undefined) state.bricks.push({ x, y, hard: false, hitsLeft: 1, tier, alive: true });
        }
      }
    }
  }

  function attachBall() {
    state.balls = [{ x: paddleCentre(), y: PADDLE.y - BALL.radius - 1, vx: 0, vy: 0, r: BALL.radius }];
  }

  function burst(x, y, color, count) {
    for (let i = 0; i < count; i += 1) {
      const angle = state.rng.range(0, Math.PI * 2);
      const speed = state.rng.range(40, 220);
      state.particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 60,
        life: state.rng.range(0.3, 0.7),
        maxLife: 0.7,
        color,
        size: state.rng.range(2, 4.5),
      });
    }
    if (state.particles.length > 220) state.particles.splice(0, state.particles.length - 220);
  }

  function maybeDrop(x, y) {
    if (state.rng.chance(GEM.dropChance)) {
      state.gems.push({ x, y, vy: GEM.fallSpeed });
    } else if (state.rng.chance(POWERUP.dropChance)) {
      const total = POWERUP.kinds.reduce((sum, k) => sum + POWERUP.weights[k], 0);
      let roll = state.rng.next() * total;
      let kind = POWERUP.kinds[0];
      for (const k of POWERUP.kinds) {
        roll -= POWERUP.weights[k];
        if (roll <= 0) {
          kind = k;
          break;
        }
      }
      if (kind === 'L' && state.lives >= LIVES_MAX) kind = 'W';
      state.powerups.push({ x, y, vy: POWERUP.fallSpeed, kind });
    }
  }

  function applyPowerup(kind) {
    if (kind === 'W') state.paddle.wideUntil = state.time + PADDLE.wideSeconds;
    else if (kind === 'S') state.slowUntil = state.time + BALL.slowSeconds;
    else if (kind === 'L') state.lives = Math.min(state.lives + 1, LIVES_MAX);
    else if (kind === 'M') {
      const extra = [];
      for (const ball of state.balls) {
        if (extra.length + state.balls.length >= 3) break;
        const speed = ballSpeed();
        extra.push({ x: ball.x, y: ball.y, vx: -ball.vx || speed * 0.4, vy: -Math.abs(ball.vy), r: ball.r });
      }
      state.balls.push(...extra);
    }
  }

  function breakBrick(brick) {
    brick.alive = false;
    const color = brick.hard ? HARD.color : TIERS[brick.tier].color;
    const points = (brick.hard ? HARD.points : TIERS[brick.tier].points) * comboMultiplier();
    state.score += points;
    state.combo += 1;
    state.bricksBroken += 1;
    if (state.combo > state.maxCombo) state.maxCombo = state.combo;
    burst(brick.x + BRICK.width / 2, brick.y + BRICK.height / 2, color, 14);
    maybeDrop(brick.x + BRICK.width / 2, brick.y + BRICK.height / 2);
  }

  function nextWave() {
    state.wave += 1;
    state.combo = 0;
    buildWave(state.wave);
    state.banner = `WAVE ${state.wave}`;
    state.bannerUntil = state.time + 1.6;
    attachBall();
    state.phase = 'ready';
    return EVENT_WAVE;
  }

  function loseBall() {
    state.lives -= 1;
    state.combo = 0;
    state.powerups = [];
    state.gems = [];
    if (state.lives <= 0) {
      state.phase = 'over';
      return EVENT_OVER;
    }
    attachBall();
    state.phase = 'ready';
    return EVENT_LIFE_LOST;
  }

  function stepBall(ball, dt) {
    const px = ball.x;
    const py = ball.y;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    // Walls.
    if (ball.x - ball.r < 0) {
      ball.x = ball.r;
      ball.vx = Math.abs(ball.vx);
    } else if (ball.x + ball.r > VIEW.width) {
      ball.x = VIEW.width - ball.r;
      ball.vx = -Math.abs(ball.vx);
    }
    if (ball.y - ball.r < 0) {
      ball.y = ball.r;
      ball.vy = Math.abs(ball.vy);
    }
    // Paddle: only when falling onto it.
    const paddle = state.paddle;
    if (ball.vy > 0
      && ball.y + ball.r >= PADDLE.y
      && ball.y - ball.r <= PADDLE.y + PADDLE.height
      && ball.x >= paddle.x - ball.r
      && ball.x <= paddle.x + paddle.width + ball.r) {
      const offset = Math.max(-1, Math.min(1, (ball.x - paddleCentre()) / (paddle.width / 2)));
      const speed = ballSpeed();
      const angle = offset * (Math.PI / 3);
      ball.vx = Math.sin(angle) * speed;
      ball.vy = -Math.cos(angle) * speed;
      ball.y = PADDLE.y - ball.r - 0.5;
      state.combo = 0;
      return EVENT_PADDLE;
    }
    // Bricks: one hit per ball per step, axis from where it came from.
    for (const brick of state.bricks) {
      if (!brick.alive) continue;
      const closestX = Math.max(brick.x, Math.min(ball.x, brick.x + BRICK.width));
      const closestY = Math.max(brick.y, Math.min(ball.y, brick.y + BRICK.height));
      const dx = ball.x - closestX;
      const dy = ball.y - closestY;
      if (dx * dx + dy * dy >= ball.r * ball.r) continue;
      const wasAbove = py + ball.r <= brick.y;
      const wasBelow = py - ball.r >= brick.y + BRICK.height;
      if (wasAbove || wasBelow) ball.vy = -ball.vy;
      else ball.vx = -ball.vx;
      // Push the ball out so it cannot stick inside the brick.
      ball.x = px;
      ball.y = py;
      if (brick.hard && brick.hitsLeft > 1) {
        brick.hitsLeft -= 1;
        burst(ball.x, ball.y, HARD.color, 6);
        return EVENT_HARD;
      }
      breakBrick(brick);
      return EVENT_BRICK;
    }
    return EVENT_NONE;
  }

  function step(dt, dir) {
    let events = EVENT_NONE;
    if (state.phase === 'title' || state.phase === 'over') return events;
    state.time += dt;
    // Paddle width follows the wide timer; keep its centre where it was.
    const centre = paddleCentre();
    const targetWidth = state.time < state.paddle.wideUntil ? PADDLE.wideWidth : PADDLE.width;
    if (targetWidth !== state.paddle.width) {
      state.paddle.width = targetWidth;
      state.paddle.x = centre - targetWidth / 2;
    }
    state.paddle.x = Math.max(0, Math.min(VIEW.width - state.paddle.width, state.paddle.x + dir * PADDLE.speed * dt));
    if (state.phase === 'ready') {
      const ball = state.balls[0];
      if (ball !== undefined) {
        ball.x = paddleCentre();
        ball.y = PADDLE.y - BALL.radius - 1;
      }
      return events;
    }
    // Balls.
    for (let i = state.balls.length - 1; i >= 0; i -= 1) {
      const ball = state.balls[i];
      events |= stepBall(ball, dt);
      if (ball.y - ball.r > VIEW.height) state.balls.splice(i, 1);
    }
    if (state.balls.length === 0) {
      events |= loseBall();
      return events;
    }
    // Wave cleared: every brick gone (a wave with no bricks at all cannot happen).
    if (state.bricks.length > 0 && state.bricks.every((b) => !b.alive)) {
      events |= nextWave();
      return events;
    }
    // Falling pickups.
    for (let i = state.powerups.length - 1; i >= 0; i -= 1) {
      const item = state.powerups[i];
      item.y += item.vy * dt;
      const paddle = state.paddle;
      if (item.y > PADDLE.y - 6 && item.y < PADDLE.y + PADDLE.height + 10
        && item.x >= paddle.x - 8 && item.x <= paddle.x + paddle.width + 8) {
        applyPowerup(item.kind);
        state.powerups.splice(i, 1);
        events |= EVENT_POWER;
      } else if (item.y > VIEW.height) {
        state.powerups.splice(i, 1);
      }
    }
    for (let i = state.gems.length - 1; i >= 0; i -= 1) {
      const gem = state.gems[i];
      gem.y += gem.vy * dt;
      const paddle = state.paddle;
      if (gem.y > PADDLE.y - 6 && gem.y < PADDLE.y + PADDLE.height + 10
        && gem.x >= paddle.x - 8 && gem.x <= paddle.x + paddle.width + 8) {
        state.gems.splice(i, 1);
        state.coins += 1;
        state.score += GEM.points;
        events |= EVENT_GEM;
      } else if (gem.y > VIEW.height) {
        state.gems.splice(i, 1);
      }
    }
    // Particles.
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 260 * dt;
      p.life -= dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }
    return events;
  }

  return {
    state,
    comboMultiplier,
    reset(seed) {
      state.seed = seed;
      state.rng = makeRng(seed);
      state.phase = 'title';
      state.time = 0;
      state.score = 0;
      state.lives = LIVES_START;
      state.wave = 1;
      state.coins = 0;
      state.combo = 0;
      state.bricksBroken = 0;
      state.maxCombo = 0;
      state.paddle = { x: (VIEW.width - PADDLE.width) / 2, width: PADDLE.width, wideUntil: 0 };
      state.powerups = [];
      state.gems = [];
      state.particles = [];
      state.slowUntil = 0;
      state.banner = '';
      state.bannerUntil = 0;
      buildWave(1);
      attachBall();
    },
    startRun() {
      state.phase = 'ready';
    },
    launch() {
      if (state.phase !== 'ready' || state.balls.length === 0) return EVENT_NONE;
      const ball = state.balls[0];
      const speed = ballSpeed();
      const vx = state.rng.range(-0.45, 0.45) * speed;
      ball.vx = vx;
      ball.vy = -Math.sqrt(Math.max(speed * speed - vx * vx, 100));
      state.phase = 'play';
      return EVENT_LAUNCH;
    },
    step,
  };
}
