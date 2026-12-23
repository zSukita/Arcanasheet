import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

export interface ArcaneTabletopScene3DProps {
  /** Called when the 3D d20 roll completes and lands on a face (1–20). */
  onRoll?: (value: number) => void;
  /** Called immediately when a roll starts (optional). */
  onRollStart?: () => void;
  /** Incrementing this prop triggers a 3D roll animation from outside. */
  rollTrigger?: number;
  className?: string;
}

const REST_Y = 0.3;
const ROLL_DURATION_S = 1.5;
const BEVEL_INSET = 0.11;
const SHAKE_DURATION_S = 0.45;
const CRIT_GLOW_DURATION_S = 1.8;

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

    const glow = ctx.createRadialGradient(cx, cy, 12, cx, cy, size * 0.48);
    glow.addColorStop(0, 'rgba(212, 168, 83, 0.28)');
    glow.addColorStop(0.35, 'rgba(45, 138, 102, 0.20)');
    glow.addColorStop(0.7, 'rgba(212, 168, 83, 0.07)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = 'rgba(230, 194, 115, 0.9)';
    ctx.lineWidth = 2.5;

    for (const r of [228, 212, 164, 148, 88]) {
      ctx.beginPath();
      ctx.globalAlpha = r === 228 || r === 164 ? 0.88 : 0.42;
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.globalAlpha = 0.78;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const inner = i % 3 === 0 ? 148 : 164;
      const outer = i % 3 === 0 ? 228 : 212;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
      ctx.lineTo(cx + Math.cos(a) * outer, cy + Math.sin(a) * outer);
      ctx.stroke();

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

    ctx.strokeStyle = 'rgba(212, 168, 83, 0.65)';
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.65;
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

/**
 * Generates a soft dark contact shadow texture that sits on the magic circle.
 */
function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size / 2;
    const cy = size / 2;
    const grad = ctx.createRadialGradient(cx, cy, 8, cx, cy, size * 0.48);
    grad.addColorStop(0, 'rgba(3, 8, 6, 0.82)');
    grad.addColorStop(0.42, 'rgba(4, 10, 8, 0.45)');
    grad.addColorStop(0.75, 'rgba(4, 10, 8, 0.12)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Deterministic pseudo-random helper so each face texture has unique stone veins.
 */
function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Generates a 512x512 procedural dark-green stone/resin face texture with the
 * numeral engraved in metallic gold centered on the triangle's centroid (256, 300).
 */
function createFaceTexture(num: number, maxAnisotropy = 4): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const rand = seededRandom(num * 7919 + 41);

    // Base dark green stone/resin gradient
    const bg = ctx.createLinearGradient(0, 0, size, size);
    bg.addColorStop(0, '#102b22');
    bg.addColorStop(0.5, '#173e31');
    bg.addColorStop(1, '#0d241c');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);

    // Subtle stone grain speckles
    for (let i = 0; i < 650; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 1.0 + rand() * 3.0;
      ctx.fillStyle =
        rand() > 0.48
          ? `rgba(52, 124, 96, ${0.06 + rand() * 0.08})`
          : `rgba(5, 16, 12, ${0.12 + rand() * 0.14})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle resin veins
    ctx.strokeStyle = 'rgba(212, 168, 83, 0.09)';
    ctx.lineWidth = 2;
    for (let v = 0; v < 4; v++) {
      ctx.beginPath();
      let vx = rand() * size;
      let vy = rand() * size;
      ctx.moveTo(vx, vy);
      for (let s = 0; s < 5; s++) {
        vx += (rand() - 0.5) * 120;
        vy += (rand() - 0.5) * 120;
        ctx.lineTo(vx, vy);
      }
      ctx.stroke();
    }

    // Subtle inner bevel highlight triangle matching the UV layout
    const p0x = size * 0.5;
    const p0y = size * (1 - 0.9);
    const p1x = size * 0.08;
    const p1y = size * (1 - 0.17);
    const p2x = size * 0.92;
    const p2y = size * (1 - 0.17);

    const vignette = ctx.createRadialGradient(256, 300, 20, 256, 300, 230);
    vignette.addColorStop(0, 'rgba(42, 112, 86, 0.28)');
    vignette.addColorStop(0.75, 'rgba(12, 34, 26, 0.1)');
    vignette.addColorStop(1, 'rgba(5, 14, 10, 0.55)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, size, size);

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(p0x, p0y + 12);
    ctx.lineTo(p1x + 24, p1y - 12);
    ctx.lineTo(p2x - 24, p2y - 12);
    ctx.closePath();
    ctx.strokeStyle = 'rgba(232, 196, 116, 0.42)';
    ctx.lineWidth = 4.5;
    ctx.stroke();
    ctx.restore();

    // Engraved metallic gold numeral at triangle centroid (256, 300)
    const label = String(num);
    const fontSize = label.length === 2 ? 142 : 162;
    ctx.font = `700 ${fontSize}px 'Cinzel', 'Playfair Display', Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Dark recessed engraving shadow
    ctx.fillStyle = 'rgba(4, 10, 8, 0.94)';
    ctx.fillText(label, 256, 306);

    // Subtle upper gold bevel glow
    ctx.shadowColor = 'rgba(255, 224, 140, 0.4)';
    ctx.shadowBlur = 12;

    const goldGrad = ctx.createLinearGradient(0, 220, 0, 380);
    goldGrad.addColorStop(0, '#fff4c4');
    goldGrad.addColorStop(0.45, '#ecc878');
    goldGrad.addColorStop(1, '#ba862f');
    ctx.fillStyle = goldGrad;
    ctx.fillText(label, 256, 300);

    // Fine rim stroke so numbers pop sharply at every angle
    ctx.shadowBlur = 0;
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = 'rgba(255, 242, 192, 0.7)';
    ctx.strokeText(label, 256, 300);

    // Underline to distinguish 6 and 9
    if (num === 6 || num === 9) {
      ctx.fillStyle = '#ecc878';
      ctx.fillRect(224, 378, 64, 9);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

interface FaceFrame {
  number: number;
  normal: THREE.Vector3;
  up: THREE.Vector3;
  right: THREE.Vector3;
  centroid: THREE.Vector3;
}

interface BeveledD20Result {
  geometry: THREE.BufferGeometry;
  faces: FaceFrame[];
}

/**
 * Builds a watertight beveled solid icosahedron with 20 individual face
 * material groups (0..19) mapped to canonical triangle UVs, plus group 20 for
 * all 30 beveled edge quads and 12 pentagonal vertex caps.
 */
function createBeveledIcosahedron(radius = 1.38, bevelInset = BEVEL_INSET): BeveledD20Result {
  const baseGeo = new THREE.IcosahedronGeometry(radius, 0);
  const posAttr = baseGeo.getAttribute('position') as THREE.BufferAttribute;

  const uniqueVerts: THREE.Vector3[] = [];
  const vertKeyMap = new Map<string, number>();

  const getUniqueIndex = (v: THREE.Vector3): number => {
    const key = `${Math.round(v.x * 10000)},${Math.round(v.y * 10000)},${Math.round(v.z * 10000)}`;
    const existing = vertKeyMap.get(key);
    if (existing !== undefined) return existing;
    const idx = uniqueVerts.length;
    uniqueVerts.push(v.clone());
    vertKeyMap.set(key, idx);
    return idx;
  };

  interface RawFace {
    vIds: [number, number, number];
    verts: [THREE.Vector3, THREE.Vector3, THREE.Vector3];
    inset: [THREE.Vector3, THREE.Vector3, THREE.Vector3];
    centroid: THREE.Vector3;
    normal: THREE.Vector3;
  }

  const rawFaces: RawFace[] = [];
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();

  for (let f = 0; f < 20; f++) {
    const a = new THREE.Vector3().fromBufferAttribute(posAttr, f * 3);
    const b = new THREE.Vector3().fromBufferAttribute(posAttr, f * 3 + 1);
    const c = new THREE.Vector3().fromBufferAttribute(posAttr, f * 3 + 2);
    const centroid = new THREE.Vector3().add(a).add(b).add(c).multiplyScalar(1 / 3);

    e1.subVectors(b, a);
    e2.subVectors(c, a);
    const normal = new THREE.Vector3().crossVectors(e1, e2).normalize();

    const v0 = a;
    let v1 = b;
    let v2 = c;
    if (normal.dot(centroid) < 0) {
      v1 = c;
      v2 = b;
      normal.negate();
    }

    const i0 = new THREE.Vector3().lerpVectors(v0, centroid, bevelInset);
    const i1 = new THREE.Vector3().lerpVectors(v1, centroid, bevelInset);
    const i2 = new THREE.Vector3().lerpVectors(v2, centroid, bevelInset);

    rawFaces.push({
      vIds: [getUniqueIndex(v0), getUniqueIndex(v1), getUniqueIndex(v2)],
      verts: [v0, v1, v2],
      inset: [i0, i1, i2],
      centroid,
      normal,
    });
  }

  baseGeo.dispose();

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const groups: { start: number; count: number; materialIndex: number }[] = [];

  const pushTri = (
    p0: THREE.Vector3,
    p1: THREE.Vector3,
    p2: THREE.Vector3,
    uv0: [number, number],
    uv1: [number, number],
    uv2: [number, number],
    expectedOutward: THREE.Vector3,
  ) => {
    const a = p0;
    let b = p1;
    let c = p2;
    const ua = uv0;
    let ub = uv1;
    let uc = uv2;

    const n = new THREE.Vector3()
      .subVectors(b, a)
      .cross(new THREE.Vector3().subVectors(c, a));
    if (n.dot(expectedOutward) < 0) {
      b = p2;
      c = p1;
      ub = uv2;
      uc = uv1;
      n.negate();
    }
    n.normalize();

    positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    normals.push(n.x, n.y, n.z, n.x, n.y, n.z, n.x, n.y, n.z);
    uvs.push(ua[0], ua[1], ub[0], ub[1], uc[0], uc[1]);
  };

  // Canonical triangle UVs matching createFaceTexture()
  const UV0: [number, number] = [0.5, 0.9];
  const UV1: [number, number] = [0.08, 0.17];
  const UV2: [number, number] = [0.92, 0.17];

  const faces: FaceFrame[] = [];

  // 20 numbered inset faces (groups 0..19)
  for (let f = 0; f < 20; f++) {
    const face = rawFaces[f];
    const start = positions.length / 3;
    const [i0, i1, i2] = face.inset;
    pushTri(i0, i1, i2, UV0, UV1, UV2, face.normal);
    groups.push({ start, count: 3, materialIndex: f });

    // Local orthonormal frame: up points from centroid to i0 (top UV)
    const up = new THREE.Vector3().subVectors(i0, face.centroid).normalize();
    const right = new THREE.Vector3().crossVectors(up, face.normal).normalize();
    // Re-orthogonalize up
    up.crossVectors(face.normal, right).normalize();

    faces.push({
      number: f + 1,
      normal: face.normal.clone(),
      up,
      right,
      centroid: face.centroid.clone(),
    });
  }

  // Group 20: 30 beveled edge quads + 12 pentagonal vertex caps
  const bevelStart = positions.length / 3;
  const edgeMap = new Map<string, { u: number; v: number; sides: { pU: THREE.Vector3; pV: THREE.Vector3 }[] }>();
  const vertCorners: THREE.Vector3[][] = Array.from({ length: uniqueVerts.length }, () => []);

  for (let f = 0; f < 20; f++) {
    const face = rawFaces[f];
    for (let k = 0; k < 3; k++) {
      const u = face.vIds[k];
      const v = face.vIds[(k + 1) % 3];
      const pU = face.inset[k];
      const pV = face.inset[(k + 1) % 3];

      vertCorners[u].push(pU);

      const minId = Math.min(u, v);
      const maxId = Math.max(u, v);
      const key = `${minId}_${maxId}`;
      let entry = edgeMap.get(key);
      if (!entry) {
        entry = { u: minId, v: maxId, sides: [] };
        edgeMap.set(key, entry);
      }
      if (u === minId) {
        entry.sides.push({ pU, pV });
      } else {
        entry.sides.push({ pU: pV, pV: pU });
      }
    }
  }

  // 30 edge quads
  const bevelUV: [number, number] = [0.5, 0.5];
  edgeMap.forEach((edge) => {
    if (edge.sides.length !== 2) return;
    const s0 = edge.sides[0];
    const s1 = edge.sides[1];
    const midOut = new THREE.Vector3()
      .add(s0.pU)
      .add(s0.pV)
      .add(s1.pU)
      .add(s1.pV)
      .normalize();

    pushTri(s0.pU, s0.pV, s1.pV, bevelUV, bevelUV, bevelUV, midOut);
    pushTri(s0.pU, s1.pV, s1.pU, bevelUV, bevelUV, bevelUV, midOut);
  });

  // 12 pentagonal vertex caps
  for (let vi = 0; vi < uniqueVerts.length; vi++) {
    const corners = vertCorners[vi];
    if (corners.length < 3) continue;
    const vNorm = uniqueVerts[vi].clone().normalize();
    const ref = Math.abs(vNorm.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
    const t1 = new THREE.Vector3().crossVectors(ref, vNorm).normalize();
    const t2 = new THREE.Vector3().crossVectors(vNorm, t1).normalize();

    const sorted = corners
      .map((p) => {
        const d = new THREE.Vector3().subVectors(p, uniqueVerts[vi]);
        const angle = Math.atan2(d.dot(t2), d.dot(t1));
        return { p, angle };
      })
      .sort((a, b) => a.angle - b.angle)
      .map((x) => x.p);

    for (let i = 1; i < sorted.length - 1; i++) {
      pushTri(sorted[0], sorted[i], sorted[i + 1], bevelUV, bevelUV, bevelUV, vNorm);
    }
  }

  const bevelCount = positions.length / 3 - bevelStart;
  groups.push({ start: bevelStart, count: bevelCount, materialIndex: 20 });

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  for (const g of groups) {
    geometry.addGroup(g.start, g.count, g.materialIndex);
  }

  return { geometry, faces };
}

/**
 * Computes the quaternion that rotates a given face's local frame (right, up, normal)
 * directly toward the camera frame so the chosen numeral faces the viewer upright.
 */
function computeFaceTargetQuaternion(
  face: FaceFrame,
  cameraPos: THREE.Vector3,
  restPos: THREE.Vector3,
): THREE.Quaternion {
  const dCam = new THREE.Vector3().subVectors(cameraPos, restPos).normalize();
  const worldUp = new THREE.Vector3(0, 1, 0);
  const rCam = new THREE.Vector3().crossVectors(worldUp, dCam).normalize();
  const uCam = new THREE.Vector3().crossVectors(dCam, rCam).normalize();

  const mWorld = new THREE.Matrix4().makeBasis(rCam, uCam, dCam);
  const mLocal = new THREE.Matrix4().makeBasis(face.right, face.up, face.normal);
  const mLocalT = mLocal.clone().transpose();
  const mTarget = new THREE.Matrix4().multiplyMatrices(mWorld, mLocalT);

  return new THREE.Quaternion().setFromRotationMatrix(mTarget);
}

interface RollState {
  active: boolean;
  elapsed: number;
  targetValue: number;
  qStart: THREE.Quaternion;
  qTarget: THREE.Quaternion;
  spinAxis: THREE.Vector3;
  spinAngle: number;
  critBurst: number;
  critGlow: number;
  failGlow: number;
  shakeTime: number;
}

export default function ArcaneTabletopScene3D({
  onRoll,
  onRollStart,
  rollTrigger = 0,
  className = '',
}: ArcaneTabletopScene3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const onRollRef = useRef(onRoll);
  onRollRef.current = onRoll;
  const onRollStartRef = useRef(onRollStart);
  onRollStartRef.current = onRollStart;

  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [criticalBanner, setCriticalBanner] = useState<'nat20' | 'nat1' | null>(null);

  const rollApiRef = useRef<((value?: number) => void) | null>(null);

  const triggerRoll = useCallback((forcedValue?: number) => {
    rollApiRef.current?.(forcedValue);
  }, []);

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
    renderer.toneMappingExposure = 1.18;

    const canvas = renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    container.appendChild(canvas);

    const scene = new THREE.Scene();

    const width = container.clientWidth || 400;
    const height = container.clientHeight || 360;
    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100);
    const restPos = new THREE.Vector3(0, REST_Y, 0);
    camera.position.set(0, 0.55, 5.15);
    camera.lookAt(0, 0.12, 0);

    // ── Lighting: strong warm key + golden edge rim lights ────
    const ambientLight = new THREE.AmbientLight(0x94bcaa, 0.72);
    scene.add(ambientLight);

    const keyLight = new THREE.PointLight(0xffd48a, 58, 22);
    keyLight.position.set(3.2, 3.8, 4.6);
    scene.add(keyLight);

    const rimLight = new THREE.PointLight(0xf5c76b, 44, 18);
    rimLight.position.set(-3.6, 2.2, -3.2);
    scene.add(rimLight);

    const rimLightRight = new THREE.PointLight(0xe8b85a, 28, 16);
    rimLightRight.position.set(3.4, -1.2, -3.0);
    scene.add(rimLightRight);

    const fillLight = new THREE.PointLight(0xd4a853, 14, 14);
    fillLight.position.set(-2.6, -1.4, 3.6);
    scene.add(fillLight);

    const underGlow = new THREE.PointLight(0xd4a853, 4.0, 9);
    underGlow.position.set(0, -1.9, -0.4);
    scene.add(underGlow);

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    // ── Solid Beveled D20 with Engraved Golden Numbers 1–20 ──
    const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const { geometry: d20Geo, faces } = createBeveledIcosahedron(1.38, BEVEL_INSET);
    const faceTextures: THREE.CanvasTexture[] = [];
    const faceMaterials: THREE.MeshPhysicalMaterial[] = [];

    for (let i = 0; i < 20; i++) {
      const tex = createFaceTexture(i + 1, maxAnisotropy);
      faceTextures.push(tex);
      faceMaterials.push(
        new THREE.MeshPhysicalMaterial({
          map: tex,
          metalness: 0.28,
          roughness: 0.4,
          clearcoat: 0.34,
          clearcoatRoughness: 0.3,
          emissive: new THREE.Color(0x0b221a),
          emissiveIntensity: 0.14,
        }),
      );
    }

    const bevelMat = new THREE.MeshPhysicalMaterial({
      color: 0x16382b,
      metalness: 0.62,
      roughness: 0.22,
      clearcoat: 0.75,
      clearcoatRoughness: 0.16,
      emissive: new THREE.Color(0x2e230a),
      emissiveIntensity: 0.18,
    });
    faceMaterials.push(bevelMat);

    const d20Mesh = new THREE.Mesh(d20Geo, faceMaterials);
    const d20Group = new THREE.Group();
    d20Group.position.set(0, REST_Y, 0);
    d20Group.add(d20Mesh);
    rootGroup.add(d20Group);

    // Subtle crisp golden outer wireframe highlights on the beveled shell
    const faceQuaternions: THREE.Quaternion[] = faces.map((f) =>
      computeFaceTargetQuaternion(f, camera.position, restPos),
    );

    // Start with face 20 facing the camera cleanly
    d20Group.quaternion.copy(faceQuaternions[19]);

    // ── Thin Ring Behind the D20 (never crosses in front of numbers) ──
    const ringGeo = new THREE.TorusGeometry(2.15, 0.009, 12, 128);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xd4a853,
      transparent: true,
      opacity: 0.48,
    });
    const backRing = new THREE.Mesh(ringGeo, ringMat);
    backRing.position.set(0, REST_Y, -1.35);
    rootGroup.add(backRing);

    // ── Procedural Arcane Runic Pedestal + Contact Shadow ─────
    const runicTexture = createRunicCircleTexture();
    const pedestalGeo = new THREE.PlaneGeometry(4.5, 4.5);
    const pedestalMat = new THREE.MeshBasicMaterial({
      map: runicTexture,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.72,
    });
    const pedestalMesh = new THREE.Mesh(pedestalGeo, pedestalMat);
    pedestalMesh.rotation.x = -Math.PI / 2;
    pedestalMesh.position.y = -1.32;
    rootGroup.add(pedestalMesh);

    const shadowTexture = createContactShadowTexture();
    const shadowGeo = new THREE.PlaneGeometry(2.9, 2.9);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTexture,
      transparent: true,
      depthWrite: false,
      opacity: 0.78,
    });
    const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.y = -1.3;
    rootGroup.add(shadowMesh);

    // ── Ambient Floating Arcane Dust (strictly behind the d20) ─
    const particleCount = isMobile ? 36 : 80;
    const dustPos = new Float32Array(particleCount * 3);
    const dustCol = new Float32Array(particleCount * 3);
    const dustSpeed = new Float32Array(particleCount);
    const goldColor = new THREE.Color(0xe8c474);
    const emeraldColor = new THREE.Color(0x52b788);

    for (let i = 0; i < particleCount; i++) {
      const r = 1.8 + Math.random() * 2.2;
      const theta = Math.random() * Math.PI * 2;
      dustPos[i * 3] = Math.cos(theta) * r;
      dustPos[i * 3 + 1] = (Math.random() - 0.5) * 4.0;
      dustPos[i * 3 + 2] = -0.35 - Math.abs(Math.sin(theta)) * 2.1;
      dustSpeed[i] = 0.2 + Math.random() * 0.4;
      const c = Math.random() > 0.35 ? goldColor : emeraldColor;
      dustCol[i * 3] = c.r;
      dustCol[i * 3 + 1] = c.g;
      dustCol[i * 3 + 2] = c.b;
    }

    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    dustGeo.setAttribute('color', new THREE.BufferAttribute(dustCol, 3));
    const dustMat = new THREE.PointsMaterial({
      size: 0.036,
      vertexColors: true,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const dust = new THREE.Points(dustGeo, dustMat);
    rootGroup.add(dust);

    // ── Critical Nat 20 Burst Particles ───────────────────────
    const burstCount = isMobile ? 36 : 72;
    const burstPositions = new Float32Array(burstCount * 3);
    const burstVelocities: THREE.Vector3[] = [];
    for (let i = 0; i < burstCount; i++) {
      burstPositions[i * 3] = 0;
      burstPositions[i * 3 + 1] = REST_Y;
      burstPositions[i * 3 + 2] = 0;
      const dir = new THREE.Vector3(
        Math.random() * 2 - 1,
        Math.random() * 2 - 0.6,
        Math.random() * 2 - 1,
      ).normalize();
      burstVelocities.push(dir.multiplyScalar(1.8 + Math.random() * 2.2));
    }
    const burstGeo = new THREE.BufferGeometry();
    burstGeo.setAttribute('position', new THREE.BufferAttribute(burstPositions, 3));
    const burstMat = new THREE.PointsMaterial({
      color: 0xffe699,
      size: 0.085,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const burstPoints = new THREE.Points(burstGeo, burstMat);
    rootGroup.add(burstPoints);

    // ── Roll & Interaction State ──────────────────────────────
    const rollState: RollState = {
      active: false,
      elapsed: 0,
      targetValue: 20,
      qStart: new THREE.Quaternion(),
      qTarget: faceQuaternions[19].clone(),
      spinAxis: new THREE.Vector3(1, 0.7, 0.3).normalize(),
      spinAngle: Math.PI * 6,
      critBurst: 0,
      critGlow: 0,
      failGlow: 0,
      shakeTime: 0,
    };

    const launchCritBurst = () => {
      const attr = burstGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < burstCount; i++) {
        attr.setXYZ(i, 0, REST_Y, 0.2);
      }
      attr.needsUpdate = true;
      rollState.critBurst = 1;
      rollState.critGlow = CRIT_GLOW_DURATION_S;
      burstMat.opacity = 1;
    };

    const startRoll = (forcedValue?: number) => {
      const value =
        forcedValue && forcedValue >= 1 && forcedValue <= 20
          ? Math.floor(forcedValue)
          : Math.floor(Math.random() * 20) + 1;

      setCriticalBanner(null);
      rollState.critGlow = 0;
      rollState.failGlow = 0;
      rollState.shakeTime = 0;
      rollState.targetValue = value;
      rollState.qTarget.copy(faceQuaternions[value - 1]);

      if (prefersReducedMotion) {
        rollState.active = false;
        d20Group.quaternion.copy(rollState.qTarget);
        d20Group.position.set(0, REST_Y, 0);
        if (value === 20) {
          setCriticalBanner('nat20');
          rollState.critGlow = CRIT_GLOW_DURATION_S;
        } else if (value === 1) {
          setCriticalBanner('nat1');
          rollState.failGlow = CRIT_GLOW_DURATION_S;
        }
        onRollRef.current?.(value);
        return;
      }

      onRollStartRef.current?.();
      rollState.active = true;
      rollState.elapsed = 0;
      rollState.qStart.copy(d20Group.quaternion);
      rollState.spinAxis
        .set(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1)
        .normalize();
      if (rollState.spinAxis.lengthSq() < 0.01) {
        rollState.spinAxis.set(1, 0.6, 0.2).normalize();
      }
      rollState.spinAngle = Math.PI * (6 + Math.floor(Math.random() * 2) * 2);
    };

    rollApiRef.current = startRoll;

    // ── Drag to Rotate & Click to Roll ────────────────────────
    let pointerDown = false;
    let pointerMoved = false;
    let startX = 0;
    let startY = 0;
    let lastX = 0;
    let lastY = 0;
    let userDragging = false;
    const worldYAxis = new THREE.Vector3(0, 1, 0);
    const worldXAxis = new THREE.Vector3(1, 0, 0);
    const dragQuatY = new THREE.Quaternion();
    const dragQuatX = new THREE.Quaternion();

    const handlePointerDown = (e: PointerEvent) => {
      pointerDown = true;
      pointerMoved = false;
      startX = e.clientX;
      startY = e.clientY;
      lastX = e.clientX;
      lastY = e.clientY;
      canvas.setPointerCapture?.(e.pointerId);
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (!pointerDown) return;
      const totalDx = e.clientX - startX;
      const totalDy = e.clientY - startY;
      if (!pointerMoved && Math.hypot(totalDx, totalDy) > 6) {
        pointerMoved = true;
        userDragging = true;
        // Stop an in-progress roll if the user starts manually inspecting
        if (rollState.active) {
          rollState.active = false;
          d20Group.position.set(0, REST_Y, 0);
        }
      }
      if (pointerMoved) {
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        lastX = e.clientX;
        lastY = e.clientY;
        dragQuatY.setFromAxisAngle(worldYAxis, dx * 0.011);
        dragQuatX.setFromAxisAngle(worldXAxis, dy * 0.011);
        d20Group.quaternion.premultiply(dragQuatY);
        d20Group.quaternion.premultiply(dragQuatX);
        d20Group.quaternion.normalize();
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (!pointerDown) return;
      pointerDown = false;
      userDragging = false;
      canvas.releasePointerCapture?.(e.pointerId);
      if (!pointerMoved) {
        startRoll();
      }
    };

    canvas.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);

    // ── Responsive Resize ─────────────────────────────────────
    const resize = () => {
      const w = container.clientWidth || 1;
      const h = container.clientHeight || 1;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    resize();

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(container);

    // ── Pause animation when offscreen or tab hidden ──────────
    let isVisible = true;
    let isPageVisible = !document.hidden;
    let frameId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const qInterp = new THREE.Quaternion();
    const qSpin = new THREE.Quaternion();

    const renderFrame = (now: number) => {
      if (!isVisible || !isPageVisible) {
        frameId = 0;
        return;
      }

      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      elapsed += dt;

      let heightOffset = 0;
      let shakeX = 0;
      let shakeY = 0;

      if (rollState.active) {
        rollState.elapsed += dt;
        const t = Math.min(rollState.elapsed / ROLL_DURATION_S, 1);
        const eased = 1 - Math.pow(1 - t, 3);

        // Bounce height decaying smoothly to 0 at t = 1
        heightOffset = Math.abs(Math.sin(t * Math.PI * 2.5)) * Math.pow(1 - t, 1.45) * 0.92;

        // Slerp toward exact target face quaternion + extra spin decaying to 0 at t = 1
        qInterp.slerpQuaternions(rollState.qStart, rollState.qTarget, eased);
        const remainingSpin = rollState.spinAngle * (1 - eased);
        qSpin.setFromAxisAngle(rollState.spinAxis, remainingSpin);
        d20Group.quaternion.multiplyQuaternions(qSpin, qInterp).normalize();

        if (t >= 1) {
          rollState.active = false;
          d20Group.quaternion.copy(rollState.qTarget);
          heightOffset = 0;
          if (rollState.targetValue === 20) {
            setCriticalBanner('nat20');
            launchCritBurst();
          } else if (rollState.targetValue === 1) {
            setCriticalBanner('nat1');
            rollState.failGlow = CRIT_GLOW_DURATION_S;
            rollState.shakeTime = SHAKE_DURATION_S;
          }
          onRollRef.current?.(rollState.targetValue);
        }
      } else if (!prefersReducedMotion && !userDragging) {
        // Gentle idle bob so the dice rests cleanly facing the camera
        heightOffset = Math.sin(elapsed * 1.45) * 0.07;
      }

      // Nat 1 gentle damped shake
      if (rollState.shakeTime > 0) {
        rollState.shakeTime = Math.max(0, rollState.shakeTime - dt);
        const ratio = rollState.shakeTime / SHAKE_DURATION_S;
        const amp = ratio * 0.11;
        shakeX = Math.sin(elapsed * 62) * amp;
        shakeY = Math.cos(elapsed * 54) * amp * 0.5;
      }

      d20Group.position.set(shakeX, REST_Y + heightOffset + shakeY, 0);

      // Update contact shadow based on die height above the circle
      const shadowScale = Math.max(0.55, 1 - heightOffset * 0.32);
      shadowMesh.scale.set(shadowScale, shadowScale, 1);
      shadowMat.opacity = Math.max(0.28, 0.78 - heightOffset * 0.42);

      // Critical 20 golden glow vs Nat 1 crimson tint
      if (rollState.critGlow > 0) {
        rollState.critGlow = Math.max(0, rollState.critGlow - dt);
        const k = Math.min(1, rollState.critGlow / 0.8);
        keyLight.color.setHex(0xffe194);
        keyLight.intensity = 58 + k * 34;
        underGlow.color.setHex(0xffd97d);
        underGlow.intensity = 4.0 + k * 14;
        bevelMat.emissive.setHex(0x6e4f12);
        bevelMat.emissiveIntensity = 0.2 + k * 0.55;
        ringMat.color.setHex(0xffe399);
        ringMat.opacity = 0.48 + k * 0.45;
      } else if (rollState.failGlow > 0) {
        rollState.failGlow = Math.max(0, rollState.failGlow - dt);
        const k = Math.min(1, rollState.failGlow / 0.8);
        keyLight.color.setHex(0xef4444);
        keyLight.intensity = 58 + k * 24;
        underGlow.color.setHex(0xdc2626);
        underGlow.intensity = 4.0 + k * 14;
        bevelMat.emissive.setHex(0x5c1111);
        bevelMat.emissiveIntensity = 0.2 + k * 0.5;
        ringMat.color.setHex(0xef4444);
        ringMat.opacity = 0.48 + k * 0.32;
      } else {
        keyLight.color.setHex(0xffd48a);
        keyLight.intensity = 58;
        underGlow.color.setHex(0xd4a853);
        underGlow.intensity = 4.0;
        bevelMat.emissive.setHex(0x2e230a);
        bevelMat.emissiveIntensity = 0.18;
        ringMat.color.setHex(0xd4a853);
        ringMat.opacity = 0.48;
      }

      // Nat 20 particle burst update
      if (rollState.critBurst > 0) {
        rollState.critBurst = Math.max(0, rollState.critBurst - dt * 0.72);
        const posAttr = burstGeo.getAttribute('position') as THREE.BufferAttribute;
        for (let i = 0; i < burstCount; i++) {
          const v = burstVelocities[i];
          posAttr.setXYZ(
            i,
            posAttr.getX(i) + v.x * dt * (0.4 + rollState.critBurst * 0.8),
            posAttr.getY(i) + v.y * dt * (0.4 + rollState.critBurst * 0.8),
            posAttr.getZ(i) + v.z * dt * (0.4 + rollState.critBurst * 0.8),
          );
        }
        posAttr.needsUpdate = true;
        burstMat.opacity = rollState.critBurst;
      }

      // Subtle pedestal & ambient dust motion
      if (!prefersReducedMotion) {
        pedestalMesh.rotation.z += 0.09 * dt;
        const posAttr = dustGeo.getAttribute('position') as THREE.BufferAttribute;
        for (let i = 0; i < particleCount; i++) {
          let y = posAttr.getY(i) + dustSpeed[i] * dt;
          if (y > 2.2) y = -2.2;
          posAttr.setY(i, y);
        }
        posAttr.needsUpdate = true;
      }

      renderer.render(scene, camera);
      frameId = requestAnimationFrame(renderFrame);
    };

    const ensureRunning = () => {
      if (isVisible && isPageVisible && !frameId) {
        lastTime = performance.now();
        frameId = requestAnimationFrame(renderFrame);
      }
    };

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        isVisible = entries.some((entry) => entry.isIntersecting);
        if (isVisible) ensureRunning();
      },
      { threshold: 0.05 },
    );
    intersectionObserver.observe(container);

    const handleVisibilityChange = () => {
      isPageVisible = !document.hidden;
      if (isPageVisible) ensureRunning();
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    ensureRunning();

    return () => {
      rollApiRef.current = null;
      if (frameId) cancelAnimationFrame(frameId);
      intersectionObserver.disconnect();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      resizeObserver.disconnect();
      canvas.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);

      d20Geo.dispose();
      faceTextures.forEach((t) => t.dispose());
      faceMaterials.forEach((m) => m.dispose());
      ringGeo.dispose();
      ringMat.dispose();
      runicTexture.dispose();
      pedestalGeo.dispose();
      pedestalMat.dispose();
      shadowTexture.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
      dustGeo.dispose();
      dustMat.dispose();
      burstGeo.dispose();
      burstMat.dispose();
      renderer.dispose();

      if (canvas.parentNode === container) {
        container.removeChild(canvas);
      }
    };
  }, []);

  if (webglUnavailable) {
    return (
      <div
        role="button"
        tabIndex={0}
        aria-label="Rolar dado d20"
        onClick={() => triggerRoll()}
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
      </div>
    );
  }

  return (
    <div className={`relative w-full h-full ${className}`}>
      <div
        ref={containerRef}
        role="button"
        tabIndex={0}
        aria-label="Dado d20 em 3D: clique para rolar ou arraste para girar"
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            triggerRoll();
          }
        }}
        style={{ touchAction: 'pan-y' }}
        className="w-full h-full cursor-grab active:cursor-grabbing select-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#d4a853]"
      />

      {/* Discreet top banner for Nat 20 / Nat 1 without covering the 3D face */}
      {criticalBanner === 'nat20' && (
        <div className="pointer-events-none absolute inset-x-0 top-3.5 flex justify-center z-20">
          <span className="px-3.5 py-1 rounded-full text-[13px] font-bold tracking-[0.12em] text-[#1a1406] bg-linear-to-r from-[#f8d775] via-[#ffe8a3] to-[#f8d775] shadow-[0_0_22px_rgba(255,217,125,0.65)]">
            CRÍTICO NATURAL!
          </span>
        </div>
      )}
      {criticalBanner === 'nat1' && (
        <div className="pointer-events-none absolute inset-x-0 top-3.5 flex justify-center z-20">
          <span className="px-3.5 py-1 rounded-full text-[13px] font-bold tracking-[0.12em] text-[#fef2f2] bg-linear-to-r from-[#b91c1c] via-[#dc2626] to-[#b91c1c] border border-[#fca5a5]/60 shadow-[0_0_22px_rgba(239,68,68,0.55)]">
            FALHA CRÍTICA!
          </span>
        </div>
      )}
    </div>
  );
}
