// Synthesised sound effects for LENTERA: every sound is built from plain
// oscillators, so the game ships no audio files and loads nothing.
// The context is created on the first user gesture; a browser that
// refuses audio just plays silent.

export function createAudio() {
  let context = null;
  let enabled = true;

  function ensure() {
    if (context !== null) return context;
    try {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      if (AudioContext === undefined) return null;
      context = new AudioContext();
    } catch {
      context = null;
    }
    return context;
  }

  /** One short tone that slides from `fromHz` to `toHz`. */
  function tone(fromHz, toHz, seconds, type, volume) {
    if (!enabled) return;
    const ctx = ensure();
    if (ctx === null) return;
    try {
      if (ctx.state === 'suspended') void ctx.resume();
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      const now = ctx.currentTime;
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(fromHz, now);
      oscillator.frequency.exponentialRampToValueAtTime(Math.max(toHz, 1), now + seconds);
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
      oscillator.connect(gain).connect(ctx.destination);
      oscillator.start(now);
      oscillator.stop(now + seconds + 0.02);
    } catch {
      // Sound is garnish: a failure here must never stop the game.
    }
  }

  return {
    /** Call from any gesture so later sounds are allowed to play. */
    unlock() {
      ensure();
    },
    shoot() {
      tone(920, 420, 0.07, 'square', 0.045);
    },
    kill() {
      tone(660, 180, 0.14, 'triangle', 0.09);
    },
    ember() {
      tone(1180, 1560, 0.16, 'sine', 0.08);
    },
    braveEmber() {
      tone(1180, 1560, 0.1, 'sine', 0.08);
      window.setTimeout(() => tone(1560, 2090, 0.14, 'sine', 0.08), 70);
    },
    flameLost() {
      tone(220, 55, 0.45, 'sawtooth', 0.12);
    },
    waveClear() {
      tone(523, 523, 0.1, 'sine', 0.08);
      window.setTimeout(() => tone(784, 784, 0.16, 'sine', 0.08), 110);
    },
    gameOver() {
      tone(392, 392, 0.18, 'triangle', 0.09);
      window.setTimeout(() => tone(311, 311, 0.18, 'triangle', 0.09), 180);
      window.setTimeout(() => tone(233, 175, 0.4, 'triangle', 0.09), 360);
    },
    toggleMuted() {
      enabled = !enabled;
      return enabled;
    },
  };
}
