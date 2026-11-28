/**
 * 3D Laboratory Models — Studio-Quality Procedural Three.js Assemblies
 * - Smooth horizontal laboratory workbench with etched meter ruler & walnut plinth
 * - Beveled translucent refractive ice blocks (m₁, m₂ = 2m₁, stacked m₁ + m₂)
 * - Horizontal graduated spring balance (قبان حلزوني) with live coiled helical spring,
 *   dual front+top calibrated 0–4 N faces, moving vermilion needles, and interactive brass pull ring
 * - Sculpted 3D vector arrows (Force ∑F, Acceleration a, Velocity v)
 */

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  createScaleFaceTexture,
  createBenchRulerTexture,
  createSmoothTrackTexture,
  createIceSurfaceTextures,
  createWalnutWoodTexture,
} from './textures.js';

export const BENCH_LENGTH = 10.8;
export const BENCH_DEPTH = 3.5;
export const TRACK_START_X = -4.1;
export const LANE_Z_POSITIONS = [-1.04, 0, 1.04];

export const ICE_DIMS = {
  m1: { w: 0.46, h: 0.42, d: 0.46 },
  m2: { w: 0.62, h: 0.50, d: 0.57 },
};

const HOOK_Y = 0.21;
const SCALE_BODY_W = 0.96;
const SCALE_BODY_H = 0.34;
const SCALE_BODY_D = 0.24;
const SCALE_PLATE_W = 0.88;
// Matches createScaleFaceTexture(): scaleLeft = 142/1024, scaleRight = 882/1024 -> span = 740/1024
const SCALE_TRAVEL_SPAN = SCALE_PLATE_W * (740 / 1024);

/**
 * Shared material factory so draw calls and GPU memory stay lean and cohesive.
 */
export function createSharedMaterials() {
  const { bumpMap: iceBump, roughnessMap: iceRough } = createIceSurfaceTextures();
  const scaleFaceTex = createScaleFaceTexture();
  const walnutTex = createWalnutWoodTexture();

  const iceOuter = new THREE.MeshPhysicalMaterial({
    color: 0xdff2fc,
    roughness: 0.16,
    metalness: 0.0,
    transmission: 0.66,
    ior: 1.31, // Real refractive index of water ice
    thickness: 1.15,
    attenuationColor: new THREE.Color(0x6eb5d8),
    attenuationDistance: 1.5,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
    bumpMap: iceBump,
    bumpScale: 0.008,
    roughnessMap: iceRough,
    envMapIntensity: 1.25,
  });

  const iceCore = new THREE.MeshStandardMaterial({
    color: 0xeef8fd,
    roughness: 0.55,
    metalness: 0.0,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });

  const waterFilm = new THREE.MeshPhysicalMaterial({
    color: 0xbce3f5,
    roughness: 0.04,
    metalness: 0.05,
    transparent: true,
    opacity: 0.32,
    clearcoat: 1.0,
    depthWrite: false,
  });

  const brushedAlum = new THREE.MeshStandardMaterial({
    color: 0xd8dde3,
    roughness: 0.32,
    metalness: 0.78,
    envMapIntensity: 1.0,
  });

  const darkSteel = new THREE.MeshStandardMaterial({
    color: 0x3b444f,
    roughness: 0.38,
    metalness: 0.82,
  });

  const chrome = new THREE.MeshStandardMaterial({
    color: 0xe8edf2,
    roughness: 0.14,
    metalness: 0.94,
  });

  const springWire = new THREE.MeshStandardMaterial({
    color: 0x566270,
    roughness: 0.25,
    metalness: 0.9,
  });

  const brass = new THREE.MeshStandardMaterial({
    color: 0xc2913b,
    roughness: 0.26,
    metalness: 0.86,
  });

  const brassHighlight = new THREE.MeshStandardMaterial({
    color: 0xdfa948,
    emissive: 0x6b450c,
    emissiveIntensity: 0.35,
    roughness: 0.2,
    metalness: 0.88,
  });

  const vermilionNeedle = new THREE.MeshStandardMaterial({
    color: 0xc43e26,
    roughness: 0.35,
    metalness: 0.12,
  });

  const scaleFace = new THREE.MeshStandardMaterial({
    map: scaleFaceTex,
    roughness: 0.42,
    metalness: 0.04,
  });

  const acrylicGlass = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.06,
    metalness: 0.0,
    transparent: true,
    opacity: 0.22,
    clearcoat: 1.0,
    depthWrite: false,
  });

  const walnut = new THREE.MeshStandardMaterial({
    map: walnutTex,
    roughness: 0.52,
    metalness: 0.04,
  });

  return {
    iceOuter,
    iceCore,
    waterFilm,
    brushedAlum,
    darkSteel,
    chrome,
    springWire,
    brass,
    brassHighlight,
    vermilionNeedle,
    scaleFace,
    acrylicGlass,
    walnut,
  };
}

