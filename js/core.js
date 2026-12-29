// Core: shared state, random numbers, saves, sound, input and the main loop.
'use strict';
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const $ = s => document.querySelector(s);
const NAME = document.documentElement.dataset.game;

// Everything the game knows lives on G, so a test can read it and drive it.
// mode is title, play, talk, pause or end. rooms holds one build function per room.
const G = window.G = { mode: 'title', ready: false, manual: false, rooms: {}, room: '', time: 0, rescues: 0, p: { x: 0, y: 0, z: 0 } };

// ---------- random numbers that repeat for the same seed ----------
G.rng = seed => { let a = seed | 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

// ---------- saves ----------
const store = { get(k) { try { return JSON.parse(localStorage.getItem(NAME + k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(NAME + k, JSON.stringify(v)); } catch { } } };
const fresh = () => ({ v: 1, diff: 1, saved: [], held: 0, room: '', lot: 4, money: 150, own: ['iron', 'open', 'x8', 'wood', 'stock', 'five'], fit: { barrel: 'iron', muzzle: 'open', scope: 'x8', stock: 'wood', bolt: 'stock', mag: 'five' }, paint: 0, ammo: { ap: 4, burst: 4, quiet: 0 }, wear: [], jobs: {}, freed: [], down: {}, birds: [], jams: [], calls: 0, debts: [], gear: { decoy: 2, wire: 1, hook: 1 }, look: { skin: 1, hair: 0, hat: 0, top: 0, legs: 0 }, stats: { kills: 0, heads: 0, far: 0, glass: 0, helis: 0 }, tips: [], flags: {} });
// Three saves. The first keeps the old name, so saves from earlier versions still load.
G.slot = store.get('-slot') || 0; const slotKey = n => '-save' + (n || '');
G.load = (n = G.slot) => { const s = store.get(slotKey(n)); return s && s.v === 1 ? { ...fresh(), ...s } : null; };   // missing fields get defaults, so old saves keep working
G.keep = () => store.set(slotKey(G.slot), G.save);
G.save = G.load() || fresh();
G.set = { sfx: .7, music: .5, voice: .9, look: 1, mute: false, cam: true, subs: true, keys: {}, ...store.get('-settings') };
G.keepSettings = () => { store.set('-settings', G.set); S.level(); };

// ---------- timers that die with the room ----------
let timers = [];
G.after = (sec, fn) => timers.push({ t: sec, fn });
G.clearTimers = () => { timers = []; };

// ---------- sound ----------
const S = G.snd = {
  init() { if (this.ctx || !(window.AudioContext || window.webkitAudioContext)) return this.ctx?.resume(); this.ctx = new (window.AudioContext || window.webkitAudioContext)(); for (const k of ['sfx', 'music', 'voice']) { this[k] = this.ctx.createGain(); this[k].connect(this.ctx.destination); } this.level(); G.voice.load(); this.loadGuns(); },
  level() { if (this.ctx) for (const k of ['sfx', 'music', 'voice']) this[k].gain.value = G.set.mute ? 0 : G.set[k]; },
  tone(f, len = .12, type = 'triangle', to = f, vol = .25, bus = 'sfx') { if (!this.ctx || G.manual) return; const o = this.ctx.createOscillator(), g = this.ctx.createGain(), t = this.ctx.currentTime; o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(g).connect(this[bus]); o.start(t); o.stop(t + len); },
  // Noise bursts make shots, glass, rain and thunder. where: a place in the world, quieter with distance.
  buf() { if (!this._b) { const n = this.ctx.sampleRate * 2, b = this._b = this.ctx.createBuffer(1, n, this.ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; } return this._b; },
  hiss(len, f0, f1, vol = .4, type = 'lowpass', where, delay = 0, q = .7) { if (!this.ctx || G.manual) return; const c = this.ctx, t = c.currentTime + delay, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.buf(); s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len); if (where) { const d = Math.hypot(where.x - G.p.x, where.y - G.p.y, where.z - G.p.z); vol *= 1 / (1 + d / 18); } g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + len); s.connect(f).connect(g); let out = g; if (where && c.createStereoPanner) { const p = c.createStereoPanner(), a = Math.atan2(where.x - G.p.x, -(where.z - G.p.z)) + G.yaw; p.pan.value = clamp(Math.sin(a) * .8, -1, 1); g.connect(p); out = p; } out.connect(this.sfx); s.start(t, Math.random()); s.stop(t + len); },
  // Real recordings from The Free Firearm Sound Library (public domain). If they haven't loaded, the made-up ones play.
  loadGuns() { if (this.guns) return; this.guns = {}; for (const n of ['rifle1', 'rifle2', 'shotgun1', 'shotgun2', 'smg1', 'smg2', 'smg3', 'pistol1', 'guard1', 'guard2', 'zing1', 'zing2']) fetch(`sfx/${n}.mp3`).then(r => r.arrayBuffer()).then(b => this.ctx.decodeAudioData(b)).then(b => { const d = b.getChannelData(0); let i = 0; while (i < d.length && Math.abs(d[i]) < .03) i++; this.guns[n] = { b, at: Math.max(0, i / b.sampleRate - .002) }; }).catch(() => { }); },
  gun(kind, vol = .8, where, low) { const l = Object.keys(this.guns || {}).filter(k => k.startsWith(kind)); if (!this.ctx || G.manual) return true; if (!l.length) return false; const c = this.ctx, q = this.guns[l[Math.floor(Math.random() * l.length)]], s = c.createBufferSource(), g = c.createGain(); s.buffer = q.b; s.playbackRate.value = .96 + Math.random() * .08; let n = s; if (where) { const d = Math.hypot(where.x - G.p.x, where.y - G.p.y, where.z - G.p.z); vol /= 1 + d / 30; low = Math.min(low || 2e4, 16000 / (1 + d / 45)); } if (low) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = low; n.connect(f); n = f; } if (where && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = clamp(Math.sin(Math.atan2(where.x - G.p.x, -(where.z - G.p.z)) + G.yaw) * .8, -1, 1); n.connect(p); n = p; } g.gain.value = vol; n.connect(g).connect(this.sfx); s.start(c.currentTime, q.at); return true; },
  side(k) { if (k === 'pistol') { if (this.gun('pistol', .5, null, 1500)) return; this.fake(true); } else if (!this.gun(k, .85)) this.fake(false); },
  shot(quiet) { if (quiet) { if (!this.gun('pistol', .55, null, 1100)) this.fake(true); } else if (!this.gun('rifle', 1.1)) this.fake(false); },
  fake(quiet) { if (quiet) { this.hiss(.14, 2600, 300, .5); this.tone(160, .07, 'square', 60, .12); } else { this.hiss(.09, 9000, 1500, .9); this.hiss(1.1, 1500, 90, .7); this.hiss(1.8, 500, 60, .3, 'lowpass', null, .22); this.tone(95, .22, 'sine', 32, .6); } },
  bolt() { this.hiss(.05, 5000, 2500, .22, 'bandpass'); this.hiss(.06, 3500, 1800, .25, 'bandpass', null, .2); }, click() { this.hiss(.03, 4000, 3000, .2, 'bandpass'); },
  glass(w) { this.hiss(.35, 8500, 3800, .8, 'highpass', w); for (let i = 0; i < 5; i++) this.hiss(.12, 5200 + i * 700, 6500, .5, 'bandpass', w, .08 + i * .07 + Math.random() * .05, 14); }, crack(w) { this.hiss(.12, 6000, 3000, .6, 'highpass', w); },
  crunch() { this.hiss(.07, 6500, 4000, .22, 'bandpass', null, 0, 5); this.hiss(.05, 7500, 5000, .16, 'bandpass', null, .04, 8); }, thud(w) { this.hiss(.16, 380, 80, .7, 'lowpass', w); }, enemy(w) { if (!this.gun('guard', 1, w)) this.hiss(.2, 3800, 300, .9, 'lowpass', w); }, zing() { if (!this.gun('zing', .7)) this.hiss(.12, 7000, 1800, .35, 'bandpass', null, 0, 6); },
  thunder() { this.hiss(4.2, 260, 40, 1.1); this.hiss(1.4, 700, 90, .5, 'lowpass', null, .1); }, boom(w) { this.hiss(2.4, 1200, 45, 1.6, 'lowpass', w); }, whirr() { this.hiss(.8, 900, 2600, .16, 'bandpass', null, 0, 4); },
  jump() { this.hiss(.08, 700, 300, .16); }, land() { this.hiss(.1, 500, 120, .35); }, hurt() { this.tone(130, .18, 'sawtooth', 70, .2); },
  good() { [392, 523, 659].forEach((f, i) => setTimeout(() => this.tone(f, .22, 'triangle', f, .16), i * 90)); }, bad() { this.tone(180, .3, 'sawtooth', 90, .12); }, blip() { this.tone(620, .03, 'square', 600, .03); },
  // Rain and rotors. Music is in js/music.js.
  beds() { if (!this.ctx || G.manual) return; const c = this.ctx, t = c.currentTime; if (!this.bed) { const loop = (type, f, bus) => { const s = c.createBufferSource(), q = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.buf(); s.loop = true; q.type = type; q.frequency.value = f; g.gain.value = 0; s.connect(q).connect(g).connect(this[bus]); s.start(); return g; }; const rot = c.createOscillator(), rg = c.createGain(); rot.type = 'square'; rot.frequency.value = 13; rg.gain.value = 1; this.bed = { rain: loop('bandpass', 1900, 'sfx'), heli: loop('lowpass', 260, 'sfx') }; const chop = c.createGain(); chop.gain.value = .5; rot.connect(rg).connect(this.bed.heli.gain); rg.gain.value = 0; this.bed.chop = rg; rot.start(); }
    const b = this.bed, near = Math.min(...G.helis.map(h => h.dead ? 999 : Math.hypot(h.x - G.p.x, h.y - G.p.y, h.z - G.p.z)), 999), k = clamp(1.3 - near / 90, 0, 1); b.rain.gain.setTargetAtTime(.06, t, .5); b.heli.gain.setTargetAtTime(k * .5, t, .2); b.chop.gain.setTargetAtTime(k * .4, t, .2); },
};

// ---------- input: k is held down, hit is pressed this frame ----------
const I = window.I = { wait: null, k: {}, hit: {}, stick: { x: 0, y: 0 }, look: { x: 0, y: 0 }, pointer: null, touch: false, pad: false };
I.BASE = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', ShiftLeft: 'run', ShiftRight: 'run', KeyE: 'use', Enter: 'use', Space: 'jump', KeyC: 'crouch', KeyF: 'line', KeyR: 'reload', KeyQ: 'swap', KeyX: 'ammo', Tab: 'kit', Escape: 'menu', KeyV: 'punch', KeyG: 'gadget', KeyZ: 'pick', KeyB: 'view', KeyT: 'track', KeyN: 'mute' };
// Keys can be changed. G.set.keys holds only the changes.
I.ACTS = { up: 'Forward', down: 'Back', left: 'Left', right: 'Right', run: 'Run, hold breath', jump: 'Jump, climb', crouch: 'Crouch', use: 'Use, talk', line: 'Throw a line', reload: 'Reload', swap: 'Rifle or side gun', ammo: 'Change rounds', punch: 'Punch', gadget: 'Use gadget', pick: 'Change gadget', view: 'Third person', track: 'Next record', kit: 'Map and kit', mute: 'Mute' };
I.code = a => G.set.keys[a] || Object.keys(I.BASE).find(c => I.BASE[c] === a);
I.remap = () => { I.MAP = {}; for (const c in I.BASE) if (!G.set.keys[I.BASE[c]] || c.startsWith('Arrow')) I.MAP[c] = I.BASE[c]; for (const a in G.set.keys) I.MAP[G.set.keys[a]] = a; };
I.bind = (a, c) => { if (c === 'Escape') return; const old = I.code(a), other = Object.keys(I.ACTS).find(b => b !== a && I.code(b) === c); G.set.keys[a] = c; if (other) G.set.keys[other] = old; I.remap(); G.keepSettings(); };
const K = a => (I.code(a) || '').replace(/^Key|^Digit|Left$|Right$/g, '').replace(/^Arrow(.+)/, '$1 arrow') || I.code(a); I.remap();
addEventListener('keydown', e => { if (I.wait) { e.preventDefault(); const a = I.wait; I.wait = null; I.bind(a, e.code); UI.keyPage(); return; } const a = I.MAP[e.code]; if (!a || e.target.matches?.('button, input') && (e.code === 'Enter' || e.code === 'Space' || e.code.startsWith('Arrow'))) return; e.preventDefault(); if (!e.repeat) I.hit[a] = true; I.k[a] = true; S.init(); });
addEventListener('keyup', e => { const a = I.MAP[e.code]; if (a) I.k[a] = false; });
addEventListener('blur', () => { I.k = {}; });
const view = $('#view'), fingers = {};
view.addEventListener('pointerdown', e => {
  S.init(); view.setPointerCapture?.(e.pointerId); if (e.pointerType === 'touch') { I.touch = true; document.body.classList.add('touch'); }
  fingers[e.pointerId] = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, move: G.lockMouse && e.pointerType === 'touch' && e.clientX < innerWidth * .45 }; I.pointer = { x: e.clientX, y: e.clientY };
  if (G.mode === 'talk') { I.hit.use = true; return; }
  if (e.pointerType === 'mouse' && G.mode === 'play' && (document.pointerLockElement === view || G.noLock)) { if (e.button === 0) { I.hit.fire = true; I.k.fire = true; } if (e.button === 2) I.k.scope = true; }
  if (e.pointerType === 'mouse' && G.lockMouse && G.mode === 'play') I.lock();
});
// If the browser refuses to capture the mouse, dragging looks around and the buttons still work.
I.lock = () => { if (I.touch || G.noLock || document.pointerLockElement === view) return; try { view.requestPointerLock()?.catch?.(() => { G.noLock = true; }); } catch { G.noLock = true; } };
view.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('mousedown', e => { if (document.pointerLockElement !== view) return; if (e.button === 0 && !I.k.fire) { I.hit.fire = true; I.k.fire = true; } if (e.button === 2) I.k.scope = true; });
addEventListener('mouseup', e => { if (e.button === 0) I.k.fire = false; if (e.button === 2) I.k.scope = false; });
addEventListener('wheel', e => { if (G.mode === 'play') I.zoom = (I.zoom || 0) - Math.sign(e.deltaY); }, { passive: true });
addEventListener('pointermove', e => {
  const f = fingers[e.pointerId]; if (f || e.pointerType === 'mouse') I.pointer = { x: e.clientX, y: e.clientY };
  if (document.pointerLockElement === view) { I.look.x += e.movementX; I.look.y += e.movementY; return; } if (!f) return;
  if (f.move) { I.stick.x = clamp((e.clientX - f.x0) / 50, -1, 1); I.stick.y = clamp((e.clientY - f.y0) / 50, -1, 1); } else { I.look.x += e.clientX - f.x; I.look.y += e.clientY - f.y; }
  f.x = e.clientX; f.y = e.clientY;
});
const lift = e => { if (fingers[e.pointerId]?.move) I.stick.x = I.stick.y = 0; delete fingers[e.pointerId]; };
addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && G.mode === 'play' && G.lockMouse) UI.pause(); });
document.querySelectorAll('[data-hit]').forEach(b => b.addEventListener('pointerdown', e => { e.preventDefault(); I.hit[b.dataset.hit] = true; if (b.dataset.hit === 'scope') I.k.scope = !I.k.scope; }));
let padWas = {};
I.axes = () => { // movement as x and y from -1 to 1
  let x = (I.k.right ? 1 : 0) - (I.k.left ? 1 : 0) + I.stick.x, y = (I.k.down ? 1 : 0) - (I.k.up ? 1 : 0) + I.stick.y;
  const p = !G.manual && [...(navigator.getGamepads?.() || [])].find(Boolean), dead = v => Math.abs(v) < .18 ? 0 : v;
  if (p) { x += dead(p.axes[0]); y += dead(p.axes[1]); }
  const l = Math.hypot(x, y); return l > 1 ? { x: x / l, y: y / l } : { x, y };
};
I.poll = dt => { const p = !G.manual && [...(navigator.getGamepads?.() || [])].find(Boolean); if (!p) return; const dead = v => Math.abs(v) < .18 ? 0 : v; I.look.x += dead(p.axes[2] || 0) * 700 * dt; I.look.y += dead(p.axes[3] || 0) * 500 * dt; const lt = p.buttons[6]?.pressed; if (lt !== padWas.lt) { I.k.scope = lt; padWas.lt = lt; } for (const [i, a] of [[0, 'jump'], [1, 'crouch'], [2, 'use'], [3, 'swap'], [4, 'line'], [5, 'ammo'], [7, 'fire'], [8, 'kit'], [9, 'menu'], [10, 'run'], [11, 'punch'], [12, 'gadget'], [13, 'view'], [14, 'pick'], [15, 'reload']]) { const on = p.buttons[i]?.pressed; if (on && !padWas[i]) { I.hit[a] = true; I.pad = true; } padWas[i] = on; } };

