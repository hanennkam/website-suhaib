import * as THREE from 'three';
import { stage, studio, loadTexture, loadImage, track, damp, calm } from './scene-core.js';

const FILES = ['jersey-peka6', 'jersey-family-day', 'jersey-blank'];
const DEPTH = 0.5, TALL = 3.7;

// Inflate a flat photo of a real jersey using a height map made from its outline.
async function jersey(name, map, shared) {
  const img = await loadImage(`assets/v2/${name}-height.png`);
  const c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  const px = ctx.getImageData(0, 0, c.width, c.height).data;
  const g = new THREE.PlaneGeometry((TALL * map.image.width) / map.image.height, TALL, 90, 114);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = Math.round(uv.getX(i) * (c.width - 1)), y = Math.round((1 - uv.getY(i)) * (c.height - 1));
    p.setZ(i, (px[(y * c.width + x) * 4] / 255) * DEPTH);
  }
  g.computeVertexNormals();
  const touch = { value: new THREE.Vector3(0, 0, 0) };
  const m = new THREE.MeshPhysicalMaterial({ map, alphaTest: 0.5, alphaToCoverage: true, roughness: 0.78, sheen: 0.35, sheenRoughness: 0.5, side: THREE.DoubleSide, envMapIntensity: 0.55 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.time = shared; sh.uniforms.touch = touch;
    sh.vertexShader = `uniform float time; uniform vec3 touch;
      // breeze at the hem, plus ripples running out from the pointer
      float cloth(vec2 q){
        float loose=smoothstep(.6,-1.8,q.y), d=distance(q,touch.xy);
        return (sin(q.x*2.1+time*1.3)+sin(q.y*2.6-time*1.7))*.045*loose + touch.z*.15*exp(-d*d*1.5)*cos(d*8.-time*9.);
      }
    ` + sh.vertexShader
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        float c0=cloth(position.xy);
        objectNormal=normalize(objectNormal-vec3(cloth(position.xy+vec2(.02,0.))-c0,cloth(position.xy+vec2(0.,.02))-c0,0.)/.02);`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n transformed.z+=c0;`);
  };
  const mesh = new THREE.Mesh(g, m);
  mesh.userData.touch = touch.value;
  return mesh;
}

// The front panel of this jersey in the photo, measured on the Peka 6 shirt (same cut), top to hem:
// centre line x, y, then the vector from the centre to the right edge. The body curves away as it falls.
const PANEL = [
  [0.518, 0.17, 0.277, -0.004], [0.505, 0.3, 0.265, 0.008], [0.483, 0.44, 0.25, 0.017],
  [0.45, 0.56, 0.238, 0.024], [0.385, 0.685, 0.225, 0.034], [0.27, 0.835, 0.205, 0.045],
];
const curve = (k, t) => { // smooth line through the measured rows
  const i = Math.min(PANEL.length - 2, Math.floor(t)), f = t - i, at = (j) => PANEL[Math.max(0, Math.min(PANEL.length - 1, j))][k];
  const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
  return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)));
};

