// Grau Urbano — jogo 3D de empinar moto numa cidade.
// Tudo é gerado por código: cidade, texturas, motos, trânsito e som.
import * as THREE from './three.module.min.js';

const $ = id => document.getElementById(id);
const PI = Math.PI, V3 = THREE.Vector3;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
let seed = 20261218;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const rr = (a, b) => a + rnd() * (b - a), ri = (a, b) => Math.floor(rr(a, b + 1)), pick = a => a[Math.floor(rnd() * a.length)];
const store = {
  get(k, d) { try { const v = localStorage.getItem('grau-urbano:' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('grau-urbano:' + k, JSON.stringify(v)); } catch (e) { } }
};

/* ---------------- motor gráfico ---------------- */
const mobile = matchMedia('(pointer:coarse)').matches;
const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.5 : 1.75));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, 1, 0.15, 1600);
const ANISO = Math.min(8, renderer.capabilities.getMaxAnisotropy());

/* ---------------- texturas desenhadas em canvas ---------------- */
function draw(w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); return c; }
function tex(c, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = ANISO; return t;
}
function grain(g, w, h, amt) {
  const im = g.getImageData(0, 0, w, h), d = im.data;
  for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - .5) * amt; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  g.putImageData(im, 0, 0);
}
function blotches(g, w, h, n, dark = .07, light = .04) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = Math.random() < .55 ? `rgba(0,0,0,${dark})` : `rgba(255,255,255,${light})`;
    g.beginPath(); g.ellipse(Math.random() * w, Math.random() * h, 8 + Math.random() * 60, 6 + Math.random() * 28, Math.random() * PI, 0, PI * 2); g.fill();
  }
}
function cracks(g, w, h, n) {
  g.strokeStyle = 'rgba(18,18,18,.45)'; g.lineWidth = 1.3;
  for (let i = 0; i < n; i++) {
    let x = Math.random() * w, y = Math.random() * h; g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 7; k++) { x += (Math.random() - .5) * 46; y += (Math.random() - .5) * 46; g.lineTo(x, y); }
    g.stroke();
  }
}
const asphaltBase = (g, w, h) => { g.fillStyle = '#3c3d40'; g.fillRect(0, 0, w, h); };
const asphaltWear = (g, w, h) => { blotches(g, w, h, 40); cracks(g, w, h, 5); grain(g, w, h, 26); };

// rua: 512 px = 14 m de largura, 12 m de comprimento
const texRoad = tex(draw(512, 512, (g, w, h) => {
  asphaltBase(g, w, h);
  const px = w / 14;
  g.fillStyle = 'rgba(232,232,226,.85)';
  g.fillRect(.35 * px, 0, .15 * px, h); g.fillRect(w - .5 * px, 0, .15 * px, h);
  g.fillStyle = 'rgba(236,184,36,.9)';
  for (const y of [0, 256]) { g.fillRect(w / 2 - 9, y, 5, 128); g.fillRect(w / 2 + 4, y, 5, 128); }
  asphaltWear(g, w, h);
}));
const texInter = tex(draw(512, 512, (g, w, h) => { asphaltBase(g, w, h); asphaltWear(g, w, h); }));
const texZebra = tex(draw(512, 128, (g, w, h) => {
  const px = w / 14; g.fillStyle = 'rgba(238,238,232,.95)';
  for (let x = px * .8; x < w - px * .6; x += px) g.fillRect(x, 6, px * .5, h - 12);
  for (let i = 0; i < 500; i++) g.clearRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 5, 2 + Math.random() * 4);
}));
// calçada de ladrilhos: 512 px = 2 m
const texSide = tex(draw(512, 512, (g, w, h) => {
  const t = 128;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const v = 172 + Math.random() * 22; g.fillStyle = `rgb(${v},${v - 4},${v - 12})`; g.fillRect(i * t, j * t, t, t);
  }
  g.strokeStyle = 'rgba(60,55,50,.55)'; g.lineWidth = 3;
  for (let k = 0; k <= 4; k++) { g.beginPath(); g.moveTo(k * t, 0); g.lineTo(k * t, h); g.stroke(); g.beginPath(); g.moveTo(0, k * t); g.lineTo(w, k * t); g.stroke(); }
  blotches(g, w, h, 18, .06, .03); cracks(g, w, h, 2); grain(g, w, h, 20);
}));
const texGrass = tex(draw(512, 512, (g, w, h) => {
  g.fillStyle = '#4c7a30'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 4000; i++) {
    g.fillStyle = Math.random() < .5 ? 'rgba(30,60,15,.35)' : 'rgba(150,190,80,.25)';
    g.fillRect(Math.random() * w, Math.random() * h, 1.5, 4 + Math.random() * 5);
  }
  blotches(g, w, h, 20, .08, .05); grain(g, w, h, 24);
}));
const texRoof = tex(draw(256, 256, (g, w, h) => { g.fillStyle = '#8c8a85'; g.fillRect(0, 0, w, h); blotches(g, w, h, 25, .1, .05); grain(g, w, h, 26); }));
const texTelha = tex(draw(256, 256, (g, w, h) => {
  g.fillStyle = '#b0502c'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 24) {
    const gr = g.createLinearGradient(0, y, 0, y + 24); gr.addColorStop(0, 'rgba(255,190,150,.18)'); gr.addColorStop(1, 'rgba(60,15,5,.35)');
    g.fillStyle = gr; g.fillRect(0, y, w, 24);
    for (let x = (y / 24 % 2) * 16; x < w; x += 32) { g.fillStyle = 'rgba(70,20,8,.25)'; g.fillRect(x, y, 2, 24); }
  }
  blotches(g, w, h, 14, .12, .04); grain(g, w, h, 18);
}));
const texPark = tex(draw(512, 512, (g, w, h) => {
  asphaltBase(g, w, h); g.fillStyle = 'rgba(235,235,230,.85)';
  const st = w / 4;
  for (let i = 0; i <= 4; i++) { g.fillRect(i * st - 3, 0, 6, h * .26); g.fillRect(i * st - 3, h * .74, 6, h * .26); }
  asphaltWear(g, w, h);
}));
const texCourt = tex(draw(512, 288, (g, w, h) => {
  g.fillStyle = '#356f8c'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#2f7a55'; g.fillRect(20, 20, w - 40, h - 40);
  g.strokeStyle = '#f2f2ee'; g.lineWidth = 5;
  g.strokeRect(20, 20, w - 40, h - 40); g.beginPath(); g.moveTo(w / 2, 20); g.lineTo(w / 2, h - 20); g.stroke();
  g.beginPath(); g.arc(w / 2, h / 2, 40, 0, PI * 2); g.stroke();
  g.strokeRect(20, h / 2 - 60, 70, 120); g.strokeRect(w - 90, h / 2 - 60, 70, 120);
  grain(g, w, h, 16);
}), true);
const texGround = tex(draw(256, 256, (g, w, h) => { g.fillStyle = '#4c4b47'; g.fillRect(0, 0, w, h); blotches(g, w, h, 30, .1, .05); grain(g, w, h, 28); }));
const texPlate = tex(draw(256, 96, (g, w, h) => {
  g.fillStyle = '#f4f4f0'; g.fillRect(0, 0, w, h); g.fillStyle = '#1d4fa3'; g.fillRect(0, 0, w, 22);
  g.fillStyle = '#fff'; g.font = 'bold 16px Arial'; g.textAlign = 'center'; g.fillText('GRAU URBANO', w / 2, 17);
  g.fillStyle = '#111'; g.font = 'bold 50px Arial'; g.fillText('GRU2U26', w / 2, 80);
}));

// fachadas: 4 x 4 janelas por textura; o mapa "emi" tem as janelas acesas à noite
function facade(kind, wall) {
  const S = 512, c = S / 4;
  const emi = draw(S, S, g => { g.fillStyle = '#000'; g.fillRect(0, 0, S, S); });
  const ge = emi.getContext('2d');
  const map = draw(S, S, g => {
    g.fillStyle = wall; g.fillRect(0, 0, S, S);
    if (kind === 'predio') { g.strokeStyle = 'rgba(0,0,0,.05)'; g.lineWidth = 1; for (let k = 0; k < S; k += 12) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, S); g.stroke(); g.beginPath(); g.moveTo(0, k); g.lineTo(S, k); g.stroke(); } }
    grain(g, S, S, kind === 'torre' ? 6 : 16);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
      const x = i * c, y = j * c, lit = Math.random() < (kind === 'casa' ? .45 : .4);
      const warm = Math.random() < .7 ? '#e9a95c' : '#9fb0d0';
      if (kind === 'casa') {
        const gr = g.createLinearGradient(0, y + c * .78, 0, y + c); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(50,35,20,.2)');
        g.fillStyle = gr; g.fillRect(x, y + c * .78, c, c * .22);
        const ww = c * .46, wh = c * .42, wx = x + (c - ww) / 2, wy = y + c * .24;
        g.fillStyle = '#efebe2'; g.fillRect(wx - 6, wy - 6, ww + 12, wh + 12);
        g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(wx - 10, wy + wh + 6, ww + 20, 7);
        const gg = g.createLinearGradient(wx, wy, wx + ww, wy + wh); gg.addColorStop(0, '#46586a'); gg.addColorStop(1, '#1a2129');
        g.fillStyle = gg; g.fillRect(wx, wy, ww, wh);
        if (lit) { ge.fillStyle = warm; ge.fillRect(wx, wy, ww, wh); }
        for (const ctx of [g, ge]) {
          ctx.strokeStyle = ctx === g ? '#262626' : '#000'; ctx.lineWidth = 3;
          for (let k = 1; k < 6; k++) { const xx = wx + ww * k / 6; ctx.beginPath(); ctx.moveTo(xx, wy); ctx.lineTo(xx, wy + wh); ctx.stroke(); }
          ctx.beginPath(); ctx.moveTo(wx, wy + wh / 2); ctx.lineTo(wx + ww, wy + wh / 2); ctx.stroke();
        }
      } else if (kind === 'predio') {
        g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(x, y + c - 12, c, 12);
        const ww = c * .66, wh = c * .5, wx = x + (c - ww) / 2, wy = y + c * .2;
        g.fillStyle = '#9ba1a6'; g.fillRect(wx - 4, wy - 4, ww + 8, wh + 8);
        const gg = g.createLinearGradient(wx, wy, wx + ww * .6, wy + wh); gg.addColorStop(0, '#6f8597'); gg.addColorStop(.45, '#2f3d4a'); gg.addColorStop(1, '#222c35');
        g.fillStyle = gg; g.fillRect(wx, wy, ww, wh);
        if (Math.random() < .35) { g.fillStyle = Math.random() < .5 ? 'rgba(230,215,190,.8)' : 'rgba(170,190,210,.7)'; g.fillRect(wx + 2, wy + 2, ww * .3, wh - 4); }
        g.fillStyle = '#9ba1a6'; g.fillRect(wx + ww / 2 - 2, wy, 4, wh);
        if (lit) { ge.fillStyle = warm; ge.fillRect(wx, wy, ww, wh); ge.fillStyle = '#000'; ge.fillRect(wx + ww / 2 - 2, wy, 4, wh); }
        if (Math.random() < .3) { g.fillStyle = '#d9d9d4'; g.fillRect(wx + ww + 2, wy + wh - 8, 26, 22); g.fillStyle = '#888'; for (let k = 0; k < 4; k++) g.fillRect(wx + ww + 5, wy + wh - 4 + k * 4, 20, 1.5); }
      } else {
        const sp = c * .22;
        for (let p = 0; p < 2; p++) {
          const px = x + p * c / 2, v = .75 + Math.random() * .5;
          const gg = g.createLinearGradient(px, y, px + c / 2, y + c - sp);
          gg.addColorStop(0, `rgba(${200 * v | 0},${220 * v | 0},${235 * v | 0},.35)`); gg.addColorStop(1, 'rgba(0,0,0,.15)');
          g.fillStyle = gg; g.fillRect(px, y, c / 2, c - sp);
          if (lit && Math.random() < .8) { ge.fillStyle = warm; ge.fillRect(px + 2, y + 2, c / 2 - 4, c - sp - 4); }
        }
        g.fillStyle = 'rgba(10,14,18,.55)'; g.fillRect(x, y + c - sp, c, sp);
        g.fillStyle = 'rgba(200,205,210,.7)'; g.fillRect(x, y, 3, c); g.fillRect(x + c / 2, y, 2, c); g.fillRect(x, y + c - sp, c, 2);
      }
    }
  });
  return { map: tex(map), emi: tex(emi) };
}

