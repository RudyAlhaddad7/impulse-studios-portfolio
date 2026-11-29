import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import SplitType from 'split-type'
import Lenis from '@studio-freight/lenis'
import SplitText from 'gsap/SplitText';
import { ScrollToPlugin } from 'gsap/ScrollToPlugin';
import drawSVG from 'gsap/DrawSVGPlugin';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Face } from 'three/examples/jsm/Addons.js';
import Flip from 'gsap/Flip';

// Lamina imports - now working with proper npm package 
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
gsap.registerPlugin(ScrollTrigger, SplitText, drawSVG, Flip);// Import necessary libraries

window.lenis = new Lenis({
  smoothWheel: window.innerWidth >= 1024,
  duration: 0.8,
});
window.addEventListener("resize", () => {
  window.lenis.options.smoothWheel = window.innerWidth >= 1024;
});

let lastScrollTime = 0;
lenis.on('scroll', () => {
  lastScrollTime = performance.now();
  ScrollTrigger.update();
});
gsap.ticker.add((time) => lenis.raf(time * 1000)); // Convert time to milliseconds
gsap.ticker.lagSmoothing(0);

// SHADER SETUP
// ========================

window.addEventListener("resize", () => {
  console.log(window.innerWidth, window.innerHeight);
  console.log(`Aspect Ratio: ${window.innerWidth / window.innerHeight}`);
});


const isMobile = window.innerWidth <= 768;
const isTablet = window.innerWidth > 768 && window.innerWidth <= 1400;

const canvas = document.getElementById("aBackgroundG");

// Function to get viewport dimensions


function getViewportDimensions() {
  const viewportWidth = window.innerWidth;
  const viewportIsMobile = viewportWidth <= 768;
  const viewportIsTablet = viewportWidth > 768 && viewportWidth <= 1400;
  const extraHeight = viewportIsMobile ? 0.15 : viewportIsTablet ? 0.2 : 0;

  return {
    width: viewportWidth,
    height: window.innerHeight * (1 + extraHeight),
  };
}

let { width, height } = getViewportDimensions();
console.log(height);

const aspectRatio = width / height;
const isPortrait = height > width;


const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 0.75 : 1));
renderer.setClearColor(0x000000, 0);  // ✅ Transparent clear color
renderer.setSize(width, height);
// Scene & Camera
const scene = new THREE.Scene();
const aspect = window.innerWidth / window.innerHeight;
const camera = new THREE.PerspectiveCamera(45, aspectRatio, 0.1, 100);
camera.position.z = isMobile ? 2.5 : 4; // Adjust depth for mobile
camera.layers.enable(0);
camera.layers.disable(1);

function getFullScreenSize() {
  const { width: viewWidth, height: viewHeight } = getViewportDimensions(); // <-- Use this instead

  const fov = (camera.fov * Math.PI) / 180;
  const height = 2 * Math.tan(fov / 2) * camera.position.z;
  const width = height * (viewWidth / viewHeight);

  return { width, height };
}


// Function to update plane size
function updatePlaneSize() {
  const { width, height } = getFullScreenSize();
  plane.geometry.dispose(); // Remove old geometry
  plane.geometry = new THREE.PlaneGeometry(width, height); // Set new size
}
console.log(isMobile ? "Mobile" : "Desktop");

// Initial plane setup
const { width: planeWidth, height: planeHeight } = getFullScreenSize();
const geometry = new THREE.PlaneGeometry(planeWidth, planeHeight);


