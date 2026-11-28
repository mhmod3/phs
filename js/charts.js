/**
 * Crisp Vector SVG Visualizers for Inverse Proportionality (a ∝ 1/m)
 * - Proportional acceleration comparison bars (1 : 1/2 : 1/3)
 * - Dynamic a-vs-m hyperbolic curve plotting tested cases (a), (b), (c)
 */

import {
  ACTIVITY_CASES,
  CASE_ORDER,
  computeAcceleration,
  formatNum,
} from './physics.js';

/**
 * Update the 3 proportional acceleration comparison bars in the comparison rail.
 */
export function renderComparisonBars(container, { forceN, activeCase, mode, testedCases }) {
  const a1 = computeAcceleration(forceN, ACTIVITY_CASES.a.massKg);

  const rowsHtml = CASE_ORDER.map((id) => {
    const info = ACTIVITY_CASES[id];
    const a = computeAcceleration(forceN, info.massKg);
    const widthPct = a1 > 0 ? (a / a1) * 100 : 0;
    const isActive = mode === 'race' || activeCase === id;
    const isTested = testedCases.has(id);

    return `
      <div class="compare-row ${isActive ? 'is-active' : ''} ${isTested ? 'is-tested' : ''}" data-case="${id}">
        <div class="compare-row-head">
          <span class="compare-label">
            <span class="case-dot" style="background:${info.colorHex}"></span>
            <bdi dir="ltr" class="mono-inline">${info.figureLabel} ${info.symbol}</bdi>
          </span>
          <span class="compare-values">
            <bdi dir="ltr" class="compare-relation">${info.relationText}</bdi>
            <bdi dir="ltr" class="compare-num">${formatNum(a, 2)} m/s²</bdi>
          </span>
        </div>
        <div class="compare-bar-track" aria-hidden="true">
          <div class="compare-bar-fill" style="width:${widthPct.toFixed(2)}%; background:${info.colorHex}"></div>
          <span class="compare-tick" style="inset-inline-start: 33.33%"></span>
          <span class="compare-tick" style="inset-inline-start: 50%"></span>
        </div>
      </div>
    `;
  }).join('');

  container.innerHTML = rowsHtml;
}

/**
 * Render an SVG graph of Acceleration a (m/s²) vs Mass m (kg) showing the hyperbola a = ΣF / m.
 */
export function renderInverseChart(svgEl, { forceN, activeCase, mode, testedCases }) {
  const W = 340;
  const H = 166;
  const pad = { top: 18, right: 16, bottom: 30, left: 42 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;

  const maxM = 3.5;
  const maxA = 4.4; // Accommodates up to F = 4.0 N, m = 1 kg -> a = 4.0 m/s²

  const xOf = (m) => pad.left + (m / maxM) * plotW;
  const yOf = (a) => pad.top + plotH - (Math.min(maxA, a) / maxA) * plotH;

  // Build smooth hyperbola path a = F / m from m where a <= maxA to m = 3.45
  const startM = Math.max(0.45, forceN / maxA);
  const steps = 48;
  const pathPts = [];
  for (let i = 0; i <= steps; i++) {
    const m = startM + (i / steps) * (3.45 - startM);
    const a = forceN / m;
    pathPts.push(`${i === 0 ? 'M' : 'L'}${xOf(m).toFixed(1)},${yOf(a).toFixed(1)}`);
  }
  const curvePath = pathPts.join(' ');

  // Horizontal grid lines (a = 1, 2, 3, 4 m/s²)
  let gridHtml = '';
  for (let aTick = 1; aTick <= 4; aTick++) {
    const y = yOf(aTick).toFixed(1);
    gridHtml += `
      <line x1="${pad.left}" y1="${y}" x2="${W - pad.right}" y2="${y}" stroke="#e3ded2" stroke-width="1" />
      <text x="${pad.left - 8}" y="${Number(y) + 3.5}" text-anchor="end" fill="#6f7c8a" font-family="IBM Plex Mono, monospace" font-size="10">${aTick}</text>
    `;
  }

  // Vertical grid lines (m = 1, 2, 3 kg)
  const mLabels = [
    { m: 1, text: 'm₁ (1)' },
    { m: 2, text: 'm₂ (2)' },
    { m: 3, text: '3m₁ (3)' },
  ];
  for (const item of mLabels) {
    const x = xOf(item.m).toFixed(1);
    gridHtml += `
      <line x1="${x}" y1="${pad.top}" x2="${x}" y2="${pad.top + plotH}" stroke="#e3ded2" stroke-width="1" stroke-dasharray="3,3" />
      <text x="${x}" y="${H - 10}" text-anchor="middle" fill="#4a5766" font-family="IBM Plex Mono, monospace" font-size="10">${item.text}</text>
    `;
  }

  // Axes
  const axesHtml = `
    <line x1="${pad.left}" y1="${pad.top}" x2="${pad.left}" y2="${pad.top + plotH}" stroke="#9a9384" stroke-width="1.4" />
    <line x1="${pad.left}" y1="${pad.top + plotH}" x2="${W - pad.right}" y2="${pad.top + plotH}" stroke="#9a9384" stroke-width="1.4" />
    <text x="${pad.left - 28}" y="${pad.top - 4}" text-anchor="start" fill="#19569a" font-family="IBM Plex Mono, monospace" font-weight="600" font-size="10.5">a (m/s²)</text>
    <text x="${W - pad.right}" y="${pad.top + plotH - 5}" text-anchor="end" fill="#6f7c8a" font-family="IBM Plex Mono, monospace" font-size="9.5">m (kg)</text>
  `;

  // Data points for cases (a), (b), (c)
  let pointsHtml = '';
  for (const id of CASE_ORDER) {
    const info = ACTIVITY_CASES[id];
    const a = computeAcceleration(forceN, info.massKg);
    const cx = xOf(info.massKg);
    const cy = yOf(a);
    const isTested = testedCases.has(id);
    const isActive = mode === 'race' || activeCase === id;

    if (isActive) {
      pointsHtml += `
        <line x1="${pad.left}" y1="${cy.toFixed(1)}" x2="${cx.toFixed(1)}" y2="${cy.toFixed(1)}" stroke="${info.colorHex}" stroke-opacity="0.45" stroke-width="1" stroke-dasharray="3,2" />
        <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="9.5" fill="${info.colorHex}" fill-opacity="0.16" />
      `;
    }

    pointsHtml += `
      <circle
        cx="${cx.toFixed(1)}"
        cy="${cy.toFixed(1)}"
        r="${isActive ? 5.5 : 4.5}"
        fill="${isTested || isActive ? info.colorHex : '#ffffff'}"
        stroke="${info.colorHex}"
        stroke-width="2"
      />
      <text
        x="${(cx + 8).toFixed(1)}"
        y="${(cy - 6).toFixed(1)}"
        fill="#17202a"
        font-family="IBM Plex Mono, monospace"
        font-weight="600"
        font-size="10"
      >${info.accelSymbol}</text>
    `;
  }

  // Constant-force curve caption
  const captionHtml = `
    <text x="${W - pad.right - 2}" y="${pad.top + 11}" text-anchor="end" fill="#c43e26" font-family="IBM Plex Mono, monospace" font-weight="600" font-size="10">
      a = ${formatNum(forceN, 1)} / m
    </text>
  `;

  svgEl.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svgEl.innerHTML = `
    ${gridHtml}
    ${axesHtml}
    <path d="${curvePath}" fill="none" stroke="#19569a" stroke-width="2.1" stroke-linecap="round" />
    ${pointsHtml}
    ${captionHtml}
  `;
}
