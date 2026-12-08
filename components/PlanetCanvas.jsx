'use client';

import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { GammaCorrectionShader } from 'three/examples/jsm/shaders/GammaCorrectionShader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { clamp, sample, STOPS_X, STOPS_Y, STOPS_S } from '../lib/planetMath';

const CONFIG = {
  rimColor: '#43C6F7',
  rimPower: 3.4,
  nightLights: 7.5,
  terrainDepth: 0.33,
  terrainShade: 1.3,
  oceanGlint: 0.25,
  oceanDeep: 0.22,
  oceanFlow: 1.4,
  oceanFlowSpeed: 0.8,
  oceanFlowScale: 2.1,
  glowColor: '#738AD4',
  glowIntensity: 1.35,
  planetRadius: 1.95,
  spin: 0.03,
  initRotation: 2.07,
  tilt: 0.37,
  autoRotate: 0,
  cloud1Height: 1.005,
  cloud1Opacity: 0.38,
  cloud1Spin: 0.06,
  cloud2Height: 1.03,
  cloud2Opacity: 0.3,
  cloud2Spin: 0.14,
  cloud3Height: 1.075,
  cloud3Opacity: 0.28,
  cloud3Spin: 0.1,
  bgColor: '#040a1e',
  flameColor: '#738AD4',
  flameColor2: '#A552A4',
  flameAmt: 0.12,
  atmoColor: '#9fc4ff',
  atmoCount: 320,
  atmoSize: 22,
  atmoSpeed: 0.8,
  starColor: '#cfe0ff',
  starCount: 1400,
  starSize: 1.6,
  starFlicker: 1,
  markerColor: '#ffd27a',
  markerCount: 60,
  markerSize: 16,
  markerSpeed: 0.5,
};

const LAYERS = { NONE: 0, TORUS_SCENE: 1, BLOOM_SCENE: 2, ENTIRE_SCENE: 3 };
const ASSET_BASE_URL = 'https://api.getlayers.ai/storage/v1/object/public/public/assets/ascend-d9857ad1f2';
const PLANET_GLB = `${ASSET_BASE_URL}/planet.glb`;
const PLANET_LIGHTS_GLB = `${ASSET_BASE_URL}/planet-lights.glb`;
const PLANET_CLOUDS_PNG = `${ASSET_BASE_URL}/planet-clouds.png`;

const SNOISE = `
vec4 permute(vec4 x){return mod(((x*34.0)+1.0)*x, 289.0);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159 - 0.85373472095314 * r;}
float snoise(vec3 v){
  const vec2 C = vec2(1.0/6.0, 1.0/3.0); const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy)); vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz); vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy); vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + 1.0 * C.xxx; vec3 x2 = x0 - i2 + 2.0 * C.xxx; vec3 x3 = x0 - 1.0 + 3.0 * C.xxx;
  i = mod(i, 289.0);
  vec4 p = permute(permute(permute(i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 1.0/7.0; vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z *ns.z);
  vec4 x_ = floor(j * ns.z); vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ *ns.x + ns.yyyy; vec4 y = y_ *ns.x + ns.yyyy; vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy); vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0)*2.0 + 1.0; vec4 s1 = floor(b1)*2.0 + 1.0; vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy; vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww;
  vec3 p0 = vec3(a0.xy,h.x); vec3 p1 = vec3(a0.zw,h.y); vec3 p2 = vec3(a1.xy,h.z); vec3 p3 = vec3(a1.zw,h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2, p2), dot(p3,p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.5 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0); m = m * m;
  return 42.0 * dot(m*m, vec4(dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3)));
}
`;

function hexToVec3(hex) {
  const c = new THREE.Color(hex);
  return new THREE.Vector3(c.r, c.g, c.b);
}

