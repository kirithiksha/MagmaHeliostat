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
const MIN_ILLUMINATION_PERCENT = 80;
const OBJECTIVE_DURATION_MS = 60_000;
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
const solarCollectors = [
  { id: "C1", x: 642, y: 360, phase: 0, scale: 0.82, receiving: false },
  { id: "C2", x: 642, y: 360, phase: (Math.PI * 2) / 3, scale: 0.82, receiving: false },
  { id: "C3", x: 642, y: 360, phase: (Math.PI * 4) / 3, scale: 0.82, receiving: false },
];
const controllableMirrors = mirrors.filter((mirror) => mirror.active);
const aimReadout = document.getElementById("aim-readout");
const liveStatus = document.getElementById("mirror-live-status");
const objectiveClock = document.getElementById("objective-clock");
const objectiveProgress = document.getElementById("objective-progress");
const objectiveProgressFill = document.getElementById("objective-progress-fill");
const objectiveStatus = document.getElementById("objective-status");
const missionPanel = document.querySelector(".mission-panel");
const completionBanner = document.getElementById("completion-banner");
let selectedMirror = controllableMirrors[0];
let hoveredMirror = null;
let dragState = null;
let frameQueued = false;
let objectiveElapsedMs = 0;
let previousObjectiveFrameTime = null;
let objectiveComplete = false;
let lossNoticeUntil = 0;

if (!(aimReadout instanceof HTMLElement) || !(liveStatus instanceof HTMLElement)
  || !(objectiveClock instanceof HTMLElement) || !(objectiveProgress instanceof HTMLElement)
  || !(objectiveProgressFill instanceof HTMLElement) || !(objectiveStatus instanceof HTMLElement)
  || !(missionPanel instanceof HTMLElement) || !(completionBanner instanceof HTMLElement)) {
  throw new Error("Required heliostat gameplay interface elements were not found.");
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
    const angle = time * 0.00022 + collector.phase;
    collector.x = 642 + Math.cos(angle) * 86;
    collector.y = 360 + Math.sin(angle) * 31;
    collector.scale = 0.68 + ((Math.sin(angle) + 1) / 2) * 0.28;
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
  return mirror.baseAngle + mirror.visualElevation + mirror.visualAzimuth * 0.55;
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
  const intensity = distanceAlong > 0
    ? clamp(1 - (missDistance / captureRadius) ** 2, 0, 1)
    : 0;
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
    if (!mirror.active) {
      continue;
    }

    const collector = solarCollectors[mirror.collector];
    const beam = reflectedBeamFor(mirror);
    mirror.beam = beam;
    collector.rotation = Math.atan2(collector.y - beam.point.y, collector.x - beam.point.x) + Math.PI / 2;
    collector.power += beam.intensity;
    collector.mirrorCount += 1;
  }

  for (const collector of solarCollectors) {
    const ratio = collector.mirrorCount > 0 ? collector.power / collector.mirrorCount : 0;
    collector.illumination = Math.round(ratio * 100);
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

function updateObjective(time) {
  if (objectiveComplete) {
    return;
  }

  const allCollectorsLit = solarCollectors.every(
    (collector) => collector.illumination >= MIN_ILLUMINATION_PERCENT,
  );
  if (!allCollectorsLit || document.hidden) {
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
      objectiveElapsedMs = Math.min(OBJECTIVE_DURATION_MS, objectiveElapsedMs + frameDelta);
      previousObjectiveFrameTime = time;
    }
    missionPanel.classList.add("is-holding");
    objectiveStatus.textContent = objectiveElapsedMs > 0
      ? "SUNLIGHT MAINTAINED"
      : "LIGHT LOCKED · HOLD FOR 01:00";
  }

  const elapsedSeconds = Math.floor(objectiveElapsedMs / 1000);
  objectiveClock.firstChild.textContent = formatObjectiveTime(objectiveElapsedMs);
  objectiveProgressFill.style.width = `${(objectiveElapsedMs / OBJECTIVE_DURATION_MS) * 100}%`;
  objectiveProgress.setAttribute("aria-valuenow", String(elapsedSeconds));

  if (objectiveElapsedMs >= OBJECTIVE_DURATION_MS) {
    objectiveComplete = true;
    missionPanel.classList.remove("is-holding");
    missionPanel.classList.add("is-complete");
    objectiveStatus.textContent = "MISSION COMPLETE";
    completionBanner.hidden = false;
  }
}