function onWindowResize() {
  const { width, height } = getViewportDimensions();
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.innerWidth <= 768 ? 0.75 : 1));
  renderer.setSize(width, height);
}
 onWindowResize() 

 

  const desktopShader = new THREE.ShaderMaterial({
    uniforms: {
      // Core
      time: { value: 0.0 },
      u_resolution: { value: new THREE.Vector2(1, 1) },

      // Colors (0..255) — kept as requested
      u_color1: { value: new THREE.Vector3(241, 242, 243) }, // white
      u_color2: { value: new THREE.Vector3(77, 143, 255) },   // blue
      u_color3: { value: new THREE.Vector3(175, 198, 243) }, // white (spare, wired for later)

      // Controls (Framer-like)
      u_rotationDeg: { value: 187.0 },   // degrees
      u_proportion:  { value: 28.0 },  // 0..100 (anisotropy)
      u_scale:       { value: 0.45 },  // 0..10 (used for tiled mode; ignored for two-objects size)
      u_speed:       { value: -9.0 },   // 0..100 (twirl speed)
      u_distortion:  { value: 2.0 },   // 0..100 (static domain warp)
      u_swirl:       { value: 16.0 },   // 0..100 (curl strength)
      u_iterations:  { value: 10.0 },  // 0..100 (advection steps amount)
      u_softness:    { value: 100.0 },  // 0..100 (band width + dilation)
      u_offset:      { value: -90.0 },   // -100..100 (bias white vs blue)

      // Shape = Checks (squared donut)
      u_shapeType:   { value: 1 },     // 1 = Checks
      u_shapeSize:   { value: 48.0 },  // 0..100 -> outer fraction (controls object size)
      u_radius:      { value: 100.0 },   // 0..100 -> inner-hole fraction of outer

      // Noise seeds (pattern seeds only)
      u_noiseA:      { value: 0.22 },
      u_noiseB:      { value: 0.20 },

      // Alignment
      u_phase:       { value: new THREE.Vector2(0, -0.078) },       // [-0.5..0.5] global nudge (both modes)

      // Two-objects mode
      u_mode:        { value: 1 },                               // 0 = tiled checks, 1 = two anchored objects
      u_anchor1:     { value: new THREE.Vector2(-0.210, 0.123) },   // world-ish units after stretch/rotation
      u_anchor2:     { value: new THREE.Vector2( 0.239, -0.159) },

      // Look
      u_grain:       { value: 0.05 },
      u_pxBlock: { value: 1.0 },   // pixels per block (2..16)
      u_pxSpeed: { value: 2.0 },   // pixels per second

      // Fade
      u_fade:      { value: 0.0 },                           // 0 = no fade, 1 = fully faded
      u_fadeColor: { value: new THREE.Vector3(251,252,253) } // target color in 0..255 
    },

    vertexShader: `
      precision highp float;
      varying vec2 vUv;
      void main(){
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,

    fragmentShader: `
      precision highp float;

      uniform float time;
      uniform vec2  u_resolution;

      uniform vec3 u_color1, u_color2, u_color3;

      uniform float u_rotationDeg, u_proportion, u_scale, u_speed, u_distortion;
      uniform float u_swirl, u_iterations, u_softness, u_offset;

      uniform int   u_shapeType;        // 1 = Checks
      uniform float u_shapeSize, u_radius;
      uniform float u_noiseA, u_noiseB;

      uniform vec2  u_phase;            // alignment in cell units (tiled) or world units (two-objects)
      uniform int   u_mode;             // 0 = tiled checks, 1 = two anchored objects
      uniform vec2  u_anchor1, u_anchor2;

      uniform float u_grain;
      uniform float u_pxBlock;   // NEW
      uniform float u_pxSpeed; 

      uniform float u_fade;
      uniform vec3  u_fadeColor; // 0..255 like u_color1/2/3
      varying vec2 vUv;

      // ---------------- Utilities ----------------
      vec3 toLinear(vec3 c){ return pow(c/255.0, vec3(2.2)); }
      vec3 toSRGB(vec3 c){ return pow(c, vec3(1.0/2.2)); }
      mat2 rot2(float a){ float c=cos(a), s=sin(a); return mat2(c,-s,s,c); }

      float hash12(vec2 p){
        vec3 p3 = fract(vec3(p.xyx) * 0.1031);
        p3 += dot(p3, p3.yzx + 33.33);
        return fract((p3.x + p3.y) * p3.z);
      }

      float hash13(vec3 p) {
        p = fract(p * 0.1031);
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
      }

      float pixelNoiseMono(vec2 fragCoord, float time, float blockPx, float speed) {
        vec2 cell = floor(fragCoord / max(1.0, blockPx));
        float t = floor(time * max(0.0, speed));
        float n = hash13(vec3(cell, t));
        return n * 2.0 - 1.0;
      }

      vec3 pixelNoiseRGB(vec2 fragCoord, float time, float blockPx, float speed) {
        vec2 cell = floor(fragCoord / max(1.0, blockPx));
        float t = floor(time * max(0.0, speed));
        float r = hash13(vec3(cell + vec2(13.1, 7.7), t + 11.0));
        float g = hash13(vec3(cell + vec2(3.3, 19.1), t + 23.0));
        float b = hash13(vec3(cell + vec2(27.2, 5.4), t + 31.0));
        return (vec3(r, g, b) * 2.0 - 1.0);
      }
      float vnoise(vec2 x){
        vec2 i = floor(x), f = fract(x);
        float a = hash12(i);
        float b = hash12(i + vec2(1.,0.));
        float c = hash12(i + vec2(0.,1.));
        float d = hash12(i + vec2(1.,1.));
        vec2 u = f*f*(3. - 2.*f);
        return mix(mix(a,b,u.x), mix(c,d,u.x), u.y);
      }
      float fbm(vec2 x){
        float s=0., a=0.5;
        for(int i=0;i<5;i++){ s += a*vnoise(x); x*=2.; a*=0.5; }
        return s;
      }

      // curl from scalar potential (2D), animated
      vec2 curlFromScalar(vec2 p, float freq, float t, vec2 seed){
        vec2 q = p*freq + t + seed;
        float e = 0.0015;
        float phi   = fbm(q);
        float phi_x = fbm(q + vec2(e,0.));
        float phi_y = fbm(q + vec2(0.,e));
        vec2 grad = vec2((phi_x - phi)/e, (phi_y - phi)/e);
        return vec2(grad.y, -grad.x);
      }

      // Rounded box and circle SDF
      float sdRoundedBox(vec2 p, vec2 b, float r){
        vec2 q = abs(p) - b;
        return length(max(q, 0.0)) - r + min(max(q.x, q.y), 0.0);
      }
      float sdCircle(vec2 p, float r){ return length(p) - r; }
      float opIntersect(float da, float db) { return max(da, db); }
      float opUnion(float da, float db) { return min(da, db); }

      float tvNoise(vec2 uv, float time) {
        // Signed scanline and static; outputs ~[-1, 1]
        float scanline = sin(uv.y * 300.0 + time * 10.0) * 0.5;      // [-0.5, 0.5]
        float staticNoise = fract(sin(dot(uv * time, vec2(12.9898, 78.233))) * 43758.5453);
        staticNoise = staticNoise * 2.0 - 1.0;                        // [-1, 1]
        return mix(staticNoise, scanline, 0.4);                       // [-1, 1]
      }


      // Build stretched+rotated world space (common to both modes)
      vec2 buildWorld(vec2 uv){
        float pr = clamp(u_proportion, 0.0, 100.0) / 100.0;
        float sx = mix(0.65, 2.40, pr);
        float sy = 1.0 / sx;
        vec2 p = uv - 0.5;
        p *= mat2(sx,0.,0.,sy);
        float ang = radians(u_rotationDeg);
        p *= rot2(ang);
        return p;
      }

      // Apply static warp + curl advection (shared)
      vec2 advect(vec2 p, float baseFreqPerUnit){
        // Static distortion
        float dNorm = clamp(u_distortion, 0.0, 100.0) / 100.0;
        float warpAmp = 0.35 * (1.0 - pow(1.0 - dNorm, 3.0));
        float warpFreq = baseFreqPerUnit * (1.0 + 0.8 * pow(dNorm, 1.2));
        vec2 seedA = vec2(cos(u_noiseA*6.283), sin(u_noiseA*6.283)) * 3.1;
        vec2 seedB = vec2(cos(u_noiseB*6.283), sin(u_noiseB*6.283)) * 5.7;
        vec2 wv = vec2(
          fbm(p*warpFreq + seedA),
          fbm(p.yx*warpFreq + seedB)
        );
        wv = (wv - 0.5) * 2.0;
        p += warpAmp * wv;

        // Swirl (curl)
        float swirlN = clamp(u_swirl, 0.0, 100.0) / 100.0;
        float iterN  = clamp(u_iterations, 0.0, 100.0) / 100.0;
        float steps  = mix(0.0, 12.0, iterN);
        float swirlAmp = 0.55 * pow(swirlN, 1.2);
        float swirlFreq = 0.75 * baseFreqPerUnit * (1.0 + 1.1 * iterN);
        float tSpeed = (u_speed/100.0) * 0.8;
        float t = time * tSpeed;

        vec2 adv = p;
        if (steps > 0.5 && swirlAmp > 0.0) {
          float h = 1.0 / max(steps, 1.0);
          for (int i=0; i<16; i++) {
            if (float(i) >= steps) break;
            vec2 v = curlFromScalar(adv, swirlFreq, t, seedA);
            adv += swirlAmp * h * v;
          }
        }
        return adv;
      }

      void main(){
        vec2 R = u_resolution;
        vec2 uv = vUv;
        vec2 world = buildWorld(uv);

        // Map Shape Size to outer fraction (object size)
        float outerFrac = mix(0.05, 0.48, clamp(u_shapeSize, 0.0, 100.0)/100.0);
        float cornerR   = outerFrac * 0.28;
        // Softness mapping — calibrated for earlier anchors (30 feels broad, 90–100 very wide)
        float softN = clamp(u_softness, 0.0, 100.0) / 100.0;

        // Ring vs blob: near radius ~1 -> blob
        float holeFrac = clamp(u_radius, 0.0, 100.0) / 100.0;
        float ringness = 1.0 - smoothstep(0.92, 0.995, holeFrac); // 1 = ring, 0 = blob
        float blobness = 1.0 - ringness;

        // Notes on curves:
        // - We bias the fill toward an ease-out (pow(.., 0.55)) so 30% already gives ~0.53 of the range.
        // - Edge width grows slower, especially in blob mode (keeps rims from popping).
        // - Dilation is moderate at low softness, a bit stronger in blob mode, but not too early.

        // Dilation (shape growth as softness increases)
        float dilate =
          outerFrac * (
            mix(0.22, 0.34, blobness)         // overall amount (more in blob)
            * (0.55*pow(softN, 0.60) + 0.45*pow(softN, 1.10)) // soft early + a little extra late
          );

        // Edge band width (peaked at boundary). We attenuate it in blob mode.
        float edgeBandW =
          mix(0.0012, 0.085, pow(softN, 0.90)) // keep edge modest at mid softness
          * mix(0.45, 1.00, ringness);         // much weaker when blobness high

        // Fill width — main “creaminess” control.
        // Ease-out so Softness ~30 already feels broad; extend further in blob mode.
        float fillEase = pow(softN, 0.55);    // 0 -> 0, 0.30 -> ~0.53, 1 -> 1
        float fillW =
          outerFrac * (
            mix(0.02, 1.15, fillEase)          // base range
            * mix(0.65, 1.20, blobness)        // wider in blob mode
          );

        // Color endpoints
        vec3 c1 = toLinear(u_color1); // white
        vec3 c2 = toLinear(u_color2); // blue
        vec3 c3 = toLinear(u_color3); // spare (white)

        // Choose space to evaluate in
        float vFill = 0.0;
        float vBand = 0.0;

        if (u_mode == 0) {
          // ---- Tiled checks (legacy) ----
          float s = clamp(u_scale, 0.0, 10.0) / 10.0;
          float cellsX = mix(1.8, 14.0, s);
          float cellsY = cellsX * (R.y / max(R.x, 1.0));

          vec2 domain = world * vec2(cellsX, cellsY) + clamp(u_phase, -0.5, 0.5);
          vec2 adv = advect(domain, 0.60);

          vec2 cellCoord = fract(adv) - 0.5;

          float dOuter = sdRoundedBox(cellCoord, vec2(outerFrac), cornerR);
          float dInner = sdCircle(cellCoord, outerFrac * holeFrac);

          // dRing as intersection (negative inside ring)
          float dRing = opIntersect(dOuter, -dInner);
          // Blend to blob when radius high
          float dShape = mix(dOuter, dRing, ringness) - dilate;

          vBand = (ringness > 0.001) ? (1.0 - smoothstep(0.0, edgeBandW, abs(dRing - dilate))) : 0.0;
          vFill = 1.0 - smoothstep(-fillW, fillW, dShape);

        } else {
          // ---- Two anchored objects (no tiling) ----
          // Slightly lower base frequency to avoid busy high-frequency flow
          float baseFreqPerUnit = 0.38;
          vec2 advWorld = advect(world, baseFreqPerUnit);

          vec2 phaseWorld = clamp(u_phase, -0.5, 0.5); // treat as world offset here
          vec2 c1p = u_anchor1 + phaseWorld;
          vec2 c2p = u_anchor2 + phaseWorld;

          // Object 1
          vec2 p1 = advWorld - c1p;
          float dOuter1 = sdRoundedBox(p1, vec2(outerFrac), cornerR);
          float dInner1 = sdCircle(p1, outerFrac * holeFrac);
          float dRing1  = opIntersect(dOuter1, -dInner1);
          float dShape1 = mix(dOuter1, dRing1, ringness) - dilate;

          // Object 2
          vec2 p2 = advWorld - c2p;
          float dOuter2 = sdRoundedBox(p2, vec2(outerFrac), cornerR);
          float dInner2 = sdCircle(p2, outerFrac * holeFrac);
          float dRing2  = opIntersect(dOuter2, -dInner2);
          float dShape2 = mix(dOuter2, dRing2, ringness) - dilate;

          // Combine
          float dShape = opUnion(dShape1, dShape2);
          float dRingU = opUnion(dRing1 - dilate, dRing2 - dilate);

          vBand = (ringness > 0.001) ? (1.0 - smoothstep(0.0, edgeBandW, abs(dRingU))) : 0.0;
          vFill = 1.0 - smoothstep(-fillW, fillW, dShape);
        }

        // Offset bias (toward blue/white)
        float bias = clamp(u_offset, -100.0, 100.0) / 100.0;
        vFill = clamp(vFill + 0.35 * bias, 0.0, 1.0);

        // Gentle gamma so whites feel cleaner (closer to your target)
        vFill = pow(vFill, 0.92);

        // Color: base gradient from fill (white -> blue), edge band adds blue punch (fades in blob mode)
        vec3 col = mix(c1, c2, vFill);
        col = mix(col, c2, vBand * (0.60 + 0.15*ringness));

        
        if (u_grain > 0.0) {
          vec3 n3 = pixelNoiseRGB(gl_FragCoord.xy, time, u_pxBlock, u_pxSpeed);
          col += n3 * u_grain;
        }
          // Convert 0..255 color to linear, same as your other colors
          vec3 fadeLin = toLinear(u_fadeColor);

          // Mix to fade color based on u_fade (0..1). When u_fade = 1, you see fadeLin.
          col = mix(col, fadeLin, clamp(u_fade, 0.0, 1.0));

        gl_FragColor = vec4(toSRGB(clamp(col, 0.0, 1.0)), 1.0);
      }
    `,

    transparent: true,
    blending: THREE.NormalBlending,
    depthWrite: false,
  });

  // Drive time/res
  desktopShader.tick = (t) => { desktopShader.uniforms.time.value = t; };
  desktopShader.setSize = (w, h, dpr = 1) => {
    desktopShader.uniforms.u_resolution.value.set(w * dpr, h * dpr);
  };

  // Knobs and mapping (kept; added mode/anchors)
  desktopShader.knobs = {
    colors: ({ c1, c2, c3 } = {}) => {
      if (c1) desktopShader.uniforms.u_color1.value.copy(c1);
      if (c2) desktopShader.uniforms.u_color2.value.copy(c2);
      if (c3) desktopShader.uniforms.u_color3.value.copy(c3);
    },
    rotationDeg: (v) => (desktopShader.uniforms.u_rotationDeg.value = v),
    proportion:  (v) => (desktopShader.uniforms.u_proportion.value = v),
    scale:       (v) => (desktopShader.uniforms.u_scale.value = v),  // 0..10 (tiled mode)
    speed:       (v) => (desktopShader.uniforms.u_speed.value = v),
    distortion:  (v) => (desktopShader.uniforms.u_distortion.value = v),
    swirl:       (v) => (desktopShader.uniforms.u_swirl.value = v),
    iterations:  (v) => (desktopShader.uniforms.u_iterations.value = v),
    softness:    (v) => (desktopShader.uniforms.u_softness.value = v),
    offset:      (v) => (desktopShader.uniforms.u_offset.value = v),
    shapeSize:   (v) => (desktopShader.uniforms.u_shapeSize.value = v),
    radius:      (v) => (desktopShader.uniforms.u_radius.value = v),
    noiseA:      (v) => (desktopShader.uniforms.u_noiseA.value = v),
    noiseB:      (v) => (desktopShader.uniforms.u_noiseB.value = v),
    phase:       (x, y) => desktopShader.uniforms.u_phase.value.set(x, y), // [-0.5..0.5]
    grain:       (v) => (desktopShader.uniforms.u_grain.value = v),
    mode:        (m) => (desktopShader.uniforms.u_mode.value = m ? 1 : 0),
    anchor1:     (x, y) => desktopShader.uniforms.u_anchor1.value.set(x, y),
    anchor2:     (x, y) => desktopShader.uniforms.u_anchor2.value.set(x, y),
  };

  // Framer-like structure input
  desktopShader.applyFramer = (f = {}) => {
    if (f.color1) desktopShader.uniforms.u_color1.value.set(f.color1[0], f.color1[1], f.color1[2]);
    if (f.color2) desktopShader.uniforms.u_color2.value.set(f.color2[0], f.color2[1], f.color2[2]);
    if (f.color3) desktopShader.uniforms.u_color3.value.set(f.color3[0], f.color3[1], f.color3[2]);

    if (typeof f.rotation === 'number') desktopShader.knobs.rotationDeg(f.rotation);
    if (typeof f.proportion === 'number') desktopShader.knobs.proportion(f.proportion);
    if (typeof f.scale === 'number') desktopShader.knobs.scale(f.scale);
    if (typeof f.speed === 'number') desktopShader.knobs.speed(f.speed);
    if (typeof f.distortion === 'number') desktopShader.knobs.distortion(f.distortion);
    if (typeof f.swirl === 'number') desktopShader.knobs.swirl(f.swirl);
    if (typeof f.iterations === 'number') desktopShader.knobs.iterations(f.iterations);
    if (typeof f.softness === 'number') desktopShader.knobs.softness(f.softness);
    if (typeof f.offset === 'number') desktopShader.knobs.offset(f.offset);
    if (typeof f.shapeSize === 'number') desktopShader.knobs.shapeSize(f.shapeSize);
    if (typeof f.radius === 'number') desktopShader.knobs.radius(f.radius);
    if (typeof f.noiseA === 'number') desktopShader.knobs.noiseA(f.noiseA);
    if (typeof f.noiseB === 'number') desktopShader.knobs.noiseB(f.noiseB);
    if (Array.isArray(f.phase)) desktopShader.knobs.phase(f.phase[0], f.phase[1]);
    if (typeof f.mode === 'number') desktopShader.knobs.mode(f.mode);
    if (Array.isArray(f.anchor1)) desktopShader.knobs.anchor1(f.anchor1[0], f.anchor1[1]);
    if (Array.isArray(f.anchor2)) desktopShader.knobs.anchor2(f.anchor2[0], f.anchor2[1]);
  };

  // Mini-GUI attached to document.body
  desktopShader.attachGUI = () => {
    const s = (el, o) => Object.assign(el.style, o);
    const wrap = document.createElement('div');
    s(wrap, {
      position: 'fixed', top: '50%', right: '20px', transform: 'translateY(-50%)',
      background: 'rgba(20,20,20,0.6)', color: '#fff', padding: '12px',
      borderRadius: '10px', backdropFilter: 'blur(6px)', zIndex: '10000',
      width: '280px', font: '12px/1.4 system-ui,-apple-system,Segoe UI,Roboto,sans-serif',
      boxShadow: '0 8px 24px rgba(0,0,0,0.35)', userSelect: 'none'
    });
    const title = document.createElement('div');
    title.textContent = 'Framer Checks Shader';
    s(title, { fontWeight:'600', marginBottom:'8px', textAlign:'center' });
    wrap.appendChild(title);

    const row = (label, input) => {
      const r = document.createElement('div');
      s(r, { display:'grid', gridTemplateColumns:'1fr 64px', gap:'6px', margin:'6px 0' });
      const left = document.createElement('div');
      s(left, { display:'grid', gridTemplateRows:'auto auto' });
      const lab = document.createElement('div'); lab.textContent = label; s(lab,{ opacity:'0.9' });
      left.appendChild(lab); left.appendChild(input);
      const out = document.createElement('input'); out.type='number'; s(out,{ width:'100%' });
      r.appendChild(left); r.appendChild(out);
      return { el:r, out };
    };
    const slider = (min,max,step,val,on) => {
      const e = document.createElement('input');
      e.type='range'; e.min=min; e.max=max; e.step=step; e.value=val;
      e.addEventListener('input', ()=>on(Number(e.value)));
      return e;
    };
    const sync = (pair, get, set, step=1) => {
      const upd = () => {
        const v = get();
        const prec = step < 1 ? (String(step).split('.')[1]?.length || 0) : 0;
        pair.out.value = String((Math.round(v/step)*step).toFixed(prec));
      };
      pair.out.addEventListener('change', ()=>{ set(Number(pair.out.value)); upd(); });
      upd(); return (e)=>upd();
    };
    const add = (label, min,max,step, get,set) => {
      const sl = slider(min,max,step,String(get()), v=>set(v));
      const pr = row(label, sl); wrap.appendChild(pr.el);
      const u = sync(pr, get, set, step); sl.addEventListener('input', u);
    };

    // Core
    add('Rotation°', 0, 360, 1,
      ()=>desktopShader.uniforms.u_rotationDeg.value,
      (v)=>desktopShader.knobs.rotationDeg(v));
    add('Proportion', 0, 100, 1,
      ()=>desktopShader.uniforms.u_proportion.value,
      (v)=>desktopShader.knobs.proportion(v));
    add('Scale (tiled)', 0, 10, 0.01,
      ()=>desktopShader.uniforms.u_scale.value,
      (v)=>desktopShader.knobs.scale(v));
    add('Speed', 0, 100, 1,
      ()=>desktopShader.uniforms.u_speed.value,
      (v)=>desktopShader.knobs.speed(v));
    add('Distortion', 0, 100, 1,
      ()=>desktopShader.uniforms.u_distortion.value,
      (v)=>desktopShader.knobs.distortion(v));
    add('Swirl', 0, 100, 1,
      ()=>desktopShader.uniforms.u_swirl.value,
      (v)=>desktopShader.knobs.swirl(v));
    add('Iterations', 0, 100, 1,
      ()=>desktopShader.uniforms.u_iterations.value,
      (v)=>desktopShader.knobs.iterations(v));
    add('Softness', 0, 100, 1,
      ()=>desktopShader.uniforms.u_softness.value,
      (v)=>desktopShader.knobs.softness(v));
    add('Offset', -100, 100, 1,
      ()=>desktopShader.uniforms.u_offset.value,
      (v)=>desktopShader.knobs.offset(v));

    // Shape / seeds
    add('Shape Size', 0, 100, 1,
      ()=>desktopShader.uniforms.u_shapeSize.value,
      (v)=>desktopShader.knobs.shapeSize(v));
    add('Radius', 0, 100, 1,
      ()=>desktopShader.uniforms.u_radius.value,
      (v)=>desktopShader.knobs.radius(v));
    add('Noise A', 0, 1, 0.01,
      ()=>desktopShader.uniforms.u_noiseA.value,
      (v)=>desktopShader.knobs.noiseA(v));
    add('Noise B', 0, 1, 0.01,
      ()=>desktopShader.uniforms.u_noiseB.value,
      (v)=>desktopShader.knobs.noiseB(v));

    // Alignment & mode
    add('Phase X', -0.5, 0.5, 0.001,
      ()=>desktopShader.uniforms.u_phase.value.x,
      (v)=>desktopShader.knobs.phase(v, desktopShader.uniforms.u_phase.value.y));
    add('Phase Y', -0.5, 0.5, 0.001,
      ()=>desktopShader.uniforms.u_phase.value.y,
      (v)=>desktopShader.knobs.phase(desktopShader.uniforms.u_phase.value.x, v));
    add('Mode (0=tiled,1=two)', 0, 1, 1,
      ()=>desktopShader.uniforms.u_mode.value,
      (v)=>desktopShader.knobs.mode(v));

    // Anchors (two-objects mode)
    add('Anchor1 X', -0.6, 0.6, 0.001,
      ()=>desktopShader.uniforms.u_anchor1.value.x,
      (v)=>desktopShader.knobs.anchor1(v, desktopShader.uniforms.u_anchor1.value.y));
    add('Anchor1 Y', -0.6, 0.6, 0.001,
      ()=>desktopShader.uniforms.u_anchor1.value.y,
      (v)=>desktopShader.knobs.anchor1(desktopShader.uniforms.u_anchor1.value.x, v));
    add('Anchor2 X', -0.6, 0.6, 0.001,
      ()=>desktopShader.uniforms.u_anchor2.value.x,
      (v)=>desktopShader.knobs.anchor2(v, desktopShader.uniforms.u_anchor2.value.y));
    add('Anchor2 Y', -0.6, 0.6, 0.001,
      ()=>desktopShader.uniforms.u_anchor2.value.y,
      (v)=>desktopShader.knobs.anchor2(desktopShader.uniforms.u_anchor2.value.x, v));

    add('Grain', 0, 0.12, 0.005,
      ()=>desktopShader.uniforms.u_grain.value,
      (v)=>desktopShader.knobs.grain(v));

    document.body.appendChild(wrap);
    return wrap;
  };

const materialS = desktopShader;
materialS.setSize(window.innerWidth, window.innerHeight, renderer.getPixelRatio());
const plane = new THREE.Mesh(geometry, materialS);
scene.add(plane);
updatePlaneSize();

let resizeFrame = 0;
window.addEventListener("resize", () => {
  if (resizeFrame) cancelAnimationFrame(resizeFrame);
  resizeFrame = requestAnimationFrame(() => {
    resizeFrame = 0;
    onWindowResize();
    updatePlaneSize();
    materialS.setSize(window.innerWidth, window.innerHeight, renderer.getPixelRatio());
  });
}, { passive: true });

const clock = new THREE.Clock();
// ========================
// CUBES SETUP
// ========================


const cubeRenderTarget = new THREE.WebGLCubeRenderTarget(256);
const cubeCamera = new THREE.CubeCamera(0.1, 100, cubeRenderTarget);
cubeRenderTarget.texture.encoding = THREE.sRGBEncoding;
cubeRenderTarget.texture.mapping = THREE.CubeReflectionMapping;


renderer.outputEncoding = THREE.sRGBEncoding;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.setClearColor(0x000, 1.0);
 
renderer.outputColorSpace = THREE.SRGBColorSpace;

scene.add(cubeCamera);




            
          
if(isMobile){
              
              

  const AS1Phone = document.querySelector(".Asection1Phone");
  const AS1DescPhone = document.querySelector(".ALandingSubTextPhoneP");
  const AS1TitlePhone = document.querySelector(".ATitlePT");
  const AS1SepratorText = document.querySelector(".AS1SepratorTextP");
  const AS1SepratorScroll = document.querySelector(".AS1SepratorTextP2");
  const T1Phone = gsap.timeline({ 
      paused: true,
      scrollTrigger: {
        trigger: AS1Phone,
        start: "top+=8% top",
        end: "bottom+=15% bottom",
        scrub: 1, 
      }});
              const T1PhoneSub = gsap.timeline({ 
                paused: true,
                scrollTrigger: {
                  trigger: AS1Phone,
                  start: "top+=5% top",
                  end: "bottom+=15% bottom",
                  duration: 0.5,
                  scrub: 1,
                }
              });
              
              const T1PhoneSub2 = gsap.timeline({ 
                
                paused: true,
                scrollTrigger: {
                  trigger: AS1Phone,
                  start: "top+=11% top",
                  end: "bottom+=15% bottom",
                  scrub: 1,
                }
              });
               const hideBorders = gsap.timeline({ 
                
                paused: true,
                scrollTrigger: {
                  trigger: AS1Phone,
                  start: "top+=17% top",
                  end: "bottom+=15% bottom",
                  scrub: 1,
                }
              });
              T1Phone.to(AS1DescPhone, {
                y: -55,
                opacity: 0,
                ease: "sine.in",
              }, 0);
              const TextReveal = gsap.timeline({ 
                paused: true,
                scrollTrigger: {
                  trigger: AS1Phone,
                  start: "center-=2.75% center-=20%",
                  end: "center+=15% center-=20%",
                  scrub: 1,
                  duration: 0.5,
                }
              });
              




            }

              

// Function to center pivot
// ========================
// ANIMATION LOOP & RESIZE HANDLING
// ========================
let HOVE = document.getElementById("ASub2ThreeJs");





const SpotLight3 = new THREE.SpotLight(0x7d52ff, 0.5);
SpotLight3.position.set(1.15, -0.2, 2.85)
scene.add(SpotLight3);

const SpotLight5 = new THREE.SpotLight(0x0d72ff, 0.75);
SpotLight5.position.set(1, 1.25, 2.65)
scene.add(SpotLight5);

const widthtest = document.documentElement.clientWidth;
const heighttest = document.documentElement.clientHeight;


  
const card1 = document.querySelectorAll(".card1");
const card2 = document.querySelectorAll(".card2");
const card3 = document.querySelectorAll(".card3");
const card4 = document.querySelectorAll(".card4");
const card5 = document.querySelectorAll(".card5");








// // // Intro animation   ........//
// // // ........................ //
// // // ........................ //
if(isMobile){
  const S4Text = document.querySelector(".AS3DescText");

  const s4TL = gsap.timeline({
    scrollTrigger: {
      trigger: S4Text,
      start: "top bottom",
      end: "center+=50% bottom",
      scrub: 1,
    }
  });
  s4TL.fromTo(S4Text, {
    x: 0,
    y: 120,
    opacity: 0,
  }, {
    y: 0,
    x: 0,
    opacity: 1,
    duration: 1,
    ease: "power2.out",
    immediateRender: false
  }, 0);
  const S4Text2 = document.querySelector(".AS3Card1");
  const s4TL2 = gsap.timeline({
    scrollTrigger: {
      trigger: S4Text2,
      start: "top bottom",
      end: "center+=50% bottom",
      scrub: 1,
    }
  });
  s4TL2.fromTo(S4Text2, {
    x: 0,
    x: 120,
    opacity: 0.1,
  }, {
    y: 0,
    x: 0,
    opacity: 1,
    duration: 1,
    ease: "power2.out",
  }, 0);
  
  const S4Text3 = document.querySelector(".AS3Card2");
  const s4TL3 = gsap.timeline({
    scrollTrigger: {
      trigger: S4Text3,
      start: "top bottom",
      end: "center+=50% bottom",
      scrub: 1,
    }
  });
  s4TL3.fromTo(S4Text3, {
    x: 0,
    x: -120,
    opacity: 0.1,
  }, {
    y: 0,
    x: 0,
    opacity: 1,
    duration: 1,
    ease: "power2.out",
  }, 0);
  const S4Text4 = document.querySelector(".AS3Card3");
  const s4TL4 = gsap.timeline({
    scrollTrigger: {
      trigger: S4Text4,
      start: "top bottom",
      end: "center+=50% bottom",
      scrub: 1,
    }
  });
  s4TL4.fromTo(S4Text4, {
    x: 120,
    y: 0,
    opacity: 0.1,
  }, {
    y: 0,
    x: 0,
    opacity: 1,
    ease: "power2.out",
  }, 0);

  const S4Text5 = document.querySelector(".AS3Card4");
  const s4TL5 = gsap.timeline({
    scrollTrigger: {
      trigger: ".AS3Cbottom",
      start: "bottom-=50% bottom",
      end: "bottom-=25% bottom",
      scrub: 1,
    }
  });
  s4TL5.fromTo(S4Text5, {
    x: 0,
    y: 120,
    opacity: 0.1,
  }, {
    y: 0,
    x: 0,
    opacity: 1,
    ease: "power2.out",
  }, 0);

  const cardTL = gsap.timeline({
    scrollTrigger: {
      trigger: ".Asection2P",
      start: "top bottom",
      end: "center-=30% bottom",
      scrub: 1,
    }
  });
  const cardTL2 = gsap.timeline({
    scrollTrigger: {
      trigger: ".Asection2P",
      start: "center-=30% bottom",
      end: "center-=10% bottom",
      scrub: 1,
      markers: true
    }
  }); 
  const cardTL3 = gsap.timeline({
    scrollTrigger: {
      trigger: ".Asection2P",
      start: "center+=20% bottom",
      end: "center+=25% bottom",
      scrub: 1,
    }

  });
  cardTL.fromTo(card1, {
    y: 0,
    x: -120,
    opacity: 0,
  }, {
    y: 0,
    x: 0,
    opacity: 1,
    ease: "slow(0.1, 0.7, false)",
  }, 0);
  cardTL2.fromTo(card2, {
    y: 0,
    x: +110,
    opacity: 0,
  }, {
    y: 0,
    x: 0,
    opacity: 1,
    ease: "slow(0.1, 0.7, false)",
  }, 0);
  cardTL3.fromTo(card3, {
    y: 110,
    x: 0,
    opacity: 0,
  }, {
    y: 0,
    x: 0,
    opacity: 1,
    ease: "slow(0.1, 0.7, false)",
    delay: 0.4,
  }, 0);





}else{
  const OSTop = document.querySelector(".AS3CTop");
  const OSBot = document.querySelector(".AS3Cbottom");

  const oST = gsap.timeline({ 
    scrollTrigger: {
    trigger: OSTop,
    start: "top+=40% bottom",
    end: "bottom+=70% bottom",
    scrub: 1,
  }});

  oST.fromTo(OSTop, {
    x: +200,
    y: 0,
    opacity: 0.15,
  }, {
    x: 0,
    y: 0,
    opacity: 1,
    duration: 1,
    ease: "power2.out",
  }, 0);




  const oSB = gsap.timeline({ 
    scrollTrigger: {
    trigger: OSBot,
    start: "top+=40% bottom",
    end: "bottom+=30% bottom",
    scrub: 1,
  }});


  oSB.fromTo(OSBot, {
    x: +200,
    y: 0,
    opacity: 0.15,
  }, {
    x: 0,
    y: 0,
    opacity: 1,
    duration: 1,
    ease: "power2.out",
  }, 0);

  const AS3DescText = document.querySelector(".AS3DescText");
  const AS3DescTL = gsap.timeline({
    scrollTrigger: {
      trigger: AS3DescText,
      start: "top+=40% bottom",
      end: "bottom+=50% bottom",
      scrub: 1,
    }
  });
  AS3DescTL.fromTo(AS3DescText, {
    y: 0,
    x: -120,
    opacity: 0.15,
  }, {
    y: 0,
    x: 0,
    opacity: 1,
    duration: 1,
    ease: "power2.out",
  }, 0);


  const cardTL = gsap.timeline({
    scrollTrigger: {
      trigger: ".Asection2",
      start: "top bottom-=200px",
      end: "center-=20% bottom",
      scrub: 1,
      duration: 1,
    }
  });
  const cardTL2 = gsap.timeline({
    scrollTrigger: {
      trigger: ".Asection2",
      start: "center-=5% bottom-=200px",
      end: "center+=10% bottom",
      scrub: 1,
      duration: 1,
    }
  });
  cardTL.fromTo(card1, {
    y: 0,
    x: -220,
    opacity: 0.15,
  }, {
    y: 0,
    x: 0,
    opacity: 1,
    ease: "slow(0.1, 0.7, false)",
  }, 0);
  cardTL.fromTo(card2, {
    y: +230,
    x: 0,
    opacity: 0.15,
  }, {
    y: 0,
    x: 0,
    opacity: 1,
    ease: "slow(0.1, 0.7, false)",
  }, 0);
  cardTL2.fromTo(card4, {
    y: 170,
    x: 0,
    opacity: 0.15,
  }, {
    y: 0,
    x: 0,
    opacity: 1,
    ease: "slow(0.1, 0.7, false)",
    delay: 0.4,
  }, 0);

  cardTL.fromTo(card3, {
    y: 0,
    x: +200,
    opacity: 0.15,
  }, {
    y: 0,
    x: 0,
    opacity: 1,
    ease: "slow(0.1, 0.7, false)",
  }, 0);


  cardTL2.fromTo(card5, {
    y: 0,
    x: +150,
    opacity: 0.15,
  }, {
    y: 0,
    x: 0,
    opacity: 1,
    ease: "slow(0.1, 0.7, false)",
    delay: 0.4,
  }, 0);




}





const textEl = document.querySelector(".subS3TitleText");
const lines = textEl.innerHTML.split("<br>");
const split = new SplitType('.subS3TitleText', {
  types: 'lines',
  lineClass: 'lineWrap'
});

document.querySelectorAll('.lineWrap').forEach(line => {
  const mask = document.createElement('span');
  mask.classList.add('mask');
  mask.textContent = line.textContent; // duplicate the line's text
  line.appendChild(mask);
  gsap.to(mask, {
    opacity: 0,
    transformOrigin: 'left   bottom',
    ease: 'sine.in',
    scrollTrigger: {
      trigger: line,
      start: 'top bottom-=20%',
      end: 'center bottom-=5%',
      scrub: true,
      delay: 1,
    }
  });
});
const subS3Title = document.querySelector(".subS3TitleText");

const subS3pivot = gsap.timeline({
  scrollTrigger: {
    trigger: subS3Title,
    start: "top+=20% bottom",
    end: "bottom+=50% bottom",
    scrub: 1,
  }
});
subS3pivot.fromTo(subS3Title, {
  y: 0,
  x: -30,
}, {
  y: 0,
  x: 0,
  ease: "sin.in",
});

const subS3TitlePhone = document.querySelector(".subS3TitleP");
const subS3TitlePhoneTL = gsap.timeline({
  scrollTrigger: {
    trigger: subS3TitlePhone,
    start: "top+=20% bottom",
    end: "bottom+=50% bottom",
    scrub: 1,
  }
});
subS3TitlePhoneTL.fromTo(subS3TitlePhone, {
  y: 50,
  opacity: 0,
  
}, {
  y: 0,
  opacity: 1,
  ease: "sin.in",
});

const subS3Desc = document.querySelector(".subS3Desc");

const subS3DescTL = gsap.timeline({
  scrollTrigger: {
    trigger: subS3Desc,
    start: "top+=30% bottom",
    end: "bottom+=200% bottom",
    scrub: 1,
    markers: true
  }
});
subS3DescTL.fromTo(subS3Desc, {
  y: 0,
  opacity: 0,
  x: +100,
}, {
  opacity: 1,
  y: 0,
  x: 0,
  ease: "sin.in",
});
const subS3projects = document.querySelector(".subS3projects");
const subS3years = document.querySelector(".subS3years");

subS3DescTL.fromTo([subS3projects,subS3years],{
  y: 70,
  opacity:0,
  x:0,
},
{
  y:0,
  opacity: 1,
  x:0,
  ease: "sine.in",
  delay: 0.1,
})

if (isMobile) {
  const card1 = document.querySelector(".card1");
  const card2 = document.querySelector(".card2");
  const card3 = document.querySelector(".card3");
  const CardTimline1 = gsap.timeline({ paused: true,
    scrollTrigger: {
      trigger: card1,
      start: "top+=5% bottom",
      end: "top+=30% bottom",
      scrub: 1,
      onLeave: self => {
        CardTimline1.tweenTo(1); // reset animation to start
      },
      onLeaveBack: self => {
        CardTimline1.tweenTo(0); // reset animation to start
      },
      
    }
  });
  CardTimline1.fromTo(card1, {
    y: 0,
    x: -150,
  }, {
    y: 0,
    x: 0,
    ease: "sin.in",
  });

  const CardTimline2 = gsap.timeline({ paused: true,
    scrollTrigger: {
      trigger: card2,
      start: "top+=5% bottom",
      end: "top+=30% bottom",
      scrub: 1,
      onLeave: self => {
        CardTimline2.tweenTo(1); // reset animation to start
      },
      onLeaveBack: self => {
        CardTimline2.tweenTo(0); // reset animation to start
      },
    }
  });
  CardTimline2.fromTo(card2, {
    y: 0,
    x: +150,
  }, {
    y: 0,
    x: 0,
    ease: "sin.in",
  });
  const CardTimline3 = gsap.timeline({ paused: true,
    scrollTrigger: {
      trigger: card3,
      start: "top+=5% bottom",
      end: "top+=30% bottom",
      scrub: 1,
      onLeave: self => {
        CardTimline3.tweenTo(1); // reset animation to start
      },
      onLeaveBack: self => {
        CardTimline3.tweenTo(0); // reset animation to start
      },
    }
  });
  CardTimline3.fromTo(card3, {
    y: +150,
    x: 0,
  }, {
    y: 0,
    x: 0,
    ease: "sin.in",
  });

  const subS3DescPhone1 = document.querySelector(".subS3projects");

  const subS3DescPhoneTL = gsap.timeline({
    scrollTrigger: {
      trigger: subS3DescPhone1,
      start: "top+=20% bottom",
      end: "bottom+=50% bottom",
      scrub: 1,
    }
  });
  subS3DescPhoneTL.fromTo(subS3DescPhone1, {
    x: -150,
    opacity: 0,
    
  }, {
    opacity: 1,
    y: 0,
    x: 0,
    ease: "sin.in",
  });


  const subS3DescPhone2 = document.querySelector(".subS3years");

  const subS3DescPhoneTL2 = gsap.timeline({
    scrollTrigger: {
      trigger: subS3DescPhone2,
      start: "top+=20% bottom",
      end: "bottom+=50% bottom",
      scrub: 1,
    }
  });
  subS3DescPhoneTL2.fromTo(subS3DescPhone2, {
    x: -150,
    opacity: 0,
    
  }, {
    opacity: 1,
    y: 0,
    x: 0,
    ease: "sin.in",
  });
}

desktopShader.uniforms.u_color2.value.set(77, 143, 255); // starting blue
desktopShader.uniforms.u_color2.value.needsUpdate = true;

desktopShader.uniforms.u_color3.value.set(175, 198, 243); // starting lighter blue
desktopShader.uniforms.u_color3.value.needsUpdate = true;

const linkS1 = new SplitText(".PTLM1", {
  type: "chars",
  tag: "span",
  charsClass: "char"
});
const linkS2 = new SplitText(".PTLM2", {
  type: "chars",
  tag: "span",
  charsClass: "char"
});
const linkS3 = new SplitText(".PTLM3", {
  type: "chars",
  tag: "span",
  charsClass: "char"
}); 
const Text1 = new SplitText(".PTTM1", { 
  type: "chars",
  tag: "span",
  charsClass: "char"
});
const Text2 = new SplitText(".PTTM2", {
  type: "chars",
  tag: "span",
  charsClass: "char"
});
const Text3 = new SplitText(".PTTM3", {
  type: "chars",
  tag: "span",
  charsClass: "char"
});

function section2Slider(){
  if (isMobile || window.innerWidth < 1024) {
    const section = document.querySelector(".section2P");
    const stages = Array.from(section.querySelectorAll(".projectScrollStep"));
    const prevButton = document.querySelector(".prevButton");
    const nextButton = document.querySelector(".nextButton");
    const images = [".first", ".second", ".third"];
    const textGroups = [
      [".PTLM1 .char", ".PTTM1 .char"],
      [".PTLM2 .char", ".PTTM2 .char"],
      [".PTLM3 .char", ".PTTM3 .char"],
    ];
    const colorStops = [
      { color2: [77, 143, 255], color3: [175, 198, 243] },
      { color2: [206, 106, 0], color3: [210, 165, 94] },
      { color2: [233, 152, 22], color3: [237, 195, 155] },
    ];

    let currentStep = 0;
    let requestedStep = 0;
    let isAnimating = false;
    let arrowTargetY = null;
    let activeColorTransition = null;
    let isShaderInFadeRange = false;

    gsap.set(images, { clipPath: "inset(0px 0px 0px 0px)" });
    gsap.set(textGroups[0].join(", "), { opacity: 1, x: 0 });
    gsap.set(textGroups[1].join(", ") + ", " + textGroups[2].join(", "), { opacity: 0, x: 30 });
    gsap.set([".TextSlide1", ".TextSlide2", ".TextSlide3"], { opacity: 1, x: 0 });

    function updateButtonStates() {
      if (prevButton) prevButton.disabled = isAnimating || requestedStep === 0;
      if (nextButton) nextButton.disabled = isAnimating || requestedStep === 2;
    }

    function playNextTransition() {
      if (isAnimating || currentStep === requestedStep) return;

      const previousStep = currentStep;
      const nextStep = currentStep + Math.sign(requestedStep - currentStep);
      isAnimating = true;
      updateButtonStates();

      const transition = gsap.timeline({
        defaults: { duration: 0.5, ease: "power2.inOut" },
        onComplete: () => {
          currentStep = nextStep;
          isAnimating = false;
          updateButtonStates();
          // Reconcile only after this transition finishes. During an arrow-driven
          // scroll, the page may not have crossed its stage boundary yet.
          updateStepFromScroll();
          playNextTransition();
        },
      });

      if (nextStep > previousStep) {
        transition.to(images[previousStep], {
          clipPath: "inset(0px 0px 100% 0px)",
        }, 0);
      } else {
        transition.fromTo(images[nextStep],
          { clipPath: "inset(0px 0px 100% 0px)" },
          { clipPath: "inset(0px 0px 0px 0px)" },
          0
        );
      }

      transition.to(textGroups[previousStep].join(", "), {
        opacity: 0,
        x: -30,
        stagger: 0.008,
      }, 0);
      transition.fromTo(textGroups[nextStep].join(", "),
        { opacity: 0, x: 30 },
        { opacity: 1, x: 0, stagger: 0.008 },
        0
      );

      const colors = colorStops[nextStep];
      activeColorTransition?.kill();
      activeColorTransition = isShaderInFadeRange ? null : gsap.timeline({
          defaults: { duration: 0.5, ease: "power2.inOut", overwrite: "auto" },
        })
          .to(desktopShader.uniforms.u_color2.value, {
            x: colors.color2[0], y: colors.color2[1], z: colors.color2[2],
          }, 0)
          .to(desktopShader.uniforms.u_color3.value, {
            x: colors.color3[0], y: colors.color3[1], z: colors.color3[2],
          }, 0);
    }

    function requestStep(step) {
      requestedStep = Math.max(0, Math.min(2, step));
      updateButtonStates();
      playNextTransition();
    }

    function getStageBoundaries() {
      return stages.slice(1).map((stage) => window.scrollY + stage.getBoundingClientRect().top);
    }

    function updateStepFromScroll() {
      // Keep an in-flight button/scroll transition from being overwritten by
      // the old scroll position. The completion callback reconciles afterward.
      if (isAnimating) return;
      if (arrowTargetY !== null) {
        if (Math.abs(window.scrollY - arrowTargetY) > 4) return;
        arrowTargetY = null;
      }

      const boundaries = getStageBoundaries();
      const reverseBuffer = window.innerHeight * 0.3;
      let targetStep = currentStep;

      while (targetStep < stages.length - 1 && window.scrollY >= boundaries[targetStep]) {
        targetStep += 1;
      }

      while (targetStep > 0 && window.scrollY <= boundaries[targetStep - 1] - reverseBuffer) {
        targetStep -= 1;
      }

      requestStep(targetStep);
    }

    function getStageScrollPositions() {
      return stages.map((stage) => window.scrollY + stage.getBoundingClientRect().top);
    }

    function scrollToStep(step) {
      if (step < 0 || step > 2) return;
      arrowTargetY = getStageScrollPositions()[step];
      requestStep(step);
      window.lenis.scrollTo(arrowTargetY, { duration: 0.65 });
    }

    if (prevButton) prevButton.addEventListener("click", () => scrollToStep(requestedStep - 1));
    if (nextButton) nextButton.addEventListener("click", () => scrollToStep(requestedStep + 1));
    const cancelArrowScrollTarget = () => { arrowTargetY = null; };
    window.addEventListener("wheel", cancelArrowScrollTarget, { passive: true });
    window.addEventListener("touchmove", cancelArrowScrollTarget, { passive: true });

    ScrollTrigger.create({
      trigger: section,
      start: "top top",
      end: "bottom bottom",
      invalidateOnRefresh: true,
      onEnter: updateStepFromScroll,
      onEnterBack: updateStepFromScroll,
      onRefresh: (self) => {
        if (self.isActive) updateStepFromScroll();
      },
      onUpdate: updateStepFromScroll,
    });

    updateButtonStates();
    const fadeEndColors = { color2: [241, 242, 243], color3: [241, 242, 243] };
    gsap.timeline({
      scrollTrigger: {
        trigger: section,
        start: "bottom top",
        end: () => "+=" + window.innerHeight,
        scrub: true,
        invalidateOnRefresh: true,
        onEnter: () => {
          // Once past the slider, its transition must stop writing orange over the fade.
          isShaderInFadeRange = true;
          activeColorTransition?.kill();
          activeColorTransition = null;
        },
        onEnterBack: () => {
          isShaderInFadeRange = true;
          activeColorTransition?.kill();
          activeColorTransition = null;
        },
        onLeaveBack: () => {
          isShaderInFadeRange = false;
        },
        onRefresh: (self) => {
          isShaderInFadeRange = self.progress > 0;
          if (isShaderInFadeRange) {
            activeColorTransition?.kill();
            activeColorTransition = null;
          }
        },
      },
    })
      .fromTo(desktopShader.uniforms.u_color2.value,
        { x: colorStops[2].color2[0], y: colorStops[2].color2[1], z: colorStops[2].color2[2] },
        { x: fadeEndColors.color2[0], y: fadeEndColors.color2[1], z: fadeEndColors.color2[2], ease: "none", immediateRender: false }, 0)
      .fromTo(desktopShader.uniforms.u_color3.value,
        { x: colorStops[2].color3[0], y: colorStops[2].color3[1], z: colorStops[2].color3[2] },
        { x: fadeEndColors.color3[0], y: fadeEndColors.color3[1], z: fadeEndColors.color3[2], ease: "none", immediateRender: false }, 0);
    return;}else{
      const createImageTimeline = (triggerElement, imageSelector, clipPathValue) => {
        const imageTimeline = gsap.timeline({
          scrollTrigger: {
            trigger: triggerElement,
            start: "top+=20%",
            end: "bottom-=20%",
            scrub: true,
          },
        });
        imageTimeline.to(imageSelector, { clipPath: clipPathValue });
        return imageTimeline;
      };

      createImageTimeline(".TextSlide1", ".first", "inset(0px 0px 100%)");
      createImageTimeline(".TextSlide2", ".second", "inset(0px 0px 100%)");

      // Snap and color interpolation share one timeline and one ScrollTrigger.
      const desktopProjectTimeline = gsap.timeline({
        scrollTrigger: {
          trigger: ".projectFrame",
          start: "top top",
          end: "bottom bottom",
          scrub: true,
          invalidateOnRefresh: true,
          snap: {
            snapTo: "labels",
            duration: { min: 0.45, max: 0.7 },
            delay: 0.12,
            ease: "power2.out",
            directional: false,
            inertia: false,
          },
        },
      });

      desktopProjectTimeline
        .addLabel("project-1", 0)
        .to(desktopShader.uniforms.u_color2.value, {
          x: 206, y: 106, z: 0, duration: 1, ease: "none",
        }, 0)
        .to(desktopShader.uniforms.u_color3.value, {
          x: 210, y: 165, z: 94, duration: 1, ease: "none",
        }, 0)
        .addLabel("project-2", 1)
        .to(desktopShader.uniforms.u_color2.value, {
          x: 233, y: 152, z: 22, duration: 1, ease: "none",
        }, 1)
        .to(desktopShader.uniforms.u_color3.value, {
          x: 237, y: 195, z: 155, duration: 1, ease: "none",
        }, 1)
        .addLabel("project-3", 2);

      // Fade the shader to white after the final project panel.
      gsap.timeline({
        scrollTrigger: {
          trigger: ".ASection3",
          start: "top-=20% center",
          end: "top+=50% center",
          scrub: true,
          invalidateOnRefresh: true,
          markers: true
        },
      })
        .fromTo(desktopShader.uniforms.u_color2.value, { x: 233, y: 152, z: 22 }, { x: 241, y: 242, z: 243, ease: "none", immediateRender: false }, 0)
        .fromTo(desktopShader.uniforms.u_color3.value, { x: 237, y: 195, z: 155 }, { x: 241, y: 242, z: 243, ease: "none", immediateRender: false }, 0);
      // Scrub u_fade from 0 to 1 across the section
      
      

    }
    
    
}
section2Slider();

const SubSection1 = new SplitText(".AsubText", {
  type: "words",
  tag: "sp",
  wordsClass: "word"
});
const AsubTitle = document.querySelector(".ASubSection1Title");

if(isMobile||isTablet){
  gsap.set('.ASubSectionCont', { y: 130 });
  gsap.set('.ASubSection1Title', { scale: 1.3, opacity: 0 });
  gsap.set(".word", { filter: "blur(10px)", opacity: 0 });

  const ASSA0P = gsap.timeline({
    scrollTrigger: {
      trigger: '.AsubSectionText',
      start: "top bottom-=20.5%",     // wait until section enters viewport
      end: "top+=20% bottom-=12.5%",    // animation continues across scroll
      scrub: true,
    }
  });
  ASSA0P.to('.ASubSectionCont', { y: 0, opacity: 1 }, 0);
  ASSA0P.to('.ASubSection1Title', { scale: 1, opacity: 1 }, 0);

  const ASSA1P = gsap.timeline({
    scrollTrigger: {
      trigger: '.AsubSectionText',
      start: "top bottom-=20.5%",     // wait until section enters viewport
      end: "top+=50% center",    // animation continues across scroll
      scrub: true,
    }
  });

  ASSA1P.to(".word", { 
    filter: "blur(0px)", 
    opacity: 1,
    color: "#414141ff",
    stagger: { 
      each: 0.15,       // delay between words
      from: "start"     // animate in order
    },
    ease: "power2.out"
  }, 0.2);

}else{
  gsap.set('.ASubSectionCont', { y: -130 });
  gsap.set('.ASubSection1Title', { scale: 1.3, opacity: 0 });
  gsap.set(".word", { filter: "blur(10px)", opacity: 0 });

  const ASSA1 = gsap.timeline({
    scrollTrigger: {
      trigger: '.AsubSectionText',
      start: "top+=7.5% bottom",     // wait until section enters viewport
      end: "center+=35% bottom",    // animation continues across scroll
      scrub: true,
    }
  });

  const ASSA0 = gsap.timeline({
    scrollTrigger: {
      trigger: '.AsubSectionText',
      start: "top+=5% bottom",     // wait until section enters viewport
      end: "top+=25% bottom",    // animation continues across scroll
      scrub: true,
    }
  });
  ASSA0.to('.ASubSectionCont', { y: 0, opacity: 1 }, 0);
  ASSA0.to('.ASubSection1Title', { scale: 1, opacity: 1 }, 0);

  // 🧠 here's the key change
  ASSA1.to(".word", { 
    filter: "blur(0px)", 
    opacity: 1,
    color: "#414141ff",
    stagger: { 
      each: 0.15,       // delay between words
      from: "start"     // animate in order
    },
    ease: "power2.out"
  }, 0.2);

}

let lastColor2 = null;
let lastColor3 = null;

let mouse = { x: 0, y: 0 };
let targetMouse = { x: 0, y: 0 };

// window.addEventListener('mousemove', (event) => {

//   const margin = 400; // px
//   const insideX = event.clientX >= rect.left - margin && event.clientX <= rect.right + 800;
//   const insideY = event.clientY >= rect.top - margin && event.clientY <= rect.bottom + margin;

//   if (insideX && insideY) {
//     const centerX = rect.left + rect.width / 2;
//     const centerY = rect.top + rect.height / 2;
//     const x = (event.clientX - centerX) / (rect.width / 2);
//     const y = (event.clientY - centerY) / (rect.height / 2);

//     targetMouse.x = THREE.MathUtils.clamp(x, -1, 1);
//     targetMouse.y = THREE.MathUtils.clamp(y, -1, 1);
//   } else {
//     targetMouse.x = 0;
//     targetMouse.y = 0;
//   }
// });

let rotationTime = 0; // Initialize rotation time
// Set once at the top (outside animate)
scene.background = null;
const shaderIdleFrameInterval = 1000 / 30;
const shaderScrollFrameInterval = 1000 / 60;
let lastShaderFrame = 0;

function animateDesktop(time) {
  requestAnimationFrame(animateDesktop);
  const scrolling = performance.now() - lastScrollTime < 250;
  const frameInterval = scrolling ? shaderScrollFrameInterval : shaderIdleFrameInterval;
  if (document.hidden || time - lastShaderFrame < frameInterval) return;
  lastShaderFrame = time;

  const elapsedTime = clock.getElapsedTime();
  materialS.uniforms.time.value = elapsedTime;
  const extraHeight = isTablet ? 0.2 : 0;
  renderer.setViewport(0, 0, window.innerWidth, window.innerHeight * (1 + extraHeight));
  renderer.autoClear = true;
  renderer.render(scene, camera);
}

function animateMobile(time) {
  requestAnimationFrame(animateMobile);
  const scrolling = performance.now() - lastScrollTime < 250;
  const frameInterval = scrolling ? shaderScrollFrameInterval : shaderIdleFrameInterval;
  if (document.hidden || time - lastShaderFrame < frameInterval) return;
  lastShaderFrame = time;

  materialS.uniforms.time.value = clock.getElapsedTime();
  renderer.setScissorTest(false);
  renderer.render(scene, camera);
}

if (isMobile || isTablet) {
  requestAnimationFrame(animateMobile);
} else {
  requestAnimationFrame(animateDesktop);
}





// ON Hover Round Button //
//**************************************//
//**************************************//
//**************************************//
//**************************************//
//**************************************//
const roundButtons = document.getElementsByClassName('roundButtonContent');

for (const roundButton of roundButtons) {
  
    let Circle = roundButton.querySelector('.Buttoncircle');
    let text = roundButton.querySelector('.ButtonText');
    let SVG =roundButton.querySelector('path');

    gsap.set(Circle,{
      scale: 0.2,
      opacity: 0, 
    });

    let rippleT = new gsap.timeline({ paused: true});
    rippleT.to(roundButton,{
      duration: 0.3,
      scale: 1.25,
      ease: "quad.out"
    }, 0)
    .to(text,{
      color: "#fff"
    }, 0)
    
    .to(SVG, {
      fill: "#fff"
    }, 0)
    .to(Circle,{
      duration: 0.35,
      scale:1.2,
      opacity: 1
    }, 0)
    function setPosition(e) {
      
    var bounds = e.target.getBoundingClientRect();
    var x = e.clientX - bounds.left;
    var y = e.clientY - bounds.top;

      gsap.set(Circle, {
        left: `${x}px`,
        top: `${y}px`
      });
    }
  roundButton.addEventListener('mouseenter', (e) => {
    setPosition(e);
    rippleT.play();
  });
  roundButton.addEventListener('mouseleave', (e) => {
    setPosition(e);
    rippleT.reverse();
  });
}