/**
 * Create the smooth horizontal laboratory bench with interchangeable single/race track surface
 * and front etched brass/anodized meter scale.
 */
export function createLabBench(materials) {
  const group = new THREE.Group();
  group.name = 'LabBench';

  const singleTrackTex = createSmoothTrackTexture(BENCH_LENGTH, BENCH_DEPTH, TRACK_START_X, 'single', LANE_Z_POSITIONS);
  const raceTrackTex = createSmoothTrackTexture(BENCH_LENGTH, BENCH_DEPTH, TRACK_START_X, 'race', LANE_Z_POSITIONS);
  const rulerTex = createBenchRulerTexture(BENCH_LENGTH, TRACK_START_X, 6);

  const trackMat = new THREE.MeshPhysicalMaterial({
    map: singleTrackTex,
    roughness: 0.13,
    metalness: 0.08,
    clearcoat: 0.88,
    clearcoatRoughness: 0.08,
    envMapIntensity: 0.95,
  });

  // Top smooth slab (top surface precisely at y = 0)
  const slabThickness = 0.11;
  const sideMat = new THREE.MeshStandardMaterial({ color: 0x1d2630, roughness: 0.4, metalness: 0.15 });
  const slabGeo = new THREE.BoxGeometry(BENCH_LENGTH, slabThickness, BENCH_DEPTH);
  const slabMesh = new THREE.Mesh(slabGeo, [
    sideMat,
    sideMat,
    trackMat, // +Y top surface
    sideMat,
    sideMat,
    sideMat,
  ]);
  slabMesh.position.y = -slabThickness / 2;
  slabMesh.receiveShadow = true;
  group.add(slabMesh);

  // Precision meter ruler mounted cleanly along the front edge of the bench
  const rulerMat = new THREE.MeshStandardMaterial({
    map: rulerTex,
    roughness: 0.34,
    metalness: 0.38,
  });
  const rulerGeo = new THREE.PlaneGeometry(BENCH_LENGTH, 0.22);
  const rulerMesh = new THREE.Mesh(rulerGeo, rulerMat);
  rulerMesh.position.set(0, -0.105, BENCH_DEPTH / 2 + 0.045);
  rulerMesh.rotation.x = -0.32; // Slightly angled upward toward the viewer for easy reading
  group.add(rulerMesh);

  // Beveled backing behind the angled ruler
  const rulerBack = new THREE.Mesh(
    new THREE.BoxGeometry(BENCH_LENGTH, 0.20, 0.07),
    materials.brushedAlum
  );
  rulerBack.position.set(0, -0.11, BENCH_DEPTH / 2 + 0.01);
  rulerBack.rotation.x = -0.32;
  group.add(rulerBack);

  // Warm walnut wood frame underneath the smooth track
  const plinthH = 0.26;
  const plinth = new THREE.Mesh(
    new RoundedBoxGeometry(BENCH_LENGTH + 0.12, plinthH, BENCH_DEPTH + 0.12, 3, 0.03),
    materials.walnut
  );
  plinth.position.y = -slabThickness - plinthH / 2 + 0.01;
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  group.add(plinth);

  // Four sturdy laboratory steel pedestal legs
  const legGeo = new THREE.CylinderGeometry(0.08, 0.09, 2.2, 20);
  const legPositions = [
    [-BENCH_LENGTH / 2 + 0.65, -slabThickness - plinthH - 1.08, -BENCH_DEPTH / 2 + 0.45],
    [BENCH_LENGTH / 2 - 0.65, -slabThickness - plinthH - 1.08, -BENCH_DEPTH / 2 + 0.45],
    [-BENCH_LENGTH / 2 + 0.65, -slabThickness - plinthH - 1.08, BENCH_DEPTH / 2 - 0.45],
    [BENCH_LENGTH / 2 - 0.65, -slabThickness - plinthH - 1.08, BENCH_DEPTH / 2 - 0.45],
  ];
  for (const [lx, ly, lz] of legPositions) {
    const leg = new THREE.Mesh(legGeo, materials.darkSteel);
    leg.position.set(lx, ly, lz);
    group.add(leg);
  }

  // Soft studio floor plane far beneath the bench to ground the room
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(42, 42),
    new THREE.MeshStandardMaterial({ color: 0xe6e2d8, roughness: 0.94, metalness: 0.0 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -2.55;
  floor.receiveShadow = true;
  group.add(floor);

  // Subtle brass start-line rail pins at x = TRACK_START_X
  const startPinGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.06, 12);
  for (const pz of [-BENCH_DEPTH / 2 + 0.12, BENCH_DEPTH / 2 - 0.12]) {
    const pin = new THREE.Mesh(startPinGeo, materials.brass);
    pin.position.set(TRACK_START_X, 0.03, pz);
    group.add(pin);
  }

  // Subtle cushioned steel/rubber end-stop bar at the far right of the bench (past 6m + dynamometer)
  const bumper = new THREE.Mesh(
    new RoundedBoxGeometry(0.10, 0.16, BENCH_DEPTH - 0.36, 3, 0.03),
    materials.darkSteel
  );
  bumper.position.set(BENCH_LENGTH / 2 - 0.16, 0.08, 0);
  bumper.castShadow = true;
  bumper.receiveShadow = true;
  group.add(bumper);

  return {
    group,
    setMode(mode) {
      trackMat.map = mode === 'race' ? raceTrackTex : singleTrackTex;
      trackMat.needsUpdate = true;
    },
  };
}

/**
 * Create a realistic beveled translucent ice cube with internal frost core,
 * micro air bubbles, thin glistening melt film, and optional stainless pull anchor loop.
 */
export function createIceBlock(dims, materials, { withAnchor = true } = {}) {
  const group = new THREE.Group();

  // Outer beveled crystalline ice cube
  const outerGeo = new RoundedBoxGeometry(dims.w, dims.h, dims.d, 4, 0.045);
  const outerMesh = new THREE.Mesh(outerGeo, materials.iceOuter);
  outerMesh.position.y = dims.h / 2;
  outerMesh.castShadow = true;
  outerMesh.receiveShadow = true;
  group.add(outerMesh);

  // Subtle internal frozen frost core (gives believable ice depth)
  const coreGeo = new RoundedBoxGeometry(dims.w * 0.62, dims.h * 0.56, dims.d * 0.62, 3, 0.06);
  const coreMesh = new THREE.Mesh(coreGeo, materials.iceCore);
  coreMesh.position.y = dims.h * 0.5;
  group.add(coreMesh);

  // Tiny trapped air micro-bubbles inside the ice block
  const bubbleGeo = new THREE.SphereGeometry(0.014, 8, 8);
  const bubbleOffsets = [
    [-0.18, 0.45, 0.12],
    [0.14, 0.62, -0.10],
    [-0.06, 0.32, -0.15],
    [0.10, 0.40, 0.16],
    [-0.14, 0.68, 0.04],
    [0.04, 0.54, 0.02],
  ];
  for (const [bx, by, bz] of bubbleOffsets) {
    const b = new THREE.Mesh(bubbleGeo, materials.iceCore);
    b.position.set(bx * dims.w, by * dims.h, bz * dims.d);
    b.scale.setScalar(0.65 + Math.abs(bx) * 2.2);
    group.add(b);
  }

  // Thin wet glistening contact film on the smooth surface
  const filmGeo = new THREE.PlaneGeometry(dims.w * 1.12, dims.d * 1.12);
  const filmMesh = new THREE.Mesh(filmGeo, materials.waterFilm);
  filmMesh.rotation.x = -Math.PI / 2;
  filmMesh.position.y = 0.002;
  group.add(filmMesh);

  // Embedded stainless-steel anchor eye-bolt on the right (+X) face
  if (withAnchor) {
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.042, 0.024, 16),
      materials.chrome
    );
    collar.rotation.z = Math.PI / 2;
    collar.position.set(dims.w / 2 + 0.005, HOOK_Y, 0);
    group.add(collar);

    const eyeRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.038, 0.011, 10, 20),
      materials.chrome
    );
    eyeRing.position.set(dims.w / 2 + 0.042, HOOK_Y, 0);
    group.add(eyeRing);
  }

  return group;
}