initializeMirrorAlignment();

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
  const rock = context.createLinearGradient(0, 0, 0, HEIGHT);
  rock.addColorStop(0, "#111619");
  rock.addColorStop(0.55, "#292321");
  rock.addColorStop(1, "#171a1b");
  context.fillStyle = rock;
  context.fillRect(0, 0, WIDTH, HEIGHT);

  const ventGlow = context.createRadialGradient(642, 359, 8, 642, 359, 430);
  ventGlow.addColorStop(0, "rgba(255, 147, 68, 0.62)");
  ventGlow.addColorStop(0.22, "rgba(229, 85, 38, 0.29)");
  ventGlow.addColorStop(0.62, "rgba(164, 56, 34, 0.10)");
  ventGlow.addColorStop(1, "rgba(164, 56, 34, 0)");
  context.fillStyle = ventGlow;
  context.fillRect(180, 80, 920, 570);

  const shimmer = 0.025 + (Math.sin(time * 0.0013) + 1) * 0.012;
  context.fillStyle = `rgba(255, 146, 72, ${shimmer})`;
  context.fillRect(0, 0, WIDTH, HEIGHT);

  const opening = context.createRadialGradient(642, 329, 18, 642, 329, 248);
  opening.addColorStop(0, "#bd5331");
  opening.addColorStop(0.48, "#6a3329");
  opening.addColorStop(0.86, "#302322");
  opening.addColorStop(1, "#1b1d1d");
  context.beginPath();
  context.ellipse(642, 326, 254, 184, 0, 0, Math.PI * 2);
  context.fillStyle = opening;
  context.fill();
  context.beginPath();
  context.ellipse(642, 326, 226, 158, 0, 0, Math.PI * 2);
  context.strokeStyle = "rgba(255, 151, 87, 0.24)";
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
  context.beginPath();
  context.moveTo(0, 0);
  context.lineTo(WIDTH, 0);
  context.lineTo(WIDTH, 366);
  context.bezierCurveTo(1085, 310, 1105, 135, 642, 86);
  context.bezierCurveTo(175, 135, 195, 310, 0, 366);
  context.closePath();
  const ceiling = context.createLinearGradient(0, 0, 0, 400);
  ceiling.addColorStop(0, "#111619");
  ceiling.addColorStop(0.63, "#1d2222");
  ceiling.addColorStop(1, "#302725");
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
      shade,
    );
    strokeLine([[x - width + 3, base + 1], [x - width * 0.3, base + length * 0.52]],
      "#5c4b40", 1, 0.28);
  }

  const strata = [
    [[0, 272], [115, 284], [206, 323], [280, 386]],
    [[0, 303], [101, 315], [182, 353], [246, 415]],
    [[1280, 272], [1165, 284], [1074, 323], [1000, 386]],
    [[1280, 303], [1179, 315], [1098, 353], [1034, 415]],
  ];
  for (const line of strata) {
    strokeLine(line, "#9a6550", 2, 0.27);
  }
}

