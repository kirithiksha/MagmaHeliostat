"use strict";

const canvas = document.getElementById("game-canvas");

if (!(canvas instanceof HTMLCanvasElement)) {
  throw new Error('Required game canvas "#game-canvas" was not found.');
}

const context = canvas.getContext("2d");

if (!context) {
  throw new Error("This browser does not support the 2D canvas context.");
}

const WIDTH = 1280;
const HEIGHT = 720;
const SUN_POSITION = { x: 642, y: 220 };
const LEVEL_CONFIGS = {
  1: {
    name: "CONTROLLED TRAINING ROOM",
    durationMs: 60_000,
    tutorial: true,
    environment: {
      palette: "training",
      roomName: "TRAINING ROOM 01",
      roomDetail: "COOLED BASALT · SAFE",
      airflowLabel: "ROOM AIRFLOW",
      airflowValue: "LOW",
      conditionLabel: "VENT CYCLE",
      conditionValue: "LOCKED",
      simulationName: "TRAINING BAY 01",
    },
    collectorPath: {
      shape: "oval",
      centerX: 642,
      centerY: 360,
      radiusX: 86,
      radiusY: 31,
      speed: 0.00022,
      phases: [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3],
    },
    mirrorLayout: {
      A1: { x: 514, y: 405, scale: 0.34, collector: 1, active: true },
      A2: { x: 770, y: 405, scale: 0.34, collector: 1, active: true },
      A3: { x: 446, y: 454, scale: 0.45, collector: 0, active: true },
      A4: { x: 838, y: 454, scale: 0.45, collector: 2, active: true },
      A5: { x: 925, y: 470, scale: 0.4, collector: 2, active: false },
      A6: { x: 348, y: 548, scale: 0.64, collector: 0, active: true },
      A7: { x: 930, y: 548, scale: 0.64, collector: 2, active: true },
      A8: { x: 292, y: 625, scale: 0.79, collector: 0, active: true },
      A9: { x: 988, y: 625, scale: 0.79, collector: 2, active: false },
    },
    hazards: {
      ventsEnabled: false,
      shadowEnabled: false,
      ventCycleMs: 30_000,
      ventWarningMs: 1_800,
      ventEruptionMs: 3_200,
      ventCooldownMs: 900,
      ventRadius: 74,
      shadowDelayMs: 3_000,
      shadowTrailDurationMs: 900,
      shadowRadius: 36,
      vents: [
        { id: "V1", x: 244, y: 488, scale: 0.72, startDelay: 0, endX: 244, endY: 488, direction: 1 },
        { id: "V2", x: 1036, y: 488, scale: 0.72, startDelay: 0, endX: 1036, endY: 488, direction: -1 },
      ],
    },
  },
  2: {
    name: "HIGH PRESSURE FINALE",
    durationMs: 24 * 60_000,
    tutorial: false,
    environment: {
      palette: "pressure",
      roomName: "BASALT CRUST FINALE",
      roomDetail: "PRESSURE VAULT",
      airflowLabel: "PRESSURE",
      airflowValue: "HIGH",
      conditionLabel: "SHADOW TRAIL",
      conditionValue: "3 SEC ECHO",
      simulationName: "PRESSURE VAULT",
    },
    collectorPath: {
      shape: "figure-eight",
      centerX: 642,
      centerY: 360,
      radiusX: 112,
      radiusY: 46,
      speed: 0.00029,
      phases: [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3],
    },
    mirrorLayout: {
      A1: { x: 530, y: 414, scale: 0.32, collector: 1, active: true },
      A2: { x: 754, y: 414, scale: 0.32, collector: 1, active: true },
      A3: { x: 420, y: 465, scale: 0.48, collector: 0, active: true },
      A4: { x: 860, y: 465, scale: 0.48, collector: 2, active: true },
      A5: { x: 940, y: 494, scale: 0.4, collector: 2, active: false },
      A6: { x: 320, y: 560, scale: 0.68, collector: 0, active: true },
      A7: { x: 960, y: 560, scale: 0.68, collector: 2, active: true },
      A8: { x: 270, y: 628, scale: 0.82, collector: 0, active: true },
      A9: { x: 1010, y: 628, scale: 0.82, collector: 2, active: false },
    },
    hazards: {
      ventsEnabled: true,
      shadowEnabled: true,
      ventCycleMs: 30_000,
      ventWarningMs: 1_800,
      ventEruptionMs: 3_200,
      ventCooldownMs: 900,
      ventRadius: 74,
      shadowDelayMs: 3_000,
      shadowTrailDurationMs: 900,
      shadowRadius: 36,
      vents: [
        { id: "V1", x: 262, y: 484, scale: 0.85, startDelay: 3_000, endX: 860, endY: 320, direction: 1 },
        { id: "V2", x: 1030, y: 474, scale: 0.72, startDelay: 10_000, endX: 420, endY: 320, direction: -1 },
        { id: "V3", x: 365, y: 589, scale: 0.52, startDelay: 17_000, endX: 820, endY: 315, direction: -1 },
        { id: "V4", x: 930, y: 580, scale: 0.55, startDelay: 24_000, endX: 460, endY: 315, direction: 1 },
      ],
    },
  },
};
const MIN_ILLUMINATION_PERCENT = 80;
const SCORE_POINTS_PER_LIT_SECOND = 10;
const SCORE_POINTS_PER_ILLUMINATION_PERCENT = 0.25;
const LEVEL_COMPLETION_BONUS = { 1: 1_000, 2: 5_000 };
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const mirrors = [
  { id: "A1", x: 514, y: 405, scale: 0.34, phase: 0.2, collector: 1, azimuth: 0, elevation: 0, visualAzimuth: 0, visualElevation: 0, active: true },
  { id: "A2", x: 770, y: 405, scale: 0.34, phase: 1.1, collector: 1, azimuth: 0, elevation: 0, visualAzimuth: 0, visualElevation: 0, active: true },
  { id: "A3", x: 446, y: 454, scale: 0.45, phase: 2.2, collector: 0, azimuth: 0, elevation: 0, visualAzimuth: 0, visualElevation: 0, active: true },
  { id: "A4", x: 838, y: 454, scale: 0.45, phase: 3.3, collector: 2, azimuth: 0, elevation: 0, visualAzimuth: 0, visualElevation: 0, active: true },
  { id: "A5", x: 925, y: 470, scale: 0.4, phase: 4.1, collector: 2, azimuth: 0, elevation: 0, visualAzimuth: 0, visualElevation: 0, active: false },
  { id: "A6", x: 348, y: 548, scale: 0.64, phase: 4.8, collector: 0, azimuth: 0, elevation: 0, visualAzimuth: 0, visualElevation: 0, active: true },
  { id: "A7", x: 930, y: 548, scale: 0.64, phase: 5.5, collector: 2, azimuth: 0, elevation: 0, visualAzimuth: 0, visualElevation: 0, active: true },
  { id: "A8", x: 292, y: 625, scale: 0.79, phase: 6.2, collector: 0, azimuth: 0, elevation: 0, visualAzimuth: 0, visualElevation: 0, active: true },
  { id: "A9", x: 988, y: 625, scale: 0.79, phase: 6.9, collector: 2, azimuth: 0, elevation: 0, visualAzimuth: 0, visualElevation: 0, active: false },
];
let basaltVents = [];
const shadowPathHistory = [];
const trailingShadow = { active: false, x: 0, y: 0, path: [] };
const solarCollectors = [
  { id: "C1", x: 642, y: 360, phase: 0, scale: 0.82, receiving: false },
  { id: "C2", x: 642, y: 360, phase: (Math.PI * 2) / 3, scale: 0.82, receiving: false },
  { id: "C3", x: 642, y: 360, phase: (Math.PI * 4) / 3, scale: 0.82, receiving: false },
];
let controllableMirrors = mirrors.filter((mirror) => mirror.active);
const aimReadout = document.getElementById("aim-readout");
const liveStatus = document.getElementById("mirror-live-status");
const objectiveClock = document.getElementById("objective-clock");
const objectiveProgress = document.getElementById("objective-progress");
const objectiveProgressFill = document.getElementById("objective-progress-fill");
const objectiveStatus = document.getElementById("objective-status");
const missionPanel = document.querySelector(".mission-panel");
const completionBanner = document.getElementById("completion-banner");
const gameOverlay = document.getElementById("game-overlay");
const mainMenuPanel = document.getElementById("main-menu-panel");
const pausePanel = document.getElementById("pause-panel");
const gameOverPanel = document.getElementById("game-over-panel");
const gameOverCopy = document.getElementById("game-over-copy");
const startGameButton = document.getElementById("start-game-button");
const pauseButton = document.getElementById("pause-button");
const restartButton = document.getElementById("restart-button");
const resumeGameButton = document.getElementById("resume-game-button");
const pauseRestartButton = document.getElementById("pause-restart-button");
const pauseMenuButton = document.getElementById("pause-menu-button");
const victoryContinueButton = document.getElementById("victory-continue-button");
const victoryRestartButton = document.getElementById("victory-restart-button");
const victoryMenuButton = document.getElementById("victory-menu-button");
const gameOverRestartButton = document.getElementById("game-over-restart-button");
const gameOverMenuButton = document.getElementById("game-over-menu-button");
const ventStatus = document.getElementById("vent-status");
const shadowStatus = document.getElementById("shadow-status");
const tutorialStepLabel = document.getElementById("tutorial-step-label");
const tutorialStepCopy = document.getElementById("tutorial-step-copy");
const levelSelect = document.getElementById("level-select");
const roomHeader = document.getElementById("room-header");
const missionKicker = document.getElementById("mission-kicker");
const objectiveTitle = document.getElementById("objective-title");
const objectiveTotal = document.getElementById("objective-total");
const controlsHelp = document.getElementById("mirror-controls-help");
const sceneRoomName = document.getElementById("scene-room-name");
const sceneRoomDetail = document.getElementById("scene-room-detail");
const simulationCoordinate = document.getElementById("simulation-coordinate");
const environmentAirflowLabel = document.getElementById("environment-airflow-label");
const environmentAirflowValue = document.getElementById("environment-airflow-value");
const environmentConditionLabel = document.getElementById("environment-condition-label");
const environmentConditionValue = document.getElementById("environment-condition-value");
const ventLegend = document.getElementById("vent-legend");
const shadowLegend = document.getElementById("shadow-legend");
const completionKicker = document.getElementById("completion-kicker");
const completionTitle = document.getElementById("completion-title");
const completionCopy = document.getElementById("completion-copy");
const scoreValue = document.getElementById("score-value");
const integrityValue = document.getElementById("integrity-value");
let selectedMirror = controllableMirrors[0];
let hoveredMirror = null;
let dragState = null;
let frameQueued = false;
let objectiveElapsedMs = 0;
let previousObjectiveFrameTime = null;
let objectiveComplete = false;
let gameScore = 0;
const completionBonusesAwarded = new Set();
let lossNoticeUntil = 0;
let playerHasAdjustedMirror = false;
let currentLevel = 1;
let level2Unlocked = false;
let levelStartedAt = performance.now();
let gameState = "menu";
let pauseStartedAt = null;
let hazardHits = 0;
let hazardContactArmed = true;
const MAX_HAZARD_HITS = 3;

if (!(aimReadout instanceof HTMLElement) || !(liveStatus instanceof HTMLElement)
  || !(objectiveClock instanceof HTMLElement) || !(objectiveProgress instanceof HTMLElement)
  || !(objectiveProgressFill instanceof HTMLElement) || !(objectiveStatus instanceof HTMLElement)
  || !(missionPanel instanceof HTMLElement) || !(completionBanner instanceof HTMLElement)
  || !(gameOverlay instanceof HTMLElement) || !(mainMenuPanel instanceof HTMLElement)
  || !(pausePanel instanceof HTMLElement) || !(gameOverPanel instanceof HTMLElement)
  || !(gameOverCopy instanceof HTMLElement) || !(startGameButton instanceof HTMLButtonElement)
  || !(pauseButton instanceof HTMLButtonElement) || !(restartButton instanceof HTMLButtonElement)
  || !(resumeGameButton instanceof HTMLButtonElement) || !(pauseRestartButton instanceof HTMLButtonElement)
  || !(pauseMenuButton instanceof HTMLButtonElement) || !(victoryContinueButton instanceof HTMLButtonElement)
  || !(victoryRestartButton instanceof HTMLButtonElement) || !(victoryMenuButton instanceof HTMLButtonElement)
  || !(gameOverRestartButton instanceof HTMLButtonElement) || !(gameOverMenuButton instanceof HTMLButtonElement)
  || !(ventStatus instanceof HTMLElement) || !(tutorialStepLabel instanceof HTMLElement)
  || !(tutorialStepCopy instanceof HTMLElement) || !(shadowStatus instanceof HTMLElement)
  || !(levelSelect instanceof HTMLSelectElement) || !(roomHeader instanceof HTMLElement)
  || !(missionKicker instanceof HTMLElement) || !(objectiveTitle instanceof HTMLElement)
  || !(objectiveTotal instanceof HTMLElement) || !(controlsHelp instanceof HTMLElement)
  || !(sceneRoomName instanceof HTMLElement) || !(sceneRoomDetail instanceof HTMLElement)
  || !(simulationCoordinate instanceof HTMLElement)
  || !(environmentAirflowLabel instanceof HTMLElement) || !(environmentAirflowValue instanceof HTMLElement)
  || !(environmentConditionLabel instanceof HTMLElement) || !(environmentConditionValue instanceof HTMLElement)
  || !(ventLegend instanceof HTMLElement) || !(shadowLegend instanceof HTMLElement)
  || !(completionKicker instanceof HTMLElement)
  || !(completionTitle instanceof HTMLElement) || !(completionCopy instanceof HTMLElement)
  || !(scoreValue instanceof HTMLElement) || !(integrityValue instanceof HTMLElement)) {
  throw new Error("Required heliostat gameplay interface elements were not found.");
}

