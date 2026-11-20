import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import GUI from 'three/addons/libs/lil-gui.module.min.js';

// ================= MINIMUM =================

// 1. Base template + 4 objects at increasing depth + two almost coplanar planes
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x101018);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.5, 100);
camera.position.set(0, 3, 14);

let renderer;
let controls;

scene.add(new THREE.AmbientLight(0xffffff, 0.4));
const light = new THREE.DirectionalLight(0xffffff, 1.2);
light.position.set(4, 8, 6);
scene.add(light);

// Objects at increasing depth (further and further along -Z)
const depthObjects = [
  { geo: new THREE.BoxGeometry(1.2, 1.2, 1.2), color: 0xe74c3c, z: 2 },
  { geo: new THREE.SphereGeometry(0.8, 32, 16), color: 0x3498db, z: -3 },
  { geo: new THREE.TorusKnotGeometry(0.6, 0.2, 100, 16), color: 0x2ecc71, z: -10 },
  { geo: new THREE.ConeGeometry(1, 2, 32), color: 0xf1c40f, z: -20 },
];
depthObjects.forEach((o, i) => {
  const mesh = new THREE.Mesh(o.geo, new THREE.MeshStandardMaterial({ color: o.color }));
  mesh.position.set(-4.5 + i * 3, 1, o.z);
  scene.add(mesh);
});

// Two planes almost at the same z (difference 0.001) -> candidates for z-fighting
const PLANE_GAP = 0.001;
const planeA = new THREE.Mesh(
  new THREE.PlaneGeometry(4, 4),
  new THREE.MeshStandardMaterial({ color: 0xff3366, side: THREE.DoubleSide })
);
planeA.position.set(0, 1, -1);
scene.add(planeA);

const planeB = new THREE.Mesh(
  new THREE.PlaneGeometry(4, 4),
  new THREE.MeshStandardMaterial({ color: 0x33ccff, side: THREE.DoubleSide })
);
planeB.position.set(0.8, 1.6, -1 + PLANE_GAP); // shifted so both colours are visible
scene.add(planeB);

scene.add(new THREE.GridHelper(40, 40, 0x333355, 0x222233));

// 2. Depth visualization without shaders: MeshDepthMaterial as override material.
//    Every pixel is coloured by its depth value: near = white, far = black.
const depthMaterial = new THREE.MeshDepthMaterial();

// ================= RENDERER (re-created when logarithmicDepthBuffer changes) =================
function createRenderer(logarithmicDepthBuffer) {
  const oldTarget = controls ? controls.target.clone() : new THREE.Vector3(0, 1, -1);
  if (renderer) {
    controls.dispose();
    renderer.domElement.remove();
    renderer.dispose();
  }
  // logarithmicDepthBuffer can only be set when the renderer is created
  renderer = new THREE.WebGLRenderer({ antialias: true, logarithmicDepthBuffer });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(window.devicePixelRatio);
  document.body.prepend(renderer.domElement);

  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.target.copy(oldTarget);
}
createRenderer(false);

// ================= STANDARD + CHALLENGE =================
const settings = {
  depthView: true,
  near: 0.5,
  far: 100,
  logarithmicDepthBuffer: false,
  autoOrbit: false,
  provoke() {
    // z-fighting is visible in the colour view (the depth view paints both planes the same grey)
    settings.depthView = false;
    setNearFar(0.01, 10000);
  },
  fix() { setNearFar(0.5, 100); },
};

function setNearFar(near, far) {
  settings.near = near;
  settings.far = far;
  gui.controllersRecursive().forEach((c) => c.updateDisplay());
  applySettings();
}

function applySettings() {
  camera.near = settings.near;
  camera.far = Math.max(settings.far, settings.near + 0.01);
  camera.updateProjectionMatrix();
  // 3. scene.overrideMaterial draws everything with the depth material
  scene.overrideMaterial = settings.depthView ? depthMaterial : null;
  // pure black background in depth view, so the grey depth values stand out (far = black)
  scene.background.set(settings.depthView ? 0x000000 : 0x101018);
  updateInfo();
}

/*
 * Why the depth is nonlinear (perspective projection):
 *   z_ndc   = (f + n)/(f - n) - 2fn / ((f - n) * d)      d = distance from the camera
 *   depth   = (z_ndc + 1) / 2   stored in a 24-bit buffer -> 2^24 steps
 * Differentiating:  d(depth)/dd = f n / ((f - n) d^2)
 * so the smallest distance step that can still be told apart at distance d is
 *   delta_d ≈ d^2 (f - n) / (f n 2^24)  ≈  d^2 / (n 2^24)   when f >> n
 * It grows with d^2 and with 1/near: near matters much more than far.
 */
function depthResolution(d, n, f) {
  return (d * d * (f - n)) / (f * n * 2 ** 24);
}

const out = document.getElementById('out');
const tmp = new THREE.Vector3();
function updateInfo() {
  const d = camera.position.distanceTo(planeA.getWorldPosition(tmp));
  const res = depthResolution(d, camera.near, camera.far);
  const fights = !settings.logarithmicDepthBuffer && res > PLANE_GAP;
  out.textContent =
    `near = ${camera.near}   far = ${camera.far}   log depth = ${settings.logarithmicDepthBuffer}\n` +
    `distance to planes      d = ${d.toFixed(2)}\n` +
    `depth resolution at d     ≈ ${res.toExponential(2)}\n` +
    `gap between the planes    = ${PLANE_GAP}\n` +
    `z-fighting expected       : ${fights ? 'YES (resolution > gap)' : 'no'}`;
}

const gui = new GUI({ title: 'Lab 8 - depth' });
gui.add(settings, 'depthView').name('Depth view (MeshDepthMaterial)').onChange(applySettings);
const camFolder = gui.addFolder('Camera near / far (live)');
camFolder.add(settings, 'near', 0.001, 5, 0.001).name('near').onChange(applySettings);
camFolder.add(settings, 'far', 1, 10000, 1).name('far').onChange(applySettings);
camFolder.add(settings, 'provoke').name('Provoke z-fighting (0.01 / 10000)');
camFolder.add(settings, 'fix').name('Fix z-fighting (0.5 / 100)');
gui.add(settings, 'logarithmicDepthBuffer').name('logarithmicDepthBuffer').onChange((v) => {
  createRenderer(v);
  applySettings();
});
gui.add(settings, 'autoOrbit').name('Auto-rotate camera');

applySettings();

// ================= LOOP =================
function animate() {
  requestAnimationFrame(animate);
  controls.autoRotate = settings.autoOrbit;
  controls.autoRotateSpeed = 3;
  controls.update();
  updateInfo();
  renderer.render(scene, camera);
}
animate();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