function drawTubeWalls() {
  polygon([[0, 286], [90, 301], [171, 348], [235, 414], [320, 502],
    [394, 720], [0, 720]], "#242625");
  polygon([[1280, 286], [1190, 301], [1109, 348], [1045, 414], [960, 502],
    [886, 720], [1280, 720]], "#242625");
  polygon([[0, 393], [130, 370], [250, 428], [353, 576], [400, 720], [0, 720]], "#1a1e1f");
  polygon([[1280, 393], [1150, 370], [1030, 428], [927, 576], [880, 720], [1280, 720]], "#1a1e1f");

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
  const pulse = 0.74 + Math.sin(time * 0.0014) * 0.13;
  const vents = [
    { x: 262, y: 484, scale: 0.85 },
    { x: 1030, y: 474, scale: 0.72 },
    { x: 365, y: 589, scale: 0.52 },
    { x: 930, y: 580, scale: 0.55 },
  ];

  for (const vent of vents) {
    const glow = context.createRadialGradient(vent.x, vent.y, 2, vent.x, vent.y, 95 * vent.scale);
    glow.addColorStop(0, `rgba(255, 124, 48, ${0.28 * pulse})`);
    glow.addColorStop(1, "rgba(255, 124, 48, 0)");
    context.fillStyle = glow;
    context.fillRect(vent.x - 100, vent.y - 90, 200, 180);
    strokeLine([[vent.x - 32 * vent.scale, vent.y + 3], [vent.x - 12 * vent.scale, vent.y - 5],
      [vent.x + 8 * vent.scale, vent.y + 1], [vent.x + 31 * vent.scale, vent.y - 6]],
    "#ff8c49", 2, pulse);
    strokeLine([[vent.x - 32 * vent.scale, vent.y + 3], [vent.x - 12 * vent.scale, vent.y - 5],
      [vent.x + 8 * vent.scale, vent.y + 1], [vent.x + 31 * vent.scale, vent.y - 6]],
    "#ff8c49", 9, 0.09);

    context.save();
    context.globalAlpha = 0.11;
    context.strokeStyle = "#d7d4cc";
    context.lineWidth = 8 * vent.scale;
    context.beginPath();
    context.moveTo(vent.x, vent.y - 4);
    context.bezierCurveTo(vent.x - 18, vent.y - 35, vent.x + 23, vent.y - 55, vent.x + Math.sin(time * 0.0004 + vent.x) * 18, vent.y - 92);
    context.bezierCurveTo(vent.x + 36, vent.y - 112, vent.x - 21, vent.y - 129, vent.x + Math.sin(time * 0.0003 + vent.x) * 24, vent.y - 154);
    context.stroke();
    context.restore();
  }
}