const finaleOption = levelSelect.querySelector('option[value="2"]');
if (!(finaleOption instanceof HTMLOptionElement)) {
  throw new Error('Required finale level option "2" was not found.');
}

const collectorReadouts = new Map();
for (const collector of solarCollectors) {
  const value = document.getElementById(`collector-${collector.id.toLowerCase()}-value`);
  const meter = document.getElementById(`collector-${collector.id.toLowerCase()}-meter`);
  const fill = meter?.firstElementChild;
  const row = meter?.closest(".collector-reading");
  if (!(value instanceof HTMLElement) || !(meter instanceof HTMLElement)
    || !(fill instanceof HTMLElement) || !(row instanceof HTMLElement)) {
    throw new Error(`Required illumination display for collector ${collector.id} was not found.`);
  }
  collectorReadouts.set(collector.id, { value, meter, fill, row });
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function currentLevelConfig() {
  const config = LEVEL_CONFIGS[currentLevel];
  if (!config) {
    throw new Error(`Configuration for level ${currentLevel} is unavailable.`);
  }
  return config;
}

function updateLevelAvailability() {
  finaleOption.disabled = !level2Unlocked;
  finaleOption.textContent = level2Unlocked ? "02 · FINALE" : "02 · FINALE · LOCKED";
}

function configureLevelAssets() {
  const config = currentLevelConfig();
  for (const mirror of mirrors) {
    const layout = config.mirrorLayout[mirror.id];
    if (!layout) {
      throw new Error(`Mirror layout for ${mirror.id} is unavailable in level ${currentLevel}.`);
    }
    mirror.x = layout.x;
    mirror.y = layout.y;
    mirror.scale = layout.scale;
    mirror.collector = layout.collector;
    mirror.active = layout.active;
    mirror.azimuth = 0;
    mirror.elevation = 0;
    mirror.visualAzimuth = 0;
    mirror.visualElevation = 0;
    mirror.ventSeverity = 0;
    mirror.ventDeflection = 0;
    mirror.ventContactId = null;
    mirror.shadowSeverity = 0;
    mirror.beam = null;
  }
  controllableMirrors = mirrors.filter((mirror) => mirror.active);
  if (controllableMirrors.length === 0) {
    throw new Error(`No controllable mirrors are configured for level ${currentLevel}.`);
  }

  config.collectorPath.phases.forEach((phase, index) => {
    const collector = solarCollectors[index];
    if (!collector) {
      throw new Error(`Collector ${index + 1} is unavailable for level ${currentLevel}.`);
    }
    collector.phase = phase;
  });
  basaltVents = config.hazards.vents.map((vent) => ({
    ...vent,
    state: "dormant",
    progress: 0,
    strength: 0,
    plumeX: vent.x,
    plumeY: vent.y,
    currentX: vent.x,
    currentY: vent.y,
  }));
}

function collectorPathPoint(angle, path) {
  const yAngle = path.shape === "figure-eight" ? angle * 2 : angle;
  return {
    x: path.centerX + Math.cos(angle) * path.radiusX,
    y: path.centerY + Math.sin(yAngle) * path.radiusY,
  };
}

function collectorPosition(time, collector) {
  const path = currentLevelConfig().collectorPath;
  const angle = time * path.speed + collector.phase;
  return { ...collectorPathPoint(angle, path), angle };
}

function positionVentOnRoute(vent, progress) {
  const easedProgress = progress * progress * (3 - 2 * progress);
  vent.currentX = vent.x + (vent.endX - vent.x) * easedProgress;
  vent.currentY = vent.y + (vent.endY - vent.y) * easedProgress;
  vent.plumeX = vent.currentX;
  vent.plumeY = vent.currentY;
}

function angleDegrees(angle) {
  return Math.round((angle * 180) / Math.PI);
}

function announceAim(announce = true) {
  const yaw = angleDegrees(selectedMirror.azimuth);
  const tilt = angleDegrees(selectedMirror.elevation);
  aimReadout.textContent = `${selectedMirror.id} · YAW ${yaw}° · TILT ${tilt}°`;
  if (announce) {
    liveStatus.textContent = `Mirror ${selectedMirror.id}, yaw ${yaw} degrees, tilt ${tilt} degrees.`;
  }
}

function mirrorCenter(mirror) {
  return { x: mirror.x, y: mirror.y - 65 * mirror.scale };
}

function updateSolarCollectors(time) {
  for (const collector of solarCollectors) {
    const position = collectorPosition(time, collector);
    collector.x = position.x;
    collector.y = position.y;
    collector.scale = 0.68 + ((Math.sin(position.angle) + 1) / 2) * 0.28;
  }
}

function updateVentHazards(time) {
  const config = currentLevelConfig();
  const hazards = config.hazards;
  if (!hazards.ventsEnabled || reducedMotion.matches) {
    for (const vent of basaltVents) {
      vent.state = "dormant";
      vent.progress = 0;
      vent.strength = 0;
      positionVentOnRoute(vent, 0);
    }
    for (const mirror of mirrors) {
      mirror.ventSeverity = 0;
      mirror.ventDeflection = 0;
    }
    ventStatus.classList.remove("is-warning", "is-erupting", "is-cooling", "is-disabled", "is-contact");
    ventStatus.classList.add("is-quiet");
    const disabled = !hazards.ventsEnabled;
    const statusText = disabled
      ? "CYCLE LOCKED · SAFE ROOM"
      : "CYCLE PAUSED · REDUCED MOTION";
    ventStatus.classList.toggle("is-disabled", disabled);
    if (ventStatus.textContent !== statusText) {
      ventStatus.textContent = statusText;
    }
    return;
  }

  for (const vent of basaltVents) {
    const elapsed = time - vent.startDelay;
    if (elapsed < 0) {
      vent.state = "dormant";
      vent.progress = 0;
      vent.strength = 0;
      positionVentOnRoute(vent, 0);
      continue;
    }

    const cycleTime = elapsed % hazards.ventCycleMs;
    if (cycleTime < hazards.ventWarningMs) {
      vent.state = "warning";
      vent.progress = cycleTime / hazards.ventWarningMs;
      vent.strength = 0;
      positionVentOnRoute(vent, 0);
    } else if (cycleTime < hazards.ventWarningMs + hazards.ventEruptionMs) {
      vent.state = "erupting";
      vent.progress = (cycleTime - hazards.ventWarningMs) / hazards.ventEruptionMs;
      vent.strength = Math.sin(Math.PI * vent.progress);
      positionVentOnRoute(vent, vent.progress);
    } else if (cycleTime < hazards.ventWarningMs + hazards.ventEruptionMs + hazards.ventCooldownMs) {
      vent.state = "cooling";
      const cooldownProgress = (cycleTime - hazards.ventWarningMs - hazards.ventEruptionMs)
        / hazards.ventCooldownMs;
      vent.progress = 1 - cooldownProgress;
      vent.strength = 0;
      positionVentOnRoute(vent, vent.progress);
    } else {
      vent.state = "dormant";
      vent.progress = 0;
      vent.strength = 0;
      positionVentOnRoute(vent, 0);
    }
  }

  for (const mirror of mirrors) {
    const point = mirrorCenter(mirror);
    let strongestDisturbance = 0;
    let deflectionDirection = 0;
    let contactVentId = null;
    for (const vent of basaltVents) {
      if (vent.state !== "erupting") {
        continue;
      }
      const distance = Math.hypot(point.x - vent.currentX, point.y - vent.currentY);
      const proximity = clamp(1 - distance / hazards.ventRadius, 0, 1);
      const disturbance = proximity * proximity * vent.strength;
      if (disturbance > strongestDisturbance) {
        strongestDisturbance = disturbance;
        deflectionDirection = vent.direction;
        contactVentId = vent.id;
      }
    }
    mirror.ventSeverity = strongestDisturbance;
    mirror.ventDeflection = deflectionDirection * strongestDisturbance * 0.075;
    mirror.ventContactId = contactVentId;
  }

  const activeVent = basaltVents.find((vent) => vent.state === "erupting");
  const warningVent = basaltVents.find((vent) => vent.state === "warning");
  const coolingVent = basaltVents.find((vent) => vent.state === "cooling");
  const state = activeVent ? "erupting" : warningVent ? "warning" : coolingVent ? "cooling" : "quiet";
  const contactVent = selectedMirror.ventSeverity >= 0.2
    ? basaltVents.find((vent) => vent.id === selectedMirror.ventContactId)
    : null;
  const statusText = contactVent
    ? `CONTACT · ${selectedMirror.id} BUFFETED BY ${contactVent.id}`
    : activeVent
      ? `${activeVent.id} · MOVING ERUPTION / ARRAY AT RISK`
      : warningVent
      ? `${warningVent.id} · ROUTE MARKED / PRESSURE RISING`
      : coolingVent
        ? `${coolingVent.id} · COOLING / ROUTE CLEARING`
        : "DORMANT · ROUTES CLEAR";
  for (const status of ["quiet", "warning", "erupting", "cooling"]) {
    ventStatus.classList.toggle(`is-${status}`, state === status);
  }
  ventStatus.classList.remove("is-disabled");
  ventStatus.classList.toggle("is-contact", Boolean(contactVent));
  if (ventStatus.textContent !== statusText) {
    ventStatus.textContent = statusText;
  }
}

function updateShadowHazard(time) {
  const config = currentLevelConfig();
  const hazards = config.hazards;
  if (!hazards.shadowEnabled) {
    trailingShadow.active = false;
    trailingShadow.path = [];
    shadowStatus.hidden = true;
    shadowStatus.classList.remove("is-active", "is-paused", "is-contact");
    shadowPathHistory.length = 0;
    return;
  }

  shadowStatus.hidden = false;
  if (reducedMotion.matches) {
    trailingShadow.active = false;
    trailingShadow.path = [];
    shadowPathHistory.length = 0;
    shadowStatus.classList.remove("is-active");
    shadowStatus.classList.add("is-paused");
    shadowStatus.textContent = "PAUSED · REDUCED MOTION";
    return;
  }
  shadowStatus.classList.remove("is-paused");

  const delayedTime = time - hazards.shadowDelayMs;
  const delayedPoint = shadowPointAt(delayedTime);
  if (!delayedPoint) {
    trailingShadow.active = false;
    trailingShadow.path = [];
  } else {
    trailingShadow.x = delayedPoint.x;
    trailingShadow.y = delayedPoint.y;
    trailingShadow.active = true;
    const trailStartTime = delayedTime - hazards.shadowTrailDurationMs;
    const trailStart = shadowPointAt(trailStartTime);
    trailingShadow.path = [
      ...(trailStart ? [trailStart] : []),
      ...shadowPathHistory.filter((point) => point.time > trailStartTime && point.time < delayedTime),
      delayedPoint,
    ];
  }

  const statusText = trailingShadow.active
    ? "RETRACING · 3.0S DELAY"
    : "ECHO FORMING · 3S DELAY";
  shadowStatus.classList.toggle("is-active", trailingShadow.active);
  if (shadowStatus.textContent !== statusText) {
    shadowStatus.textContent = statusText;
  }
}

function shadowPointAt(time) {
  if (time < 0 || shadowPathHistory.length === 0) {
    return null;
  }

  for (let index = 0; index < shadowPathHistory.length; index += 1) {
    const point = shadowPathHistory[index];
    if (point.time === time) {
      return point;
    }
    const laterPoint = shadowPathHistory[index + 1];
    if (laterPoint && point.time < time && time < laterPoint.time) {
      const progress = (time - point.time) / (laterPoint.time - point.time);
      return {
        time,
        x: point.x + (laterPoint.x - point.x) * progress,
        y: point.y + (laterPoint.y - point.y) * progress,
      };
    }
  }
  return null;
}

function recordShadowAimpoint(time) {
  const hazards = currentLevelConfig().hazards;
  if (!hazards.shadowEnabled || reducedMotion.matches || !selectedMirror.beam) {
    return;
  }

  const lastPoint = shadowPathHistory[shadowPathHistory.length - 1];
  if (lastPoint && (time <= lastPoint.time || time - lastPoint.time < 16)) {
    return;
  }
  const aimpoint = selectedMirror.beam.closestPoint;
  shadowPathHistory.push({ time, x: aimpoint.x, y: aimpoint.y });
  const oldestNeededTime = time - hazards.shadowDelayMs - hazards.shadowTrailDurationMs - 250;
  while (shadowPathHistory.length > 2 && shadowPathHistory[1].time < oldestNeededTime) {
    shadowPathHistory.shift();
  }
}

function requiredMirrorAngle(mirror, target) {
  const point = mirrorCenter(mirror);
  const incomingX = point.x - SUN_POSITION.x;
  const incomingY = point.y - SUN_POSITION.y;
  const incomingLength = Math.hypot(incomingX, incomingY);
  const outgoingX = target.x - point.x;
  const outgoingY = target.y - point.y;
  const outgoingLength = Math.hypot(outgoingX, outgoingY);
  const normalX = incomingX / incomingLength - outgoingX / outgoingLength;
  const normalY = incomingY / incomingLength - outgoingY / outgoingLength;
  return Math.atan2(normalY, normalX) - Math.PI / 2;
}

function mirrorSurfaceAngle(mirror) {
  return mirror.baseAngle + mirror.visualElevation + mirror.visualAzimuth * 0.55 + mirror.ventDeflection;
}

function shadowCoverageForRay(point, direction, rayDistance) {
  if (!trailingShadow.active || rayDistance <= 0) {
    return 0;
  }

  let coverage = 0;
  for (const shadowPoint of trailingShadow.path) {
    const toShadowX = shadowPoint.x - point.x;
    const toShadowY = shadowPoint.y - point.y;
    const alongRay = clamp(toShadowX * direction.x + toShadowY * direction.y, 0, rayDistance);
    const nearestX = point.x + direction.x * alongRay;
    const nearestY = point.y + direction.y * alongRay;
    const distance = Math.hypot(shadowPoint.x - nearestX, shadowPoint.y - nearestY);
    coverage = Math.max(
      coverage,
      clamp(1 - distance / currentLevelConfig().hazards.shadowRadius, 0, 1),
    );
  }
  return coverage;
}

function reflectedBeamFor(mirror) {
  const point = mirrorCenter(mirror);
  const angle = mirrorSurfaceAngle(mirror);
  const normalX = -Math.sin(angle);
  const normalY = Math.cos(angle);
  const incomingX = point.x - SUN_POSITION.x;
  const incomingY = point.y - SUN_POSITION.y;
  const incomingLength = Math.hypot(incomingX, incomingY);
  const incidentX = incomingX / incomingLength;
  const incidentY = incomingY / incomingLength;
  const incidence = incidentX * normalX + incidentY * normalY;
  const reflectedX = incidentX - 2 * incidence * normalX;
  const reflectedY = incidentY - 2 * incidence * normalY;
  const reflectedLength = Math.hypot(reflectedX, reflectedY);
  const direction = { x: reflectedX / reflectedLength, y: reflectedY / reflectedLength };
  const collector = solarCollectors[mirror.collector];
  const toCollectorX = collector.x - point.x;
  const toCollectorY = collector.y - point.y;
  const distanceAlong = toCollectorX * direction.x + toCollectorY * direction.y;
  const closestDistance = Math.max(0, distanceAlong);
  const closestPoint = {
    x: point.x + direction.x * closestDistance,
    y: point.y + direction.y * closestDistance,
  };
  const missDistance = distanceAlong > 0
    ? Math.hypot(collector.x - closestPoint.x, collector.y - closestPoint.y)
    : Infinity;
  const captureRadius = 58 * collector.scale;
  const geometricIntensity = distanceAlong > 0
    ? clamp(1 - (missDistance / captureRadius) ** 2, 0, 1)
    : 0;
  const shadowCoverage = shadowCoverageForRay(point, direction, distanceAlong);
  const intensity = geometricIntensity
    * (1 - mirror.ventSeverity * 0.18)
    * (1 - shadowCoverage * 0.82);
  const rayLength = distanceAlong > 0
    ? clamp(distanceAlong + 18, 90, 420)
    : 340;

  return {
    point,
    direction,
    closestPoint,
    end: {
      x: point.x + direction.x * rayLength,
      y: point.y + direction.y * rayLength,
    },
    distanceAlong,
    intensity,
    shadowCoverage,
  };
}

function updateCollectorReception() {
  for (const collector of solarCollectors) {
    collector.receiving = false;
    collector.rotation = 0;
    collector.power = 0;
    collector.mirrorCount = 0;
  }

  for (const mirror of mirrors) {
    mirror.beam = null;
    mirror.shadowSeverity = 0;
    if (!mirror.active) {
      continue;
    }

    const collector = solarCollectors[mirror.collector];
    const beam = reflectedBeamFor(mirror);
    mirror.beam = beam;
    mirror.shadowSeverity = beam.shadowCoverage;
    collector.rotation = Math.atan2(collector.y - beam.point.y, collector.x - beam.point.x) + Math.PI / 2;
    collector.power += beam.intensity;
    collector.mirrorCount += 1;
  }

  for (const collector of solarCollectors) {
    const ratio = collector.mirrorCount > 0 ? collector.power / collector.mirrorCount : 0;
    let ventSeverity = 0;
    for (const vent of basaltVents) {
      if (vent.state !== "erupting") {
        continue;
      }
      const distance = Math.hypot(collector.x - vent.currentX, collector.y - vent.currentY);
      const exposure = clamp(1 - distance / currentLevelConfig().hazards.ventRadius, 0, 1) * vent.strength;
      ventSeverity = Math.max(ventSeverity, exposure);
    }
    collector.illumination = Math.round(ratio * (1 - ventSeverity * 0.16) * 100);
    collector.receiving = collector.illumination > 0;

    const display = collectorReadouts.get(collector.id);
    if (!display) {
      throw new Error(`Illumination display for collector ${collector.id} is unavailable.`);
    }
    const percent = `${collector.illumination}%`;
    if (display.value.textContent !== percent) {
      display.value.textContent = percent;
      display.fill.style.width = percent;
      display.meter.setAttribute("aria-valuenow", String(collector.illumination));
      display.row.classList.toggle("is-lit", collector.receiving);
    }
  }

  const shadowContact = trailingShadow.active && selectedMirror.shadowSeverity >= 0.18;
  shadowStatus.classList.toggle("is-contact", shadowContact);
  const ventContact = selectedMirror.ventSeverity >= 0.2;
  if (ventContact || shadowContact) {
    registerHazardContact();
  } else {
    hazardContactArmed = true;
  }
  const shadowText = shadowContact
    ? `CONTACT · ${selectedMirror.id} BEAM SHADOWED`
    : trailingShadow.active
      ? "RETRACING · 3.0S DELAY"
      : "ECHO FORMING · 3S DELAY";
  if (!shadowStatus.hidden && shadowStatus.textContent !== shadowText) {
    shadowStatus.textContent = shadowText;
  }
}

function initializeMirrorAlignment() {
  updateSolarCollectors(0);
  for (const mirror of mirrors) {
    mirror.baseAngle = requiredMirrorAngle(mirror, solarCollectors[mirror.collector]);
  }
}

function formatObjectiveTime(timeMs) {
  const totalSeconds = Math.floor(timeMs / 1000);
  const minutes = Math.floor(totalSeconds / 60).toString().padStart(2, "0");
  const seconds = (totalSeconds % 60).toString().padStart(2, "0");
  return `${minutes}:${seconds}`;
}

function formatScore(value) {
  return Math.floor(value).toLocaleString("en-US");
}

function updateScoreDisplay() {
  const formattedScore = formatScore(gameScore);
  if (scoreValue.textContent !== formattedScore) {
    scoreValue.textContent = formattedScore;
  }
}

function updateIntegrityDisplay() {
  integrityValue.textContent = `${MAX_HAZARD_HITS - hazardHits} / ${MAX_HAZARD_HITS}`;
}

function setGameState(state) {
  gameState = state;
  gameOverlay.hidden = state === "playing";
  mainMenuPanel.hidden = state !== "menu";
  pausePanel.hidden = state !== "paused";
  completionBanner.hidden = state !== "victory";
  gameOverPanel.hidden = state !== "game-over";
  pauseButton.hidden = state !== "playing";
  restartButton.hidden = state !== "playing";
  victoryContinueButton.hidden = !(state === "victory" && currentLevel === 1 && level2Unlocked);
  if (state === "menu") {
    startGameButton.focus({ preventScroll: true });
  } else if (state === "playing") {
    canvas.focus({ preventScroll: true });
  } else if (state === "paused") {
    resumeGameButton.focus({ preventScroll: true });
  } else if (state === "victory") {
    (victoryContinueButton.hidden ? victoryRestartButton : victoryContinueButton).focus({ preventScroll: true });
  } else if (state === "game-over") {
    gameOverRestartButton.focus({ preventScroll: true });
  }
}

function resetObjectiveProgress() {
  objectiveElapsedMs = 0;
  previousObjectiveFrameTime = null;
  const durationMs = currentLevelConfig().durationMs;
  objectiveClock.firstChild.textContent = formatObjectiveTime(durationMs);
  objectiveProgressFill.style.width = "100%";
  objectiveProgress.setAttribute("aria-valuenow", String(durationMs / 1000));
  missionPanel.classList.remove("is-holding");
}

function resetLevel(level) {
  currentLevel = level;
  configureLevelAssets();
  levelStartedAt = performance.now();
  pauseStartedAt = null;
  objectiveComplete = false;
  lossNoticeUntil = 0;
  playerHasAdjustedMirror = false;
  hazardHits = 0;
  hazardContactArmed = true;
  missionPanel.classList.remove("is-holding", "is-complete");
  objectiveStatus.textContent = "AIM A MIRROR TO BEGIN";
  resetObjectiveProgress();
  updateIntegrityDisplay();

  selectedMirror = controllableMirrors[0];
  hoveredMirror = null;
  dragState = null;
  shadowPathHistory.length = 0;
  trailingShadow.active = false;
  trailingShadow.path = [];
  updateSolarCollectors(0);
  initializeMirrorAlignment();
  updateVentHazards(0);
  updateCollectorReception();
  updateLevelPresentation();
  announceAim(false);
  requestRender();
}

function startNewRun() {
  level2Unlocked = false;
  gameScore = 0;
  completionBonusesAwarded.clear();
  updateScoreDisplay();
  resetLevel(1);
  setGameState("playing");
}

function restartCurrentLevel() {
  resetLevel(currentLevel);
  setGameState("playing");
}

function returnToMainMenu() {
  level2Unlocked = false;
  gameScore = 0;
  completionBonusesAwarded.clear();
  updateScoreDisplay();
  resetLevel(1);
  objectiveStatus.textContent = "START THE TRAINING RUN";
  setGameState("menu");
}

function pauseGame() {
  if (gameState !== "playing") {
    return;
  }
  pauseStartedAt = performance.now();
  previousObjectiveFrameTime = null;
  setGameState("paused");
  requestRender();
}

function resumeGame() {
  if (gameState !== "paused" || pauseStartedAt === null) {
    return;
  }
  levelStartedAt += performance.now() - pauseStartedAt;
  pauseStartedAt = null;
  previousObjectiveFrameTime = null;
  setGameState("playing");
  requestRender();
}

function registerHazardContact() {
  if (gameState !== "playing" || !hazardContactArmed) {
    return;
  }
  hazardHits += 1;
  hazardContactArmed = false;
  updateIntegrityDisplay();
  if (hazardHits >= MAX_HAZARD_HITS) {
    gameOverCopy.textContent = "Three distinct hazard contacts overwhelmed the selected heliostat. Restart the level to try again.";
    setGameState("game-over");
  }
}

function updateObjective(time) {
  if (objectiveComplete || gameState !== "playing") {
    return;
  }

  const config = currentLevelConfig();
  const objectiveDurationMs = config.durationMs;
  const awaitingAim = !playerHasAdjustedMirror;
  const allCollectorsLit = !awaitingAim && solarCollectors.every(
    (collector) => collector.illumination >= MIN_ILLUMINATION_PERCENT,
  );
  if (awaitingAim) {
    objectiveElapsedMs = 0;
    previousObjectiveFrameTime = null;
    missionPanel.classList.remove("is-holding");
    objectiveStatus.textContent = "AIM A MIRROR TO BEGIN";
  } else if (!allCollectorsLit || document.hidden) {
    if (objectiveElapsedMs > 0) {
      lossNoticeUntil = time + 1800;
    }
    objectiveElapsedMs = 0;
    previousObjectiveFrameTime = null;
    missionPanel.classList.remove("is-holding");
    objectiveStatus.textContent = time < lossNoticeUntil
      ? "LIGHT LOST · TIMER RESET"
      : "ALIGN ALL 3 COLLECTORS";
  } else {
    if (previousObjectiveFrameTime === null) {
      previousObjectiveFrameTime = time;
    } else {
      const frameDelta = Math.max(0, Math.min(time - previousObjectiveFrameTime, 100));
      const scoreFrameDelta = Math.min(frameDelta, objectiveDurationMs - objectiveElapsedMs);
      objectiveElapsedMs = Math.min(objectiveDurationMs, objectiveElapsedMs + frameDelta);
      previousObjectiveFrameTime = time;
      const averageIllumination = solarCollectors.reduce(
        (total, collector) => total + collector.illumination,
        0,
      ) / solarCollectors.length;
      const qualityBonus = Math.max(0, averageIllumination - MIN_ILLUMINATION_PERCENT)
        * SCORE_POINTS_PER_ILLUMINATION_PERCENT;
      gameScore += (scoreFrameDelta / 1000) * (SCORE_POINTS_PER_LIT_SECOND + qualityBonus);
      updateScoreDisplay();
    }
    missionPanel.classList.add("is-holding");
    objectiveStatus.textContent = objectiveElapsedMs > 0
      ? "SUNLIGHT MAINTAINED"
      : `LIGHT LOCKED · HOLD FOR ${formatObjectiveTime(objectiveDurationMs)}`;
  }

  const remainingMs = Math.max(0, objectiveDurationMs - objectiveElapsedMs);
  const remainingSeconds = Math.ceil(remainingMs / 1000);
  objectiveClock.firstChild.textContent = formatObjectiveTime(remainingSeconds * 1000);
  objectiveProgressFill.style.width = `${(remainingMs / objectiveDurationMs) * 100}%`;
  objectiveProgress.setAttribute("aria-valuenow", String(remainingSeconds));

  if (objectiveElapsedMs >= objectiveDurationMs) {
    objectiveComplete = true;
    missionPanel.classList.remove("is-holding");
    missionPanel.classList.add("is-complete");
    const completionBonus = LEVEL_COMPLETION_BONUS[currentLevel];
    const awardedCompletionBonus = !completionBonusesAwarded.has(currentLevel);
    if (awardedCompletionBonus) {
      gameScore += completionBonus;
      completionBonusesAwarded.add(currentLevel);
      updateScoreDisplay();
    }
    if (currentLevel === 1) {
      level2Unlocked = true;
      updateLevelAvailability();
      objectiveStatus.textContent = "LEVEL 01 COMPLETE · FINALE UNLOCKED";
      completionCopy.textContent = awardedCompletionBonus
        ? `Training complete. Level 02 · Finale is unlocked. +${formatScore(completionBonus)} score bonus.`
        : "Training complete. Level 02 · Finale is unlocked.";
    } else {
      objectiveStatus.textContent = awardedCompletionBonus
        ? `LEVEL ${String(currentLevel).padStart(2, "0")} COMPLETE · +${formatScore(completionBonus)} SCORE`
        : `LEVEL ${String(currentLevel).padStart(2, "0")} COMPLETE`;
      if (awardedCompletionBonus) {
        completionCopy.textContent = `All three collectors held at 80% or higher for the full ${formatObjectiveTime(config.durationMs)} cycle. +${formatScore(completionBonus)} score bonus.`;
      }
    }
    setGameState("victory");
  }
}

function updateTutorial() {
  const config = currentLevelConfig();
  const level = String(currentLevel).padStart(2, "0");
  let stepLabel;
  let stepCopy;
  if (config.tutorial) {
    stepLabel = objectiveComplete
      ? `LEVEL ${level} CLEAR`
      : playerHasAdjustedMirror
        ? "STEP 2 / 2"
        : "STEP 1 / 2";
    stepCopy = objectiveComplete
      ? "Training complete. All three collectors held 80%+ for 60 seconds. Level 02 · Finale is unlocked."
      : playerHasAdjustedMirror
        ? "Track all 3 moving collectors. Keep every meter at 80% or higher for 60 continuous seconds."
        : "Select a mirror; drag or use arrows to aim. Shift gives fine control; Page Up/Down selects. Keep all 3 at 80%+ for 60 seconds.";
  } else {
    stepLabel = objectiveComplete ? `LEVEL ${level} CLEAR` : "FINAL";
    stepCopy = objectiveComplete
      ? `All three collectors held at 80% or higher for the full ${formatObjectiveTime(config.durationMs)} cycle.`
      : `Hold all 3 collectors at 80%+ for ${formatObjectiveTime(config.durationMs)}. Track the faster figure-eight collector route. Amber vent sweeps buffet nearby mirrors and the 3-second shadow can block reflected beams.`;
  }
  if (tutorialStepLabel.textContent !== stepLabel) {
    tutorialStepLabel.textContent = stepLabel;
  }
  if (tutorialStepCopy.textContent !== stepCopy) {
    tutorialStepCopy.textContent = stepCopy;
  }
}

configureLevelAssets();
selectedMirror = controllableMirrors[0];
initializeMirrorAlignment();
updateCollectorReception();
updateLevelAvailability();
updateScoreDisplay();

function updateLevelPresentation() {
  const config = currentLevelConfig();
  const environment = config.environment;
  const hazards = config.hazards;
  const level = String(currentLevel).padStart(2, "0");
  const duration = formatObjectiveTime(config.durationMs);
  updateLevelAvailability();
  levelSelect.value = String(currentLevel);
  roomHeader.textContent = config.tutorial
    ? `TUTORIAL CHAMBER · LEVEL ${level}`
    : `HIGH PRESSURE FINALE · LEVEL ${level}`;
  missionKicker.textContent = config.tutorial ? `LEVEL ${level} TUTORIAL` : `LEVEL ${level} FINALE`;
  objectiveTitle.textContent = config.tutorial ? "Hold the Solar Line" : "High-Pressure Finale";
  objectiveTotal.textContent = ` / ${duration}`;
  objectiveProgress.setAttribute("aria-valuemax", String(config.durationMs / 1000));
  sceneRoomName.textContent = environment.roomName;
  sceneRoomDetail.textContent = environment.roomDetail;
  environmentAirflowLabel.textContent = environment.airflowLabel;
  environmentAirflowValue.textContent = environment.airflowValue;
  environmentConditionLabel.textContent = environment.conditionLabel;
  environmentConditionValue.textContent = environment.conditionValue;
  simulationCoordinate.textContent = `SIMULATION · ${environment.simulationName}`;
  shadowStatus.hidden = !hazards.shadowEnabled;
  ventLegend.hidden = !hazards.ventsEnabled;
  shadowLegend.hidden = !hazards.shadowEnabled;
  completionKicker.textContent = `LEVEL ${level} CLEAR`;
  completionTitle.textContent = config.tutorial ? "Tutorial complete" : "Finale complete";
  completionCopy.textContent = config.tutorial
    ? `All three collectors stayed at 80% or higher for ${duration}.`
    : `All three collectors held at 80% or higher for the full ${duration} cycle.`;
  canvas.textContent = config.tutorial
    ? "A controlled training room with a visible sun, incoming gold sunbeams, cyan reflected beams, and moving solar collectors on a marked track. The vent cycle is disabled."
    : "A high-pressure basalt room with moving collectors, basalt vents that sweep marked routes across the collector track, and a shadow that retraces the selected mirror aimpoint's path with an exact three-second delay.";
  canvas.setAttribute(
    "aria-label",
    config.tutorial
      ? "Level 1 controlled heliostat training room with moving collectors. Keep all three collectors at 80 percent illumination for 60 seconds; vent hazards are disabled."
      : "Level 2 high-pressure finale. Keep all three moving collectors at 80 percent illumination for 24 minutes while basalt vents sweep marked routes across the collector track and a shadow retraces the selected mirror aimpoint's path exactly three seconds later.",
  );
  controlsHelp.textContent = config.tutorial
    ? "Level 1 is a cool, controlled training chamber with a broad oval collector route, a compact mirror arrangement, and inactive vents. Keep each collector at or above 80 percent for 60 continuous seconds; any dip resets the timer. Earn score for maintained illumination, with extra points for illumination above 80 percent and a one-time level-clear bonus. Level 2 remains locked until this objective is complete. Select a mirror by clicking or tapping it. Drag horizontally to rotate its azimuth and vertically to adjust its elevation. When the scene is focused, use Page Up and Page Down to select active mirrors, arrow keys to aim, Shift for finer control, and Home to reset both axes."
    : "Level 2 is the high-pressure finale, with a warmer pressure-vault environment, a faster figure-eight collector path, a shifted mirror arrangement, cycling vents, and the 3-second shadow. Keep all collectors at or above 80 percent for 24 minutes; any dip resets the timer. Earn score while all collectors stay lit; higher illumination earns more, and level completion grants a one-time bonus. Vent contact buffets the selected mirror. The shadow retraces its recorded aimpoint exactly three seconds later and dims beams it crosses. CONTACT warnings and pulsing rings show interference. Select a mirror by clicking or tapping it. Drag horizontally for yaw and vertically for tilt; Page Up/Down selects mirrors, arrow keys adjust them, Shift gives fine control, and Home resets both axes.";
}

function selectLevel(level) {
  if (!Object.prototype.hasOwnProperty.call(LEVEL_CONFIGS, level)) {
    throw new Error(`Level ${level} is not available.`);
  }
  if (level === 2 && !level2Unlocked) {
    levelSelect.value = String(currentLevel);
    objectiveStatus.textContent = "COMPLETE LEVEL 01 TO UNLOCK FINALE";
    return;
  }
  if (level === currentLevel) {
    return;
  }

  resetLevel(level);
  setGameState("playing");
}

function polygon(points, fillStyle) {
  context.beginPath();
  context.moveTo(points[0][0], points[0][1]);
  for (let index = 1; index < points.length; index += 1) {
    context.lineTo(points[index][0], points[index][1]);
  }
  context.closePath();
  context.fillStyle = fillStyle;
  context.fill();
}

function strokeLine(points, color, width, alpha = 1) {
  context.save();
  context.globalAlpha = alpha;
  context.beginPath();
  context.moveTo(points[0][0], points[0][1]);
  for (let index = 1; index < points.length; index += 1) {
    context.lineTo(points[index][0], points[index][1]);
  }
  context.strokeStyle = color;
  context.lineWidth = width;
  context.lineCap = "round";
  context.lineJoin = "round";
  context.stroke();
  context.restore();
}

function drawTubeBackdrop(time) {
  const training = currentLevelConfig().environment.palette === "training";
  const rock = context.createLinearGradient(0, 0, 0, HEIGHT);
  rock.addColorStop(0, training ? "#131d20" : "#111619");
  rock.addColorStop(0.55, training ? "#263334" : "#292321");
  rock.addColorStop(1, training ? "#182122" : "#171a1b");
  context.fillStyle = rock;
  context.fillRect(0, 0, WIDTH, HEIGHT);

  const ventGlow = context.createRadialGradient(642, 359, 8, 642, 359, 430);
  ventGlow.addColorStop(0, training ? "rgba(130, 195, 176, 0.24)" : "rgba(255, 147, 68, 0.62)");
  ventGlow.addColorStop(0.22, training ? "rgba(89, 143, 132, 0.14)" : "rgba(229, 85, 38, 0.29)");
  ventGlow.addColorStop(0.62, training ? "rgba(60, 104, 100, 0.07)" : "rgba(164, 56, 34, 0.10)");
  ventGlow.addColorStop(1, "rgba(164, 56, 34, 0)");
  context.fillStyle = ventGlow;
  context.fillRect(180, 80, 920, 570);

  const shimmer = 0.025 + (Math.sin(time * 0.0013) + 1) * 0.012;
  context.fillStyle = training
    ? `rgba(142, 204, 189, ${shimmer * 0.55})`
    : `rgba(255, 146, 72, ${shimmer})`;
  context.fillRect(0, 0, WIDTH, HEIGHT);

  const opening = context.createRadialGradient(642, 329, 18, 642, 329, 248);
  opening.addColorStop(0, training ? "#4c7773" : "#bd5331");
  opening.addColorStop(0.48, training ? "#354f50" : "#6a3329");
  opening.addColorStop(0.86, training ? "#263537" : "#302322");
  opening.addColorStop(1, training ? "#1b2527" : "#1b1d1d");
  context.beginPath();
  context.ellipse(642, 326, 254, 184, 0, 0, Math.PI * 2);
  context.fillStyle = opening;
  context.fill();
  context.beginPath();
  context.ellipse(642, 326, 226, 158, 0, 0, Math.PI * 2);
  context.strokeStyle = training ? "rgba(141, 206, 194, 0.22)" : "rgba(255, 151, 87, 0.24)";
  context.lineWidth = 4;
  context.stroke();

  const sunGlow = context.createRadialGradient(
    SUN_POSITION.x, SUN_POSITION.y, 4,
    SUN_POSITION.x, SUN_POSITION.y, 78,
  );
  sunGlow.addColorStop(0, "rgba(255, 238, 183, 0.78)");
  sunGlow.addColorStop(0.2, "rgba(255, 205, 123, 0.44)");
  sunGlow.addColorStop(1, "rgba(255, 168, 83, 0)");
  context.fillStyle = sunGlow;
  context.beginPath();
  context.arc(SUN_POSITION.x, SUN_POSITION.y, 78, 0, Math.PI * 2);
  context.fill();
  context.beginPath();
  context.arc(SUN_POSITION.x, SUN_POSITION.y, 19, 0, Math.PI * 2);
  context.fillStyle = "#fff0c4";
  context.fill();
  context.strokeStyle = "rgba(255, 220, 150, 0.82)";
  context.lineWidth = 2;
  context.stroke();
}

function drawTubeCeiling() {
  const training = currentLevelConfig().environment.palette === "training";
  context.beginPath();
  context.moveTo(0, 0);
  context.lineTo(WIDTH, 0);
  context.lineTo(WIDTH, 366);
  context.bezierCurveTo(1085, 310, 1105, 135, 642, 86);
  context.bezierCurveTo(175, 135, 195, 310, 0, 366);
  context.closePath();
  const ceiling = context.createLinearGradient(0, 0, 0, 400);
  ceiling.addColorStop(0, training ? "#121c1f" : "#111619");
  ceiling.addColorStop(0.63, training ? "#202b2c" : "#1d2222");
  ceiling.addColorStop(1, training ? "#2a3432" : "#302725");
  context.fillStyle = ceiling;
  context.fill();

  for (let index = 0; index <= 16; index += 1) {
    const x = 38 + index * 76;
    const distance = Math.abs(x - 642) / 642;
    const base = 90 + Math.pow(distance, 1.72) * 276;
    const width = 23 + (index % 4) * 7;
    const length = 22 + ((index * 29) % 52);
    const shade = index % 3 === 0 ? "#272b2a" : "#1a2021";
    polygon(
      [[x - width, base - 12], [x - width + 4, base + length * 0.45],
        [x - width * 0.3, base + length], [x + 2, base + length * 0.72],
        [x + width * 0.55, base + length + 7], [x + width, base - 4]],
        training ? "#202d2e" : shade,
    );
    strokeLine([[x - width + 3, base + 1], [x - width * 0.3, base + length * 0.52]],
      training ? "#52716a" : "#5c4b40", 1, 0.28);
  }

  const strata = [
    [[0, 272], [115, 284], [206, 323], [280, 386]],
    [[0, 303], [101, 315], [182, 353], [246, 415]],
    [[1280, 272], [1165, 284], [1074, 323], [1000, 386]],
    [[1280, 303], [1179, 315], [1098, 353], [1034, 415]],
  ];
  for (const line of strata) {
    strokeLine(line, training ? "#648b81" : "#9a6550", 2, 0.27);
  }
}

function drawTubeWalls() {
  const training = currentLevelConfig().environment.palette === "training";
  const outerWall = training ? "#202c2d" : "#242625";
  const innerWall = training ? "#182324" : "#1a1e1f";
  polygon([[0, 286], [90, 301], [171, 348], [235, 414], [320, 502],
    [394, 720], [0, 720]], outerWall);
  polygon([[1280, 286], [1190, 301], [1109, 348], [1045, 414], [960, 502],
    [886, 720], [1280, 720]], outerWall);
  polygon([[0, 393], [130, 370], [250, 428], [353, 576], [400, 720], [0, 720]], innerWall);
  polygon([[1280, 393], [1150, 370], [1030, 428], [927, 576], [880, 720], [1280, 720]], innerWall);

  for (let index = 0; index < 7; index += 1) {
    const x = 12 + index * 39;
    const top = 292 + index * 18;
    const bottom = 552 + index * 20;
    polygon([[x, top], [x + 18, top + 3], [x + 34, bottom], [x + 14, bottom + 10]], index % 2 ? "#292c2b" : "#202424");
    strokeLine([[x + 6, top + 13], [x + 23, bottom - 20]], "#746051", 1, 0.22);

    const mirrorX = WIDTH - x;
    polygon([[mirrorX, top], [mirrorX - 18, top + 3], [mirrorX - 34, bottom], [mirrorX - 14, bottom + 10]], index % 2 ? "#292c2b" : "#202424");
    strokeLine([[mirrorX - 6, top + 13], [mirrorX - 23, bottom - 20]], "#746051", 1, 0.22);
  }

  for (let index = 0; index < 38; index += 1) {
    const side = index % 2 === 0 ? 1 : -1;
    const x = side === 1 ? (index * 73 + 23) % 365 : WIDTH - ((index * 89 + 31) % 365);
    const y = 382 + ((index * 47) % 276);
    const size = 5 + (index % 11);
    polygon([[x - size, y], [x - size / 2, y - size], [x + size, y - size * 0.6],
      [x + size * 1.3, y + size * 0.3], [x, y + size]], index % 3 ? "#343332" : "#463630");
    strokeLine([[x - size / 2, y - size + 2], [x + size / 2, y - size / 3]], "#8b6149", 1, 0.24);
  }
}

function drawGeothermalVents(time) {
  for (const vent of basaltVents) {
    const x = vent.currentX;
    const y = vent.currentY;
    const pulse = 0.5 + Math.sin(time * 0.0014 + vent.x) * 0.12;
    const warningPulse = 0.45 + Math.sin(time * 0.009) * 0.35;
    const isWarning = vent.state === "warning";
    const isErupting = vent.state === "erupting";
    const isCooling = vent.state === "cooling";
    const glowStrength = isErupting ? 0.48 + vent.strength * 0.5
      : isWarning ? warningPulse : isCooling ? 0.36 : 0.12;
    const glowColor = isErupting ? "255, 112, 48" : isWarning ? "255, 183, 104"
      : isCooling ? "185, 114, 75" : "119, 105, 87";
    const glow = context.createRadialGradient(x, y, 2, x, y, 95 * vent.scale);
    glow.addColorStop(0, `rgba(${glowColor}, ${0.38 * glowStrength})`);
    glow.addColorStop(1, "rgba(255, 124, 48, 0)");
    context.fillStyle = glow;
    context.fillRect(x - 100, y - 90, 200, 180);

    if (isWarning || isErupting || isCooling) {
      const routeColor = isErupting ? "#ff7550" : isWarning ? "#ffcb8c" : "#ae8064";
      context.save();
      context.globalAlpha = isWarning ? warningPulse : isErupting ? 0.64 : 0.35;
      context.setLineDash(isErupting ? [3, 7] : [6, 7]);
      context.beginPath();
      context.moveTo(vent.x, vent.y);
      context.lineTo(vent.endX, vent.endY);
      context.strokeStyle = routeColor;
      context.lineWidth = isErupting ? 2 : 1.5;
      context.stroke();
      context.setLineDash([]);
      context.restore();

      const zoneRadius = currentLevelConfig().hazards.ventRadius;
      context.save();
      context.globalAlpha = isErupting ? 0.13 + vent.strength * 0.09
        : isWarning ? 0.035 + warningPulse * 0.04 : 0.025;
      context.beginPath();
      context.ellipse(x, y, zoneRadius, zoneRadius * 0.62, 0, 0, Math.PI * 2);
      context.fillStyle = isErupting ? "#ff5539" : isWarning ? "#ffc078" : "#c28360";
      context.fill();
      context.globalAlpha = isErupting ? 0.38 + vent.strength * 0.38
        : isWarning ? 0.35 + warningPulse * 0.35 : 0.18;
      context.setLineDash([5, 6]);
      context.beginPath();
      context.ellipse(x, y, zoneRadius, zoneRadius * 0.62, 0, 0, Math.PI * 2);
      context.strokeStyle = routeColor;
      context.lineWidth = isErupting ? 2 : 1.3;
      context.stroke();
      context.setLineDash([]);
      context.restore();
    }

    const scale = vent.scale;
    polygon([
      [x - 40 * scale, y + 4 * scale],
      [x - 34 * scale, y - 9 * scale],
      [x - 18 * scale, y - 13 * scale],
      [x - 4 * scale, y - 9 * scale],
      [x + 13 * scale, y - 14 * scale],
      [x + 34 * scale, y - 7 * scale],
      [x + 40 * scale, y + 5 * scale],
      [x + 21 * scale, y + 11 * scale],
      [x - 22 * scale, y + 12 * scale],
    ], "#252827");
    context.beginPath();
    context.ellipse(x, y + 1 * scale, 32 * scale, 11 * scale, 0, 0, Math.PI * 2);
    context.fillStyle = "#141918";
    context.fill();
    context.strokeStyle = isErupting ? "#ffb15d" : isWarning ? "#dca06a"
      : isCooling ? "#98745d" : "#565954";
    context.lineWidth = 2 * scale;
    context.stroke();

    const fissureColor = isErupting ? "#ffe19a" : isWarning ? "#ffad61"
      : isCooling ? "#bd8059" : "#625e56";
    const fissureAlpha = isErupting ? 0.72 + vent.strength * 0.25
      : isWarning ? warningPulse : isCooling ? 0.48 : 0.24 + pulse * 0.08;
    const fissure = [[x - 29 * scale, y + 3 * scale],
      [x - 12 * scale, y - 5 * scale], [x + 5 * scale, y + 2 * scale],
      [x + 20 * scale, y - 5 * scale], [x + 31 * scale, y - 2 * scale]];
    strokeLine(fissure, fissureColor, 2, fissureAlpha);
    strokeLine(fissure, "#ff8c49", 9, isErupting ? 0.22 * vent.strength : isWarning ? 0.1 : 0.025);
    strokeLine([[x - 19 * scale, y + 8 * scale], [x - 11 * scale, y + 3 * scale]],
      "#79634f", 1, 0.5);
    strokeLine([[x + 14 * scale, y + 8 * scale], [x + 22 * scale, y + 4 * scale]],
      "#79634f", 1, 0.5);

    context.save();
    context.font = "bold 7px Consolas, monospace";
    context.textAlign = "center";
    context.fillStyle = isErupting ? "#ffd3a2" : isWarning ? "#ffe1b5"
      : isCooling ? "#c9a58a" : "#8d8b82";
    const ventLabel = isErupting ? `${vent.id} MOVING`
      : isWarning ? `${vent.id} WARNING` : isCooling ? `${vent.id} COOLING` : `${vent.id} DORMANT`;
    context.fillText(ventLabel, x, y - 24 * scale);
    context.restore();

    if (isErupting) {
      const plumeGlow = context.createRadialGradient(
        vent.plumeX, vent.plumeY, 2, vent.plumeX, vent.plumeY, 46 * scale,
      );
      plumeGlow.addColorStop(0, `rgba(255, 150, 72, ${0.72 * vent.strength})`);
      plumeGlow.addColorStop(0.45, `rgba(222, 104, 58, ${0.42 * vent.strength})`);
      plumeGlow.addColorStop(1, "rgba(191, 81, 49, 0)");
      context.fillStyle = plumeGlow;
      context.beginPath();
      context.ellipse(vent.plumeX, vent.plumeY, 42 * scale, 32 * scale, 0, 0, Math.PI * 2);
      context.fill();

      for (let index = 0; index < 5; index += 1) {
        const drift = Math.sin(time * 0.004 + index * 1.7 + vent.x) * 10;
        const cloudX = vent.plumeX + drift;
        const rise = (time * 0.026 + index * 27) % 70;
        const cloudY = vent.plumeY - rise * scale;
        const radius = (18 + index * 6) * scale;
        const cloud = context.createRadialGradient(cloudX, cloudY, 1, cloudX, cloudY, radius);
        cloud.addColorStop(0, `rgba(238, 206, 166, ${0.68 * vent.strength})`);
        cloud.addColorStop(0.58, `rgba(127, 137, 134, ${0.46 * vent.strength})`);
        cloud.addColorStop(1, "rgba(83, 92, 91, 0)");
        context.fillStyle = cloud;
        context.beginPath();
        context.ellipse(cloudX, cloudY, radius, radius * 0.7, drift * 0.01, 0, Math.PI * 2);
        context.fill();
      }

      context.save();
      context.globalCompositeOperation = "lighter";
      for (let index = 0; index < 6; index += 1) {
        const sparkProgress = (time * 0.0016 + index * 0.19) % 1;
        const sparkX = vent.plumeX + Math.sin(time * 0.006 + index * 2.4) * 25 * scale;
        const sparkY = vent.plumeY - (8 + sparkProgress * 58) * scale;
        context.globalAlpha = vent.strength * (1 - sparkProgress) * 0.85;
        context.strokeStyle = "#ffda85";
        context.lineWidth = 1.4 * scale;
        context.beginPath();
        context.moveTo(sparkX, sparkY + 6 * scale);
        context.lineTo(sparkX + Math.sin(time * 0.01 + index) * 2 * scale, sparkY - 2 * scale);
        context.stroke();
        context.beginPath();
        context.arc(sparkX, sparkY, 1.7 * scale, 0, Math.PI * 2);
        context.fillStyle = `rgba(255, 218, 133, ${0.75 * vent.strength})`;
        context.fill();
      }
      context.restore();

      const ringPhase = (time * 0.0012 + vent.progress) % 1;
      context.save();
      context.globalAlpha = vent.strength * (1 - ringPhase) * 0.45;
      context.beginPath();
      context.ellipse(
        x, y + 2 * scale,
        (18 + ringPhase * 34) * scale,
        (7 + ringPhase * 13) * scale,
        0, 0, Math.PI * 2,
      );
      context.strokeStyle = "#ffd08b";
      context.lineWidth = 1.5 * scale;
      context.stroke();
      context.restore();
    } else {
      context.save();
      context.globalAlpha = isWarning ? 0.16 + warningPulse * 0.08 : isCooling ? 0.08 : 0.035;
      context.strokeStyle = "#d7d4cc";
      context.lineWidth = 8 * scale;
      context.beginPath();
      context.moveTo(x, y - 4);
      context.bezierCurveTo(x - 18, y - 35, x + 23, y - 55,
        x + Math.sin(time * 0.0004 + vent.x) * 18, y - 92);
      context.bezierCurveTo(x + 36, y - 112, x - 21, y - 129,
        x + Math.sin(time * 0.0003 + vent.x) * 24, y - 154);
      context.stroke();
      context.restore();
    }
  }
}

function drawTubeFloor(time) {
  const training = currentLevelConfig().environment.palette === "training";
  const floor = context.createLinearGradient(0, 384, 0, HEIGHT);
  floor.addColorStop(0, training ? "#343d39" : "#38312d");
  floor.addColorStop(0.34, training ? "#2a3230" : "#292827");
  floor.addColorStop(1, training ? "#171e1f" : "#14191b");
  polygon([[0, 391], [142, 375], [274, 405], [419, 390], [550, 408],
    [642, 391], [753, 408], [880, 390], [1028, 405], [1140, 375],
    [1280, 391], [1280, 720], [0, 720]], floor);

  const lava = context.createLinearGradient(0, 400, 0, 720);
  lava.addColorStop(0, training ? "rgba(176, 142, 96, 0.40)" : "rgba(255, 142, 65, 0.78)");
  lava.addColorStop(0.35, training ? "rgba(105, 88, 66, 0.48)" : "rgba(238, 79, 35, 0.9)");
  lava.addColorStop(1, training ? "rgba(48, 47, 42, 0.72)" : "rgba(127, 35, 26, 0.96)");
  polygon([[0, 403], [526, 399], [491, 447], [448, 510], [393, 590],
    [334, 720], [0, 720]], training ? "rgba(164, 142, 104, 0.08)" : "rgba(244, 85, 38, 0.18)");
  polygon([[0, 410], [514, 405], [471, 466], [418, 536], [365, 610],
    [313, 720], [0, 720]], lava);
  polygon([[1280, 403], [754, 399], [789, 447], [832, 510], [887, 590],
    [946, 720], [1280, 720]], training ? "rgba(164, 142, 104, 0.08)" : "rgba(244, 85, 38, 0.18)");
  polygon([[1280, 410], [766, 405], [809, 466], [862, 536], [915, 610],
    [967, 720], [1280, 720]], lava);

  const lavaPulse = (0.64 + Math.sin(time * 0.0011) * 0.1) * (training ? 0.58 : 1);
  const crustColor = training ? "#b2a884" : "#ffd17a";
  strokeLine([[42, 455], [203, 451], [321, 469], [430, 485], [483, 433]], crustColor, 2, lavaPulse);
  strokeLine([[1238, 455], [1077, 451], [959, 469], [850, 485], [797, 433]], crustColor, 2, lavaPulse);
  strokeLine([[52, 650], [232, 641], [327, 613]], training ? "#8d9f8c" : "#ffae5b", 2, lavaPulse * 0.72);
  strokeLine([[1228, 650], [1048, 641], [953, 613]], training ? "#8d9f8c" : "#ffae5b", 2, lavaPulse * 0.72);

  const path = context.createLinearGradient(0, 400, 0, HEIGHT);
  path.addColorStop(0, training ? "#3d4945" : "#45413b");
  path.addColorStop(0.45, training ? "#303a38" : "#373838");
  path.addColorStop(1, training ? "#222a2b" : "#242b2d");
  polygon([[589, 392], [695, 392], [881, 720], [397, 720]], path);
  const pathEdge = training ? "#98b5a3" : "#ffae66";
  const pathGlow = training ? "#7b9f90" : "#ff7a3e";
  strokeLine([[589, 394], [397, 720]], pathEdge, 3, 0.72);
  strokeLine([[695, 394], [881, 720]], pathEdge, 3, 0.72);
  strokeLine([[589, 394], [397, 720]], pathGlow, 11, 0.13);
  strokeLine([[695, 394], [881, 720]], pathGlow, 11, 0.13);

  for (let index = 1; index <= 9; index += 1) {
    const depth = index / 10;
    const y = 392 + depth * depth * 328;
    const halfWidth = 53 + depth * 188;
    strokeLine([[642 - halfWidth, y], [642 + halfWidth, y]], "#14191b", 2 + depth * 2, 0.75);
    if (index % 2 === 0) {
      strokeLine([[642 - halfWidth + 12, y + 3], [642 + halfWidth - 12, y + 3]],
        "#71665b", 1, 0.18);
    }
  }

  const glow = context.createRadialGradient(642, 484, 10, 642, 484, 380);
  glow.addColorStop(0, training ? "rgba(152, 187, 143, 0.10)" : "rgba(255, 111, 48, 0.20)");
  glow.addColorStop(1, "rgba(255, 111, 48, 0)");
  context.fillStyle = glow;
  context.fillRect(240, 390, 800, 330);
}

function drawVolcanicAtmosphere(time) {
  const training = currentLevelConfig().environment.palette === "training";
  const emberColor = training ? "#a8d7ca" : "#ffad69";
  const glowColor = training ? "rgba(133, 204, 189, 0.12)" : "rgba(255, 106, 49, 0.14)";

  context.save();
  context.globalCompositeOperation = "lighter";
  for (let index = 0; index < 18; index += 1) {
    const side = index % 2 === 0;
    const seed = (index * 67) % 247;
    const rise = (time * 0.022 + index * 47) % 248;
    const x = side
      ? 34 + seed + Math.sin(time * 0.0012 + index) * 7
      : WIDTH - 34 - seed + Math.sin(time * 0.0012 + index) * 7;
    const y = 686 - rise;
    const pulse = 0.2 + (Math.sin(time * 0.002 + index * 1.9) + 1) * 0.16;
    const radius = 0.8 + (index % 3) * 0.45;

    context.globalAlpha = pulse;
    context.shadowColor = glowColor;
    context.shadowBlur = 7;
    context.fillStyle = emberColor;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
    if (index % 3 === 0) {
      context.globalAlpha = pulse * 0.55;
      context.beginPath();
      context.moveTo(x, y + 5);
      context.lineTo(x + Math.sin(time * 0.003 + index) * 2, y - 3);
      context.strokeStyle = emberColor;
      context.lineWidth = 1;
      context.stroke();
    }
  }
  context.restore();

  context.save();
  context.globalAlpha = 0.16;
  context.strokeStyle = training ? "#9dc8b7" : "#ffc17f";
  context.lineWidth = 1;
  for (let index = 0; index < 4; index += 1) {
    const y = 456 + index * 42 + Math.sin(time * 0.001 + index) * 3;
    const drift = Math.sin(time * 0.0017 + index * 2) * 9;
    context.beginPath();
    context.moveTo(24, y);
    context.bezierCurveTo(120 + drift, y - 8, 205 - drift, y + 8, 316, y - 2);
    context.moveTo(WIDTH - 24, y);
    context.bezierCurveTo(WIDTH - 120 - drift, y - 8, WIDTH - 205 + drift, y + 8, WIDTH - 316, y - 2);
    context.stroke();
  }
  context.restore();
}

function drawBasaltOutcrops() {
  const bank = [[0, 405], [69, 407], [112, 423], [159, 428], [189, 451],
    [222, 474], [245, 511], [276, 538], [305, 578], [282, 610],
    [248, 640], [205, 655], [0, 668]];
  polygon(bank, "#222726");
  polygon(bank.map(([x, y]) => [WIDTH - x, y]), "#222726");
  polygon([[0, 431], [70, 430], [112, 447], [155, 449], [187, 472],
    [218, 495], [236, 526], [269, 549], [279, 581], [245, 603],
    [212, 626], [0, 639]], "#2c302e");
  polygon([[0, 431], [70, 430], [112, 447], [155, 449], [187, 472],
    [218, 495], [236, 526], [269, 549], [279, 581], [245, 603],
    [212, 626], [0, 639]].map(([x, y]) => [WIDTH - x, y]), "#2c302e");
  strokeLine([[0, 405], [69, 407], [112, 423], [159, 428], [189, 451],
    [222, 474], [245, 511]], "#75604e", 2, 0.48);
  strokeLine([[1280, 405], [1211, 407], [1168, 423], [1121, 428], [1091, 451],
    [1058, 474], [1035, 511]], "#75604e", 2, 0.48);
  strokeLine([[36, 464], [91, 475], [108, 493]], "#151a19", 3, 0.82);
  strokeLine([[91, 475], [109, 460], [139, 465]], "#151a19", 2, 0.82);
  strokeLine([[1244, 464], [1189, 475], [1172, 493]], "#151a19", 3, 0.82);
  strokeLine([[1189, 475], [1171, 460], [1141, 465]], "#151a19", 2, 0.82);

  const outcrops = [
    [88, 456, 0.84], [187, 492, 1.02], [282, 451, 0.76],
    [342, 538, 1.12], [405, 478, 0.68],
  ];

  for (const [x, y, scale] of outcrops) {
    for (const side of [-1, 1]) {
      const centerX = side === -1 ? x : WIDTH - x;
      const points = [[-48, -3], [-31, -22], [-8, -17], [9, -29],
        [35, -18], [49, -2], [38, 14], [4, 21], [-38, 13]]
        .map(([offsetX, offsetY]) => [centerX + offsetX * scale, y + offsetY * scale]);
      polygon(points, "#282b29");
      polygon(
        [[centerX - 31 * scale, y - 15 * scale], [centerX - 8 * scale, y - 17 * scale],
          [centerX + 9 * scale, y - 29 * scale], [centerX + 35 * scale, y - 18 * scale],
          [centerX + 3 * scale, y - 7 * scale]],
        "#42413b",
      );
      strokeLine([[centerX - 31 * scale, y - 15 * scale], [centerX - 8 * scale, y - 17 * scale],
        [centerX + 9 * scale, y - 29 * scale]], "#88715b", 1, 0.3);
    }
  }

  strokeLine([[34, 480], [68, 492], [81, 508]], "#ff8b49", 2, 0.48);
  strokeLine([[1245, 480], [1212, 492], [1197, 508]], "#ff8b49", 2, 0.48);
  strokeLine([[194, 549], [217, 560], [226, 575]], "#ff7540", 2, 0.38);
  strokeLine([[1086, 549], [1063, 560], [1054, 575]], "#ff7540", 2, 0.38);
}

function drawCollectorTrack() {
  const path = currentLevelConfig().collectorPath;
  context.save();
  context.beginPath();
  for (let index = 0; index <= 120; index += 1) {
    const point = collectorPathPoint((index / 120) * Math.PI * 2, path);
    if (index === 0) {
      context.moveTo(point.x, point.y);
    } else {
      context.lineTo(point.x, point.y);
    }
  }
  context.closePath();
  context.strokeStyle = "rgba(26, 35, 36, 0.92)";
  context.lineWidth = 8;
  context.stroke();
  context.beginPath();
  for (let index = 0; index <= 120; index += 1) {
    const point = collectorPathPoint((index / 120) * Math.PI * 2, path);
    if (index === 0) {
      context.moveTo(point.x, point.y);
    } else {
      context.lineTo(point.x, point.y);
    }
  }
  context.closePath();
  context.strokeStyle = path.shape === "figure-eight"
    ? "rgba(227, 151, 117, 0.72)"
    : "rgba(123, 176, 171, 0.56)";
  context.lineWidth = 1.5;
  context.setLineDash([7, 6]);
  context.stroke();
  context.setLineDash([]);

  for (const angle of [0.4, 2.5, 4.6]) {
    const point = collectorPathPoint(angle, path);
    const nextPoint = collectorPathPoint(angle + 0.04, path);
    const direction = Math.atan2(nextPoint.y - point.y, nextPoint.x - point.x);
    context.save();
    context.translate(point.x, point.y);
    context.rotate(direction);
    polygon([[5, 0], [-4, -3], [-4, 3]], "#8bcac2");
    context.restore();
  }
  context.restore();
}

function drawCollector(mirror, time) {
  const { x, y, scale, active, id, phase, visualAzimuth } = mirror;
  const selected = mirror === selectedMirror;
  const hovered = mirror === hoveredMirror;
  const tilt = mirrorSurfaceAngle(mirror);

  context.save();
  context.translate(x, y);
  context.scale(scale, scale);

  context.fillStyle = "rgba(5, 8, 9, 0.58)";
  context.beginPath();
  context.ellipse(0, 5, 30, 7, 0, 0, Math.PI * 2);
  context.fill();
  polygon([[-24, 2], [-17, -7], [16, -7], [25, 2], [18, 9], [-17, 9]], "#343837");
  polygon([[-17, -7], [-10, -12], [12, -12], [18, -7], [14, -2], [-14, -2]], "#77746d");
  strokeLine([[-18, 3], [0, 0], [19, 3]], "#aaa092", 1, 0.55);

  const mount = context.createLinearGradient(-4, -67, 6, 0);
  mount.addColorStop(0, "#d0c9b7");
  mount.addColorStop(0.25, "#8b8a81");
  mount.addColorStop(0.7, "#555b5a");
  mount.addColorStop(1, "#282d2e");
  polygon([[-5, -3], [-3, -56], [1, -67], [6, -57], [8, -2]], mount);
  strokeLine([[-2, -55], [-23, -33], [0, -9]], "#8d8b81", 2, 0.82);
  strokeLine([[3, -55], [24, -33], [2, -9]], "#565d5c", 2, 0.92);

  context.fillStyle = active ? "#d59a62" : "#6b6660";
  context.beginPath();
  context.arc(0, -58, 7, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#242a2b";
  context.beginPath();
  context.arc(0, -58, 3.3, 0, Math.PI * 2);
  context.fill();

  context.save();
  context.translate(0, -65);
  context.rotate(tilt);
  context.transform(Math.cos(visualAzimuth), 0, Math.sin(visualAzimuth) * 0.38, 1, 0, 0);
  const corners = [[-43, -14], [36, -19], [45, 9], [-33, 17]];
  const highlighted = active && (selected || hovered);
  if (highlighted) {
    context.shadowColor = selected ? "rgba(255, 174, 103, 0.8)" : "rgba(116, 222, 228, 0.8)";
    context.shadowBlur = 17;
  }

  polygon([[-47, -17], [38, -23], [50, 10], [-35, 22]], active ? "#b3bab2" : "#555c5b");
  const mirrorFace = context.createLinearGradient(-35, -22, 28, 20);
  if (active) {
    mirrorFace.addColorStop(0, "#f1eee0");
    mirrorFace.addColorStop(0.18, "#b9d8d7");
    mirrorFace.addColorStop(0.46, "#5c9aa6");
    mirrorFace.addColorStop(0.7, "#315d71");
    mirrorFace.addColorStop(1, "#203343");
  } else {
    mirrorFace.addColorStop(0, "#8a908a");
    mirrorFace.addColorStop(1, "#303839");
  }
  polygon(corners, mirrorFace);
  context.shadowBlur = 0;

  context.save();
  context.beginPath();
  context.moveTo(corners[0][0], corners[0][1]);
  for (let index = 1; index < corners.length; index += 1) {
    context.lineTo(corners[index][0], corners[index][1]);
  }
  context.closePath();
  context.clip();
  const glintX = -27 + ((time * 0.018 + phase * 13) % 65);
  polygon([[glintX - 19, -23], [glintX - 5, -23], [glintX + 24, 21], [glintX + 10, 21]],
    active ? "rgba(255, 255, 231, 0.43)" : "rgba(255, 255, 231, 0.12)");
  context.restore();

  strokeLine([[-43, -14], [36, -19], [45, 9], [-33, 17], [-43, -14]],
    "#e1e8dd", 1.4, active ? 0.96 : 0.38);
  strokeLine([[-17, -15], [-8, 16]], "#e2ece5", 1, active ? 0.72 : 0.22);
  strokeLine([[10, -17], [19, 13]], "#d9e9e7", 1, active ? 0.7 : 0.2);
  strokeLine([[-39, -1], [42, -5]], "#d9e9e7", 1, active ? 0.72 : 0.2);

  if (highlighted) {
    context.beginPath();
    context.ellipse(0, 0, 55, 31, 0, 0, Math.PI * 2);
    context.strokeStyle = selected ? "#ffc17e" : "#8be1e4";
    context.lineWidth = 2;
    context.stroke();
    strokeLine([[-61, 0], [-51, 0]], selected ? "#ffc17e" : "#8be1e4", 2);
    strokeLine([[51, 0], [61, 0]], selected ? "#ffc17e" : "#8be1e4", 2);
    if (scale > 0.5) {
      context.fillStyle = "#fff0d7";
      context.font = "bold 9px Consolas, monospace";
      context.textAlign = "center";
      context.fillText(id, 0, 43);
    }
  }

  context.restore();
  context.restore();

  if (selected) {
    const ventContact = mirror.ventSeverity >= 0.2;
    const shadowContact = mirror.shadowSeverity >= 0.18;
    if (ventContact || shadowContact) {
      const color = ventContact ? "#ff8056" : "#c9a8ff";
      const label = ventContact && shadowContact
        ? "VENT + SHADOW CONTACT"
        : ventContact
          ? "VENT BUFFET"
          : "BEAM SHADOWED";
      const contactX = mirror.x;
      const contactY = mirror.y - 65 * mirror.scale;
      context.save();
      context.globalAlpha = 0.65 + Math.sin(time * 0.012) * 0.2;
      context.beginPath();
      context.arc(contactX, contactY, 29 + Math.sin(time * 0.01) * 3, 0, Math.PI * 2);
      context.setLineDash([5, 4]);
      context.strokeStyle = color;
      context.lineWidth = 2;
      context.stroke();
      context.setLineDash([]);
      context.fillStyle = color;
      context.font = "bold 8px Consolas, monospace";
      context.textAlign = "center";
      context.fillText(label, contactX, contactY - 38);
      context.restore();
    }
  }
}

function drawReceiver(time) {
  const pulse = 0.72 + 0.22 * Math.sin(time * 0.002);
  const glow = context.createRadialGradient(642, 368, 4, 642, 368, 90);
  glow.addColorStop(0, `rgba(255, 191, 105, ${0.42 * pulse})`);
  glow.addColorStop(1, "rgba(255, 104, 46, 0)");
  context.fillStyle = glow;
  context.fillRect(540, 275, 204, 190);

  polygon([[606, 383], [678, 383], [696, 399], [588, 399]], "#282b29");
  polygon([[616, 369], [628, 352], [656, 352], [668, 369], [663, 383], [621, 383]], "#77736a");
  polygon([[623, 365], [633, 357], [651, 357], [661, 365], [657, 375], [627, 375]],
    `rgba(255, 157, 76, ${pulse})`);
  polygon([[632, 360], [642, 353], [652, 360], [648, 367], [636, 367]], "#ffe0a2");
  strokeLine([[642, 366], [642, 387]], "#ffc67b", 2, pulse);
  strokeLine([[616, 379], [604, 386]], "#958777", 2, 0.72);
  strokeLine([[668, 379], [680, 386]], "#958777", 2, 0.72);
}

function drawSolarCollectors(time) {
  const pulse = 0.78 + Math.sin(time * 0.002) * 0.12;
  for (const collector of solarCollectors) {
    const scale = collector.scale;
    context.save();
    context.translate(collector.x, collector.y);
    context.rotate(collector.rotation);
    context.scale(scale, scale);

    const illumination = collector.illumination / 100;
    const glowStrength = 0.12 + illumination * 0.72;
    const collectorGlow = context.createRadialGradient(0, 0, 1, 0, 0, 28);
    collectorGlow.addColorStop(0, `rgba(255, 224, 146, ${glowStrength * pulse})`);
    collectorGlow.addColorStop(1, "rgba(255, 137, 68, 0)");
    context.fillStyle = collectorGlow;
    context.fillRect(-30, -30, 60, 60);

    polygon([[-13, 8], [13, 8], [17, 15], [-17, 15]], "#333635");
    polygon([[-12, 1], [0, -8], [12, 1], [0, 10]], "#a49a81");
    polygon([[-8, 1], [0, -5], [8, 1], [0, 7]],
      `rgba(255, 239, 181, ${0.22 + illumination * 0.78})`);
    strokeLine([[-8, 1], [0, -5], [8, 1]], "#fff0bd", 1, 0.35 + illumination * 0.65);

    if (illumination >= MIN_ILLUMINATION_PERCENT / 100) {
      const ringPulse = 0.72 + Math.sin(time * 0.006 + collector.phase) * 0.16;
      context.save();
      context.globalAlpha = ringPulse;
      context.shadowColor = "#ffe4a0";
      context.shadowBlur = 9;
      context.strokeStyle = "#fff0bd";
      context.lineWidth = 1.2;
      context.beginPath();
      context.arc(0, 2, 19 + Math.sin(time * 0.004 + collector.phase) * 1.5, 0, Math.PI * 2);
      context.stroke();
      context.shadowBlur = 0;
      for (let tick = 0; tick < 4; tick += 1) {
        const angle = (tick * Math.PI) / 2 + time * 0.00025;
        const inner = 22;
        const outer = 26;
        strokeLine([
          [Math.cos(angle) * inner, 2 + Math.sin(angle) * inner],
          [Math.cos(angle) * outer, 2 + Math.sin(angle) * outer],
        ], "#ffe8b2", 1, 0.72);
      }
      context.restore();
    }
    context.restore();
  }

  if (selectedMirror.active) {
    const beam = selectedMirror.beam;
    if (beam) {
      context.beginPath();
      context.arc(beam.closestPoint.x, beam.closestPoint.y, 12, 0, Math.PI * 2);
      context.strokeStyle = "rgba(128, 240, 255, 0.82)";
      context.lineWidth = 1.5;
      context.setLineDash([3, 3]);
      context.stroke();
      context.setLineDash([]);
    }
  }
}

function drawDirectionalBeam(from, to, color, glowColor, alpha, width, arrowSize, dashed, time = 0, phase = 0, flow = false) {
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  const directionX = (to.x - from.x) / length;
  const directionY = (to.y - from.y) / length;
  context.save();
  context.lineCap = "round";
  context.globalAlpha = alpha * 0.2;
  context.beginPath();
  context.moveTo(from.x, from.y);
  context.lineTo(to.x, to.y);
  context.strokeStyle = glowColor;
  context.lineWidth = width * 5;
  context.stroke();

  context.globalAlpha = alpha;
  context.beginPath();
  context.moveTo(from.x, from.y);
  context.lineTo(to.x, to.y);
  context.strokeStyle = color;
  context.lineWidth = width;
  context.setLineDash(dashed ? [6, 7] : []);
  context.stroke();
  context.setLineDash([]);

  context.beginPath();
  context.moveTo(to.x, to.y);
  context.lineTo(
    to.x - Math.cos(angle - 0.48) * arrowSize,
    to.y - Math.sin(angle - 0.48) * arrowSize,
  );
  context.lineTo(
    to.x - Math.cos(angle + 0.48) * arrowSize,
    to.y - Math.sin(angle + 0.48) * arrowSize,
  );
  context.closePath();
  context.fillStyle = color;
  context.fill();

  if (flow) {
    const flowTime = reducedMotion.matches ? 0 : time * 0.00062;
    context.globalCompositeOperation = "lighter";
    for (let index = 0; index < 3; index += 1) {
      const progress = (flowTime + phase + index / 3) % 1;
      const x = from.x + (to.x - from.x) * progress;
      const y = from.y + (to.y - from.y) * progress;
      const tail = Math.min(7, length * 0.04);
      context.globalAlpha = alpha * (0.68 + Math.sin(progress * Math.PI) * 0.25);
      context.shadowColor = glowColor;
      context.shadowBlur = 9;
      context.strokeStyle = color;
      context.lineWidth = 1.5;
      context.beginPath();
      context.moveTo(x - directionX * tail, y - directionY * tail);
      context.lineTo(x + directionX * 1.5, y + directionY * 1.5);
      context.stroke();
      context.beginPath();
      context.arc(x, y, 1.7, 0, Math.PI * 2);
      context.fillStyle = "#fff8d9";
      context.fill();
    }
  }
  context.restore();
}

function drawLightPaths(time) {
  for (const mirror of mirrors) {
    if (!mirror.active) {
      continue;
    }

    const focused = mirror === selectedMirror || mirror === hoveredMirror;
    const beam = mirror.beam;
    if (!beam) {
      continue;
    }
    drawDirectionalBeam(
      SUN_POSITION, beam.point,
      "#ffe9b2", "#ffd783",
      focused ? 0.92 : 0.28, focused ? 1.8 : 1, focused ? 7 : 4, true,
      time, mirror.phase * 0.11, focused,
    );
    drawDirectionalBeam(
      beam.point, beam.end,
      "#9af4ff", "#51cfe4",
      focused ? 0.98 : 0.36, focused ? 2.5 : 1.2, focused ? 9 : 5, false,
      time, mirror.phase * 0.11, focused,
    );
    if (beam.shadowCoverage >= 0.18) {
      drawDirectionalBeam(
        beam.point, beam.end,
        "#d4b8ff", "#a57bd4",
        focused ? 0.88 : 0.42, focused ? 2 : 1.2, focused ? 7 : 4, true,
      );
    }
  }
}

function drawMirrorReflections(time) {
  for (const mirror of new Set([selectedMirror, hoveredMirror])) {
    if (!mirror || !mirror.active || !mirror.beam) {
      continue;
    }

    const pulse = 0.7 + Math.sin(time * 0.008 + mirror.phase) * 0.2;
    const radius = mirror === selectedMirror ? 10 : 7;
    const glow = context.createRadialGradient(
      mirror.beam.point.x, mirror.beam.point.y, 0,
      mirror.beam.point.x, mirror.beam.point.y, radius * 2,
    );
    glow.addColorStop(0, `rgba(226, 255, 255, ${0.72 * pulse})`);
    glow.addColorStop(0.35, `rgba(106, 235, 255, ${0.34 * pulse})`);
    glow.addColorStop(1, "rgba(98, 215, 255, 0)");
    context.save();
    context.globalCompositeOperation = "lighter";
    context.fillStyle = glow;
    context.beginPath();
    context.arc(mirror.beam.point.x, mirror.beam.point.y, radius * 2, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = `rgba(218, 255, 255, ${0.8 * pulse})`;
    context.lineWidth = 1;
    context.beginPath();
    context.arc(mirror.beam.point.x, mirror.beam.point.y, radius * (0.48 + pulse * 0.12), 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = "#fff8e4";
    context.beginPath();
    context.arc(mirror.beam.point.x, mirror.beam.point.y, 1.8, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }
}

function drawShadowHazard(time) {
  if (!trailingShadow.active) {
    return;
  }

  const shadowRadius = currentLevelConfig().hazards.shadowRadius;
  const pulse = 0.82 + Math.sin(time * 0.006) * 0.12;
  if (trailingShadow.path.length > 1) {
    context.save();
    context.beginPath();
    context.moveTo(trailingShadow.path[0].x, trailingShadow.path[0].y);
    for (const point of trailingShadow.path.slice(1)) {
      context.lineTo(point.x, point.y);
    }
    context.lineCap = "round";
    context.lineJoin = "round";
    context.strokeStyle = "rgba(90, 67, 123, 0.38)";
    context.lineWidth = 9;
    context.stroke();
    context.setLineDash([5, 6]);
    context.strokeStyle = `rgba(208, 174, 255, ${0.76 * pulse})`;
    context.lineWidth = 2;
    context.stroke();
    context.setLineDash([]);
    for (let index = 0; index < trailingShadow.path.length; index += 8) {
      const point = trailingShadow.path[index];
      context.beginPath();
      context.arc(point.x, point.y, 2, 0, Math.PI * 2);
      context.fillStyle = `rgba(224, 202, 255, ${0.5 * pulse})`;
      context.fill();
    }
    context.globalCompositeOperation = "lighter";
    for (let index = 0; index < 3; index += 1) {
      const progress = reducedMotion.matches ? 0.5 : (time * 0.00072 + index / 3) % 1;
      const pathIndex = Math.min(
        trailingShadow.path.length - 1,
        Math.floor(progress * (trailingShadow.path.length - 1)),
      );
      const point = trailingShadow.path[pathIndex];
      context.globalAlpha = 0.74 * pulse;
      context.shadowColor = "#d9b8ff";
      context.shadowBlur = 10;
      context.fillStyle = "#f4eaff";
      context.beginPath();
      context.arc(point.x, point.y, 2.4, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
  }

  const gradient = context.createRadialGradient(
    trailingShadow.x, trailingShadow.y, 2,
    trailingShadow.x, trailingShadow.y, shadowRadius,
  );
  gradient.addColorStop(0, `rgba(11, 12, 25, ${0.88 * pulse})`);
  gradient.addColorStop(0.62, `rgba(32, 24, 48, ${0.68 * pulse})`);
  gradient.addColorStop(1, "rgba(120, 93, 157, 0)");
  context.fillStyle = gradient;
  context.beginPath();
  context.ellipse(
    trailingShadow.x, trailingShadow.y,
    shadowRadius, shadowRadius * 0.68,
    Math.sin(time * 0.001) * 0.12, 0, Math.PI * 2,
  );
  context.fill();

  context.save();
  const echoPhase = reducedMotion.matches ? 0.3 : (time % 1300) / 1300;
  context.globalAlpha = (1 - echoPhase) * 0.28;
  context.beginPath();
  context.ellipse(
    trailingShadow.x, trailingShadow.y,
    shadowRadius * (0.62 + echoPhase * 0.62),
    shadowRadius * (0.4 + echoPhase * 0.4),
    0, 0, Math.PI * 2,
  );
  context.strokeStyle = "#d3b4ff";
  context.lineWidth = 1.5;
  context.stroke();
  context.globalAlpha = 0.68 * pulse;
  context.setLineDash([4, 5]);
  context.beginPath();
  context.ellipse(
    trailingShadow.x, trailingShadow.y,
    shadowRadius * 0.76, shadowRadius * 0.48,
    0, 0, Math.PI * 2,
  );
  context.strokeStyle = "#c3a6e9";
  context.lineWidth = 1.5;
  context.stroke();
  context.setLineDash([]);
  context.fillStyle = "#eee0ff";
  context.font = "bold 8px Consolas, monospace";
  context.textAlign = "center";
  context.fillText("3S ECHO · RETRACING", trailingShadow.x, trailingShadow.y - shadowRadius - 5);
  context.restore();
}

function easeMirrorAlignment() {
  const smoothing = reducedMotion.matches ? 1 : 0.2;
  for (const mirror of mirrors) {
    mirror.visualAzimuth += (mirror.azimuth - mirror.visualAzimuth) * smoothing;
    mirror.visualElevation += (mirror.elevation - mirror.visualElevation) * smoothing;
  }
}

function drawLandscape(time, clockTime = time, simulate = false) {
  if (simulate) {
    updateSolarCollectors(time);
    updateVentHazards(time);
    updateShadowHazard(time);
    easeMirrorAlignment();
    updateCollectorReception();
    updateObjective(clockTime);
    if (gameState === "playing") {
      recordShadowAimpoint(time);
    }
  }
  updateTutorial();
  drawTubeBackdrop(time);
  drawTubeCeiling();
  drawTubeWalls();
  drawTubeFloor(time);
  drawBasaltOutcrops();
  drawVolcanicAtmosphere(time);
  drawCollectorTrack();
  drawGeothermalVents(time);
  drawLightPaths(time);
  drawShadowHazard(time);
  drawReceiver(time);
  drawSolarCollectors(time);
  for (const mirror of mirrors) {
    drawCollector(mirror, time);
  }
  drawMirrorReflections(time);

  const vignette = context.createRadialGradient(650, 365, 180, 650, 365, 790);
  vignette.addColorStop(0, "rgba(0, 0, 0, 0)");
  vignette.addColorStop(1, "rgba(5, 9, 12, 0.44)");
  context.fillStyle = vignette;
  context.fillRect(0, 0, WIDTH, HEIGHT);
}

function canvasPoint(event) {
  const bounds = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - bounds.left) / bounds.width) * WIDTH,
    y: ((event.clientY - bounds.top) / bounds.height) * HEIGHT,
  };
}

function findMirror(point) {
  let nearest = null;
  let nearestDistance = Infinity;

  for (const mirror of mirrors) {
    if (!mirror.active) {
      continue;
    }
    const halfWidth = Math.max(22, 52 * mirror.scale);
    const halfHeight = Math.max(18, 39 * mirror.scale);
    const dx = (point.x - mirror.x) / halfWidth;
    const dy = (point.y - (mirror.y - 65 * mirror.scale)) / halfHeight;
    const distance = dx * dx + dy * dy;
    if (distance <= 1 && distance < nearestDistance) {
      nearest = mirror;
      nearestDistance = distance;
    }
  }
  return nearest;
}

function requestRender() {
  if (frameQueued) {
    return;
  }
  frameQueued = true;
  window.requestAnimationFrame((time) => {
    frameQueued = false;
    context.clearRect(0, 0, WIDTH, HEIGHT);
    const timeOrigin = gameState === "paused" && pauseStartedAt !== null
      ? pauseStartedAt
      : time;
    const levelTime = gameState === "menu" ? 0 : Math.max(0, timeOrigin - levelStartedAt);
    drawLandscape(reducedMotion.matches ? 0 : levelTime, time, gameState === "playing");
    if (!reducedMotion.matches) {
      requestRender();
    }
  });
}

canvas.addEventListener("pointerdown", (event) => {
  if (gameState !== "playing") {
    return;
  }
  const point = canvasPoint(event);
  const mirror = findMirror(point);
  canvas.focus({ preventScroll: true });
  if (!mirror) {
    return;
  }

  selectedMirror = mirror;
  hoveredMirror = mirror;
  dragState = {
    pointerId: event.pointerId,
    startX: point.x,
    startY: point.y,
    startAzimuth: mirror.azimuth,
    startElevation: mirror.elevation,
  };
  canvas.setPointerCapture(event.pointerId);
  canvas.style.cursor = "grabbing";
  announceAim();
  requestRender();
  event.preventDefault();
});

canvas.addEventListener("pointermove", (event) => {
  if (gameState !== "playing") {
    return;
  }
  const point = canvasPoint(event);
  if (dragState && dragState.pointerId === event.pointerId) {
    const precision = event.shiftKey ? 0.25 : 1;
    selectedMirror.azimuth = clamp(
      dragState.startAzimuth + ((point.x - dragState.startX) / 220) * precision,
      -0.8,
      0.8,
    );
    selectedMirror.elevation = clamp(
      dragState.startElevation + ((dragState.startY - point.y) / 220) * precision,
      -0.55,
      0.55,
    );
    playerHasAdjustedMirror = playerHasAdjustedMirror
      || selectedMirror.azimuth !== dragState.startAzimuth
      || selectedMirror.elevation !== dragState.startElevation;
    hoveredMirror = selectedMirror;
    canvas.style.cursor = "grabbing";
    announceAim(false);
    requestRender();
    return;
  }

  const mirror = findMirror(point);
  if (mirror !== hoveredMirror) {
    hoveredMirror = mirror;
    canvas.style.cursor = mirror ? "grab" : "default";
    requestRender();
  }
});

function endDrag(event) {
  if (!dragState || dragState.pointerId !== event.pointerId) {
    return;
  }
  dragState = null;
  canvas.style.cursor = hoveredMirror ? "grab" : "default";
  announceAim();
  requestRender();
}

canvas.addEventListener("pointerup", endDrag);
canvas.addEventListener("pointercancel", endDrag);
canvas.addEventListener("pointerleave", () => {
  if (!dragState) {
    hoveredMirror = null;
    canvas.style.cursor = "default";
    requestRender();
  }
});

canvas.addEventListener("keydown", (event) => {
  if (gameState !== "playing") {
    return;
  }
  const step = event.shiftKey ? 0.005 : 0.025;
  const mirrorBeforeInput = selectedMirror;
  const previousAzimuth = selectedMirror.azimuth;
  const previousElevation = selectedMirror.elevation;
  if (event.key === "PageUp" || event.key === "PageDown") {
    const currentIndex = controllableMirrors.indexOf(selectedMirror);
    const direction = event.key === "PageDown" ? 1 : -1;
    const nextIndex = (currentIndex + direction + controllableMirrors.length) % controllableMirrors.length;
    selectedMirror = controllableMirrors[nextIndex];
  } else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
    const direction = event.key === "ArrowRight" ? 1 : -1;
    selectedMirror.azimuth = clamp(selectedMirror.azimuth + direction * step, -0.8, 0.8);
  } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
    const direction = event.key === "ArrowUp" ? 1 : -1;
    selectedMirror.elevation = clamp(selectedMirror.elevation + direction * step, -0.55, 0.55);
  } else if (event.key === "Home") {
    selectedMirror.azimuth = 0;
    selectedMirror.elevation = 0;
  } else {
    return;
  }

  if (selectedMirror === mirrorBeforeInput
    && (selectedMirror.azimuth !== previousAzimuth || selectedMirror.elevation !== previousElevation)) {
    playerHasAdjustedMirror = true;
  }
  event.preventDefault();
  announceAim();
  requestRender();
});

let reducedMotionTimer = null;

function updateMotionPreference() {
  if (reducedMotion.matches) {
    if (reducedMotionTimer === null) {
      reducedMotionTimer = window.setInterval(requestRender, 100);
    }
    requestRender();
    return;
  }

  if (reducedMotionTimer !== null) {
    window.clearInterval(reducedMotionTimer);
    reducedMotionTimer = null;
  }
  requestRender();
}

document.addEventListener("visibilitychange", () => {
  if (document.hidden && gameState === "playing" && !objectiveComplete) {
    resetObjectiveProgress();
    objectiveStatus.textContent = "LIGHT LOST · TIMER RESET";
    pauseGame();
  }
  requestRender();
});

levelSelect.addEventListener("change", () => {
  selectLevel(Number(levelSelect.value));
});

startGameButton.addEventListener("click", startNewRun);
pauseButton.addEventListener("click", pauseGame);
restartButton.addEventListener("click", restartCurrentLevel);
resumeGameButton.addEventListener("click", resumeGame);
pauseRestartButton.addEventListener("click", restartCurrentLevel);
pauseMenuButton.addEventListener("click", returnToMainMenu);
victoryContinueButton.addEventListener("click", () => {
  if (currentLevel === 1 && level2Unlocked) {
    resetLevel(2);
    setGameState("playing");
  }
});
victoryRestartButton.addEventListener("click", restartCurrentLevel);
victoryMenuButton.addEventListener("click", returnToMainMenu);
gameOverRestartButton.addEventListener("click", restartCurrentLevel);
gameOverMenuButton.addEventListener("click", returnToMainMenu);

document.addEventListener("keydown", (event) => {
  const target = event.target;
  if (target instanceof HTMLInputElement || target instanceof HTMLSelectElement
    || target instanceof HTMLTextAreaElement) {
    return;
  }

  const key = event.key.toLowerCase();
  if (event.key === "Escape" || key === "p") {
    if (gameState === "playing") {
      pauseGame();
    } else if (gameState === "paused") {
      resumeGame();
    } else {
      return;
    }
    event.preventDefault();
  } else if (key === "r" && gameState !== "menu") {
    restartCurrentLevel();
    event.preventDefault();
  }
});

updateLevelPresentation();
updateIntegrityDisplay();
setGameState("menu");
announceAim();
updateMotionPreference();
reducedMotion.addEventListener("change", updateMotionPreference);
