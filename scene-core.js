import * as THREE from 'three';

import { calm } from './motion.js';
export * from './motion.js';

// A dark studio with a few softboxes. Reflective materials get their look from this.
export function studio(renderer, boxes, ambient = 0x050505) {
  const room = new THREE.Scene();
  room.background = new THREE.Color(ambient);
  for (const [color, power, size, pos] of boxes) {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(...size),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide })
    );
    m.position.set(...pos);
    m.lookAt(0, 0, 0);
    room.add(m);
  }
  const pmrem = new THREE.PMREMGenerator(renderer);
  const map = pmrem.fromScene(room, 0.015).texture;
  pmrem.dispose();
  return map;
}

export const loadImage = (url) => new THREE.ImageLoader().loadAsync(url);
export function loadTexture(url, renderer) {
  return new THREE.TextureLoader().loadAsync(url).then((t) => {
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return t;
  });
}

// One canvas, one renderer. Draws only while the canvas is on screen.
export function stage(canvas, { fov = 30, z = 10, background = null, shadows = false }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: background === null, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NeutralToneMapping;
  // Start sharp, step down if this machine cannot hold the frame rate.
  let ratio = innerWidth < 860 ? Math.min(devicePixelRatio, 1.75) : Math.min(Math.max(devicePixelRatio, 1.5), 2);
  renderer.setPixelRatio(ratio);
  if (shadows) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; }
  const scene = new THREE.Scene();
  if (background !== null) scene.background = new THREE.Color(background);
  const camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 60);
  camera.position.z = z;
  const s = {
    canvas, renderer, scene, camera, w: 1, h: 1, viewH: 1, viewW: 1, visible: false, loop: false,
    pointer: { x: 0, y: 0, vx: 0, vy: 0, inside: false }, held: false, drag: 0, spin: 0, update: null, onResize: null, onLeave: null,
  };

  let last = 0, raf = 0, slow = 0, count = 0;
  const frame = (now) => {
    raf = 0;
    const real = (now - last) / 1000 || 0.016, dt = Math.min(0.05, real);
    last = now;
    if (++count > 30 && real < 0.2) {
      slow = slow * 0.95 + real * 0.05;
      if (slow > 0.024 && ratio > 1) { ratio = Math.max(1, ratio - 0.25); slow = 0.012; renderer.setPixelRatio(ratio); resize(); }
    }
    if (!s.held) { s.drag += s.spin * dt; s.spin *= Math.exp(-2.4 * dt); }
    s.update?.(dt, now / 1000);
    s.pointer.vx *= Math.exp(-9 * dt); s.pointer.vy *= Math.exp(-9 * dt);
    renderer.render(scene, camera);
    if (s.visible && (!calm || s.loop)) raf = requestAnimationFrame(frame);
  };
  s.draw = () => { if (!raf) raf = requestAnimationFrame(frame); };

  function resize() {
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    s.w = r.width; s.h = r.height;
    renderer.setSize(r.width, r.height, false);
    camera.aspect = r.width / r.height;
    camera.updateProjectionMatrix();
    s.viewH = 2 * z * Math.tan((fov * Math.PI) / 360);
    s.viewW = s.viewH * camera.aspect;
    s.onResize?.();
    s.draw();
  }
  s.start = () => {
    new ResizeObserver(resize).observe(canvas);
    new IntersectionObserver(([e]) => {
      s.visible = e.isIntersecting;
      if (s.visible) { last = performance.now(); s.draw(); } else s.onLeave?.();
    }).observe(canvas);
    resize();
  };

  const area = canvas.parentElement;
  const place = (e) => {
    const r = canvas.getBoundingClientRect(), p = s.pointer;
    const x = ((e.clientX - r.left) / r.width) * 2 - 1, y = -(((e.clientY - r.top) / r.height) * 2 - 1);
    if (p.inside) { p.vx += (x - p.x) * 6; p.vy += (y - p.y) * 6; }
    p.x = x; p.y = y; p.inside = true;
  };
  let grab = 0, stamp = 0;
  area.addEventListener('pointermove', (e) => {
    place(e);
    if (s.held) {
      const step = (e.clientX - grab) * 0.008, t = Math.max(8, e.timeStamp - stamp) / 1000;
      s.drag += step; s.spin = s.spin * 0.6 + (step / t) * 0.4;
      grab = e.clientX; stamp = e.timeStamp;
      if (calm) s.draw();
    }
  });
  area.addEventListener('pointerleave', () => { s.pointer.inside = false; s.pointer.x = s.pointer.y = 0; });
  canvas.addEventListener('pointerdown', (e) => { place(e); s.held = true; s.spin = 0; grab = e.clientX; stamp = e.timeStamp; });
  const release = () => { s.held = false; };
  addEventListener('pointerup', release);
  addEventListener('pointercancel', release);

  const ray = new THREE.Raycaster();
  s.aim = () => { ray.setFromCamera(s.pointer, camera); return ray; };
  s.hits = (object) => s.aim().intersectObject(object, true).length > 0;
  return s;
}

// A small canvas that remembers where the pointer has been, plus rings sent out by clicks.
export function painter() {
  const c = document.createElement('canvas'); c.width = 224; c.height = 128;
  const x = c.getContext('2d'), tex = new THREE.CanvasTexture(c), rings = [];
  tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter;
  x.fillRect(0, 0, 224, 128);
  let lx = null, ly = 0;
  return {
    tex,
    ring: (px, py) => rings.push({ x: (px + 1) * 112, y: (1 - py) * 64, t: 0 }),
    step(dt, p, ratio) {
      x.globalCompositeOperation = 'source-over';
      x.fillStyle = `rgba(0,0,0,${1 - Math.exp(-2.1 * dt)})`; x.fillRect(0, 0, 224, 128);
      const nx = (p.x + 1) * 112, ny = (1 - p.y) * 64;
      x.globalCompositeOperation = 'lighter';
      if (p.inside && lx !== null) {
        const far = Math.hypot(nx - lx, ny - ly), n = Math.min(24, Math.ceil(far / 3));
        for (let i = 1; i <= n; i++) {
          const ax = lx + ((nx - lx) * i) / n, ay = ly + ((ny - ly) * i) / n, r = 15;
          const g = x.createRadialGradient(ax, ay, 0, ax, ay, r);
          g.addColorStop(0, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)');
          x.fillStyle = g; x.fillRect(ax - r, ay - r, r * 2, r * 2);
        }
      }
      lx = p.inside ? nx : null; ly = ny;
      for (let i = rings.length - 1; i >= 0; i--) {
        const q = rings[i]; q.t += dt / 1.9;
        if (q.t >= 1) { rings.splice(i, 1); continue; }
        const r = 170 * (1 - (1 - q.t) ** 1.6);
        x.strokeStyle = `rgba(255,255,255,${0.9 * (1 - q.t)})`; x.lineWidth = 10 + 8 * q.t;
        x.beginPath(); x.ellipse(q.x, q.y, r, (r * 128 * ratio) / 224, 0, 0, Math.PI * 2); x.stroke();
      }
      tex.needsUpdate = true;
    },
  };
}