// Like sublimation: print flat first, then lay the cloth onto the body row by row.
function printer(blank) {
  const [c, art, flat] = [0, 0, 0].map(() => document.createElement('canvas'));
  const W = (c.width = blank.width), H = (c.height = blank.height), x = c.getContext('2d'), k = art.getContext('2d'), b = flat.getContext('2d');
  const rows = [];
  let long = 0;
  for (let i = 0; i <= 400; i++) {
    const t = (i / 400) * (PANEL.length - 1), r = { x: curve(0, t) * W, y: curve(1, t) * H, hx: curve(2, t) * W, hy: curve(3, t) * H };
    if (i) long += Math.hypot(r.x - rows[i - 1].x, r.y - rows[i - 1].y);
    r.v = long; rows.push(r);
  }
  const FW = (art.width = flat.width = 960), S = 2, FH = (art.height = flat.height = Math.ceil(long * S)), BOW = 44;
  return {
    canvas: c,
    print(name, number, cloth, ink) {
      k.clearRect(0, 0, FW, FH);
      k.fillStyle = ink; k.textAlign = 'center'; k.textBaseline = 'alphabetic';
      const line = (text, size, base, room) => {
        k.font = `800 ${size}px "Mona Sans"`;
        if ('fontStretch' in k) k.fontStretch = 'expanded';
        const m = k.measureText(text), wide = m.actualBoundingBoxLeft + m.actualBoundingBoxRight, f = Math.min(1, room / Math.max(1, wide));
        k.setTransform(f, 0, 0, f, FW / 2 + ((m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2) * f, base); // centred on the ink, not the spacing
        k.fillText(text, 0, 0);
        k.setTransform(1, 0, 0, 1, 0, 0);
      };
      line(name, 138, FH * 0.24, FW * 0.76);
      line(number, 510, FH * 0.525, FW * 0.74);
      // the chest is round: lines sit highest in the middle and fall towards both sides
      b.clearRect(0, 0, FW, FH);
      for (let i = 0; i < FW; i += 2) b.drawImage(art, i, 0, 2, FH, i, BOW * ((i / FW) * 2 - 1) ** 2, 2, FH);

      x.globalCompositeOperation = 'source-over';
      x.fillStyle = cloth; x.fillRect(0, 0, W, H);
      for (let i = 0; i < rows.length - 1; i++) {
        const r = rows[i], q = rows[i + 1], h = (q.v - r.v) * S;
        x.setTransform((r.hx * 2) / FW, (r.hy * 2) / FW, (q.x - r.x) / h, (q.y - r.y) / h, r.x - r.hx, r.y - r.hy);
        x.drawImage(flat, 0, r.v * S, FW, h + 1, 0, 0, FW, h + 1);
      }
      x.setTransform(1, 0, 0, 1, 0, 0);
      // the cloth's own shading over the print, then its outline
      x.globalCompositeOperation = 'multiply'; x.drawImage(blank, 0, 0);
      x.globalCompositeOperation = 'destination-in'; x.drawImage(blank, 0, 0);
    },
  };
}

export async function jerseys(canvas, section, ui) {
  const s = stage(canvas, { fov: 28, z: 10 });
  const time = { value: 0 };
  s.scene.environment = studio(s.renderer, [['#ffffff', 5, [6, 5], [-5, 4, 6]], ['#ffffff', 2.4, [5, 5], [5, 0, 6]], ['#dfe8b8', 5, [2, 7], [6, 2, -2]]]);
  const key = new THREE.DirectionalLight('#fffaf0', 1.7); key.position.set(-4, 4, 6);
  const rim = new THREE.DirectionalLight('#cfe08f', 2.2); rim.position.set(5, 2, -3);
  s.scene.add(key, rim, new THREE.AmbientLight('#ffffff', 0.75));

  const [a, b, blank] = await Promise.all([loadTexture(`assets/v2/${FILES[0]}.webp`, s.renderer), loadTexture(`assets/v2/${FILES[1]}.webp`, s.renderer), loadImage(`assets/v2/${FILES[2]}.webp`), document.fonts.load('800 92px "Mona Sans"')]);
  const press = printer(blank), own = new THREE.CanvasTexture(press.canvas);
  own.colorSpace = THREE.SRGBColorSpace; own.anisotropy = 8;
  const items = await Promise.all([a, b, own].map((map, i) => jersey(FILES[i], map, time)));
  s.scene.add(...items);

  let active = 0, fit = 1, pulse = 0;
  const reprint = () => {
    const [cloth, ink] = ui.colour().split(',');
    press.print(ui.name.value.toUpperCase() || ' ', ui.number.value || ' ', cloth, ink);
    own.needsUpdate = true; pulse = 1;
    if (calm) s.draw();
  };
  ui.form.addEventListener('input', reprint);
  reprint(); pulse = 0;

  const slots = [{ x: -0.15, y: -0.05, z: 1.1, r: 0, k: 1 }, { x: 1.75, y: 0.75, z: -1.8, r: -0.5, k: 0.86 }, { x: -1.85, y: 0.95, z: -3.2, r: 0.55, k: 0.8 }];
  const pose = (snap, dt = 0.016) => items.forEach((m, i) => {
    const t = slots[(i - active + items.length) % items.length];
    const go = (x, y) => (snap ? y : damp(x, y, 4, dt));
    m.position.set(go(m.position.x, t.x * fit), go(m.position.y, t.y * (fit < 1 ? 0.6 : 1)), go(m.position.z, t.z));
    m.userData.r = go(m.userData.r ?? t.r, t.r);
    m.scale.setScalar(go(m.scale.x, t.k * Math.min(1, 0.35 + fit * 0.65)));
  });
  const show = (i) => {
    if (i === active) return;
    active = i; s.drag = 0; pulse = 0.7; ui.onPick(i);
    if (calm) { pose(true); s.draw(); }
  };
  s.onResize = () => { fit = Math.min(1, s.viewW / 5.6); pose(true); };

  const plane = new THREE.Plane(), at = new THREE.Vector3(), front = new THREE.Vector3(), centre = new THREE.Vector3();
  let lean = 0, nod = 0;
  s.update = (dt, now) => {
    let local = 0.5;
    if (!calm) {
      time.value = now;
      const p = track(section) * items.length, i = Math.min(items.length - 1, Math.floor(p));
      local = Math.min(1, p - i); show(i); pose(false, dt);
    }
    if (!s.held) s.drag = damp(s.drag, 0, 1.6, dt);
    s.drag = Math.max(-1.1, Math.min(1.1, s.drag));
    lean = damp(lean, s.pointer.x * 0.3 + (local - 0.5) * 0.95, 4, dt);
    nod = damp(nod, -s.pointer.y * 0.14, 4, dt);
    pulse *= Math.exp(-2.2 * dt);
    items.forEach((m, i) => {
      const on = i === active;
      m.rotation.set(nod, m.userData.r + lean + (on ? s.drag : 0), 0);
      const t = m.userData.touch;
      let force = 0;
      if (on && s.pointer.inside && !calm) {
        m.updateMatrixWorld(); m.getWorldDirection(front); m.getWorldPosition(centre);
        plane.setFromNormalAndCoplanarPoint(front, centre);
        if (s.aim().ray.intersectPlane(plane, at)) { m.worldToLocal(at); t.x = damp(t.x, at.x, 10, dt); t.y = damp(t.y, at.y, 10, dt); }
        force = Math.min(1, Math.hypot(s.pointer.vx, s.pointer.vy) * 1.1);
      }
      t.z = damp(t.z, Math.max(force, on ? pulse : 0), force > t.z ? 12 : 2.2, dt);
    });
  };
  s.start();
  return { show };
}
