import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// ---------- Basic setup ----------
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0d0d18);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(8, 7, 10);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;

scene.add(new THREE.AmbientLight(0xffffff, 0.5));
const sun = new THREE.DirectionalLight(0xffffff, 1);
sun.position.set(5, 10, 7);
scene.add(sun);

scene.add(new THREE.GridHelper(20, 20, 0x444466, 0x222233));
scene.add(new THREE.AxesHelper(6));

const $ = (id) => document.getElementById(id);
const fmt = (v) => `(${v.x.toFixed(2)}, ${v.y.toFixed(2)}, ${v.z.toFixed(2)})`;
const ORIGIN = new THREE.Vector3(0, 0, 0);

// ---------- Arrow helpers ----------
function makeArrow(color) {
  const arrow = new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), ORIGIN, 1, color, 0.3, 0.15);
  scene.add(arrow);
  return arrow;
}

// Points an ArrowHelper along vector v starting at "from"
function setArrow(arrow, v, from = ORIGIN) {
  const len = v.length();
  arrow.visible = len > 0.0001;
  if (!arrow.visible) return;
  arrow.position.copy(from);
  arrow.setDirection(v.clone().normalize());
  arrow.setLength(len, Math.min(0.3, len * 0.3), Math.min(0.15, len * 0.15));
}

const arrowA = makeArrow(0xff5555);
const arrowB = makeArrow(0x55aaff);
const arrowSum = makeArrow(0xffdd33);
const arrowDiff = makeArrow(0xcc66ff);
const arrowCross = makeArrow(0x33ff88);
const arrowProj = makeArrow(0xff9933);
// Dashed sides of the parallelogram (B moved to the tip of A, A moved to the tip of B)
const arrowBatA = makeArrow(0x55aaff);
const arrowAatB = makeArrow(0xff5555);

// ---------- Minimum + Standard levels ----------
function updateVectors() {
  const A = new THREE.Vector3(+$('ax').value, +$('ay').value, +$('az').value);
  const B = new THREE.Vector3(+$('bx').value, +$('by').value, +$('bz').value);

  // Minimum level: the basic operations
  const sum = A.clone().add(B);
  const diff = A.clone().sub(B);
  const dot = A.dot(B);
  const cross = A.clone().cross(B);
  const lenA = A.length();
  const lenB = B.length();
  const nA = lenA > 0 ? A.clone().normalize() : new THREE.Vector3();
  const nB = lenB > 0 ? B.clone().normalize() : new THREE.Vector3();
  const scaled = A.clone().multiplyScalar(2);
  const dist = A.distanceTo(B);

  // Standard level: angle and projection
  const angle = lenA > 0 && lenB > 0 ? THREE.MathUtils.radToDeg(A.angleTo(B)) : 0;
  const proj = lenB > 0 ? B.clone().multiplyScalar(dot / B.lengthSq()) : new THREE.Vector3();

  setArrow(arrowA, A);
  setArrow(arrowB, B);

  setArrow(arrowSum, sum);
  setArrow(arrowBatA, B, A);
  setArrow(arrowAatB, A, B);
  const showSum = $('showSum').checked;
  arrowSum.visible &&= showSum;
  arrowBatA.visible &&= showSum;
  arrowAatB.visible &&= showSum;

  setArrow(arrowDiff, diff, B); // A - B drawn from the tip of B to the tip of A
  arrowDiff.visible &&= $('showDiff').checked;

  setArrow(arrowCross, cross);
  arrowCross.visible &&= $('showCross').checked;

  setArrow(arrowProj, proj);
  arrowProj.visible &&= $('showProj').checked;

  $('minOut').textContent =
    `A        = ${fmt(A)}\n` +
    `B        = ${fmt(B)}\n` +
    `A + B    = ${fmt(sum)}\n` +
    `A - B    = ${fmt(diff)}\n` +
    `2 * A    = ${fmt(scaled)}\n` +
    `|A|      = ${lenA.toFixed(3)}\n` +
    `|B|      = ${lenB.toFixed(3)}\n` +
    `norm(A)  = ${fmt(nA)}\n` +
    `norm(B)  = ${fmt(nB)}\n` +
    `A · B    = ${dot.toFixed(3)}\n` +
    `A x B    = ${fmt(cross)}\n` +
    `dist(A,B)= ${dist.toFixed(3)}`;

  let relation = 'acute angle';
  if (Math.abs(dot) < 1e-6) relation = 'perpendicular (A · B = 0)';
  else if (dot < 0) relation = 'obtuse angle';
  if (cross.length() < 1e-6 && lenA > 0 && lenB > 0) relation = 'parallel (A x B = 0)';

  $('stdOut').textContent =
    `angle(A,B)   = ${angle.toFixed(2)} deg\n` +
    `relation     = ${relation}\n` +
    `proj_B(A)    = ${fmt(proj)}\n` +
    `|A x B|      = ${cross.length().toFixed(3)}  (parallelogram area)\n` +
    `(A x B) · A  = ${cross.dot(A).toFixed(3)}  (always 0)`;
}

