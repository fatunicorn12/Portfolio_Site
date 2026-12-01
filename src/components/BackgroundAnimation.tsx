import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

/**
 * Full-screen 3D background: glowing wireframe polyhedra drifting through a
 * field of soft, twinkling particles, with bloom for the terminal-glow look.
 *
 * - Bold at the top of the page, then dims as you scroll so content stays readable.
 * - Camera follows the cursor slightly (parallax) and descends as you scroll.
 * - Honors prefers-reduced-motion (static scene) and scales down on small screens.
 */

// Terminal green palette (matches the site's UI)
const PALETTE = [
  0x22c55e, // green-500 (primary)
  0x10b981, // emerald
  0x06ffa5, // mint
  0x14b8a6, // teal
  0x4ade80, // green-400
];

const BG_COLOR = 0x050806;

const GRAIN_TEXTURE =
  "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='180' height='180'>" +
  "<filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/>" +
  "<feColorMatrix type='saturate' values='0'/></filter>" +
  "<rect width='100%' height='100%' filter='url(%23n)'/></svg>\")";

// How much the scene dims once you scroll past the hero (0 = no dimming, 1 = black)
const SCROLL_DIM = 0.6;
// World units the camera travels downward over the full page scroll
const CAMERA_TRAVEL = 48;

// Small seeded PRNG so the composition is the same on every visit
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const smoothstep = (edge0: number, edge1: number, x: number) => {
  const t = Math.min(Math.max((x - edge0) / (edge1 - edge0), 0), 1);
  return t * t * (3 - 2 * t);
};

// Unique vertex positions of a geometry (for the glowing corner "nodes")
function uniqueVertices(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const pos = geometry.attributes.position;
  const seen = new Set<string>();
  const out: number[] = [];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const key = `${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`;
    if (!seen.has(key)) {
      seen.add(key);
      out.push(x, y, z);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
  return g;
}

// Soft round sprite used for shape corner nodes
function createGlowTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,255,255,0.8)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const particleVertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uSize;
  attribute float aScale;
  attribute float aPhase;
  attribute vec3 aColor;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec3 p = position;
    // Gentle, per-particle floating drift
    p.x += sin(uTime * 0.11 + aPhase * 1.7) * 0.6;
    p.y += sin(uTime * 0.17 + aPhase) * 0.9;
    p.z += cos(uTime * 0.13 + aPhase * 2.3) * 0.5;

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;

    float dist = max(-mv.z, 0.001);
    gl_PointSize = min(uSize * aScale * uPixelRatio * (30.0 / dist), 96.0 * uPixelRatio);

    // Twinkle + distance fade (manual fog)
    float twinkle = 0.55 + 0.45 * sin(uTime * (0.6 + fract(aPhase) * 1.6) + aPhase * 6.0);
    float depthFade = smoothstep(120.0, 25.0, dist) * smoothstep(1.0, 6.0, dist);
    vAlpha = twinkle * depthFade;
    vColor = aColor;
  }
`;

const particleFragmentShader = /* glsl */ `
  uniform float uIntensity;
  uniform float uOpacity;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float d = length(gl_PointCoord - 0.5);
    // Bright core + soft halo
    float core = smoothstep(0.5, 0.0, d);
    float alpha = pow(core, 1.6) * vAlpha * uOpacity * uIntensity;
    if (alpha < 0.003) discard;
    gl_FragColor = vec4(vColor, alpha);
    #include <colorspace_fragment>
  }
