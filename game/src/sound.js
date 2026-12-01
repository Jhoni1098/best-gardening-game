// Synthesised sound, no audio files: a tiny WebAudio helper. The context is created on
// the first user gesture (browsers block audio before one), and every effect is a short
// oscillator or filtered-noise burst, so the game makes no network request for sound.
export function createSound() {
  let context = null;

  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      context = new AudioContext();
    } catch {
      context = null;
    }
    return context;
  }

  function tone(freq, dur, type, gain, when) {
    const ctx = ensure();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(gain, ctx.currentTime + (when || 0));
    amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + (when || 0) + dur);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start(ctx.currentTime + (when || 0));
    osc.stop(ctx.currentTime + (when || 0) + dur + 0.02);
  }

  function noise(dur, gain) {
    const ctx = ensure();
    if (!ctx) return;
    const length = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1200;
    const amp = ctx.createGain();
    amp.gain.value = gain;
    src.connect(filter);
    filter.connect(amp);
    amp.connect(ctx.destination);
    src.start();
  }

  return {
    /** Call from any user gesture so later effects are allowed to play. */
    unlock() {
      ensure();
    },
    plant() {
      tone(520, 0.12, 'sine', 0.12);
      tone(780, 0.14, 'sine', 0.1, 0.07);
    },
    water() {
      noise(0.35, 0.18);
    },
    harvest() {
      tone(660, 0.12, 'triangle', 0.14);
      tone(880, 0.18, 'triangle', 0.14, 0.09);
    },
    coin() {
      tone(990, 0.1, 'sine', 0.12);
      tone(1320, 0.22, 'sine', 0.12, 0.08);
    },
    buy() {
      tone(440, 0.1, 'square', 0.06);
      tone(660, 0.12, 'square', 0.06, 0.08);
    },
    denied() {
      tone(160, 0.18, 'sawtooth', 0.07);
    },
    day() {
      tone(523, 0.15, 'sine', 0.08);
      tone(659, 0.15, 'sine', 0.08, 0.12);
    },
    festival() {
      tone(523, 0.2, 'triangle', 0.14);
      tone(659, 0.2, 'triangle', 0.14, 0.15);
      tone(784, 0.3, 'triangle', 0.14, 0.3);
      tone(1046, 0.45, 'triangle', 0.14, 0.45);
    },
  };
}