['ax', 'ay', 'az', 'bx', 'by', 'bz', 'showSum', 'showDiff', 'showCross', 'showProj']
  .forEach((id) => $(id).addEventListener('input', updateVectors));
updateVectors();

// ---------- Challenge level: seeker with field of view ----------
const challengeGroup = new THREE.Group();
scene.add(challengeGroup);

const target = new THREE.Mesh(
  new THREE.SphereGeometry(0.3, 24, 16),
  new THREE.MeshStandardMaterial({ color: 0xff9933, emissive: 0x552200 })
);
challengeGroup.add(target);

// Cone pointing along +Z, so lookAt() aims it at the target
const coneGeo = new THREE.ConeGeometry(0.35, 1, 20);
coneGeo.rotateX(Math.PI / 2);
const seekerMat = new THREE.MeshStandardMaterial({ color: 0x33ff88 });
const seeker = new THREE.Mesh(coneGeo, seekerMat);
seeker.position.set(-6, 0.5, -6);
challengeGroup.add(seeker);

const seekerForward = new THREE.Vector3(0, 0, 1);
const FOV_DEG = 60;
const SPEED = 2.0; // units per second
const TURN_RATE = 1.5; // how fast the forward vector turns toward the target

const fovLine = makeArrow(0x33ff88);
challengeGroup.add(fovLine);

function updateChallenge(dt, time) {
  challengeGroup.visible = $('runChallenge').checked;
  if (!challengeGroup.visible) return;

  // Target moves on a figure-eight path
  target.position.set(Math.sin(time * 0.5) * 6, 0.5, Math.sin(time) * 4);

  // Direction from seeker to target
  const toTarget = target.position.clone().sub(seeker.position);
  const distance = toTarget.length();
  const dir = toTarget.clone().normalize();

  // Field of view check with the dot product: cos(angle) = forward · dir
  const cosAngle = seekerForward.dot(dir);
  const angle = THREE.MathUtils.radToDeg(Math.acos(THREE.MathUtils.clamp(cosAngle, -1, 1)));
  const inView = angle <= FOV_DEG / 2;

  // Turn the forward vector gradually toward the target (lerp + normalize)
  seekerForward.lerp(dir, Math.min(1, TURN_RATE * dt)).normalize();

  // Move only while the target is visible and not too close
  if (inView && distance > 0.8) {
    seeker.position.addScaledVector(seekerForward, SPEED * dt);
  }

  seeker.lookAt(seeker.position.clone().add(seekerForward));
  seekerMat.color.set(inView ? 0x33ff88 : 0xff4444);
  setArrow(fovLine, seekerForward.clone().multiplyScalar(1.5), seeker.position);

  $('chOut').textContent =
    `distance     = ${distance.toFixed(2)}\n` +
    `forward      = ${fmt(seekerForward)}\n` +
    `dir (norm)   = ${fmt(dir)}\n` +
    `forward · dir= ${cosAngle.toFixed(3)}\n` +
    `angle        = ${angle.toFixed(1)} deg\n` +
    `in view      = ${inView ? 'YES - chasing' : 'NO - turning'}`;
}

// ---------- Ray-Plane intersection ----------
const planeSize = 14;
const planeMesh = new THREE.Mesh(
  new THREE.PlaneGeometry(planeSize, planeSize),
  new THREE.MeshStandardMaterial({ color: 0x3355aa, transparent: true, opacity: 0.35, side: THREE.DoubleSide })
);
scene.add(planeMesh);

