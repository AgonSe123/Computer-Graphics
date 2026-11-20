# Lab 8 - Notes and observations

## Minimum - depth view
`scene.overrideMaterial = new THREE.MeshDepthMaterial()` draws every object in grey levels by depth: near = white, far = black.

The perspective depth buffer stores

    z_ndc = (f + n)/(f - n) - 2fn / ((f - n) d)        depth = (z_ndc + 1) / 2

which is a function of **1/d**, not of d. Its derivative is

    d(depth)/dd = f n / ((f - n) d^2)

so the depth value changes very fast close to the camera and very slowly far away. That's why the colour goes from white to grey within the first few units, while the far objects (cone at z = -20, torus knot at z = -10) are all almost the same dark shade. Most of the precision is spent near the camera.

## Standard - z-fighting
The two planes are 0.001 apart. With a 24-bit depth buffer, the smallest distance difference that can still be told apart at distance d is approximately

    delta_d ≈ d^2 (f - n) / (f n 2^24)  ≈  d^2 / (n 2^24)   (f >> n)

| near | far | delta_d at d ≈ 15 | result |
|------|-----|-------------------|--------|
| 0.01 | 10000 | ≈ 1.4e-3 (> 0.001 gap) | **flickering stripes (z-fighting)** when orbiting |
| 0.5 | 100 | ≈ 2.7e-5 (< 0.001 gap) | **no z-fighting** |

**Values that solved the problem: near = 0.5, far = 100.**
Raising `near` helps the most, because delta_d depends on 1/near. Lowering `far` helps only a little once far >> near.

## Challenge
- The GUI has live sliders for `near` and `far`, and the info box shows the depth resolution at the planes' distance.
- `logarithmicDepthBuffer: true` (it can only be set when the `WebGLRenderer` is created, so the lab re-creates the renderer) writes depth as `log(d)` instead of `1/d`. This spreads precision evenly (relative precision is roughly constant over the whole range), so even with near = 0.01 and far = 10000 the two planes no longer fight. The downsides: it's slightly more expensive (depth is written per fragment, which disables early-z optimisations), and it doesn't fix planes that are truly coplanar (gap = 0).