// ---------- rooms and the loop ----------
// Each game file supplies G.clearRoom(), G.tick(dt), G.draw() and G.inside(pos).
G.go = name => { G.clearTimers(); UI.hush(); UI.prompt(''); G.clearRoom(); G.room = name; G.save.room = name; G.rooms[name](); G.safe = { ...pos(G.p) }; G.keep(); };
G.begin = (room = Object.keys(G.rooms)[0]) => { G.time = 0; G.mode = 'play'; UI.close(); G.go(room); };
const pos = p => ({ x: p.x, y: p.y, z: p.z || 0 });
G.step = dt => {
  I.poll(dt); if (I.hit.track) G.music.skip(); if (I.hit.mute) { G.set.mute = !G.set.mute; G.keepSettings(); }
  if (G.mode === 'talk') { if (I.hit.use || I.hit.jump) UI.next(); }
  else if (G.mode === 'play') {
    if (I.hit.menu) UI.pause();
    else if (I.hit.kit) UI.kit();
    else {
      G.time += dt; const now = timers.filter(t => (t.t -= dt) <= 0); timers = timers.filter(t => t.t > 0); now.forEach(t => t.fn()); if (G.mode === 'play') G.tick(dt);
      // Safety net. If this ever counts above zero in a test, there is a hole in the room.
      if (G.inside(G.p)) { if (G.p.ground && !G.p.zip) G.safe = pos(G.p); } else { G.rescues++; Object.assign(G.p, G.safe, { vy: 0 }); }
    }
  } else if (G.mode === 'pause' && (I.hit.menu || I.hit.kit)) UI.resume();
  I.hit = {}; I.look.x = I.look.y = 0;
};
let last = 0;
const loop = t => { requestAnimationFrame(loop); if (G.manual) return; const dt = clamp((t - last) / 1000, 0, .05); last = t; G.step(dt); G.draw(dt); };
G.boot = () => { UI.title(); G.ready = true; requestAnimationFrame(loop); };