`;

interface Shape {
  group: THREE.Group;
  base: THREE.Vector3;
  spin: THREE.Vector3;
  bobAmp: number;
  bobSpeed: number;
  phase: number;
  hero?: { xFrac: number; baseScale: number };
}

export const BackgroundAnimation: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const glowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isSmall = window.innerWidth < 768;
    const rand = mulberry32(20251201);

    // ---------- Renderer ----------
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      // No WebGL: the CSS gradient fallback on the container still looks fine.
      return;
    }
    const pixelRatio = Math.min(window.devicePixelRatio, isSmall ? 1.5 : 2);
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.domElement.style.display = 'block';
    container.prepend(renderer.domElement);

    // ---------- Scene & camera ----------
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(BG_COLOR);
    scene.fog = new THREE.FogExp2(BG_COLOR, 0.018);

    const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 400);
    camera.position.set(0, 0, 30);

    scene.add(new THREE.AmbientLight(0x1a2e22, 1.2));
    const keyLight = new THREE.PointLight(0x22c55e, 400, 120);
    keyLight.position.set(18, 14, 20);
    scene.add(keyLight);
    const fillLight = new THREE.PointLight(0x06ffa5, 250, 120);
    fillLight.position.set(-20, -12, 15);
    scene.add(fillLight);

    // ---------- Shared geometry & materials ----------
    const geometries = {
      ico: new THREE.IcosahedronGeometry(1.5, 0),
      geo: new THREE.IcosahedronGeometry(1.5, 1),
      oct: new THREE.OctahedronGeometry(1.6),
      tet: new THREE.TetrahedronGeometry(1.7),
      dod: new THREE.DodecahedronGeometry(1.4),
      box: new THREE.BoxGeometry(2, 2, 2),
      torus: new THREE.TorusGeometry(1.25, 0.4, 6, 16),
    };
    type GeoKey = keyof typeof geometries;
    const edgeGeos = {} as Record<GeoKey, THREE.EdgesGeometry>;
    const nodeGeos = {} as Partial<Record<GeoKey, THREE.BufferGeometry>>;
    (Object.keys(geometries) as GeoKey[]).forEach((k) => {
      edgeGeos[k] = new THREE.EdgesGeometry(geometries[k]);
      if (k !== 'torus') nodeGeos[k] = uniqueVertices(geometries[k]);
    });

    const glowTexture = createGlowTexture();

    // One material set per palette color; opacities are driven by scroll intensity
    const EDGE_OPACITY = 0.85;
    const CORE_OPACITY = 0.14;
    const NODE_OPACITY = 0.95;
    const materialSets = PALETTE.map((c) => ({
      edge: new THREE.LineBasicMaterial({ color: c, transparent: true, opacity: EDGE_OPACITY }),
      core: new THREE.MeshPhongMaterial({
        color: new THREE.Color(c).multiplyScalar(0.35),
        emissive: c,
        emissiveIntensity: 0.06,
        flatShading: true,
        transparent: true,
        opacity: CORE_OPACITY,
        depthWrite: false,
        shininess: 80,
      }),
      node: new THREE.PointsMaterial({
        color: c,
        map: glowTexture,
        size: 0.42,
        sizeAttenuation: true,
        transparent: true,
        opacity: NODE_OPACITY,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    }));

    const buildShape = (key: GeoKey, colorIndex: number): THREE.Group => {
      const mats = materialSets[colorIndex];
      const group = new THREE.Group();
      group.add(new THREE.Mesh(geometries[key], mats.core));
      group.add(new THREE.LineSegments(edgeGeos[key], mats.edge));
      const nodes = nodeGeos[key];
      if (nodes) group.add(new THREE.Points(nodes, mats.node));
      return group;
    };

    const shapes: Shape[] = [];
    const addShape = (key: GeoKey, colorIndex: number, base: THREE.Vector3, scale: number, hero?: Shape['hero']) => {
      const group = buildShape(key, colorIndex);
      group.position.copy(base);
      group.scale.setScalar(scale);
      group.rotation.set(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI);
      scene.add(group);
      shapes.push({
        group,
        base: base.clone(),
        spin: new THREE.Vector3((rand() - 0.5) * 0.25, (rand() - 0.5) * 0.3, (rand() - 0.5) * 0.15),
        bobAmp: 0.4 + rand() * 0.8,
        bobSpeed: 0.15 + rand() * 0.25,
        phase: rand() * Math.PI * 2,
        hero,
      });
    };

    // Hero shapes: larger, closer, framing the welcome terminal. X is set from viewport width on resize.
    addShape('geo', 0, new THREE.Vector3(0, 5, 2), 2.2, { xFrac: -0.7, baseScale: 2.2 });
    addShape('dod', 3, new THREE.Vector3(0, -6, -3), 2.3, { xFrac: 0.7, baseScale: 2.3 });
    addShape('oct', 4, new THREE.Vector3(0, 12, 8), 1.0, { xFrac: 0.48, baseScale: 1.0 });
    addShape('tet', 3, new THREE.Vector3(0, -12, 7), 0.9, { xFrac: -0.45, baseScale: 0.9 });

    // Ambient field: stratified down the page so new shapes appear as you scroll
    const fieldKeys: GeoKey[] = ['ico', 'oct', 'tet', 'dod', 'box', 'torus', 'geo'];
    const fieldCount = isSmall ? 10 : 18;
    const topY = 18;
    const bottomY = -CAMERA_TRAVEL - 22;
    // Keep field shapes from overlapping the hero shapes on screen (compared in view space at page top)
    const tanHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const startAspect = window.innerWidth / window.innerHeight;
    const toView = (x: number, y: number, z: number) => {
      const d = camera.position.z - z;
      return { x: x / (d * tanHalf), y: y / (d * tanHalf) };
    };
    const heroViews = shapes
      .filter((s) => s.hero)
      .map((s) => ({ x: s.hero!.xFrac * startAspect, y: toView(0, s.base.y, s.base.z).y }));
    for (let i = 0; i < fieldCount; i++) {
      const band = (topY - bottomY) / fieldCount;
      const y = topY - band * (i + rand());
      const side = i % 2 === 0 ? -1 : 1;
      let x = 0;
      let z = 0;
      for (let attempt = 0; attempt < 8; attempt++) {
        z = -45 + rand() * 40;
        x = side * (10 + rand() * 38);
        const v = toView(x, y, z);
        if (heroViews.every((h) => Math.hypot(h.x - v.x, h.y - v.y) > 0.45)) break;
      }
      addShape(fieldKeys[i % fieldKeys.length], Math.floor(rand() * PALETTE.length), new THREE.Vector3(x, y, z), 0.6 + rand() * 0.9);
    }

    // ---------- Particles ----------
    const particleUniforms = {
      uTime: { value: 0 },
      uPixelRatio: { value: pixelRatio },
      uSize: { value: 3.2 },
      uIntensity: { value: 1 },
      uOpacity: { value: 1 },
    };
    // Bokeh layer shares time/intensity/pixel-ratio uniforms but is much fainter
    const bokehUniforms = {
      ...particleUniforms,
      uOpacity: { value: 0.18 },
    };

    const makeParticleLayer = (
      count: number,
      spread: { x: number; yTop: number; yBottom: number; zMin: number; zMax: number },
      scale: [number, number],
      uniforms: typeof particleUniforms,
    ) => {
      const positions = new Float32Array(count * 3);
      const colors = new Float32Array(count * 3);
      const scales = new Float32Array(count);
      const phases = new Float32Array(count);
      const c = new THREE.Color();
      for (let i = 0; i < count; i++) {
        positions[i * 3] = (rand() - 0.5) * 2 * spread.x;
        positions[i * 3 + 1] = spread.yBottom + rand() * (spread.yTop - spread.yBottom);
        positions[i * 3 + 2] = spread.zMin + rand() * (spread.zMax - spread.zMin);
        // Mostly primary green, occasional mint highlights
        const r = rand();
        c.setHex(r < 0.55 ? PALETTE[0] : r < 0.75 ? PALETTE[1] : r < 0.9 ? PALETTE[3] : PALETTE[2]);
        colors[i * 3] = c.r;
        colors[i * 3 + 1] = c.g;
        colors[i * 3 + 2] = c.b;
        // Bias toward small particles, with a few bright ones
        scales[i] = scale[0] + Math.pow(rand(), 3) * (scale[1] - scale[0]);
        phases[i] = rand() * 100;
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
      geometry.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
      geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
      const material = new THREE.ShaderMaterial({
        uniforms,
        vertexShader: particleVertexShader,
        fragmentShader: particleFragmentShader,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const points = new THREE.Points(geometry, material);
      points.frustumCulled = false;
      scene.add(points);
      return points;
    };

    const dust = makeParticleLayer(
      isSmall ? 800 : 1800,
      { x: 90, yTop: 50, yBottom: -CAMERA_TRAVEL - 50, zMin: -90, zMax: 22 },
      [0.8, 3.6],
      particleUniforms,
    );
    // Large, faint, out-of-focus "bokeh" close to the camera for depth
    const bokeh = makeParticleLayer(
      isSmall ? 14 : 28,
      { x: 30, yTop: 20, yBottom: -CAMERA_TRAVEL - 20, zMin: 8, zMax: 22 },
      [8, 18],
      bokehUniforms,
    );

    // ---------- Post-processing ----------
    // MSAA keeps the thin wireframe lines smooth on non-retina screens (retina is sharp enough without it)
    const composerTarget = new THREE.WebGLRenderTarget(1, 1, {
      type: THREE.HalfFloatType,
      samples: pixelRatio < 1.5 ? 4 : 0,
    });
    const composer = new EffectComposer(renderer, composerTarget);
    composer.setPixelRatio(pixelRatio);
    composer.setSize(window.innerWidth, window.innerHeight);
    composer.addPass(new RenderPass(scene, camera));
    const bloom = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth / 2, window.innerHeight / 2),
      1.0, // strength (driven by scroll below)
      0.55, // radius
      0.08, // threshold
    );
    composer.addPass(bloom);
    composer.addPass(new OutputPass());

    // ---------- Layout ----------
    const layoutHeroShapes = () => {
      const aspect = window.innerWidth / window.innerHeight;
      const tanHalfFov = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      // Shrink hero shapes on narrow/portrait screens so they don't crowd the content
      const scaleFactor = THREE.MathUtils.clamp(aspect / 1.6, 0.5, 1);
      shapes.forEach((s) => {
        if (!s.hero) return;
        const distance = camera.position.z - s.base.z;
        const halfWidth = distance * tanHalfFov * aspect;
        s.base.x = halfWidth * s.hero.xFrac;
        s.group.scale.setScalar(s.hero.baseScale * scaleFactor);
      });
    };
    layoutHeroShapes();

    // ---------- Input ----------
    const pointer = { x: 0, y: 0 };
    const pointerSmoothed = { x: 0, y: 0 };
    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener('pointermove', handlePointerMove, { passive: true });

    let scrollTarget = window.scrollY;
    let scrollSmoothed = scrollTarget;
    let needsRender = true;
    const handleScroll = () => {
      scrollTarget = window.scrollY;
      needsRender = true;
    };
    window.addEventListener('scroll', handleScroll, { passive: true });

    const handleResize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      composer.setSize(w, h);
      bloom.resolution.set(w / 2, h / 2);
      layoutHeroShapes();
      needsRender = true;
    };
    window.addEventListener('resize', handleResize);

    // ---------- Adaptive quality ----------
    // If the device can't keep up, step down: first lower resolution, then drop bloom.
    let qualityLevel = 0;
    let useBloom = true;
    const startTime = performance.now();
    let perfFrames = 0;
    let perfWindowStart = 0;
    let lastFrameTime = startTime;
    const samplePerformance = () => {
      const now = performance.now();
      const frameGap = now - lastFrameTime;
      lastFrameTime = now;
      if (reducedMotion || qualityLevel >= 2 || now - startTime < 1000) return;
      // Ignore long gaps (tab switched, window hidden) so they don't count as slowness
      if (frameGap > 1000 || document.hidden) {
        perfFrames = 0;
        perfWindowStart = 0;
        return;
      }
      if (!perfWindowStart) perfWindowStart = now;
      perfFrames++;
      const windowMs = now - perfWindowStart;
      if (windowMs < 1500) return;
      const fps = (perfFrames * 1000) / windowMs;
      perfFrames = 0;
      perfWindowStart = 0;
      if (qualityLevel === 0 && fps < 45) {
        qualityLevel = 1;
        renderer.setPixelRatio(1);
        composer.setPixelRatio(1);
        composer.setSize(window.innerWidth, window.innerHeight);
        particleUniforms.uPixelRatio.value = 1;
      } else if (qualityLevel === 1 && fps < 26) {
        qualityLevel = 2;
        useBloom = false;
      }
    };

    // ---------- Animation loop ----------
    const clock = new THREE.Clock();
    let elapsed = 0;
    let animationId = 0;

    const animate = () => {
      animationId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.1);
      samplePerformance();

      if (reducedMotion) {
        // Static scene: only re-render when scroll/resize changes the dimming
        scrollSmoothed = scrollTarget;
        if (!needsRender) return;
      } else {
        elapsed += dt;
        const ease = 1 - Math.exp(-dt * 5);
        scrollSmoothed += (scrollTarget - scrollSmoothed) * ease;
        const pointerEase = 1 - Math.exp(-dt * 2.5);
        pointerSmoothed.x += (pointer.x - pointerSmoothed.x) * pointerEase;
        pointerSmoothed.y += (pointer.y - pointerSmoothed.y) * pointerEase;
      }
      needsRender = false;

      // Scroll state
      const maxScroll = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1);
      const progress = Math.min(scrollSmoothed / maxScroll, 1);
      const heroFade = smoothstep(0, window.innerHeight * 0.9, scrollSmoothed);
      const intensity = 1 - SCROLL_DIM * heroFade;

      // Camera: descend with scroll, drift toward cursor, slow idle sway
      const cameraY = reducedMotion ? 0 : -progress * CAMERA_TRAVEL;
      camera.position.x = pointerSmoothed.x * 3 + Math.sin(elapsed * 0.07) * 1.2;
      camera.position.y = cameraY - pointerSmoothed.y * 2 + Math.cos(elapsed * 0.05) * 0.8;
      camera.lookAt(0, cameraY, -10);

      // Shapes: slow spin + bob
      shapes.forEach((s) => {
        s.group.rotation.x += s.spin.x * dt;
        s.group.rotation.y += s.spin.y * dt;
        s.group.rotation.z += s.spin.z * dt;
        s.group.position.set(
          s.base.x,
          s.base.y + Math.sin(elapsed * s.bobSpeed + s.phase) * s.bobAmp,
          s.base.z,
        );
      });

      // Slow drift of the whole dust field
      dust.rotation.y = elapsed * 0.004;
      bokeh.position.x = Math.sin(elapsed * 0.03) * 2;

      // Scroll-driven dimming
      particleUniforms.uTime.value = elapsed;
      particleUniforms.uIntensity.value = 0.45 + 0.55 * intensity;
      // Without bloom, lines read dimmer, so compensate a little
      const lineBoost = useBloom ? 1 : 1.18;
      materialSets.forEach((m) => {
        m.edge.opacity = Math.min(EDGE_OPACITY * intensity * lineBoost, 1);
        m.core.opacity = CORE_OPACITY * intensity;
        m.node.opacity = NODE_OPACITY * intensity;
      });
      bloom.strength = 0.3 + 0.7 * intensity;
      if (glowRef.current) glowRef.current.style.opacity = String(1 - heroFade * 0.85);

      if (useBloom) composer.render();
      else renderer.render(scene, camera);
    };
    animate();

    // ---------- Cleanup ----------
    return () => {
      cancelAnimationFrame(animationId);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleResize);

      Object.values(geometries).forEach((g) => g.dispose());
      Object.values(edgeGeos).forEach((g) => g.dispose());
      Object.values(nodeGeos).forEach((g) => g?.dispose());
      materialSets.forEach((m) => {
        m.edge.dispose();
        m.core.dispose();
        m.node.dispose();
      });
      [dust, bokeh].forEach((p) => {
        p.geometry.dispose();
        (p.material as THREE.Material).dispose();
      });
      glowTexture.dispose();
      bloom.dispose();
      composer.dispose();
      composerTarget.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: -1,
        pointerEvents: 'none',
        overflow: 'hidden',
        // Fallback if WebGL is unavailable
        background: 'radial-gradient(ellipse at 50% 0%, #0b1f14 0%, #050806 60%)',
      }}
    >
      {/* Soft green glow from the top, strongest in the hero */}
      <div
        ref={glowRef}
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'radial-gradient(ellipse 70% 55% at 50% -10%, rgba(34, 197, 94, 0.14) 0%, rgba(34, 197, 94, 0.04) 45%, transparent 75%)',
          transition: 'opacity 0.2s linear',
        }}
      />
      {/* Vignette to focus attention on the center */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: 'radial-gradient(ellipse at center, transparent 45%, rgba(0, 0, 0, 0.55) 100%)',
        }}
      />
      {/* Fine static grain: adds texture and hides gradient banding on dark screens */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage: GRAIN_TEXTURE,
          backgroundSize: '180px 180px',
          opacity: 0.045,
        }}
      />
    </div>
  );
};
