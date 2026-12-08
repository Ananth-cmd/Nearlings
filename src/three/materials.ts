/**
 * Custom GLSL materials: cel/toon lighting with rim light, inverted-hull
 * outlines, gradient sky with stars, rain streaks and fireflies.
 * Uniform objects in `shared` are referenced by every material so one write
 * per frame updates the whole scene.
 */
import * as THREE from 'three';

export const shared = {
  uTime: { value: 0 },
  uNight: { value: 0 },
  uLightDir: { value: new THREE.Vector3(0.45, 0.85, 0.35).normalize() },
  uWind: { value: 1 },
};

const toonVert = /* glsl */ `
uniform float uTime;
uniform float uWind;
uniform float uSway;
varying vec3 vNormal;
varying vec3 vViewDir;
varying vec3 vWorld;
#ifdef USE_INSTANCING_COLOR
varying vec3 vInstColor;
#endif

void main() {
  vec4 p = vec4(position, 1.0);
  vec3 n = normal;
#ifdef USE_INSTANCING
  p = instanceMatrix * p;
  n = mat3(instanceMatrix) * n;
#endif
#ifdef USE_INSTANCING_COLOR
  vInstColor = instanceColor;
#endif
  vec4 world = modelMatrix * p;
  // Wind sway, weighted by local height so bases stay planted.
  float h = max(position.y, 0.0);
  world.x += uSway * uWind * h * 0.08 * sin(uTime * 1.6 + world.z * 1.7 + world.x * 0.9);
  world.z += uSway * uWind * h * 0.05 * cos(uTime * 1.3 + world.x * 1.1);
  vWorld = world.xyz;
  vNormal = normalize(transpose(inverse(mat3(modelMatrix))) * n);
  vViewDir = normalize(cameraPosition - world.xyz);
  gl_Position = projectionMatrix * viewMatrix * world;
}`;

const toonFrag = /* glsl */ `
uniform vec3 uColor;
uniform vec3 uShadeTint;
uniform vec3 uLightDir;
uniform vec3 uRimColor;
uniform float uRim;
uniform float uGloss;
uniform float uNight;
uniform vec3 uEmissive;
uniform float uGlowAtNight;
uniform float uOpacity;
varying vec3 vNormal;
varying vec3 vViewDir;
varying vec3 vWorld;
#ifdef USE_INSTANCING_COLOR
varying vec3 vInstColor;
#endif

void main() {
  vec3 base = uColor;
#ifdef USE_INSTANCING_COLOR
  base *= vInstColor;
#endif
  vec3 n = normalize(vNormal);
  if (!gl_FrontFacing) n = -n;
  vec3 l = normalize(uLightDir);
  vec3 v = normalize(vViewDir);
  float ndl = dot(n, l);

  // Three-band ramp with soft 0.04 transitions: shadow / mid / lit.
  float band = smoothstep(-0.02, 0.02, ndl) * 0.7 + smoothstep(0.5, 0.54, ndl) * 0.3;
  vec3 shadow = base * uShadeTint;
  vec3 col = mix(shadow, base, band);

  // Hemispheric fill so shadow sides are never flat.
  col += base * 0.06 * (n.y * 0.5 + 0.5);

  // Hard specular blob for a glossy toy look.
  float spec = dot(reflect(-l, n), v);
  col += uGloss * smoothstep(0.93, 0.95, spec) * vec3(1.0);

  // Fresnel rim, stronger on the lit side.
  float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0) * uRim;
  col += uRimColor * rim * (0.45 + 0.55 * smoothstep(-0.2, 0.3, ndl));

  // Night grade: darker and bluer, emissive unaffected.
  vec3 nightCol = col * vec3(0.32, 0.36, 0.62);
  col = mix(col, nightCol, uNight);
  col += uEmissive * (1.0 + uGlowAtNight * uNight);

  gl_FragColor = vec4(col, uOpacity);
  #include <colorspace_fragment>
}`;

export interface ToonOptions {
  color: THREE.ColorRepresentation;
  shade?: THREE.ColorRepresentation;
  rim?: number;
  rimColor?: THREE.ColorRepresentation;
  gloss?: number;
  sway?: number;
  emissive?: THREE.ColorRepresentation;
  glowAtNight?: number;
  opacity?: number;
}

export function toon(o: ToonOptions): THREE.ShaderMaterial {
  const m = new THREE.ShaderMaterial({
    uniforms: {
      uTime: shared.uTime,
      uNight: shared.uNight,
      uLightDir: shared.uLightDir,
      uWind: shared.uWind,
      uColor: { value: new THREE.Color(o.color) },
      uShadeTint: { value: new THREE.Color(o.shade ?? '#8f7fc4') },
      uRim: { value: o.rim ?? 0.35 },
      uRimColor: { value: new THREE.Color(o.rimColor ?? '#ffffff') },
      uGloss: { value: o.gloss ?? 0 },
      uSway: { value: o.sway ?? 0 },
      uEmissive: { value: new THREE.Color(o.emissive ?? '#000000') },
      uGlowAtNight: { value: o.glowAtNight ?? 0 },
      uOpacity: { value: o.opacity ?? 1 },
    },
    vertexShader: toonVert,
    fragmentShader: toonFrag,
    transparent: (o.opacity ?? 1) < 1,
  });
  return m;
}

