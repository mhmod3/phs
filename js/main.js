/**
 * Application Controller — Activity 2 (Acceleration vs. Mass at Constant Force)
 * Connects the 3D Three.js laboratory, live physics simulation, comparison visuals,
 * and textbook guidance into a cohesive Arabic RTL desktop workstation.
 */

import {
  ACTIVITY_CASES,
  CASE_ORDER,
  DEFAULT_FORCE_N,
  TRACK_LENGTH_M,
  clampForce,
  computeAcceleration,
  computeKinematics,
  computeRaceSnapshot,
  formatNum,
} from './physics.js';
import { PhysicsLabScene } from './lab-scene.js';
import { renderComparisonBars, renderInverseChart } from './charts.js';

// ============================================================================
// Application State
// ============================================================================

const state = {
  mode: 'single', // 'single' | 'race'
  activeCase: 'a', // 'a' | 'b' | 'c'
  forceN: DEFAULT_FORCE_N,
  isRunning: false,
  elapsedS: 0,
  timeScale: 1.0,
  testedCases: new Set(),
  hasCompletedRace: false,
  toggles: {
    force: true,
    accel: true,
    vel: true,
    strobe: true,
    labels: true,
  },
  cameraPreset: 'perspective',
};

// ============================================================================
// DOM References
// ============================================================================

const dom = {
  canvas: document.getElementById('lab-canvas'),
  labelsLayer: document.getElementById('labels-layer'),
  dragTooltip: document.getElementById('drag-tooltip'),
  interactionHint: document.getElementById('interaction-hint'),

  modeBtns: document.querySelectorAll('[data-mode]'),
  caseListWrap: document.getElementById('case-list'),
  caseBtns: document.querySelectorAll('[data-case-select]'),
  raceBrief: document.getElementById('race-brief'),
  section1Title: document.getElementById('section1-title'),
  section1Tag: document.getElementById('section1-tag'),

  forceSlider: document.getElementById('force-slider'),
  forceReadout: document.getElementById('force-readout'),
  presetBtns: document.querySelectorAll('[data-force-preset]'),

  toggleChips: document.querySelectorAll('[data-toggle-key]'),
  camBtns: document.querySelectorAll('[data-cam-preset]'),
  speedBtns: document.querySelectorAll('[data-speed]'),

  compareBars: document.getElementById('compare-bars'),
  inverseChart: document.getElementById('inverse-chart'),
  conclusionStrip: document.getElementById('conclusion-strip'),

  stageHud: document.getElementById('stage-hud'),
  playBtn: document.getElementById('play-btn'),
  playBtnText: document.getElementById('play-btn-text'),
  playIcon: document.getElementById('play-icon'),
  pauseIcon: document.getElementById('pause-icon'),
  resetBtn: document.getElementById('reset-btn'),
  nextStepBtn: document.getElementById('next-step-btn'),
  nextStepLabel: document.getElementById('next-step-label'),

  trackStatusText: document.getElementById('track-status-text'),
  trackTimeText: document.getElementById('track-time-text'),
  markerA: document.getElementById('track-marker-a'),
  markerB: document.getElementById('track-marker-b'),
  markerC: document.getElementById('track-marker-c'),

  openDrawerBtn: document.getElementById('open-book-drawer'),
  closeDrawerBtn: document.getElementById('close-book-drawer'),
  drawerBackdrop: document.getElementById('drawer-backdrop'),
  textbookDrawer: document.getElementById('textbook-drawer'),

  dismissGuardBtn: document.getElementById('dismiss-desktop-guard'),
  desktopGuard: document.getElementById('desktop-only-guard'),
};

// ============================================================================
// Initialize 3D Laboratory Scene (with graceful WebGL fallback)
// ============================================================================

