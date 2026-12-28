import * as THREE from 'three';
import { stage, studio, painter, loadTexture, track, damp, calm, clamp01, span, ease, out3 } from './scene-core.js';

// The photo starts as a dot screen and develops into colour. The pointer paints it back into dots.
const develop = {
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `
    uniform sampler2D map, mask, trail; uniform bool cut; uniform float cols, aspect, reveal; uniform vec2 screen;
    varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
    const mat2 R=mat2(.94,-.342,.342,.94);
    void main(){
      float a=cut?texture2D(mask,vUv).a:1.;
      if(a<.04) discard;
      vec2 at=gl_FragCoord.xy/screen;
      vec2 grid=vec2(cols,cols/aspect);
      vec2 p=R*(vUv*grid), id=floor(p)+.5;
      vec2 c=(transpose(R)*id)/grid;
      float n=hash(id);
      vec2 dc=(c-vUv)/vec2(dFdx(vUv.x),dFdy(vUv.y))/screen; // centre of this dot on screen
      float paint=step(.16+n*.3,texture2D(trail,at+dc).r);
      float light=dot(textureLod(map,clamp(c,.001,.999),3.).rgb,vec3(.2126,.7152,.0722));
      float r=.66*sqrt(min(1.,light*1.7))*smoothstep(n*.5,n*.5+.15,reveal);
      float d=length(p-id), w=fwidth(p.x)+.0001;
      vec3 dots=mix(vec3(.0021),vec3(.871,.838,.768),1.-smoothstep(r-w,r+w,d));
      float developed=smoothstep(.45+n*.4,.6+n*.4,reveal)*(1.-paint);
      vec3 col=mix(dots,texture2D(map,vUv).rgb,developed);
      // shade under the small text: along the ground, and a soft patch on the left
      col*=1.-.74*smoothstep(.5,1.,1.-at.y);
      col*=1.-.55*smoothstep(1.,.15,length((at-vec2(.1,.46))/vec2(.32,.3)))*step(1.,screen.x/screen.y);
      gl_FragColor=vec4(col,a);
      #include <colorspace_fragment>
    }`,
};

function crystalGeometry() {
  // Hexagonal shard: hand-placed rings, slightly uneven so the facets catch light differently.
  const rings = [[1.2, 0.36, 0.12], [0.72, 0.72, 0.0], [-0.42, 0.84, 0.08], [-0.98, 0.52, -0.05]];
  const jitter = [1, 0.9, 1.06, 0.94, 1.03, 0.92];
  const pts = rings.map(([y, r, twist]) => jitter.map((j, i) => {
    const a = (i / 6) * Math.PI * 2 + twist;
    return new THREE.Vector3(Math.cos(a) * r * j, y + (i % 2 ? 0.09 : -0.05), Math.sin(a) * r * j * 0.84);
  }));
  const top = new THREE.Vector3(0.09, 1.5, 0), foot = new THREE.Vector3(-0.06, -1.6, 0);
  const v = [];
  const tri = (a, b, c) => v.push(...a.toArray(), ...b.toArray(), ...c.toArray());
  for (let i = 0; i < 6; i++) {
    const j = (i + 1) % 6;
    tri(top, pts[0][j], pts[0][i]);
    for (let k = 0; k < 3; k++) {
      tri(pts[k][i], pts[k][j], pts[k + 1][i]);
      tri(pts[k][j], pts[k + 1][j], pts[k + 1][i]);
    }
    tri(foot, pts[3][i], pts[3][j]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.computeVertexNormals();
  return g;
}

// The name, one hanging plate per letter, so each can swing. The real <h1> stays in the page.
function letters(el, z) {
  const text = el.textContent.toUpperCase();
  const list = [...text].map((ch, i) => {
    const c = document.createElement('canvas'), tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, alphaTest: 0.5, alphaToCoverage: true, toneMapped: false, side: THREE.DoubleSide }));
    return { ch, i, c, tex, mesh, home: new THREE.Vector3(0, 0, z), turn: 0, speed: 0 };
  });
  const fit = (s) => {
    const box = el.getBoundingClientRect(), host = s.canvas.getBoundingClientRect(), css = getComputedStyle(el), size = parseFloat(css.fontSize);
    const u = (s.viewH / s.h) * ((s.camera.position.z - z) / s.camera.position.z), pad = size * 0.03;
    for (const l of list) {
      const ctx = l.c.getContext('2d');
      const type = () => {
        ctx.font = `800 ${size}px "Mona Sans"`;
        if ('fontStretch' in ctx) ctx.fontStretch = 'expanded';
        if ('letterSpacing' in ctx) ctx.letterSpacing = css.letterSpacing;
        ctx.fillStyle = css.getPropertyValue('--word').trim() || '#f0ece3';
      };
      type();
      const f = box.width / ctx.measureText(text).width, x0 = ctx.measureText(text.slice(0, l.i)).width;
      const m = ctx.measureText(l.ch), cap = ctx.measureText('H').actualBoundingBoxAscent;
      const left = -m.actualBoundingBoxLeft, wide = m.actualBoundingBoxRight - left;
      const w = wide + pad * 2, h = cap + pad * 2, k = Math.min(3, 1000 / Math.max(w, h));
      l.c.width = Math.ceil(w * k); l.c.height = Math.ceil(h * k);
      ctx.scale(k, k); type();
      ctx.fillText(l.ch, pad - left, pad + cap);
      l.tex.dispose(); l.tex.needsUpdate = true;
      l.mesh.scale.set(w * f * u, h * u, 1);
      l.home.x = (box.left - host.left + (x0 + left + wide / 2) * f - s.w / 2) * u;
      l.home.y = -(box.top - host.top + box.height / 2 - s.h / 2) * u;
    }
  };
  return { list, fit, z };
}