const normalArrow = makeArrow(0xffffff);
const hitMarker = new THREE.Mesh(
  new THREE.SphereGeometry(0.15, 16, 12),
  new THREE.MeshBasicMaterial({ color: 0xff00ff })
);
hitMarker.visible = false;
scene.add(hitMarker);

let rayLine = null;

// Plane described by a normal n and a point Q on it (n · P = d, with d = n · Q)
const plane = { n: new THREE.Vector3(0, 1, 0), Q: new THREE.Vector3(0, -2, 0) };

function updatePlane() {
  const rx = THREE.MathUtils.degToRad(+$('tiltX').value);
  const rz = THREE.MathUtils.degToRad(+$('tiltZ').value);
  const h = +$('planeH').value;

  const euler = new THREE.Euler(rx, 0, rz);
  plane.n.set(0, 1, 0).applyEuler(euler).normalize();
  plane.Q.set(0, h, 0);

  // PlaneGeometry faces +Z, so first lay it flat, then apply the tilt
  planeMesh.position.copy(plane.Q);
  planeMesh.quaternion.setFromEuler(euler).multiply(
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2)
  );
  setArrow(normalArrow, plane.n.clone().multiplyScalar(1.5), plane.Q);
  hitMarker.visible = false;
  if (rayLine) rayLine.visible = false;
}
['tiltX', 'tiltZ', 'planeH'].forEach((id) => $(id).addEventListener('input', updatePlane));
updatePlane();

// Our own ray-plane intersection (no Raycaster.intersectObject)
function intersectRayPlane(O, D, n, Q) {
  const denom = n.dot(D);
  if (Math.abs(denom) < 1e-6) return { hit: false, reason: 'ray is parallel to the plane (n · D = 0)' };
  const d = n.dot(Q);
  const t = (d - n.dot(O)) / denom;
  if (t < 0) return { hit: false, reason: `plane is behind the ray (t = ${t.toFixed(2)} < 0)`, t };
  const P = O.clone().addScaledVector(D, t);
  return { hit: true, t, P, denom, d };
}

const mouse = new THREE.Vector2();
const raycaster = new THREE.Raycaster();
let downPos = null;

renderer.domElement.addEventListener('pointerdown', (e) => { downPos = [e.clientX, e.clientY]; });
renderer.domElement.addEventListener('pointerup', (e) => {
  // Ignore drags (those rotate the camera)
  if (!downPos || Math.hypot(e.clientX - downPos[0], e.clientY - downPos[1]) > 4) return;

  mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
  mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(mouse, camera); // only used to build O and D

  const O = raycaster.ray.origin.clone();
  const D = raycaster.ray.direction.clone().normalize();
  const res = intersectRayPlane(O, D, plane.n, plane.Q);

  if (rayLine) scene.remove(rayLine);
  const end = res.hit ? res.P : O.clone().addScaledVector(D, 40);
  rayLine = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([O.clone().addScaledVector(D, 0.5), end]),
    new THREE.LineBasicMaterial({ color: res.hit ? 0xff00ff : 0x888888 })
  );
  scene.add(rayLine);

  if (res.hit) {
    hitMarker.position.copy(res.P);
    hitMarker.visible = true;
    // Check: the hit point must satisfy n · P = d
    const check = plane.n.dot(res.P) - res.d;
    $('rayOut').textContent =
      `O (origin) = ${fmt(O)}\n` +
      `D (dir)    = ${fmt(D)}\n` +
      `n (normal) = ${fmt(plane.n)}\n` +
      `d = n · Q  = ${res.d.toFixed(3)}\n` +
      `n · D      = ${res.denom.toFixed(3)}\n` +
      `t          = ${res.t.toFixed(3)}\n` +
      `P = O + tD = ${fmt(res.P)}\n` +
      `n · P - d  = ${check.toFixed(6)} (should be 0)`;
  } else {
    hitMarker.visible = false;
    $('rayOut').textContent = `No intersection: ${res.reason}`;
  }
});

// ---------- Loop ----------
const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  updateChallenge(dt, clock.elapsedTime);
  controls.update();
  renderer.render(scene, camera);
}
animate();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