let labScene = null;
try {
  labScene = new PhysicsLabScene({
    canvas: dom.canvas,
    labelsLayer: dom.labelsLayer,
    dragTooltipEl: dom.dragTooltip,
    onUserPullForce(pulledForceN) {
      state.forceN = clampForce(pulledForceN);
      syncForceInputs();
      updateComparisonVisuals();
      updateHudAndTrack();
    },
    onUserDragLaunch(pulledForceN) {
      state.forceN = clampForce(pulledForceN);
      state.elapsedS = 0;
      state.isRunning = true;
      dismissHint();
      syncAllUI();
    },
    onFirstInteraction() {
      dismissHint();
    },
  });

  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    labScene.hasInteracted = true;
  }
} catch (err) {
  console.error('WebGL initialization failed:', err);
  const fallback = document.createElement('div');
  fallback.style.cssText =
    'position:absolute;inset:0;display:grid;place-items:center;padding:32px;text-align:center;background:#ece9e1;color:#17202a;z-index:30;';
  fallback.innerHTML =
    '<div style="max-width:440px;background:#ffffff;border:1px solid #dcd6c8;border-radius:12px;padding:24px;">' +
    '<h2 style="margin:0 0 8px;font-family:Cairo,sans-serif;">تعذّر تشغيل العرض ثلاثي الأبعاد (WebGL)</h2>' +
    '<p style="margin:0;color:#4a5766;line-height:1.7;">يبدو أن المتصفح الحالي لا يدعم WebGL أو أن تسريع الرسوميات معطّل. يمكنك مع ذلك استكشاف الحسابات والرسوم البيانية في اللوحة الجانبية أو تفعيل WebGL وإعادة تحميل الصفحة.</p>' +
    '</div>';
  dom.canvas?.parentElement?.appendChild(fallback);
}

// ============================================================================
// UI Synchronization Helpers
// ============================================================================

function dismissHint() {
  dom.interactionHint?.classList.add('is-hidden');
}

function syncForceInputs() {
  dom.forceSlider.value = String(state.forceN);
  dom.forceReadout.textContent = `${formatNum(state.forceN, 1)} N`;
  dom.presetBtns.forEach((btn) => {
    const val = Number(btn.dataset.forcePreset);
    btn.classList.toggle('is-active', Math.abs(val - state.forceN) < 0.01);
  });
}

function syncModeUI() {
  dom.modeBtns.forEach((btn) => {
    const active = btn.dataset.mode === state.mode;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  });

  const isRace = state.mode === 'race';
  dom.caseListWrap.style.display = isRace ? 'none' : 'flex';
  dom.raceBrief.classList.toggle('is-visible', isRace);
  dom.section1Title.textContent = isRace ? 'مسارات السباق الثلاثة (بثبوت القوة)' : 'حالات النشاط (تغيير الكتلة)';
  dom.section1Tag.textContent = isRace ? 'مقارنة متزامنة' : 'الشكل (16)';

  updateNextStepButton();
  syncPlayButton();
}

function syncCaseButtons() {
  dom.caseBtns.forEach((btn) => {
    const id = btn.dataset.caseSelect;
    const isActive = id === state.activeCase;
    const isTested = state.testedCases.has(id);
    btn.classList.toggle('is-active', isActive);
    btn.classList.toggle('is-tested', isTested);
    btn.setAttribute('aria-pressed', String(isActive));
  });
}

function syncPlayButton() {
  const finished = isCurrentRunFinished();
  if (state.isRunning) {
    dom.playBtn.classList.add('is-running');
    dom.playBtnText.textContent = 'إيقاف مؤقت';
    dom.playIcon.style.display = 'none';
    dom.pauseIcon.style.display = 'block';
  } else {
    dom.playBtn.classList.remove('is-running');
    dom.playIcon.style.display = 'block';
    dom.pauseIcon.style.display = 'none';
    if (finished) {
      dom.playBtnText.textContent = state.mode === 'race' ? 'إعادة السباق' : 'إعادة السحب';
    } else if (state.elapsedS > 0.01) {
      dom.playBtnText.textContent = 'متابعة الحركة';
    } else {
      dom.playBtnText.textContent = state.mode === 'race' ? 'ابدأ السباق المتزامن' : 'ابدأ السحب بثبوت القوة';
    }
  }
}