async function decodeGLBImage(binBytes, view, mimeType, targetSize) {
  const slice = binBytes.slice(view.byteOffset || 0, (view.byteOffset || 0) + view.byteLength);
  const blob = new Blob([slice], { type: mimeType || 'image/webp' });
  try {
    return await createImageBitmap(blob, {
      resizeWidth: targetSize,
      resizeHeight: targetSize,
      resizeQuality: 'high',
    });
  } catch (_) {
    const url = URL.createObjectURL(blob);
    try {
      const img = await new Promise((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = reject;
        el.src = url;
      });
      const c = document.createElement('canvas');
      c.width = targetSize;
      c.height = targetSize;
      c.getContext('2d').drawImage(img, 0, 0, targetSize, targetSize);
      return c;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}

async function fetchCompactGLB(url, imageResizes, stripGeometry = true) {
  const resp = await fetch(url, { mode: 'cors' });
  if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
  const buf = await resp.arrayBuffer();
  const dv = new DataView(buf);
  const jsonLen = dv.getUint32(12, true);
  const jsonText = new TextDecoder().decode(new Uint8Array(buf, 20, jsonLen));
  const gltf = JSON.parse(jsonText);
  const binHeaderOffset = 20 + jsonLen;
  const binLen = dv.getUint32(binHeaderOffset, true);
  const binBytes = new Uint8Array(buf, binHeaderOffset + 8, binLen);

  const bitmaps = {};
  if (gltf.images && gltf.bufferViews) {
    for (const [idxStr, spec] of Object.entries(imageResizes)) {
      const imgDef = gltf.images[Number(idxStr)];
      if (!imgDef) continue;
      const bv = gltf.bufferViews[imgDef.bufferView];
      if (!bv) continue;
      bitmaps[spec.key] = await decodeGLBImage(binBytes, bv, imgDef.mimeType, spec.size);
    }
  }
  if (!stripGeometry) return { strippedBuf: null, bitmaps };

  delete gltf.images;
  delete gltf.textures;
  delete gltf.samplers;
  if (Array.isArray(gltf.materials)) {
    for (const m of gltf.materials) {
      delete m.normalTexture;
      delete m.emissiveTexture;
      delete m.occlusionTexture;
      if (m.pbrMetallicRoughness) {
        delete m.pbrMetallicRoughness.baseColorTexture;
        delete m.pbrMetallicRoughness.metallicRoughnessTexture;
      }
    }
  }

  const newJsonBytes = new TextEncoder().encode(JSON.stringify(gltf));
  const pad = (4 - (newJsonBytes.length % 4)) % 4;
  const paddedJsonLen = newJsonBytes.length + pad;
  const totalLen = 12 + 8 + paddedJsonLen + 8 + binLen;
  const out = new ArrayBuffer(totalLen);
  const outDv = new DataView(out);
  const outU8 = new Uint8Array(out);

  outDv.setUint32(0, 0x46546C67, true);
  outDv.setUint32(4, 2, true);
  outDv.setUint32(8, totalLen, true);
  outDv.setUint32(12, paddedJsonLen, true);
  outDv.setUint32(16, 0x4E4F534A, true);
  outU8.set(newJsonBytes, 20);
  for (let i = 0; i < pad; i++) outU8[20 + newJsonBytes.length + i] = 0x20;
  const outBinOffset = 20 + paddedJsonLen;
  outDv.setUint32(outBinOffset, binLen, true);
  outDv.setUint32(outBinOffset + 4, 0x004E4942, true);
  outU8.set(binBytes, outBinOffset + 8);

  return { strippedBuf: out, bitmaps };
}

function start2DPlanetFallback(fb) {
  const ctx = fb.getContext('2d');
  if (!ctx) return () => {};

  let disposed = false;
  let rafId = 0;
  let diffuseBmp = null;
  let nightBmp = null;
  let cloudBmp = null;

  fetchCompactGLB(PLANET_GLB, { 1: { key: 'diffuse', size: 1024 } }, false)
    .then((d) => {
      if (!disposed) diffuseBmp = d.bitmaps.diffuse || null;
    })
    .catch(() => {});
  fetchCompactGLB(PLANET_LIGHTS_GLB, { 0: { key: 'night', size: 512 } }, false)
    .then((d) => {
      if (!disposed) nightBmp = d.bitmaps.night || null;
    })
    .catch(() => {});

  const cloudImg = new Image();
  cloudImg.crossOrigin = 'anonymous';
  cloudImg.onload = () => {
    if (!disposed) cloudBmp = cloudImg;
  };
  cloudImg.src = PLANET_CLOUDS_PNG;

  const stars = Array.from({ length: 240 }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: 0.45 + Math.random() * 1.35,
    seed: Math.random() * Math.PI * 2,
    a: 0.25 + Math.random() * 0.65,
  }));
  const dots = Array.from({ length: 24 }, () => ({
    ang: (Math.random() - 0.5) * 1.9,
    rad: 0.4 + Math.random() * 0.48,
    seed: Math.random() * 10,
  }));

  let curP = 0;
  let curX = STOPS_X[0].v;
  let curY = STOPS_Y[0].v;
  let curS = STOPS_S[0].v;
  let lastT = performance.now() * 0.001;

  function resizeFb() {
    const d = Math.min(window.devicePixelRatio || 1, 1.25);
    fb.width = Math.max(1, Math.floor(window.innerWidth * d));
    fb.height = Math.max(1, Math.floor(window.innerHeight * d));
  }
  resizeFb();
  window.addEventListener('resize', resizeFb);

  function drawWrappedEquirectBand(tex, tw, th, uStart, dx, dy, bandW, bandH, sy, sh, uMin = 0.05, uMax = 0.85, visFrac = 0.36) {
    const span = uMax - uMin;
    const u = uMin + (((uStart % span) + span) % span);
    const sx = u * tw;
    const sw = visFrac * tw;
    const maxX = uMax * tw;
    if (sx + sw <= maxX) {
      ctx.drawImage(tex, sx, sy, sw, sh, dx, dy, bandW, bandH);
    } else {
      const w1 = maxX - sx;
      const r1 = w1 / sw;
      ctx.drawImage(tex, sx, sy, w1, sh, dx, dy, bandW * r1, bandH);
      ctx.drawImage(tex, uMin * tw, sy, sw - w1, sh, dx + bandW * r1, dy, bandW * (1 - r1), bandH);
    }
  }

  function drawFb(nowMs) {
    if (disposed) return;
    rafId = requestAnimationFrame(drawFb);
    const now = nowMs * 0.001;
    const dt = Math.min(Math.max(now - lastT, 0), 0.05);
    lastT = now;
    const w = fb.width;
    const h = fb.height;
    const maxScroll = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1);
    const pTarget = clamp(window.scrollY / maxScroll, 0, 1);
    curP += (pTarget - curP) * Math.min(1, dt * 4.5);
    const sideScale = clamp(window.innerWidth / 1200, 0.5, 1);
    const k = Math.min(1, dt * 3.2);
    curX += (sample(STOPS_X, curP) * sideScale - curX) * k;
    curY += (sample(STOPS_Y, curP) - curY) * k;
    curS += (sample(STOPS_S, curP) - curS) * k;

    const bg = ctx.createRadialGradient(w * 0.5, h * 0.42, 0, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
    bg.addColorStop(0, '#07112e');
    bg.addColorStop(1, '#04060f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    for (const s of stars) {
      const tw = 0.55 + 0.45 * Math.sin(now * 1.4 + s.seed);
      ctx.fillStyle = `rgba(207,224,255,${(s.a * tw).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    const unit = h / 5.82;
    const cx = w * 0.5 + curX * unit;
    const cy = h * 0.5 - curY * unit;
    const rad = CONFIG.planetRadius * curS * unit;

    const halo = ctx.createRadialGradient(cx, cy, rad * 0.8, cx, cy, rad * 1.52);
    halo.addColorStop(0, 'rgba(67,198,247,.32)');
    halo.addColorStop(0.45, 'rgba(115,138,212,.16)');
    halo.addColorStop(0.75, 'rgba(165,82,164,.07)');
    halo.addColorStop(1, 'rgba(4,6,15,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, rad * 1.52, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.clip();

    const baseSphere = ctx.createRadialGradient(cx - rad * 0.35, cy - rad * 0.42, rad * 0.08, cx, cy, rad * 1.05);
    baseSphere.addColorStop(0, '#143a62');
    baseSphere.addColorStop(0.5, '#071936');
    baseSphere.addColorStop(1, '#030612');
    ctx.fillStyle = baseSphere;
    ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);

    const spinU = 0.24 + Math.sin(now * 0.08) * 0.04 + curP * 0.16;
    if (diffuseBmp) {
      const tw = diffuseBmp.width;
      const th = diffuseBmp.height;
      const bands = 128;
      const stepH = (rad * 2) / bands;
      const vMin = 0.168;
      const vSpan = 0.77;
      for (let i = 0; i < bands; i++) {
        const yn = ((i + 0.5) / bands) * 2 - 1;
        const chord = Math.sqrt(Math.max(0.02, 1 - yn * yn));
        const bandW = rad * 2 * Math.min(1.06, chord + 0.08);
        const dx = cx - bandW * 0.5;
        const dy = cy - rad + i * stepH;
        const sy = (vMin + (i / bands) * vSpan) * th;
        const sh = (vSpan / bands) * th;
        drawWrappedEquirectBand(diffuseBmp, tw, th, spinU, dx, dy, bandW, stepH + 1.2, sy, sh);
      }
    }

    if (cloudBmp) {
      ctx.save();
      ctx.globalAlpha = 0.22;
      ctx.globalCompositeOperation = 'screen';
      drawWrappedEquirectBand(
        cloudBmp,
        cloudBmp.width,
        cloudBmp.height,
        spinU * 1.35 + now * 0.004,
        cx - rad,
        cy - rad,
        rad * 2,
        rad * 2,
        0,
        cloudBmp.height,
        0,
        1,
        0.5
      );
      ctx.restore();
    }

    const terminator = ctx.createLinearGradient(cx - rad * 0.9, cy - rad * 0.65, cx + rad * 0.85, cy + rad * 0.55);
    terminator.addColorStop(0, 'rgba(67,198,247,0.06)');
    terminator.addColorStop(0.42, 'rgba(5,12,28,0.22)');
    terminator.addColorStop(0.72, 'rgba(3,7,18,0.78)');
    terminator.addColorStop(1, 'rgba(2,4,12,0.94)');
    ctx.fillStyle = terminator;
    ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);

    if (nightBmp) {
      ctx.save();
      ctx.globalAlpha = 0.72;
      ctx.globalCompositeOperation = 'lighter';
      const nBands = 72;
      const nStep = (rad * 2) / nBands;
      const nw = nightBmp.width;
      const nh = nightBmp.height;
      const nvMin = 0.168;
      const nvSpan = 0.77;
      for (let i = 0; i < nBands; i++) {
        const yn = ((i + 0.5) / nBands) * 2 - 1;
        const chord = Math.sqrt(Math.max(0.02, 1 - yn * yn));
        const bandW = rad * 2 * Math.min(1.06, chord + 0.08);
        const sy = (nvMin + (i / nBands) * nvSpan) * nh;
        const sh = (nvSpan / nBands) * nh;
        drawWrappedEquirectBand(nightBmp, nw, nh, spinU, cx - bandW * 0.5, cy - rad + i * nStep, bandW, nStep + 1.2, sy, sh);
      }
      ctx.restore();
    }

    const rim = ctx.createRadialGradient(cx, cy, rad * 0.84, cx, cy, rad);
    rim.addColorStop(0, 'rgba(67,198,247,0)');
    rim.addColorStop(0.8, 'rgba(67,198,247,.18)');
    rim.addColorStop(0.96, 'rgba(67,198,247,.68)');
    rim.addColorStop(1, 'rgba(165,82,164,.38)');
    ctx.fillStyle = rim;
    ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);

    for (const d of dots) {
      const dx = cx + Math.sin(d.ang + curP * 1.5 + now * 0.03) * rad * d.rad;
      const dy = cy - Math.cos(d.ang * 0.7) * rad * (0.35 + d.rad * 0.45);
      const pulse = 0.45 + 0.55 * Math.sin(now * 2.1 + d.seed);
      ctx.fillStyle = `rgba(255,210,122,${(0.75 * pulse).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(dx, dy, Math.max(1.5, rad * 0.007), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  rafId = requestAnimationFrame(drawFb);
  return () => {
    disposed = true;
    cancelAnimationFrame(rafId);
    window.removeEventListener('resize', resizeFb);
  };
}

function createSafeRenderer(canvas) {
  const probe = document.createElement('canvas');
  const opts = { antialias: false, alpha: true, powerPreference: 'default', failIfMajorPerformanceCaveat: false };
  let hasWebGL2 = false;
  let hasWebGL1 = false;
  try {
    hasWebGL2 = !!probe.getContext('webgl2', opts);
  } catch (_) {}
  if (!hasWebGL2) {
    try {
      hasWebGL1 = !!(probe.getContext('webgl', opts) || probe.getContext('experimental-webgl', opts));
    } catch (_) {}
  }
  if (!hasWebGL2 && !hasWebGL1) return null;
  try {
    return hasWebGL2 ? new THREE.WebGLRenderer({ canvas, ...opts }) : new THREE.WebGL1Renderer({ canvas, ...opts });
  } catch (_) {
    return null;
  }
}

function makeGLBTexture(bitmap, srgb) {
  const tex = new THREE.Texture(bitmap);
  tex.flipY = false;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  if (srgb) tex.encoding = THREE.sRGBEncoding;
  tex.needsUpdate = true;
  return tex;
}

export default function PlanetCanvas() {
  const canvasRef = useRef(null);
  const [fallbackMode, setFallbackMode] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    if (fallbackMode) {
      return start2DPlanetFallback(canvas);
    }

    const renderer = createSafeRenderer(canvas);
    if (!renderer) {
      setFallbackMode(true);
      return undefined;
    }

    let disposed = false;
    let glRafId = 0;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
    renderer.setPixelRatio(dpr);
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.shadowMap.enabled = false;

    const onContextLost = (e) => {
      e.preventDefault();
      if (!disposed) {
        disposed = true;
        cancelAnimationFrame(glRafId);
        setFallbackMode(true);
      }
    };
    canvas.addEventListener('webglcontextlost', onContextLost, false);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x000000);

    const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 200);
    camera.position.set(0, 0, 8);
    camera.layers.enable(LAYERS.BLOOM_SCENE);
    camera.layers.enable(LAYERS.ENTIRE_SCENE);
    scene.add(camera);

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.95);
    ambientLight.layers.set(LAYERS.ENTIRE_SCENE);
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 0.65);
    dirLight.position.set(0, 10, 2);
    dirLight.layers.set(LAYERS.ENTIRE_SCENE);
    scene.add(dirLight);

    const w = window.innerWidth;
    const h = window.innerHeight;
    const uRes = new THREE.Vector2(w * dpr, h * dpr);

    const bloomW = Math.max(1, Math.floor(w * 0.5));
    const bloomH = Math.max(1, Math.floor(h * 0.5));
    const bloomComposer = new EffectComposer(renderer);
    bloomComposer.setPixelRatio(1);
    bloomComposer.setSize(bloomW, bloomH);
    bloomComposer.renderToScreen = false;
    bloomComposer.addPass(new RenderPass(scene, camera));
    bloomComposer.addPass(new UnrealBloomPass(new THREE.Vector2(bloomW, bloomH), 0.35, 0.45, 0.35));
    bloomComposer.addPass(new ShaderPass(GammaCorrectionShader));

    const FinalPass = {
      uniforms: {
        iTime: { value: 0 },
        tDiffuse: { value: null },
        bloomTexture: { value: null },
        haloTexture: { value: null },
        uBg: { value: hexToVec3(CONFIG.bgColor) },
        uFlameA: { value: hexToVec3(CONFIG.flameColor) },
        uFlameB: { value: hexToVec3(CONFIG.flameColor2) },
        uFlameAmt: { value: CONFIG.flameAmt },
      },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position, 1.0); }`,
      fragmentShader: `
        uniform float iTime; uniform sampler2D tDiffuse; uniform sampler2D bloomTexture; uniform sampler2D haloTexture;
        uniform vec3 uBg; uniform vec3 uFlameA; uniform vec3 uFlameB; uniform float uFlameAmt;
        varying vec2 vUv;
        vec3 warp3d(vec3 pos, float t){ float curv=.8,a=1.9,b=0.7; pos*=2.;
          pos.x+=curv*sin(t+a*pos.y)+t*b; pos.y+=curv*cos(t+a*pos.x);
          pos.y+=curv*sin(t+a*pos.z)+t*b; pos.z+=curv*cos(t+a*pos.y);
          pos.z+=curv*sin(t+a*pos.x)+t*b; pos.x+=curv*cos(t+a*pos.z);
          return 0.5+0.5*cos(pos.xyz+vec3(1,2,4)); }
        void main(){
          vec2 uv = 2.*vUv - 1.;
          vec3 w = pow(warp3d(vec3(uv.x, sin(uv.y), uv.y), iTime*1.5), vec3(1.5));
          vec3 flame = 1.5*uFlameA*w.x; flame*=w.y; flame += uFlameB*w.z;
          flame *= smoothstep(0.25, 1., abs(uv.y));
          float md = smoothstep(-0.7, 1., -uv.y*uv.x); flame *= md*md;
          vec3 bg = uBg * (1.0 - 0.4 * length(uv));
          vec3 halo = texture2D(haloTexture, vUv).xyz;
          float dither = (fract(sin(dot(vUv, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
          gl_FragColor = vec4(bg + flame*uFlameAmt + texture2D(bloomTexture, vUv).xyz + texture2D(tDiffuse, vUv).xyz + halo + dither, 1.);
        }`,
    };

    const finalComposer = new EffectComposer(renderer);
    finalComposer.setPixelRatio(dpr);
    finalComposer.setSize(w, h);
    finalComposer.addPass(new RenderPass(scene, camera));
    const finalPass = new ShaderPass(FinalPass);
    finalPass.uniforms.bloomTexture.value = bloomComposer.renderTarget1.texture;
    finalComposer.addPass(finalPass);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.enabled = false;
    controls.autoRotate = true;
    controls.autoRotateSpeed = CONFIG.autoRotate;
    controls.minDistance = 3.5;
    controls.maxDistance = 16;
    controls.target.set(0, 0, 0);

    const worldGroup = new THREE.Group();
    worldGroup.position.set(STOPS_X[0].v, STOPS_Y[0].v, 0);
    worldGroup.scale.setScalar(STOPS_S[0].v);
    scene.add(worldGroup);

    const planetGroup = new THREE.Group();
    planetGroup.rotation.z = CONFIG.tilt;
    planetGroup.rotation.y = CONFIG.initRotation;
    worldGroup.add(planetGroup);

    const cloudGroup = new THREE.Group();
    cloudGroup.rotation.z = CONFIG.tilt;
    cloudGroup.visible = false;
    worldGroup.add(cloudGroup);

    const glowMat = new THREE.ShaderMaterial({
      uniforms: {
        uGlow: { value: hexToVec3(CONFIG.glowColor) },
        uIntensity: { value: CONFIG.glowIntensity },
      },
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `
        uniform vec3 uGlow; uniform float uIntensity; varying vec2 vUv;
        void main(){
          float d = length(vUv - 0.5) * 2.0;
          float a = pow(clamp(1.0 - d, 0.0, 1.0), 2.2);
          gl_FragColor = vec4(uGlow * a * uIntensity, a);
        }`,
      transparent: true,
      side: THREE.DoubleSide,
      depthTest: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const glowMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), glowMat);
    glowMesh.scale.setScalar(CONFIG.planetRadius * 2.15);
    glowMesh.position.z = -0.05;
    glowMesh.renderOrder = 1;
    glowMesh.layers.set(LAYERS.ENTIRE_SCENE);
    worldGroup.add(glowMesh);

    const planetTime = { value: 0 };
    const cloudTime = { value: 0 };
    const starTime = { value: 0 };
    const markerTime = { value: 0 };

    // Starfield
    {
      const count = CONFIG.starCount;
      const positions = new Float32Array(count * 3);
      const seeds = new Float32Array(count);
      const brights = new Float32Array(count);
      for (let i = 0; i < count; i++) {
        const u = Math.random();
        const v = Math.random();
        const theta = 2 * Math.PI * u;
        const phi = Math.acos(2 * v - 1);
        const r = 90;
        positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
        positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
        positions[i * 3 + 2] = r * Math.cos(phi);
        seeds[i] = Math.random() * 100.0;
        brights[i] = 0.35 + Math.random() * 0.65;
      }
      const starGeo = new THREE.BufferGeometry();
      starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      starGeo.setAttribute('seed', new THREE.BufferAttribute(seeds, 1));
      starGeo.setAttribute('bright', new THREE.BufferAttribute(brights, 1));

      const starMat = new THREE.ShaderMaterial({
        uniforms: {
          uTime: starTime,
          uSize: { value: CONFIG.starSize },
          uFlicker: { value: CONFIG.starFlicker },
          uColor: { value: hexToVec3(CONFIG.starColor) },
          uRes: { value: uRes },
        },
        vertexShader: `
          attribute float seed; attribute float bright;
          uniform float uTime; uniform float uSize; uniform float uFlicker; uniform vec2 uRes;
          varying float vTw;
          void main(){
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            float tw = 0.6 + 0.4 * sin(uTime * uFlicker + seed);
            vTw = bright * tw;
            gl_PointSize = max(uSize * uRes.y / 900.0 * (90.0 / max(-mv.z, 1.0)), 1.0);
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: `
          uniform vec3 uColor; varying float vTw;
          void main(){
            vec2 p = gl_PointCoord - 0.5; float l = length(p); if (l > 0.5) discard;
            float core = smoothstep(0.5, 0.0, l);
            gl_FragColor = vec4(uColor, core * vTw);
          }`,
        transparent: true,
        depthWrite: false,
        depthTest: true,
        blending: THREE.AdditiveBlending,
      });
      const starPoints = new THREE.Points(starGeo, starMat);
      starPoints.frustumCulled = false;
      starPoints.layers.set(LAYERS.ENTIRE_SCENE);
      scene.add(starPoints);
    }

    // Ambient atmosphere motes
    {
      const count = CONFIG.atmoCount;
      const positions = new Float32Array(count * 3);
      const sizes = new Float32Array(count);
      const seeds = new Float32Array(count);
      for (let i = 0; i < count; i++) {
        positions[i * 3] = Math.random() * 2 - 1;
        positions[i * 3 + 1] = Math.random() * 2 - 1;
        positions[i * 3 + 2] = Math.random() * 2 - 1;
        sizes[i] = CONFIG.atmoSize * (0.4 + Math.random());
        seeds[i] = Math.random() * 100.0;
      }
      const atmoGeo = new THREE.BufferGeometry();
      atmoGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      atmoGeo.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
      atmoGeo.setAttribute('seed', new THREE.BufferAttribute(seeds, 1));

      const atmoMat = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uRes: { value: uRes },
          uColor: { value: hexToVec3(CONFIG.atmoColor) },
        },
        vertexShader: `
          attribute float size; attribute float seed; uniform float uTime; uniform vec2 uRes;
          varying float vA;
          vec3 warp(vec3 p, float t){ float c=0.9,a=1.9,b=0.02,s=0.05; p*=2.;
            p.x+=c*sin(s*t+a*p.y)+t*b; p.y+=c*cos(s*t+a*p.x); p.y+=c*sin(s*t+a*p.z)+t*b;
            p.z+=c*cos(s*t+a*p.y); p.z+=c*sin(s*t+a*p.x)+t*b; p.x+=c*cos(s*t+a*p.z);
            return cos(p+vec3(1,2,4)); }
          void main(){
            vec3 v = position*4.0 + warp(position, uTime)*1.2;
            vec4 mv = modelViewMatrix * vec4(v, 1.0);
            float r = length(v); float farF = 1.0 - smoothstep(5.0, 6.5, r); float nearF = smoothstep(0.0, 0.5, -mv.z);
            vA = farF * nearF;
            gl_PointSize = size * uRes.y / 900.0 / -mv.z; gl_PointSize = max(gl_PointSize, 1.0);
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: `
          uniform vec3 uColor; varying float vA;
          void main(){ vec2 p = gl_PointCoord - 0.5; float l = length(p); if (l > 0.5) discard;
            float tex = smoothstep(0.5, 0.0, l); gl_FragColor = vec4(uColor * tex, tex * vA * 0.55); }`,
        transparent: true,
        depthWrite: false,
        depthTest: false,
        blending: THREE.AdditiveBlending,
      });
      const atmoPoints = new THREE.Points(atmoGeo, atmoMat);
      atmoPoints.frustumCulled = false;
      atmoPoints.layers.set(LAYERS.ENTIRE_SCENE);
      atmoPoints.onBeforeRender = () => {
        const perfNow = performance.now() * 0.001;
        atmoMat.uniforms.uTime.value = perfNow * CONFIG.atmoSpeed * 8;
        atmoPoints.position.copy(camera.position);
        finalPass.uniforms.iTime.value = perfNow;
      };
      scene.add(atmoPoints);
    }

    // Cloud shells
    const texLoader = new THREE.TextureLoader();
    texLoader.setCrossOrigin('anonymous');
    const cloudMeshes = [];
    const cloudLayers = [
      { hKey: 'cloud1Height', oKey: 'cloud1Opacity', sKey: 'cloud1Spin', ry: 0.0, phase: 0.0 },
      { hKey: 'cloud2Height', oKey: 'cloud2Opacity', sKey: 'cloud2Spin', ry: 2.2, phase: 13.0 },
      { hKey: 'cloud3Height', oKey: 'cloud3Opacity', sKey: 'cloud3Spin', ry: 4.3, phase: 27.0 },
    ];
    texLoader.load(PLANET_CLOUDS_PNG, (cloudTex) => {
      if (disposed) return;
      cloudTex.wrapS = THREE.RepeatWrapping;
      cloudTex.wrapT = THREE.RepeatWrapping;
      cloudTex.repeat.set(5, 5);
      cloudTex.generateMipmaps = false;
      cloudTex.minFilter = THREE.LinearFilter;
      cloudTex.magFilter = THREE.LinearFilter;

      for (const layer of cloudLayers) {
        const geo = new THREE.SphereGeometry(CONFIG.planetRadius * CONFIG[layer.hKey], 48, 48);
        const mat = new THREE.MeshStandardMaterial({
          map: cloudTex,
          transparent: true,
          depthWrite: false,
        });
        mat.onBeforeCompile = (shader) => {
          shader.uniforms.uTime = cloudTime;
          shader.uniforms.noiseScale = { value: 20 };
          shader.uniforms.uSpeedX = { value: 1 };
          shader.uniforms.uSpeedY = { value: 2 };
          shader.uniforms.uSpeedZ = { value: 2 };
          shader.uniforms.uOpacity = { value: CONFIG[layer.oKey] };
          shader.uniforms.uPhase = { value: layer.phase };

          shader.vertexShader = `varying vec2 vCloudUv;\n` + shader.vertexShader.replace(
            'void main(){',
            'void main(){\n  vCloudUv = uv;'
          );
          if (!shader.vertexShader.includes('vCloudUv = uv;')) {
            shader.vertexShader = shader.vertexShader.replace(
              /void\s+main\s*\(\s*\)\s*\{/,
              'void main() {\n  vCloudUv = uv;'
            );
          }

          shader.fragmentShader = `
            uniform float uTime;
            uniform float noiseScale;
            uniform float uSpeedX;
            uniform float uSpeedY;
            uniform float uSpeedZ;
            uniform float uOpacity;
            uniform float uPhase;
            varying vec2 vCloudUv;
            ${SNOISE}
          ` + shader.fragmentShader.replace(
            '#include <dithering_fragment>',
            `#include <dithering_fragment>
            gl_FragColor.rgb = vec3(1.0);
            float cloudNoise = snoise(vec3(vCloudUv.x * noiseScale + uTime * uSpeedX + uPhase, vCloudUv.y * noiseScale - uTime * uSpeedY + uPhase, uTime * uSpeedZ + uPhase));
            float cloudNdv = max(dot(normalize(vNormal), normalize(vViewPosition)), 0.0);
            float cloudEdge = pow(1.0 - cloudNdv, 3.0);
            float cloudMod = mix(cloudNoise, 1.0, cloudEdge);
            float cloudNdl = dot(normalize(vNormal), normalize(vec3(-0.9, 0.18, 0.4)));
            float cloudDay = 1.0 - smoothstep(0.30, -0.30, cloudNdl) * 0.9;
            gl_FragColor.a *= cloudMod * uOpacity * cloudDay;`
          );
        };
        const mesh = new THREE.Mesh(geo, mat);
        mesh.rotation.y = layer.ry;
        mesh.renderOrder = 2;
        mesh.layers.set(LAYERS.ENTIRE_SCENE);
        cloudGroup.add(mesh);
        cloudMeshes.push({ mesh, sKey: layer.sKey });
      }
    });

    function addLandMarkers(planetMesh) {
      const map = planetMesh.material.map;
      if (!map || !map.image) return;
      const img = map.image;
      const iw = img.width || img.naturalWidth || 1024;
      const ih = img.height || img.naturalHeight || 512;
      const off = document.createElement('canvas');
      off.width = iw;
      off.height = ih;
      const ctx = off.getContext('2d');
      ctx.drawImage(img, 0, 0, iw, ih);
      let pixels;
      try {
        pixels = ctx.getImageData(0, 0, iw, ih).data;
      } catch (_) {
        return;
      }

      const geo = planetMesh.geometry;
      const posAttr = geo.attributes.position;
      const uvAttr = geo.attributes.uv;
      if (!posAttr || !uvAttr) return;

      const index = geo.index;
      const triCount = index ? index.count / 3 : posAttr.count / 3;
      const cumAreas = new Float32Array(triCount);
      const a = new THREE.Vector3();
      const b = new THREE.Vector3();
      const c = new THREE.Vector3();
      const ab = new THREE.Vector3();
      const ac = new THREE.Vector3();
      const cross = new THREE.Vector3();

      let totalArea = 0;
      for (let t = 0; t < triCount; t++) {
        const i0 = index ? index.getX(t * 3) : t * 3;
        const i1 = index ? index.getX(t * 3 + 1) : t * 3 + 1;
        const i2 = index ? index.getX(t * 3 + 2) : t * 3 + 2;
        a.fromBufferAttribute(posAttr, i0);
        b.fromBufferAttribute(posAttr, i1);
        c.fromBufferAttribute(posAttr, i2);
        ab.subVectors(b, a);
        ac.subVectors(c, a);
        cross.crossVectors(ab, ac);
        totalArea += 0.5 * cross.length();
        cumAreas[t] = totalArea;
      }

      function pickTri() {
        const r = Math.random() * totalArea;
        let lo = 0;
        let hi = triCount - 1;
        while (lo < hi) {
          const mid = (lo + hi) >> 1;
          if (cumAreas[mid] < r) lo = mid + 1;
          else hi = mid;
        }
        return lo;
      }

      const targetCount = CONFIG.markerCount;
      const markerPos = new Float32Array(targetCount * 3);
      const markerSeed = new Float32Array(targetCount);
      const uva = new THREE.Vector2();
      const uvb = new THREE.Vector2();
      const uvc = new THREE.Vector2();
      const p = new THREE.Vector3();
      const uv = new THREE.Vector2();

      let placed = 0;
      let attempts = 0;
      while (placed < targetCount && attempts < targetCount * 60) {
        attempts++;
        const t = pickTri();
        const i0 = index ? index.getX(t * 3) : t * 3;
        const i1 = index ? index.getX(t * 3 + 1) : t * 3 + 1;
        const i2 = index ? index.getX(t * 3 + 2) : t * 3 + 2;

        let r1 = Math.random();
        let r2 = Math.random();
        if (r1 + r2 > 1) {
          r1 = 1 - r1;
          r2 = 1 - r2;
        }
        const r0 = 1 - r1 - r2;

        a.fromBufferAttribute(posAttr, i0);
        b.fromBufferAttribute(posAttr, i1);
        c.fromBufferAttribute(posAttr, i2);
        p.set(0, 0, 0).addScaledVector(a, r0).addScaledVector(b, r1).addScaledVector(c, r2);

        uva.fromBufferAttribute(uvAttr, i0);
        uvb.fromBufferAttribute(uvAttr, i1);
        uvc.fromBufferAttribute(uvAttr, i2);
        uv.set(0, 0).addScaledVector(uva, r0).addScaledVector(uvb, r1).addScaledVector(uvc, r2);

        const uWrap = ((uv.x % 1) + 1) % 1;
        const vWrap = ((uv.y % 1) + 1) % 1;
        const px = Math.min(iw - 1, Math.max(0, Math.floor(uWrap * iw)));
        const py = Math.min(ih - 1, Math.max(0, Math.floor((map.flipY ? 1 - vWrap : vWrap) * ih)));
        const idx = (py * iw + px) * 4;
        const cr = pixels[idx];
        const cg = pixels[idx + 1];
        const cb = pixels[idx + 2];

        if (cb > cr + 6 && cb > cg + 6) continue;

        p.multiplyScalar(1.012);
        markerPos[placed * 3] = p.x;
        markerPos[placed * 3 + 1] = p.y;
        markerPos[placed * 3 + 2] = p.z;
        markerSeed[placed] = Math.random();
        placed++;
      }

      const mGeo = new THREE.BufferGeometry();
      mGeo.setAttribute('position', new THREE.BufferAttribute(markerPos.subarray(0, placed * 3), 3));
      mGeo.setAttribute('seed', new THREE.BufferAttribute(markerSeed.subarray(0, placed), 1));

      const mMat = new THREE.ShaderMaterial({
        uniforms: {
          uTime: markerTime,
          uColor: { value: hexToVec3(CONFIG.markerColor) },
          uSize: { value: CONFIG.markerSize },
          uSpeed: { value: CONFIG.markerSpeed },
          uRes: { value: uRes },
        },
        vertexShader: `
          attribute float seed; uniform float uSize; uniform vec2 uRes;
          varying float vSeed; varying float vFade;
          void main(){
            vSeed = seed;
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            vec3 vn = normalize(normalMatrix * normalize(position));
            vec3 vd = normalize(-mv.xyz);
            vFade = smoothstep(0.15, 0.5, dot(vn, vd));
            gl_PointSize = max(uSize * uRes.y / 900.0 * (7.0 / max(-mv.z, 1.0)), 2.0);
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: `
          uniform vec3 uColor; uniform float uTime; uniform float uSpeed;
          varying float vSeed; varying float vFade;
          void main(){
            if (vFade <= 0.001) discard;
            vec2 p = gl_PointCoord - 0.5;
            float d = length(p) * 2.0;
            if (d > 1.0) discard;
            float core = smoothstep(0.30, 0.0, d) * 1.2;
            float ph = fract(uTime * uSpeed + vSeed);
            float ring = smoothstep(0.07, 0.0, abs(d - ph)) * (1.0 - ph);
            gl_FragColor = vec4(uColor, clamp(core + ring, 0.0, 1.0) * vFade);
          }`,
        transparent: true,
        depthTest: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });

      const markerPoints = new THREE.Points(mGeo, mMat);
      markerPoints.layers.enable(LAYERS.BLOOM_SCENE);
      markerPoints.layers.enable(LAYERS.ENTIRE_SCENE);
      planetMesh.add(markerPoints);
    }

    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.5/');
    const gltfLoader = new GLTFLoader();
    gltfLoader.setDRACOLoader(dracoLoader);
    gltfLoader.setCrossOrigin('anonymous');

    let planetLoaded = false;
    let entryStart = 0;
    const ENTRY_DUR = 1.9;
    const ENTRY_START_Y = -6.5;

    function parseGLTFBuffer(buf) {
      return new Promise((resolve, reject) => gltfLoader.parse(buf, '', resolve, reject));
    }

    async function initPlanet() {
      try {
        const lightsData = await fetchCompactGLB(PLANET_LIGHTS_GLB, { 0: { key: 'night', size: 1024 } });
        if (disposed) return;
        const nightTex = lightsData.bitmaps.night ? makeGLBTexture(lightsData.bitmaps.night, true) : null;

        const planetData = await fetchCompactGLB(PLANET_GLB, {
          0: { key: 'normal', size: 1024 },
          1: { key: 'diffuse', size: 1024 },
        });
        if (disposed) return;
        const planetGltf = await parseGLTFBuffer(planetData.strippedBuf);
        if (disposed) return;
        let planetMesh = null;
        planetGltf.scene.traverse((obj) => {
          if (!planetMesh && obj.isMesh) planetMesh = obj;
        });
        if (!planetMesh) return;

        planetMesh.geometry.computeBoundingSphere();
        const rawR = planetMesh.geometry.boundingSphere.radius || 1;
        const scaleFactor = CONFIG.planetRadius / rawR;
        planetMesh.scale.setScalar(scaleFactor);

        const mat = planetMesh.material.clone();
        if (planetData.bitmaps.diffuse) mat.map = makeGLBTexture(planetData.bitmaps.diffuse, true);
        if (planetData.bitmaps.normal) {
          mat.normalMap = makeGLBTexture(planetData.bitmaps.normal, false);
          mat.normalScale = new THREE.Vector2(10, 10);
        }
        mat.extensions = { derivatives: true };
        mat.metalness = 0;
        mat.roughness = 1;
        mat.envMapIntensity = 0;
        mat.onBeforeCompile = (shader) => {
          shader.uniforms.time = planetTime;
          shader.uniforms.noiseScale = { value: 30 };
          shader.uniforms.speedX = { value: 1.5 };
          shader.uniforms.speedY = { value: 2.0 };
          shader.uniforms.speedZ = { value: 2.5 };
          shader.uniforms.rimColor = { value: hexToVec3(CONFIG.rimColor) };
          shader.uniforms.rimPower = { value: CONFIG.rimPower };
          shader.uniforms.nightBlendTexture = { value: nightTex };
          shader.uniforms.nightLights = { value: CONFIG.nightLights };
          shader.uniforms.terrainDepth = { value: CONFIG.terrainDepth };
          shader.uniforms.terrainShade = { value: CONFIG.terrainShade };
          shader.uniforms.oceanGlint = { value: CONFIG.oceanGlint };
          shader.uniforms.oceanDeep = { value: CONFIG.oceanDeep };
          shader.uniforms.oceanFlow = { value: CONFIG.oceanFlow };
          shader.uniforms.oceanFlowSpeed = { value: CONFIG.oceanFlowSpeed };
          shader.uniforms.oceanFlowScale = { value: CONFIG.oceanFlowScale };

          shader.vertexShader = `varying vec2 vCustomUv;\n` + shader.vertexShader.replace(
            /void\s+main\s*\(\s*\)\s*\{/,
            'void main(){\n  vCustomUv = uv;'
          );

          shader.fragmentShader = `
            uniform float time;
            uniform float noiseScale;
            uniform float speedX;
            uniform float speedY;
            uniform float speedZ;
            uniform vec3 rimColor;
            uniform float rimPower;
            uniform sampler2D nightBlendTexture;
            uniform float nightLights;
            uniform float terrainDepth;
            uniform float terrainShade;
            uniform float oceanGlint;
            uniform float oceanDeep;
            uniform float oceanFlow;
            uniform float oceanFlowSpeed;
            uniform float oceanFlowScale;
            varying vec2 vCustomUv;
            ${SNOISE}
          ` + shader.fragmentShader.replace(
            '#include <dithering_fragment>',
            `#include <dithering_fragment>
            vec3 normalizedNormal = normalize(vNormal);
            vec3 viewDir = normalize(vViewPosition);
            float rim = 1.0 - max(dot(viewDir, normalizedNormal), 0.0);
            rim = pow(rim, rimPower); rim = pow(rim, 1.5); rim *= 0.7;
            vec3 currentColor = gl_FragColor.rgb;
            float blueDom = currentColor.b - max(currentColor.r, currentColor.g);
            float waterMask = clamp(smoothstep(-0.005, 0.03, blueDom), 0.0, 1.0);
            float shimmer = snoise(vec3(vCustomUv.x * noiseScale + time * speedX, vCustomUv.y * noiseScale - time * speedY, time * speedZ));
            gl_FragColor.rgb += waterMask * shimmer * 0.025;
            float fT = time * oceanFlowSpeed * 4.0;
            float fS = 4.0 * oceanFlowScale;
            float warp = snoise(vec3(vCustomUv.x * fS - fT * 0.5, vCustomUv.y * fS + fT * 0.4, fT * 0.5));
            float flow = snoise(vec3(vCustomUv.x * fS * 2.0 + fT * 0.6 + warp, vCustomUv.y * fS * 2.0 - fT * 0.5, fT * 0.7));
            flow = warp * 0.6 + flow * 0.4;
            gl_FragColor.rgb += waterMask * flow * 0.12 * oceanFlow;
            gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.01, 0.06, 0.16), waterMask * oceanDeep);
            vec3 finalColor = mix(gl_FragColor.rgb, rimColor, rim);
            gl_FragColor = vec4(finalColor, 1.0);
            vec3 surfPos = -vViewPosition;
            float terrH = dot(texture2D(map, vCustomUv).rgb, vec3(0.299, 0.587, 0.114));
            vec3 sigX = dFdx(surfPos), sigY = dFdy(surfPos);
            vec3 vR1 = cross(sigY, normalizedNormal), vR2 = cross(normalizedNormal, sigX);
            float fDet = dot(sigX, vR1);
            vec3 vGrad = sign(fDet) * (dFdx(terrH) * vR1 + dFdy(terrH) * vR2);
            vec3 bumpedNormal = normalize(abs(fDet) * normalizedNormal - terrainDepth * vGrad);
            vec3 shadeNormal = mix(bumpedNormal, normalizedNormal, waterMask);
            vec3 cityLights = texture2D(nightBlendTexture, vCustomUv).rgb * gl_FragColor.rgb * nightLights;
            vec3 viewSunDir = normalize(vec3(-0.9, 0.18, 0.4));
            float ndl = dot(normalizedNormal, viewSunDir);
            float dayAmt = smoothstep(-0.05, 0.35, ndl);
            float relief = dot(shadeNormal, viewSunDir) - ndl;
            gl_FragColor.rgb *= clamp(1.0 + relief * terrainShade * dayAmt, 0.55, 1.6);
            float nightFactor  = smoothstep(0.18, -0.30, ndl);
            float lightsFactor = smoothstep(0.30, -0.35, ndl);
            gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * 0.08, nightFactor);
            gl_FragColor.rgb += cityLights * lightsFactor;
            vec3 halfDir = normalize(viewSunDir + viewDir);
            float ripple = snoise(vec3(vCustomUv * 240.0, time * 4.0));
            float ndh = max(dot(normalizedNormal, halfDir) + ripple * 0.02, 0.0);
            float glint = pow(ndh, 140.0);
            gl_FragColor.rgb += glint * waterMask * dayAmt * oceanGlint * vec3(1.0, 0.97, 0.88);`
          );
        };
        planetMesh.material = mat;
        planetMesh.renderOrder = 0;
        planetMesh.layers.set(LAYERS.ENTIRE_SCENE);
        planetGroup.add(planetMesh);

        addLandMarkers(planetMesh);

        cloudGroup.visible = true;
        planetLoaded = true;
        entryStart = performance.now() * 0.001;
      } catch (_) {
        if (!disposed) {
          disposed = true;
          cancelAnimationFrame(glRafId);
          setFallbackMode(true);
        }
      }
    }
    initPlanet();

    const onResize = () => {
      if (disposed) return;
      const nw = window.innerWidth;
      const nh = window.innerHeight;
      const ndpr = Math.min(window.devicePixelRatio || 1, 1.25);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(ndpr);
      renderer.setSize(nw, nh);
      bloomComposer.setPixelRatio(1);
      bloomComposer.setSize(Math.max(1, Math.floor(nw * 0.5)), Math.max(1, Math.floor(nh * 0.5)));
      finalComposer.setPixelRatio(ndpr);
      finalComposer.setSize(nw, nh);
      uRes.set(nw * ndpr, nh * ndpr);
    };
    window.addEventListener('resize', onResize);

    let curP = 0;
    let curX = STOPS_X[0].v;
    let curY = STOPS_Y[0].v;
    let curS = STOPS_S[0].v;
    let spinPhase = 0;
    let lastT = performance.now() * 0.001;

    function animate(nowMs) {
      if (disposed) return;
      glRafId = requestAnimationFrame(animate);

      const now = nowMs * 0.001;
      const dt = Math.min(Math.max(now - lastT, 0), 0.05);
      lastT = now;

      planetTime.value += dt / 12;
      cloudTime.value += dt / 20;
      starTime.value += dt;
      markerTime.value += dt;

      for (const c of cloudMeshes) {
        c.mesh.rotation.y += dt * CONFIG[c.sKey];
      }

      const maxScroll = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1);
      const pTarget = clamp(window.scrollY / maxScroll, 0, 1);
      curP += (pTarget - curP) * Math.min(1, dt * 4.5);

      const sideScale = clamp(window.innerWidth / 1200, 0.5, 1);
      const k = Math.min(1, dt * 3.2);
      curX += (sample(STOPS_X, curP) * sideScale - curX) * k;
      curY += (sample(STOPS_Y, curP) - curY) * k;
      curS += (sample(STOPS_S, curP) - curS) * k;

      let entryY = 0;
      if (!reducedMotion) {
        if (!planetLoaded) {
          entryY = ENTRY_START_Y;
        } else {
          const t = clamp((now - entryStart) / ENTRY_DUR, 0, 1);
          const ease = 1 - Math.pow(1 - t, 3);
          entryY = ENTRY_START_Y * (1 - ease);
        }
      }

      worldGroup.position.set(curX, curY + entryY, 0);
      worldGroup.scale.setScalar(curS);

      spinPhase += dt * CONFIG.spin;
      planetGroup.rotation.y = CONFIG.initRotation + spinPhase + curP * Math.PI * 1.6;
      cloudGroup.rotation.y = curP * Math.PI * 1.6;

      glowMesh.quaternion.copy(camera.quaternion);
      controls.update();

      camera.layers.set(LAYERS.BLOOM_SCENE);
      bloomComposer.render();

      camera.layers.set(LAYERS.ENTIRE_SCENE);
      finalComposer.render();
    }

    glRafId = requestAnimationFrame(animate);

    return () => {
      disposed = true;
      cancelAnimationFrame(glRafId);
      window.removeEventListener('resize', onResize);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      dracoLoader.dispose();
      renderer.dispose();
    };
  }, [fallbackMode]);

  return <canvas ref={canvasRef} key={fallbackMode ? 'fb2d' : 'webgl3d'} className="planet-canvas" />;
}