export function setToonColor(m: THREE.ShaderMaterial, c: THREE.ColorRepresentation) {
  (m.uniforms.uColor.value as THREE.Color).set(c);
}

/** Inverted-hull outline: back faces pushed along the normal. */
export function outline(color = '#2a2140', thickness = 0.02): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uThickness: { value: thickness }, uNight: shared.uNight },
    vertexShader: /* glsl */ `
      uniform float uThickness;
      void main() {
        vec3 p = position + normal * uThickness;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uNight;
      void main() {
        gl_FragColor = vec4(mix(uColor, uColor * 0.6, uNight), 1.0);
        #include <colorspace_fragment>
      }`,
    side: THREE.BackSide,
  });
}

/** Gradient sky dome with sun disc, horizon glow and hashed stars. */
export function skyMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTop: { value: new THREE.Color('#6fc3ff') },
      uBottom: { value: new THREE.Color('#dff4ff') },
      uGlow: { value: new THREE.Color('#ffd6a5') },
      uSunDir: { value: new THREE.Vector3(0.4, 0.5, -0.6).normalize() },
      uNight: shared.uNight,
      uTime: shared.uTime,
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = p.xyww;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uTop;
      uniform vec3 uBottom;
      uniform vec3 uGlow;
      uniform vec3 uSunDir;
      uniform float uNight;
      uniform float uTime;
      varying vec3 vDir;
      float hash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 45.164))) * 43758.5453); }
      void main() {
        vec3 d = normalize(vDir);
        // Range biased downward: the camera looks down at the island, so most of
        // the visible dome is below the horizon.
        float t = smoothstep(-0.95, 0.35, d.y);
        vec3 col = mix(uBottom, uTop, t);
        float sd = max(dot(d, normalize(uSunDir)), 0.0);
        col += uGlow * pow(sd, 6.0) * 0.35;
        col = mix(col, vec3(1.0, 0.98, 0.9), smoothstep(0.9975, 0.999, sd) * (1.0 - uNight * 0.2));
        // Stars: quantise the view direction into a 3D grid; a few cells hold a
        // star, drawn as a soft dot around the cell centre so it stays point-like.
        vec3 g = d * 140.0;
        vec3 cell = floor(g);
        float h = hash(cell);
        float dotDist = length(fract(g) - 0.5);
        // The island floats in open sky, so stars fill the dome except the very bottom.
        float star = step(0.94, h) * smoothstep(0.3, 0.06, dotDist) * smoothstep(-0.95, -0.6, d.y);
        star *= 0.6 + 0.4 * sin(uTime * (1.0 + h * 3.0) + h * 40.0);
        col += vec3(star) * uNight;
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
    side: THREE.BackSide,
    depthWrite: false,
  });
}

/** Rain: GL_POINTS stretched into streaks, animated entirely in the vertex shader. */
export function rainMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: shared.uTime, uOpacity: { value: 0 } },
    vertexShader: /* glsl */ `
      uniform float uTime;
      attribute float aSpeed;
      varying float vA;
      void main() {
        vec3 p = position;
        p.y = mod(p.y - uTime * aSpeed, 12.0) - 4.0;
        vA = aSpeed / 9.0;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = 70.0 / -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      varying float vA;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float streak = smoothstep(0.08, 0.0, abs(c.x)) * smoothstep(0.5, 0.1, abs(c.y));
        gl_FragColor = vec4(0.75, 0.85, 1.0, streak * uOpacity * vA);
      }`,
    transparent: true,
    depthWrite: false,
  });
}

/** Fireflies: soft additive points that drift on Lissajous paths, visible at night. */
export function fireflyMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: shared.uTime, uNight: shared.uNight, uPixelRatio: { value: 1 } },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uPixelRatio;
      attribute float aSeed;
      varying float vBlink;
      void main() {
        vec3 p = position;
        p.x += sin(uTime * 0.6 + aSeed * 6.0) * 0.35;
        p.y += sin(uTime * 0.9 + aSeed * 11.0) * 0.25;
        p.z += cos(uTime * 0.5 + aSeed * 9.0) * 0.35;
        vBlink = 0.5 + 0.5 * sin(uTime * 2.5 + aSeed * 20.0);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = 22.0 * uPixelRatio / -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uNight;
      varying float vBlink;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d);
        gl_FragColor = vec4(vec3(1.0, 0.9, 0.45) * a, a * vBlink * uNight);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

let haloTexture: THREE.Texture | null = null;

/** Radial gradient texture for glow sprites, generated once on a 2D canvas. */
export function haloTex(): THREE.Texture {
  if (haloTexture) return haloTexture;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.45)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  haloTexture = new THREE.CanvasTexture(c);
  haloTexture.colorSpace = THREE.SRGBColorSpace;
  return haloTexture;
}

/** Soft circular contact shadow drawn as a transparent quad. */
export function blobShadowMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uOpacity: { value: 0.28 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        float d = length(vUv - 0.5) * 2.0;
        gl_FragColor = vec4(0.16, 0.12, 0.3, smoothstep(1.0, 0.2, d) * uOpacity);
      }`,
    transparent: true,
    depthWrite: false,
  });
}