/**
 * Build a genuine 3D helical spring geometry oriented along +X from x=0 to x=baseLength.
 */
function createHelicalSpringGeometry(baseLength = 0.36, radius = 0.034, turns = 10, wireRadius = 0.0075) {
  const points = [];
  const samples = turns * 18;
  for (let i = 0; i <= samples; i++) {
    const u = i / samples;
    const angle = u * turns * Math.PI * 2;
    const x = u * baseLength;
    const y = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    points.push(new THREE.Vector3(x, y, z));
  }
  const curve = new THREE.CatmullRomCurve3(points);
  return new THREE.TubeGeometry(curve, samples, wireRadius, 8, false);
}

/**
 * Create the horizontal calibrated Spring Balance (قبان حلزوني) with:
 * - Brushed aluminum beveled casing
 * - Front AND top graduated 0–4 N scale plates (clearly readable from every camera angle)
 * - Live coiled helical spring stretching proportionally to force
 * - Moving vermilion pointer needles calibrated accurately to 0–4 N
 * - Left coupling hook + right interactive brass pull ring
 */
export function createSpringBalance(materials) {
  const group = new THREE.Group();
  group.name = 'SpringBalance';

  // Housing positioned so its local origin (x=0) is at the left hook coupling point
  const leftHookSpan = 0.14;
  const bodyCenterX = leftHookSpan + SCALE_BODY_W / 2;

  // Left chrome coupling rod & C-hook connecting to the ice block's anchor eye
  const leftLink = new THREE.Mesh(
    new THREE.CylinderGeometry(0.011, 0.011, leftHookSpan, 12),
    materials.chrome
  );
  leftLink.rotation.z = Math.PI / 2;
  leftLink.position.set(leftHookSpan / 2, HOOK_Y, 0);
  group.add(leftLink);

  const leftHook = new THREE.Mesh(
    new THREE.TorusGeometry(0.036, 0.011, 10, 18, Math.PI * 1.45),
    materials.chrome
  );
  leftHook.position.set(-0.005, HOOK_Y, 0);
  leftHook.rotation.z = Math.PI * 0.25;
  group.add(leftHook);

  // Main beveled aluminum casing
  const body = new THREE.Mesh(
    new RoundedBoxGeometry(SCALE_BODY_W, SCALE_BODY_H, SCALE_BODY_D, 4, 0.035),
    materials.brushedAlum
  );
  body.position.set(bodyCenterX, HOOK_Y, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Dark aluminum end caps
  const capGeo = new RoundedBoxGeometry(0.045, SCALE_BODY_H * 0.92, SCALE_BODY_D * 0.94, 2, 0.012);
  const leftCap = new THREE.Mesh(capGeo, materials.darkSteel);
  leftCap.position.set(leftHookSpan + 0.015, HOOK_Y, 0);
  group.add(leftCap);

  const rightCap = new THREE.Mesh(capGeo, materials.darkSteel);
  rightCap.position.set(leftHookSpan + SCALE_BODY_W - 0.015, HOOK_Y, 0);
  group.add(rightCap);

  // Front graduated scale face (+Z)
  const frontFace = new THREE.Mesh(
    new THREE.PlaneGeometry(SCALE_PLATE_W, SCALE_BODY_H * 0.84),
    materials.scaleFace
  );
  frontFace.position.set(bodyCenterX, HOOK_Y, SCALE_BODY_D / 2 + 0.003);
  group.add(frontFace);

  // Back graduated scale face (-Z) so orbiting behind the bench still looks clean
  const backFace = new THREE.Mesh(
    new THREE.PlaneGeometry(SCALE_PLATE_W, SCALE_BODY_H * 0.84),
    materials.scaleFace
  );
  backFace.position.set(bodyCenterX, HOOK_Y, -SCALE_BODY_D / 2 - 0.003);
  backFace.rotation.y = Math.PI;
  group.add(backFace);

  // Top graduated scale face (+Y) so top-down race view clearly shows the needle at 2 N!
  const topFace = new THREE.Mesh(
    new THREE.PlaneGeometry(SCALE_PLATE_W, SCALE_BODY_D * 0.82),
    materials.scaleFace
  );
  topFace.position.set(bodyCenterX, HOOK_Y + SCALE_BODY_H / 2 + 0.003, 0);
  topFace.rotation.x = -Math.PI / 2;
  group.add(topFace);

  // Protective clear acrylic cover over the front face (sits cleanly outside the recessed spring & needle)
  const frontGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(SCALE_PLATE_W + 0.02, SCALE_BODY_H * 0.88),
    materials.acrylicGlass
  );
  frontGlass.position.set(bodyCenterX, HOOK_Y, SCALE_BODY_D / 2 + 0.033);
  group.add(frontGlass);

  // Visible 3D helical spring seated neatly inside the horizontal scale slot (y = HOOK_Y - 0.035)
  const slotCenterY = HOOK_Y - 0.035;
  const springAnchorX = bodyCenterX - SCALE_TRAVEL_SPAN / 2 - 0.045;
  const baseSpringLen = 0.24;
  const springMesh = new THREE.Mesh(
    createHelicalSpringGeometry(baseSpringLen, 0.0135, 12, 0.0036),
    materials.springWire
  );
  springMesh.position.set(springAnchorX, slotCenterY, SCALE_BODY_D / 2 + 0.017);
  group.add(springMesh);

  // Moving indicator assembly: front vermilion pointer (reaches ticks without covering digits), top bar & brass pull ring
  const zeroX = bodyCenterX - SCALE_TRAVEL_SPAN / 2;

  const frontNeedle = new THREE.Group();
  const needleCollar = new THREE.Mesh(
    new THREE.BoxGeometry(0.022, 0.032, 0.016),
    materials.vermilionNeedle
  );
  needleCollar.position.y = 0;
  frontNeedle.add(needleCollar);

  const needleTip = new THREE.Mesh(
    new THREE.ConeGeometry(0.018, 0.046, 4),
    materials.vermilionNeedle
  );
  needleTip.position.y = 0.034;
  needleTip.rotation.y = Math.PI / 4;
  frontNeedle.add(needleTip);
  frontNeedle.position.set(zeroX, slotCenterY, SCALE_BODY_D / 2 + 0.017);
  group.add(frontNeedle);

  const topNeedle = new THREE.Mesh(
    new THREE.BoxGeometry(0.024, 0.016, SCALE_BODY_D * 0.72),
    materials.vermilionNeedle
  );
  topNeedle.position.set(zeroX, HOOK_Y + SCALE_BODY_H / 2 + 0.012, 0);
  group.add(topNeedle);

  // Right sliding drawbar + interactive brass pull ring
  const pullAssembly = new THREE.Group();
  const drawbarBaseX = leftHookSpan + SCALE_BODY_W;

  const drawbar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.013, 0.013, 0.42, 12),
    materials.chrome
  );
  drawbar.rotation.z = Math.PI / 2;
  drawbar.position.set(drawbarBaseX - 0.08, HOOK_Y, 0);
  pullAssembly.add(drawbar);

  const pullRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.072, 0.019, 14, 28),
    materials.brass
  );
  pullRing.position.set(drawbarBaseX + 0.19, HOOK_Y, 0);
  pullRing.castShadow = true;
  pullRing.userData.isPullHandle = true;
  pullAssembly.add(pullRing);

  // Generous invisible raycast hit-sphere around the brass pull ring so desktop grabbing feels effortless
  const hitTarget = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 12, 12),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitTarget.position.copy(pullRing.position);
  hitTarget.userData.isPullHandle = true;
  pullAssembly.add(hitTarget);

  group.add(pullAssembly);

  let currentForce = 0;

  function setForceReading(forceN) {
    currentForce = Math.max(0, Math.min(4.2, forceN));
    const ratio = currentForce / 4.0;
    const pointerX = zeroX + ratio * SCALE_TRAVEL_SPAN;

    frontNeedle.position.x = pointerX;
    topNeedle.position.x = pointerX;

    // Stretch coiled spring smoothly from springAnchorX right up to the moving pointer
    const stretchedLen = Math.max(0.08, pointerX - springAnchorX);
    springMesh.scale.x = stretchedLen / baseSpringLen;

    // Slide the brass pull ring outward proportionally to spring elongation
    const pullOffset = ratio * 0.24;
    pullAssembly.position.x = pullOffset;
  }

  function setHandleHighlight(active) {
    pullRing.material = active ? materials.brassHighlight : materials.brass;
    const s = active ? 1.12 : 1.0;
    pullRing.scale.setScalar(s);
  }

  function getPullRingWorldPos(target = new THREE.Vector3()) {
    pullRing.getWorldPosition(target);
    return target;
  }

  function getCenterWorldPos(target = new THREE.Vector3()) {
    body.getWorldPosition(target);
    return target;
  }

  // Initialize cleanly at 0 N
  setForceReading(0);

  return {
    group,
    hitTarget,
    pullRing,
    setForceReading,
    setHandleHighlight,
    getPullRingWorldPos,
    getCenterWorldPos,
    getForceReading: () => currentForce,
    getRightTipLocalX: () => drawbarBaseX + 0.27 + (currentForce / 4.0) * 0.24,
  };
}

