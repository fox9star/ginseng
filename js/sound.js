/* ==========================================================================
   비단뿌리 SILK ROOT — Web Audio Procedural Sound Effects (Zero external files)
   ========================================================================== */

window.SilkSound = (function () {
  const STORAGE_KEY = 'silk_root_sound_muted';
  let ctx = null;
  let muted = false;

  try {
    muted = localStorage.getItem(STORAGE_KEY) === '1';
  } catch (_) {
    muted = false;
  }

  function ensureContext() {
    if (muted) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function playTone(freq, duration, type, volume, delay = 0, slideTo = null) {
    const audio = ensureContext();
    if (!audio) return;

    const now = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const gain = audio.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(audio.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  // Korean pentatonic scale frequencies (C5, D5, E5, G5, A5, C6, D6, E6)
  const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];

  return {
    isMuted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      try {
        localStorage.setItem(STORAGE_KEY, muted ? '1' : '0');
      } catch (_) {}
      return muted;
    },
    select() {
      playTone(420, 0.06, 'triangle', 0.09, 0, 520);
    },
    deselect() {
      playTone(340, 0.05, 'triangle', 0.06, 0, 260);
    },
    match(combo = 1) {
      const idx = Math.min(combo - 1, PENTATONIC.length - 2);
      const base = PENTATONIC[idx];
      const fifth = PENTATONIC[Math.min(idx + 1, PENTATONIC.length - 1)];
      playTone(base, 0.14, 'sine', 0.11, 0);
      playTone(fifth, 0.2, 'triangle', 0.09, 0.055);
    },
    mismatch() {
      playTone(190, 0.09, 'sine', 0.08, 0, 150);
      playTone(155, 0.11, 'sine', 0.07, 0.06, 130);
    },
    hint() {
      playTone(659.25, 0.12, 'sine', 0.08, 0);
      playTone(880.0, 0.18, 'sine', 0.08, 0.07);
    },
    shuffle() {
      [0, 0.04, 0.08, 0.12].forEach((d, i) => {
        playTone(300 + i * 55, 0.07, 'triangle', 0.06, d);
      });
    },
    clear() {
      const notes = [523.25, 659.25, 783.99, 880.0, 1046.5];
      notes.forEach((f, i) => {
        playTone(f, 0.34, 'triangle', 0.1, i * 0.085);
      });
    }
  };
})();
