// The rifle: parts, ammunition, aiming, and bullets that take time to arrive.
'use strict';
// Every part changes how the rifle behaves. price 0 means you start with it or earn it.
const PARTS = {
  barrel: { iron: ['Factory barrel', 0, 'The one it came with.'], long: ['Long barrel', 450, 'Faster bullet, so less drop. Hits harder.', { speed: 85, dmg: 25 }], carbon: ['Carbon barrel', 380, 'Light. Less sway, quicker to raise.', { sway: .7, raise: 1.5 }] },
  muzzle: { open: ['Bare muzzle', 0, 'Heard for blocks.'], brake: ['Muzzle brake', 220, 'Hardly kicks. Louder.', { kick: .3, noise: 1.25 }], can: ['Suppressor', 520, 'Heard only close by.', { noise: .32 }] },
  scope: { x8: ['8x sight', 0, 'Reads range, wind and hold.', { zoom: 8 }], x14: ['14x sight', 480, 'Zooms from 3x to 14x.', { zoom: 14 }], heat: ["The Tenant's sight", 0, 'Shows body heat. Taken from the man who missed you.', { zoom: 11, heat: 1 }] },
  stock: { wood: ['Wooden stock', 0, 'Old, and yours.'], fold: ['Folding stock', 260, 'Raises fast, and you move faster.', { raise: 2, move: 1.12 }], brace: ['Braced stock', 420, 'Very little sway.', { sway: .4 }] },
  bolt: { stock: ['Factory bolt', 0, '1.3 seconds between shots.'], slick: ['Polished bolt', 340, 'Nearly twice as fast.', { cycle: .72 }], semi: ['Self-loader', 900, 'No bolt to work. A little weaker.', { cycle: .34, dmg: -20 }] },
  mag: { five: ['Five rounds', 0, ''], ten: ['Ten rounds', 300, 'Slower to change.', { mag: 10, reload: 1.35 }] },
};
const PART_NAMES = { barrel: 'Barrel', muzzle: 'Muzzle', scope: 'Sight', stock: 'Stock', bolt: 'Bolt', mag: 'Magazine' };
const AMMO = { ball: ['Plain', 0, 'Never runs out.'], ap: ['Piercing', 18, 'Goes through helmets, one wall and helicopter plate.'], burst: ['Shatter', 14, 'Breaks every pane near where it lands.'], quiet: ['Quiet', 12, 'Slow, and almost silent.'] };
const WEAR = { boots: ['Your boots', 0, "Glass doesn't cut you."], coat: ['Black raincoat', 280, 'Takes longer to be noticed.'], gloves: ['Rope gloves', 240, 'Lines are faster and reach further.'], vest: ['Vest', 360, '40 more health.'] };
const PAINTS = [['Gunmetal', '#39444d'], ['Taxi', '#d9a21b'], ['Marchetti pink', '#d8407f'], ['Sea glass', '#4fa99a'], ['Bone', '#cfc6b2'], ['Brick', '#8e3b2c']];
G.gun = {}; G.ammo = 'ball';
G.fit = () => { const g = { speed: 235, dmg: 85, sway: 1, raise: 1, noise: 1, kick: 1, cycle: 1.3, mag: 5, reload: 1, move: 1, zoom: 8, heat: 0 }; for (const k in PARTS) { const e = PARTS[k][G.save.fit[k]]?.[3] || {}; for (const q in e) g[q] = ['speed', 'dmg'].includes(q) ? g[q] + e[q] : ['sway', 'raise', 'noise', 'move', 'reload'].includes(q) ? g[q] * e[q] : e[q]; } G.gun = g; G.rounds = Math.min(G.rounds ?? g.mag, g.mag); buildGun(); };

