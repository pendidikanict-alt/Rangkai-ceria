let audioCtx: AudioContext | null = null;
let sourceBus: GainNode | null = null;
let noiseBuffer: AudioBuffer | null = null;

// Tracks consecutive right taps so pitch climbs joyfully ("combo" excitement)
let correctCombo = 0;
let lastCorrectAt = 0;

function getAudio(): { ctx: AudioContext; bus: GainNode } | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return null;
    audioCtx = new AudioContextClass();

    // Uniform loud master chain:
    // 1. Cut sub-bass mud (< 130 Hz) so laptop/phone speakers sound BIG & even
    const highpass = audioCtx.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.setValueAtTime(130, audioCtx.currentTime);

    // 2. Presence boost (~2.2 kHz) for crisp, cheerful toy-arcade sparkle
    const presence = audioCtx.createBiquadFilter();
    presence.type = 'peaking';
    presence.frequency.setValueAtTime(2200, audioCtx.currentTime);
    presence.Q.setValueAtTime(0.9, audioCtx.currentTime);
    presence.gain.setValueAtTime(3.5, audioCtx.currentTime);

    // 3. Strong uniform makeup gain driving into a tight brickwall limiter
    const makeup = audioCtx.createGain();
    makeup.gain.setValueAtTime(2.35, audioCtx.currentTime);

    const limiter = audioCtx.createDynamicsCompressor();
    limiter.threshold.setValueAtTime(-2.5, audioCtx.currentTime);
    limiter.knee.setValueAtTime(4, audioCtx.currentTime);
    limiter.ratio.setValueAtTime(16, audioCtx.currentTime);
    limiter.attack.setValueAtTime(0.002, audioCtx.currentTime);
    limiter.release.setValueAtTime(0.09, audioCtx.currentTime);

    // 4. Final safe ceiling (prevents harsh digital clipping)
    const ceiling = audioCtx.createGain();
    ceiling.gain.setValueAtTime(0.95, audioCtx.currentTime);

    const bus = audioCtx.createGain();
    bus.gain.setValueAtTime(1, audioCtx.currentTime);

    bus.connect(highpass);
    highpass.connect(presence);
    presence.connect(makeup);
    makeup.connect(limiter);
    limiter.connect(ceiling);
    ceiling.connect(audioCtx.destination);
    sourceBus = bus;
  }

  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }

  if (!sourceBus) return null;
  return { ctx: audioCtx, bus: sourceBus };
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) {
    return noiseBuffer;
  }
  const length = Math.floor(ctx.sampleRate * 0.6);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  noiseBuffer = buffer;
  return buffer;
}

function playTone(
  freq: number,
  duration: number,
  type: OscillatorType = 'triangle',
  gainPeak = 0.25,
  delay = 0,
  endFreq?: number,
  filterCutoff?: number
) {
  const audio = getAudio();
  if (!audio) return;
  const { ctx, bus } = audio;

  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(40, freq), start);
  if (endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), start + duration);
  }

  // Snappy uniform envelope so every sound feels bright & lively immediately
  const attack = Math.min(0.01, duration * 0.15);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(gainPeak, start + attack);
  gain.gain.setValueAtTime(gainPeak * 0.85, start + Math.max(attack, duration * 0.35));
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  if (filterCutoff) {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterCutoff, start);
    osc.connect(filter);
    filter.connect(gain);
  } else {
    osc.connect(gain);
  }

  gain.connect(bus);
  osc.start(start);
  osc.stop(start + duration + 0.03);
}

/** Bright, loud, punchy xylophone / toy bell note */
function playBell(freq: number, duration: number, gainPeak = 0.28, delay = 0) {
  // Punchy body with joyful upward snap
  playTone(freq * 1.025, duration, 'triangle', gainPeak, delay, freq);
  // Bright square-filtered harmonic for laptop/phone loudness
  playTone(freq, duration * 0.55, 'square', gainPeak * 0.22, delay, undefined, freq * 3.2);
  // Glittering octave chime
  playTone(freq * 2, duration * 0.65, 'sine', gainPeak * 0.38, delay);
}

/** Festive cheerful toy trumpet / brass chord note */
function playHorn(freq: number, duration: number, gainPeak = 0.17, delay = 0) {
  playTone(freq, duration, 'sawtooth', gainPeak, delay, undefined, 2600);
  playTone(freq * 1.007, duration, 'sawtooth', gainPeak * 0.65, delay, undefined, 2400);
  playTone(freq * 0.5, duration, 'triangle', gainPeak * 0.55, delay);
}

/** Bouncy arcade drum pop (kept tight above 130 Hz so it doesn't swallow melody) */
function playPop(delay = 0, gainPeak = 0.28, startFreq = 260) {
  playTone(startFreq, 0.11, 'triangle', gainPeak, delay, 110);
}

