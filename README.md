# Computer Graphics Labs (Three.js)

Each lab is in its own folder and runs in the browser. Three.js is loaded from a CDN, so you only need a local web server (ES modules don't work from `file://`):

```bash
npx serve .        # or: python -m http.server
```

Then open e.g. `http://localhost:3000/lab1-rotating-cube/`.

| Lab | Folder | Contents |
|-----|--------|----------|
| 1 | `lab1-rotating-cube` | A 3D cube rotating in the scene |
| 2 | `lab2-vector-laboratory` | Minimum (vector operations), Standard (editable vectors, angle, projection), Challenge (seeker using normalized direction + dot-product field of view), Ray-Plane intersection (click to cast a ray) |
| 3 | `lab3-solar-system` | Sun → Earth → Moon hierarchy, Mars with Phobos and Deimos, Saturn with rings and Titan |
| 4 | `lab4-robotic-hand` | Robotic arm and hand with jointed fingers, thumb on the left side of the palm, gestures |
| 5 | `lab5-buffergeometry` | Vase and crystal built by hand from vertices and indices |
| 7 | `lab7-raycaster-picking` | Picking with Raycaster (NDC pointer, intersectObjects), emissive selection highlight, dragging on a THREE.Plane, OrbitControls conflict fix, lil-gui panel |
| 8 | `lab8-depth-visualizer` | MeshDepthMaterial depth view, provoking and fixing z-fighting, live near/far sliders, logarithmicDepthBuffer (see `NOTES.md`) |
| 9 | `lab9-lights-shadows` | Studio scene (plane, sphere, cube, torus) with Ambient/Directional/Point lights and a lil-gui panel, shadow maps with adjustable `shadow.bias`, flat vs Lambert (Gouraud) vs Phong (Blinn-Phong) shading, SpotLight with adjustable cone and CameraHelper |
| 10 | `lab10-color-hdr-hsv` | Two overlapping PointLights (light addition) with a pixel probe, ColorManagement on/off, split screen SRGBColorSpace vs LinearSRGBColorSpace, HDR tone mapping (None / Reinhard / ACESFilmic) with exposure, hand-written HSV to RGB picker (see `NOTES.md`) |
