import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import GUI from 'three/addons/libs/lil-gui.module.min.js';

// ================= TODO 1 - base scene =================
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x15151f);

const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 200);
camera.position.set(8, 7, 12);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(window.devicePixelRatio);
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.target.set(0, 1, 0);

// Floor: PlaneGeometry rotated to lie flat
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(30, 30),
  new THREE.MeshStandardMaterial({ color: 0x808890, roughness: 0.9 })
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

// Three objects on the floor, all with MeshStandardMaterial
const sphere = new THREE.Mesh(
  new THREE.SphereGeometry(1, 48, 24),
  new THREE.MeshStandardMaterial({ color: 0xe74c3c, roughness: 0.35, metalness: 0.1 })
);
sphere.position.set(-3, 1, 1);

const cube = new THREE.Mesh(
  new THREE.BoxGeometry(1.6, 1.6, 1.6),
  new THREE.MeshStandardMaterial({ color: 0x3498db, roughness: 0.5 })
);
cube.position.set(0, 0.8, 2);
cube.rotation.y = Math.PI / 6;

const torus = new THREE.Mesh(
  new THREE.TorusGeometry(0.9, 0.35, 32, 64),
  new THREE.MeshStandardMaterial({ color: 0x2ecc71, roughness: 0.4 })
);
torus.position.set(3, 1.25, 1);
torus.rotation.x = Math.PI / 2.5;

scene.add(sphere, cube, torus);

// ----- Lights -----
const ambient = new THREE.AmbientLight(0xffffff, 0.15); // small intensity
scene.add(ambient);

const dirLight = new THREE.DirectionalLight(0xffffff, 1.5);
dirLight.position.set(6, 10, 4);
scene.add(dirLight);
scene.add(dirLight.target); // target at the origin

const pointLight = new THREE.PointLight(0xffaa55, 30, 0, 2);
pointLight.position.set(-4, 3, 4);
scene.add(pointLight);
// small glowing bulb so the point light position is visible
const bulb = new THREE.Mesh(
  new THREE.SphereGeometry(0.12, 16, 8),
  new THREE.MeshBasicMaterial({ color: 0xffaa55 })
);
pointLight.add(bulb);

// ================= TODO 2 - shadows =================
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

dirLight.castShadow = true;
dirLight.shadow.mapSize.set(2048, 2048);
// orthographic shadow camera covering the area with the objects
dirLight.shadow.camera.left = -10;
dirLight.shadow.camera.right = 10;
dirLight.shadow.camera.top = 10;
dirLight.shadow.camera.bottom = -10;
dirLight.shadow.camera.near = 0.5;
dirLight.shadow.camera.far = 40;
// Start with bias = 0 so the shadow acne (striped self-shadowing) is visible,
// then move the slider. A value around -0.0005 removes it without "peter-panning".
dirLight.shadow.bias = 0;
dirLight.shadow.normalBias = 0;

pointLight.castShadow = true;
pointLight.shadow.mapSize.set(1024, 1024);
pointLight.shadow.bias = -0.002;

floor.receiveShadow = true;

// ----- Shading comparison: same sphere, three materials, side by side -----
const shadingGeo = new THREE.SphereGeometry(0.9, 16, 12); // low poly on purpose, so the difference is visible
const shadingMaterials = [
  { name: 'Flat (flatShading: true)', mat: new THREE.MeshPhongMaterial({ color: 0xcccccc, shininess: 80, flatShading: true }) },
  { name: 'Lambert (Gouraud, per-vertex)', mat: new THREE.MeshLambertMaterial({ color: 0xcccccc }) },
  { name: 'Phong (Blinn-Phong, per-pixel)', mat: new THREE.MeshPhongMaterial({ color: 0xcccccc, shininess: 80, specular: 0xffffff }) },
];
const shadingSpheres = shadingMaterials.map((s, i) => {
  const m = new THREE.Mesh(shadingGeo, s.mat);
  m.position.set(-3 + i * 3, 0.9, -3);
  scene.add(m);
  scene.add(makeLabel(s.name, m.position.x, 2.4, -3));
  return m;
});
/*
 * Observation:
 *  - Flat: one normal per triangle -> every face has a single colour, the facets are visible
 *    and the highlight is a single bright triangle.
 *  - Lambert: lighting is computed only at the vertices and interpolated (Gouraud), and it is
 *    only diffuse, so there is no specular highlight at all, just a smooth gradient.
 *  - Phong: normals are interpolated and lighting is computed per pixel (Blinn-Phong), so the
 *    specular highlight is a small round, sharp spot even on this low-poly sphere.
 */