// ---------- the rifle in your hands ----------
const hand = new T.Group(); cam.add(hand); scene.add(cam); let gunModel = null, pistolModel = null;
const buildGun = () => {
  const f = G.save.fit, c = PAINTS[G.save.paint][1], dk = '#1a2127', L = { iron: .62, long: .86, carbon: .6 }[f.barrel], P = [[.055, .075, .5, 0, 0, -.1, c], [.05, .05, .12, 0, -.06, .02, dk], [.035, .13, .05, 0, -.1, .1, dk, .3], [.026, .026, L, 0, .012, -.35 - L / 2, f.barrel === 'carbon' ? '#101417' : '#55616a']];
  const z = -.35 - L; if (f.muzzle === 'can') P.push([.052, .052, .26, 0, .012, z - .12, '#12181c']); if (f.muzzle === 'brake') P.push([.05, .036, .08, 0, .012, z - .03, '#8a949b']);
  P.push([.05, .05, .24, 0, .085, -.12, dk], [.066, .066, .07, 0, .085, -.26, dk], [.02, .05, .03, 0, .05, -.05, dk], [.02, .05, .03, 0, .05, -.19, dk]); if (f.scope !== 'x8') P.push([.075, .075, .05, 0, .085, -.31, f.scope === 'heat' ? '#7a2a2a' : dk]);
  if (f.stock === 'wood') P.push([.045, .1, .3, 0, -.03, .3, '#7a4a28']); if (f.stock === 'fold') P.push([.015, .015, .28, 0, .01, .3, '#88939a'], [.015, .015, .28, 0, -.06, .3, '#88939a'], [.03, .11, .02, 0, -.03, .44, dk]); if (f.stock === 'brace') P.push([.05, .11, .3, 0, -.03, .3, c], [.054, .03, .16, 0, .05, .28, dk]);
  P.push([.03, f.mag === 'ten' ? .15 : .08, .07, 0, f.mag === 'ten' ? -.1 : -.07, -.13, dk]); if (f.bolt !== 'semi') P.push([.06, .014, .014, .05, .02, .06, '#aab4ba']);
  P.push([.07, .06, .1, .005, -.055, -.32, '#c49072'], [.08, .08, .3, .05, -.12, -.2, '#26313a', .5, .3], [.06, .07, .09, 0, -.08, .11, '#c49072'], [.09, .09, .3, .03, -.15, .28, '#26313a', -.5]);
  if (gunModel) { hand.remove(gunModel); gunModel.geometry.dispose(); } gunModel = new T.Mesh(merged(P), new T.MeshStandardMaterial({ vertexColors: true, roughness: .45, metalness: .25, emissive: '#1b262c', flatShading: true })); gunModel.scale.setScalar(.82); hand.add(gunModel);
  buildSide();
};

// ---------- side guns: your pistol, or whatever a guard dropped ----------
const SIDE = { pistol: { name: 'Pistol', cool: .24, dmg: 34, spread: .012, noise: 34, kick: .012 }, smg: { name: 'Submachine gun', cool: .085, dmg: 23, spread: .03, noise: 95, kick: .009, auto: true, n: 36 }, shotgun: { name: 'Shotgun', cool: .85, dmg: 21, spread: .07, noise: 125, kick: .05, pellets: 8, n: 7 } };
G.side = { k: 'pistol', n: 0 };
const buildSide = () => { const dk = '#1a2127', arm = [[.06, .07, .08, 0, -.07, 0, '#c49072'], [.08, .08, .3, .02, -.12, .16, '#26313a', -.3]], P = { pistol: [[.035, .045, .2, 0, 0, -.1, '#39444d'], [.032, .11, .045, 0, -.06, -.02, dk, .2]], smg: [[.05, .07, .38, 0, 0, -.18, '#39444d'], [.025, .025, .2, 0, .005, -.45, '#55616a'], [.03, .2, .05, 0, -.12, -.24, dk, .1], [.032, .11, .045, 0, -.06, -.02, dk, .2], [.03, .06, .2, 0, 0, .1, dk]], shotgun: [[.05, .06, .3, 0, 0, -.12, '#39444d'], [.034, .034, .62, 0, .012, -.5, '#55616a'], [.05, .045, .2, 0, -.025, -.46, '#7a4a28'], [.045, .09, .26, 0, -.03, .12, '#7a4a28']] }[G.side.k]; if (pistolModel) { hand.remove(pistolModel); pistolModel.geometry.dispose(); } pistolModel = new T.Mesh(merged([...P, ...arm]), new T.MeshStandardMaterial({ vertexColors: true, roughness: .45, metalness: .25, emissive: '#1b262c', flatShading: true })); hand.add(pistolModel); };
G.dropGun = f => { const k = f.kind === 'heavy' ? 'shotgun' : f.n % 4 === 0 ? 'shotgun' : f.n % 2 ? 'smg' : null, y = G.floorBelow(f.x, f.y + .3, f.z); if (!k || y < 32 || f.kx) return; const m = mesh(merged(k === 'smg' ? [[.08, .07, .55, 0, .06, 0, '#55616a'], [.06, .06, .2, .1, .06, 0, '#22292f']] : [[.06, .06, .95, 0, .06, 0, '#55616a'], [.08, .07, .3, 0, .06, .4, '#7a4a28']]), new T.MeshStandardMaterial({ vertexColors: true, emissive: '#ffb45a', emissiveIntensity: .35 }), f.x, y, f.z); m.rotation.y = f.n; const u = use(f.x, y, f.z, 1.6, () => u.gone ? '' : `Take the ${SIDE[k].name.toLowerCase()}`, () => { u.gone = true; W.root.remove(m); W.uses = W.uses.filter(q => q !== u); if (G.side.k === k) G.side.n += SIDE[k].n; else G.side = { k, n: SIDE[k].n }; buildSide(); G.weapon = 'pistol'; S.bolt(); }); G.after(90, () => { u.gone = true; W.root.remove(m); W.uses = W.uses.filter(q => q !== u); }); };

