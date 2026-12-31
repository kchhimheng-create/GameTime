"use strict";
/* Sound effects, made here from tones and noise so there are no files to load.
   sound(name, wait) plays one, wait seconds from now. Browsers only allow sound after the first tap or key press. */
const sound = (() => {
  let ctx = null, out = null, hiss = null, on = true;
  try { on = localStorage.getItem("ttm-sound") !== "off"; } catch {}
  const wake = () => {
    const Audio = window.AudioContext || window.webkitAudioContext; if (!on || !Audio) return;
    if (!ctx) {
      ctx = new Audio(); out = ctx.createGain(); out.gain.value = 1; out.connect(ctx.destination);
      hiss = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate);
      const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state !== "running") ctx.resume().catch(() => {});
  };
  for (const e of ["pointerup", "click", "keydown"]) addEventListener(e, wake, true);

  const fade = (t, loud, length) => { const g = ctx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(loud, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + length); g.connect(out); return g; };
  const note = (t, pitch, length, loud = .3, type = "triangle", to = pitch) => {
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(pitch, t); o.frequency.exponentialRampToValueAtTime(to, t + length);
    o.connect(fade(t, loud, length)); o.start(t); o.stop(t + length + .02);
  };
  const swish = (t, pitch, length, loud = .5, to = pitch) => { // a card moving through the air
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(); s.buffer = hiss; f.type = "bandpass"; f.Q.value = .9;
    f.frequency.setValueAtTime(pitch, t); f.frequency.exponentialRampToValueAtTime(to, t + length);
    s.connect(f).connect(fade(t, loud, length)); s.start(t, Math.random() * .2, length + .02);
  };
  const slap = (t, loud = .5) => { swish(t, 1500, .05, loud); note(t, 170, .09, loud, "sine", 70); }; // a card landing on the table
  const tune = (t, pitches, gap, length, loud, type) => pitches.forEach((p, i) => note(t + i * gap, p, length, loud, type));

  const SOUNDS = {
    join: t => tune(t, [523, 784], .09, .18, .22),
    deal: t => { for (let i = 0; i < 8; i++) swish(t + i * .085, 2600, .06, .4, 1400); },
    draw: t => swish(t, 1200, .16, .5, 3600),
    drop: t => { swish(t, 2800, .07, .3, 1400); slap(t + .06); },
    pair: t => { slap(t); slap(t + .09); note(t + .12, 659, .2, .2); },
    match: t => { slap(t); slap(t + .08); tune(t + .1, [659, 880, 1319], .07, .22, .24); },
    flip: t => { swish(t, 1800, .1, .5, 3800); slap(t + .1, .3); },
    shuffle: t => { for (let i = 0; i < 14; i++) swish(t + i * .035, 2000 + i * 90, .035, .35); },
    turn: t => tune(t, [784, 1047], .11, .24, .2, "sine"),
    win: t => { tune(t, [523, 659, 784, 1047], .12, .3, .28); tune(t + .5, [784, 1047, 1319], 0, .7, .16); },
    lose: t => tune(t, [440, 392, 330], .17, .32, .2),
    tie: t => tune(t, [523, 523], .18, .24, .2)
  };
  const play = (name, wait = 0) => { if (on && ctx && ctx.state === "running") SOUNDS[name](ctx.currentTime + .01 + wait); };
  play.names = Object.keys(SOUNDS);
  play.isOn = () => on;
  play.toggle = () => { on = !on; try { localStorage.setItem("ttm-sound", on ? "on" : "off"); } catch {} if (on) { wake(); play("turn"); } else if (ctx) ctx.suspend(); };
  return play;
})();