// lojas no térreo: 2 lojas por textura (10 m x 4,2 m)
const SHOPS = ['PADARIA', 'FARMÁCIA', 'AÇAÍ', 'LANCHES', 'MERCADO', 'OFICINA', 'SALÃO', 'PIZZARIA', 'LOTÉRICA', 'PET SHOP', 'BARBEARIA', 'PASTELARIA', 'ÓTICA', 'CHAVEIRO', 'SORVETES', 'BAZAR'];
const SIGNC = ['#c8102e', '#1f5fbf', '#f2b705', '#1d8f4e', '#e8641b', '#6b2fa3', '#111111', '#f4f4f0'];
function shopTex() {
  const W = 512, H = 256, emi = draw(W, H, g => { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); }), ge = emi.getContext('2d');
  const map = draw(W, H, g => {
    g.fillStyle = '#cfc8bb'; g.fillRect(0, 0, W, H);
    for (let s = 0; s < 2; s++) {
      const x = s * 256, bg = SIGNC[Math.floor(Math.random() * SIGNC.length)], name = SHOPS[Math.floor(Math.random() * SHOPS.length)];
      const light = bg === '#f4f4f0' || bg === '#f2b705';
      g.fillStyle = bg; g.fillRect(x + 8, 10, 240, 58);
      g.fillStyle = light ? '#1a1a1a' : '#fff'; g.font = '40px Anton, Impact, Arial Black, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(name, x + 128, 41, 220);
      ge.fillStyle = bg === '#111111' ? '#ffffff' : bg; ge.fillRect(x + 8, 10, 240, 58);
      ge.fillStyle = light ? '#000' : '#fff'; ge.font = g.font; ge.textAlign = 'center'; ge.textBaseline = 'middle'; ge.fillText(name, x + 128, 41, 220);
      if (Math.random() < .5) {
        const half = Math.random() < .4;
        g.fillStyle = '#141414'; g.fillRect(x + 14, 78, 228, 178);
        const top = half ? 78 : 78, bot = half ? 170 : 256;
        const gr = g.createLinearGradient(0, top, 0, bot); gr.addColorStop(0, '#a9adb0'); gr.addColorStop(1, '#7b8084');
        g.fillStyle = gr; g.fillRect(x + 14, top, 228, bot - top);
        g.fillStyle = 'rgba(0,0,0,.25)'; for (let y = top; y < bot; y += 7) g.fillRect(x + 14, y, 228, 2);
        if (half) { ge.fillStyle = '#d9b77a'; ge.fillRect(x + 14, 170, 228, 86); }
      } else {
        g.fillStyle = '#2a2f33'; g.fillRect(x + 14, 78, 228, 178);
        for (let r = 0; r < 4; r++) for (let k = 0; k < 9; k++) {
          g.fillStyle = `hsl(${Math.random() * 360},55%,${45 + Math.random() * 20}%)`; g.fillRect(x + 22 + k * 24, 96 + r * 38, 18, 26);
        }
        g.fillStyle = 'rgba(190,215,230,.18)'; g.fillRect(x + 14, 78, 228, 178);
        g.fillStyle = '#55595c'; g.fillRect(x + 126, 78, 5, 178); g.fillRect(x + 14, 78, 228, 5);
        ge.fillStyle = '#d9c39a'; ge.fillRect(x + 14, 78, 228, 178); ge.fillStyle = '#000'; ge.fillRect(x + 126, 78, 5, 178);
      }
      g.fillStyle = '#b8b0a2'; g.fillRect(x, 0, 8, H); g.fillRect(x + 248, 0, 8, H);
    }
    grain(g, W, H, 12);
  });
  return { map: tex(map), emi: tex(emi) };
}

/* ---------------- materiais ---------------- */
const std = o => new THREE.MeshStandardMaterial(o);
const flat = m => (m.userData.flat = true, m);
const M = {
  road: flat(std({ map: texRoad, roughness: .93 })),
  inter: flat(std({ map: texInter, roughness: .93 })),
  zebra: flat(std({ map: texZebra, roughness: .9, alphaTest: .5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })),
  side: flat(std({ map: texSide, roughness: .95 })),
  grass: flat(std({ map: texGrass, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })),
  park: flat(std({ map: texPark, roughness: .93, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })),
  court: flat(std({ map: texCourt, roughness: .8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })),
  path: flat(std({ map: texSide, roughness: .95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })),
  ground: flat(std({ map: texGround, roughness: 1 })),
  roof: std({ map: texRoof, roughness: .95 }),
  telha: std({ map: texTelha, roughness: .8 }),
  concrete: std({ color: 0xa9a59c, roughness: .9 }),
  tank: std({ color: 0x2c6cc4, roughness: .55 }),
  metal: std({ color: 0x8a9096, roughness: .45, metalness: .7 }),
  pole: std({ color: 0x8d9094, roughness: .7, metalness: .3 }),
  lamp: std({ color: 0x222222, emissive: 0xffd8a0, emissiveIntensity: .3, roughness: .5 }),
  trunk: std({ color: 0x5a4330, roughness: 1 }),
  leaf: std({ color: 0xffffff, roughness: .9, flatShading: true }),
  wood: std({ color: 0x8a5a34, roughness: .85 }),
  water: std({ color: 0x2b6f88, roughness: .05, metalness: .3 }),
  white: std({ color: 0xeeeeea, roughness: .6 }),
  glass: new THREE.MeshPhysicalMaterial({ color: 0x0d1418, roughness: .08, metalness: .4, clearcoat: 1 }),
  rubber: std({ color: 0x141414, roughness: .92 }),
  black: std({ color: 0x1b1c1e, roughness: .55 }),
  head: std({ color: 0xfff6e0, emissive: 0xfff2d0, emissiveIntensity: .3, roughness: .2 }),
  tail: std({ color: 0x8a0d0d, emissive: 0xff1a1a, emissiveIntensity: .3, roughness: .3 }),
  pool: new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffb35c, opacity: 0, fog: true,
    polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }),
  wire: new THREE.LineBasicMaterial({ color: 0x151515 })
};
M.pool.map = tex(draw(128, 128, (g, w) => { const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.5, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); }));
const PAINTS = ['#e9e9e6', '#1d1e21', '#9aa0a6', '#7b1418', '#1e3f78', '#c9c4b8', '#2f4b3a', '#d8a019', '#5e6268', '#b9301f'].map(c =>
  new THREE.MeshPhysicalMaterial({ color: c, roughness: .35, metalness: .45, clearcoat: 1, clearcoatRoughness: .12 }));

const facadeMats = { casa: [], predio: [], torre: [] }, shopMats = [];
const FAC = {
  casa: ['#e7a77c', '#f1d17a', '#a9d4b8', '#efebe2', '#c6b5e2', '#8fc0e2', '#e58c86'],
  predio: ['#d8ccb6', '#c5c0b6', '#b3a28c', '#e4ddcf', '#9ea6ac'],
  torre: ['#2b4658', '#34544c', '#232d3b', '#475565']
};

/* ---------------- céu, luzes e horário ---------------- */
const skyU = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, gnd: { value: new THREE.Color() },
  sunDir: { value: new V3() }, sunCol: { value: new THREE.Color() }, night: { value: 0 } };