/**
 * Create a clean sculpted 3D vector arrow pointing along +X with non-distorting cone tip.
 */
export function createVectorArrow(colorHex, { shaftRadius = 0.022, headRadius = 0.058, headLength = 0.16 } = {}) {
  const group = new THREE.Group();

  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.34,
    metalness: 0.14,
  });

  const originCap = new THREE.Mesh(new THREE.SphereGeometry(shaftRadius * 1.15, 12, 12), mat);
  group.add(originCap);

  const shaftGeo = new THREE.CylinderGeometry(shaftRadius, shaftRadius, 1, 14);
  shaftGeo.rotateZ(-Math.PI / 2);
  shaftGeo.translate(0.5, 0, 0); // Spans [0, 1] along +X
  const shaft = new THREE.Mesh(shaftGeo, mat);
  shaft.castShadow = true;
  group.add(shaft);

  const headGeo = new THREE.ConeGeometry(headRadius, headLength, 16);
  headGeo.rotateZ(-Math.PI / 2);
  headGeo.translate(headLength / 2, 0, 0);
  const head = new THREE.Mesh(headGeo, mat);
  head.castShadow = true;
  group.add(head);

  let currentLen = 0;

  function setLength(length) {
    currentLen = Math.max(0, length);
    if (currentLen < 0.04) {
      group.visible = false;
      return;
    }
    group.visible = true;
    const effHead = Math.min(headLength, currentLen * 0.45);
    const shaftLen = Math.max(0.01, currentLen - effHead);
    shaft.scale.set(shaftLen, 1, 1);
    head.scale.set(effHead / headLength, 1, 1);
    head.position.x = shaftLen;
  }

  return {
    group,
    setLength,
    getTipLocalX: () => currentLen,
  };
}

