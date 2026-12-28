import * as THREE from 'three';
import { stage, painter, damp, calm, clamp01 } from './scene-core.js';

// Six ridges receding into mist, printed in ordered dither between neighbouring tones of one orange ramp.
// Composition after "Mountain Footer with Dithered Ridges" by Kedhareswer Naidu (21st.dev); this code is our own.
const TONES = ['#f0ece3', '#f9d3bd', '#ffa57d', '#ff5a2a', '#c23a10', '#6b1d0a', '#1c0a06'];

export async function ridges(canvas) {
  const s = stage(canvas, { fov: 28, z: 10, background: 0xf0ece3 }), brush = painter(), box = canvas.parentElement;
  const u = {
    trail: { value: brush.tex }, screen: { value: new THREE.Vector2(1, 1) }, cell: { value: 4 }, time: { value: 0 },
    rise: { value: calm ? 1 : 0 }, look: { value: 0 }, tones: { value: TONES.map((c) => new THREE.Color(c)) },
  };
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: u, depthTest: false, toneMapped: false,
    vertexShader: 'void main(){ gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: `
      uniform sampler2D trail; uniform vec2 screen; uniform float cell, time, rise, look; uniform vec3 tones[7];
      float hash(float n){ return fract(sin(n*127.1)*43758.5453); }
      float hash2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float n1(float x){ float i=floor(x), f=x-i; f=f*f*(3.-2.*f); return mix(hash(i),hash(i+1.),f); }
      float n2(vec2 p){ vec2 i=floor(p), f=p-i; f=f*f*(3.-2.*f);
        return mix(mix(hash2(i),hash2(i+vec2(1,0)),f.x),mix(hash2(i+vec2(0,1)),hash2(i+vec2(1,1)),f.x),f.y); }
      float bayer2(vec2 a){ a=floor(a); return fract(a.x*.5+a.y*a.y*.75); }
      float bayer8(vec2 a){ return (bayer2(a*.25)*.25+bayer2(a*.5))*.25+bayer2(a)+.0078; }
      // skyline of one ridge: long slopes, a few real peaks, a little rock
      float line(float x, float a){
        float q=x*mix(1.5,.95,a)+a*37.3;
        float peak=1.-abs(2.*n1(q*1.15+4.)-1.);
        float h=n1(q*.8)*.55+peak*peak*.5+n1(q*3.1)*.12+n1(q*8.)*.035;
        return mix(.8,.2,a)+(h-.55)*mix(.2,.48,a)-(1.-rise)*mix(.12,.5,a);
      }
      void main(){
        vec2 id=floor(gl_FragCoord.xy/cell), at=(id+.5)*cell/screen;
        float touch=smoothstep(.05,1.,texture2D(trail,at).r)*.8, wide=screen.x/screen.y, t=0., far=1.;
        for(int i=0;i<6;i++){
          float a=float(i)/5., x=(at.x-.5)*wide+look*mix(.01,.09,a);
          float h=line(x,a), down=h-at.y;
          if(i==0) far=h;
          if(down<0.) continue;
          float slope=clamp((line(x+.035,a)-line(x-.035,a))/.07,-1.,1.);
          float fold=n2(vec2((x+down*slope*.8)*mix(9.,5.,a),down*3.)+a*19.)-.5;   // gullies running down the face
          float face=mix(.3,.8,a)+slope*.3*exp(-down*5.)+fold*mix(.12,.3,a);              // lit from the left
          float drift=n2(vec2(x*2.2-time*.05*(1.+a),at.y*4.+a*9.))-.5;
          float mist=smoothstep(.0,mix(.13,.3,a),down+drift*.09)*(1.-touch);
          t=i==5?face+down*.7:mix(face,mix(.03,.3,a),mist);
        }
        if(at.y>far) t=max(0.,.075-(at.y-far)*.45);                             // paper, with the last few dots
        float v=clamp(t,0.,.999)*6., lo=floor(v);
        int k=int(lo+step(bayer8(id),v-lo));
        vec3 col=tones[0];
        for(int i=1;i<7;i++) if(i==k) col=tones[i];
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
  }));
  plane.frustumCulled = false;
  s.scene.add(plane);
  s.onResize = () => {
    const b = u.screen.value; s.renderer.getDrawingBufferSize(b);
    u.cell.value = Math.max(2, Math.round(((s.w < 860 ? 3 : 4) * b.x) / s.w)); // whole device pixels keep every square crisp
  };
  if (!calm) box.addEventListener('click', () => brush.ring(s.pointer.x, s.pointer.y));
  s.update = (dt, now) => {
    if (calm) return;
    const r = box.getBoundingClientRect(), k = clamp01((innerHeight - r.top) / (r.height * 0.95));
    u.rise.value = damp(u.rise.value, 1 - (1 - k) ** 2, 5, dt);
    u.look.value = damp(u.look.value, s.pointer.x, 2.5, dt);
    u.time.value = now; brush.step(dt, s.pointer, s.w / s.h);
  };
  s.start();
  canvas.classList.add('on');
}