function updateNextStepButton() {
  if (state.mode === 'race') {
    dom.nextStepLabel.textContent = 'العودة للتجربة الفردية';
    return;
  }
  const map = {
    a: 'التالي: المكعب m₂ (b)',
    b: 'التالي: m₁ + m₂ (c)',
    c: 'جرّب سباق الكتل الثلاث',
  };
  dom.nextStepLabel.textContent = map[state.activeCase];
}

function updateComparisonVisuals() {
  renderComparisonBars(dom.compareBars, {
    forceN: state.forceN,
    activeCase: state.activeCase,
    mode: state.mode,
    testedCases: state.testedCases,
  });

  renderInverseChart(dom.inverseChart, {
    forceN: state.forceN,
    activeCase: state.activeCase,
    mode: state.mode,
    testedCases: state.testedCases,
  });

  // Update interactive click handlers on bar rows so students can jump directly to any case
  dom.compareBars.querySelectorAll('.compare-row').forEach((row) => {
    row.style.cursor = 'pointer';
    row.addEventListener('click', () => {
      const targetId = row.dataset.case;
      if (!targetId) return;
      if (state.mode === 'race') {
        setMode('single');
      }
      selectCase(targetId);
    });
  });

  // Dynamic conclusion feedback
  const allTested = state.testedCases.size === 3 || state.hasCompletedRace;
  dom.conclusionStrip.classList.toggle('is-unlocked', allTested);
  if (allTested) {
    dom.conclusionStrip.innerHTML = `
      <strong>الاستنتاج العلمي:</strong>
      بثبوت صافي القوة (<bdi dir="ltr">∑F = ${formatNum(state.forceN, 1)} N</bdi>)،
      يتناسب تعجيل الجسم <strong>عكسياً</strong> مع كتلته:
      <span class="conclusion-formula"><bdi dir="ltr">a ∝ 1/m</bdi></span>
      <span class="conclusion-formula"><bdi dir="ltr">∑F = m · a</bdi></span>
    `;
  } else {
    const remaining = 3 - state.testedCases.size;
    const remLabel = remaining === 1 ? 'حالة واحدة' : remaining === 2 ? 'حالتان' : `${remaining} حالات`;
    dom.conclusionStrip.innerHTML = `
      <strong>ملاحظة تجريبية:</strong>
      جرّب سحب الحالات الثلاث <bdi dir="ltr">(a, b, c)</bdi> أو شغّل السباق المتزامن لاكتشاف العلاقة العكسية (متبقّي ${remLabel}).
    `;
  }
}

function isCurrentRunFinished() {
  if (state.mode === 'race') {
    return computeRaceSnapshot(state.forceN, state.elapsedS).finished;
  }
  const info = ACTIVITY_CASES[state.activeCase];
  return computeKinematics(state.forceN, info.massKg, state.elapsedS).finished;
}