function drawTubeFloor(time) {
  const floor = context.createLinearGradient(0, 384, 0, HEIGHT);
  floor.addColorStop(0, "#38312d");
  floor.addColorStop(0.34, "#292827");
  floor.addColorStop(1, "#14191b");
  polygon([[0, 391], [142, 375], [274, 405], [419, 390], [550, 408],
    [642, 391], [753, 408], [880, 390], [1028, 405], [1140, 375],
    [1280, 391], [1280, 720], [0, 720]], floor);

  const lava = context.createLinearGradient(0, 400, 0, 720);
  lava.addColorStop(0, "rgba(255, 142, 65, 0.78)");
  lava.addColorStop(0.35, "rgba(238, 79, 35, 0.9)");
  lava.addColorStop(1, "rgba(127, 35, 26, 0.96)");
  polygon([[0, 403], [526, 399], [491, 447], [448, 510], [393, 590],
    [334, 720], [0, 720]], "rgba(244, 85, 38, 0.18)");
  polygon([[0, 410], [514, 405], [471, 466], [418, 536], [365, 610],
    [313, 720], [0, 720]], lava);
  polygon([[1280, 403], [754, 399], [789, 447], [832, 510], [887, 590],
    [946, 720], [1280, 720]], "rgba(244, 85, 38, 0.18)");
  polygon([[1280, 410], [766, 405], [809, 466], [862, 536], [915, 610],
    [967, 720], [1280, 720]], lava);

  const lavaPulse = 0.64 + Math.sin(time * 0.0011) * 0.1;
  strokeLine([[42, 455], [203, 451], [321, 469], [430, 485], [483, 433]], "#ffd17a", 2, lavaPulse);
  strokeLine([[1238, 455], [1077, 451], [959, 469], [850, 485], [797, 433]], "#ffd17a", 2, lavaPulse);
  strokeLine([[52, 650], [232, 641], [327, 613]], "#ffae5b", 2, lavaPulse * 0.72);
  strokeLine([[1228, 650], [1048, 641], [953, 613]], "#ffae5b", 2, lavaPulse * 0.72);

  const path = context.createLinearGradient(0, 400, 0, HEIGHT);
  path.addColorStop(0, "#45413b");
  path.addColorStop(0.45, "#373838");
  path.addColorStop(1, "#242b2d");
  polygon([[589, 392], [695, 392], [881, 720], [397, 720]], path);
  strokeLine([[589, 394], [397, 720]], "#ffae66", 3, 0.72);
  strokeLine([[695, 394], [881, 720]], "#ffae66", 3, 0.72);
  strokeLine([[589, 394], [397, 720]], "#ff7a3e", 11, 0.13);
  strokeLine([[695, 394], [881, 720]], "#ff7a3e", 11, 0.13);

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
  glow.addColorStop(0, "rgba(255, 111, 48, 0.20)");
  glow.addColorStop(1, "rgba(255, 111, 48, 0)");
  context.fillStyle = glow;
  context.fillRect(240, 390, 800, 330);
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
  context.save();
  context.beginPath();
  context.ellipse(642, 360, 96, 39, 0, 0, Math.PI * 2);
  context.strokeStyle = "rgba(26, 35, 36, 0.92)";
  context.lineWidth = 8;
  context.stroke();
  context.beginPath();
  context.ellipse(642, 360, 96, 39, 0, 0, Math.PI * 2);
  context.strokeStyle = "rgba(123, 176, 171, 0.56)";
  context.lineWidth = 1.5;
  context.setLineDash([7, 6]);
  context.stroke();
  context.setLineDash([]);

  for (const angle of [0.4, 2.5, 4.6]) {
    const x = 642 + Math.cos(angle) * 96;
    const y = 360 + Math.sin(angle) * 39;
    const direction = Math.atan2(Math.cos(angle) * 39, -Math.sin(angle) * 96);
    context.save();
    context.translate(x, y);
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

function drawDirectionalBeam(from, to, color, glowColor, alpha, width, arrowSize, dashed) {
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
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
  context.restore();
}

function drawLightPaths() {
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
    );
    drawDirectionalBeam(
      beam.point, beam.end,
      "#9af4ff", "#51cfe4",
      focused ? 0.98 : 0.36, focused ? 2.5 : 1.2, focused ? 9 : 5, false,
    );
  }
}

function easeMirrorAlignment() {
  const smoothing = reducedMotion.matches ? 1 : 0.2;
  for (const mirror of mirrors) {
    mirror.visualAzimuth += (mirror.azimuth - mirror.visualAzimuth) * smoothing;
    mirror.visualElevation += (mirror.elevation - mirror.visualElevation) * smoothing;
  }
}

function drawLandscape(time, clockTime = time) {
  updateSolarCollectors(time);
  easeMirrorAlignment();
  updateCollectorReception();
  updateObjective(clockTime);
  drawTubeBackdrop(time);
  drawTubeCeiling();
  drawTubeWalls();
  drawTubeFloor(time);
  drawBasaltOutcrops();
  drawCollectorTrack();
  drawGeothermalVents(time);
  drawLightPaths();
  drawReceiver(time);
  drawSolarCollectors(time);
  for (const mirror of mirrors) {
    drawCollector(mirror, time);
  }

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
    drawLandscape(reducedMotion.matches ? 0 : time, time);
    if (!reducedMotion.matches) {
      requestRender();
    }
  });
}

canvas.addEventListener("pointerdown", (event) => {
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
  const step = event.shiftKey ? 0.005 : 0.025;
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
  if (document.hidden && !objectiveComplete) {
    objectiveElapsedMs = 0;
    previousObjectiveFrameTime = null;
    objectiveClock.firstChild.textContent = formatObjectiveTime(0);
    objectiveProgressFill.style.width = "0%";
    objectiveProgress.setAttribute("aria-valuenow", "0");
    objectiveStatus.textContent = "ALIGN ALL 3 COLLECTORS";
    missionPanel.classList.remove("is-holding");
  }
  requestRender();
});

announceAim();
updateMotionPreference();
reducedMotion.addEventListener("change", updateMotionPreference);
