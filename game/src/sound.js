// SALTFLAT SHOWDOWN sound: every noise is synthesized with WebAudio —
// no audio files, no network. The engine hum tracks speed and heat, the
// draft adds a slipstream whoosh, pepper and coolant get their own
// stingers, and the countdown beeps. M toggles mute. Browsers only let
// audio start after a user gesture, so the context is created lazily on
// the first key press and every entry point is safe to call before that.
'use strict';

const Sound = (() => {
  let ctx = null;          // AudioContext, created on first gesture
  let master = null;       // master gain, the mute switch lives here
  let engineOsc = null;    // sawtooth engine voice
  let engineSub = null;    // square sub-oscillator one octave down
  let engineGain = null;
  let windGain = null;     // filtered noise for slipstream / speed wind
  let muted = false;
  let lastBeepSecond = -1; // countdown beep de-duplication

  function ensureContext() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    startEngineVoice();
    startWindVoice();
    return true;
  }

  function startEngineVoice() {
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 55;
    engineSub = ctx.createOscillator();
    engineSub.type = 'square';
    engineSub.frequency.value = 28;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    filter.Q.value = 2.5;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    const subGain = ctx.createGain();
    subGain.gain.value = 0.55;
    engineOsc.connect(filter);
    engineSub.connect(subGain);
    subGain.connect(filter);
    filter.connect(engineGain);
    engineGain.connect(master);
    engineOsc.start();
    engineSub.start();
    Sound._engineFilter = filter;
  }

  function startWindVoice() {
    // Two seconds of white noise, looped through a bandpass: the wind.
    const length = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 700;
    band.Q.value = 0.7;
    windGain = ctx.createGain();
    windGain.gain.value = 0;
    source.connect(band);
    band.connect(windGain);
    windGain.connect(master);
    source.start();
    Sound._windBand = band;
  }

  // One short synthesized note with an exponential decay envelope.
  function tone(freq, dur, type, vol, slideTo, delay) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + (delay || 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(vol || 0.22, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  // A burst of filtered noise: bumps, venting steam, the overheat spin.
  function noiseBurst(dur, freq, vol, type) {
    if (!ctx || muted) return;
    const length = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = type || 'lowpass';
    filter.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.value = vol;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start();
  }

  return {
    // Called on every keydown: first press builds the graph.
    unlock() { ensureContext(); },

    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    isMuted() { return muted; },

    // Continuous voices, driven once per frame from the game state.
    // speedPct 0..1.28, heat 0..100, drafting/boosting raise the wind.
    drive(speedPct, heat, drafting, boosting, spinning) {
      if (!ctx) return;
      const now = ctx.currentTime;
      const rpm = 52 + speedPct * 210 + (boosting ? 46 : 0);
      const wobble = spinning ? Math.sin(now * 31) * 38 : 0;
      engineOsc.frequency.setTargetAtTime(rpm + wobble, now, 0.05);
      engineSub.frequency.setTargetAtTime((rpm + wobble) / 2, now, 0.05);
      // A hot engine sounds strained: filter opens up with heat.
      Sound._engineFilter.frequency.setTargetAtTime(650 + heat * 14, now, 0.1);
      const engineVol = muted ? 0 : 0.028 + speedPct * 0.075;
      engineGain.gain.setTargetAtTime(engineVol, now, 0.08);
      const windVol = muted ? 0
        : speedPct * speedPct * 0.05 + (drafting ? 0.075 : 0);
      windGain.gain.setTargetAtTime(windVol, now, 0.12);
      Sound._windBand.frequency.setTargetAtTime(
        drafting ? 1150 : 620 + speedPct * 260, now, 0.15);
    },

    silence() {
      if (!ctx) return;
      const now = ctx.currentTime;
      engineGain.gain.setTargetAtTime(0, now, 0.05);
      windGain.gain.setTargetAtTime(0, now, 0.05);
    },

    countdownBeep(secondsLeft) {
      const whole = Math.ceil(secondsLeft);
      if (whole === lastBeepSecond || whole < 1 || whole > 3) return;
      lastBeepSecond = whole;
      tone(440, 0.16, 'square', 0.16);
    },
    go() {
      lastBeepSecond = -1;
      tone(880, 0.42, 'square', 0.2);
      tone(1320, 0.42, 'sine', 0.1, null, 0.02);
    },
    pickup(kind) {
      if (kind === 'pepper') {
        tone(660, 0.1, 'triangle', 0.22);
        tone(990, 0.14, 'triangle', 0.22, null, 0.08);
      } else {
        tone(1180, 0.12, 'sine', 0.2);
        tone(790, 0.18, 'sine', 0.2, null, 0.09);
      }
    },
    pepperBoost() {
      tone(220, 0.5, 'sawtooth', 0.16, 880);
      noiseBurst(0.45, 2400, 0.1, 'highpass');
    },
    coolantVent() {
      noiseBurst(0.7, 3200, 0.16, 'bandpass');
      tone(1500, 0.5, 'sine', 0.07, 620);
    },
    bump() {
      noiseBurst(0.18, 300, 0.3);
      tone(82, 0.22, 'sine', 0.3, 48);
    },
    overheatSpin() {
      tone(720, 0.9, 'sawtooth', 0.16, 130);
      noiseBurst(0.8, 900, 0.14);
    },
    heatWarning() {
      // Two short chirps when the gauge first crosses into the red.
      tone(1560, 0.09, 'square', 0.1);
      tone(1560, 0.09, 'square', 0.1, null, 0.14);
    },
    lapBell(finalLap) {
      tone(finalLap ? 1046 : 784, 0.3, 'triangle', 0.2);
      if (finalLap) tone(1568, 0.4, 'triangle', 0.18, null, 0.16);
    },
    pauseBlip(resuming) {
      tone(resuming ? 660 : 440, 0.12, 'triangle', 0.16,
        resuming ? 880 : 330);
    },
    finishFanfare(won) {
      const notes = won ? [523, 659, 784, 1046] : [392, 440, 523];
      notes.forEach((freq, i) => {
        tone(freq, 0.34, 'triangle', 0.22, null, i * 0.16);
        tone(freq / 2, 0.34, 'sine', 0.12, null, i * 0.16);
      });
    },
  };
})();