function updateHudAndTrack() {
  if (state.mode === 'single') {
    const info = ACTIVITY_CASES[state.activeCase];
    const kin = computeKinematics(state.forceN, info.massKg, state.elapsedS);

    dom.stageHud.innerHTML = `
      <div class="hud-equation-row">
        <span class="hud-eq-label">قانون نيوتن الثاني (${info.figureLabel})</span>
        <span class="hud-eq-formula">
          <span class="c-accel">${info.accelSymbol}</span> =
          <span class="c-force">${formatNum(state.forceN, 1)}</span> /
          <span class="c-mass">${formatNum(info.massKg, 1)}</span> =
          <span class="c-accel">${formatNum(kin.a, 2)} m/s²</span>
        </span>
      </div>
      <div class="hud-metrics">
        <div class="hud-metric">
          <span class="hud-metric-label">السرعة الآنية <bdi dir="ltr">v</bdi></span>
          <span class="hud-metric-val is-vel"><bdi dir="ltr">${formatNum(kin.v, 2)} m/s</bdi></span>
        </div>
        <div class="hud-metric">
          <span class="hud-metric-label">الإزاحة <bdi dir="ltr">x</bdi></span>
          <span class="hud-metric-val"><bdi dir="ltr">${formatNum(kin.x, 2)} m</bdi></span>
        </div>
        <div class="hud-metric">
          <span class="hud-metric-label">الزمن <bdi dir="ltr">t</bdi></span>
          <span class="hud-metric-val"><bdi dir="ltr">${formatNum(kin.t, 2)} s</bdi></span>
        </div>
      </div>
    `;

    dom.trackStatusText.innerHTML = `موقع المكعب <bdi dir="ltr">${info.symbol}</bdi> على السطح الأملس: <strong class="mono-inline">${formatNum(kin.x, 2)} m</strong>`;
    dom.trackTimeText.innerHTML = `<bdi dir="ltr">t = ${formatNum(kin.t, 2)} s</bdi>`;

    const pct = (kin.x / TRACK_LENGTH_M) * 100;
    dom.markerA.style.display = state.activeCase === 'a' ? 'block' : 'none';
    dom.markerB.style.display = state.activeCase === 'b' ? 'block' : 'none';
    dom.markerC.style.display = state.activeCase === 'c' ? 'block' : 'none';

    const activeMarker = state.activeCase === 'a' ? dom.markerA : state.activeCase === 'b' ? dom.markerB : dom.markerC;
    activeMarker.style.left = `${pct.toFixed(2)}%`;
  } else {
    const snap = computeRaceSnapshot(state.forceN, state.elapsedS);
    const lA = snap.lanes.a;
    const lB = snap.lanes.b;
    const lC = snap.lanes.c;

    dom.stageHud.innerHTML = `
      <div class="hud-equation-row">
        <span class="hud-eq-label">ثبوت القوة في المسارات الثلاثة</span>
        <span class="hud-eq-formula"><span class="c-force">∑F = ${formatNum(state.forceN, 1)} N</span></span>
      </div>
      <table class="race-hud-table">
        <thead>
          <tr>
            <th>الحالة</th>
            <th class="num-col">التعجيل</th>
            <th class="num-col">السرعة</th>
            <th class="num-col">الإزاحة</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><span class="case-dot" style="background:var(--case-a);display:inline-block;margin-inline-end:5px"></span><bdi dir="ltr">(a) m₁</bdi></td>
            <td class="num-col"><bdi dir="ltr">${formatNum(lA.a, 2)}</bdi></td>
            <td class="num-col"><bdi dir="ltr">${formatNum(lA.v, 2)}</bdi></td>
            <td class="num-col"><bdi dir="ltr">${formatNum(lA.x, 2)} m</bdi></td>
          </tr>
          <tr>
            <td><span class="case-dot" style="background:var(--case-b);display:inline-block;margin-inline-end:5px"></span><bdi dir="ltr">(b) 2m₁</bdi></td>
            <td class="num-col"><bdi dir="ltr">${formatNum(lB.a, 2)}</bdi></td>
            <td class="num-col"><bdi dir="ltr">${formatNum(lB.v, 2)}</bdi></td>
            <td class="num-col"><bdi dir="ltr">${formatNum(lB.x, 2)} m</bdi></td>
          </tr>
          <tr>
            <td><span class="case-dot" style="background:var(--case-c);display:inline-block;margin-inline-end:5px"></span><bdi dir="ltr">(c) 3m₁</bdi></td>
            <td class="num-col"><bdi dir="ltr">${formatNum(lC.a, 2)}</bdi></td>
            <td class="num-col"><bdi dir="ltr">${formatNum(lC.v, 2)}</bdi></td>
            <td class="num-col"><bdi dir="ltr">${formatNum(lC.x, 2)} m</bdi></td>
          </tr>
        </tbody>
      </table>
      <div class="race-ratio-footer">
        <span>نسبة الإزاحات والتعجيل:</span>
        <bdi dir="ltr">${snap.t > 0.02 ? '1 : ½ : ⅓' : 'جاهز للانطلاق'}</bdi>
      </div>
    `;

    dom.trackStatusText.innerHTML = snap.finished
      ? 'النتيجة: <bdi dir="ltr">x₁ = 6.0 m · x₂ = 3.0 m (½) · x₃ = 2.0 m (⅓)</bdi>'
      : 'مواقع الكتل الثلاث على المسار (<bdi dir="ltr">0 m → 6 m</bdi>)';
    dom.trackTimeText.innerHTML = `<bdi dir="ltr">t = ${formatNum(snap.t, 2)} s</bdi>`;

    dom.markerA.style.display = 'block';
    dom.markerB.style.display = 'block';
    dom.markerC.style.display = 'block';
    dom.markerA.style.left = `${(lA.progress * 100).toFixed(2)}%`;
    dom.markerB.style.left = `${(lB.progress * 100).toFixed(2)}%`;
    dom.markerC.style.left = `${(lC.progress * 100).toFixed(2)}%`;
  }
}

