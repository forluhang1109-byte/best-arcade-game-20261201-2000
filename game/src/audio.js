// Synthesised sound effects through WebAudio: no audio files, nothing to
// load. Every call is guarded, so a headless screenshot run (no audio
// device) simply stays silent instead of throwing.

function makeContext() {
  try {
    const Ctx = window.AudioContext ?? window.webkitAudioContext;
    if (!Ctx) return null;
    return new Ctx();
  } catch {
    return null;
  }
}

export function makeAudio() {
  let ctx = null;
  let muted = false;
  const ensure = () => {
    if (ctx === null) ctx = makeContext();
    if (ctx !== null && ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  };
  const tone = (freq, seconds, type, gainValue, slideTo) => {
    if (muted) return;
    const ac = ensure();
    if (ac === null) return;
    try {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      const now = ac.currentTime;
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(slideTo, now + seconds);
      gain.gain.setValueAtTime(gainValue, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + seconds + 0.02);
    } catch {
      // Sound is garnish; a failure here must never break the game.
    }
  };
  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    paddle() {
      tone(220, 0.07, 'square', 0.08, 330);
    },
    brick(combo) {
      // The pitch climbs with the combo, so a hot streak sounds hot.
      const base = 440 + Math.min(combo, 12) * 28;
      tone(base, 0.09, 'triangle', 0.12, base * 1.5);
    },
    hard() {
      tone(180, 0.08, 'sawtooth', 0.1, 120);
    },
    power() {
      tone(523, 0.1, 'sine', 0.12);
      setTimeout(() => tone(784, 0.12, 'sine', 0.12), 70);
    },
    gem() {
      tone(988, 0.1, 'sine', 0.1, 1319);
    },
    launch() {
      tone(330, 0.08, 'square', 0.07, 660);
    },
    lose() {
      tone(392, 0.25, 'sawtooth', 0.1, 98);
    },
    wave() {
      tone(523, 0.12, 'triangle', 0.1);
      setTimeout(() => tone(659, 0.12, 'triangle', 0.1), 90);
      setTimeout(() => tone(784, 0.18, 'triangle', 0.1), 180);
    },
    over() {
      tone(330, 0.3, 'sawtooth', 0.1, 165);
      setTimeout(() => tone(247, 0.3, 'sawtooth', 0.1, 123), 220);
      setTimeout(() => tone(165, 0.5, 'sawtooth', 0.1, 82), 440);
    },
  };
}
