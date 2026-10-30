import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// ---------- Setup ----------
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1a1a24);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 7, 14);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 5, 0);
controls.enableDamping = true;

scene.add(new THREE.HemisphereLight(0xffffff, 0x333344, 0.6));
const light = new THREE.DirectionalLight(0xffffff, 1.2);
light.position.set(5, 12, 8);
light.castShadow = true;
scene.add(light);

const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(30, 30),
  new THREE.MeshStandardMaterial({ color: 0x2a2a35 })
);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

// ---------- Materials ----------
const metal = new THREE.MeshStandardMaterial({ color: 0xb0b8c4, metalness: 0.7, roughness: 0.3 });
const dark = new THREE.MeshStandardMaterial({ color: 0x303540, metalness: 0.5, roughness: 0.5 });
const accent = new THREE.MeshStandardMaterial({ color: 0xff7a1a, metalness: 0.3, roughness: 0.4 });

// ---------- Building blocks ----------
function box(w, h, d, mat) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.castShadow = true;
  return m;
}

function jointBall(r) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 12), accent);
  m.castShadow = true;
  return m;
}

/*
 * A segment is a pivot (Object3D) at the joint, with the mesh moved up by
 * half its length so it rotates around its bottom end. "tip" is an empty
 * object at the top end where the next segment is attached.
 */
function segment(parent, length, width, depth, mat = metal) {
  const pivot = new THREE.Object3D();
  parent.add(pivot);
  pivot.add(jointBall(Math.max(width, depth) * 0.6));
  const mesh = box(width, length, depth, mat);
  mesh.position.y = length / 2;
  pivot.add(mesh);
  const tip = new THREE.Object3D();
  tip.position.y = length;
  pivot.add(tip);
  return { pivot, tip };
}

// ---------- Arm hierarchy ----------
// base -> shoulder -> upper arm -> elbow -> forearm -> wrist -> palm -> fingers
const base = new THREE.Object3D();
scene.add(base);
const baseMesh = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.8, 0.6, 32), dark);
baseMesh.position.y = 0.3;
baseMesh.castShadow = true;
base.add(baseMesh);

const shoulderMount = new THREE.Object3D();
shoulderMount.position.y = 0.6;
base.add(shoulderMount);

const upperArm = segment(shoulderMount, 3.2, 0.8, 0.8, metal);
const forearm = segment(upperArm.tip, 2.8, 0.7, 0.7, metal);

// Wrist: twist (around Y) then bend (around X)
const wristTwist = new THREE.Object3D();
forearm.tip.add(wristTwist);
const wristBend = new THREE.Object3D();
wristTwist.add(wristBend);
wristBend.add(jointBall(0.45));

// Palm (front of the palm faces +Z, towards the camera)
const PALM_W = 2.0, PALM_H = 2.0, PALM_D = 0.5;
const palm = box(PALM_W, PALM_H, PALM_D, metal);
palm.position.y = PALM_H / 2 + 0.2;
wristBend.add(palm);

// ---------- Fingers ----------
// Each finger has 3 phalanges (proximal, middle, distal) -> 3 joints.
// Fingers curl towards the front of the palm (+Z), i.e. rotation.x > 0.
function makeFinger(x, lengths, width) {
  const root = new THREE.Object3D();
  root.position.set(x, PALM_H / 2, 0);
  palm.add(root);
  const joints = [];
  let parent = root;
  for (const len of lengths) {
    const s = segment(parent, len, width, width * 1.05, metal);
    joints.push(s.pivot);
    parent = s.tip;
  }
  // a small fingertip pad
  const pad = box(width * 0.9, 0.08, width * 0.9, dark);
  parent.add(pad);
  return { root, joints };
}

const fingers = {
  index:  makeFinger(-0.66, [0.75, 0.5, 0.38], 0.36),
  middle: makeFinger(-0.22, [0.85, 0.55, 0.4], 0.38),
  ring:   makeFinger( 0.22, [0.8, 0.52, 0.38], 0.36),
  pinky:  makeFinger( 0.66, [0.6, 0.4, 0.3], 0.3),
};

