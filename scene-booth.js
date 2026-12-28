import * as THREE from 'three';
import { stage, studio, loadImage as image, track, damp, span, ease, out3, calm } from './scene-core.js';

const pill = (w, h, S = THREE.Shape) => {
  const r = w / 2, y = h / 2 - r, s = new S();
  s.absarc(0, y, r, 0, Math.PI); s.absarc(0, -y, r, Math.PI, Math.PI * 2); s.closePath();
  return s;
};
const box = (w, h, r) => {
  const s = new THREE.Shape(), x = w / 2 - r, y = h / 2 - r;
  s.absarc(x, y, r, 0, Math.PI / 2); s.absarc(-x, y, r, Math.PI / 2, Math.PI); s.absarc(-x, -y, r, Math.PI, Math.PI * 1.5); s.absarc(x, -y, r, Math.PI * 1.5, Math.PI * 2); s.closePath();
  return s;
};
const cover = (ctx, img, x, y, w, h, top = 0.3) => {
  const s = sizeOf(img), k = Math.max(w / s.width, h / s.height), sw = w / k, sh = h / k;
  ctx.drawImage(img, (s.width - sw) / 2, (s.height - sh) * top, sw, sh, x, y, w, h);
};
const texture = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

function screen(logo, photo) {
  const c = document.createElement('canvas'); c.width = 560; c.height = 960;
  const x = c.getContext('2d'), tex = texture(c);
  const say = (text, size, y, color) => { x.fillStyle = color; x.font = `800 ${size}px "Mona Sans"`; x.textAlign = 'center'; x.fillText(text, 280, y); };
  return {
    tex,
    idle() {
      x.fillStyle = '#0e4bdb'; x.fillRect(0, 0, 560, 960);
      cover(x, photo, 40, 250, 480, 500, 0.35);
      x.drawImage(logo, 130, 44, 300, 170);
      x.fillStyle = '#f9b5ee'; x.fillRect(40, 790, 480, 120);
      say('Tap to start', 50, 867, '#17141f');
      tex.needsUpdate = true;
    },
    live(source, count, taken) {
      x.fillStyle = '#17141f'; x.fillRect(0, 0, 560, 960);
      if (source) mirror(x, source, 0, 0, 560, 800);
      for (let i = 0; i < 3; i++) { x.fillStyle = i < taken ? '#f9b5ee' : '#ffffff44'; x.fillRect(40 + i * 165, 840, 150, 70); }
      if (count) { x.globalAlpha = 0.92; say(String(count), 250, 775, '#ffffff'); x.globalAlpha = 1; }
      tex.needsUpdate = true;
    },
  };
}
const sizeOf = (m) => ({ width: m.videoWidth || m.width, height: m.videoHeight || m.height });
function mirror(x, source, dx, dy, w, h) {
  if (!sizeOf(source).width) return;
  x.save();
  if (source.videoWidth) { x.translate(dx * 2 + w, 0); x.scale(-1, 1); }
  cover(x, source, dx, dy, w, h, 0.3);
  x.restore();
}

function stripCanvas(photos, bg, logo, dark, k = 1) {
  const c = document.createElement('canvas'); c.width = 360 * k; c.height = 1080 * k;
  const x = c.getContext('2d');
  x.scale(k, k);
  x.fillStyle = bg; x.fillRect(0, 0, 360, 1080);
  photos.forEach((p, i) => cover(x, p, 26, 26 + i * 292, 308, 272, 0.28));
  if (dark) x.filter = 'brightness(0)';
  x.drawImage(logo, 90, 922, 180, 102);
  return c;
}
const stripTexture = (...a) => texture(stripCanvas(...a));

function strip(tex, curl) {
  const g = new THREE.PlaneGeometry(0.62, 1.86, 6, 36), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 0.93; p.setZ(i, curl * y * y * 0.24 + Math.sin(y * 2.2) * 0.03); }
  g.computeVertexNormals();
  const m = new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.6, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.28, clearcoat: 0.25, clearcoatRoughness: 0.45, side: THREE.DoubleSide, envMapIntensity: 0.6 });
  const mesh = new THREE.Mesh(g, m); mesh.castShadow = true;
  return mesh;
}

