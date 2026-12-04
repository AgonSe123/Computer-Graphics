import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import GUI from 'three/addons/libs/lil-gui.module.min.js';

// ================= SCENE =================
const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(50, (window.innerWidth / 2) / window.innerHeight, 0.1, 100);
camera.position.set(0, 4.5, 9);

// Materials remember the colour they were created with (as an sRGB hex), so the colours can be
// re-applied when THREE.ColorManagement.enabled is toggled (see applyColorManagement()).
const colored = []; // { target: THREE.Color, hex }
function trackColor(target, hex) {
  colored.push({ target, hex });
  target.setHex(hex);
  return target;
}
scene.background = trackColor(new THREE.Color(), 0x202028);

// Flat white surface (the "white wall" lit by both lights)
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(14, 10),
  new THREE.MeshStandardMaterial({ roughness: 0.85 })
);
trackColor(floor.material.color, 0xffffff);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

// Objects with detail, to see what happens to bright areas
const whiteBox = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.4, 1.4), new THREE.MeshStandardMaterial({ roughness: 0.6 }));
trackColor(whiteBox.material.color, 0xf2f2f2);
whiteBox.position.set(-2.8, 0.7, 0);
whiteBox.rotation.y = 0.5;

const redSphere = new THREE.Mesh(new THREE.SphereGeometry(0.8, 48, 24), new THREE.MeshStandardMaterial({ roughness: 0.3 }));
trackColor(redSphere.material.color, 0xd03030);
redSphere.position.set(2.8, 0.8, 0);

// The object whose colour is driven by the HSV picker (TODO 3)
const hsvKnot = new THREE.Mesh(
  new THREE.TorusKnotGeometry(0.7, 0.25, 160, 24),
  new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.0 })
);
hsvKnot.position.set(0, 1.3, -1.5);

// Colour gradient strip: 8 grey steps to see where detail is lost in the bright areas
const steps = new THREE.Group();
for (let i = 0; i < 8; i++) {
  const v = Math.round(((i + 1) / 8) * 255);
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.1, 0.6), new THREE.MeshStandardMaterial({ roughness: 0.9 }));
  trackColor(m.material.color, (v << 16) | (v << 8) | v);
  m.position.set(-2.45 + i * 0.7, 0.05, 2.3);
  steps.add(m);
}
scene.add(whiteBox, redSphere, hsvKnot, steps);

scene.add(new THREE.AmbientLight(0xffffff, 0.05));

// ================= TODO 1 - light addition =================
// Two identical PointLights at different positions, their lit areas overlap around x = 0.
function makePointLight(x) {
  const light = new THREE.PointLight(0xffffff, 12, 0, 2);
  light.position.set(x, 2.5, 1);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  light.add(bulb);
  scene.add(light);
  return light;
}
const lightA = makePointLight(-1.2);
const lightB = makePointLight(1.2);
// Point on the floor exactly between the two lights: here both contributions add up
const probePoint = new THREE.Vector3(0, 0, 1);

// ================= TWO RENDERERS (split screen) =================
const container = document.getElementById('views');
function makeView(colorSpace, toneMapping) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(window.devicePixelRatio);
  renderer.outputColorSpace = colorSpace;
  renderer.toneMapping = toneMapping;
  container.appendChild(renderer.domElement);
  return { renderer, colorSpace, toneMapping };
}
const left = makeView(THREE.SRGBColorSpace, THREE.NoToneMapping);
const right = makeView(THREE.LinearSRGBColorSpace, THREE.NoToneMapping);
const views = [left, right];

const controls = new OrbitControls(camera, container);
controls.enableDamping = true;
controls.target.set(0, 0.6, 0);

// ================= SETTINGS / GUI =================
const TONE_MAPPINGS = {
  None: THREE.NoToneMapping,
  Linear: THREE.LinearToneMapping,
  Reinhard: THREE.ReinhardToneMapping,
  Cineon: THREE.CineonToneMapping,
  ACESFilmic: THREE.ACESFilmicToneMapping,
};
const COLOR_SPACES = { SRGBColorSpace: THREE.SRGBColorSpace, LinearSRGBColorSpace: THREE.LinearSRGBColorSpace };

