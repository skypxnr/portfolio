/* Tiny synth for UI sounds. All tones are generated, no audio files. */
(function () {
  let ctx = null, master = null;
  const state = { on: true };

  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.18;
    master.connect(ctx.destination);
    return ctx;
  }

  function tone(freq, dur, { type = "square", vol = 0.5, to = null, at = 0 } = {}) {
    if (!state.on || !ensure()) return;
    if (ctx.state === "suspended") ctx.resume();
    const t0 = ctx.currentTime + at;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(master);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }

  const SFX = {
    move()   { tone(740, 0.045, { vol: 0.25 }); },
    select() { tone(880, 0.06, { vol: 0.35 }); tone(1320, 0.09, { vol: 0.3, at: 0.055 }); },
    back()   { tone(560, 0.06, { vol: 0.3, to: 380 }); },
    deny()   { tone(180, 0.12, { vol: 0.3, type: "sawtooth" }); },
    tick()   { tone(1200 + Math.random() * 200, 0.018, { vol: 0.08, type: "triangle" }); },
    page()   { tone(520, 0.05, { vol: 0.2, type: "triangle", to: 780 }); },
    boot() {
      // An original little start-up phrase.
      const n = [523.25, 659.25, 783.99, 1046.5, 987.77, 1318.5];
      const t = [0, 0.09, 0.18, 0.27, 0.42, 0.5];
      n.forEach((f, i) => tone(f, i === n.length - 1 ? 0.6 : 0.14, { vol: 0.32, type: i > 3 ? "triangle" : "square", at: t[i] }));
    },
    power()  { tone(90, 0.25, { vol: 0.25, type: "sine", to: 220 }); }
  };

  window.SND = {
    state,
    unlock() { ensure(); if (ctx && ctx.state === "suspended") ctx.resume(); },
    play(name) { try { SFX[name] && SFX[name](); } catch (e) { /* audio is optional */ } }
  };
})();