/** Filtered noise burst for crisp claps, confetti pops, and snare rolls */
function playNoise(
  delay = 0,
  duration = 0.08,
  gainPeak = 0.22,
  filterType: BiquadFilterType = 'bandpass',
  freq = 1900,
  q = 1.2
) {
  const audio = getAudio();
  if (!audio) return;
  const { ctx, bus } = audio;

  const start = ctx.currentTime + delay;
  const source = ctx.createBufferSource();
  source.buffer = getNoiseBuffer(ctx);

  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.setValueAtTime(freq, start);
  filter.Q.setValueAtTime(q, start);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(gainPeak, start + 0.005);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  source.connect(filter);
  filter.connect(gain);
  gain.connect(bus);
  source.start(start);
  source.stop(start + duration + 0.02);
}

/** Cheerful loud hand-clap */
function playClap(delay = 0, gainPeak = 0.28) {
  playNoise(delay, 0.055, gainPeak * 0.85, 'bandpass', 1500, 1.1);
  playNoise(delay + 0.014, 0.085, gainPeak, 'bandpass', 2300, 0.9);
  playNoise(delay + 0.028, 0.075, gainPeak * 0.75, 'highpass', 3000, 0.7);
}

/** Playful party whistle cheer ("fiuuuit!") */
function playCheerWhistle(delay = 0, gainPeak = 0.14) {
  const audio = getAudio();
  if (!audio) return;
  const { ctx, bus } = audio;
  const start = ctx.currentTime + delay;
  const dur = 0.28;

  const osc = ctx.createOscillator();
  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  const gain = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(880, start);
  osc.frequency.exponentialRampToValueAtTime(1980, start + dur * 0.65);
  osc.frequency.exponentialRampToValueAtTime(1760, start + dur);

  lfo.frequency.setValueAtTime(22, start);
  lfoGain.gain.setValueAtTime(45, start);
  lfo.connect(lfoGain);
  lfoGain.connect(osc.frequency);

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(gainPeak, start + 0.025);
  gain.gain.setValueAtTime(gainPeak, start + dur * 0.65);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

  osc.connect(gain);
  gain.connect(bus);
  lfo.start(start);
  osc.start(start);
  lfo.stop(start + dur + 0.02);
  osc.stop(start + dur + 0.02);
}

/** Sparkling bright xylophone cascade */
function playSparkleRun(delay = 0, startFreq = 1046.5, count = 6, step = 0.036, gainPeak = 0.2) {
  const ratios = [1, 1.122, 1.26, 1.498, 1.682, 2, 2.245, 2.52];
  for (let i = 0; i < count; i++) {
    const f = startFreq * ratios[i % ratios.length] * (i >= ratios.length ? 2 : 1);
    playBell(f, 0.14, gainPeak, delay + i * step);
  }
}

/** Quick celebratory drumroll buildup */
function playSnareRoll(startDelay = 0, hits = 6, step = 0.048) {
  for (let i = 0; i < hits; i++) {
    const intensity = 0.14 + (i / hits) * 0.14;
    playNoise(startDelay + i * step, 0.04, intensity, 'bandpass', 1800 + i * 160, 1.2);
  }
}

export function playTapSound(enabled: boolean) {
  if (!enabled) return;
  // Crisp, lively, unmistakable wooden toy pop (matches loudness of other SFX)
  playPop(0, 0.2, 420);
  playTone(660, 0.075, 'triangle', 0.26, 0, 1080);
  playNoise(0, 0.025, 0.12, 'highpass', 2400, 0.8);
}

export function playCorrectSound(enabled: boolean) {
  if (!enabled) return;
  const now = Date.now();
  if (now - lastCorrectAt < 7000) {
    correctCombo = Math.min(7, correctCombo + 1);
  } else {
    correctCombo = 0;
  }
  lastCorrectAt = now;

  // Climb a joyful major scale as kids chain right answers!
  const semitoneSteps = [0, 2, 4, 5, 7, 9, 11, 12];
  const factor = Math.pow(2, semitoneSteps[correctCombo] / 12);
  const root = 523.25 * factor;

  playPop(0, 0.22, 260);
  playBell(root, 0.16, 0.28, 0);
  playBell(root * 1.26, 0.18, 0.28, 0.055);
  playBell(root * 1.498, 0.26, 0.3, 0.11);
  playClap(0.11, 0.16);
  playSparkleRun(0.13, root * 1.5, 3, 0.032, 0.18);
}

