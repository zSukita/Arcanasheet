import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

export interface ArcaneTabletopScene3DProps {
  /** Called whenever the visitor rolls the 3D d20 (1–20). */
  onRoll?: (value: number) => void;
  /** Incrementing this prop triggers a 3D roll animation from outside. */
  rollTrigger?: number;
  className?: string;
}

/**
 * Generates a crisp procedural golden/emerald runic compass texture on an
 * offscreen HTML5 canvas for the pedestal beneath the floating d20.
 */
function createRunicCircleTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const cx = size / 2;
    const cy = size / 2;

    // Soft emerald/gold radial aura
    const glow = ctx.createRadialGradient(cx, cy, 12, cx, cy, size * 0.48);
    glow.addColorStop(0, 'rgba(212, 168, 83, 0.34)');
    glow.addColorStop(0.35, 'rgba(45, 138, 102, 0.22)');
    glow.addColorStop(0.7, 'rgba(212, 168, 83, 0.08)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = 'rgba(230, 194, 115, 0.9)';
    ctx.lineWidth = 2.5;

    // Concentric rings
    for (const r of [228, 212, 164, 148, 88]) {
      ctx.beginPath();
      ctx.globalAlpha = r === 228 || r === 164 ? 0.9 : 0.45;
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 12 radial compass / rune ticks
    ctx.globalAlpha = 0.8;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const inner = i % 3 === 0 ? 148 : 164;
      const outer = i % 3 === 0 ? 228 : 212;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
      ctx.lineTo(cx + Math.cos(a) * outer, cy + Math.sin(a) * outer);
      ctx.stroke();

      // Tiny arcane glyph diamond between rings
      const mid = 188;
      const gx = cx + Math.cos(a + Math.PI / 12) * mid;
      const gy = cy + Math.sin(a + Math.PI / 12) * mid;
      ctx.save();
      ctx.translate(gx, gy);
      ctx.rotate(a + Math.PI / 12);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(230, 194, 115, 0.85)' : 'rgba(82, 183, 136, 0.85)';
      ctx.fillRect(-4, -4, 8, 8);
      ctx.restore();
    }

    // Interlocking sacred-geometry squares (octagon star)
    ctx.strokeStyle = 'rgba(212, 168, 83, 0.65)';
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.7;
    for (const rot of [0, Math.PI / 4]) {
      ctx.beginPath();
      for (let i = 0; i <= 4; i++) {
        const a = rot + (i / 4) * Math.PI * 2;
        const r = 148;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

export default function ArcaneTabletopScene3D({
  onRoll,
  rollTrigger = 0,
  className = '',
}: ArcaneTabletopScene3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const onRollRef = useRef(onRoll);
  onRollRef.current = onRoll;

  const spinRef = useRef<{ vx: number; vy: number; vz: number; flash: number; tint: number }>({
    vx: 0,
    vy: 0,
    vz: 0,
    flash: 0,
    tint: 0xd4a853,
  });

  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [displayRoll, setDisplayRoll] = useState<number | null>(null);
  const [rollSeq, setRollSeq] = useState(0);

  const triggerRoll = useCallback(() => {
    const value = Math.floor(Math.random() * 20) + 1;
    const tint = value === 20 ? 0xffd97d : value === 1 ? 0xef4444 : 0xd4a853;
    spinRef.current = {
      vx: (Math.random() > 0.5 ? 1 : -1) * (10 + Math.random() * 6),
      vy: 14 + Math.random() * 8,
      vz: (Math.random() - 0.5) * 8,
      flash: 1,
      tint,
    };
    setDisplayRoll(value);
    setRollSeq((s) => s + 1);
    onRollRef.current?.(value);
  }, []);

  // Respond to external roll button triggers (skip initial 0)
  const prevTriggerRef = useRef(rollTrigger);
  useEffect(() => {
    if (rollTrigger !== prevTriggerRef.current) {
      prevTriggerRef.current = rollTrigger;
      triggerRoll();
    }
  }, [rollTrigger, triggerRoll]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;

    const canvas = renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    container.appendChild(canvas);

    const scene = new THREE.Scene();

    const width = container.clientWidth || 400;
    const height = container.clientHeight || 360;
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 0.9, 6.2);
    camera.lookAt(0, -0.1, 0);

    // Lighting
    const ambientLight = new THREE.AmbientLight(0x88b3a2, 0.7);
    scene.add(ambientLight);

    const keyLight = new THREE.PointLight(0xffbe5c, 28, 18);
    keyLight.position.set(3.2, 3.4, 3.8);
    scene.add(keyLight);

    const rimLight = new THREE.PointLight(0x2dd4bf, 18, 16);
    rimLight.position.set(-3.5, -1.5, 2.5);
    scene.add(rimLight);

    const underGlow = new THREE.PointLight(0xd4a853, 14, 10);
    underGlow.position.set(0, -2.2, 1.2);
    scene.add(underGlow);

    // Root tilt group for gentle pointer parallax
    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    // ── Hero 3D D20 ───────────────────────────────────────────
    const d20Group = new THREE.Group();
    d20Group.position.set(0, 0.25, 0);
    rootGroup.add(d20Group);

    const d20Geo = new THREE.IcosahedronGeometry(1.38, 0);
    const d20Mat = new THREE.MeshStandardMaterial({
      color: 0x16382e,
      metalness: 0.58,
      roughness: 0.26,
      flatShading: true,
      emissive: 0x0b241c,
      emissiveIntensity: 0.45,
    });
    const d20Mesh = new THREE.Mesh(d20Geo, d20Mat);
    d20Group.add(d20Mesh);

    const edgesGeo = new THREE.EdgesGeometry(d20Geo);
    const edgesMat = new THREE.LineBasicMaterial({
      color: 0xe6c273,
      transparent: true,
      opacity: 0.95,
    });
    const d20Edges = new THREE.LineSegments(edgesGeo, edgesMat);
    d20Edges.scale.setScalar(1.004);
    d20Group.add(d20Edges);

    const coreGeo = new THREE.IcosahedronGeometry(0.88, 0);
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xd4a853,
      wireframe: true,
      transparent: true,
      opacity: 0.22,
    });
    const d20Core = new THREE.Mesh(coreGeo, coreMat);
    d20Group.add(d20Core);

    // Orbiting tiny golden star nodes around the d20
    const orbitGroup = new THREE.Group();
    orbitGroup.position.copy(d20Group.position);
    rootGroup.add(orbitGroup);

    const sparkGeo = new THREE.OctahedronGeometry(0.065, 0);
    const sparkMat = new THREE.MeshBasicMaterial({
      color: 0xf1d596,
      transparent: true,
      opacity: 0.9,
    });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const radius = 1.9 + (i % 2) * 0.28;
      const node = new THREE.Mesh(sparkGeo, sparkMat);
      node.position.set(
        Math.cos(a) * radius,
        Math.sin(a * 2) * 0.45,
        Math.sin(a) * radius,
      );
      orbitGroup.add(node);
    }

    // ── Procedural Arcane Runic Pedestal ──────────────────────
    const runicTexture = createRunicCircleTexture();
    const pedestalGeo = new THREE.PlaneGeometry(4.8, 4.8);
    const pedestalMat = new THREE.MeshBasicMaterial({
      map: runicTexture,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.75,
    });
    const pedestalMesh = new THREE.Mesh(pedestalGeo, pedestalMat);
    pedestalMesh.rotation.x = -Math.PI / 2;
    pedestalMesh.position.y = -1.65;
    rootGroup.add(pedestalMesh);

    const ring1Geo = new THREE.TorusGeometry(2.05, 0.018, 12, 96);
    const ring1Mat = new THREE.MeshBasicMaterial({
      color: 0xd4a853,
      transparent: true,
      opacity: 0.55,
    });
    const ring1 = new THREE.Mesh(ring1Geo, ring1Mat);
    ring1.rotation.x = Math.PI * 0.42;
    ring1.rotation.y = 0.25;
    ring1.position.y = -0.15;
    rootGroup.add(ring1);

    const ring2Geo = new THREE.TorusGeometry(2.35, 0.012, 12, 96);
    const ring2Mat = new THREE.MeshBasicMaterial({
      color: 0xd4a853,
      transparent: true,
      opacity: 0.3,
    });
    const ring2 = new THREE.Mesh(ring2Geo, ring2Mat);
    ring2.rotation.x = Math.PI * 0.58;
    ring2.rotation.z = -0.35;
    ring2.position.y = -0.25;
    rootGroup.add(ring2);

    // ── 3D Floating Embers / Arcane Dust ──────────────────────
    const particleCount = isMobile ? 70 : 180;
    const positions = new Float32Array(particleCount * 3);
    const colors = new Float32Array(particleCount * 3);
    const speeds = new Float32Array(particleCount);
    const goldColor = new THREE.Color(0xe8c474);
    const emeraldColor = new THREE.Color(0x52b788);

    for (let i = 0; i < particleCount; i++) {
      const r = 1.2 + Math.random() * 2.8;
      const theta = Math.random() * Math.PI * 2;
      positions[i * 3] = Math.cos(theta) * r;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 4.8;
      positions[i * 3 + 2] = Math.sin(theta) * r;
      speeds[i] = 0.25 + Math.random() * 0.55;

      const c = Math.random() > 0.38 ? goldColor : emeraldColor;
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    const particlesGeo = new THREE.BufferGeometry();
    particlesGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    particlesGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const particlesMat = new THREE.PointsMaterial({
      size: 0.055,
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const particles = new THREE.Points(particlesGeo, particlesMat);
    rootGroup.add(particles);

    // Pointer parallax target
    let targetRotX = 0;
    let targetRotY = 0;

    const handlePointerMove = (e: PointerEvent) => {
      if (prefersReducedMotion) return;
      const rect = container.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      targetRotY = nx * 0.24;
      targetRotX = ny * 0.14;
    };

    const handlePointerLeave = () => {
      targetRotX = 0;
      targetRotY = 0;
    };

    container.addEventListener('pointermove', handlePointerMove);
    container.addEventListener('pointerleave', handlePointerLeave);

    // Responsive sizing
    const resize = () => {
      const w = container.clientWidth || 1;
      const h = container.clientHeight || 1;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    resize();

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(container);

    // Animation loop
    let frameId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const renderFrame = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      elapsed += dt;

      const spin = spinRef.current;

      // D20 roll burst damping + gentle idle rotation
      if (!prefersReducedMotion || spin.flash > 0.01) {
        d20Group.rotation.y += (prefersReducedMotion ? 0 : 0.36 * dt) + spin.vy * dt;
        d20Group.rotation.x += (prefersReducedMotion ? 0 : 0.18 * dt) + spin.vx * dt;
        d20Group.rotation.z += spin.vz * dt;
        d20Core.rotation.y -= 0.48 * dt;
        d20Core.rotation.x += 0.22 * dt;
      }

      const damping = Math.exp(-3.1 * dt);
      spin.vx *= damping;
      spin.vy *= damping;
      spin.vz *= damping;
      spin.flash = Math.max(0, spin.flash - dt * 1.8);

      // Subtle light flash & critical tint when rolled
      keyLight.intensity = 28 + spin.flash * 26;
      underGlow.color.setHex(spin.flash > 0.05 ? spin.tint : 0xd4a853);
      underGlow.intensity = 14 + spin.flash * (spin.tint === 0xd4a853 ? 20 : 34);
      d20Mat.emissiveIntensity = 0.45 + spin.flash * 0.5;

      // Gentle float
      if (!prefersReducedMotion) {
        d20Group.position.y = 0.25 + Math.sin(elapsed * 1.4) * 0.12;
        orbitGroup.position.y = d20Group.position.y;
        orbitGroup.rotation.y += 0.28 * dt;
        orbitGroup.rotation.z = Math.sin(elapsed * 0.6) * 0.12;
        pedestalMesh.rotation.z += 0.12 * dt;
        ring1.rotation.z += 0.24 * dt;
        ring2.rotation.z -= 0.18 * dt;

        // Drift particles upward and wrap
        const posAttr = particlesGeo.getAttribute('position') as THREE.BufferAttribute;
        for (let i = 0; i < particleCount; i++) {
          let y = posAttr.getY(i) + speeds[i] * dt;
          if (y > 2.4) y = -2.4;
          posAttr.setY(i, y);
        }
        posAttr.needsUpdate = true;
      }

      // Smooth pointer parallax easing
      rootGroup.rotation.x += (targetRotX - rootGroup.rotation.x) * Math.min(1, dt * 5);
      rootGroup.rotation.y += (targetRotY - rootGroup.rotation.y) * Math.min(1, dt * 5);

      renderer.render(scene, camera);
      frameId = requestAnimationFrame(renderFrame);
    };

    frameId = requestAnimationFrame(renderFrame);

    return () => {
      cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
      container.removeEventListener('pointermove', handlePointerMove);
      container.removeEventListener('pointerleave', handlePointerLeave);

      d20Geo.dispose();
      d20Mat.dispose();
      edgesGeo.dispose();
      edgesMat.dispose();
      coreGeo.dispose();
      coreMat.dispose();
      sparkGeo.dispose();
      sparkMat.dispose();
      runicTexture.dispose();
      pedestalGeo.dispose();
      pedestalMat.dispose();
      ring1Geo.dispose();
      ring1Mat.dispose();
      ring2Geo.dispose();
      ring2Mat.dispose();
      particlesGeo.dispose();
      particlesMat.dispose();
      renderer.dispose();

      if (canvas.parentNode === container) {
        container.removeChild(canvas);
      }
    };
  }, []);

  const rollOverlay =
    displayRoll !== null ? (
      <div
        key={rollSeq}
        aria-live="polite"
        className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center z-20"
      >
        <div
          className={`relative flex flex-col items-center justify-center transition-all duration-300 motion-reduce:animate-none ${
            displayRoll === 20
              ? 'animate-[bounce_0.6s_ease-out_1]'
              : displayRoll === 1
                ? 'animate-[pulse_0.45s_ease-in-out_2]'
                : 'animate-[fade-in_0.25s_ease-out_1]'
          }`}
        >
          {/* Halo ring for Nat 20 / Nat 1 */}
          {displayRoll === 20 && (
            <span
              aria-hidden="true"
              className="absolute w-32 h-32 sm:w-36 sm:h-36 rounded-full border-2 border-[#ffd97d]/80 shadow-[0_0_40px_rgba(255,217,125,0.65),inset_0_0_24px_rgba(255,217,125,0.3)] animate-ping motion-reduce:animate-none"
              style={{ animationDuration: '1.4s', animationIterationCount: 1 }}
            />
          )}
          {displayRoll === 1 && (
            <span
              aria-hidden="true"
              className="absolute w-32 h-32 sm:w-36 sm:h-36 rounded-full border-2 border-red-400/80 shadow-[0_0_40px_rgba(239,68,68,0.65),inset_0_0_24px_rgba(239,68,68,0.3)] animate-ping motion-reduce:animate-none"
              style={{ animationDuration: '1.1s', animationIterationCount: 1 }}
            />
          )}

          {/* Crisp number badge centered over the d20 */}
          <div
            className={`flex items-center justify-center w-20 h-20 sm:w-24 sm:h-24 rounded-full backdrop-blur-xs border ${
              displayRoll === 20
                ? 'bg-[#2a210c]/75 border-[#ffd97d]/85 shadow-[0_0_32px_rgba(255,217,125,0.55)]'
                : displayRoll === 1
                  ? 'bg-[#2d0c0c]/75 border-red-400/80 shadow-[0_0_32px_rgba(239,68,68,0.5)]'
                  : 'bg-[#0c1412]/65 border-[#d4a853]/45 shadow-[0_6px_24px_rgba(0,0,0,0.55)]'
            }`}
          >
            <span
              className={`text-5xl sm:text-6xl font-bold leading-none tabular-nums ${
                displayRoll === 20
                  ? 'text-[#ffe699] drop-shadow-[0_0_16px_rgba(255,217,125,0.9)]'
                  : displayRoll === 1
                    ? 'text-red-300 drop-shadow-[0_0_14px_rgba(239,68,68,0.85)]'
                    : 'text-[#f7efe0] drop-shadow-[0_2px_10px_rgba(0,0,0,0.75)]'
              }`}
              style={{ fontFamily: "'Cinzel', 'Playfair Display', Georgia, serif" }}
            >
              {displayRoll}
            </span>
          </div>

          {displayRoll === 20 && (
            <span className="mt-2.5 px-3 py-1 rounded-full text-[11px] sm:text-xs font-bold tracking-[0.12em] text-[#1a1406] bg-linear-to-r from-[#f8d775] via-[#ffe8a3] to-[#f8d775] shadow-[0_0_20px_rgba(255,217,125,0.6)]">
              CRÍTICO NATURAL!
            </span>
          )}
          {displayRoll === 1 && (
            <span className="mt-2.5 px-3 py-1 rounded-full text-[11px] sm:text-xs font-bold tracking-[0.12em] text-red-50 bg-linear-to-r from-red-700 via-red-600 to-red-700 border border-red-300/60 shadow-[0_0_20px_rgba(239,68,68,0.55)]">
              FALHA CRÍTICA!
            </span>
          )}
        </div>
      </div>
    ) : null;

  if (webglUnavailable) {
    return (
      <div
        role="button"
        tabIndex={0}
        aria-label="Rolar dado d20 em 3D"
        onClick={triggerRoll}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            triggerRoll();
          }
        }}
        className={`relative w-full h-full flex items-center justify-center cursor-pointer select-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#d4a853] ${className}`}
      >
        <div
          aria-hidden="true"
          className="absolute w-48 h-48 rounded-full blur-2xl opacity-45"
          style={{
            background:
              'radial-gradient(circle, rgba(212,168,83,0.65) 0%, rgba(45,106,79,0.3) 60%, transparent 100%)',
          }}
        />
        <img
          src="/default-mascot.png"
          alt="Arcanasheet"
          className="relative w-32 h-32 object-contain drop-shadow-[0_10px_28px_rgba(0,0,0,0.6)]"
        />
        {rollOverlay}
      </div>
    );
  }

  return (
    <div
      className={`relative w-full h-full ${className}`}
    >
      <div
        ref={containerRef}
        role="button"
        tabIndex={0}
        aria-label="Rolar dado d20 em 3D"
        onClick={triggerRoll}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            triggerRoll();
          }
        }}
        className="w-full h-full cursor-pointer select-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#d4a853]"
      />
      {rollOverlay}
    </div>
  );
}