function syncScene() {
  labScene?.applyState({
    mode: state.mode,
    activeCase: state.activeCase,
    targetForceN: state.forceN,
    isRunning: state.isRunning,
    elapsedS: state.elapsedS,
    timeScale: state.timeScale,
  });
}

function syncAllUI() {
  syncModeUI();
  syncCaseButtons();
  syncForceInputs();
  updateComparisonVisuals();
  updateHudAndTrack();
  syncScene();
}

// ============================================================================
// State Actions
// ============================================================================

function setMode(nextMode) {
  if (nextMode !== 'single' && nextMode !== 'race') return;
  if (state.mode === nextMode) return;
  state.mode = nextMode;
  state.isRunning = false;
  state.elapsedS = 0;
  dismissHint();
  syncAllUI();
}

function selectCase(caseId) {
  if (!ACTIVITY_CASES[caseId]) return;
  state.activeCase = caseId;
  state.isRunning = false;
  state.elapsedS = 0;
  dismissHint();
  syncAllUI();
}

function setForce(nextForceN) {
  state.forceN = clampForce(nextForceN);
  state.isRunning = false;
  state.elapsedS = 0;
  syncAllUI();
}

function togglePlay() {
  dismissHint();
  if (state.isRunning) {
    state.isRunning = false;
  } else {
    if (isCurrentRunFinished()) {
      state.elapsedS = 0;
    }
    state.isRunning = true;
  }
  syncPlayButton();
  syncScene();
}

function resetExperiment() {
  state.isRunning = false;
  state.elapsedS = 0;
  if (state.mode === 'single') {
    labScene?.clearCaseStrobe(state.activeCase);
  }
  syncPlayButton();
  updateHudAndTrack();
  syncScene();
}

function advanceNextStep() {
  dismissHint();
  if (state.mode === 'race') {
    setMode('single');
    selectCase('a');
    return;
  }
  if (state.activeCase === 'a') {
    selectCase('b');
  } else if (state.activeCase === 'b') {
    selectCase('c');
  } else {
    setMode('race');
  }
}

function setDrawerOpen(open) {
  dom.textbookDrawer.classList.toggle('is-open', open);
  dom.drawerBackdrop.classList.toggle('is-open', open);
  dom.textbookDrawer.setAttribute('aria-hidden', String(!open));
}

// ============================================================================
// Event Listeners
// ============================================================================

dom.modeBtns.forEach((btn) => {
  btn.addEventListener('click', () => setMode(btn.dataset.mode));
});

dom.caseBtns.forEach((btn) => {
  btn.addEventListener('click', () => selectCase(btn.dataset.caseSelect));
});

dom.forceSlider.addEventListener('input', (e) => {
  setForce(Number(e.target.value));
});

dom.presetBtns.forEach((btn) => {
  btn.addEventListener('click', () => setForce(Number(btn.dataset.forcePreset)));
});