const settings = {
  colorManagement: true,
  lightA: true,
  lightB: true,
  intensityA: 12,
  intensityB: 12,
  exposure: 1,
  leftColorSpace: THREE.SRGBColorSpace,
  rightColorSpace: THREE.LinearSRGBColorSpace,
  leftToneMapping: THREE.NoToneMapping,
  rightToneMapping: THREE.NoToneMapping,
  // TODO 3
  H: 200,
  S: 0.8,
  V: 0.9,
};

const gui = new GUI({ title: 'Lab 10' });

const f1 = gui.addFolder('TODO 1 - light addition / color management');
f1.add(settings, 'lightA').name('PointLight A on');
f1.add(settings, 'lightB').name('PointLight B on');
f1.add(settings, 'colorManagement').name('ColorManagement.enabled').onChange(applyColorManagement);

const f2 = gui.addFolder('TODO 2 - HDR tone mapping');
f2.add(settings, 'intensityA', 0, 400, 1).name('intensity A (boost)');
f2.add(settings, 'intensityB', 0, 400, 1).name('intensity B');
f2.add(settings, 'exposure', 0.05, 4, 0.01).name('toneMappingExposure');

const fViews = gui.addFolder('Split screen');
fViews.add(settings, 'leftColorSpace', COLOR_SPACES).name('left colorSpace');
fViews.add(settings, 'leftToneMapping', TONE_MAPPINGS).name('left toneMapping');
fViews.add(settings, 'rightColorSpace', COLOR_SPACES).name('right colorSpace');
fViews.add(settings, 'rightToneMapping', TONE_MAPPINGS).name('right toneMapping');

const presets = {
  colorSpaces() {
    settings.intensityA = settings.intensityB = 12;
    setViews(THREE.SRGBColorSpace, THREE.NoToneMapping, THREE.LinearSRGBColorSpace, THREE.NoToneMapping);
  },
  noneVsReinhard() {
    settings.intensityA = 250;
    setViews(THREE.SRGBColorSpace, THREE.NoToneMapping, THREE.SRGBColorSpace, THREE.ReinhardToneMapping);
  },
  reinhardVsAces() {
    settings.intensityA = 250;
    setViews(THREE.SRGBColorSpace, THREE.ReinhardToneMapping, THREE.SRGBColorSpace, THREE.ACESFilmicToneMapping);
  },
};
function setViews(lcs, ltm, rcs, rtm) {
  settings.leftColorSpace = lcs;
  settings.leftToneMapping = ltm;
  settings.rightColorSpace = rcs;
  settings.rightToneMapping = rtm;
  settings.exposure = 1;
  gui.controllersRecursive().forEach((c) => c.updateDisplay());
}
const fPresets = gui.addFolder('Presets');
fPresets.add(presets, 'colorSpaces').name('sRGB | Linear (no tone mapping)');
fPresets.add(presets, 'noneVsReinhard').name('HDR: None | Reinhard');
fPresets.add(presets, 'reinhardVsAces').name('HDR: Reinhard | ACESFilmic');

const f3 = gui.addFolder('TODO 3 - HSV color picker');
f3.add(settings, 'H', 0, 360, 1).name('H (Hue, deg)').onChange(applyHSV);
f3.add(settings, 'S', 0, 1, 0.01).name('S (Saturation)').onChange(applyHSV);
f3.add(settings, 'V', 0, 1, 0.01).name('V (Value)').onChange(applyHSV);

// ================= TODO 1 - ColorManagement =================
// With ColorManagement enabled, Color.setHex()/set('#...') treat the value as sRGB and convert it
// to linear sRGB (the working space where lighting is computed). With it disabled the hex numbers
// are used directly as linear values, so the colours look washed out / too bright after the
// sRGB output encoding. The conversion happens when the colour is set, so the colours are re-set.
function applyColorManagement() {
  THREE.ColorManagement.enabled = settings.colorManagement;
  colored.forEach(({ target, hex }) => target.setHex(hex));
  applyHSV();
}

