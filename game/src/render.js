// PRISM BREAK — everything the player sees, drawn on one canvas: the
// starfield, the crystal bricks, paddle, balls, pickups, particles, the HUD
// (score on top, lives in the left corner, wave on the right) and the
// title / game-over screens. Nothing here changes the simulation.

import { BALL, BRICK, GEM, HARD, PADDLE, POWERUP, TIERS, VIEW } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

// A fixed starfield so the background is identical every run.
const STARS = [];
{
  let s = 1234567;
  const next = () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
  for (let i = 0; i < 90; i += 1) {
    STARS.push({ x: next() * VIEW.width, y: next() * VIEW.height, r: 0.5 + next() * 1.4, a: 0.25 + next() * 0.55 });
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawHeart(ctx, x, y, size, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 10, size / 10);
  ctx.beginPath();
  ctx.moveTo(0, 3);
  ctx.bezierCurveTo(-6, -3, -11, 2, 0, 9);
  ctx.bezierCurveTo(11, 2, 6, -3, 0, 3);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

function drawDiamond(ctx, x, y, size, color) {
  ctx.beginPath();
  ctx.moveTo(x, y - size);
  ctx.lineTo(x + size, y);
  ctx.lineTo(x, y + size);
  ctx.lineTo(x - size, y);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function drawPrism(ctx, cx, cy, size) {
  // One large faceted crystal, hand-drawn from the same diamond shapes as
  // the bricks: a glowing diamond, pale facet lines, an inner diamond.
  ctx.save();
  ctx.shadowColor = '#22d3ee';
  ctx.shadowBlur = 22;
  drawDiamond(ctx, cx, cy, size, '#22d3ee');
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, cy - size);
  ctx.lineTo(cx, cy + size);
  ctx.moveTo(cx - size, cy);
  ctx.lineTo(cx + size, cy);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx, cy - size * 0.55);
  ctx.lineTo(cx + size * 0.55, cy);
  ctx.lineTo(cx, cy + size * 0.55);
  ctx.lineTo(cx - size * 0.55, cy);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

function drawBrick(ctx, brick) {
  const color = brick.hard ? HARD.color : TIERS[brick.tier].color;
  const glow = brick.hard ? HARD.glow : TIERS[brick.tier].glow;
  ctx.save();
  ctx.shadowColor = glow;
  ctx.shadowBlur = 10;
  roundRect(ctx, brick.x, brick.y, BRICK.width, BRICK.height, 5);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.shadowBlur = 0;
  // A pale facet line makes each brick read as cut crystal.
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(brick.x + 6, brick.y + 5);
  ctx.lineTo(brick.x + BRICK.width - 6, brick.y + 5);
  ctx.stroke();
  if (brick.hard) {
    drawDiamond(ctx, brick.x + BRICK.width / 2, brick.y + BRICK.height / 2, 6, '#ede9fe');
    if (brick.hitsLeft === 1) {
      ctx.strokeStyle = 'rgba(11,16,38,0.8)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(brick.x + 8, brick.y + 4);
      ctx.lineTo(brick.x + BRICK.width - 10, brick.y + BRICK.height - 4);
      ctx.moveTo(brick.x + BRICK.width - 8, brick.y + 4);
      ctx.lineTo(brick.x + 10, brick.y + BRICK.height - 4);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawHud(ctx, state) {
  ctx.save();
  ctx.textBaseline = 'middle';
  // Lives: hearts in the top-left corner, labelled so they read as lives.
  for (let i = 0; i < state.lives; i += 1) {
    drawHeart(ctx, 28 + i * 26, 30, 11, '#fb7185');
  }
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('LIVES', 28 + state.lives * 26 + 8, 30);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 15px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`GEMS ${state.coins}`, 24, 58);
  // Score: big, top centre.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 30px monospace';
  ctx.fillText(`SCORE ${String(state.score).padStart(6, '0')}`, VIEW.width / 2, 30);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '13px monospace';
  ctx.fillText(`BEST ${String(Math.max(state.best, state.score)).padStart(6, '0')}`, VIEW.width / 2, 56);
  // Wave: top-right corner.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 20px monospace';
  ctx.fillText(`WAVE ${state.wave}`, VIEW.width - 24, 30);
  const mult = 1 + Math.floor(state.combo / 4);
  if (state.combo >= 4 && mult > 1) {
    ctx.fillStyle = '#f472b6';
    ctx.font = 'bold 15px monospace';
    ctx.fillText(`COMBO x${Math.min(mult, 5)}`, VIEW.width - 24, 58);
  }
  ctx.restore();
}

function drawWorld(ctx, state) {
  // Background: deep navy fading into dark violet, with a fixed starfield.
  const bg = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  bg.addColorStop(0, '#0d1230');
  bg.addColorStop(0.55, '#10173c');
  bg.addColorStop(1, '#1d1445');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  for (const star of STARS) {
    ctx.globalAlpha = star.a;
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Solid HUD bar across the top so score, lives and wave read at a glance.
  // Bricks start at y=92, so the 0-72 strip is clear of play.
  ctx.fillStyle = '#070b1e';
  ctx.fillRect(0, 0, VIEW.width, 72);
  ctx.fillStyle = 'rgba(34,211,238,0.35)';
  ctx.fillRect(0, 72, VIEW.width, 2);
  for (const brick of state.bricks) {
    if (brick.alive) drawBrick(ctx, brick);
  }
  for (const gem of state.gems) {
    ctx.save();
    ctx.shadowColor = '#facc15';
    ctx.shadowBlur = 12;
    drawDiamond(ctx, gem.x, gem.y, 9, '#facc15');
    ctx.restore();
  }
  for (const item of state.powerups) {
    ctx.save();
    ctx.shadowColor = POWERUP.colors[item.kind];
    ctx.shadowBlur = 12;
    roundRect(ctx, item.x - 16, item.y - 11, 32, 22, 11);
    ctx.fillStyle = POWERUP.colors[item.kind];
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#0b1026';
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(item.kind, item.x, item.y + 1);
    ctx.restore();
  }
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
  // Paddle: a glowing crystal bar.
  const paddle = state.paddle;
  ctx.save();
  ctx.shadowColor = '#22d3ee';
  ctx.shadowBlur = 16;
  const grad = ctx.createLinearGradient(paddle.x, 0, paddle.x + paddle.width, 0);
  grad.addColorStop(0, '#22d3ee');
  grad.addColorStop(0.5, '#e0f2fe');
  grad.addColorStop(1, '#22d3ee');
  roundRect(ctx, paddle.x, PADDLE.y, paddle.width, PADDLE.height, 7);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.restore();
  // Balls: bright orbs with a glow, each with a short fading trail along
  // its velocity so it reads in a still frame. No trail for the ball
  // sitting on the paddle (velocity zero).
  for (const ball of state.balls) {
    if (state.phase === 'play' && (ball.vx !== 0 || ball.vy !== 0)) {
      const speed = Math.hypot(ball.vx, ball.vy);
      const dx = ball.vx / speed;
      const dy = ball.vy / speed;
      for (let i = 1; i <= 6; i += 1) {
        ctx.save();
        ctx.globalAlpha = 0.3 * (1 - i / 7);
        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath();
        ctx.arc(ball.x - dx * i * 5, ball.y - dy * i * 5, Math.max(1.5, ball.r - i), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.save();
    ctx.shadowColor = '#f8fafc';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
    ctx.fillStyle = '#f8fafc';
    ctx.fill();
    ctx.restore();
  }
  // Wave banner.
  if (state.banner !== '' && state.time < state.bannerUntil) {
    const alpha = Math.min(1, (state.bannerUntil - state.time) / 0.4);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 44px monospace';
    ctx.fillText(state.banner, VIEW.width / 2, VIEW.height / 2 - 40);
    ctx.restore();
  }
  drawHud(ctx, state);
  // Active power-up timers: a small pill under the HUD bar so the player
  // can see WIDE / SLOW is still running. Play only; the bar gap (74-92)
  // is clear of bricks, and a still frame with one caught is proof the
  // power-up system is live.
  if (state.phase === 'play') {
    const pills = [];
    if (state.time < state.paddle.wideUntil) {
      pills.push({ label: `WIDE ${Math.ceil(state.paddle.wideUntil - state.time)}s`, color: '#22d3ee' });
    }
    if (state.time < state.slowUntil) {
      pills.push({ label: `SLOW ${Math.ceil(state.slowUntil - state.time)}s`, color: '#4ade80' });
    }
    if (pills.length > 0) {
      ctx.save();
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const widths = pills.map((p) => ctx.measureText(p.label).width + 18);
      const gap = 8;
      const total = widths.reduce((a, b) => a + b, 0) + gap * (pills.length - 1);
      let x = VIEW.width / 2 - total / 2;
      for (let i = 0; i < pills.length; i += 1) {
        const w = widths[i];
        roundRect(ctx, x, 77, w, 13, 6);
        ctx.fillStyle = 'rgba(5,8,26,0.85)';
        ctx.fill();
        ctx.strokeStyle = pills[i].color;
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = pills[i].color;
        ctx.fillText(pills[i].label, x + w / 2, 84);
        x += w + gap;
      }
      ctx.restore();
    }
  }
}

function drawTitle(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(11,16,38,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Prism mark above the wordmark, with two small satellite crystals.
  drawPrism(ctx, VIEW.width / 2, 108, 46);
  ctx.save();
  ctx.shadowColor = '#f472b6';
  ctx.shadowBlur = 12;
  drawDiamond(ctx, VIEW.width / 2 - 128, 128, 15, '#f472b6');
  ctx.shadowColor = '#facc15';
  drawDiamond(ctx, VIEW.width / 2 + 128, 128, 15, '#facc15');
  ctx.restore();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#22d3ee';
  ctx.font = 'bold 64px monospace';
  ctx.fillText('PRISM BREAK', VIEW.width / 2, 210);
  ctx.fillStyle = '#f472b6';
  ctx.font = 'bold 20px monospace';
  ctx.fillText('SMASH THE CRYSTALS. CHASE THE COMBO.', VIEW.width / 2, 262);
  // Scoring at a glance: gems, combo ceiling, hard bricks.
  ctx.fillStyle = '#94a3b8';
  ctx.font = '15px monospace';
  ctx.fillText('GEMS +100  •  COMBO TO x5  •  HARD BRICKS 60 PTS', VIEW.width / 2, 300);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '17px monospace';
  ctx.fillText('Move: mouse or arrow keys / A D', VIEW.width / 2, 330);
  ctx.fillText('Launch: click or Space   •   Pause: P   •   Mute: M', VIEW.width / 2, 360);
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 19px monospace';
  ctx.fillText('CLICK OR PRESS SPACE TO PLAY', VIEW.width / 2, 430);
  if (state.best > 0) {
    ctx.fillStyle = '#94a3b8';
    ctx.font = '15px monospace';
    ctx.fillText(`BEST ${String(state.best).padStart(6, '0')}`, VIEW.width / 2, 480);
  }
  ctx.restore();
}

function drawOver(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(11,16,38,0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Dark panel behind the result so the final score reads at a glance.
  roundRect(ctx, 170, 168, 620, 322, 16);
  ctx.fillStyle = 'rgba(5,8,26,0.88)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(251,113,133,0.4)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fb7185';
  ctx.font = 'bold 56px monospace';
  ctx.fillText('GAME OVER', VIEW.width / 2, 220);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 30px monospace';
  ctx.fillText(`FINAL SCORE ${String(state.score).padStart(6, '0')}`, VIEW.width / 2, 296);
  ctx.fillStyle = '#facc15';
  ctx.font = '20px monospace';
  ctx.fillText(`WAVE ${state.wave}  •  GEMS ${state.coins}`, VIEW.width / 2, 342);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '20px monospace';
  ctx.fillText(`BRICKS ${state.bricksBroken}  •  MAX COMBO x${state.maxCombo}`, VIEW.width / 2, 386);
  if (state.score >= state.best && state.score > 0) {
    ctx.fillStyle = '#4ade80';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('NEW BEST!', VIEW.width / 2, 420);
  } else {
    ctx.fillStyle = '#94a3b8';
    ctx.font = '17px monospace';
    ctx.fillText(`BEST ${String(state.best).padStart(6, '0')}`, VIEW.width / 2, 420);
  }
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 19px monospace';
  ctx.fillText('PRESS R OR CLICK TO PLAY AGAIN', VIEW.width / 2, 450);
  ctx.restore();
}

export function draw(ctx, state, screen) {
  drawWorld(ctx, state);
  if (screen === SCREEN_TITLE) drawTitle(ctx, state);
  else if (screen === SCREEN_OVER) drawOver(ctx, state);
}
