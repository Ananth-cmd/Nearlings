# 3D Buddy and Island

Everything 3D is built from code with **three.js** and **custom GLSL**, with no model files. The look is a soft-toy diorama: cel-shaded, outlined, slightly glossy.

## Scene graph

```
Scene
├─ Sky dome (BackSide sphere, gradient + stars shader, drawn at the far plane)
├─ Island group (bobs gently)
│  ├─ grass slab (displaced cylinder) + drips + faceted cliff + tip
│  ├─ props: quest board, trees, rocks, bushes, stepping stones
│  ├─ level-gated props: bench, tree, mushrooms, pond (water shader), hut, windmill
│  ├─ InstancedMesh grass tufts (wind sway in the vertex shader)
│  ├─ InstancedMesh flowers (3 per finished quest, golden-angle layout)
│  └─ lantern ring (one per person met, additive halo sprites at night)
├─ Buddy root
├─ Clouds (orbiting toon spheres)
├─ Rain (GL_POINTS, animated entirely on the GPU)
└─ Fireflies (additive points, Lissajous drift, night only)
```

## Shaders (`src/three/materials.ts`)

**Toon material**: one `ShaderMaterial` shared by almost everything.

- Three-band ramp, `smoothstep(-0.02, 0.02, N·L) * 0.7 + smoothstep(0.5, 0.54, N·L) * 0.3`, blends between a purple-tinted shadow colour and the base colour. Coloured shadows read warmer and friendlier than grey.
- Hemispheric fill `base * 0.06 * (n.y * 0.5 + 0.5)` so shadow sides never go flat.
- Hard specular blob `smoothstep(0.93, 0.95, R·V)` gives a vinyl-toy shine on the buddy.
- Fresnel rim `pow(1 - N·V, 3)`, stronger on the lit side.
- Night grade multiplies by a blue tint; emissive is added after, so lanterns and windows glow.
- Wind sway in the vertex shader, weighted by local height, so stems bend and bases stay planted.
- Supports `USE_INSTANCING` and `USE_INSTANCING_COLOR`, so the same shader drives instanced grass and flowers.
- Normals use `transpose(inverse(mat3(modelMatrix)))` (WebGL2) to stay correct under the buddy's non-uniform scale.

**Outline**: classic inverted hull. Back faces are pushed out along the normal and drawn in a dark ink colour.

**Sky**: gradient biased below the horizon (the camera looks down), a sun glow, a sun disc, and stars made by quantising the view direction into a 3D grid and drawing a soft dot at the centre of a few hashed cells.

**Rain**: `y = mod(y0 - t * speed, 12)` in the vertex shader; streaks are shaped in the fragment shader from `gl_PointCoord`. Zero CPU cost per frame.

All colours are authored in sRGB, converted to linear by `THREE.Color`, and converted back with `#include <colorspace_fragment>`.

## The Nearling (`src/three/buddy.ts`)

Built from spheres, a torus and a few groups:

| Part | Detail |
|---|---|
| Body | Squashed sphere with an outline hull, pivot at the feet so squash keeps ground contact |
| Face | Eyes with two specular dots, blush, torus-arc smile that opens when happy |
| Limbs | Arm nubs on pivots for waving; feet on the root so they plant during walks |
| Sprout | Grows with level: 2 leaves → 4 leaves → bud → flower → glowing flower with halo |

Procedural animation, no keyframes:

- **Walk cycle**: phase-driven bob, waddle roll, alternating feet, shortest-arc yaw turning.
- **Squash and stretch**: a damped spring whose rest target is a breathing sine; landing kicks its velocity.
- **Secondary motion**: the sprout is a spring driven by body acceleration, so it lags and wobbles.
- **States**: idle, walk, jump, celebrate (spin and triple hop), wave, think (head tilt), sleep (eyes shut at night after 25 s idle).
- **Wandering AI**: picks random free points inside the walk radius, avoiding prop obstacles, and sometimes waves at the camera.

## Camera and input

- Orbit camera with drag-to-spin inertia, pinch and wheel zoom, slow idle drift.
- Distance is computed from the field of view so the whole island fits the narrower screen side.
- `camera.setViewOffset` shifts the projection so the island stays centred in the area not covered by UI.
- When a sheet is open the camera blends to a close-up of the buddy (`setFocus`).
- Taps are ray-cast: a bounding sphere for the buddy (jump plus a line of dialogue), the ground mesh for "walk here" with an expanding ring marker.

## Performance

- Pixel ratio capped at 2, no shadow maps (a blob shadow instead), instancing for grass and flowers.
- Rendering pauses on non-island tabs and when the app is backgrounded.
- About 1.1 MB JS (315 KB gzipped) including three.js.