dom.toggleChips.forEach((chip) => {
  chip.addEventListener('click', () => {
    const key = chip.dataset.toggleKey;
    state.toggles[key] = !state.toggles[key];
    chip.classList.toggle('is-on', state.toggles[key]);
    chip.setAttribute('aria-pressed', String(state.toggles[key]));
    labScene?.setToggles(state.toggles);
  });
});

dom.camBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    const preset = btn.dataset.camPreset;
    if (preset === 'reset') {
      const target = state.mode === 'race' ? 'raceDefault' : 'perspective';
      labScene?.setCameraPreset(target);
      state.cameraPreset = 'perspective';
    } else {
      state.cameraPreset = preset;
      labScene?.setCameraPreset(preset);
    }
    dom.camBtns.forEach((b) => {
      if (b.dataset.camPreset !== 'reset') {
        b.classList.toggle('is-active', b.dataset.camPreset === state.cameraPreset);
      }
    });
  });
});

dom.speedBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    state.timeScale = Number(btn.dataset.speed);
    dom.speedBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
    syncScene();
  });
});

dom.playBtn.addEventListener('click', togglePlay);
dom.resetBtn.addEventListener('click', resetExperiment);
dom.nextStepBtn.addEventListener('click', advanceNextStep);

dom.openDrawerBtn.addEventListener('click', () => setDrawerOpen(true));
dom.closeDrawerBtn.addEventListener('click', () => setDrawerOpen(false));
dom.drawerBackdrop.addEventListener('click', () => setDrawerOpen(false));

dom.dismissGuardBtn?.addEventListener('click', () => {
  dom.desktopGuard?.classList.add('is-dismissed');
});

// Desktop keyboard shortcuts
window.addEventListener('keydown', (e) => {
  if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
  if (e.code === 'Space') {
    e.preventDefault();
    togglePlay();
  } else if (e.key === 'r' || e.key === 'R') {
    resetExperiment();
  } else if (e.key === '1') {
    setMode('single');
    selectCase('a');
  } else if (e.key === '2') {
    setMode('single');
    selectCase('b');
  } else if (e.key === '3') {
    setMode('single');
    selectCase('c');
  } else if (e.key === 'Escape') {
    setDrawerOpen(false);
  }
});

// ============================================================================
// Main Simulation & Render Loop
// ============================================================================

let lastFrameTs = performance.now();

function tick(now) {
  requestAnimationFrame(tick);
  const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTs) / 1000));
  lastFrameTs = now;

  if (state.isRunning) {
    state.elapsedS += dt * state.timeScale;

    if (state.mode === 'single') {
      const info = ACTIVITY_CASES[state.activeCase];
      const kin = computeKinematics(state.forceN, info.massKg, state.elapsedS);
      if (state.elapsedS > 0.65 && !state.testedCases.has(state.activeCase)) {
        state.testedCases.add(state.activeCase);
        syncCaseButtons();
        updateComparisonVisuals();
      }
      if (kin.finished) {
        state.elapsedS = kin.tFinish;
        state.isRunning = false;
        state.testedCases.add(state.activeCase);
        syncCaseButtons();
        syncPlayButton();
        updateComparisonVisuals();
      }
    } else {
      const snap = computeRaceSnapshot(state.forceN, state.elapsedS);
      if (snap.finished) {
        state.elapsedS = snap.tRaceEnd;
        state.isRunning = false;
        state.hasCompletedRace = true;
        CASE_ORDER.forEach((id) => state.testedCases.add(id));
        syncCaseButtons();
        syncPlayButton();
        updateComparisonVisuals();
      }
    }

    if (labScene) {
      labScene.elapsedS = state.elapsedS;
      labScene.isRunning = state.isRunning;
    }
    updateHudAndTrack();
  }

  labScene?.renderFrame(dt);
}

// Initial boot
syncAllUI();
requestAnimationFrame(tick);