const skyMat = new THREE.ShaderMaterial({
  uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: 'varying vec3 vP;void main(){vP=position;vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=p.xyww;}',
  fragmentShader: `uniform vec3 top,hor,gnd,sunCol,sunDir;uniform float night;varying vec3 vP;
float h(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,45.164)))*43758.5453);}
void main(){vec3 d=normalize(vP);float y=d.y;
vec3 c=y>0.?mix(hor,top,pow(y,.5)):mix(hor,gnd,pow(min(-y*3.,1.),.5));
float s=max(dot(d,normalize(sunDir)),0.);
c+=sunCol*(pow(s,1400.)*8.+pow(s,30.)*.5+pow(s,5.)*.15);
if(night>0.&&y>0.){vec3 q=floor(d*380.);float st=step(.9975,h(q));c+=vec3(st)*night*smoothstep(.02,.3,y)*(.4+.6*h(q+1.));}
gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(1200, 32, 16), skyMat);
sky.frustumCulled = false; sky.renderOrder = -1; scene.add(sky);

const sun = new THREE.DirectionalLight(0xffffff, 3);
sun.castShadow = true;
{ const s = mobile ? 1024 : 2048, c = sun.shadow.camera; sun.shadow.mapSize.set(s, s); c.left = -48; c.right = 48; c.top = 48; c.bottom = -48; c.near = 1; c.far = 320; }
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05;
scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, .5); scene.add(hemi);
scene.fog = new THREE.Fog(0xffffff, 70, 650);
const sunDir = new V3();
const pmrem = new THREE.PMREMGenerator(renderer);
let envRT = null;

const TIMES = {
  tarde: { top: '#3d6db3', hor: '#f0bd8e', gnd: '#5c534b', sun: '#ffcf96', sunI: 3.3, dir: [-.55, .22, -.8], hs: '#b8cff0', hg: '#5e5040', hi: .5,
    env: .7, fog: '#dcb38e', fn: 80, ff: 680, exp: 1, night: 0, win: 0, shop: .22, lamp: .3, head: .3, pool: 0, bike: 0 },
  noite: { top: '#02050d', hor: '#1d2236', gnd: '#08090c', sun: '#a8bbff', sunI: .38, dir: [.35, .75, .3], hs: '#3a4a72', hg: '#100e0c', hi: .2,
    env: .3, fog: '#151a28', fn: 40, ff: 460, exp: 1.15, night: 1, win: .85, shop: 1.05, lamp: 4, head: 3, pool: .55, bike: 1 }
};
function applyTime(name) {
  const t = TIMES[name];
  skyU.top.value.set(t.top); skyU.hor.value.set(t.hor); skyU.gnd.value.set(t.gnd); skyU.sunCol.value.set(t.sun); skyU.night.value = t.night;
  sunDir.set(...t.dir).normalize(); skyU.sunDir.value.copy(sunDir);
  sun.color.set(t.sun); sun.intensity = t.sunI;
  hemi.color.set(t.hs); hemi.groundColor.set(t.hg); hemi.intensity = t.hi;
  scene.fog.color.set(t.fog); scene.fog.near = t.fn; scene.fog.far = t.ff;
  renderer.toneMappingExposure = t.exp;
  for (const k in facadeMats) for (const m of facadeMats[k]) m.emissiveIntensity = t.win;
  for (const m of shopMats) m.emissiveIntensity = t.shop;
  M.lamp.emissiveIntensity = t.lamp; M.head.emissiveIntensity = t.head; M.tail.emissiveIntensity = t.head * .8; M.pool.opacity = t.pool;
  if (bike) { bike.light.intensity = t.bike * 60; bike.headMat.emissiveIntensity = t.head * 1.5 + .5; }
  const s = new THREE.Scene(); s.add(new THREE.Mesh(sky.geometry, skyMat));
  if (envRT) envRT.dispose();
  envRT = pmrem.fromScene(s, .02); scene.environment = envRT.texture; scene.environmentIntensity = t.env;
}

/* ---------------- junção de geometrias (poucas chamadas de desenho) ---------------- */
const batches = new Map(), nonIdx = new WeakMap();
const _v = new V3(), _n = new V3(), _nm = new THREE.Matrix3();
function batch(geo, mats, mat4) {
  let g = nonIdx.get(geo); if (!g) { g = geo.index ? geo.toNonIndexed() : geo; nonIdx.set(geo, g); }
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  _nm.getNormalMatrix(mat4);
  const groups = g.groups.length ? g.groups : [{ start: 0, count: p.count, materialIndex: 0 }];
  for (const gr of groups) {
    const mat = Array.isArray(mats) ? mats[gr.materialIndex] : mats;
    let b = batches.get(mat); if (!b) { b = { p: [], n: [], u: [] }; batches.set(mat, b); }
    for (let i = gr.start; i < gr.start + gr.count; i++) {
      _v.fromBufferAttribute(p, i).applyMatrix4(mat4); b.p.push(_v.x, _v.y, _v.z);
      _n.fromBufferAttribute(n, i).applyMatrix3(_nm).normalize(); b.n.push(_n.x, _n.y, _n.z);
      b.u.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0);
    }
  }
}
function flush() {
  for (const [mat, b] of batches) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2));
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = !mat.userData.flat; m.matrixAutoUpdate = false;
    scene.add(m);
  }
  batches.clear();
}
const _q = new THREE.Quaternion(), _up = new V3(0, 1, 0);
function m4(x, y, z, ry = 0, sx = 1, sy = 1, sz = 1) { return new THREE.Matrix4().compose(new V3(x, y, z), _q.setFromAxisAngle(_up, ry), new V3(sx, sy, sz)); }
function scaleUV(geo, from, to, su, sv, ou = 0, ov = 0) {
  const uv = geo.attributes.uv; for (let i = from; i < to; i++) uv.setXY(i, uv.getX(i) * su + ou, uv.getY(i) * sv + ov);
}
function plane(w, d, su = 1, sv = 1) { const g = new THREE.PlaneGeometry(w, d).rotateX(-PI / 2); scaleUV(g, 0, 4, su, sv); return g; }

/* ---------------- colisões ---------------- */
const GRID = 12, grid = new Map(); let stamp = 0;
function gAdd(o) {
  const x0 = Math.floor((o.t === 'b' ? o.minx : o.x - o.r) / GRID), x1 = Math.floor((o.t === 'b' ? o.maxx : o.x + o.r) / GRID);
  const z0 = Math.floor((o.t === 'b' ? o.minz : o.z - o.r) / GRID), z1 = Math.floor((o.t === 'b' ? o.maxz : o.z + o.r) / GRID);
  o.s = 0;
  for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) { const k = i * 4096 + j; let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(o); }
}
const box = (minx, maxx, minz, maxz) => gAdd({ t: 'b', minx, maxx, minz, maxz });
const circ = (x, z, r) => gAdd({ t: 'c', x, z, r });
function near(x, z) {
  stamp++; const out = [], ci = Math.floor(x / GRID), cj = Math.floor(z / GRID);
  for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) {
    const a = grid.get(i * 4096 + j); if (a) for (const o of a) if (o.s !== stamp) { o.s = stamp; out.push(o); }
  }
  return out;
}

/* ---------------- cidade ---------------- */
const RW = 14, BS = 56, CELL = 70, N = 6, HALF = N * CELL / 2 + RW / 2, SW = 4, LIM = HALF + 3.3, LANE = 3.2;
const rc = i => -HALF + RW / 2 + i * CELL;
const local = v => ((v + HALF) % CELL + CELL) % CELL;
const onBlock = (x, z) => Math.abs(x) <= HALF && Math.abs(z) <= HALF && (local(x) >= RW || local(z) >= RW);
function interAt(x, z) {
  if (Math.abs(x) > HALF || Math.abs(z) > HALF || local(x) >= RW || local(z) >= RW) return null;
  return Math.floor((x + HALF) / CELL) * 16 + Math.floor((z + HALF) / CELL);
}
const SPECIAL = { '3,2': 'praca', '1,4': 'estac', '4,4': 'quadra' };
const lamps = [], trees = [], wires = [];

const G = {
  box: new THREE.BoxGeometry(1, 1, 1),
  side: (() => { const g = new THREE.BoxGeometry(BS, .16, BS); scaleUV(g, 0, 24, BS / 2, BS / 2); return g; })(),
  road: plane(RW, BS, 1, BS / 12),
  inter: plane(RW, RW),
  zebra: plane(RW, 3.5),
  tank: new THREE.CylinderGeometry(.75, .65, 1, 14),
  lid: new THREE.CylinderGeometry(.8, .8, .12, 14),
  cone: new THREE.ConeGeometry(1, 1, 4, 1, false, PI / 4)
};
function facadeBox(w, h, d, floors, bay) {
  const g = new THREE.BoxGeometry(w, h, d);
  const nu = l => Math.max(1, Math.round(l / bay)) / 4, ou = Math.floor(Math.random() * 4) / 4, ov = Math.floor(Math.random() * 4) / 4;
  scaleUV(g, 0, 8, nu(d), floors / 4, ou, ov); scaleUV(g, 16, 24, nu(w), floors / 4, ou, ov); scaleUV(g, 8, 16, w / 4, d / 4);
  return g;
}
function shopBox(w, h, d) {
  const g = new THREE.BoxGeometry(w, h, d), nu = l => Math.max(1, Math.round(l / 5)) / 2, ou = Math.random() < .5 ? .5 : 0;
  scaleUV(g, 0, 8, nu(d), 1, ou, 0); scaleUV(g, 16, 24, nu(w), 1, ou, 0); scaleUV(g, 8, 16, w / 4, d / 4);
  return g;
}
function caixa(x, y, z) {
  batch(G.box, M.concrete, m4(x, y + .3, z, 0, 1.4, .6, 1.4));
  batch(G.tank, M.tank, m4(x, y + 1.1, z)); batch(G.lid, M.tank, m4(x, y + 1.64, z));
}
function building(x0, x1, z0, z1, type) {
  const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  let base = 0;
  if (type !== 'casa') {
    const sm = pick(shopMats);
    batch(shopBox(w, 4.2, d), [sm, sm, M.roof, M.roof, sm, sm], m4(cx, 2.1, cz)); base = 4.2;
  }
  const floors = type === 'casa' ? (rnd() < .55 ? 1 : 2) : type === 'predio' ? ri(3, 10) : ri(12, 26);
  const fh = type === 'torre' ? 3.4 : 3.1, h = floors * fh;
  const mat = pick(facadeMats[type]), ins = type === 'torre' ? .7 : type === 'predio' ? .15 : 0;
  const bw = w - 2 * ins, bd = d - 2 * ins;
  batch(facadeBox(bw, h, bd, floors, type === 'casa' ? 3.6 : type === 'predio' ? 3.3 : 3), [mat, mat, M.roof, M.roof, mat, mat], m4(cx, base + h / 2, cz));
  const top = base + h;
  if (type === 'casa') {
    if (rnd() < .5) batch(G.cone, M.telha, m4(cx, top + 1, cz, 0, bw * .76, 2, bd * .76));
    else { caixa(cx + rr(-bw / 4, bw / 4), top, cz + rr(-bd / 4, bd / 4)); batch(G.box, mat, m4(cx, top + .35, cz, 0, bw, .7, bd)); }
  } else if (type === 'predio') {
    batch(G.box, M.concrete, m4(cx, top + 1.3, cz, 0, Math.min(4, bw * .4), 2.6, Math.min(3.5, bd * .4)));
    caixa(cx + Math.min(4, bw * .4) / 2 + 1.2, top, cz);
    batch(G.box, M.concrete, m4(cx, top + .45, cz, 0, bw + .1, .9, bd + .1));
  } else {
    for (const [px, pz, sx, sz] of [[0, -bd / 2, bw, .3], [0, bd / 2, bw, .3], [-bw / 2, 0, .3, bd], [bw / 2, 0, .3, bd]])
      batch(G.box, M.concrete, m4(cx + px, top + .6, cz + pz, 0, sx, 1.2, sz));
    batch(G.box, M.concrete, m4(cx, top + 1.5, cz, 0, bw * .35, 3, bd * .35));
    if (rnd() < .5) batch(G.box, M.metal, m4(cx, top + 6, cz, 0, .2, 9, .2));
  }
}
function zoneType(f) {
  const r = rnd();
  if (f > .62) return r < .6 ? 'torre' : 'predio';
  if (f > .35) return r < .15 ? 'torre' : r < .8 ? 'predio' : 'casa';
  return r < .78 ? 'casa' : 'predio';
}
function lots(a0, a1, min, max) {
  const out = []; let a = a0;
  while (a1 - a > .1) { let w = rr(min, max); if (a1 - a - w < min) w = a1 - a; out.push([a, a + w]); a += w; }
  return out;
}
function edgeProps(bx0, bz0, trees_ = true) {
  // postes, árvores e fiação nos 4 lados da quadra
  const edges = [[bx0, bz0, 1, 0, 0, -1], [bx0, bz0 + BS, 1, 0, 0, 1], [bx0, bz0, 0, 1, -1, 0], [bx0 + BS, bz0, 0, 1, 1, 0]];
  for (const [sx, sz, dx, dz, nx, nz] of edges) {
    const inx = -nx, inz = -nz, pts = [];
    for (const t of [7, 21, 35, 49]) {
      const px = sx + dx * t + inx * .6, pz = sz + dz * t + inz * .6;
      lamps.push([px, pz, Math.atan2(nx, nz)]); pts.push([px, pz]); circ(px, pz, .25);
    }
    for (let k = 0; k < 3; k++) wires.push([pts[k], pts[k + 1]]);
    if (trees_) for (const t of [14, 28, 42]) if (rnd() < .6) {
      const px = sx + dx * t + inx * 1.7, pz = sz + dz * t + inz * 1.7; trees.push([px, pz, rr(.8, 1.15)]); circ(px, pz, .4);
    }
  }
}
const parked = []; // [x,z,yaw,paint]
const PCAR = { hl: 2.15, hw: .95 };
function parkCar(x, z, yaw) {
  parked.push([x, z, yaw, pick(PAINTS)]);
  const along = Math.abs(Math.sin(yaw)) > .5;
  if (along) box(x - PCAR.hl, x + PCAR.hl, z - PCAR.hw, z + PCAR.hw); else box(x - PCAR.hw, x + PCAR.hw, z - PCAR.hl, z + PCAR.hl);
}
const SPAWN = { x: rc(2) + 24, z: rc(3) + LANE, yaw: PI / 2 };

function buildCity() {
  for (const k in FAC) for (const c of FAC[k]) {
    const f = facade(k, c);
    facadeMats[k].push(std({ map: f.map, emissiveMap: f.emi, emissive: 0xffffff, emissiveIntensity: 0, roughness: k === 'torre' ? .12 : .85, metalness: k === 'torre' ? .55 : 0 }));
  }
  for (let i = 0; i < 6; i++) { const s = shopTex(); shopMats.push(std({ map: s.map, emissiveMap: s.emi, emissive: 0xffffff, emissiveIntensity: .2, roughness: .7 })); }

  // chão e ruas
  { const g = plane(3200, 3200, 400, 400); const m = new THREE.Mesh(g, M.ground); m.position.y = -.03; m.receiveShadow = true; scene.add(m); }
  for (let i = 0; i <= N; i++) for (let s = 0; s < N; s++) {
    const a = rc(i), b = rc(s) + CELL / 2;
    batch(G.road, M.road, m4(a, 0, b, 0)); batch(G.road, M.road, m4(b, 0, a, PI / 2));
    for (const e of [-1, 1]) { batch(G.zebra, M.zebra, m4(a, .005, b + e * (BS / 2 - 3)));
      batch(G.zebra, M.zebra, m4(b + e * (BS / 2 - 3), .005, a, PI / 2)); }
  }
  for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) batch(G.inter, M.inter, m4(rc(i), 0, rc(j)));

  // quadras
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const bx0 = rc(i) + RW / 2, bz0 = rc(j) + RW / 2, cx = bx0 + BS / 2, cz = bz0 + BS / 2;
    batch(G.side, M.side, m4(cx, .08, cz));
    const sp = SPECIAL[i + ',' + j];
    const ix0 = bx0 + SW, ix1 = bx0 + BS - SW, iz0 = bz0 + SW, iz1 = bz0 + BS - SW, IN = BS - 2 * SW;
    edgeProps(bx0, bz0, sp !== 'praca');
    if (sp === 'praca') {
      batch(plane(IN, IN, IN / 6, IN / 6), M.grass, m4(cx, .165, cz));
      batch(plane(IN, 4, IN / 2, 2), M.path, m4(cx, .17, cz)); batch(plane(4, IN, 2, IN / 2), M.path, m4(cx, .17, cz));
      batch(new THREE.CylinderGeometry(3.2, 3.4, .7, 28), M.concrete, m4(cx, .5, cz));
      batch(new THREE.CylinderGeometry(2.95, 2.95, .1, 28), M.water, m4(cx, .8, cz));
      batch(new THREE.CylinderGeometry(.35, .5, 1.6, 12), M.concrete, m4(cx, 1, cz));
      circ(cx, cz, 3.4);
      for (let k = 0; k < 22; k++) {
        const qx = rnd() < .5 ? -1 : 1, qz = rnd() < .5 ? -1 : 1, px = cx + qx * rr(4.5, IN / 2 - 2), pz = cz + qz * rr(4.5, IN / 2 - 2);
        trees.push([px, pz, rr(.9, 1.35)]); circ(px, pz, .45);
      }
      for (const [ox, oz, ry] of [[6, 3, 0], [-6, 3, 0], [6, -3, 0], [-6, -3, 0], [3, 10, PI / 2], [-3, 10, PI / 2], [3, -10, PI / 2], [-3, -10, PI / 2]]) {
        batch(G.box, M.wood, m4(cx + ox, .62, cz + oz, ry, 1.9, .1, .55)); batch(G.box, M.wood, m4(cx + ox, .9, cz + oz + (ry ? 0 : .25 * Math.sign(oz)), ry, 1.9, .5, .08));
        circ(cx + ox, cz + oz, .8);
      }
    } else if (sp === 'estac') {
      batch(plane(IN, IN, IN / 10, IN / 20), M.park, m4(cx, .165, cz));
      for (let k = 0; k < 9; k++) if (rnd() < .6) {
        const px = ix0 + 3 + k * 5; parkCar(px, iz0 + 3, 0); if (rnd() < .6) parkCar(px, iz1 - 3, PI);
      }
    } else if (sp === 'quadra') {
      batch(plane(30, 17), M.court, m4(cx, .17, cz));
      for (const e of [-1, 1]) {
        const gx = cx + e * 13.4;
        batch(G.box, M.white, m4(gx, 1.2, cz - 1.6, 0, .1, 2.2, .1)); batch(G.box, M.white, m4(gx, 1.2, cz + 1.6, 0, .1, 2.2, .1));
        batch(G.box, M.white, m4(gx, 2.3, cz, 0, .1, .1, 3.3));
      }
    } else {
      box(ix0, ix1, iz0, iz1);
      const f = 1 - Math.hypot(cx, cz) / (HALF * 1.05);
      const mid = (iz0 + iz1) / 2 + rr(-4, 4);
      const [mn, mx] = f > .62 ? [14, 24] : f > .35 ? [10, 17] : [8, 13];
      for (const [z0, z1] of [[iz0, mid], [mid, iz1]])
        for (const [x0, x1] of lots(ix0, ix1, mn, mx)) building(x0 + .2, x1 - .2, z0 + .2, z1 - .2, zoneType(f));
    }
  }

  // anel de prédios em volta da cidade
  for (let side = 0; side < 4; side++) {
    for (const [a0, a1] of lots(-HALF - 40, HALF + 40, 9, 18)) {
      const dep = rr(14, 26), type = rnd() < .35 ? 'predio' : rnd() < .2 ? 'torre' : 'casa', o = HALF + SW + .3;
      if (side === 0) building(a0, a1, -o - dep, -o, type);
      else if (side === 1) building(a0, a1, o, o + dep, type);
      else if (side === 2 && Math.abs(a0) < HALF + 4 && Math.abs(a1) < HALF + 4) building(-o - dep, -o, a0, a1, type);
      else if (side === 3 && Math.abs(a0) < HALF + 4 && Math.abs(a1) < HALF + 4) building(o, o + dep, a0, a1, type);
    }
    const L = 2 * HALF + 8, s = side < 2 ? 1 : 0, sg = side % 2 ? 1 : -1;
    const g = new THREE.BoxGeometry(s ? L : SW, .16, s ? SW : L); scaleUV(g, 0, 24, (s ? L : SW) / 2, (s ? SW : L) / 2);
    batch(g, M.side, s ? m4(0, .08, sg * (HALF + SW / 2)) : m4(sg * (HALF + SW / 2), .08, 0));
  }
  // horizonte distante
  for (let k = 0; k < 110; k++) {
    const a = rnd() * PI * 2, d = rr(300, 700), x = Math.cos(a) * d, z = Math.sin(a) * d, w = rr(14, 34);
    building(x - w / 2, x + w / 2, z - w / 2, z + w / 2, rnd() < .5 ? 'torre' : 'predio');
  }

  // carros estacionados na rua
  for (let i = 0; i <= N; i++) for (let s = 0; s < N; s++) for (const side of [-1, 1]) for (const t of [17, 26, 35, 44, 53]) {
    if (rnd() > .2) continue;
    const a = rc(i), b = rc(s) + t, off = 5.5 * side;
    if (rnd() < .5) parkCar(a + off, b, side > 0 ? PI : 0);
    else { if (i === 3 && Math.abs(b - SPAWN.x) < 30) continue; parkCar(b, a + off, side > 0 ? PI / 2 : -PI / 2); }
  }
  for (const [x, z, yaw, paint] of parked) for (const [geo, mat, px, py, pz] of carParts(paint)) {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    batch(geo, mat, m4(x + px * c + pz * s, py, z - px * s + pz * c, yaw));
  }
  flush();

  // árvores, postes, luz dos postes (instanciados)
  const im = (geo, mat, n, shadow = true) => { const m = new THREE.InstancedMesh(geo, mat, n); m.castShadow = shadow; m.receiveShadow = true; scene.add(m); return m; };
  const o = new THREE.Object3D(), col = new THREE.Color();
  const trunkG = new THREE.CylinderGeometry(.12, .2, 3, 6).translate(0, 1.5, 0);
  const crownG = new THREE.IcosahedronGeometry(1.7, 1);
  const tr = im(trunkG, M.trunk, trees.length), cr = im(crownG, M.leaf, trees.length * 2);
  trees.forEach(([x, z, s], i) => {
    const y0 = onBlock(x, z) ? .16 : 0;
    o.position.set(x, y0, z); o.rotation.set(0, rnd() * 6, 0); o.scale.setScalar(s); o.updateMatrix(); tr.setMatrixAt(i, o.matrix);
    for (let k = 0; k < 2; k++) {
      o.position.set(x + (k ? .7 : -.4) * s, y0 + (3.6 + k * .9) * s, z + (k ? -.3 : .4) * s); o.scale.set(s * (k ? .8 : 1.1), s * (k ? .75 : .9), s * (k ? .8 : 1.1));
      o.rotation.set(rnd(), rnd(), rnd()); o.updateMatrix(); cr.setMatrixAt(i * 2 + k, o.matrix);
      col.setHSL(.24 + rnd() * .08, .45 + rnd() * .2, .2 + rnd() * .12); cr.setColorAt(i * 2 + k, col);
    }
  });
  const poleG = new THREE.CylinderGeometry(.08, .13, 8.6, 8).translate(0, 4.3, 0);
  const armG = new THREE.BoxGeometry(.08, .08, 2.1).translate(0, 8.1, 1.05);
  const headG = new THREE.BoxGeometry(.32, .14, .62).translate(0, 8.02, 2.1);
  const poolG = new THREE.PlaneGeometry(11, 11).rotateX(-PI / 2);
  const pl = im(poleG, M.pole, lamps.length), ar = im(armG, M.pole, lamps.length), hd = im(headG, M.lamp, lamps.length, false), po = im(poolG, M.pool, lamps.length, false);
  po.receiveShadow = false;
  lamps.forEach(([x, z, ry], i) => {
    o.position.set(x, .16, z); o.rotation.set(0, ry, 0); o.scale.setScalar(1); o.updateMatrix();
    pl.setMatrixAt(i, o.matrix); ar.setMatrixAt(i, o.matrix); hd.setMatrixAt(i, o.matrix);
    o.position.set(x + Math.sin(ry) * 2.1, .025, z + Math.cos(ry) * 2.1); o.rotation.set(0, 0, 0); o.updateMatrix(); po.setMatrixAt(i, o.matrix);
  });
  // fiação entre os postes
  const wp = [];
  for (const [[ax, az], [bx, bz]] of wires) for (const hgt of [7.6, 7.2, 6.6]) {
    const sag = .55;
    for (let k = 0; k < 6; k++) {
      const t0 = k / 6, t1 = (k + 1) / 6, y = t => .16 + hgt - sag * 4 * t * (1 - t);
      wp.push(ax + (bx - ax) * t0, y(t0), az + (bz - az) * t0, ax + (bx - ax) * t1, y(t1), az + (bz - az) * t1);
    }
  }
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3));
  scene.add(new THREE.LineSegments(wg, M.wire));
}

/* ---------------- carros ---------------- */
const CG = {
  body: new THREE.BoxGeometry(1.8, .62, 4.2),
  cabin: (() => { const g = new THREE.BoxGeometry(1.62, .56, 2.3); const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setXYZ(i, p.getX(i) * .86, p.getY(i), p.getZ(i) * .72 - .05);
    g.computeVertexNormals(); return g; })(),
  roof: new THREE.BoxGeometry(1.36, .05, 1.62),
  wheel: new THREE.CylinderGeometry(.33, .33, .24, 14).rotateZ(PI / 2),
  light: new THREE.BoxGeometry(.4, .13, .06),
  bumper: new THREE.BoxGeometry(1.86, .22, .2)
};
function carParts(paint) {
  const p = [[CG.body, paint, 0, .56, 0], [CG.cabin, M.glass, 0, 1.15, -.25], [CG.roof, paint, 0, 1.44, -.32],
    [CG.bumper, M.black, 0, .34, 2.12], [CG.bumper, M.black, 0, .34, -2.12]];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) p.push([CG.wheel, M.rubber, sx * .82, .33, sz * 1.35]);
    p.push([CG.light, M.head, sx * .6, .68, 2.1], [CG.light, M.tail, sx * .62, .72, -2.1]);
  }
  return p;
}
function carGroup(paint) {
  const g = new THREE.Group();
  for (const [geo, mat, x, y, z] of carParts(paint)) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; g.add(m); }
  scene.add(g); return g;
}
// trânsito: os carros andam pela mão direita e viram nos cruzamentos
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const traffic = [];
const rightOf = d => [-DIRS[d][1], DIRS[d][0]];
function spawnTraffic(n) {
  for (let k = 0; k < n; k++) {
    let i, j, d, tries = 0;
    do { i = ri(0, N); j = ri(0, N); d = ri(0, 3); tries++; } while ((!validDir(i, j, d) || (Math.abs(rc(i) - SPAWN.x) < 40 && Math.abs(rc(j) - SPAWN.z) < 40)) && tries < 50);
    traffic.push({ i, j, d, s: rr(8, 60), mode: 'seg', v: 9, g: carGroup(pick(PAINTS)), stop: 0, ignore: 0, x: 0, z: 0, yaw: 0, fx: 0, fz: 0 });
  }
}
function validDir(i, j, d) { const ni = i + DIRS[d][0], nj = j + DIRS[d][1]; return ni >= 0 && ni <= N && nj >= 0 && nj <= N; }
function updateTraffic(dt) {
  for (const c of traffic) {
    let target = c.mode === 'turn' ? 6 : 11;
    let block = null;
    const chk = (x, z, isBike) => {
      const dx = x - c.x, dz = z - c.z, ah = dx * c.fx + dz * c.fz, lat = Math.abs(-dx * c.fz + dz * c.fx);
      if (ah > 0 && ah < 9.5 && lat < 2.3) { target = 0; block = isBike ? 'bike' : 'car'; }
    };
    chk(st.x, st.z, true);
    if (c.ignore <= 0) for (const o of traffic) if (o !== c) chk(o.x, o.z, false);
    if (target === 0 && block === 'car') { c.stop += dt; if (c.stop > 3) { c.ignore = 2; c.stop = 0; } } else c.stop = 0;
    c.ignore -= dt;
    c.v += clamp(target - c.v, -10 * dt, 4 * dt);
    if (c.mode === 'seg') {
      c.s += c.v * dt;
      if (c.s >= CELL - 7) {
        const bi = c.i + DIRS[c.d][0], bj = c.j + DIRS[c.d][1];
        const opts = [0, 1, 2, 3].filter(nd => nd !== (c.d + 2) % 4 && validDir(bi, bj, nd));
        const nd = opts.includes(c.d) && rnd() < .5 ? c.d : pick(opts);
        const B = [rc(bi), rc(bj)], ro = rightOf(c.d), rn = rightOf(nd), d0 = DIRS[c.d], d1 = DIRS[nd];
        const P0 = [B[0] - d0[0] * 7 + ro[0] * LANE, B[1] - d0[1] * 7 + ro[1] * LANE];
        const P2 = [B[0] + d1[0] * 7 + rn[0] * LANE, B[1] + d1[1] * 7 + rn[1] * LANE];
        const P1 = nd === c.d ? [B[0] + ro[0] * LANE, B[1] + ro[1] * LANE] : [B[0] + (ro[0] + rn[0]) * LANE, B[1] + (ro[1] + rn[1]) * LANE];
        c.turn = { P0, P1, P2, len: Math.hypot(P1[0] - P0[0], P1[1] - P0[1]) + Math.hypot(P2[0] - P1[0], P2[1] - P1[1]) };
        c.mode = 'turn'; c.u = 0; c.i = bi; c.j = bj; c.nd = nd;
      }
    } else {
      c.u += c.v * dt / (c.turn.len * .9);
      if (c.u >= 1) { c.mode = 'seg'; c.d = c.nd; c.s = 7; }
    }
    if (c.mode === 'seg') {
      const d = DIRS[c.d], r = rightOf(c.d);
      c.x = rc(c.i) + d[0] * c.s + r[0] * LANE; c.z = rc(c.j) + d[1] * c.s + r[1] * LANE; c.fx = d[0]; c.fz = d[1];
    } else {
      const { P0, P1, P2 } = c.turn, u = c.u, a = (1 - u) * (1 - u), b = 2 * u * (1 - u), e = u * u;
      c.x = a * P0[0] + b * P1[0] + e * P2[0]; c.z = a * P0[1] + b * P1[1] + e * P2[1];
      const tx = 2 * (1 - u) * (P1[0] - P0[0]) + 2 * u * (P2[0] - P1[0]), tz = 2 * (1 - u) * (P1[1] - P0[1]) + 2 * u * (P2[1] - P1[1]), l = Math.hypot(tx, tz) || 1;
      c.fx = tx / l; c.fz = tz / l;
    }
    c.yaw = Math.atan2(c.fx, c.fz);
    c.g.position.set(c.x, 0, c.z); c.g.rotation.y = c.yaw;
  }
}

/* ---------------- motos ---------------- */
const BIKES = [
  { id: 'urbana', nome: 'Urbana 160', desc: 'A clássica da rua.', kind: 'street', vmax: 31, acc: 7.6, lift: 13.3, turn: 1.9 },
  { id: 'trilha', nome: 'Trilha 250', desc: 'Leve e com torque. Grau fácil.', kind: 'dirt', vmax: 30, acc: 8.3, lift: 15.4, turn: 2.1 },
  { id: 'naked', nome: 'Naked 300', desc: 'Rápida e bruta.', kind: 'naked', vmax: 41, acc: 10, lift: 14.6, turn: 1.7 }
];
const KINDS = {
  street: { rr: .3, rf: .3, wb: 1.33, tire: .055, tireF: .05, headY: .88, seatY: .8 },
  dirt: { rr: .33, rf: .36, wb: 1.42, tire: .062, tireF: .052, headY: 1.02, seatY: .94 },
  naked: { rr: .3, rf: .3, wb: 1.4, tire: .078, tireF: .062, headY: .9, seatY: .81 }
};
const COLORS = ['#d4202a', '#f2f2f0', '#1d1e22', '#1e5fd8', '#f5b400', '#1f9d55', '#ff6a13', '#7b3fd1'];
const BM = {
  chrome: std({ color: 0xdfe3e6, roughness: .15, metalness: 1 }),
  engine: std({ color: 0x3a3c40, roughness: .45, metalness: .75 }),
  frame: std({ color: 0x232427, roughness: .4, metalness: .6 }),
  seat: std({ color: 0x151515, roughness: .75 }),
  rim: std({ color: 0x1c1c1e, roughness: .3, metalness: .8 }),
  jacket: std({ color: 0x23262d, roughness: .8 }),
  jeans: std({ color: 0x2f4468, roughness: .9 }),
  boot: std({ color: 0x101010, roughness: .6 }),
  visor: new THREE.MeshPhysicalMaterial({ color: 0x0a0c10, roughness: .05, metalness: .6, clearcoat: 1 }),
  plate: std({ map: texPlate, roughness: .5 })
};
const cylY = new THREE.CylinderGeometry(1, 1, 1, 10);
function tube(a, b, r, mat, parent) {
  const m = new THREE.Mesh(cylY, mat); setTube(m, a, b, r); m.castShadow = true; parent.add(m); return m;
}
function setTube(m, a, b, r) {
  const d = new V3().subVectors(b, a), l = d.length();
  m.position.copy(a).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(_up, d.divideScalar(l || 1)); m.scale.set(r, l, r);
}
function wheel(r, tire, dirt) {
  const g = new THREE.Group(), add = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; g.add(m); return m; };
  add(new THREE.TorusGeometry(r - tire, tire, dirt ? 6 : 10, dirt ? 22 : 30).rotateY(PI / 2), M.rubber);
  const rimR = r - tire * 2.05;
  add(new THREE.TorusGeometry(rimR, .016, 6, 30).rotateY(PI / 2), dirt ? BM.chrome : BM.rim);
  add(new THREE.CylinderGeometry(.055, .055, .14, 12).rotateZ(PI / 2), BM.engine);
  const disc = add(new THREE.CylinderGeometry(.12, .12, .012, 22).rotateZ(PI / 2), BM.chrome); disc.position.x = .07;
  const n = dirt ? 14 : 5, sg = dirt ? new THREE.CylinderGeometry(.004, .004, rimR - .05, 4) : new THREE.BoxGeometry(.03, rimR - .05, .045);
  sg.translate(0, .05 + (rimR - .05) / 2, 0);
  for (let k = 0; k < n; k++) { const s = add(sg, dirt ? BM.chrome : BM.rim); s.rotation.x = k * PI * 2 / n; }
  return g;
}
let bike = null;
function buildBike(def, color) {
  const k = KINDS[def.kind], dirt = def.kind === 'dirt', naked = def.kind === 'naked';
  const paint = new THREE.MeshPhysicalMaterial({ color, roughness: .3, metalness: .3, clearcoat: 1, clearcoatRoughness: .1 });
  const root = new THREE.Group(), lean = new THREE.Group(), pitch = new THREE.Group(), model = new THREE.Group();
  root.add(lean); lean.add(pitch); pitch.add(model); pitch.position.set(0, k.rr, -k.wb / 2);
  const add = (geo, mat, x, y, z, parent = model) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; };
  const bx = (sx, sy, sz, mat, x, y, z, rx = 0, parent = model) => { const m = add(G.box, mat, x, y, z, parent); m.scale.set(sx, sy, sz); m.rotation.x = rx; return m; };
  const H = new V3(0, k.headY, k.wb - .3), FA = new V3(0, k.rf - k.rr, k.wb);
  const wR = wheel(k.rr, k.tire, dirt); model.add(wR);
  // direção (garfo, roda da frente e guidão)
  const tilt = new THREE.Group(); tilt.position.copy(H); tilt.quaternion.setFromUnitVectors(_up, H.clone().sub(FA).normalize()); model.add(tilt);
  const steer = new THREE.Group(); tilt.add(steer);
  const L = H.distanceTo(FA);
  const wF = wheel(k.rf, k.tireF, dirt); wF.position.set(0, -L, 0); steer.add(wF);
  for (const sx of [-1, 1]) tube(new V3(sx * .1, .06, 0), new V3(sx * .1, -L, 0), dirt ? .03 : .026, sx ? BM.chrome : BM.chrome, steer);
  bx(.26, .05, .1, BM.frame, 0, .02, 0, 0, steer);
  tube(new V3(-.36, .17, -.06), new V3(.36, .17, -.06), .014, BM.frame, steer);
  for (const sx of [-1, 1]) { tube(new V3(sx * .3, .17, -.06), new V3(sx * .37, .17, -.06), .02, BM.seat, steer); tube(new V3(sx * .2, .17, -.04), new V3(sx * .27, .36, -.08), .006, BM.frame, steer);
    bx(.09, .05, .015, BM.chrome, sx * .28, .38, -.08, 0, steer); }
  const gripL = new THREE.Object3D(), gripR = new THREE.Object3D(); gripL.position.set(-.32, .17, -.06); gripR.position.set(.32, .17, -.06); steer.add(gripL, gripR);
  const headMat = M.head.clone(); headMat.emissiveIntensity = .5;
  if (dirt) {
    bx(.2, .03, .55, paint, 0, -.02, .12, -.25, steer);
    const np = bx(.22, .2, .02, paint, 0, .02, .12, .35, steer);
    add(new THREE.CylinderGeometry(.04, .04, .03, 12).rotateX(PI / 2), headMat, 0, .02, .135, steer);
    np.rotation.x = -.2;
  } else {
    const hl = add(new THREE.CylinderGeometry(.09, .1, .1, 18).rotateX(PI / 2), BM.chrome, 0, -.05, .13, steer);
    add(new THREE.CircleGeometry(.085, 18), headMat, 0, -.05, .182, steer);
    if (!naked) { const cowl = bx(.26, .2, .14, paint, 0, .02, .12, -.35, steer); cowl.scale.z = .16; }
    const fend = add(new THREE.TorusGeometry(k.rf + .02, .045, 4, 16, PI * .55).rotateY(PI / 2), paint, 0, -L, 0, steer);
    fend.rotation.x = -PI * .1; fend.scale.set(1.6, 1, 1);
  }
  const light = new THREE.SpotLight(0xfff1d6, 0, 55, .5, .55, 1.2);
  light.position.set(0, -.05, .2); const lt = new THREE.Object3D(); lt.position.set(0, -2.4, 7); steer.add(light, lt); light.target = lt;
  // quadro, motor, tanque, banco
  const P = new V3(0, .14, .5);
  for (const sx of [-1, 1]) tube(new V3(sx * .11, 0, 0), new V3(sx * .1, P.y, P.z), .028, BM.frame, model);
  tube(H.clone().add(new V3(0, -.04, -.04)), new V3(0, .36, .5), .036, dirt ? paint : BM.frame, model);
  tube(H.clone().add(new V3(0, -.1, -.02)), new V3(0, .08, .86), .03, BM.frame, model);
  tube(new V3(0, k.seatY - .06, H.z - .75), new V3(0, .2, .3), .022, BM.frame, model);
  bx(.26, .3, .38, BM.engine, 0, .2, .72);
  bx(.22, .2, .22, BM.engine, 0, .38, .88, -.45);
  for (let f = 0; f < 4; f++) bx(.25, .012, .22, BM.engine, 0, .33 + f * .04, .9, -.45);
  add(new THREE.CylinderGeometry(.12, .12, .04, 18).rotateZ(PI / 2), BM.chrome, .14, .17, .67);
  if (dirt || naked) bx(.34, .26, .05, BM.engine, 0, .42, H.z - .24, -.3);
  const tank = add(new THREE.SphereGeometry(1, 20, 14), paint, 0, H.y - .08, H.z - .36);
  tank.scale.set(naked ? .2 : .17, naked ? .14 : .12, dirt ? .24 : .3);
  if (!dirt) { const kr = add(new THREE.SphereGeometry(1, 12, 8), BM.seat, 0, H.y - .03, H.z - .42); kr.scale.set(.06, .05, .12); }
  const seatZ = H.z - .82;
  bx(.26, .09, dirt ? .78 : .6, BM.seat, 0, k.seatY, seatZ + (dirt ? .1 : 0), dirt ? .06 : -.04);
  bx(.3, .15, .32, paint, 0, k.seatY - .13, seatZ + .06);
  bx(.18, .1, .36, paint, 0, k.seatY + .01, seatZ - .44, .2);
  add(new THREE.BoxGeometry(.14, .05, .04), M.tail, 0, k.seatY + .05, seatZ - .63);
  const plate = bx(.2, .075, .006, BM.plate, 0, k.seatY - .16, seatZ - .64, .45); plate.rotation.y = PI; plate.rotation.x = -.45;
  if (dirt) bx(.16, .025, .5, paint, 0, k.seatY - .03, seatZ - .35, -.12);
  else { const rf = add(new THREE.TorusGeometry(k.rr + .03, .04, 4, 14, PI * .35).rotateY(PI / 2), BM.seat, 0, 0, 0); rf.rotation.x = PI * .45; rf.scale.x = 1.8; }
  // escapamento
  if (dirt) { tube(new V3(.1, .3, .9), new V3(.14, .45, .35), .03, BM.chrome, model); tube(new V3(.15, .5, .4), new V3(.16, .62, -.12), .055, BM.engine, model); }
  else if (naked) { tube(new V3(.08, .14, .86), new V3(.06, .05, .5), .03, BM.chrome, model); tube(new V3(.1, .1, .45), new V3(.2, .3, .02), .06, BM.engine, model); }
  else { tube(new V3(.1, .17, .9), new V3(.15, .1, .42), .028, BM.chrome, model); tube(new V3(.16, .14, .48), new V3(.18, .3, -.06), .05, BM.chrome, model); }
  for (const sx of [-1, 1]) add(new THREE.CylinderGeometry(.02, .02, .1, 6).rotateZ(PI / 2), BM.frame, sx * .17, .18, .45);
  // piloto
  const rider = new THREE.Group(); const hip = new V3(0, k.seatY + .08, seatZ + .05); rider.position.copy(hip); pitch.add(rider);
  const rl = v => v.clone().sub(hip);
  for (const sx of [-1, 1]) {
    const hp = new V3(sx * .11, 0, 0), kn = rl(new V3(sx * .19, k.seatY + .16, H.z - .45)), ft = rl(new V3(sx * .19, .2, .47));
    tube(hp, kn, .075, BM.jeans, rider); tube(kn, ft, .06, BM.jeans, rider);
    const bt = add(G.box, BM.boot, ft.x, ft.y - .02, ft.z + .06, rider); bt.scale.set(.1, .11, .26);
  }
  const torso = new THREE.Group(); rider.add(torso);
  const tb = add(G.box, BM.jacket, 0, .27, 0, torso); tb.scale.set(.38, .52, .22);
  add(new THREE.CylinderGeometry(.05, .06, .1, 8), BM.jacket, 0, .57, .02, torso);
  const helmet = add(new THREE.SphereGeometry(.155, 18, 14), paint, 0, .69, .04, torso);
  const vis = add(new THREE.SphereGeometry(.12, 16, 10), BM.visor, 0, .7, .12, torso); vis.scale.set(1.05, .55, .6);
  const arms = [];
  for (let s = 0; s < 4; s++) arms.push(tube(new V3(), new V3(0, .1, 0), s % 2 ? .04 : .05, s % 2 ? BM.boot : BM.jacket, rider));
  root.traverse(o => { if (o.isMesh) o.castShadow = true; });
  scene.add(root);
  return { root, lean, pitch, wR, wF, steer, rider, torso, helmet, arms, gripL, gripR, light, headMat, k, def, hip, paint };
}
const _a = new V3(), _b = new V3(), _c = new V3();
function updateArms() {
  const b = bike; b.root.updateMatrixWorld(true);
  for (let s = 0; s < 2; s++) {
    const sx = s ? 1 : -1;
    _a.set(sx * .2, .48, .02); b.torso.localToWorld(_a); b.rider.worldToLocal(_a);
    (s ? b.gripR : b.gripL).getWorldPosition(_b); b.rider.worldToLocal(_b);
    _c.lerpVectors(_a, _b, .5); _c.x += sx * .07; _c.y -= .06;
    setTube(b.arms[s * 2], _a, _c, .05); setTube(b.arms[s * 2 + 1], _c, _b, .042);
  }
}

/* ---------------- entrada (teclado e toque) ---------------- */
const KEY = { KeyW: 'gas', ArrowUp: 'gas', KeyS: 'brake', ArrowDown: 'brake', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', Space: 'grau', ShiftLeft: 'grau', ShiftRight: 'grau' };
const keys = new Set(), touch = new Map();
addEventListener('keydown', e => {
  const k = KEY[e.code];
  if (k && mode === 'play') { keys.add(k); e.preventDefault(); }
  if (mode !== 'play' || e.repeat) return;
  if (e.code === 'KeyC') cycleCam();
  if (e.code === 'KeyR') respawn();
  if (e.code === 'Escape' || e.code === 'KeyP') openMenu();
});
addEventListener('keyup', e => { const k = KEY[e.code]; if (k) keys.delete(k); });
addEventListener('blur', () => { keys.clear(); touch.clear(); padClass(); });
const padEl = $('pad');
function padAt(e) { const el = document.elementFromPoint(e.clientX, e.clientY); return el && el.closest ? el.closest('[data-k]') : null; }
padEl.addEventListener('pointerdown', e => {
  const b = padAt(e); if (!b) return; e.preventDefault();
  try { e.target.releasePointerCapture(e.pointerId); } catch (_) { }
  touch.set(e.pointerId, b.dataset.k); padClass();
});
addEventListener('pointermove', e => { if (touch.has(e.pointerId)) { const b = padAt(e); touch.set(e.pointerId, b ? b.dataset.k : null); padClass(); } });
for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, e => { if (touch.delete(e.pointerId)) padClass(); });
padEl.addEventListener('contextmenu', e => e.preventDefault());
function padClass() { const on = new Set(touch.values()); for (const b of padEl.querySelectorAll('[data-k]')) b.classList.toggle('dn', on.has(b.dataset.k)); }
function input() {
  const t = new Set(touch.values()), h = k => keys.has(k) || t.has(k);
  return { gas: h('gas'), brake: h('brake'), grau: h('grau'), steer: (h('right') ? 1 : 0) - (h('left') ? 1 : 0) };
}

/* ---------------- som ---------------- */
let ac = null, eng = null;
function initAudio() {
  if (ac) { ac.resume?.(); return; }
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    const o1 = ac.createOscillator(), o2 = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain(), g2 = ac.createGain();
    o1.type = 'sawtooth'; o2.type = 'square'; f.type = 'lowpass'; f.frequency.value = 700; f.Q.value = 3; g.gain.value = 0; g2.gain.value = .35;
    o1.connect(f); o2.connect(g2); g2.connect(f); f.connect(g); g.connect(ac.destination); o1.start(); o2.start();
    eng = { o1, o2, f, g, rpm: 1200 };
  } catch (e) { ac = null; }
}
function noiseHit(vol = .5, dur = .5, freq = 900) {
  if (!ac || !settings.som) return;
  const n = ac.sampleRate * dur, buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.5);
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = buf; f.type = 'lowpass'; f.frequency.value = freq; g.gain.value = vol; s.connect(f); f.connect(g); g.connect(ac.destination); s.start();
}
function updateAudio(dt, inp) {
  if (!eng) return;
  const on = settings.som && mode === 'play' && !document.hidden;
  const def = bike.def, span = def.vmax / 5, v = Math.abs(st.v), gear = Math.min(4, Math.floor(v / span));
  let target = 1200 + 8200 * ((v - gear * span) / span) * (gear === 4 ? .9 : 1);
  if (st.crashed) target = 1000;
  else if (inp.grau || inp.gas) target += 900 + (inp.grau ? 1400 : 0);
  eng.rpm += (target - eng.rpm) * Math.min(1, dt * 6);
  const t = ac.currentTime, fq = eng.rpm / 60 * 1.6;
  eng.o1.frequency.setTargetAtTime(fq, t, .03); eng.o2.frequency.setTargetAtTime(fq * .5, t, .03);
  eng.f.frequency.setTargetAtTime(500 + eng.rpm * .18, t, .05);
  eng.g.gain.setTargetAtTime(on ? .05 + ((inp.gas || inp.grau) ? .05 : 0) : 0, t, .06);
}

/* ---------------- estado do jogo e física ---------------- */
const settings = Object.assign({ bike: 'urbana', cor: '#d4202a', noite: false, assist: true, som: true, cam: 0 }, store.get('settings', {}));
const recs = Object.assign({ dist: 0, pts: 0, total: 0 }, store.get('recs', {}));
const done = new Set(store.get('missoes', []));
const MISS = [
  { id: 'm1', t: 'Dê um grau de 30 m', ck: g => g.dist >= 30 },
  { id: 'm2', t: 'Grau de 100 m', ck: g => g.dist >= 100 },
  { id: 'm3', t: 'Grau a mais de 60 km/h', ck: g => g.maxV * 3.6 >= 60 && g.dist > 10 },
  { id: 'm4', t: 'Fique 4 s na zona verde', ck: g => g.perfect >= 4 },
  { id: 'm5', t: 'Passe 3 cruzamentos num grau só', ck: g => g.inters >= 3 },
  { id: 'm6', t: 'Faça uma curva de 90° empinado', ck: g => g.turn >= PI / 2 },
  { id: 'm7', t: 'Combo de 4 graus seguidos', ck: (g, s) => s.combo >= 4 },
  { id: 'm8', t: 'Grau de 300 m', ck: g => g.dist >= 300 },
  { id: 'm9', t: 'Grau de 100 m de noite', ck: g => g.dist >= 100 && settings.noite },
  { id: 'm10', t: 'Lenda: grau de 700 m', ck: g => g.dist >= 700 }
];
const GRAV = 9, TB = 1.4, TCRASH = 1.5, DAMP = 2.4;
const st = { x: SPAWN.x, z: SPAWN.z, y: 0, yaw: SPAWN.yaw, v: 0, theta: 0, omega: 0, steer: 0, lean: 0, crashed: false, crashT: 0, invul: 0,
  score: 0, combo: 0, lastBank: -99, t: 0, shake: 0, g: { on: false } };
let mode = 'menu', riderVel = new V3(), riderSpin = new V3(), fallSide = 1;
const riderHome = { p: new V3(), set: false };

function step(dt, inp) {
  const def = bike.def;
  st.invul -= dt;
  if (st.crashed) {
    st.crashT -= dt; st.v *= Math.pow(.15, dt); st.theta += (0 - st.theta) * Math.min(1, dt * 4); st.omega = 0;
    st.x += Math.sin(st.yaw) * st.v * dt; st.z += Math.cos(st.yaw) * st.v * dt; collide(true);
    if (st.crashT <= 0) respawn();
    return;
  }
  st.steer += (inp.steer - st.steer) * Math.min(1, dt * 7);
  const thr = (inp.gas || inp.grau) ? 1 : 0, sgn = Math.sign(st.v);
  let a = thr * def.acc * (1 - Math.max(0, st.v) / def.vmax) - sgn * (.5 + .01 * st.v * st.v);
  if (inp.brake) a = st.theta > .05 ? a - 4 : (st.v > .3 ? -13 : -2.5);
  st.v = clamp(st.v + a * dt, inp.brake ? -3.5 : (st.v < 0 ? st.v : 0), def.vmax);
  if (!inp.brake && st.v < 0) st.v = Math.min(0, st.v + 3 * dt);
  const wf = st.theta > .12 ? .75 : 1;
  const rate = def.turn * st.steer * Math.min(1, Math.abs(st.v) / 4) / (1 + Math.abs(st.v) * .025) * wf;
  st.yaw -= rate * dt * (st.v < 0 ? -1 : 1);
  // grau: torque do motor contra a gravidade em volta do eixo traseiro
  const sf = smooth(1.2, 4.5, st.v) * (1.08 - .3 * st.v / def.vmax);
  let lift = 0;
  if (inp.grau) lift = def.lift * sf; else if (inp.gas && st.theta > .05) lift = def.lift * .36 * sf;
  if (st.theta > 0 || lift > GRAV * Math.sin(TB)) {
    let al = lift - GRAV * Math.sin(TB - st.theta) - DAMP * st.omega;
    if (settings.assist && st.theta > .2) al += 9 * (.8 - st.theta);
    if (inp.brake) al -= 12;
    st.omega += al * dt; st.theta += st.omega * dt;
    if (st.theta <= 0) { if (st.omega < -2.4) { st.shake = .25; noiseHit(.35, .25, 300); } st.theta = 0; st.omega = 0; }
  }
  if (st.theta > TCRASH) { crash('VIROU!'); return; }
  st.x += Math.sin(st.yaw) * st.v * dt; st.z += Math.cos(st.yaw) * st.v * dt;
  collide(false);
  if (!st.crashed) grauLogic(dt);
}
function collide(passive) {
  const r = .55; let hit = null;
  for (const o of near(st.x, st.z)) {
    if (o.t === 'b') {
      const cx = clamp(st.x, o.minx, o.maxx), cz = clamp(st.z, o.minz, o.maxz);
      let dx = st.x - cx, dz = st.z - cz, d = Math.hypot(dx, dz);
      if (d < r) {
        if (d < 1e-4) {
          const pens = [[st.x - o.minx, -1, 0], [o.maxx - st.x, 1, 0], [st.z - o.minz, 0, -1], [o.maxz - st.z, 0, 1]].sort((p, q) => p[0] - q[0])[0];
          dx = pens[1]; dz = pens[2]; d = 1;
          st.x = pens[1] ? (pens[1] < 0 ? o.minx - r : o.maxx + r) : st.x; st.z = pens[2] ? (pens[2] < 0 ? o.minz - r : o.maxz + r) : st.z;
        } else { st.x = cx + dx / d * r; st.z = cz + dz / d * r; }
        hit = [dx / d, dz / d];
      }
    } else {
      const dx = st.x - o.x, dz = st.z - o.z, d = Math.hypot(dx, dz), m = r + o.r;
      if (d < m && d > 1e-4) { st.x = o.x + dx / d * m; st.z = o.z + dz / d * m; hit = [dx / d, dz / d]; }
    }
  }
  for (const c of traffic) {
    const dx = st.x - c.x, dz = st.z - c.z, lz = dx * c.fx + dz * c.fz, lx = -dx * c.fz + dz * c.fx;
    const px = PCAR.hw + r - Math.abs(lx), pz = PCAR.hl + r - Math.abs(lz);
    if (px > 0 && pz > 0) {
      let nx, nz;
      if (px < pz) { const s = Math.sign(lx) || 1; nx = -c.fz * s; nz = c.fx * s; st.x += nx * px; st.z += nz * px; }
      else { const s = Math.sign(lz) || 1; nx = c.fx * s; nz = c.fz * s; st.x += nx * pz; st.z += nz * pz; }
      hit = [nx, nz];
    }
  }
  for (const ax of ['x', 'z']) if (Math.abs(st[ax]) > LIM) { const s = Math.sign(st[ax]); st[ax] = s * LIM; hit = ax === 'x' ? [-s, 0] : [0, -s]; }
  if (hit && !passive) {
    const into = -(Math.sin(st.yaw) * hit[0] + Math.cos(st.yaw) * hit[1]) * st.v;
    if (into > 7.5 && st.invul <= 0) crash('BATEU!');
    else if (into > 0) { st.v *= .4; if (into > 3) { st.shake = .15; noiseHit(.25, .2, 500); } }
  }
}
function grauLogic(dt) {
  const g = st.g;
  if (st.theta > .12) {
    if (!g.on) Object.assign(g, { on: true, dist: 0, pts: 0, time: 0, perfect: 0, maxV: 0, turn: 0, tAcc: 0, py: st.yaw, inters: 0, lastI: null, low: 0 });
    const ds = Math.abs(st.v) * dt, zone = st.theta >= .6 && st.theta <= 1.05;
    g.dist += ds; g.time += dt; if (zone) g.perfect += dt;
    g.pts += ds * 10 * (zone ? 2 : 1); g.maxV = Math.max(g.maxV, st.v);
    g.tAcc += st.yaw - g.py; g.py = st.yaw; g.turn = Math.max(g.turn, Math.abs(g.tAcc));
    const I = interAt(st.x, st.z); if (I !== null && I !== g.lastI) { g.inters++; g.lastI = I; }
    g.low = 0; g.zone = zone;
    checkMissions(g);
  } else if (g.on) { g.low += dt; if (g.low > .25) bank(); }
}
function bank() {
  const g = st.g; g.on = false;
  if (g.dist < 3) return;
  st.combo = st.t - st.lastBank < 5 ? Math.min(5, st.combo + 1) : 1; st.lastBank = st.t;
  const pts = Math.round(g.pts * st.combo); st.score += pts;
  recs.dist = Math.max(recs.dist, Math.round(g.dist)); recs.pts = Math.max(recs.pts, pts); recs.total += pts; store.set('recs', recs);
  pop(`GRAU DE ${Math.round(g.dist)} m`, `+${pts.toLocaleString('pt-BR')}${st.combo > 1 ? '  combo ×' + st.combo : ''}`);
  checkMissions(g);
}
function crash(msg) {
  if (st.crashed) return;
  st.crashed = true; st.crashT = 2.3; st.g.on = false; st.combo = 0; st.shake = .5;
  fallSide = st.lean >= 0 ? 1 : -1;
  pop(msg, 'grau perdido');
  noiseHit(.8, .7, 1200);
  try { navigator.vibrate?.(200); } catch (e) { }
  const r = bike.rider; scene.attach(r);
  riderVel.set(Math.sin(st.yaw) * st.v * .7, 3.2 + st.theta * 2, Math.cos(st.yaw) * st.v * .7);
  riderSpin.set(rr(-4, 4), rr(-2, 2), rr(-3, 3));
}
function respawn() {
  st.crashed = false; st.v = 0; st.theta = 0; st.omega = 0; st.steer = 0; st.lean = 0; st.invul = 1.5;
  const ix = clamp(Math.round((st.x - rc(0)) / CELL), 0, N), iz = clamp(Math.round((st.z - rc(0)) / CELL), 0, N);
  if (Math.abs(st.z - rc(iz)) < Math.abs(st.x - rc(ix))) {
    const s = Math.sin(st.yaw) >= 0 ? 1 : -1; st.yaw = s * PI / 2; st.z = rc(iz) + LANE * s; st.x = clamp(st.x, -HALF + 2, HALF - 2);
  } else {
    const s = Math.cos(st.yaw) >= 0 ? 1 : -1; st.yaw = s > 0 ? 0 : PI; st.x = rc(ix) - LANE * s; st.z = clamp(st.z, -HALF + 2, HALF - 2);
  }
  const r = bike.rider; bike.pitch.add(r); r.position.copy(bike.hip); r.rotation.set(0, 0, 0);
}
function checkMissions(g) {
  for (const m of MISS) if (!done.has(m.id) && m.ck(g, st)) {
    done.add(m.id); store.set('missoes', [...done]); toast('Missão cumprida: ' + m.t);
  }
}

/* ---------------- visual da moto e câmera ---------------- */
function surfaceY(x, z) { return onBlock(x, z) ? .16 : 0; }
function updateBikeVisual(dt) {
  const b = bike, k = b.k;
  st.y += (surfaceY(st.x, st.z) - st.y) * Math.min(1, dt * 18);
  b.root.position.set(st.x, st.y, st.z); b.root.rotation.y = st.yaw;
  const target = st.crashed ? fallSide * 1.35 : st.steer * Math.min(1, Math.abs(st.v) / 10) * .42 * (st.theta > .12 ? .5 : 1);
  st.lean += (target - st.lean) * Math.min(1, dt * (st.crashed ? 3 : 6));
  b.lean.rotation.z = st.lean;
  b.pitch.rotation.x = -st.theta;
  b.steer.rotation.y = -st.steer * .45 / (1 + Math.abs(st.v) * .08);
  b.wR.rotation.x += st.v / k.rr * dt; b.wF.rotation.x += (st.theta > .1 ? st.v * .6 : st.v) / k.rf * dt;
  if (!st.crashed) {
    b.torso.rotation.x = .42 - st.theta * .85 + (mode === 'play' ? 0 : .05);
    b.torso.rotation.z = -st.lean * .3;
    updateArms();
  } else {
    const r = b.rider;
    riderVel.y -= 9.8 * dt; r.position.addScaledVector(riderVel, dt);
    if (r.position.y < .25) { r.position.y = .25; riderVel.y *= -.3; riderVel.x *= .6; riderVel.z *= .6; riderSpin.multiplyScalar(.6); }
    r.rotation.x += riderSpin.x * dt; r.rotation.y += riderSpin.y * dt; r.rotation.z += riderSpin.z * dt;
  }
}
const camPos = new V3(), camLook = new V3(), _t = new V3(), _l = new V3();
let camInit = false, orbit = 0;
const CAMS = ['Atrás', 'Lateral', 'Capacete'];
function cycleCam() { settings.cam = (settings.cam + 1) % 3; store.set('settings', settings); toast('Câmera: ' + CAMS[settings.cam]); camInit = false; }
function updateCamera(dt) {
  const fx = Math.sin(st.yaw), fz = Math.cos(st.yaw), v = Math.abs(st.v);
  const portrait = innerHeight > innerWidth;
  let fov = (portrait ? 74 : 60) + v * .3, k = 1 - Math.exp(-dt * 6);
  if (mode !== 'play') {
    orbit += dt * .22;
    const r = portrait ? 6.5 : 5.2;
    _t.set(st.x + Math.sin(orbit) * r, st.y + 1.5, st.z + Math.cos(orbit) * r);
    _l.set(st.x, st.y + (portrait ? .4 : .75), st.z);
    if (portrait) _l.y -= .6;
    k = 1 - Math.exp(-dt * 3); fov = portrait ? 66 : 50;
  } else if (settings.cam === 0) {
    const dist = 5 + v * .04 + (st.theta > .12 ? .8 : 0), hgt = 2 - st.theta * .4;
    const side = smooth(.1, .7, st.theta) * 2.6;
    _t.set(st.x - fx * dist + fz * side, st.y + hgt, st.z - fz * dist - fx * side);
    _l.set(st.x + fx * 2.5, st.y + 1 + st.theta * .5, st.z + fz * 2.5);
  } else if (settings.cam === 1) {
    const rx = -fz, rz = fx;
    _t.set(st.x - rx * 4.6 - fx * 1.8, st.y + 1, st.z - rz * 4.6 - fz * 1.8);
    _l.set(st.x + fx * 1.2, st.y + .9, st.z + fz * 1.2);
    k = 1 - Math.exp(-dt * 8);
  } else {
    bike.helmet.getWorldPosition(_t); _t.x += fx * .12; _t.z += fz * .12; _t.y += .06;
    const c = Math.cos(st.theta * .7), s = Math.sin(st.theta * .7);
    _l.set(_t.x + fx * c * 10, _t.y - 1.6 + s * 10, _t.z + fz * c * 10);
    k = 1; fov = portrait ? 80 : 72;
  }
  if (!camInit) { camPos.copy(_t); camLook.copy(_l); camInit = true; }
  camPos.lerp(_t, k); camLook.lerp(_l, settings.cam === 2 && mode === 'play' ? 1 : Math.min(1, k * 1.5));
  if (camPos.y < .4) camPos.y = .4;
  camera.position.copy(camPos);
  if (st.shake > 0) { st.shake -= dt; const s = st.shake * .25; camera.position.x += (Math.random() - .5) * s; camera.position.y += (Math.random() - .5) * s; }
  camera.lookAt(camLook);
  if (settings.cam === 2 && mode === 'play') camera.rotateZ(-st.lean * .6);
  camera.fov += (fov - camera.fov) * Math.min(1, dt * 3); camera.updateProjectionMatrix();
  sky.position.copy(camera.position);
  // sombra acompanha a moto
  const sx = Math.round(st.x / 2) * 2, sz = Math.round(st.z / 2) * 2;
  sun.target.position.set(sx, 0, sz); sun.position.set(sx + sunDir.x * 150, sunDir.y * 150, sz + sunDir.z * 150);
}

/* ---------------- interface ---------------- */
function pop(a, b) { const p = $('pop'); p.innerHTML = ''; p.append(a); if (b) { const s = document.createElement('small'); s.textContent = b; p.append(s); } p.classList.remove('show'); void p.offsetWidth; p.classList.add('show'); }
let toastT = 0;
function toast(t) { const el = $('toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), 2600); }
const arcPt = t => { const a = PI - t * PI; return [75 + 60 * Math.cos(a), 78 - 60 * Math.sin(a)]; };
const arc = (t0, t1) => { const [x0, y0] = arcPt(t0), [x1, y1] = arcPt(t1); return `M${x0.toFixed(1)} ${y0.toFixed(1)} A60 60 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`; };
$('gZone').setAttribute('d', arc(.6 / TCRASH, 1.05 / TCRASH));
$('gDanger').setAttribute('d', arc(1.25 / TCRASH, 1));
const hudLast = {};
function setText(id, v) { if (hudLast[id] !== v) { hudLast[id] = v; $(id).textContent = v; } }
function updateHUD() {
  setText('vel', String(Math.round(Math.abs(st.v) * 3.6)));
  setText('pts', st.score.toLocaleString('pt-BR'));
  setText('ptsL', st.combo > 1 && st.t - st.lastBank < 5 ? `pontos · combo ×${st.combo}` : 'pontos');
  const g = st.g, on = g.on && !st.crashed;
  $('grauBox').classList.toggle('on', on);
  if (on) {
    setText('grauM', Math.round(g.dist) + ' m');
    setText('grauX', st.theta > 1.25 ? 'CUIDADO! VAI VIRAR' : g.zone ? 'ZONA VERDE ×2' : 'GRAU');
    $('gNeedle').setAttribute('transform', `rotate(${(-90 + clamp(st.theta / TCRASH, 0, 1) * 180).toFixed(1)} 75 78)`);
  }
}
function renderMenu() {
  $('bikes').innerHTML = BIKES.map(b => `<button class="bk${b.id === settings.bike ? ' on' : ''}" data-b="${b.id}"><b>${b.nome}</b><small>${b.desc}</small></button>`).join('');
  const d = BIKES.find(b => b.id === settings.bike) || BIKES[0];
  $('stats').innerHTML = [['Velocidade', d.vmax / 41], ['Aceleração', d.acc / 10], ['Grau', (d.lift - 11) / 4.4], ['Curva', d.turn / 2.1]]
    .map(([n, v]) => `<div class="st">${n}<i style="--w:${Math.round(v * 100)}%"></i></div>`).join('');
  $('cores').innerHTML = COLORS.map(c => `<button class="cor${c === settings.cor ? ' on' : ''}" style="--c:${c}" data-c="${c}" aria-label="Cor ${c}"></button>`).join('');
  $('oTarde').classList.toggle('on', !settings.noite); $('oNoite').classList.toggle('on', settings.noite);
  $('oAssist').classList.toggle('on', settings.assist); $('oSom').classList.toggle('on', settings.som);
  $('recs').innerHTML = [[recs.dist + ' m', 'maior grau'], [recs.pts.toLocaleString('pt-BR'), 'melhor grau'], [recs.total.toLocaleString('pt-BR'), 'pontos no total']]
    .map(([v, l]) => `<div class="rec"><b>${v}</b><small>${l}</small></div>`).join('');
  $('miss').innerHTML = MISS.map(m => `<li class="${done.has(m.id) ? 'ok' : ''}">${m.t}</li>`).join('');
}
function save() { store.set('settings', settings); }
$('bikes').addEventListener('click', e => { const b = e.target.closest('[data-b]'); if (!b) return; settings.bike = b.dataset.b; save(); setBike(); renderMenu(); });
$('cores').addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (!b) return; settings.cor = b.dataset.c; save(); bike.paint.color.set(settings.cor); renderMenu(); });
$('oTarde').onclick = () => { settings.noite = false; save(); applyTime('tarde'); renderMenu(); };
$('oNoite').onclick = () => { settings.noite = true; save(); applyTime('noite'); renderMenu(); };
$('oAssist').onclick = () => { settings.assist = !settings.assist; save(); renderMenu(); };
$('oSom').onclick = () => { settings.som = !settings.som; save(); renderMenu(); };
$('play').onclick = () => {
  initAudio(); mode = 'play'; camInit = false;
  $('menu').classList.add('hide'); $('hud').classList.remove('hide'); $('pad').classList.remove('hide');
  if (!st.started) { st.started = true; toast('Segure GRAU (Espaço) pra empinar'); }
};
$('hMenu').onclick = openMenu; $('hCam').onclick = cycleCam; $('hReset').onclick = () => { if (!st.crashed) respawn(); };
function openMenu() {
  mode = 'menu'; keys.clear(); touch.clear(); padClass(); st.v = 0; if (st.g.on) bank(); st.theta = 0; st.omega = 0;
  if (st.crashed) respawn();
  $('play').textContent = 'CONTINUAR'; renderMenu();
  $('menu').classList.remove('hide'); $('hud').classList.add('hide'); $('pad').classList.add('hide');
}
function setBike() {
  if (bike) scene.remove(bike.root);
  bike = buildBike(BIKES.find(b => b.id === settings.bike) || BIKES[0], settings.cor);
  const t = TIMES[settings.noite ? 'noite' : 'tarde'];
  bike.light.intensity = t.bike * 60; bike.headMat.emissiveIntensity = t.head * 1.5 + .5;
}
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize);
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play') openMenu(); });

/* ---------------- laço principal ---------------- */
let last = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - (last || now)) / 1000); last = now;
  const inp = mode === 'play' ? input() : { gas: false, brake: false, grau: false, steer: 0 };
  if (mode === 'play') { st.t += dt; for (let i = 0; i < 3; i++) step(dt / 3, inp); }
  updateTraffic(dt);
  updateBikeVisual(dt);
  updateCamera(dt);
  updateAudio(dt, inp);
  if (mode === 'play') updateHUD();
  renderer.render(scene, camera);
}
async function start(data) {
  try { await Promise.race([document.fonts.load('40px Anton'), new Promise(r => setTimeout(r, 1500))]); } catch (e) { }
  await new Promise(r => setTimeout(r, 30));
  buildCity();
  spawnTraffic(16);
  setBike();
  applyTime(settings.noite ? 'noite' : 'tarde');
  if (data && typeof data.x === 'number') { st.x = data.x; st.z = data.z; st.yaw = data.yaw; st.score = data.score | 0; }
  resize(); renderMenu();
  $('load').classList.add('out'); $('menu').classList.remove('hide');
  requestAnimationFrame(frame);
  window.__grau = { st, settings };
}
window.claude?.hot?.snapshot?.(() => ({ x: st.x, z: st.z, yaw: st.yaw, score: st.score }));
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
