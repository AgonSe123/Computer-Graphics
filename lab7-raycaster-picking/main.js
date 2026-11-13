import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import GUI from 'three/addons/libs/lil-gui.module.min.js';

// ================= MINIMUM =================

// 1. Base template: scene, camera, renderer, OrbitControls
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x16161f);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 200);
camera.position.set(8, 9, 12);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(window.devicePixelRatio);
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;

scene.add(new THREE.AmbientLight(0xffffff, 0.4));
const light = new THREE.DirectionalLight(0xffffff, 1.2);
light.position.set(5, 10, 6);
scene.add(light);

// Floor (GridHelper)
scene.add(new THREE.GridHelper(20, 20, 0x5555aa, 0x2a2a40));

// Pickable objects on top of the floor, stored in the "pickables" array
const pickables = [];

function addPickable(geometry, color, x, z) {
  const mesh = new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({ color, roughness: 0.5, emissive: 0x000000 })
  );
  geometry.computeBoundingBox();
  const halfHeight = -geometry.boundingBox.min.y; // so the object sits on the floor
  mesh.position.set(x, halfHeight, z);
  mesh.userData.startPosition = mesh.position.clone();
  mesh.userData.halfHeight = halfHeight;
  scene.add(mesh);
  pickables.push(mesh);
  return mesh;
}

addPickable(new THREE.BoxGeometry(1.5, 1.5, 1.5), 0xe74c3c, -4, -2);
addPickable(new THREE.SphereGeometry(0.9, 32, 16), 0x3498db, 0, -3);
addPickable(new THREE.ConeGeometry(0.9, 2, 32), 0x2ecc71, 4, -1);
addPickable(new THREE.CylinderGeometry(0.7, 0.7, 1.8, 32), 0xf1c40f, -2, 3);
addPickable(new THREE.TorusKnotGeometry(0.6, 0.2, 100, 16), 0x9b59b6, 3, 3);

// 2. Pointer position in NDC (Normalized Device Coordinates, -1..1)
//    x_ndc =  ((clientX - rect.left) / rect.width)  * 2 - 1
//    y_ndc = -((clientY - rect.top)  / rect.height) * 2 + 1
const pointer = new THREE.Vector2();

function updatePointer(event) {
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  return pointer;
}

// 3. Raycaster + pointerdown listener
const raycaster = new THREE.Raycaster();
const out = document.getElementById('out');

function pick(event) {
  updatePointer(event);
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(pickables, false);
  return hits.length > 0 ? hits[0] : null;
}

// ================= STANDARD =================

const settings = {
  selectColor: '#ff6600',
  hoverHighlight: true,
  hoverColor: '#333333',
  dragEnabled: true,
  resetPositions() {
    pickables.forEach((m) => m.position.copy(m.userData.startPosition));
  },
};

// 1. Highlight the selected object with its emissive colour (track "selected")
let selected = null;
let hovered = null;

function refreshHighlights() {
  for (const m of pickables) {
    if (m === selected) m.material.emissive.set(settings.selectColor);
    else if (m === hovered && settings.hoverHighlight) m.material.emissive.set(settings.hoverColor);
    else m.material.emissive.set(0x000000);
  }
}

function select(mesh) {
  selected = mesh; // the previous object loses its highlight in refreshHighlights()
  refreshHighlights();
}

// 2. Dragging over the floor with a THREE.Plane (y = 0) and ray.intersectPlane
const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const hitPoint = new THREE.Vector3();
const dragOffset = new THREE.Vector3();
let dragging = false;

renderer.domElement.addEventListener('pointerdown', (event) => {
  const hit = pick(event);
  const fmtNdc = `pointer NDC: (${pointer.x.toFixed(3)}, ${pointer.y.toFixed(3)})`;

  if (!hit) {
    select(null);
    out.textContent = `${fmtNdc}\nhit: nothing`;
    return;
  }

  select(hit.object);
  out.textContent =
    `${fmtNdc}\nhit: ${hit.object.geometry.type}\n` +
    `distance: ${hit.distance.toFixed(2)}\n` +
    `point: (${hit.point.x.toFixed(2)}, ${hit.point.y.toFixed(2)}, ${hit.point.z.toFixed(2)})`;

  if (!settings.dragEnabled) return;

  // Remember where on the floor we grabbed the object so it doesn't jump
  if (raycaster.ray.intersectPlane(floorPlane, hitPoint)) {
    dragOffset.copy(selected.position).sub(hitPoint);
  } else {
    dragOffset.set(0, 0, 0);
  }

  // 3. Conflict with OrbitControls: disable them while dragging
  dragging = true;
  controls.enabled = false;
  renderer.domElement.setPointerCapture(event.pointerId);
});

renderer.domElement.addEventListener('pointermove', (event) => {
  updatePointer(event);
  raycaster.setFromCamera(pointer, camera);

  if (dragging && selected) {
    if (raycaster.ray.intersectPlane(floorPlane, hitPoint)) {
      selected.position.x = hitPoint.x + dragOffset.x;
      selected.position.z = hitPoint.z + dragOffset.z;
    }
    return;
  }

  // Hover highlight
  const hits = raycaster.intersectObjects(pickables, false);
  const newHover = hits.length > 0 ? hits[0].object : null;
  if (newHover !== hovered) {
    hovered = newHover;
    renderer.domElement.style.cursor = hovered ? 'pointer' : 'default';
    refreshHighlights();
  }
});

function endDrag(event) {
  if (!dragging) return;
  dragging = false;
  controls.enabled = true; // restore the orbit controls
  if (renderer.domElement.hasPointerCapture(event.pointerId)) {
    renderer.domElement.releasePointerCapture(event.pointerId);
  }
}
renderer.domElement.addEventListener('pointerup', endDrag);
renderer.domElement.addEventListener('pointercancel', endDrag);

// 4. lil-gui panel
const gui = new GUI({ title: 'Lab 7 controls' });
gui.add(settings, 'hoverHighlight').name('Hover highlight').onChange(refreshHighlights);
gui.addColor(settings, 'hoverColor').name('Hover colour').onChange(refreshHighlights);
gui.addColor(settings, 'selectColor').name('Selection colour').onChange(refreshHighlights);
gui.add(settings, 'dragEnabled').name('Allow dragging');
gui.add(settings, 'resetPositions').name('Reset positions');

// ================= LOOP =================
function animate() {
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
}
animate();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
