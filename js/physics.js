/**
 * Physics Kernel — Activity 2 (Newton's Second Law: a ∝ 1/m at constant ΣF)
 * Iraqi 5th Scientific Physics Textbook (Pages 63–64)
 *
 * Units: SI (m in kg, F in N, a in m/s², v in m/s, x in m, t in s)
 */

export const TRACK_LENGTH_M = 6.0;
export const BASE_MASS_KG = 1.0; // m₁ = 1 kg (so m₂ = 2m₁ = 2 kg, m₁ + m₂ = 3m₁ = 3 kg)
export const DEFAULT_FORCE_N = 2.0; // Matches textbook Fig. (16) dynamometer needle pointing to 2
export const MIN_FORCE_N = 1.0;
export const MAX_FORCE_N = 4.0;
export const STROBE_INTERVAL_S = 0.5;

export const ACTIVITY_CASES = Object.freeze({
  a: {
    id: 'a',
    figureLabel: '(a)',
    arabicName: 'المكعب الأول',
    symbol: 'm₁',
    massMultiplier: 1,
    massKg: BASE_MASS_KG * 1,
    accelSymbol: 'a₁',
    relationText: 'a₁',
    ratioFraction: '1',
    ratioPercent: 100,
    colorHex: '#19569a',
    colorInt: 0x19569a,
    stepSummary: 'سحب مكعب الثلج (m₁) بقوة أفقية ثابتة ∑F فيتحرك بتعجيل a₁.',
  },
  b: {
    id: 'b',
    figureLabel: '(b)',
    arabicName: 'المكعب الثاني (ضعف الكتلة)',
    symbol: 'm₂ = 2m₁',
    massMultiplier: 2,
    massKg: BASE_MASS_KG * 2,
    accelSymbol: 'a₂',
    relationText: 'a₂ = ½ a₁',
    ratioFraction: '1/2',
    ratioPercent: 50,
    colorHex: '#b36b19',
    colorInt: 0xb36b19,
    stepSummary: 'سحب المكعب (m₂ = 2m₁) بالقوة نفسها ∑F فيتحرك بنصف التعجيل (a₂ = a₁/2).',
  },
  c: {
    id: 'c',
    figureLabel: '(c)',
    arabicName: 'المكعبان معاً (فوق بعضهما)',
    symbol: 'm₁ + m₂ = 3m₁',
    massMultiplier: 3,
    massKg: BASE_MASS_KG * 3,
    accelSymbol: 'a₃',
    relationText: 'a₃ = ⅓ a₁',
    ratioFraction: '1/3',
    ratioPercent: 33.33,
    colorHex: '#0f766e',
    colorInt: 0x0f766e,
    stepSummary: 'وضع m₁ فوق m₂ وسحب المجموعة بالقوة نفسها ∑F فتتحرك بثلث التعجيل (a₃ = a₁/3).',
  },
});

export const CASE_ORDER = ['a', 'b', 'c'];

/**
 * Clamp force within the spring balance working range.
 */
export function clampForce(forceN) {
  return Math.max(MIN_FORCE_N, Math.min(MAX_FORCE_N, Number(forceN) || DEFAULT_FORCE_N));
}

/**
 * Compute linear acceleration a = ΣF / m (frictionless horizontal surface).
 */
export function computeAcceleration(forceN, massKg) {
  if (massKg <= 0) return 0;
  return forceN / massKg;
}

/**
 * Compute kinematics from rest (x₀ = 0, v₀ = 0) at elapsed time t,
 * capped cleanly at TRACK_LENGTH_M when the block reaches the end bumper.
 */
export function computeKinematics(forceN, massKg, timeS, trackLength = TRACK_LENGTH_M) {
  const a = computeAcceleration(forceN, massKg);
  if (a <= 0 || timeS <= 0) {
    return { a, v: 0, x: 0, t: Math.max(0, timeS), finished: false, tFinish: Infinity };
  }

  const tFinish = Math.sqrt((2 * trackLength) / a);
  if (timeS >= tFinish) {
    return {
      a,
      v: a * tFinish,
      x: trackLength,
      t: tFinish,
      finished: true,
      tFinish,
    };
  }

  const v = a * timeS;
  const x = 0.5 * a * timeS * timeS;
  return { a, v, x, t: timeS, finished: false, tFinish };
}

/**
 * Compute simultaneous 3-lane race snapshot at elapsed time t.
 * The race ends at the exact moment lane (a) reaches TRACK_LENGTH_M (6.0 m),
 * leaving lane (b) at exactly 3.0 m (1/2) and lane (c) at exactly 2.0 m (1/3).
 */
export function computeRaceSnapshot(forceN, timeS, trackLength = TRACK_LENGTH_M) {
  const a1 = computeAcceleration(forceN, ACTIVITY_CASES.a.massKg);
  const tRaceEnd = Math.sqrt((2 * trackLength) / a1);
  const clampedT = Math.max(0, Math.min(timeS, tRaceEnd));
  const finished = timeS >= tRaceEnd;

  const lanes = {};
  for (const id of CASE_ORDER) {
    const info = ACTIVITY_CASES[id];
    const a = computeAcceleration(forceN, info.massKg);
    const v = a * clampedT;
    const x = 0.5 * a * clampedT * clampedT;
    lanes[id] = {
      id,
      massKg: info.massKg,
      a,
      v,
      x,
      progress: Math.min(1, x / trackLength),
    };
  }

  return {
    t: clampedT,
    tRaceEnd,
    finished,
    lanes,
    ratios: {
      aToA1: 1,
      bToA1: 0.5,
      cToA1: 1 / 3,
    },
  };
}

/**
 * Generate strobe positions every STROBE_INTERVAL_S seconds up to time t.
 */
export function computeStrobeMarks(forceN, massKg, maxTimeS, intervalS = STROBE_INTERVAL_S) {
  const a = computeAcceleration(forceN, massKg);
  const marks = [];
  if (a <= 0 || maxTimeS < intervalS) return marks;

  for (let step = 1; step * intervalS <= maxTimeS + 1e-6; step++) {
    const t = step * intervalS;
    const x = 0.5 * a * t * t;
    if (x <= TRACK_LENGTH_M + 1e-4) {
      marks.push({
        t: Number(t.toFixed(2)),
        x: Math.min(TRACK_LENGTH_M, x),
        v: a * t,
      });
    }
  }
  return marks;
}

/**
 * Format a numeric value consistently using Western digits (matching the Iraqi textbook).
 */
export function formatNum(val, decimals = 2) {
  return Number(val).toFixed(decimals);
}