function buildBooth(screenTex) {
  const g = new THREE.Group();
  const shell = new THREE.MeshPhysicalMaterial({ color: '#f4f5fb', roughness: 0.34, clearcoat: 0.55, clearcoatRoughness: 0.25 });
  const black = new THREE.MeshPhysicalMaterial({ color: '#08080a', roughness: 0.12, clearcoat: 1 });
  const metal = new THREE.MeshStandardMaterial({ color: '#b9bdc9', roughness: 0.28, metalness: 1 });
  const add = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };

  const outline = pill(1.62, 3.3);
  outline.holes.push(pill(1.34, 3.02, THREE.Path));
  add(new THREE.ExtrudeGeometry(outline, { depth: 1.05, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.035, bevelSegments: 5, curveSegments: 48 }), shell, 0, 0, -0.55);
  add(new THREE.ExtrudeGeometry(pill(1.4, 3.08), { depth: 0.9, bevelEnabled: false, curveSegments: 48 }), shell, 0, 0, -0.56);

  // light channel between rim and face plate
  const glow = pill(1.35, 3.03); glow.holes.push(pill(1.23, 2.91, THREE.Path));
  const lamp = add(new THREE.ShapeGeometry(glow, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffffff').multiplyScalar(1.5), toneMapped: false }), 0, 0, 0.36);
  lamp.castShadow = false;
  add(new THREE.ExtrudeGeometry(pill(1.17, 2.85), { depth: 0.03, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 4, curveSegments: 48 }), shell, 0, 0, 0.36);

  // lens window
  add(new THREE.TorusGeometry(0.235, 0.028, 20, 64), shell, 0, 0.93, 0.43);
  add(new THREE.CircleGeometry(0.235, 64), black, 0, 0.93, 0.428);
  const ring = (r, t, z) => add(new THREE.TorusGeometry(r, t, 16, 64), metal, 0, 0.93, z);
  ring(0.155, 0.012, 0.436); ring(0.105, 0.007, 0.44);
  add(new THREE.SphereGeometry(0.14, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: '#0b1030', roughness: 0.03, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.7 }), 0, 0.93, 0.4).rotation.x = Math.PI / 2;

  // touch screen
  add(new THREE.ExtrudeGeometry(box(0.84, 1.36, 0.035), { depth: 0.03, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 3 }), black, 0, -0.18, 0.42);
  const lit = add(new THREE.PlaneGeometry(0.75, 1.27), new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false }), 0, -0.18, 0.465);
  lit.castShadow = false;
  // print slot, screws
  add(new THREE.ExtrudeGeometry(box(0.7, 0.055, 0.025), { depth: 0.02, bevelEnabled: false }), black, 0, -1.0, 0.42);
  for (const [x, y] of [[-0.4, 0.72], [0.4, 0.72], [-0.36, -1.1], [0.36, -1.1]]) add(new THREE.CylinderGeometry(0.022, 0.022, 0.02, 20), metal, x, y, 0.425).rotation.x = Math.PI / 2;
  // back door: vents, speaker grille, lock
  for (let i = 0; i < 12; i++) add(new THREE.BoxGeometry(0.03, 0.15, 0.02), black, -0.3 + (i % 6) * 0.12, 0.95 - Math.floor(i / 6) * 0.22, -0.6);
  for (let i = 1; i < 6; i++) add(new THREE.TorusGeometry(i * 0.05, 0.009, 8, 48), black, 0, -0.55, -0.602);
  add(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 24), metal, 0.42, 0.1, -0.61).rotation.x = Math.PI / 2;
  // stand
  add(new THREE.CylinderGeometry(0.1, 0.1, 1.2, 32), shell, 0, -2.2, -0.05);
  add(new THREE.CylinderGeometry(0.72, 0.76, 0.08, 72), shell, 0, -2.74, -0.05);
  return { body: g, lit, lamp };
}

