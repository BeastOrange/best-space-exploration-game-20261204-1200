// Procedural WebAudio synthesizer for thruster hum, ambient drone, scan pings, chimes, and alerts.

/** Create a zero-dependency WebAudio sound controller with mute support. */
export function createAudio() {
  let ctx = null;
  let master = null;
  let thrustOsc = null;
  let thrustGain = null;
  let droneOsc = null;
  let droneGain = null;
  let muted = false;

  function ensureContext() {
    if (ctx) return true;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;
    try {
      ctx = new AudioCtx();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.32;
      master.connect(ctx.destination);

      // Subtle deep-space harmonic drone
      droneOsc = ctx.createOscillator();
      droneOsc.type = 'sine';
      droneOsc.frequency.value = 54;
      const droneFilter = ctx.createBiquadFilter();
      droneFilter.type = 'lowpass';
      droneFilter.frequency.value = 140;
      droneGain = ctx.createGain();
      droneGain.gain.value = 0.06;
      droneOsc.connect(droneFilter);
      droneFilter.connect(droneGain);
      droneGain.connect(master);
      droneOsc.start();

      // Continuous thruster hum modulated by ship thrust state
      thrustOsc = ctx.createOscillator();
      thrustOsc.type = 'sawtooth';
      thrustOsc.frequency.value = 72;
      const thrustFilter = ctx.createBiquadFilter();
      thrustFilter.type = 'lowpass';
      thrustFilter.frequency.value = 210;
      thrustGain = ctx.createGain();
      thrustGain.gain.value = 0;
      thrustOsc.connect(thrustFilter);
      thrustFilter.connect(thrustGain);
      thrustGain.connect(master);
      thrustOsc.start();
      return true;
    } catch {
      ctx = null;
      return false;
    }
  }

  function tone(freqStart, freqEnd, duration, type = 'sine', volume = 0.18, delay = 0) {
    if (muted || !ctx || !master || ctx.state !== 'running') return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  return {
    unlock() {
      if (!ensureContext()) return;
      if (ctx && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
    },
    isMuted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (master && ctx) {
        master.gain.setTargetAtTime(muted ? 0 : 0.32, ctx.currentTime, 0.03);
      }
      return muted;
    },
    updateThrust(active, speedRatio = 0) {
      if (!ctx || !thrustGain || !thrustOsc || ctx.state !== 'running') return;
      const targetGain = active && !muted ? 0.14 : 0.0;
      thrustGain.gain.setTargetAtTime(targetGain, ctx.currentTime, 0.06);
      thrustOsc.frequency.setTargetAtTime(64 + speedRatio * 34, ctx.currentTime, 0.08);
    },
    playScanPing() {
      tone(520, 1080, 0.34, 'sine', 0.18, 0);
      tone(780, 1420, 0.25, 'triangle', 0.1, 0.12);
    },
    playDiscoveryChime() {
      tone(523.25, 523.25, 0.28, 'sine', 0.18, 0);
      tone(659.25, 659.25, 0.3, 'sine', 0.18, 0.09);
      tone(783.99, 783.99, 0.36, 'triangle', 0.16, 0.18);
      tone(1046.5, 1046.5, 0.52, 'sine', 0.18, 0.28);
    },
    playHarvest() {
      tone(330, 495, 0.22, 'triangle', 0.18, 0);
      tone(495, 660, 0.28, 'sine', 0.16, 0.1);
    },
    playRefuel() {
      tone(220, 440, 0.38, 'triangle', 0.16, 0);
    },
    playAlert() {
      tone(620, 440, 0.22, 'sawtooth', 0.14, 0);
      tone(620, 440, 0.22, 'sawtooth', 0.14, 0.26);
    },
    playImpact() {
      tone(140, 42, 0.24, 'sawtooth', 0.24, 0);
    },
  };
}
