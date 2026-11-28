/**
 * Procedural High-DPI Canvas Textures for the 3D Physics Workbench
 * Zero external bitmap dependencies; crisp typography and realistic PBR micro-detail.
 */

import * as THREE from 'three';

/**
 * Deterministic lightweight hash for repeatable procedural ice/wood grain.
 */
function hash2(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/**
 * High-resolution graduated scale plate for the horizontal spring balance (0–4 N).
 * Matches the textbook dynamometer layout (0, 1, 2, 3, 4) with clean vernier ticks.
 */
export function createScaleFaceTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');

  // Enamel ivory plate background
  const bgGrad = ctx.createLinearGradient(0, 0, 0, canvas.height);
  bgGrad.addColorStop(0, '#f8f6f0');
  bgGrad.addColorStop(0.5, '#ffffff');
  bgGrad.addColorStop(1, '#eeeae0');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle recessed border line
  ctx.strokeStyle = '#c8c1b2';
  ctx.lineWidth = 6;
  ctx.strokeRect(18, 18, canvas.width - 36, canvas.height - 36);

  // Inner horizontal slot shadow where the red pointer needle glides
  const slotX = 110;
  const slotW = 804;
  const slotY = 212;
  const slotH = 54;

  ctx.fillStyle = '#d7d1c4';
  ctx.beginPath();
  ctx.roundRect(slotX - 10, slotY, slotW + 20, slotH, 27);
  ctx.fill();

  const innerSlotGrad = ctx.createLinearGradient(0, slotY, 0, slotY + slotH);
  innerSlotGrad.addColorStop(0, '#8d877c');
  innerSlotGrad.addColorStop(0.35, '#bbb5a8');
  innerSlotGrad.addColorStop(1, '#e6e2d8');
  ctx.fillStyle = innerSlotGrad;
  ctx.beginPath();
  ctx.roundRect(slotX - 4, slotY + 5, slotW + 8, slotH - 10, 22);
  ctx.fill();

  // Graduated tick marks: 0 to 4 N mapped linearly across [slotX + 32, slotX + slotW - 32]
  const scaleLeft = slotX + 32;
  const scaleRight = slotX + slotW - 32;
  const scaleSpan = scaleRight - scaleLeft;
  const maxN = 4;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  for (let i = 0; i <= maxN * 10; i++) {
    const val = i / 10;
    const x = scaleLeft + (val / maxN) * scaleSpan;
    const isMajor = i % 10 === 0;
    const isHalf = i % 5 === 0 && !isMajor;

    ctx.strokeStyle = isMajor ? '#17202a' : isHalf ? '#3c4a59' : '#85909c';
    ctx.lineWidth = isMajor ? 5 : isHalf ? 3.5 : 2;

    const tickTop = isMajor ? 142 : isHalf ? 158 : 172;
    const tickBottom = 200;

    ctx.beginPath();
    ctx.moveTo(x, tickTop);
    ctx.lineTo(x, tickBottom);
    ctx.stroke();

    // Also short lower reference ticks below the slot for major & half marks
    if (isMajor || isHalf) {
      ctx.beginPath();
      ctx.moveTo(x, slotY + slotH + 10);
      ctx.lineTo(x, slotY + slotH + (isMajor ? 34 : 22));
      ctx.stroke();
    }

    if (isMajor) {
      ctx.fillStyle = '#17202a';
      ctx.font = '700 58px "IBM Plex Mono", Consolas, monospace';
      ctx.fillText(String(val), x, 122);
    }
  }

  // Unit & instrument engraved labels
  ctx.fillStyle = '#c43e26';
  ctx.font = '700 36px "IBM Plex Mono", Consolas, monospace';
  ctx.textAlign = 'right';
  ctx.fillText('N', canvas.width - 44, 92);

  ctx.fillStyle = '#5b6775';
  ctx.font = '600 28px "IBM Plex Sans Arabic", Tahoma, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('∑F', 46, 90);

  ctx.fillStyle = '#6f7c8a';
  ctx.font = '600 26px "IBM Plex Sans Arabic", Tahoma, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('قبان حلزوني · Newton Dynamometer', canvas.width / 2, 344);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Precision meter ruler strip along the front edge of the smooth lab bench.
 * Maps world coordinates cleanly across the bench width (total bench span = 9.0 m,
 * with x = 0 m at world offset startX and x = 6 m at startX + 6).
 */
export function createBenchRulerTexture(benchLengthWorld, trackStartOffsetWorld, trackLengthM = 6) {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');

  // Anodized brushed aluminum/champagne ruler bar
  const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
  grad.addColorStop(0, '#e3dfd5');
  grad.addColorStop(0.5, '#f2efe7');
  grad.addColorStop(1, '#cfc8b8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Fine hairline border
  ctx.fillStyle = '#b4ab97';
  ctx.fillRect(0, 0, canvas.width, 4);
  ctx.fillRect(0, canvas.height - 4, canvas.width, 4);

  const worldToU = (worldX) => (worldX + benchLengthWorld / 2) / benchLengthWorld;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Draw ticks from 0.0 m to 6.5 m in 0.1 m increments
  for (let i = 0; i <= 65; i++) {
    const meters = i / 10;
    const worldX = trackStartOffsetWorld + meters;
    const px = worldToU(worldX) * canvas.width;
    const isMajor = i % 10 === 0;
    const isHalf = i % 5 === 0 && !isMajor;

    ctx.strokeStyle = isMajor ? '#17202a' : isHalf ? '#4d5b6b' : '#8d969f';
    ctx.lineWidth = isMajor ? 4 : isHalf ? 2.5 : 1.5;

    const tickLen = isMajor ? 46 : isHalf ? 30 : 18;
    ctx.beginPath();
    ctx.moveTo(px, 6);
    ctx.lineTo(px, 6 + tickLen);
    ctx.stroke();

    if (isMajor && meters <= trackLengthM) {
      ctx.fillStyle = '#17202a';
      ctx.font = '700 40px "IBM Plex Mono", Consolas, monospace';
      ctx.fillText(`${meters}m`, px, 94);

      // Subtle ratio cues for the 3-mass race endpoints (2m = 1/3, 3m = 1/2, 6m = 1)
      if (meters === 2) {
        ctx.fillStyle = '#0f766e';
        ctx.font = '700 24px "IBM Plex Mono", Consolas, monospace';
        ctx.fillText('⅓ (c)', px, 134);
      } else if (meters === 3) {
        ctx.fillStyle = '#b36b19';
        ctx.font = '700 24px "IBM Plex Mono", Consolas, monospace';
        ctx.fillText('½ (b)', px, 134);
      } else if (meters === 6) {
        ctx.fillStyle = '#19569a';
        ctx.font = '700 24px "IBM Plex Mono", Consolas, monospace';
        ctx.fillText('1× (a)', px, 134);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Smooth dark laboratory slate-acrylic surface texture with crisp etched meter lines
 * and either single-track or 3-lane race guides.
 */
export function createSmoothTrackTexture(
  benchLengthWorld,
  benchDepthWorld,
  trackStartOffsetWorld,
  mode = 'single',
  laneZPositions = [-0.96, 0, 0.96]
) {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 768;
  const ctx = canvas.getContext('2d');

  // Rich polished slate-graphite laboratory tabletop (gives translucent ice strong visual pop)
  const baseGrad = ctx.createLinearGradient(0, 0, 0, canvas.height);
  baseGrad.addColorStop(0, '#2a3542');
  baseGrad.addColorStop(0.5, '#232e3a');
  baseGrad.addColorStop(1, '#1e2833');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle horizontal polish sheen striations (ultra-smooth low-friction surface cue)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.015)';
  for (let i = 0; i < 42; i++) {
    const y = (i / 42) * canvas.height;
    ctx.fillRect(0, y, canvas.width, 3);
  }

  const worldToU = (worldX) => ((worldX + benchLengthWorld / 2) / benchLengthWorld) * canvas.width;
  const worldToV = (worldZ) => ((worldZ + benchDepthWorld / 2) / benchDepthWorld) * canvas.height;

  // Etched meter lines (0 m through 6 m)
  for (let m = 0; m <= 6; m++) {
    const px = worldToU(trackStartOffsetWorld + m);
    const isStart = m === 0;
    const isFinish = m === 6;
    const isRatioMark = m === 2 || m === 3;

    ctx.strokeStyle = isStart
      ? 'rgba(229, 184, 105, 0.85)'
      : isFinish
      ? 'rgba(133, 184, 240, 0.72)'
      : isRatioMark && mode === 'race'
      ? 'rgba(229, 236, 244, 0.30)'
      : 'rgba(255, 255, 255, 0.11)';

    ctx.lineWidth = isStart || isFinish ? 5 : 2;
    ctx.setLineDash(isStart || isFinish ? [] : [10, 10]);
    ctx.beginPath();
    ctx.moveTo(px, 34);
    ctx.lineTo(px, canvas.height - 34);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Half-meter subtle guides
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
  ctx.lineWidth = 1.5;
  for (let m = 0.5; m < 6; m += 1) {
    const px = worldToU(trackStartOffsetWorld + m);
    ctx.beginPath();
    ctx.moveTo(px, 46);
    ctx.lineTo(px, canvas.height - 46);
    ctx.stroke();
  }

  // Lane markings
  if (mode === 'race') {
    const laneNames = [
      { label: '(a) m₁', color: 'rgba(104, 168, 238, 0.85)', z: laneZPositions[0] },
      { label: '(b) m₂ = 2m₁', color: 'rgba(235, 173, 98, 0.88)', z: laneZPositions[1] },
      { label: '(c) m₁ + m₂ = 3m₁', color: 'rgba(84, 200, 188, 0.85)', z: laneZPositions[2] },
    ];

    // Divider lines between lanes
    const div1 = worldToV((laneZPositions[0] + laneZPositions[1]) / 2);
    const div2 = worldToV((laneZPositions[1] + laneZPositions[2]) / 2);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.lineWidth = 3;
    for (const dy of [div1, div2]) {
      ctx.beginPath();
      ctx.moveTo(56, dy);
      ctx.lineTo(canvas.width - 56, dy);
      ctx.stroke();
    }

    // Subtle centerline track highlights & lane badges left of the start line
    const badgeX = worldToU(trackStartOffsetWorld - 0.52);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const lane of laneNames) {
      const py = worldToV(lane.z);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.025)';
      ctx.fillRect(worldToU(trackStartOffsetWorld), py - 70, worldToU(trackStartOffsetWorld + 6) - worldToU(trackStartOffsetWorld), 140);

      ctx.fillStyle = lane.color;
      ctx.font = '700 28px "IBM Plex Mono", Consolas, monospace';
      ctx.fillText(lane.label, badgeX, py);
    }
  } else {
    // Single centered smooth track lane guide
    const centerY = worldToV(0);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.025)';
    ctx.fillRect(
      worldToU(trackStartOffsetWorld - 0.6),
      centerY - 125,
      worldToU(trackStartOffsetWorld + 6.4) - worldToU(trackStartOffsetWorld - 0.6),
      250
    );

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(worldToU(trackStartOffsetWorld - 0.6), centerY - 125);
    ctx.lineTo(worldToU(trackStartOffsetWorld + 6.4), centerY - 125);
    ctx.moveTo(worldToU(trackStartOffsetWorld - 0.6), centerY + 125);
    ctx.lineTo(worldToU(trackStartOffsetWorld + 6.4), centerY + 125);
    ctx.stroke();

    // Subtle center directional axis
    ctx.strokeStyle = 'rgba(229, 184, 105, 0.16)';
    ctx.lineWidth = 2;
    ctx.setLineDash([16, 14]);
    ctx.beginPath();
    ctx.moveTo(worldToU(trackStartOffsetWorld), centerY);
    ctx.lineTo(worldToU(trackStartOffsetWorld + 6.2), centerY);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Subtle inscribed "سطح أفقي أملس (عديم الاحتكاك)" watermark near top-right corner of the bench
  ctx.fillStyle = 'rgba(235, 240, 246, 0.28)';
  ctx.font = '600 24px "IBM Plex Sans Arabic", Tahoma, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('سطح أفقي أملس · احتكاك مهمل', canvas.width - 78, 72);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Paired procedural frost/crystal bump and roughness textures for realistic ice cubes.
 */
export function createIceSurfaceTextures() {
  const size = 512;
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rctx = roughCanvas.getContext('2d');

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  rctx.fillStyle = '#2d2d2d'; // Base glossy wet ice (low roughness)
  rctx.fillRect(0, 0, size, size);

  // Soft cloudy frost patches
  for (let i = 0; i < 85; i++) {
    const x = hash2(i, 1.3) * size;
    const y = hash2(i, 5.7) * size;
    const r = 24 + hash2(i, 9.1) * 78;
    const alpha = 0.04 + hash2(i, 13.4) * 0.09;

    const grad = bctx.createRadialGradient(x, y, 2, x, y, r);
    grad.addColorStop(0, `rgba(215, 215, 215, ${alpha})`);
    grad.addColorStop(1, 'rgba(128, 128, 128, 0)');
    bctx.fillStyle = grad;
    bctx.beginPath();
    bctx.arc(x, y, r, 0, Math.PI * 2);
    bctx.fill();

    const rGrad = rctx.createRadialGradient(x, y, 2, x, y, r);
    rGrad.addColorStop(0, `rgba(110, 110, 110, ${alpha * 1.4})`);
    rGrad.addColorStop(1, 'rgba(45, 45, 45, 0)');
    rctx.fillStyle = rGrad;
    rctx.beginPath();
    rctx.arc(x, y, r, 0, Math.PI * 2);
    rctx.fill();
  }

  // Delicate internal freeze crystal veins
  bctx.lineWidth = 1.4;
  for (let i = 0; i < 40; i++) {
    const x1 = hash2(i, 21.1) * size;
    const y1 = hash2(i, 25.2) * size;
    const angle = hash2(i, 29.7) * Math.PI * 2;
    const len = 30 + hash2(i, 33.3) * 110;
    const x2 = x1 + Math.cos(angle) * len;
    const y2 = y1 + Math.sin(angle) * len;

    bctx.strokeStyle = 'rgba(235, 235, 235, 0.18)';
    bctx.beginPath();
    bctx.moveTo(x1, y1);
    bctx.lineTo(x2, y2);
    bctx.stroke();

    rctx.strokeStyle = 'rgba(135, 135, 135, 0.22)';
    rctx.beginPath();
    rctx.moveTo(x1, y1);
    rctx.lineTo(x2, y2);
    rctx.stroke();
  }

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;

  return { bumpMap, roughnessMap };
}

/**
 * Warm laboratory walnut/oak trim texture for the workbench frame.
 */
export function createWalnutWoodTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#6d4c33';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  for (let y = 0; y < canvas.height; y += 2) {
    const wave = Math.sin(y * 0.08) * 10 + (hash2(y, 2.5) - 0.5) * 14;
    const shade = Math.round(92 + wave);
    ctx.fillStyle = `rgb(${shade + 16}, ${Math.round((shade + 16) * 0.69)}, ${Math.round((shade + 16) * 0.46)})`;
    ctx.fillRect(0, y, canvas.width, 2);
  }

  // Subtle dark wood pores
  ctx.fillStyle = 'rgba(40, 24, 12, 0.14)';
  for (let i = 0; i < 120; i++) {
    const x = hash2(i, 7.1) * canvas.width;
    const y = hash2(i, 8.9) * canvas.height;
    const w = 24 + hash2(i, 10.2) * 80;
    ctx.fillRect(x, y, w, 1.5);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  return tex;
}