export async function booth(canvas, section, ui) {
  const s = stage(canvas, { fov: 28, z: 12, shadows: true });
  const v = 'assets/v2/';
  const [logo, group, fan, crowd, hold, two] = await Promise.all(['logo-sejenak.svg', 'sj-group.webp', 'sj-fan.webp', 'sj-crowd.webp', 'sj-hold.webp', 'sj-two.webp'].map((f) => image(v + f)));
  await document.fonts.load('800 50px "Mona Sans"');
  s.scene.environment = studio(s.renderer, [['#ffffff', 5, [5, 6], [-5, 3, 5]], ['#9db8ff', 4, [3, 7], [6, 1, 2]], ['#f9b5ee', 5, [6, 2], [0, -5, 4]], ['#ffffff', 5, [7, 2], [0, 7, 1]]]);
  s.scene.environmentIntensity = 0.62;
  const sun = new THREE.DirectionalLight('#ffffff', 1.9);
  sun.position.set(-4, 6, 7); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 7; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5 });
  s.scene.add(sun);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ color: '#041a5c', opacity: 0.42 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -2.79; floor.receiveShadow = true;

  const art = screen(logo, fan); art.idle();
  const rig = new THREE.Group(), { body, lit, lamp } = buildBooth(art.tex), guests = [group, crowd, two];
  const strips = [
    [strip(stripTexture([group, crowd, two], '#b3201c', logo), 1), [1.7, 0.45, 0.9], [0.05, -0.35, -0.2]],
    [strip(stripTexture([fan, hold, group], '#f9b5ee', logo, true), -1), [2.7, -0.55, 0.1], [-0.1, -0.45, 0.17]],
    [strip(stripTexture([hold, two, crowd], '#17141f', logo), 1), [-1.55, -0.95, 1.1], [0.1, 0.4, 0.16]],
  ];
  const yours = strip(texture(document.createElement('canvas')), 0.35); yours.visible = false;
  const flash = new THREE.PointLight('#ffffff', 0, 14); flash.position.set(0, 0.9, 2.2);
  rig.add(body, floor, yours, flash, ...strips.map((x) => x[0]));
  s.scene.add(rig);

  let base = { x: 0, y: 0, k: 1 }, narrow = false;
  s.onResize = () => {
    narrow = s.w < 860;
    base = { x: narrow ? 0 : s.viewW * 0.13, y: narrow ? 0.12 : 0.22, k: narrow ? Math.min(0.92, s.viewW / 4.9) : Math.min(1.02, s.viewW / 8.4) };
  };

  // The booth works: countdown, three frames, a printed strip. Frames stay in this page.
  const shot = { busy: false, source: null, count: 0, frames: [], printed: 0, stop: null };
  const wait = (ms) => new Promise((ok, no) => { const id = setTimeout(ok, ms); shot.stop = () => { clearTimeout(id); no(new Error('left')); }; });
  async function shoot() {
    if (shot.busy) return;
    Object.assign(shot, { busy: true, frames: [], count: 0, printed: 0 });
    yours.visible = false; s.loop = true; s.drag = 0; s.spin = 0; s.draw();
    let stream = null, left = false;
    ui.status('Asking for your camera');
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 960 }, height: { ideal: 960 } } });
    } catch { /* refused, missing or blocked: use guests' photos */ }
    try {
      if (!s.visible) throw new Error('left');
      if (stream) {
        const v = document.createElement('video');
        v.muted = true; v.playsInline = true; v.srcObject = stream; await v.play(); shot.source = v;
      }
      ui.status(stream ? 'Look at the lens' : 'No camera available, so guests from Pasar Gadis are posing for you');
      for (let i = 0; i < 3; i++) {
        if (!stream) shot.source = guests[i];
        for (shot.count = 3; shot.count > 0; shot.count--) await wait(720);
        const c = document.createElement('canvas'); c.width = 616; c.height = 544;
        mirror(c.getContext('2d'), shot.source, 0, 0, 616, 544);
        shot.frames.push(c); flash.intensity = calm ? 0 : 60; if (!calm) ui.flash();
        await wait(650);
      }
      const card = stripCanvas(shot.frames, '#b3201c', logo, false, 2);
      yours.material.map.dispose(); yours.material.map = yours.material.emissiveMap = texture(card);
      yours.material.needsUpdate = true; yours.visible = true;
      shot.busy = 'printing';
      ui.status('Printing');
      await wait(calm ? 100 : 1700);
      await new Promise((ok) => card.toBlob((blob) => { ui.done(stream ? blob : null); ok(); }, 'image/jpeg', 0.92));
    } catch { left = true; ui.status(''); yours.visible = false; }
    stream?.getTracks().forEach((k) => k.stop());
    Object.assign(shot, { busy: false, source: null, count: 0, stop: null });
    art.idle();
    if (left) ui.reset();
    if (calm) { shot.printed = 1; await new Promise((ok) => setTimeout(ok, 50)); s.loop = false; s.draw(); }
  }
  s.onLeave = () => { shot.stop?.(); };
  canvas.addEventListener('click', () => { if (s.hits(lit)) ui.start(); });

  let turn = Math.PI, nod = 0, close = 0;
  s.update = (dt, now) => {
    const p = calm ? 1 : track(section), live = shot.busy === true;
    if (live && shot.source) art.live(shot.source, shot.count, shot.frames.length);
    close = damp(close, live ? 1 : 0, 3, dt);
    const z = 1 + close * (narrow ? 0.5 : 0.75);
    rig.position.set(base.x * (1 - close * 0.25), base.y + close * 0.42, 0); rig.scale.setScalar(base.k * z);
    const arrive = ease(span(p, 0, 0.36)), rest = Math.PI * 1.15 * (1 - arrive) - 0.42 + p * 0.25;
    turn = calm ? rest : damp(turn, (live ? -0.1 : rest) + s.pointer.x * (live ? 0.08 : 0.25), 5, dt);
    nod = damp(nod, -s.pointer.y * 0.05, 4, dt);
    body.rotation.set(nod, turn + s.drag, 0);
    flash.intensity *= Math.exp(-9 * dt);
    lamp.material.color.setScalar(1.5 + flash.intensity * 0.05);

    const mine = yours.visible;
    strips.forEach(([m, to, rot], i) => {
      const e = out3(span(p, 0.38 + i * 0.1, 0.62 + i * 0.1)) * (1 - close) * (yours.visible && i === 0 ? 0 : 1), drop = Math.sin(Math.min(1, e * 1.4) * Math.PI) * 0.3;
      m.visible = e > 0.01;
      const wide = mine ? 1.25 : 1;
      m.position.set(to[0] * e * wide * (narrow ? 0.7 : 1), -1.1 + (to[1] + 1.1) * e - drop, 0.55 + (to[2] - 0.1) * e + drop);
      m.rotation.set(rot[0] - (1 - e) * 0.9 + s.pointer.y * 0.12, rot[1] * e + Math.sin(now * 0.7 + i * 2) * 0.05 + s.pointer.x * 0.3, rot[2] * e + Math.sin(now * 0.5 + i) * 0.02);
      m.scale.setScalar(0.35 + 0.65 * e);
    });
    if (mine) {
      shot.printed = calm ? 1 : Math.min(1, shot.printed + dt / 1.9);
      const e = ease(shot.printed), fall = Math.sin(e * Math.PI) * 0.5;
      yours.position.set((narrow ? 0.75 : 1.15) * e, -1.05 + 1.25 * e - fall, 0.5 + 2.1 * e);
      yours.rotation.set(-(1 - e) * 1.1 + s.pointer.y * 0.2, -0.2 * e + s.pointer.x * 0.5 + Math.sin(now * 0.6) * 0.05, -0.06 * e);
      yours.scale.setScalar(0.4 + (narrow ? 0.6 : 0.85) * e);
    }
  };
  s.start();
  return { shoot };
}
