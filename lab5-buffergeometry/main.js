import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// ---------- Setup ----------
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x15151f);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 4, 11);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 2, 0);
controls.enableDamping = true;

scene.add(new THREE.AmbientLight(0xffffff, 0.35));
const key = new THREE.DirectionalLight(0xffffff, 1.2);
key.position.set(5, 8, 6);
scene.add(key);
const rim = new THREE.PointLight(0x88aaff, 30, 30);
rim.position.set(-5, 4, -4);
scene.add(rim);
scene.add(new THREE.GridHelper(20, 20, 0x333344, 0x222230));

const $ = (id) => document.getElementById(id);

/*
 * VASE
 * The outline (profile) of the vase is a list of [radius, height] points.
 * Each profile point is copied around the Y axis "segments" times -> one ring of vertices.
 * Two neighbouring rings are joined by quads, and every quad is two triangles (indices).
 */
const vaseProfile = [
  [0.0, 0.0],  // bottom centre (used for the base cap)
  [1.0, 0.0],
  [1.3, 0.3],
  [1.6, 0.9],
  [1.7, 1.5],
  [1.5, 2.2],
  [1.0, 2.9],
  [0.7, 3.4],
  [0.75, 3.9],
  [1.0, 4.2],
  [1.1, 4.3],
];

function createVaseGeometry(segments) {
  const positions = [];
  const colors = [];
  const indices = [];
  const color = new THREE.Color();
  const rings = vaseProfile.length - 1; // profile[0] is the base centre

  // Vertex 0: centre of the base
  positions.push(0, 0, 0);
  colors.push(0.35, 0.15, 0.1);

  // One ring of vertices for every profile point (except the centre)
  for (let r = 1; r <= rings; r++) {
    const [radius, y] = vaseProfile[r];
    // colour gradient from bottom to top
    color.setHSL(0.05 + 0.08 * (y / 4.3), 0.75, 0.35 + 0.2 * (y / 4.3));
    for (let s = 0; s < segments; s++) {
      const angle = (s / segments) * Math.PI * 2;
      positions.push(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
      colors.push(color.r, color.g, color.b);
    }
  }

  // index of vertex on ring r (1..rings) at segment s
  const v = (r, s) => 1 + (r - 1) * segments + (s % segments);

  // Base: triangle fan from the centre to the first ring
  for (let s = 0; s < segments; s++) {
    indices.push(0, v(1, s), v(1, s + 1));
  }

  // Side walls: two triangles per quad between ring r and ring r+1
  for (let r = 1; r < rings; r++) {
    for (let s = 0; s < segments; s++) {
      const a = v(r, s);
      const b = v(r, s + 1);
      const c = v(r + 1, s + 1);
      const d = v(r + 1, s);
      indices.push(a, d, b); // counter-clockwise when seen from outside
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/*
 * CRYSTAL
 * A prism with "sides" faces, a pointed top and a pointed bottom.
 * Vertices: top tip, upper ring, lower ring, bottom tip.
 */
function createCrystalGeometry(sides) {
  const positions = [];
  const indices = [];
  const radius = 1.0;
  const yLow = 1.0, yHigh = 3.0;

  positions.push(0, 4.2, 0); // 0: top tip
  for (let i = 0; i < sides; i++) { // 1..sides: upper ring
    const a = (i / sides) * Math.PI * 2;
    positions.push(Math.cos(a) * radius, yHigh, Math.sin(a) * radius);
  }
  for (let i = 0; i < sides; i++) { // sides+1..2*sides: lower ring
    const a = (i / sides) * Math.PI * 2;
    positions.push(Math.cos(a) * radius, yLow, Math.sin(a) * radius);
  }
  positions.push(0, 0, 0); // last: bottom tip
  const bottom = 2 * sides + 1;

  const up = (i) => 1 + (i % sides);
  const low = (i) => 1 + sides + (i % sides);

  for (let i = 0; i < sides; i++) {
    indices.push(0, up(i + 1), up(i));                       // top pyramid
    indices.push(up(i), up(i + 1), low(i + 1));              // side quad, triangle 1
    indices.push(up(i), low(i + 1), low(i));                 // side quad, triangle 2
    indices.push(bottom, low(i), low(i + 1));                // bottom pyramid
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);

  // Crystals have sharp facets: convert to non-indexed so every face gets its own normal
  const geo = indexed.toNonIndexed();
  geo.computeVertexNormals();
  geo.userData.indexedVertexCount = positions.length / 3;
  geo.userData.triangleCount = indices.length / 3;
  return geo;
}

// ---------- Meshes ----------
const vaseMat = new THREE.MeshStandardMaterial({
  vertexColors: true, roughness: 0.6, metalness: 0.1, side: THREE.DoubleSide,
});
const crystalMat = new THREE.MeshPhysicalMaterial({
  color: 0x7fd4ff, roughness: 0.05, metalness: 0.1, transmission: 0.5, thickness: 1,
  flatShading: true, transparent: true, opacity: 0.9,
});
const pointsMat = new THREE.PointsMaterial({ color: 0xffff66, size: 0.08 });

const vase = new THREE.Mesh(undefined, vaseMat);
vase.position.x = -2.5;
scene.add(vase);
const vasePoints = new THREE.Points(undefined, pointsMat);
vase.add(vasePoints);

const crystal = new THREE.Mesh(undefined, crystalMat);
crystal.position.x = 2.5;
scene.add(crystal);
const crystalPoints = new THREE.Points(undefined, pointsMat);
crystal.add(crystalPoints);

function rebuild() {
  vase.geometry.dispose();
  crystal.geometry.dispose();
  const segments = +$('segments').value;
  const sides = +$('sides').value;

  vase.geometry = createVaseGeometry(segments);
  vasePoints.geometry = vase.geometry;
  crystal.geometry = createCrystalGeometry(sides);
  crystalPoints.geometry = crystal.geometry;

  vaseMat.wireframe = crystalMat.wireframe = $('wire').checked;
  vasePoints.visible = crystalPoints.visible = $('points').checked;

  $('stats').textContent =
    `Vase\n` +
    `  vertices : ${vase.geometry.attributes.position.count}\n` +
    `  triangles: ${vase.geometry.index.count / 3}\n` +
    `Crystal\n` +
    `  vertices : ${crystal.geometry.userData.indexedVertexCount}\n` +
    `  triangles: ${crystal.geometry.userData.triangleCount}`;
}

['segments', 'sides', 'wire', 'points'].forEach((id) => $(id).addEventListener('input', rebuild));
rebuild();

// ---------- Loop ----------
const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const dt = clock.getDelta();
  if ($('spin').checked) {
    vase.rotation.y += 0.4 * dt;
    crystal.rotation.y -= 0.6 * dt;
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