/**
 * Build a complete experiment rig (ice block(s) + coupled spring balance + 3 physics vectors)
 * for case 'a' (m₁), 'b' (m₂ = 2m₁), or 'c' (m₁ stacked on m₂ = 3m₁).
 */
export function createExperimentRig(caseId, materials) {
  const root = new THREE.Group();
  root.name = `Rig_${caseId}`;

  const blockGroup = new THREE.Group();
  root.add(blockGroup);

  let bottomDims = ICE_DIMS.m1;
  let topBlock = null;
  let topRestY = 0;
  let totalHeight = ICE_DIMS.m1.h;

  if (caseId === 'a') {
    bottomDims = ICE_DIMS.m1;
    const m1 = createIceBlock(ICE_DIMS.m1, materials, { withAnchor: true });
    blockGroup.add(m1);
    totalHeight = ICE_DIMS.m1.h;
  } else if (caseId === 'b') {
    bottomDims = ICE_DIMS.m2;
    const m2 = createIceBlock(ICE_DIMS.m2, materials, { withAnchor: true });
    blockGroup.add(m2);
    totalHeight = ICE_DIMS.m2.h;
  } else {
    bottomDims = ICE_DIMS.m2;
    const m2 = createIceBlock(ICE_DIMS.m2, materials, { withAnchor: true });
    blockGroup.add(m2);

    topBlock = createIceBlock(ICE_DIMS.m1, materials, { withAnchor: false });
    topRestY = ICE_DIMS.m2.h;
    topBlock.position.y = topRestY;
    blockGroup.add(topBlock);
    totalHeight = ICE_DIMS.m2.h + ICE_DIMS.m1.h;
  }

  // Couple the spring balance cleanly to the right anchor eye-bolt of the bottom ice block
  const springBalance = createSpringBalance(materials);
  const hookAttachX = bottomDims.w / 2 + 0.055;
  springBalance.group.position.x = hookAttachX;
  root.add(springBalance.group);

  // Sculpted 3D physics vectors
  const forceArrow = createVectorArrow(0xc43e26, { shaftRadius: 0.022, headRadius: 0.058, headLength: 0.16 });
  const accelArrow = createVectorArrow(0x19569a, { shaftRadius: 0.020, headRadius: 0.054, headLength: 0.15 });
  const velArrow = createVectorArrow(0x0f766e, { shaftRadius: 0.017, headRadius: 0.046, headLength: 0.13 });

  root.add(forceArrow.group);
  root.add(accelArrow.group);
  root.add(velArrow.group);

  let stackDropProgress = 1;

  function triggerStackAnimation() {
    if (topBlock) {
      stackDropProgress = 0;
      topBlock.position.y = topRestY + 0.52;
    }
  }

  function updateStackAnimation(dt) {
    if (topBlock && stackDropProgress < 1) {
      stackDropProgress = Math.min(1, stackDropProgress + dt * 3.4);
      // Smooth ease-out landing onto m₂
      const eased = 1 - Math.pow(1 - stackDropProgress, 3);
      topBlock.position.y = topRestY + (1 - eased) * 0.52;
    }
  }

  function updateVisuals({
    xMeters,
    forceReadingN,
    accelVal,
    velVal,
    showForce,
    showAccel,
    showVel,
    isPulling,
  }) {
    root.position.x = TRACK_START_X + xMeters;
    springBalance.setForceReading(forceReadingN);

    // Force vector extends right from the brass pull ring
    const forceStartX = hookAttachX + springBalance.getRightTipLocalX() + 0.04;
    forceArrow.group.position.set(forceStartX, HOOK_Y, 0);
    const forceVisualLen = showForce && forceReadingN > 0.05 ? 0.28 + forceReadingN * 0.22 : 0;
    forceArrow.setLength(forceVisualLen);

    // Acceleration vector floats cleanly above the spring balance (mirrors Fig. 16 layout!)
    const accelStartX = hookAttachX + 0.24;
    const accelY = Math.max(0.60, totalHeight * 0.72 + 0.22);
    accelArrow.group.position.set(accelStartX, accelY, 0);
    // Strict proportionality to acceleration: 2 m/s² -> 0.88 units, 1 m/s² -> 0.44 units, 0.67 m/s² -> 0.293 units
    const accelVisualLen = showAccel && isPulling && accelVal > 0.01 ? accelVal * 0.44 : 0;
    accelArrow.setLength(accelVisualLen);

    // Velocity vector grows cleanly from 0 above the ice block
    const velY = totalHeight + 0.24;
    velArrow.group.position.set(0, velY, 0);
    const velVisualLen = showVel && velVal > 0.04 ? Math.min(1.85, velVal * 0.26) : 0;
    velArrow.setLength(velVisualLen);
  }

  /**
   * Key 3D anchor positions in world coordinates for crisp 2D-projected HTML labels.
   */
  function getLabelAnchors() {
    root.updateMatrixWorld(true);
    const blockAnchor = new THREE.Vector3(0, totalHeight + 0.10, 0).applyMatrix4(root.matrixWorld);
    const forceAnchor = new THREE.Vector3(
      forceArrow.group.position.x + Math.max(0.28, forceArrow.getTipLocalX() * 0.55),
      HOOK_Y + 0.16,
      0
    ).applyMatrix4(root.matrixWorld);
    const accelAnchor = new THREE.Vector3(
      accelArrow.group.position.x + Math.max(0.22, accelArrow.getTipLocalX() * 0.5),
      accelArrow.group.position.y + 0.14,
      0
    ).applyMatrix4(root.matrixWorld);
    const velAnchor = new THREE.Vector3(
      Math.max(0.18, velArrow.getTipLocalX() * 0.55),
      velArrow.group.position.y + 0.13,
      0
    ).applyMatrix4(root.matrixWorld);

    return { blockAnchor, forceAnchor, accelAnchor, velAnchor };
  }

  return {
    caseId,
    root,
    springBalance,
    forceArrow,
    accelArrow,
    velArrow,
    totalHeight,
    triggerStackAnimation,
    updateStackAnimation,
    updateVisuals,
    getLabelAnchors,
  };
}