// Thumb: on the LEFT side of the palm (as seen from the camera), lower down,
// pointing outward at an angle, with 2 phalanges + a metacarpal joint.
const thumbRoot = new THREE.Object3D();
thumbRoot.position.set(-PALM_W / 2, -0.35, 0.1);
thumbRoot.rotation.z = THREE.MathUtils.degToRad(50);  // points up-left
thumbRoot.rotation.y = THREE.MathUtils.degToRad(-25); // slightly in front of the palm
palm.add(thumbRoot);
const thumbMeta = segment(thumbRoot, 0.7, 0.42, 0.42, metal);
const thumbProx = segment(thumbMeta.tip, 0.55, 0.38, 0.38, metal);
const thumbDist = segment(thumbProx.tip, 0.45, 0.36, 0.36, metal);
thumbDist.tip.add(box(0.33, 0.08, 0.33, dark));
const thumb = { joints: [thumbMeta.pivot, thumbProx.pivot, thumbDist.pivot] };

// ---------- Controls ----------
const $ = (id) => document.getElementById(id);
const rad = THREE.MathUtils.degToRad;

// curl amount (0..1) -> joint angles
function curlFinger(f, amount) {
  const maxAngles = [80, 95, 70];
  f.joints.forEach((j, i) => { j.rotation.x = rad(maxAngles[i] * amount); });
}

function curlThumb(amount) {
  // metacarpal swings across the palm, the other two joints bend
  thumb.joints[0].rotation.z = rad(-55 * amount);
  thumb.joints[0].rotation.x = rad(30 * amount);
  thumb.joints[1].rotation.x = rad(50 * amount);
  thumb.joints[2].rotation.x = rad(60 * amount);
}

const fingerIds = ['thumb', 'index', 'middle', 'ring', 'pinky'];

function apply() {
  base.rotation.y = rad(+$('base').value);
  upperArm.pivot.rotation.x = rad(+$('shoulder').value);
  forearm.pivot.rotation.x = rad(+$('elbow').value); // bends forward (towards +Z)
  wristBend.rotation.x = rad(+$('wrist').value);
  wristTwist.rotation.y = rad(+$('twist').value);

  curlThumb($('thumb').value / 100);
  for (const id of ['index', 'middle', 'ring', 'pinky']) curlFinger(fingers[id], $(id).value / 100);
}

document.querySelectorAll('#panel input').forEach((el) => el.addEventListener('input', apply));

$('fist').addEventListener('input', () => {
  fingerIds.forEach((id) => { $(id).value = $('fist').value; });
  apply();
});

const gestures = {
  open:     { thumb: 0,   index: 0,   middle: 0,   ring: 0,   pinky: 0 },
  fist:     { thumb: 100, index: 100, middle: 100, ring: 100, pinky: 100 },
  point:    { thumb: 100, index: 0,   middle: 100, ring: 100, pinky: 100 },
  peace:    { thumb: 100, index: 0,   middle: 0,   ring: 100, pinky: 100 },
  thumbsUp: { thumb: 0,   index: 100, middle: 100, ring: 100, pinky: 100 },
};

// Smoothly animate the sliders to a gesture
let targetPose = null;
document.querySelectorAll('button[data-g]').forEach((b) =>
  b.addEventListener('click', () => { targetPose = gestures[b.dataset.g]; })
);

let waving = false;
$('wave').addEventListener('click', () => { waving = !waving; });

apply();

// ---------- Loop ----------
const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const dt = clock.getDelta();

  if (targetPose) {
    let done = true;
    for (const id of fingerIds) {
      const cur = +$(id).value;
      const next = cur + (targetPose[id] - cur) * Math.min(1, dt * 8);
      $(id).value = Math.abs(targetPose[id] - next) < 0.5 ? targetPose[id] : next;
      if (+$(id).value !== targetPose[id]) done = false;
    }
    if (done) targetPose = null;
    apply();
  }

  if (waving) {
    $('wrist').value = Math.sin(clock.elapsedTime * 6) * 35;
    apply();
  }

  controls.update();
  renderer.render(scene, camera);
}
animate();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