// ---------- bullets ----------
G.bullets = []; const GRAV = 9.8;
// Sideways and downward miss at a distance, in sight marks (one mark is 5 milliradians).
G.hold = d => { const v = G.ammo === 'quiet' ? 170 : G.gun.speed, t = d / v, side = G.wind.x * Math.cos(G.yaw) - G.wind.z * Math.sin(G.yaw); return { down: GRAV * t * t / 2 / d / .005, side: side * t * t / 2 / d / .005 }; };
G.aimDir = () => { const y = G.yaw + G.sway.x, x = G.pitch + G.sway.y, c = Math.cos(x); return { x: -Math.sin(y) * c, y: Math.sin(x), z: -Math.cos(y) * c }; };
// In third person the camera is over your shoulder, so aim at what the dot is on.
G.shotDir = () => { const a = G.aimDir(); if (!G.third || G.scoped > .8) return a; const e = G.eye(), w = G.cast(cam.position, a, 200, false), q = G.foeOnLine(cam.position, a, w.t); if (q) w.t = q.t; const x = cam.position.x + a.x * w.t - e.x, y = cam.position.y + a.y * w.t - e.y, z = cam.position.z + a.z * w.t - e.z, l = Math.hypot(x, y, z); return { x: x / l, y: y / l, z: z / l }; };
G.masked = () => G.time < G.thunder.until || G.helis.some(h => !h.dead && Math.hypot(h.x - G.p.x, h.y - G.p.y, h.z - G.p.z) < 34);
G.shoot = () => {
  const p = G.p, e = G.eye(); if (!G.armed) return; if (G.weapon === 'pistol') {
    if (G.cool > 0) return; const q = SIDE[G.side.k], a = G.shotDir(), s = q.spread + p.speed * .003 * (p.crouch ? .5 : 1); G.cool = q.cool; for (let i = 0; i < (q.pellets || 1); i++) { const r = () => (Math.random() + Math.random() - 1) * s, d = { x: a.x + r(), y: a.y + r(), z: a.z + r() }; G.bullets.push({ x: e.x, y: e.y, z: e.z, vx: d.x * 240, vy: d.y * 240, vz: d.z * 240, dmg: q.dmg, kind: 'ball', life: .5, from: { ...e }, pistol: true }); }
    S.side(G.side.k); G.kick = q.kick; G.noise(p.x, p.y, p.z, G.masked() ? 12 : q.noise, 'shot'); if (q.n) { flash(e.x + a.x, e.y + a.y - .1, e.z + a.z, '#ffd49a', .9, .05); if (--G.side.n <= 0) { G.side = { k: 'pistol', n: 0 }; buildSide(); UI.note('Empty. Back to your pistol'); } } return;
  }
  if (G.cool > 0 || G.reloading > 0) return; if (G.rounds < 1) return G.reload();
  const k = G.ammo; if (k !== 'ball') { if (!G.save.ammo[k]) { G.ammo = 'ball'; S.click(); return UI.note('Out of ' + AMMO[k][0].toLowerCase() + ' rounds'); } G.save.ammo[k]--; }
  G.rounds--; G.cool = G.gun.cycle; G.hr = Math.min(140, G.hr + 6);
  const a = G.shotDir(), v = k === 'quiet' ? 170 : G.gun.speed, s = G.scoped > .8 ? 0 : .035, d = { x: a.x + (Math.random() - .5) * s, y: a.y + (Math.random() - .5) * s, z: a.z + (Math.random() - .5) * s };
  const b = { x: e.x, y: e.y, z: e.z, vx: d.x * v, vy: d.y * v, vz: d.z * v, dmg: G.gun.dmg, kind: k, life: 1.6, from: { ...e }, walls: k === 'ap' ? 1 : 0, panes: 0 }; G.bullets.push(b);
  const quiet = G.gun.noise < .5 || k === 'quiet'; S.shot(quiet); if (G.gun.cycle > .5) G.after(.35, () => S.bolt()); G.kick = .035 * G.gun.kick; flash(e.x + a.x * 1.4, e.y + a.y * 1.4 - .1, e.z + a.z * 1.4, '#ffd49a', quiet ? .5 : 1.4, .06);
  G.lastShot = { masked: G.masked(), t: G.time }; G.noise(p.x, p.y, p.z, G.masked() ? 14 : 135 * G.gun.noise * (k === 'quiet' ? .4 : 1), 'shot');
  // Look ahead along the same path. If it is going to be a long kill, slow down and follow it.
  if (G.set.cam && G.scoped > .8 && !G.manual) { const q = { ...b, ghost: true }; let hit = null; for (let i = 0; i < 80 && !hit && q.life > 0; i++) hit = flyBullet(q, 1 / 60); if (hit?.kills && Math.hypot(q.x - e.x, q.y - e.y, q.z - e.z) > 45 && (hit.big || G.time > G.camNext)) { G.follow = b; b.slow = Math.hypot(q.x - e.x, q.z - e.z) / v; G.camNext = G.time + 25; } }
};
G.reload = () => { if (G.weapon === 'pistol' || G.reloading > 0 || G.rounds >= G.gun.mag) return; G.reloading = 1.9 * G.gun.reload; S.bolt(); };
// Move one bullet one step. A ghost only reports what it would hit.
const flyBullet = (b, dt) => {
  b.life -= dt; if (b.life <= 0) { b.done = true; return null; } b.vy -= GRAV * dt; b.vx += G.wind.x * dt; b.vz += G.wind.z * dt;
  let left = dt; for (let n = 0; n < 6 && left > 1e-5; n++) {
    const v = Math.hypot(b.vx, b.vy, b.vz), d = { x: b.vx / v, y: b.vy / v, z: b.vz / v }, len = v * left, w = G.cast(b, d, len, true, b.skip), foe = G.foeOnLine(b, d, w.t);
    if (foe) { const at = { x: b.x + d.x * foe.t, y: b.y + d.y * foe.t, z: b.z + d.z * foe.t }; if (b.ghost) { b.x = at.x; b.y = at.y; b.z = at.z; b.done = true; return { kills: foe.kills?.(b), big: foe.big }; } b.done = true; if (!b.pistol) tracer(b, at, '#dff6ff', .1); Object.assign(b, at); foe.hit(b, d); G.landed(b, at, true); return foe; }
    if (!w.s) { if (!b.ghost && !b.pistol && G.scoped < .5) tracer(b, { x: b.x + d.x * len, y: b.y + d.y * len, z: b.z + d.z * len }, '#dff6ff', .08); b.x += d.x * len; b.y += d.y * len; b.z += d.z * len; break; }
    b.x += d.x * (w.t + .02); b.y += d.y * (w.t + .02); b.z += d.z * (w.t + .02); left -= w.t / v; b.skip = w.s;
    if (w.s.glass) { if (b.ghost) { if (w.s.hp > 1 && b.kind !== 'ap') { b.done = true; return null; } continue; } if (b.kind === 'burst') G.burst(b, d); if (b.kind === 'ap') w.s.hp = 1; if (!G.smash(w.s, d)) { b.done = true; return null; } b.panes++; continue; }
    if (b.walls && Math.min(w.s.w, w.s.d) < 1.4) { b.walls--; if (!b.ghost) flash(b.x, b.y, b.z, '#ffcf8a', .7); continue; }
    b.done = true; if (!b.ghost) { flash(b.x, b.y, b.z, '#ffcf8a', .8); S.thud(b); if (b.kind === 'burst') G.burst(b, d); G.landed(b, b, false); } return null;
  } return null;
};
G.burst = (b, d) => { flash(b.x, b.y, b.z, '#9feaff', 5, .2); for (const l of W.lots) if (Math.hypot(l.x - b.x, l.z - b.z) < 32) for (const s of l.solids) if (s.glass && !s.broken && Math.hypot(clamp(b.x, s.x - s.w, s.x + s.w) - b.x, clamp(b.y, s.y, s.y + s.h) - b.y, clamp(b.z, s.z - s.d, s.z + s.d) - b.z) < 5) { s.hp = 1; G.smash(s, d, true); } G.shake = .3; };
G.landed = (b, at, foe) => { if (!b.pistol && !G.lastShot?.masked) G.noise(at.x, at.y, at.z, 13, 'impact'); if (b.kind === 'burst' && foe) G.burst(at, { x: 0, y: 0, z: 0 }); };