// ================= TODO 3 - HSV -> RGB (own implementation) =================
// h in [0, 360), s and v in [0, 1]  ->  r, g, b in [0, 1]
function hsvToRgb(h, s, v) {
  h = ((h % 360) + 360) % 360;
  const c = v * s;                          // chroma
  const hp = h / 60;                        // sector 0..5
  const x = c * (1 - Math.abs((hp % 2) - 1));
  let r1 = 0, g1 = 0, b1 = 0;
  if (hp < 1)      { r1 = c; g1 = x; b1 = 0; }
  else if (hp < 2) { r1 = x; g1 = c; b1 = 0; }
  else if (hp < 3) { r1 = 0; g1 = c; b1 = x; }
  else if (hp < 4) { r1 = 0; g1 = x; b1 = c; }
  else if (hp < 5) { r1 = x; g1 = 0; b1 = c; }
  else             { r1 = c; g1 = 0; b1 = x; }
  const m = v - c;                          // lift all channels to match the value
  return { r: r1 + m, g: g1 + m, b: b1 + m };
}

let hsvHex = '';
function applyHSV() {
  const { r, g, b } = hsvToRgb(settings.H, settings.S, settings.V);
  // The HSV values describe a colour as seen on screen, i.e. in sRGB
  hsvKnot.material.color.setRGB(r, g, b, THREE.SRGBColorSpace);
  hsvHex = '#' + [r, g, b].map((c) => Math.round(c * 255).toString(16).padStart(2, '0')).join('');
}
applyHSV();

// ================= PROBE (reads the pixel in the overlap of the two lights) =================
const pixel = new Uint8Array(4);
const ndc = new THREE.Vector3();
function readProbe(renderer) {
  ndc.copy(probePoint).project(camera);
  const gl = renderer.getContext();
  const x = Math.round(((ndc.x + 1) / 2) * gl.drawingBufferWidth);
  const y = Math.round(((ndc.y + 1) / 2) * gl.drawingBufferHeight);
  if (x < 0 || y < 0 || x >= gl.drawingBufferWidth || y >= gl.drawingBufferHeight) return null;
  // read right after render(), in the same frame, so preserveDrawingBuffer is not needed
  gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
  return Array.from(pixel.slice(0, 3));
}

// ================= LOOP =================
const out = document.getElementById('out');
const labelL = document.getElementById('labelL');
const labelR = document.getElementById('labelR');
const tmName = (tm) => Object.keys(TONE_MAPPINGS).find((k) => TONE_MAPPINGS[k] === tm);
const csName = (cs) => (cs === THREE.SRGBColorSpace ? 'SRGBColorSpace' : 'LinearSRGBColorSpace');

function resize() {
  const w = Math.floor(window.innerWidth / 2);
  const h = window.innerHeight;
  views.forEach((v) => v.renderer.setSize(w, h));
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
resize();
window.addEventListener('resize', resize);

function animate() {
  requestAnimationFrame(animate);
  controls.update();
  hsvKnot.rotation.y += 0.005;

  lightA.visible = settings.lightA;
  lightB.visible = settings.lightB;
  lightA.intensity = settings.intensityA;
  lightB.intensity = settings.intensityB;

  left.renderer.outputColorSpace = settings.leftColorSpace;
  left.renderer.toneMapping = settings.leftToneMapping;
  right.renderer.outputColorSpace = settings.rightColorSpace;
  right.renderer.toneMapping = settings.rightToneMapping;

  const probes = views.map((v) => {
    v.renderer.toneMappingExposure = settings.exposure;
    v.renderer.render(scene, camera);
    return readProbe(v.renderer);
  });

  labelL.textContent = `${csName(settings.leftColorSpace)} | ${tmName(settings.leftToneMapping)}`;
  labelR.textContent = `${csName(settings.rightColorSpace)} | ${tmName(settings.rightToneMapping)}`;

  const fmt = (p) => (p ? `rgb(${p.join(', ')})` : 'off screen');
  const lit = (settings.lightA ? 1 : 0) + (settings.lightB ? 1 : 0);
  out.textContent =
    `ColorManagement.enabled = ${THREE.ColorManagement.enabled}\n` +
    `lights on: ${lit}   intensity A = ${settings.intensityA}  B = ${settings.intensityB}\n` +
    `exposure = ${settings.exposure.toFixed(2)}\n` +
    `probe (overlap) left : ${fmt(probes[0])}\n` +
    `probe (overlap) right: ${fmt(probes[1])}\n` +
    `HSV(${settings.H}, ${settings.S.toFixed(2)}, ${settings.V.toFixed(2)}) -> ${hsvHex}`;
}
animate();