// all objects cast and receive shadows
[sphere, cube, torus, ...shadingSpheres].forEach((m) => {
  m.castShadow = true;
  m.receiveShadow = true;
});

// ----- SpotLight with shadows and adjustable cone angle -----
const spotLight = new THREE.SpotLight(0xffffff, 80, 30, THREE.MathUtils.degToRad(25), 0.3, 2);
spotLight.position.set(0, 9, 6);
spotLight.target.position.set(0, 0, 1);
spotLight.castShadow = true;
spotLight.shadow.mapSize.set(1024, 1024);
spotLight.shadow.camera.near = 1;
spotLight.shadow.camera.far = 30;
spotLight.shadow.bias = -0.0005;
scene.add(spotLight, spotLight.target);

// CameraHelper shows the frustum of the shadow cameras (where the lights "look")
const spotCamHelper = new THREE.CameraHelper(spotLight.shadow.camera);
const dirCamHelper = new THREE.CameraHelper(dirLight.shadow.camera);
const spotHelper = new THREE.SpotLightHelper(spotLight);
scene.add(spotCamHelper, dirCamHelper, spotHelper);

// ================= GUI - the "studio" =================
const gui = new GUI({ title: 'Lab 9 - studio' });

const fAmb = gui.addFolder('AmbientLight');
fAmb.add(ambient, 'intensity', 0, 2, 0.01);

const fDir = gui.addFolder('DirectionalLight');
fDir.add(dirLight, 'visible').name('on');
fDir.add(dirLight, 'intensity', 0, 5, 0.01);
fDir.add(dirLight.position, 'x', -15, 15, 0.1);
fDir.add(dirLight.position, 'y', 1, 20, 0.1);
fDir.add(dirLight.position, 'z', -15, 15, 0.1);
fDir.add(dirLight.shadow, 'bias', -0.01, 0.01, 0.0001).name('shadow.bias');
fDir.add(dirLight.shadow, 'normalBias', 0, 0.1, 0.001).name('shadow.normalBias');

const fPoint = gui.addFolder('PointLight');
fPoint.add(pointLight, 'visible').name('on');
fPoint.add(pointLight, 'intensity', 0, 150, 0.5);
fPoint.add(pointLight.position, 'x', -10, 10, 0.1);
fPoint.add(pointLight.position, 'y', 0.3, 10, 0.1);
fPoint.add(pointLight.position, 'z', -10, 10, 0.1);
fPoint.addColor({ color: '#ffaa55' }, 'color').onChange((c) => {
  pointLight.color.set(c);
  bulb.material.color.set(c);
});

const spotParams = { angle: 25 };
const fSpot = gui.addFolder('SpotLight');
fSpot.add(spotLight, 'visible').name('on');
fSpot.add(spotLight, 'intensity', 0, 300, 1);
fSpot.add(spotParams, 'angle', 5, 80, 1).name('cone angle (deg)').onChange((v) => {
  spotLight.angle = THREE.MathUtils.degToRad(v);
});
fSpot.add(spotLight, 'penumbra', 0, 1, 0.01);
fSpot.add(spotLight.position, 'x', -10, 10, 0.1);
fSpot.add(spotLight.position, 'y', 2, 15, 0.1);
fSpot.add(spotLight.position, 'z', -10, 10, 0.1);

const helpers = { showHelpers: true, animate: true };
const fHelp = gui.addFolder('Helpers');
fHelp.add(helpers, 'showHelpers').name('CameraHelper / SpotLightHelper').onChange((v) => {
  spotCamHelper.visible = dirCamHelper.visible = spotHelper.visible = v;
});
fHelp.add(helpers, 'animate').name('Rotate objects');

// ================= utils =================
function makeLabel(text, x, y, z) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 80;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#fff';
  ctx.font = "bold 34px sans-serif";
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, canvas.width / 2, canvas.height / 2);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(canvas) }));
  sprite.scale.set(2.9, 0.45, 1);
  sprite.position.set(x, y, z);
  return sprite;
}

// ================= LOOP =================
const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const dt = clock.getDelta();
  if (helpers.animate) {
    cube.rotation.y += dt * 0.5;
    torus.rotation.z += dt * 0.7;
  }
  spotLight.target.updateMatrixWorld();
  spotHelper.update();
  spotCamHelper.update();
  dirCamHelper.update();
  controls.update();
  renderer.render(scene, camera);
}
animate();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
