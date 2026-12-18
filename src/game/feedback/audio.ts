// Synthesised sound (Web Audio, no files): stone, fire and bronze rather than beeps.
export type Sound = 'seal' | 'unseal' | 'mark' | 'clash' | 'ignite' | 'solve' | 'relic' | 'coin' | 'tap' | 'hint';

export function createAudio() {
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let enabled = true;
  let noise: AudioBuffer | null = null;
  let musicOn = true;
  let musicBus: GainNode | null = null;
  let musicTimer = 0;
  let drone: OscillatorNode[] = [];

  function ensure(): AudioContext | null {
    if (ctx) return ctx;
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
    master = ctx.createGain();
    master.gain.value = enabled ? 0.55 : 0;
    master.connect(ctx.destination);
    musicBus = ctx.createGain();
    musicBus.gain.value = 0;
    musicBus.connect(master);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return ctx;
  }

  // iOS only starts audio inside a user gesture; visibilitychange alone is not enough.
  const unlock = () => {
    const c = ensure();
    if (c && c.state !== 'running') void c.resume();
    syncMusic();
  };
  // A hidden tab makes no sound and costs nothing.
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) void ctx.suspend();
    else void ctx.resume();
  });
  for (const type of ['pointerdown', 'touchend', 'click', 'keydown']) window.addEventListener(type, unlock, { capture: true });

  function tone(freq: number, at: number, dur: number, gain: number, type: OscillatorType = 'sine', glideTo?: number) {
    const c = ctx!;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, at);
    if (glideTo) osc.frequency.exponentialRampToValueAtTime(glideTo, at + dur);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(gain, at + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    osc.connect(g).connect(master!);
    osc.start(at);
    osc.stop(at + dur + 0.05);
  }

  function hiss(at: number, dur: number, gain: number, from: number, to: number, q = 1.2) {
    const c = ctx!;
    const src = c.createBufferSource();
    src.buffer = noise;
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = q;
    filter.frequency.setValueAtTime(from, at);
    filter.frequency.exponentialRampToValueAtTime(to, at + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(gain, at + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    src.connect(filter).connect(g).connect(master!);
    src.start(at);
    src.stop(at + dur + 0.05);
  }

  const bell = (freq: number, at: number, gain: number, dur = 1.2) => {
    tone(freq, at, dur, gain, 'sine');
    tone(freq * 2.76, at, dur * 0.45, gain * 0.28, 'sine');
    tone(freq * 5.4, at, dur * 0.2, gain * 0.1, 'sine');
  };

  // Music: a low temple drone and a few slow bells from a minor pentatonic scale.
  const SCALE = [220, 261.63, 293.66, 329.63, 392, 440, 523.25];
  function bellLoop() {
    const c = ctx;
    if (!c || !musicBus || !musicOn) return;
    if (c.state === 'running') {
      const at = c.currentTime + 0.05;
      const f = SCALE[Math.floor(Math.random() * SCALE.length)];
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.frequency.value = f;
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(0.16, at + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 3.2);
      osc.connect(g).connect(musicBus);
      osc.start(at);
      osc.stop(at + 3.3);
      if (Math.random() < 0.4) {
        const o2 = c.createOscillator();
        const g2 = c.createGain();
        o2.frequency.value = f * 1.5;
        g2.gain.setValueAtTime(0.0001, at + 0.6);
        g2.gain.exponentialRampToValueAtTime(0.07, at + 0.65);
        g2.gain.exponentialRampToValueAtTime(0.0001, at + 3.6);
        o2.connect(g2).connect(musicBus);
        o2.start(at + 0.6);
        o2.stop(at + 3.7);
      }
    }
    musicTimer = window.setTimeout(bellLoop, 2600 + Math.random() * 3400);
  }

  function syncMusic() {
    const c = ctx;
    if (!c || !musicBus) return;
    const want = enabled && musicOn;
    musicBus.gain.setTargetAtTime(want ? 0.5 : 0, c.currentTime, 0.6);
    if (want && !drone.length) {
      const lp = c.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 420;
      const g = c.createGain();
      g.gain.value = 0.22;
      const lfo = c.createOscillator();
      const depth = c.createGain();
      lfo.frequency.value = 0.07;
      depth.gain.value = 0.08;
      lfo.connect(depth).connect(g.gain);
      lp.connect(g).connect(musicBus);
      drone = [55, 82.41, 110.3].map((f, i) => {
        const o = c.createOscillator();
        o.type = i === 1 ? 'triangle' : 'sine';
        o.frequency.value = f;
        o.detune.value = i * 4;
        o.connect(lp);
        o.start();
        return o;
      });
      lfo.start();
      drone.push(lfo);
      window.clearTimeout(musicTimer);
      bellLoop();
    } else if (!want && drone.length) {
      const old = drone;
      drone = [];
      window.clearTimeout(musicTimer);
      old.forEach((o) => o.stop(c.currentTime + 2));
    }
  }

  return {
    setMusic(on: boolean) {
      musicOn = on;
      syncMusic();
    },
    setEnabled(on: boolean) {
      enabled = on;
      if (master && ctx) master.gain.setTargetAtTime(on ? 0.55 : 0, ctx.currentTime, 0.03);
      syncMusic();
    },
    play(sound: Sound) {
      if (!enabled) return;
      const c = ensure();
      if (!c || c.state !== 'running') return;
      const t = c.currentTime + 0.005;
      switch (sound) {
        case 'seal':
          tone(120, t, 0.32, 0.9, 'sine', 48);
          hiss(t, 0.09, 0.35, 1800, 500, 0.8);
          tone(660, t + 0.02, 0.25, 0.06, 'triangle');
          break;
        case 'unseal':
          tone(70, t, 0.18, 0.4, 'sine', 140);
          hiss(t, 0.08, 0.15, 600, 2000);
          break;
        case 'mark':
          tone(1400, t, 0.05, 0.12, 'triangle', 900);
          break;
        case 'tap':
          tone(900, t, 0.04, 0.08, 'triangle');
          break;
        case 'clash':
          tone(110, t, 0.28, 0.32, 'sawtooth', 98);
          tone(116, t, 0.28, 0.25, 'sawtooth', 104);
          break;
        case 'ignite':
          hiss(t, 0.7, 0.32, 300, 3200, 0.7);
          tone(196, t + 0.05, 0.8, 0.08, 'triangle');
          break;
        case 'hint':
          bell(880, t, 0.18, 0.7);
          bell(1320, t + 0.09, 0.12, 0.6);
          break;
        case 'coin':
          bell(1568, t, 0.12, 0.35);
          bell(2093, t + 0.07, 0.1, 0.4);
          break;
        case 'solve':
          hiss(t, 1.1, 0.22, 400, 5200, 0.6);
          [392, 494, 587, 784].forEach((f, i) => bell(f, t + 0.1 + i * 0.11, 0.26));
          tone(98, t, 1.4, 0.25, 'sine', 96);
          break;
        case 'relic':
          hiss(t, 1.8, 0.25, 300, 6000, 0.5);
          [262, 330, 392, 523, 659, 784].forEach((f, i) => bell(f, t + i * 0.09, 0.22, 1.8));
          tone(65, t, 2, 0.3, 'sine');
          break;
      }
    },
  };
}

export type Audio = ReturnType<typeof createAudio>;
