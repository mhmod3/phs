/**
 * Interactive 3D Physics Laboratory Scene Controller (Three.js)
 * Handles WebGL setup, studio lighting, camera presets, OrbitControls,
 * raycast dragging of the spring balance handle, strobe motion trails,
 * and 2D-projected crisp physics labels.
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ACTIVITY_CASES,
  CASE_ORDER,
  MIN_FORCE_N,
  MAX_FORCE_N,
  STROBE_INTERVAL_S,
  computeAcceleration,
  computeKinematics,
  computeRaceSnapshot,
  computeStrobeMarks,
  formatNum,
} from './physics.js';
import {
  TRACK_START_X,
  LANE_Z_POSITIONS,
  createSharedMaterials,
  createLabBench,
  createExperimentRig,
} from './scene-models.js';

const CAMERA_PRESETS = {
  perspective: {
    pos: new THREE.Vector3(-0.75, 2.95, 5.85),
    target: new THREE.Vector3(-0.65, 0.28, 0.0),
  },
  front: {
    pos: new THREE.Vector3(-0.65, 0.72, 6.45),
    target: new THREE.Vector3(-0.65, 0.36, 0.0),
  },
  top: {
    pos: new THREE.Vector3(-0.75, 7.65, 1.35),
    target: new THREE.Vector3(-0.75, 0.0, 0.0),
  },
  raceDefault: {
    pos: new THREE.Vector3(-0.75, 4.15, 5.75),
    target: new THREE.Vector3(-0.75, 0.15, 0.0),
  },
};

export class PhysicsLabScene {
  constructor({ canvas, labelsLayer, dragTooltipEl, onUserPullForce, onUserDragLaunch, onFirstInteraction }) {
    this.canvas = canvas;
    this.labelsLayer = labelsLayer;
    this.dragTooltipEl = dragTooltipEl;
    this.onUserPullForce = onUserPullForce;
    this.onUserDragLaunch = onUserDragLaunch;
    this.onFirstInteraction = onFirstInteraction;

    this.mode = 'single'; // 'single' | 'race'
    this.activeCase = 'a';
    this.targetForceN = 2.0;
    this.isRunning = false;
    this.elapsedS = 0;
    this.timeScale = 1.0;

    // Smooth visual spring ramp-up when hitting "Play"
    this.visualTensionN = 2.0;
    this.rampProgress = 1.0;

    // Visual toggles
    this.toggles = {
      force: true,
      accel: true,
      vel: true,
      strobe: true,
      labels: true,
    };

    // Camera transition state
    this.cameraLerp = null;

    // Interactive pull-ring drag state
    this.isHoveringHandle = false;
    this.isDraggingHandle = false;
    this.dragStartWorldX = 0;
    this.dragPreviewForceN = 0;
    this.hasInteracted = false;
    this.wigglePhase = 0;

    // Recorded strobe runs in single mode so cases a, b, c can be compared visually on the bench
    this.singleStrobeMemory = { a: [], b: [], c: [] };

    this._initRenderer();
    this._initScene();
    this._initControls();
    this._initModels();
    this._initLabelElements();
    this._initInteraction();
    this._initResizeObserver();

    this.applyState({
      mode: this.mode,
      activeCase: this.activeCase,
      targetForceN: this.targetForceN,
      isRunning: false,
      elapsedS: 0,
      timeScale: 1.0,
    });
  }

  _initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
  }

  _initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xece9e1);
    this.scene.fog = new THREE.Fog(0xece9e1, 17, 36);

    const w = this.canvas.clientWidth || 960;
    const h = this.canvas.clientHeight || 640;
    this.camera = new THREE.PerspectiveCamera(38, w / h, 0.1, 60);
    this.camera.position.copy(CAMERA_PRESETS.perspective.pos);

    // Studio skylight reflections via PMREM RoomEnvironment (makes ice refraction & chrome gleam naturally)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envRT = pmrem.fromScene(roomEnv, 0.04);
    this.scene.environment = this.envRT.texture;
    roomEnv.dispose();
    pmrem.dispose();

    // Balanced daylight studio lighting (3-point)
    const hemiLight = new THREE.HemisphereLight(0xf6fbff, 0xd8d0c0, 0.85);
    this.scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffaf0, 1.55);
    keyLight.position.set(4.5, 9.5, 6.0);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 24;
    keyLight.shadow.camera.left = -6.5;
    keyLight.shadow.camera.right = 6.5;
    keyLight.shadow.camera.top = 3.6;
    keyLight.shadow.camera.bottom = -3.6;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.02;
    this.scene.add(keyLight);

    // Cool rear rim light to outline translucent beveled ice edges cleanly
    const rimLight = new THREE.DirectionalLight(0xd2ebff, 0.72);
    rimLight.position.set(-5.0, 5.0, -6.5);
    this.scene.add(rimLight);
  }

  _initControls() {
    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.target.copy(CAMERA_PRESETS.perspective.target);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.maxPolarAngle = Math.PI * 0.485; // Prevent camera clipping underneath the lab bench
    this.controls.minPolarAngle = 0.08;
    this.controls.minDistance = 2.6;
    this.controls.maxDistance = 14.5;
    this.controls.panSpeed = 0.75;
    this.controls.rotateSpeed = 0.72;

    this.controls.addEventListener('start', () => {
      // Immediately yield camera control when user drags/zooms manually
      this.cameraLerp = null;
    });
  }

  _initModels() {
    this.materials = createSharedMaterials();
    this.bench = createLabBench(this.materials);
    this.scene.add(this.bench.group);

    // Build all three rigs once and reuse cleanly for both Single Mode and Race Mode
    this.rigs = {
      a: createExperimentRig('a', this.materials),
      b: createExperimentRig('b', this.materials),
      c: createExperimentRig('c', this.materials),
    };
    for (const id of CASE_ORDER) {
      this.scene.add(this.rigs[id].root);
    }

    // Strobe motion dots container
    this.strobeGroup = new THREE.Group();
    this.strobeGroup.name = 'StrobeMarkers';
    this.scene.add(this.strobeGroup);

    // Shared geometry & materials for strobe markers (minimal draw overhead)
    this.strobeDiscGeo = new THREE.CylinderGeometry(0.052, 0.052, 0.012, 18);
    this.strobePinGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.07, 8);
    this.strobeMats = {
      a: new THREE.MeshStandardMaterial({ color: 0x3b86d6, roughness: 0.35, metalness: 0.1 }),
      b: new THREE.MeshStandardMaterial({ color: 0xd98a2b, roughness: 0.35, metalness: 0.1 }),
      c: new THREE.MeshStandardMaterial({ color: 0x1ea397, roughness: 0.35, metalness: 0.1 }),
    };
    this.strobePool = { a: [], b: [], c: [] };
    this._initStrobePool();
  }

  _initStrobePool() {
    const maxDotsPerCase = 16;
    for (const id of CASE_ORDER) {
      for (let i = 0; i < maxDotsPerCase; i++) {
        const marker = new THREE.Group();
        const disc = new THREE.Mesh(this.strobeDiscGeo, this.strobeMats[id]);
        disc.position.y = 0.007;
        marker.add(disc);

        const pin = new THREE.Mesh(this.strobePinGeo, this.strobeMats[id]);
        pin.position.y = 0.04;
        marker.add(pin);

        marker.visible = false;
        this.strobeGroup.add(marker);
        this.strobePool[id].push(marker);
      }
    }
  }

  _initLabelElements() {
    this.labelEls = {};
    for (const id of CASE_ORDER) {
      const makeBadge = (cls) => {
        const el = document.createElement('div');
        el.className = `scene-badge ${cls}`;
        el.style.display = 'none';
        this.labelsLayer.appendChild(el);
        return el;
      };
      this.labelEls[id] = {
        block: makeBadge('badge-mass'),
        force: makeBadge('badge-force'),
        accel: makeBadge('badge-accel'),
        vel: makeBadge('badge-vel'),
      };
    }
  }

  _initInteraction() {
    this.raycaster = new THREE.Raycaster();
    this.pointerNDC = new THREE.Vector2();
    this.dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.21);
    this.tmpIntersection = new THREE.Vector3();

    const updatePointer = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    };

    this._onPointerMove = (e) => {
      if (this.mode !== 'single') {
        if (this.isHoveringHandle) {
          this.isHoveringHandle = false;
          this.canvas.style.cursor = 'grab';
        }
        return;
      }

      updatePointer(e);
      this.raycaster.setFromCamera(this.pointerNDC, this.camera);

      if (this.isDraggingHandle) {
        if (this.raycaster.ray.intersectPlane(this.dragPlane, this.tmpIntersection)) {
          const deltaX = Math.max(0, this.tmpIntersection.x - this.dragStartWorldX);
          // Map 0..1.1 world units of rightward drag cleanly to 0..4 N
          const rawForce = Math.min(MAX_FORCE_N, Math.max(0, deltaX * 3.8));
          // Snap gently to 0.5 N increments once above 0.75 N for clean classroom readings
          this.dragPreviewForceN = rawForce >= 0.75 ? Math.max(MIN_FORCE_N, Math.round(rawForce * 2) / 2) : rawForce;

          if (this.dragPreviewForceN >= MIN_FORCE_N && this.onUserPullForce) {
            this.onUserPullForce(this.dragPreviewForceN);
          }

          // Position floating drag readout cleanly near cursor
          if (this.dragTooltipEl) {
            const rect = this.canvas.getBoundingClientRect();
            this.dragTooltipEl.style.display = 'flex';
            this.dragTooltipEl.style.left = `${Math.min(rect.width - 210, Math.max(16, e.clientX - rect.left - 85))}px`;
            this.dragTooltipEl.style.top = `${Math.max(16, e.clientY - rect.top - 52)}px`;
            if (this.dragPreviewForceN >= MIN_FORCE_N) {
              this.dragTooltipEl.innerHTML = `اترك للانطلاق بثبوت القوة <bdi dir="ltr">∑F = ${formatNum(this.dragPreviewForceN, 1)} N</bdi>`;
            } else {
              this.dragTooltipEl.innerHTML = `اسحب لليمين لتطبيق القوة <bdi dir="ltr">(${formatNum(this.dragPreviewForceN, 1)} N)</bdi>`;
            }
          }
        }
        return;
      }

      // Hover detection on the active rig's brass pull handle (only when stationary at start)
      if (!this.isRunning && this.elapsedS < 0.02) {
        const activeRig = this.rigs[this.activeCase];
        const hits = this.raycaster.intersectObject(activeRig.springBalance.hitTarget, false);
        const hovering = hits.length > 0;
        if (hovering !== this.isHoveringHandle) {
          this.isHoveringHandle = hovering;
          activeRig.springBalance.setHandleHighlight(hovering);
          this.canvas.style.cursor = hovering ? 'grab' : '';
        }
      } else if (this.isHoveringHandle) {
        this.isHoveringHandle = false;
        this.rigs[this.activeCase].springBalance.setHandleHighlight(false);
        this.canvas.style.cursor = '';
      }
    };

    this._onPointerDown = (e) => {
      if (e.button !== 0 || this.mode !== 'single' || this.isRunning || this.elapsedS >= 0.02) return;
      updatePointer(e);
      this.raycaster.setFromCamera(this.pointerNDC, this.camera);
      const activeRig = this.rigs[this.activeCase];
      const hits = this.raycaster.intersectObject(activeRig.springBalance.hitTarget, false);
      if (hits.length > 0) {
        this.isDraggingHandle = true;
        this.controls.enabled = false;
        this.canvas.style.cursor = 'grabbing';
        activeRig.springBalance.setHandleHighlight(true);
        if (this.raycaster.ray.intersectPlane(this.dragPlane, this.tmpIntersection)) {
          this.dragStartWorldX = this.tmpIntersection.x - 0.12;
        }
        this.dragPreviewForceN = 0.5;
        this._markInteracted();
      }
    };

    this._onPointerUp = () => {
      if (!this.isDraggingHandle) return;
      this.isDraggingHandle = false;
      this.controls.enabled = true;
      this.canvas.style.cursor = '';
      this.rigs[this.activeCase].springBalance.setHandleHighlight(false);
      if (this.dragTooltipEl) {
        this.dragTooltipEl.style.display = 'none';
      }

      if (this.dragPreviewForceN >= MIN_FORCE_N && this.onUserDragLaunch) {
        this.onUserDragLaunch(this.dragPreviewForceN);
      }
    };

    this.canvas.addEventListener('pointermove', this._onPointerMove);
    this.canvas.addEventListener('pointerdown', this._onPointerDown);
    window.addEventListener('pointerup', this._onPointerUp);
  }

  _markInteracted() {
    if (!this.hasInteracted) {
      this.hasInteracted = true;
      if (this.onFirstInteraction) this.onFirstInteraction();
    }
  }

  _initResizeObserver() {
    const resize = () => {
      const parent = this.canvas.parentElement;
      if (!parent) return;
      const w = Math.max(320, parent.clientWidth);
      const h = Math.max(320, parent.clientHeight);
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    };
    this.resizeObserver = new ResizeObserver(resize);
    this.resizeObserver.observe(this.canvas.parentElement);
    resize();
  }

  setCameraPreset(presetName) {
    const preset = CAMERA_PRESETS[presetName] || CAMERA_PRESETS.perspective;
    this.cameraLerp = {
      pos: preset.pos.clone(),
      target: preset.target.clone(),
    };
  }

  setToggles(nextToggles) {
    this.toggles = { ...this.toggles, ...nextToggles };
  }

  clearStrobeMemory() {
    this.singleStrobeMemory = { a: [], b: [], c: [] };
  }

  clearCaseStrobe(caseId) {
    if (this.singleStrobeMemory[caseId]) {
      this.singleStrobeMemory[caseId] = [];
    }
  }

  triggerCaseStackAnimation(caseId) {
    if (this.rigs[caseId]) {
      this.rigs[caseId].triggerStackAnimation();
    }
  }

  applyState({ mode, activeCase, targetForceN, isRunning, elapsedS, timeScale }) {
    const modeChanged = mode !== this.mode;
    const caseChanged = activeCase !== this.activeCase;
    const forceChanged = Math.abs(targetForceN - this.targetForceN) > 0.001;

    this.mode = mode;
    this.activeCase = activeCase;
    this.targetForceN = targetForceN;
    this.isRunning = isRunning;
    this.elapsedS = elapsedS;
    if (typeof timeScale === 'number') this.timeScale = timeScale;

    if (forceChanged) {
      // Clearing strobe trails when constant force changes ensures apples-to-apples comparisons
      this.clearStrobeMemory();
    }

    if (modeChanged) {
      this.bench.setMode(mode);
      this.setCameraPreset(mode === 'race' ? 'raceDefault' : 'perspective');
    }

    if (caseChanged && mode === 'single' && activeCase === 'c') {
      this.rigs.c.triggerStackAnimation();
    }

    // Configure rig visibility & lane Z alignment
    for (let i = 0; i < CASE_ORDER.length; i++) {
      const id = CASE_ORDER[i];
      const rig = this.rigs[id];
      if (this.mode === 'race') {
        rig.root.visible = true;
        rig.root.position.z = LANE_Z_POSITIONS[i];
      } else {
        rig.root.visible = id === this.activeCase;
        rig.root.position.z = 0;
      }
    }

    // Smooth visual tension ramp when starting from rest
    if (this.isRunning && this.elapsedS < 0.01) {
      this.rampProgress = 0;
    } else if (!this.isRunning && this.elapsedS === 0) {
      this.rampProgress = 1;
    }
  }

  /**
   * Per-frame animation & rendering update called by main.js requestAnimationFrame loop.
   */
  renderFrame(dt) {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));

    // Smooth camera preset interpolation
    if (this.cameraLerp) {
      const alpha = 1 - Math.exp(-safeDt * 6.5);
      this.camera.position.lerp(this.cameraLerp.pos, alpha);
      this.controls.target.lerp(this.cameraLerp.target, alpha);
      if (
        this.camera.position.distanceTo(this.cameraLerp.pos) < 0.015 &&
        this.controls.target.distanceTo(this.cameraLerp.target) < 0.015
      ) {
        this.camera.position.copy(this.cameraLerp.pos);
        this.controls.target.copy(this.cameraLerp.target);
        this.cameraLerp = null;
      }
    }

    this.controls.update();

    // Update stack drop-in animation if active
    this.rigs.c.updateStackAnimation(safeDt);

    // Subtle PhET "wiggle-me" pull-ring cue prior to first user interaction
    if (!this.hasInteracted && this.mode === 'single' && !this.isRunning && this.elapsedS === 0) {
      this.wigglePhase += safeDt * 3.4;
      const pulse = (Math.sin(this.wigglePhase) + 1) * 0.5;
      const ring = this.rigs[this.activeCase].springBalance.pullRing;
      ring.scale.setScalar(1.0 + pulse * 0.1);
    } else if (!this.isHoveringHandle && !this.isDraggingHandle) {
      this.rigs[this.activeCase].springBalance.pullRing.scale.setScalar(1.0);
    }

    // Determine live displayed force tension on the spring balance
    if (this.isDraggingHandle) {
      this.visualTensionN = this.dragPreviewForceN;
    } else if (this.isRunning) {
      this.rampProgress = Math.min(1, this.rampProgress + safeDt * 4.5);
      const eased = 1 - Math.pow(1 - this.rampProgress, 3);
      this.visualTensionN = this.targetForceN * eased;
    } else if (this.elapsedS > 0) {
      this.visualTensionN = this.targetForceN;
    } else {
      // At ready/preview state, show the selected constant force clearly on the scale (like Figure 16!)
      this.visualTensionN = this.targetForceN;
    }

    // Update rigs, strobe markers, and 2D-projected HTML labels
    if (this.mode === 'single') {
      this._updateSingleModeFrame();
    } else {
      this._updateRaceModeFrame();
    }

    this.renderer.render(this.scene, this.camera);
  }

  _updateSingleModeFrame() {
    const info = ACTIVITY_CASES[this.activeCase];
    const effectiveForce = this.isDraggingHandle ? this.dragPreviewForceN : this.targetForceN;
    const kin = computeKinematics(effectiveForce, info.massKg, this.elapsedS);
    const showPullingVectors = this.isDraggingHandle ? effectiveForce >= 0.3 : true;

    const rig = this.rigs[this.activeCase];
    rig.updateVisuals({
      xMeters: kin.x,
      forceReadingN: this.visualTensionN,
      accelVal: kin.a,
      velVal: kin.v,
      showForce: this.toggles.force,
      showAccel: this.toggles.accel,
      showVel: this.toggles.vel,
      isPulling: showPullingVectors,
    });

    // Save strobe marks for the active case if it has moved
    if (this.elapsedS >= STROBE_INTERVAL_S) {
      this.singleStrobeMemory[this.activeCase] = computeStrobeMarks(
        this.targetForceN,
        info.massKg,
        kin.t,
        STROBE_INTERVAL_S
      );
    }

    // Render strobe markers for all recorded cases on subtly offset parallel lines so student sees 1 : 1/2 : 1/3!
    const singleTrackOffsets = { a: -0.34, b: 0.0, c: 0.34 };
    for (const id of CASE_ORDER) {
      const marks = this.toggles.strobe ? this.singleStrobeMemory[id] : [];
      const pool = this.strobePool[id];
      for (let i = 0; i < pool.length; i++) {
        const marker = pool[i];
        if (i < marks.length) {
          marker.visible = true;
          marker.position.set(TRACK_START_X + marks[i].x, 0, singleTrackOffsets[id]);
          const isCurrent = id === this.activeCase;
          marker.scale.setScalar(isCurrent ? 1.05 : 0.78);
        } else {
          marker.visible = false;
        }
      }
    }

    // Update 2D projected badges
    for (const id of CASE_ORDER) {
      if (id !== this.activeCase) {
        this._hideBadgesFor(id);
        continue;
      }
      this._updateBadgesFor(id, {
        forceN: this.visualTensionN,
        accel: kin.a,
        vel: kin.v,
        showPulling: showPullingVectors,
        compact: false,
      });
    }
  }

  _updateRaceModeFrame() {
    const snap = computeRaceSnapshot(this.targetForceN, this.elapsedS);

    for (let i = 0; i < CASE_ORDER.length; i++) {
      const id = CASE_ORDER[i];
      const lane = snap.lanes[id];
      const rig = this.rigs[id];

      rig.updateVisuals({
        xMeters: lane.x,
        forceReadingN: this.visualTensionN,
        accelVal: lane.a,
        velVal: lane.v,
        showForce: this.toggles.force,
        showAccel: this.toggles.accel,
        showVel: this.toggles.vel,
        isPulling: true,
      });

      // Strobe trail dots along each race lane
      const marks = this.toggles.strobe
        ? computeStrobeMarks(this.targetForceN, lane.massKg, snap.t, STROBE_INTERVAL_S)
        : [];
      const pool = this.strobePool[id];
      for (let j = 0; j < pool.length; j++) {
        const marker = pool[j];
        if (j < marks.length) {
          marker.visible = true;
          marker.position.set(TRACK_START_X + marks[j].x, 0, LANE_Z_POSITIONS[i]);
          marker.scale.setScalar(0.95);
        } else {
          marker.visible = false;
        }
      }

      this._updateBadgesFor(id, {
        forceN: this.visualTensionN,
        accel: lane.a,
        vel: lane.v,
        showPulling: true,
        compact: true,
      });
    }
  }

  _hideBadgesFor(caseId) {
    const els = this.labelEls[caseId];
    els.block.style.display = 'none';
    els.force.style.display = 'none';
    els.accel.style.display = 'none';
    els.vel.style.display = 'none';
  }

  _projectToScreen(worldVec) {
    const v = worldVec.clone().project(this.camera);
    if (v.z > 1) return null; // Behind camera
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    return {
      x: (v.x * 0.5 + 0.5) * w,
      y: (-v.y * 0.5 + 0.5) * h,
    };
  }

  _placeBadge(el, screenPos, html) {
    if (!screenPos) {
      el.style.display = 'none';
      return;
    }
    el.style.display = 'inline-flex';
    el.innerHTML = html;
    el.style.transform = `translate3d(${Math.round(screenPos.x)}px, ${Math.round(screenPos.y)}px, 0) translate(-50%, -50%)`;
  }

  _updateBadgesFor(caseId, { forceN, accel, vel, showPulling, compact }) {
    if (!this.toggles.labels) {
      this._hideBadgesFor(caseId);
      return;
    }

    const info = ACTIVITY_CASES[caseId];
    const rig = this.rigs[caseId];
    const anchors = rig.getLabelAnchors();
    const els = this.labelEls[caseId];

    // Mass label above ice block(s)
    const blockScreen = this._projectToScreen(anchors.blockAnchor);
    this._placeBadge(
      els.block,
      blockScreen,
      `<bdi dir="ltr">${compact ? info.figureLabel + ' ' + info.symbol : info.symbol + ' (' + info.massKg + ' kg)'}</bdi>`
    );

    // Force label
    if (this.toggles.force && forceN > 0.05) {
      const fScreen = this._projectToScreen(anchors.forceAnchor);
      this._placeBadge(
        els.force,
        fScreen,
        `<bdi dir="ltr">∑F = ${formatNum(forceN, 1)} N</bdi>`
      );
    } else {
      els.force.style.display = 'none';
    }

    // Acceleration label (matches textbook notation: a₁, a₂ = ½a₁, a₃ = ⅓a₁)
    if (this.toggles.accel && showPulling && accel > 0.01) {
      const aScreen = this._projectToScreen(anchors.accelAnchor);
      const accelText = compact
        ? `${info.relationText} (${formatNum(accel, 2)})`
        : `${info.relationText} = ${formatNum(accel, 2)} m/s²`;
      this._placeBadge(els.accel, aScreen, `<bdi dir="ltr">${accelText}</bdi>`);
    } else {
      els.accel.style.display = 'none';
    }

    // Velocity label (shown when moving)
    if (this.toggles.vel && vel > 0.05) {
      const vScreen = this._projectToScreen(anchors.velAnchor);
      this._placeBadge(els.vel, vScreen, `<bdi dir="ltr">v = ${formatNum(vel, 2)} m/s</bdi>`);
    } else {
      els.vel.style.display = 'none';
    }
  }

  dispose() {
    this.canvas.removeEventListener('pointermove', this._onPointerMove);
    this.canvas.removeEventListener('pointerdown', this._onPointerDown);
    window.removeEventListener('pointerup', this._onPointerUp);
    this.resizeObserver?.disconnect();
    this.controls?.dispose();
    this.envRT?.dispose();
    this.renderer?.dispose();
  }
}
