// Music: techno made in code. Layers come in as people notice you and hunt you. T changes the record.
'use strict';
// Patterns are sixteen steps. bass and acid are semitones above root, '.' rests. Letters are 10 and up (a = 10, c = 12).
const TRACKS = [
  { name: 'Wet Street', bpm: 126, root: 41, bass: ['..0..0..0..0..3.', '..0..0..0..0..a.'], acid: ['0..0c..3.0.7..a.', '0..0c..3.c.f..7.'], chord: [0, 3, 7, 10], stab: '...x..x.....x...', clap: '....x.......x...' },
  { name: 'Lift Shaft', bpm: 132, root: 38, bass: ['0.000.000.000.00', '0.000.000.003.50'], acid: ['0.c.0.3.c.0.6.3.', '0.c.0.3.f.c.6.5.'], chord: [0, 3, 6, 12], stab: '..x.....x..x....', clap: '....x.......x..x' },
  { name: 'Ninth Floor', bpm: 122, root: 43, bass: ['0..0..0...0..7..', '0..0..0...0..5..'], acid: ['7.a.c..a7..3.5..', '7.a.c..fc..a.7..'], chord: [0, 3, 7, 14], stab: 'x.....x...x.....', clap: '....x.......x...' },
  // Nell's records, once the jammers are down
  { name: 'Eleven Times', bpm: 136, root: 40, bass: ['..00..00..00..03', '..00..00..00..a7'], acid: ['0c0.3c0.7c0.ac7.', '0c0.3c0.fc0.ca7.'], chord: [0, 7, 10, 15], stab: 'x..x..x..x..x.x.', clap: '....x..x....x...', nell: true },
  { name: 'Pirate Radio', bpm: 128, root: 45, bass: ['0...0..0..0.0...', '3...3..3..5.5...'], acid: ['c.7.3.7.c.f.a.7.', 'f.a.7.a.h.f.c.a.'], chord: [0, 4, 7, 11], stab: '..x...x...x...x.', clap: '....x.......x...', nell: true },
];
const hz = n => 440 * 2 ** ((n - 69) / 12), semi = c => c === '.' ? null : parseInt(c, 36);
// Builds the instruments on any audio context, so the test can record it.
const makeBand = (c, out) => {
  const nb = c.createBuffer(1, c.sampleRate, c.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; comp.attack.value = .004; comp.release.value = .12;
  const tone = c.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 18000; tone.Q.value = .5; tone.connect(comp).connect(out);
  const duck = c.createGain(); duck.connect(tone);                                                       // everything but the drums dips on each kick
  const echo = c.createDelay(1), fb = c.createGain(), wet = c.createGain(), ef = c.createBiquadFilter(); fb.gain.value = .46; wet.gain.value = .4; ef.type = 'bandpass'; ef.frequency.value = 1500; ef.Q.value = .5; echo.connect(ef).connect(fb).connect(echo); ef.connect(wet).connect(duck);
  const env = (t, v, len, to) => { const g = c.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + .003); g.gain.exponentialRampToValueAtTime(.0005, t + len); g.connect(to); return g; };
  const noise = (t, v, len, type, f, q = 1) => { const s = c.createBufferSource(), b = c.createBiquadFilter(); s.buffer = nb; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; s.connect(b).connect(env(t, v, len, tone)); s.start(t, Math.random() * .8); s.stop(t + len); };
  const osc = (t, type, f, len, to, det = 0) => { const o = c.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = det; o.connect(to); o.start(t); o.stop(t + len + .02); return o; };
  return { tone, echo,
    // level 0 is quiet roofs, 1 is being noticed, 2 is being hunted
    step(tr, n, t, level) {
      const s = n % 16, bar = n >> 4, L = 15 / tr.bpm, even = bar % 2, fill = bar % 8 === 7; echo.delayTime.setValueAtTime(L * 3, t); if (s % 2) t += L * .08;
      if (s % 4 === 0 && !(fill && s === 12 && level < 2)) { const g = env(t, [.55, .8, .95][level], .3, tone), o = osc(t, 'sine', 150, .3, g); o.frequency.setValueAtTime(165, t); o.frequency.exponentialRampToValueAtTime(46, t + .075); noise(t, .16, .012, 'highpass', 3000); duck.gain.cancelScheduledValues(t); duck.gain.setValueAtTime(.28, t); duck.gain.linearRampToValueAtTime(1, t + L * 2.6); }
      if (s % 4 === 2) noise(t, level ? .24 : .12, level > 1 ? .16 : .07, 'highpass', 8200); if (level && s % 4 !== 2) noise(t, s % 2 ? .055 : .085, .035, 'highpass', 9500);
      if (tr.clap[s] === 'x' && (level || bar % 8 > 3)) for (const d of [0, .011, .024]) noise(t + d, .26, d ? .13 : .02, 'bandpass', 1700, 1.1);
      if (level > 1 && s % 8 === 7) noise(t, .14, .05, 'bandpass', 4200, 3); if (fill && s > 11) noise(t, .1 + (s - 11) * .05, .06, 'bandpass', 1100 + s * 90, 2);
      const b = semi(tr.bass[even][s]); if (b !== null) { const f = c.createBiquadFilter(), len = L * 1.5; f.type = 'lowpass'; f.Q.value = 7; f.frequency.setValueAtTime([420, 620, 900][level], t); f.frequency.exponentialRampToValueAtTime(110, t + len); f.connect(env(t, [.28, .36, .42][level], len, duck)); osc(t, 'sawtooth', hz(tr.root + b), len, f); osc(t, 'square', hz(tr.root + b - 12), len, f); }
      const a = semi(tr.acid[even][s]); if (a !== null && (level || bar % 16 > 7)) { const f = c.createBiquadFilter(), len = L * (s % 4 ? .9 : 1.7), sweep = .5 + .5 * Math.sin(n / 90), top = (level ? 700 : 380) + sweep * [500, 1300, 3000][level]; f.type = 'lowpass'; f.Q.value = 15; f.frequency.setValueAtTime(top, t); f.frequency.exponentialRampToValueAtTime(190, t + len); const g = env(t, [.075, .12, .17][level], len, duck); g.connect(echo); f.connect(g); osc(t, 'sawtooth', hz(tr.root + 12 + a), len, f); }
      if (tr.stab[s] === 'x' && (level > 1 || bar % 8 > 1)) { const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.1; f.frequency.setValueAtTime(level > 1 ? 2100 : 1100, t); f.frequency.exponentialRampToValueAtTime(420, t + .22); const g = env(t, level > 1 ? .2 : .14, .24, duck); g.connect(echo); f.connect(g); for (const k of tr.chord) for (const d of [-7, 7]) osc(t, 'sawtooth', hz(tr.root + 24 + k), .24, f, d); }
      if (s === 0 && bar % 2 === 0) { const len = L * 32, g = c.createGain(), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 520; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.05, t + len * .4); g.gain.linearRampToValueAtTime(.0001, t + len); f.connect(g).connect(duck); for (const k of tr.chord) osc(t, 'sawtooth', hz(tr.root + 12 + k), len, f, k); }
      if (level > 1 && s === 0 && bar % 8 === 0) noise(t, .2, 1.6, 'highpass', 5200);
    } };
};
const M = G.music = { n: 0, i: 0, level: 0,
  list: () => TRACKS.filter(t => !t.nell || G.save.jobs.jam === 2),
  skip(to) { const l = this.list(); this.i = (to ?? this.i + 1) % l.length; this.n = 0; if (this.band) this.next = S.ctx.currentTime + .06; UI.note('Now playing: ' + l[this.i].name); },
  run() {
    if (!S.ctx || G.manual || S.ctx.state !== 'running') return; const t = S.ctx.currentTime; if (!this.band) { this.band = makeBand(S.ctx, S.music); this.next = t + .05; }
    if (this.next < t - .3) this.next = t + .05;                                                        // the tab was asleep
    const l = this.list(), tr = l[this.i % l.length]; while (this.next < t + .3) { if (this.n % 16 === 0) { this.level = G.mode === 'title' ? 1 : G.heat ? 2 : G.watch > .3 || G.time < (this.calmAt || 0) ? 1 : 0; if (this.n >= 16 * 96 && !G.heat) { this.skip(); break; } } if (G.heat) { this.level = 2; this.calmAt = G.time + 12; } this.band.step(tr, this.n++, this.next, this.level); this.next += 15 / tr.bpm; }
    // Holding the sight muffles it. Following a bullet nearly shuts it out.
    this.band.tone.frequency.setTargetAtTime(G.follow ? 160 : G.mode === 'pause' || G.mode === 'talk' ? 700 : G.scoped > .8 ? (I.k.run ? 380 : 1500) : 18000, t, .12);
  } };
setInterval(() => M.run(), 40);
