import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 2000);
camera.position.set(0, 40, 70);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;

// ---------- Lights ----------
scene.add(new THREE.AmbientLight(0xffffff, 0.15));
const sunLight = new THREE.PointLight(0xffffff, 3, 0, 0); // decay 0 so far planets stay lit
scene.add(sunLight);

// ---------- Stars ----------
const starPositions = [];
for (let i = 0; i < 2000; i++) {
  const v = new THREE.Vector3().randomDirection().multiplyScalar(400 + Math.random() * 400);
  starPositions.push(v.x, v.y, v.z);
}
const starGeo = new THREE.BufferGeometry();
starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPositions, 3));
scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 1 })));

// ---------- Helpers ----------
function makeBody(radius, color, emissive = false) {
  const mat = emissive
    ? new THREE.MeshBasicMaterial({ color })
    : new THREE.MeshStandardMaterial({ color, roughness: 0.9 });
  return new THREE.Mesh(new THREE.SphereGeometry(radius, 32, 16), mat);
}

function makeOrbitLine(radius, color = 0x444444) {
  const points = [];
  for (let i = 0; i <= 128; i++) {
    const a = (i / 128) * Math.PI * 2;
    points.push(new THREE.Vector3(Math.cos(a) * radius, 0, Math.sin(a) * radius));
  }
  return new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints(points),
    new THREE.LineBasicMaterial({ color })
  );
}

/*
 * Hierarchy pattern used for every orbiting body:
 *
 *   parent
 *     └── orbit (Object3D, rotates -> makes the child go around the parent)
 *           └── body (Mesh, offset by the orbit radius, spins on its own axis)
 *                 └── orbit of its moons ...
 */
function addOrbitingBody(parent, { radius, distance, color, orbitSpeed, spinSpeed, startAngle = 0 }) {
  const orbit = new THREE.Object3D();
  orbit.rotation.y = startAngle;
  parent.add(orbit);

  const body = makeBody(radius, color);
  body.position.x = distance;
  orbit.add(body);

  parent.add(makeOrbitLine(distance));
  return { orbit, body, orbitSpeed, spinSpeed };
}

// ---------- Sun ----------
const solarSystem = new THREE.Object3D();
scene.add(solarSystem);

const sun = makeBody(5, 0xffcc33, true);
solarSystem.add(sun);

// A soft glow around the sun
const glow = new THREE.Mesh(
  new THREE.SphereGeometry(6.2, 32, 16),
  new THREE.MeshBasicMaterial({ color: 0xffaa00, transparent: true, opacity: 0.25 })
);
sun.add(glow);

const animated = [];

// ---------- Earth + Moon ----------
const earth = addOrbitingBody(solarSystem, {
  radius: 1.5, distance: 18, color: 0x2a7fff, orbitSpeed: 0.5, spinSpeed: 2,
});
animated.push(earth);

// The moon's orbit is a child of the Earth's orbit (not the Earth mesh),
// placed at the Earth's position, so the Earth's own spin doesn't drag the moon.
const earthSystem = new THREE.Object3D();
earthSystem.position.x = 18;
earth.orbit.add(earthSystem);
const moon = addOrbitingBody(earthSystem, {
  radius: 0.4, distance: 3, color: 0xcccccc, orbitSpeed: 2.5, spinSpeed: 0.5,
});
animated.push(moon);

// ---------- Mars + Phobos + Deimos ----------
const mars = addOrbitingBody(solarSystem, {
  radius: 1.1, distance: 28, color: 0xc1440e, orbitSpeed: 0.3, spinSpeed: 1.8, startAngle: 2,
});
animated.push(mars);

const marsSystem = new THREE.Object3D();
marsSystem.position.x = 28;
mars.orbit.add(marsSystem);
animated.push(addOrbitingBody(marsSystem, {
  radius: 0.25, distance: 2, color: 0x9a8b7a, orbitSpeed: 4, spinSpeed: 1,
})); // Phobos
animated.push(addOrbitingBody(marsSystem, {
  radius: 0.18, distance: 3, color: 0xb5a58f, orbitSpeed: 2, spinSpeed: 1, startAngle: 1.5,
})); // Deimos

// ---------- Saturn + rings + Titan ----------
const saturn = addOrbitingBody(solarSystem, {
  radius: 3, distance: 45, color: 0xe3c77a, orbitSpeed: 0.12, spinSpeed: 1.5, startAngle: 4,
});
animated.push(saturn);

const ring = new THREE.Mesh(
  new THREE.RingGeometry(4, 6.5, 64),
  new THREE.MeshStandardMaterial({ color: 0xcdb88a, side: THREE.DoubleSide, transparent: true, opacity: 0.8 })
);
ring.rotation.x = -Math.PI / 2 + 0.4; // tilted rings
saturn.body.add(ring);

const saturnSystem = new THREE.Object3D();
saturnSystem.position.x = 45;
saturn.orbit.add(saturnSystem);
animated.push(addOrbitingBody(saturnSystem, {
  radius: 0.6, distance: 8.5, color: 0xd9a441, orbitSpeed: 1.2, spinSpeed: 0.5,
})); // Titan

// ---------- Animation ----------
const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const dt = clock.getDelta();

  sun.rotation.y += 0.1 * dt;
  for (const item of animated) {
    item.orbit.rotation.y += item.orbitSpeed * dt; // revolution around the parent
    item.body.rotation.y += item.spinSpeed * dt;   // rotation on its own axis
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
