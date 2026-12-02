// Every sound in NEON BREACH is synthesised here at run time: no audio file ships with the game.
// Nothing starts until the player's first key or click, so the page never autoplays.

import { SOUND } from './config.js';

const NOTE = (semitone) => 55 * (2 ** (semitone / 12));

// A sixteen-step bass figure and a sparser lead, in A minor. Nulls are rests.
const BASS_LINE = [0, null, 0, null, 7, null, 0, null, 3, null, 0, null, 10, null, 7, null];
const LEAD_LINE = [null, null, 24, null, null, 27, null, 31, null, null, 29, null, 27, null, 24, null];

export function createAudio() {
  let ctx = null;
  let master = null;
  let sfxBus = null;
  let musicBus = null;
  let noise = null;
  let started = false;
  let muted = false;
  let step = 0;
  let nextStepAt = 0;
  let musicOn = true;
  let intensity = 0;
  const volume = { master: SOUND.master, music: SOUND.music, sfx: SOUND.sfx };

  /** One bar of white noise, reused by every percussive and explosive sound. */
  function buildNoise() {
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 1.2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  function start() {
    if (started) return;
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return;
    ctx = new Ctor();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : volume.master;
    master.connect(ctx.destination);
    sfxBus = ctx.createGain();
    sfxBus.gain.value = volume.sfx;
    sfxBus.connect(master);
    musicBus = ctx.createGain();
    musicBus.gain.value = 0;
    musicBus.connect(master);
    noise = buildNoise();
    started = true;
    nextStepAt = ctx.currentTime + 0.06;
  }

  const live = () => started && ctx !== null && ctx.state !== 'closed';

  /** A pitched blip: oscillator, optional sweep, exponential decay. */
  function tone(opts) {
    if (!live()) return;
    const t = ctx.currentTime + (opts.delay ?? 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = opts.type ?? 'square';
    osc.frequency.setValueAtTime(opts.from, t);
    if (opts.to !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.to), t + opts.time);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, opts.gain), t + (opts.attack ?? 0.005));
    gain.gain.exponentialRampToValueAtTime(0.0001, t + opts.time);
    let tail = gain;
    if (opts.cutoff) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(opts.cutoff, t);
      gain.connect(filter);
      tail = filter;
    }
    osc.connect(gain);
    tail.connect(opts.bus === 'music' ? musicBus : sfxBus);
    osc.start(t);
    osc.stop(t + opts.time + 0.05);
  }

  /** A burst of filtered noise: impacts, explosions, dashes. */
  function hiss(opts) {
    if (!live()) return;
    const t = ctx.currentTime + (opts.delay ?? 0);
    const src = ctx.createBufferSource();
    src.buffer = noise;
    src.playbackRate.value = opts.rate ?? 1;
    const filter = ctx.createBiquadFilter();
    filter.type = opts.type ?? 'bandpass';
    filter.frequency.setValueAtTime(opts.from, t);
    filter.frequency.exponentialRampToValueAtTime(Math.max(60, opts.to ?? opts.from), t + opts.time);
    filter.Q.value = opts.q ?? 1.1;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, opts.gain), t + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + opts.time);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(sfxBus);
    src.start(t, Math.random() * 0.4);
    src.stop(t + opts.time + 0.05);
  }

  const sfx = {
    shoot(weapon) {
      if (weapon === 'scatter') {
        hiss({ from: 2600, to: 520, time: 0.17, gain: 0.26, rate: 1.5, q: 0.7 });
        tone({ type: 'sawtooth', from: 340, to: 110, time: 0.12, gain: 0.14, cutoff: 1800 });
      } else if (weapon === 'rail') {
        tone({ type: 'sawtooth', from: 180, to: 1500, time: 0.16, gain: 0.17, cutoff: 3200 });
        tone({ type: 'square', from: 1500, to: 300, time: 0.22, gain: 0.10, delay: 0.03 });
      } else if (weapon === 'arc') {
        tone({ type: 'square', from: 900, to: 1700, time: 0.1, gain: 0.09 });
        hiss({ from: 3400, to: 2200, time: 0.1, gain: 0.13, q: 6 });
      } else {
        tone({ type: 'square', from: 820, to: 300, time: 0.085, gain: 0.13, cutoff: 2600 });
      }
    },
    chain() {
      tone({ type: 'triangle', from: 1500, to: 2400, time: 0.07, gain: 0.07 });
    },
    foeHit() {
      hiss({ from: 1500, to: 700, time: 0.055, gain: 0.14, q: 2.2 });
    },
    foeDie(big) {
      hiss({ from: big ? 900 : 1500, to: 90, time: big ? 0.5 : 0.26, gain: big ? 0.42 : 0.26, type: 'lowpass', rate: big ? 0.7 : 1 });
      tone({ type: 'triangle', from: big ? 260 : 420, to: 50, time: big ? 0.44 : 0.22, gain: big ? 0.22 : 0.12 });
    },
    hostileShot() {
      tone({ type: 'sawtooth', from: 420, to: 180, time: 0.14, gain: 0.08, cutoff: 1200 });
    },
    playerHurt() {
      tone({ type: 'sawtooth', from: 300, to: 70, time: 0.34, gain: 0.26, cutoff: 900 });
      hiss({ from: 700, to: 120, time: 0.3, gain: 0.22, type: 'lowpass' });
    },
    shieldBreak() {
      tone({ type: 'square', from: 1100, to: 180, time: 0.3, gain: 0.18 });
      hiss({ from: 4200, to: 900, time: 0.28, gain: 0.2, q: 3 });
    },
    dash() {
      hiss({ from: 400, to: 3600, time: 0.19, gain: 0.2, q: 0.9 });
      tone({ type: 'triangle', from: 220, to: 660, time: 0.15, gain: 0.08 });
    },
    pickup() {
      tone({ type: 'triangle', from: NOTE(36), to: NOTE(43), time: 0.1, gain: 0.14 });
      tone({ type: 'triangle', from: NOTE(43), to: NOTE(48), time: 0.12, gain: 0.11, delay: 0.07 });
    },
    upgrade() {
      [36, 43, 48, 55].forEach((n, i) => tone({ type: 'triangle', from: NOTE(n), time: 0.26, gain: 0.13, delay: i * 0.065 }));
    },
    waveStart(n) {
      tone({ type: 'square', from: NOTE(24), to: NOTE(31), time: 0.3, gain: 0.12, cutoff: 1400 });
      tone({ type: 'triangle', from: NOTE(36 + Math.min(n, 9)), time: 0.32, gain: 0.1, delay: 0.1 });
    },
    bossIntro() {
      tone({ type: 'sawtooth', from: 44, to: 22, time: 2.4, gain: 0.3, cutoff: 420 });
      [0, 0.45, 0.9].forEach((d) => hiss({ from: 180, to: 60, time: 0.8, gain: 0.26, type: 'lowpass', delay: d, rate: 0.6 }));
      tone({ type: 'square', from: NOTE(24), to: NOTE(23), time: 1.6, gain: 0.1, delay: 0.5, cutoff: 900 });
    },
    bossTelegraph() {
      tone({ type: 'sawtooth', from: 160, to: 900, time: 0.75, gain: 0.1, cutoff: 2200 });
    },
    bossBlast() {
      hiss({ from: 700, to: 60, time: 0.6, gain: 0.4, type: 'lowpass', rate: 0.6 });
      tone({ type: 'sawtooth', from: 150, to: 38, time: 0.6, gain: 0.26, cutoff: 700 });
    },
    bossPhase() {
      [0, 0.12, 0.24].forEach((d) => tone({ type: 'square', from: NOTE(48 - d * 40), to: NOTE(24), time: 0.5, gain: 0.16, delay: d }));
      hiss({ from: 3000, to: 200, time: 0.9, gain: 0.3, q: 1.4 });
    },
    gameOver() {
      [48, 44, 39, 32].forEach((n, i) => tone({ type: 'sawtooth', from: NOTE(n), to: NOTE(n - 2), time: 0.75, gain: 0.14, delay: i * 0.22, cutoff: 1100 }));
    },
    victory() {
      [36, 43, 48, 55, 60].forEach((n, i) => tone({ type: 'triangle', from: NOTE(n), time: 0.7, gain: 0.16, delay: i * 0.14 }));
      [0, 0.28, 0.56].forEach((d) => hiss({ from: 5000, to: 1400, time: 0.5, gain: 0.12, delay: d, q: 2 }));
    },
    uiMove() {
      tone({ type: 'square', from: 900, to: 1100, time: 0.04, gain: 0.05 });
    },
  };

  /** Schedules the loop a sixteenth at a time; called every frame from the game loop. */
  function tick() {
    if (!live() || !musicOn) return;
    const tempo = 112 + intensity * 26;
    const stepTime = 60 / tempo / 4;
    musicBus.gain.setTargetAtTime(muted ? 0 : volume.music * (0.55 + intensity * 0.45), ctx.currentTime, 0.4);
    let guard = 0;
    while (nextStepAt < ctx.currentTime + 0.12 && guard++ < 16) {
      const at = Math.max(nextStepAt, ctx.currentTime + 0.01);
      const delay = at - ctx.currentTime;
      const bass = BASS_LINE[step % 16];
      if (bass !== null) {
        tone({ bus: 'music', type: 'sawtooth', from: NOTE(12 + bass), to: NOTE(12 + bass) * 0.99, time: stepTime * 1.8, gain: 0.2, delay, cutoff: 300 + intensity * 700 });
      }
      const lead = LEAD_LINE[step % 16];
      if (lead !== null && intensity > 0.12) {
        tone({ bus: 'music', type: 'square', from: NOTE(lead), time: stepTime * 2.4, gain: 0.05 + intensity * 0.05, delay, cutoff: 2600 });
      }
      if (step % 4 === 0) hiss({ from: 180, to: 50, time: 0.16, gain: 0.12 + intensity * 0.1, type: 'lowpass', delay, rate: 0.8 });
      if (step % 8 === 4) hiss({ from: 5200, to: 3000, time: 0.07, gain: 0.05 + intensity * 0.04, q: 2, delay });
      step++;
      nextStepAt += stepTime;
    }
    if (nextStepAt < ctx.currentTime) nextStepAt = ctx.currentTime + 0.02;
  }

  return {
    sfx,
    tick,
    start,
    get ready() {
      return live();
    },
    /** 0 while browsing menus, up to 1 in a boss phase: drives tempo and filter opening. */
    setIntensity(value) {
      intensity = Math.max(0, Math.min(1, value));
    },
    setMusic(on) {
      musicOn = on;
      if (live() && !on) musicBus.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
    },
    get musicOn() {
      return musicOn;
    },
    get muted() {
      return muted;
    },
    setMuted(value) {
      muted = value;
      if (live()) master.gain.setTargetAtTime(muted ? 0 : volume.master, ctx.currentTime, 0.05);
    },
    get volume() {
      return volume.master;
    },
    setVolume(value) {
      volume.master = Math.max(0, Math.min(1, value));
      if (live() && !muted) master.gain.setTargetAtTime(volume.master, ctx.currentTime, 0.05);
    },
  };
}