export function playAyahSolvedSound(enabled: boolean) {
  if (!enabled) return;
  correctCombo = 0;

  // HEBOH & CERIA! Upbeat melody + brass TA-DAA + claps + cheer whistle + sparkle shower
  playPop(0, 0.24, 240);
  playBell(523.25, 0.13, 0.26, 0); // C5
  playBell(659.25, 0.13, 0.26, 0.07); // E5
  playBell(783.99, 0.14, 0.28, 0.14); // G5
  playSnareRoll(0.1, 3, 0.04);

  // Big bright punch!
  playPop(0.22, 0.3, 280);
  playClap(0.22, 0.3);
  playHorn(523.25, 0.38, 0.17, 0.22); // C5
  playHorn(659.25, 0.38, 0.16, 0.22); // E5
  playHorn(783.99, 0.38, 0.15, 0.22); // G5
  playBell(1046.5, 0.45, 0.32, 0.22); // C6 triumph!
  playCheerWhistle(0.25, 0.14);

  playClap(0.38, 0.26);
  playClap(0.51, 0.22);
  playSparkleRun(0.3, 1046.5, 6, 0.036, 0.2);
}

export function playWrongSound(enabled: boolean) {
  if (!enabled) return;
  correctCombo = 0;

  // Loud, uniform, funny cartoon "TET-TOT!" game-show buzz (playful, never scary)
  playTone(392, 0.14, 'sawtooth', 0.26, 0, 340, 1500);
  playTone(196, 0.14, 'square', 0.18, 0, 170, 950);

  playTone(277, 0.28, 'sawtooth', 0.28, 0.14, 195, 1300);
  playTone(138.5, 0.28, 'square', 0.2, 0.14, 98, 820);
  playPop(0.14, 0.2, 220);
}

export function playCompleteSound(enabled: boolean) {
  if (!enabled) return;
  correctCombo = 0;

  // Festive joyful parade jingle!
  playPop(0, 0.26, 230);
  playHorn(523.25, 0.14, 0.17, 0);
  playBell(523.25, 0.16, 0.28, 0);

  playClap(0.11, 0.24);
  playHorn(659.25, 0.14, 0.17, 0.11);
  playBell(659.25, 0.16, 0.28, 0.11);

  playPop(0.22, 0.26, 250);
  playHorn(783.99, 0.16, 0.18, 0.22);
  playBell(783.99, 0.18, 0.3, 0.22);
  playClap(0.22, 0.26);

  // Party popper + huge celebratory finale!
  playNoise(0.35, 0.14, 0.28, 'bandpass', 1400, 0.8);
  playPop(0.35, 0.32, 300);
  playClap(0.35, 0.32);
  playHorn(523.25, 0.52, 0.17, 0.35);
  playHorn(659.25, 0.52, 0.16, 0.35);
  playHorn(783.99, 0.52, 0.16, 0.35);
  playBell(1046.5, 0.58, 0.32, 0.35);
  playCheerWhistle(0.38, 0.15);

  playClap(0.52, 0.28);
  playClap(0.67, 0.26);
  playClap(0.82, 0.22);
  playSparkleRun(0.4, 1046.5, 8, 0.038, 0.21);
}

export function playMumtazFanfare(enabled: boolean) {
  if (!enabled) return;
  correctCombo = 0;

  // SUPER HEBOH GOLDEN CHAMPIONSHIP FANFARE!
  // Drumroll intro!
  playSnareRoll(0, 6, 0.044);

  // Ascending bright brass march!
  playPop(0.26, 0.28, 240);
  playHorn(523.25, 0.13, 0.18, 0.26); // C5
  playBell(523.25, 0.16, 0.28, 0.26);

  playHorn(523.25, 0.11, 0.16, 0.39); // C5 pickup
  playBell(659.25, 0.15, 0.28, 0.44); // E5

  playPop(0.52, 0.3, 260);
  playClap(0.52, 0.28);
  playHorn(783.99, 0.17, 0.19, 0.52); // G5
  playBell(783.99, 0.2, 0.3, 0.52);

  playBell(1046.5, 0.22, 0.32, 0.65); // C6
  playBell(987.77, 0.12, 0.24, 0.78); // B5 bouncy dip
  playBell(1046.5, 0.22, 0.32, 0.87); // C6

  // HUGE confetti-popper + cheer whistle + golden stadium chord!
  playNoise(1.0, 0.18, 0.32, 'bandpass', 1300, 0.75);
  playPop(1.0, 0.34, 320);
  playClap(1.0, 0.34);

  playHorn(523.25, 0.72, 0.18, 1.0);
  playHorn(659.25, 0.72, 0.17, 1.0);
  playHorn(783.99, 0.72, 0.16, 1.0);
  playHorn(1046.5, 0.72, 0.15, 1.0);
  playBell(1318.51, 0.75, 0.32, 1.0); // E6 crown
  playBell(1567.98, 0.75, 0.26, 1.06); // G6 sparkle
  playCheerWhistle(1.04, 0.16);

  // Joyful rhythmic applause + glittering waterfall!
  playClap(1.18, 0.3);
  playClap(1.32, 0.28);
  playClap(1.46, 0.26);
  playClap(1.6, 0.22);
  playNoise(1.28, 0.12, 0.24, 'bandpass', 1900, 0.9);
  playSparkleRun(1.06, 1046.5, 10, 0.04, 0.22);
}