export async function hero(canvas, section) {
  const s = stage(canvas, { fov: 28, z: 10, background: 0x070707 });
  const small = innerWidth * devicePixelRatio <= 1300;
  const [photo, plate, mask] = await Promise.all([
    loadTexture(`assets/v2/hero-hills${small ? '-1200' : ''}.webp`, s.renderer),
    loadTexture('assets/v2/hero-bg.webp', s.renderer),
    new THREE.TextureLoader().loadAsync('assets/v2/hero-mask.webp'),
    document.fonts.load('800 100px "Mona Sans"'),
  ]);
  const aspect = 2000 / 2502, brush = painter();
  const uniforms = { mask: { value: mask }, trail: { value: brush.tex }, cols: { value: 92 }, screen: { value: new THREE.Vector2(1, 1) }, aspect: { value: aspect }, reveal: { value: calm ? 1 : 0 } };
  const layer = (map, cut, z) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ ...develop, uniforms: { ...uniforms, map: { value: map }, cut: { value: cut } }, alphaToCoverage: cut, toneMapped: false }));
    m.position.z = z;
    return m;
  };
  // hills, then AHMAD, then the person, then SUHAIB, then the glass
  const still = document.querySelector('.hero-still');
  const hills = layer(plate, false, -6), person = layer(photo, true, -0.3);
  const first = letters(document.getElementById('nameA'), -2.6), second = letters(document.getElementById('nameB'), 0.75);

  s.scene.environment = studio(s.renderer, [
    ['#ffffff', 16, [2.2, 9], [-5, 1, 3]],
    ['#ffffff', 9, [6, 2], [1, 6, 2]],
    ['#bdeaff', 11, [2.4, 9], [5, 1, 1.5]],
    ['#ff5a2a', 17, [7, 3], [1, -6, 2]],
    ['#ff5a2a', 8, [2, 6], [-4, -2, -4]],
    ['#dcefff', 4.5, [1.6, 8], [2.6, 0, 6]],
    ['#ffffff', 2.4, [2.2, 8], [-1.8, 0, 6]],
  ], 0x26323a);
  const glass = new THREE.Mesh(crystalGeometry(), new THREE.MeshPhysicalMaterial({
    transmission: 1, roughness: 0.015, thickness: 1.15, ior: 1.5, dispersion: 4, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02,
    specularIntensity: 1, envMapIntensity: 1.6, iridescence: 0.8, iridescenceIOR: 1.35, iridescenceThicknessRange: [180, 420], attenuationColor: new THREE.Color('#e9f6ff'), attenuationDistance: 6, flatShading: true,
  }));
  // Far-side facets, faint, so the shard reads as solid.
  glass.add(new THREE.Mesh(glass.geometry, new THREE.MeshStandardMaterial({
    color: '#a9c0cc', metalness: 1, roughness: 0.12, side: THREE.BackSide, flatShading: true,
    transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false, envMapIntensity: 1,
  })));
  s.scene.add(hills, person, glass, ...first.list.map((l) => l.mesh), ...second.list.map((l) => l.mesh));

  let frame = { w: 1, h: 1, y: 0 }, home = { x: 0, y: 0, k: 1 };
  s.onResize = () => {
    const narrow = s.w < 860;
    // same box as the still photo in the page
    const box = still.getBoundingClientRect(), top = canvas.getBoundingClientRect().top, u = s.viewH / s.h;
    const w = box.width * u, h = box.height * u;
    frame = { w, h, y: s.viewH / 2 - (box.top - top) * u - h / 2 };
    uniforms.cols.value = Math.round((w * s.h) / s.viewH / (narrow ? 5 : 7));
    home = narrow ? { x: s.viewW * 0.3, y: s.viewH * 0.02, k: 0.42 } : { x: Math.min(s.viewW * 0.27, 2.9), y: 0.02, k: Math.min(1.04, s.viewW * 0.125) };
    first.fit(s); second.fit(s);
  };

  let kick = 0;
  if (!calm) canvas.addEventListener('click', () => {
    brush.ring(s.pointer.x, s.pointer.y);
    if (s.hits(glass)) kick += 9;
    for (const l of [...first.list, ...second.list]) l.speed += (Math.random() - 0.5) * 9;
  });

  const late = calm || performance.now() > 1500;
  let turn = 0.5, tiltX = 0, tiltY = 0, t0 = null;
  const swing = (word, dt, o, intro, dir) => {
    const depth = (s.camera.position.z - word.z) / s.camera.position.z, mid = (word.list.length - 1) / 2;
    const px = (s.pointer.x * s.viewW * depth) / 2, py = (s.pointer.y * s.viewH * depth) / 2;
    for (const l of word.list) {
      const near = s.pointer.inside ? Math.exp(-(((px - l.home.x) / 0.8) ** 2 + ((py - l.home.y) / 0.9) ** 2)) : 0;
      l.speed += near * s.pointer.vx * 34 * dt - l.turn * 46 * dt - l.speed * 3.4 * dt;
      l.turn = Math.max(-0.95, Math.min(0.95, l.turn + l.speed * dt));
      const drop = 1 - out3(clamp01(intro * 1.9 - 0.25 - l.i * 0.1)), side = l.i - mid;
      l.mesh.position.set(l.home.x + side * o * 1.1, l.home.y + dir * o * (2.4 + Math.abs(side) * 0.35) + dir * drop * 0.5, l.home.z + o * (dir > 0 ? 1.5 : 3));
      l.mesh.rotation.set((dir > 0 ? -1.57 : 1.57) * drop, l.turn, -side * dir * o * 0.22);
      l.mesh.visible = drop < 0.995;
    }
  };

  s.update = (dt, now) => {
    t0 ??= now;
    const p = calm ? 0 : track(section), intro = late ? 1 : clamp01((now - t0) / 1.9);
    const o = ease(span(p, 0.02, 0.55)), into = ease(span(p, 0.06, 0.74));
    s.renderer.getDrawingBufferSize(uniforms.screen.value);
    uniforms.reveal.value = intro * (1 - 0.6 * span(p, 0.26, 0.6));
    if (!calm) brush.step(dt, s.pointer, s.w / s.h);

    // planes sit at real depths, sized so they line up from the resting camera
    const fitTo = (m, extra) => {
      const depth = (10 - m.position.z) / 10;
      m.scale.set(frame.w * depth * extra, frame.h * depth * extra, 1);
      m.position.y = frame.y * depth * extra;
    };
    fitTo(hills, 1.07 + o * 0.12);
    person.position.z = -0.3; fitTo(person, 1); person.position.z = -0.3 + o * 2.6; person.position.y -= o * 0.55;
    s.camera.position.x = damp(s.camera.position.x, calm ? 0 : s.pointer.x * 0.26 * (1 - into), 3, dt);
    s.camera.position.y = damp(s.camera.position.y, calm ? 0 : s.pointer.y * 0.1 * (1 - into), 3, dt);
    swing(first, dt, o, intro, 1); swing(second, dt, o, intro, -1);

    kick *= Math.exp(-1.6 * dt);
    if (!calm) turn += dt * (0.16 + kick);
    tiltX = damp(tiltX, s.pointer.y * 0.16, 3, dt);
    tiltY = damp(tiltY, s.pointer.x * 0.35, 3, dt);
    glass.rotation.set(tiltX, turn + s.drag + tiltY + into * 4.2, -0.2 * (1 - into));
    const settle = out3(intro), mix = (a, b) => a + (b - a) * into;
    glass.position.set(mix(home.x + (1 - settle) * 2.5, 0), mix(home.y + (calm ? 0 : Math.sin(now * 0.6) * 0.05), 0), mix(2, 6.9));
    glass.scale.setScalar(mix(home.k, 1.25));
  };
  s.start();
  document.documentElement.classList.add('gl');
}
